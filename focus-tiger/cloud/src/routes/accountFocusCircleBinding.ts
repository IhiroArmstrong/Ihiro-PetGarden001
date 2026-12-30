/**
 * T160-K1 · Lightweight account ↔ Focus Circle binding.
 *
 *   GET  /api/account/focus-circle          status for the signed-in email
 *   POST /api/account/focus-circle/bind     bind this Mac's circle membership
 *   POST /api/account/focus-circle/restore  recover the bound membership on a new Mac
 *
 * Auth: `Authorization: Bearer <deviceToken>` where deviceToken is an OTP-issued
 * membership or practice-backup device token. The email is read from the token
 * record; an `email` field in the request is never trusted.
 *
 * Privacy: bodies are whitelist-checked. No confide / journal / diary text is
 * accepted or stored. Stored records hold memberId, circleId, boundAt and
 * credential hashes only.
 */

import { errorJson, json } from "../lib/http";
import {
	circleIdKvKey,
	countFocusCircleMembers,
	isFocusCircleId,
	isFocusCircleMemberId,
	normalizeFocusCircleCode,
	parseFocusCircleRecord,
} from "../lib/focusCircleKv";
import {
	ACCOUNT_CIRCLE_SCHEMA_VERSION,
	accountCircleCredentialKvKey,
	accountCircleEmailKvKey,
	accountCircleMemberKvKey,
	generateAccountCircleCredential,
	hashAccountCircleCredential,
	hashAccountCircleEmail,
	parseAccountCircleEmailBinding,
	parseAccountCircleMemberIndex,
	resolveAccountSessionFromBearer,
} from "../lib/accountFocusCircleBindingKv";
import type { Env } from "../types";

export const ACCOUNT_FOCUS_CIRCLE_STATUS_PATH = "/api/account/focus-circle";
export const ACCOUNT_FOCUS_CIRCLE_BIND_PATH = "/api/account/focus-circle/bind";
export const ACCOUNT_FOCUS_CIRCLE_RESTORE_PATH = "/api/account/focus-circle/restore";

export function isAccountFocusCirclePath(pathname: string): boolean {
	return (
		pathname === ACCOUNT_FOCUS_CIRCLE_STATUS_PATH ||
		pathname === ACCOUNT_FOCUS_CIRCLE_BIND_PATH ||
		pathname === ACCOUNT_FOCUS_CIRCLE_RESTORE_PATH
	);
}

const BIND_FIELDS = new Set(["circleId", "memberId", "code"]);
const RESTORE_FIELDS = new Set<string>();
const MAX_BODY_CHARS = 4096;

const NO_STORE = { "cache-control": "no-store" };

function reply(data: unknown, status = 200): Response {
	return json(data, status, NO_STORE);
}

function fail(status: number, code: string, detail: string): Response {
	const res = errorJson(status, code, detail);
	const headers = new Headers(res.headers);
	headers.set("cache-control", "no-store");
	return new Response(res.body, { status: res.status, headers });
}

function isoFromSec(sec: number): string {
	return new Date(sec * 1000).toISOString();
}

type BodyResult =
	| { ok: true; body: Record<string, unknown> }
	| { ok: false; response: Response };

async function readWhitelistedBody(
	request: Request,
	allowed: Set<string>,
	allowEmpty: boolean,
): Promise<BodyResult> {
	const text = await request.text();
	if (!text.trim()) {
		if (allowEmpty) return { ok: true, body: {} };
		return { ok: false, response: fail(400, "invalid_json", "JSON body required") };
	}
	if (text.length > MAX_BODY_CHARS) {
		return { ok: false, response: fail(413, "payload_too_large", "Request body too large") };
	}
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch {
		return { ok: false, response: fail(400, "invalid_json", "Request body must be valid JSON") };
	}
	if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
		return { ok: false, response: fail(400, "invalid_json", "JSON object body required") };
	}
	const body = parsed as Record<string, unknown>;
	for (const key of Object.keys(body)) {
		if (!allowed.has(key)) {
			// Do not echo the key: it could be private text pasted as a field name.
			return {
				ok: false,
				response: fail(400, "unknown_field", "Request contains a field that is not accepted"),
			};
		}
	}
	return { ok: true, body };
}

type SessionOk = { ok: true; emailHash: string };
type SessionFail = { ok: false; response: Response };

async function authenticate(request: Request, env: Env): Promise<SessionOk | SessionFail> {
	if (!env.OTP_KV || !env.TIP_KV) {
		return { ok: false, response: fail(503, "storage_unavailable", "Account store unavailable") };
	}
	const pepper = (env.RESTORE_OTP_PEPPER || "").trim();
	if (!pepper) {
		return { ok: false, response: fail(503, "misconfigured", "RESTORE_OTP_PEPPER not configured") };
	}
	let session;
	try {
		session = await resolveAccountSessionFromBearer({
			request,
			otpKv: env.OTP_KV,
			pepper,
		});
	} catch {
		return { ok: false, response: fail(503, "storage_unavailable", "Account store unavailable") };
	}
	if (!session.ok) {
		return {
			ok: false,
			response: fail(
				401,
				session.reason,
				session.reason === "missing_token"
					? "Authorization: Bearer <deviceToken> required"
					: "device token invalid or expired",
			),
		};
	}
	return { ok: true, emailHash: await hashAccountCircleEmail(pepper, session.email) };
}

async function loadCircle(env: Env, circleId: string) {
	const raw = await env.TIP_KV.get(circleIdKvKey(circleId));
	return parseFocusCircleRecord(raw);
}

async function handleStatus(request: Request, env: Env): Promise<Response> {
	const auth = await authenticate(request, env);
	if (!auth.ok) return auth.response;
	const binding = parseAccountCircleEmailBinding(
		await env.TIP_KV.get(accountCircleEmailKvKey(auth.emailHash)),
	);
	if (!binding) {
		return reply({ ok: true, schemaVersion: ACCOUNT_CIRCLE_SCHEMA_VERSION, bound: false });
	}
	const circle = await loadCircle(env, binding.circleId);
	const isMember = Boolean(circle && circle.members[binding.memberId]);
	return reply({
		ok: true,
		schemaVersion: ACCOUNT_CIRCLE_SCHEMA_VERSION,
		bound: true,
		memberId: binding.memberId,
		circleId: binding.circleId,
		boundAt: isoFromSec(binding.boundAt),
		circle: {
			available: Boolean(circle),
			isMember,
			memberCount: circle ? countFocusCircleMembers(circle) : 0,
		},
	});
}

async function issueCredential(
	env: Env,
	pepper: string,
	memberId: string,
	emailHash: string,
	nowSec: number,
	previousHash: string,
): Promise<{ credential: string; credentialHash: string }> {
	if (previousHash) {
		await env.TIP_KV.delete(accountCircleCredentialKvKey(previousHash));
	}
	const credential = generateAccountCircleCredential();
	const credentialHash = await hashAccountCircleCredential(pepper, credential);
	await env.TIP_KV.put(
		accountCircleCredentialKvKey(credentialHash),
		JSON.stringify({
			schemaVersion: ACCOUNT_CIRCLE_SCHEMA_VERSION,
			memberId,
			emailHash,
			issuedAt: nowSec,
		}),
	);
	return { credential, credentialHash };
}

async function handleBind(request: Request, env: Env): Promise<Response> {
	const auth = await authenticate(request, env);
	if (!auth.ok) return auth.response;
	const read = await readWhitelistedBody(request, BIND_FIELDS, false);
	if (!read.ok) return read.response;
	const body = read.body;

	const circleId = typeof body.circleId === "string" ? body.circleId.trim() : "";
	const memberId = typeof body.memberId === "string" ? body.memberId.trim() : "";
	const code = normalizeFocusCircleCode(body.code);
	if (!isFocusCircleId(circleId)) {
		return fail(400, "bad_circle_id", "circleId must be a UUID");
	}
	if (!isFocusCircleMemberId(memberId)) {
		return fail(400, "bad_member_id", "memberId must be a UUID");
	}
	if (!code) {
		return fail(400, "bad_code", "code must be the 6-character circle invite code");
	}

	const circle = await loadCircle(env, circleId);
	if (!circle) {
		return fail(404, "circle_not_found", "Circle not found");
	}
	// Existing Focus Circle credential model: memberId on the roster + the invite
	// code that status only returns to roster members.
	if (!circle.members[memberId] || circle.code !== code) {
		return fail(403, "not_member", "memberId and code do not match a current circle member");
	}

	const pepper = (env.RESTORE_OTP_PEPPER || "").trim();
	const emailKey = accountCircleEmailKvKey(auth.emailHash);
	const memberKey = accountCircleMemberKvKey(memberId);
	const existing = parseAccountCircleEmailBinding(await env.TIP_KV.get(emailKey));
	const reverse = parseAccountCircleMemberIndex(await env.TIP_KV.get(memberKey));

	if (existing) {
		if (existing.memberId === memberId && existing.circleId === circleId) {
			return reply({
				ok: true,
				schemaVersion: ACCOUNT_CIRCLE_SCHEMA_VERSION,
				bound: true,
				idempotent: true,
				memberId,
				circleId,
				boundAt: isoFromSec(existing.boundAt),
				memberCredential: null,
			});
		}
		return fail(409, "email_bound_to_other_member", "This email is already bound to another circle membership");
	}
	if (reverse && reverse.emailHash !== auth.emailHash) {
		return fail(409, "member_bound_to_other_email", "This circle membership is already bound to another email");
	}

	const nowSec = Math.floor(Date.now() / 1000);
	const issued = await issueCredential(env, pepper, memberId, auth.emailHash, nowSec, "");
	await env.TIP_KV.put(
		emailKey,
		JSON.stringify({
			schemaVersion: ACCOUNT_CIRCLE_SCHEMA_VERSION,
			memberId,
			circleId,
			boundAt: nowSec,
			credentialHash: issued.credentialHash,
		}),
	);
	await env.TIP_KV.put(
		memberKey,
		JSON.stringify({
			schemaVersion: ACCOUNT_CIRCLE_SCHEMA_VERSION,
			emailHash: auth.emailHash,
			boundAt: nowSec,
		}),
	);
	return reply({
		ok: true,
		schemaVersion: ACCOUNT_CIRCLE_SCHEMA_VERSION,
		bound: true,
		idempotent: false,
		memberId,
		circleId,
		boundAt: isoFromSec(nowSec),
		memberCredential: issued.credential,
	});
}

async function handleRestore(request: Request, env: Env): Promise<Response> {
	const auth = await authenticate(request, env);
	if (!auth.ok) return auth.response;
	const read = await readWhitelistedBody(request, RESTORE_FIELDS, true);
	if (!read.ok) return read.response;

	const binding = parseAccountCircleEmailBinding(
		await env.TIP_KV.get(accountCircleEmailKvKey(auth.emailHash)),
	);
	if (!binding) {
		return fail(404, "not_bound", "This email is not bound to a circle membership");
	}
	const circle = await loadCircle(env, binding.circleId);
	if (!circle) {
		return fail(409, "circle_unavailable", "The bound circle no longer exists");
	}
	if (!circle.members[binding.memberId]) {
		return fail(409, "not_member", "The bound membership is no longer in the circle");
	}

	const pepper = (env.RESTORE_OTP_PEPPER || "").trim();
	const nowSec = Math.floor(Date.now() / 1000);
	const issued = await issueCredential(
		env,
		pepper,
		binding.memberId,
		auth.emailHash,
		nowSec,
		binding.credentialHash,
	);
	await env.TIP_KV.put(
		accountCircleEmailKvKey(auth.emailHash),
		JSON.stringify({ ...binding, credentialHash: issued.credentialHash }),
	);
	return reply({
		ok: true,
		schemaVersion: ACCOUNT_CIRCLE_SCHEMA_VERSION,
		restored: true,
		circleId: circle.circleId,
		memberId: binding.memberId,
		code: circle.code,
		memberCount: countFocusCircleMembers(circle),
		boundAt: isoFromSec(binding.boundAt),
		memberCredential: issued.credential,
	});
}

export async function handleAccountFocusCircle(
	request: Request,
	env: Env,
	pathname: string,
): Promise<Response> {
	try {
		if (pathname === ACCOUNT_FOCUS_CIRCLE_STATUS_PATH) {
			if (request.method !== "GET") return fail(405, "method_not_allowed", "Use GET");
			return await handleStatus(request, env);
		}
		if (pathname === ACCOUNT_FOCUS_CIRCLE_BIND_PATH) {
			if (request.method !== "POST") return fail(405, "method_not_allowed", "Use POST");
			return await handleBind(request, env);
		}
		if (pathname === ACCOUNT_FOCUS_CIRCLE_RESTORE_PATH) {
			if (request.method !== "POST") return fail(405, "method_not_allowed", "Use POST");
			return await handleRestore(request, env);
		}
		return fail(404, "not_found", "No route");
	} catch {
		return fail(503, "storage_unavailable", "Account store unavailable");
	}
}
