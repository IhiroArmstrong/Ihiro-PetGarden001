/**
 * T160-K1 · account email ↔ Focus Circle binding: auth, status, bind, restore,
 * conflicts, credential rotation, whitelist / privacy boundary.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { register } from "node:module";

register("../../scripts/cloud-ts-loader.mjs", import.meta.url);
const worker = ((await import("../index.ts")) as typeof import("../index.ts")).default;
const { handleFocusCircle } = (await import("./focusCircle.ts")) as typeof import("./focusCircle.ts");
const { mintMembershipDeviceToken } = (await import(
	"../lib/membershipDeviceToken.ts"
)) as typeof import("../lib/membershipDeviceToken.ts");
const { mintPracticeBackupDeviceToken } = (await import(
	"../lib/practiceBackupDeviceToken.ts"
)) as typeof import("../lib/practiceBackupDeviceToken.ts");
const { accountCircleEmailKvKey, hashAccountCircleEmail } = (await import(
	"../lib/accountFocusCircleBindingKv.ts"
)) as typeof import("../lib/accountFocusCircleBindingKv.ts");

type Store = Map<string, string>;

function makeKv() {
	const m: Store = new Map();
	return {
		m,
		async get(k: string) {
			return m.has(k) ? (m.get(k) as string) : null;
		},
		async put(k: string, v: string) {
			m.set(k, v);
		},
		async delete(k: string) {
			m.delete(k);
		},
	};
}

const PEPPER = "test-pepper";
const EMAIL_A = "a.person@example.com";
const EMAIL_B = "b.person@example.com";
const ORIGIN = "http://127.0.0.1:5173";

function makeEnv() {
	return {
		TIP_KV: makeKv(),
		OTP_KV: makeKv(),
		RESTORE_OTP_PEPPER: PEPPER,
		ALLOWED_ORIGIN: ORIGIN,
	};
}
type Env = ReturnType<typeof makeEnv>;

const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;

async function call(
	env: Env,
	method: string,
	path: string,
	opts: { token?: string; body?: unknown; raw?: string; origin?: string } = {},
) {
	const headers: Record<string, string> = { origin: opts.origin ?? ORIGIN };
	if (opts.token !== undefined) headers.authorization = `Bearer ${opts.token}`;
	let body: string | undefined;
	if (opts.raw !== undefined) body = opts.raw;
	else if (opts.body !== undefined) body = JSON.stringify(opts.body);
	if (body !== undefined) headers["content-type"] = "application/json";
	const res = await worker.fetch(
		new Request(`https://cloud.test${path}`, { method, headers, body }),
		env as never,
		ctx,
	);
	const text = await res.text();
	let parsed: Record<string, unknown> | null = null;
	try {
		parsed = JSON.parse(text) as Record<string, unknown>;
	} catch {
		parsed = null;
	}
	return { status: res.status, json: parsed, text, headers: res.headers };
}

async function membershipToken(env: Env, email: string) {
	const r = await mintMembershipDeviceToken({ kv: env.OTP_KV as never, pepper: PEPPER, email });
	assert.ok(r.ok);
	return r.ok ? r.deviceToken : "";
}

async function backupToken(env: Env, email: string) {
	const r = await mintPracticeBackupDeviceToken({ kv: env.OTP_KV as never, pepper: PEPPER, email });
	assert.ok(r.ok);
	return r.ok ? r.deviceToken : "";
}

async function circleCall(env: Env, body: unknown) {
	const res = await handleFocusCircle(
		new Request("https://cloud.test/api/focus-circle", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body),
		}),
		env as never,
	);
	return { status: res.status, json: (await res.json()) as Record<string, unknown> };
}

async function createCircle(env: Env) {
	const owner = crypto.randomUUID();
	const r = await circleCall(env, { schemaVersion: 1, action: "create", memberId: owner });
	assert.equal(r.status, 200);
	return { owner, circleId: r.json.circleId as string, code: r.json.code as string };
}

async function joinCircle(env: Env, code: string) {
	const member = crypto.randomUUID();
	const r = await circleCall(env, { schemaVersion: 1, action: "join", code, memberId: member });
	assert.equal(r.status, 200);
	return member;
}

const STATUS = "/api/account/focus-circle";
const BIND = "/api/account/focus-circle/bind";
const RESTORE = "/api/account/focus-circle/restore";

describe("T160-K1 account ↔ focus circle binding", () => {
	it("OPTIONS preflight is answered for all three paths", async () => {
		const env = makeEnv();
		for (const p of [STATUS, BIND, RESTORE]) {
			const r = await call(env, "OPTIONS", p);
			assert.equal(r.status, 204, p);
			assert.equal(r.headers.get("access-control-allow-origin"), ORIGIN);
		}
	});

	it("missing or invalid bearer → 401; email in body is never trusted", async () => {
		const env = makeEnv();
		const missing = await call(env, "GET", STATUS);
		assert.equal(missing.status, 401);
		assert.equal(missing.json?.error, "missing_token");

		const bad = await call(env, "GET", STATUS, { token: "x".repeat(40) });
		assert.equal(bad.status, 401);
		assert.equal(bad.json?.error, "invalid_token");

		const c = await createCircle(env);
		const forged = await call(env, "POST", BIND, {
			body: { email: EMAIL_A, circleId: c.circleId, memberId: c.owner, code: c.code },
		});
		assert.equal(forged.status, 401);
		assert.equal(env.TIP_KV.m.size > 0, true);
		assert.equal([...env.TIP_KV.m.keys()].some((k) => k.startsWith("account-circle:")), false);

		const bindNoAuth = await call(env, "POST", RESTORE, { body: {} });
		assert.equal(bindNoAuth.status, 401);
	});

	it("expired device token → 401 invalid_token", async () => {
		const env = makeEnv();
		const token = await membershipToken(env, EMAIL_A);
		for (const [k, v] of env.OTP_KV.m) {
			const rec = JSON.parse(v) as { expiresAt: number };
			rec.expiresAt = 1;
			env.OTP_KV.m.set(k, JSON.stringify(rec));
		}
		const r = await call(env, "GET", STATUS, { token });
		assert.equal(r.status, 401);
		assert.equal(r.json?.error, "invalid_token");
	});

	it("method checks: 405 on wrong method", async () => {
		const env = makeEnv();
		const token = await membershipToken(env, EMAIL_A);
		assert.equal((await call(env, "POST", STATUS, { token, body: {} })).status, 405);
		assert.equal((await call(env, "GET", BIND, { token })).status, 405);
		assert.equal((await call(env, "GET", RESTORE, { token })).status, 405);
	});

	it("unbound status → bound:false for membership and practice-backup tokens", async () => {
		const env = makeEnv();
		for (const token of [await membershipToken(env, EMAIL_A), await backupToken(env, EMAIL_B)]) {
			const r = await call(env, "GET", STATUS, { token });
			assert.equal(r.status, 200);
			assert.deepEqual(r.json, { ok: true, schemaVersion: 1, bound: false });
			assert.equal(r.headers.get("cache-control"), "no-store");
		}
	});

	it("bind succeeds, stores hashes only, status reflects it", async () => {
		const env = makeEnv();
		const token = await membershipToken(env, EMAIL_A);
		const c = await createCircle(env);
		const peer = await joinCircle(env, c.code);

		const r = await call(env, "POST", BIND, {
			token,
			body: { circleId: c.circleId, memberId: c.owner, code: c.code },
		});
		assert.equal(r.status, 200, r.text);
		assert.equal(r.json?.bound, true);
		assert.equal(r.json?.idempotent, false);
		assert.equal(r.json?.memberId, c.owner);
		assert.equal(r.json?.circleId, c.circleId);
		assert.equal(typeof r.json?.memberCredential, "string");
		assert.ok(String(r.json?.memberCredential).length >= 40);
		assert.match(String(r.json?.boundAt), /^\d{4}-\d{2}-\d{2}T/);

		const dump = JSON.stringify([...env.TIP_KV.m.entries()]);
		assert.equal(dump.includes(EMAIL_A), false, "email must not be stored in plaintext");
		assert.equal(dump.includes(String(r.json?.memberCredential)), false, "credential plaintext not stored");
		const emailHash = await hashAccountCircleEmail(PEPPER, EMAIL_A);
		assert.ok(env.TIP_KV.m.has(accountCircleEmailKvKey(emailHash)));

		const s = await call(env, "GET", STATUS, { token });
		assert.equal(s.status, 200);
		assert.equal(s.json?.bound, true);
		assert.equal(s.json?.memberId, c.owner);
		assert.equal(s.json?.circleId, c.circleId);
		assert.deepEqual(s.json?.circle, { available: true, isMember: true, memberCount: 2 });
		assert.equal(s.text.includes(c.code), false, "status does not expose invite code");
		assert.equal(s.text.includes(peer), false, "status does not expose other members");
		assert.equal(s.text.includes(EMAIL_A), false);
	});

	it("bind rejects forged memberId / wrong code / unknown circle / bad ids", async () => {
		const env = makeEnv();
		const token = await membershipToken(env, EMAIL_A);
		const c = await createCircle(env);
		const other = await createCircle(env);

		const stranger = await call(env, "POST", BIND, {
			token,
			body: { circleId: c.circleId, memberId: crypto.randomUUID(), code: c.code },
		});
		assert.equal(stranger.status, 403);
		assert.equal(stranger.json?.error, "not_member");

		const foreignMember = await call(env, "POST", BIND, {
			token,
			body: { circleId: c.circleId, memberId: other.owner, code: c.code },
		});
		assert.equal(foreignMember.status, 403);

		const wrongCode = await call(env, "POST", BIND, {
			token,
			body: { circleId: c.circleId, memberId: c.owner, code: other.code === c.code ? "ZZZZZZ" : other.code },
		});
		assert.equal(wrongCode.status, 403);
		assert.equal(wrongCode.json?.error, "not_member");

		const noCircle = await call(env, "POST", BIND, {
			token,
			body: { circleId: crypto.randomUUID(), memberId: c.owner, code: c.code },
		});
		assert.equal(noCircle.status, 404);
		assert.equal(noCircle.json?.error, "circle_not_found");

		assert.equal(
			(await call(env, "POST", BIND, { token, body: { circleId: "nope", memberId: c.owner, code: c.code } })).json?.error,
			"bad_circle_id",
		);
		assert.equal(
			(await call(env, "POST", BIND, { token, body: { circleId: c.circleId, memberId: "nope", code: c.code } })).json?.error,
			"bad_member_id",
		);
		assert.equal(
			(await call(env, "POST", BIND, { token, body: { circleId: c.circleId, memberId: c.owner, code: "!!" } })).json?.error,
			"bad_code",
		);
		assert.equal([...env.TIP_KV.m.keys()].some((k) => k.startsWith("account-circle:")), false);
	});

	it("member who left the circle cannot bind", async () => {
		const env = makeEnv();
		const token = await membershipToken(env, EMAIL_A);
		const c = await createCircle(env);
		const peer = await joinCircle(env, c.code);
		const left = await circleCall(env, { schemaVersion: 1, action: "leave", circleId: c.circleId, memberId: peer });
		assert.equal(left.status, 200);
		const r = await call(env, "POST", BIND, { token, body: { circleId: c.circleId, memberId: peer, code: c.code } });
		assert.equal(r.status, 403);
		assert.equal(r.json?.error, "not_member");
	});

	it("idempotent rebind; conflicts never overwrite", async () => {
		const env = makeEnv();
		const tokenA = await membershipToken(env, EMAIL_A);
		const tokenB = await backupToken(env, EMAIL_B);
		const c = await createCircle(env);
		const peer = await joinCircle(env, c.code);
		const c2 = await createCircle(env);

		const first = await call(env, "POST", BIND, { token: tokenA, body: { circleId: c.circleId, memberId: c.owner, code: c.code } });
		assert.equal(first.status, 200);
		const again = await call(env, "POST", BIND, { token: tokenA, body: { circleId: c.circleId, memberId: c.owner, code: c.code } });
		assert.equal(again.status, 200);
		assert.equal(again.json?.idempotent, true);
		assert.equal(again.json?.memberCredential, null);
		assert.equal(again.json?.boundAt, first.json?.boundAt);

		const emailConflict = await call(env, "POST", BIND, { token: tokenA, body: { circleId: c.circleId, memberId: peer, code: c.code } });
		assert.equal(emailConflict.status, 409);
		assert.equal(emailConflict.json?.error, "email_bound_to_other_member");

		const emailConflict2 = await call(env, "POST", BIND, { token: tokenA, body: { circleId: c2.circleId, memberId: c2.owner, code: c2.code } });
		assert.equal(emailConflict2.status, 409);

		const memberConflict = await call(env, "POST", BIND, { token: tokenB, body: { circleId: c.circleId, memberId: c.owner, code: c.code } });
		assert.equal(memberConflict.status, 409);
		assert.equal(memberConflict.json?.error, "member_bound_to_other_email");

		const sA = await call(env, "GET", STATUS, { token: tokenA });
		assert.equal(sA.json?.memberId, c.owner);
		const sB = await call(env, "GET", STATUS, { token: tokenB });
		assert.equal(sB.json?.bound, false);
	});

	it("restore on a new Mac returns original membership usable with the circle; rotates credential", async () => {
		const env = makeEnv();
		const oldMac = await membershipToken(env, EMAIL_A);
		const c = await createCircle(env);
		const peer = await joinCircle(env, c.code);
		const bound = await call(env, "POST", BIND, { token: oldMac, body: { circleId: c.circleId, memberId: c.owner, code: c.code } });
		assert.equal(bound.status, 200);
		const credKeysBefore = [...env.TIP_KV.m.keys()].filter((k) => k.startsWith("account-circle:v1:cred:"));
		assert.equal(credKeysBefore.length, 1);

		// New Mac: fresh OTP login → new device token for the same email (backup OTP path).
		const newMac = await backupToken(env, EMAIL_A);
		const r = await call(env, "POST", RESTORE, { token: newMac });
		assert.equal(r.status, 200, r.text);
		assert.equal(r.json?.restored, true);
		assert.equal(r.json?.circleId, c.circleId);
		assert.equal(r.json?.memberId, c.owner);
		assert.equal(r.json?.code, c.code);
		assert.equal(r.json?.memberCount, 2);
		assert.equal(typeof r.json?.memberCredential, "string");
		assert.notEqual(r.json?.memberCredential, bound.json?.memberCredential);

		const credKeysAfter = [...env.TIP_KV.m.keys()].filter((k) => k.startsWith("account-circle:v1:cred:"));
		assert.equal(credKeysAfter.length, 1, "old credential revoked");
		assert.notEqual(credKeysAfter[0], credKeysBefore[0]);

		// Restored membership still works against the existing circle.
		const status = await circleCall(env, {
			schemaVersion: 1,
			action: "status",
			circleId: r.json?.circleId,
			memberId: r.json?.memberId,
		});
		assert.equal(status.status, 200);
		assert.equal(status.json.isMember, true);
		assert.equal(status.json.code, c.code);
		assert.ok(peer);

		// Binding record itself unchanged apart from credential hash.
		const s = await call(env, "GET", STATUS, { token: newMac });
		assert.equal(s.json?.bound, true);
		assert.equal(s.json?.boundAt, bound.json?.boundAt);
	});

	it("restore when not bound → 404 not_bound; other email cannot restore", async () => {
		const env = makeEnv();
		const tokenA = await membershipToken(env, EMAIL_A);
		const tokenB = await membershipToken(env, EMAIL_B);
		const c = await createCircle(env);
		await call(env, "POST", BIND, { token: tokenA, body: { circleId: c.circleId, memberId: c.owner, code: c.code } });
		const r = await call(env, "POST", RESTORE, { token: tokenB, body: {} });
		assert.equal(r.status, 404);
		assert.equal(r.json?.error, "not_bound");
	});

	it("restore after the bound member left → 409 not_member", async () => {
		const env = makeEnv();
		const token = await membershipToken(env, EMAIL_A);
		const c = await createCircle(env);
		const peer = await joinCircle(env, c.code);
		const b = await call(env, "POST", BIND, { token, body: { circleId: c.circleId, memberId: peer, code: c.code } });
		assert.equal(b.status, 200);
		await circleCall(env, { schemaVersion: 1, action: "leave", circleId: c.circleId, memberId: peer });
		const r = await call(env, "POST", RESTORE, { token });
		assert.equal(r.status, 409);
		assert.equal(r.json?.error, "not_member");
		const s = await call(env, "GET", STATUS, { token });
		assert.equal((s.json?.circle as { isMember: boolean }).isMember, false);
	});

	it("invalid JSON, non-object, unknown / private fields, oversized body are rejected", async () => {
		const env = makeEnv();
		const token = await membershipToken(env, EMAIL_A);
		const c = await createCircle(env);

		const bad = await call(env, "POST", BIND, { token, raw: "{not json" });
		assert.equal(bad.status, 400);
		assert.equal(bad.json?.error, "invalid_json");
		assert.equal((await call(env, "POST", BIND, { token, raw: "" })).json?.error, "invalid_json");
		assert.equal((await call(env, "POST", BIND, { token, raw: "[]" })).json?.error, "invalid_json");

		for (const extra of ["confide", "journal", "diary", "note", "email"]) {
			const r = await call(env, "POST", BIND, {
				token,
				body: { circleId: c.circleId, memberId: c.owner, code: c.code, [extra]: "private words" },
			});
			assert.equal(r.status, 400, extra);
			assert.equal(r.json?.error, "unknown_field");
			assert.equal(r.text.includes("private words"), false);
		}
		const restoreExtra = await call(env, "POST", RESTORE, { token, body: { memberId: c.owner } });
		assert.equal(restoreExtra.status, 400);
		assert.equal(restoreExtra.json?.error, "unknown_field");

		const big = await call(env, "POST", BIND, { token, raw: JSON.stringify({ pad: "x".repeat(5000) }) });
		assert.equal(big.status, 413);
		assert.equal(big.json?.error, "payload_too_large");

		assert.equal([...env.TIP_KV.m.keys()].some((k) => k.startsWith("account-circle:")), false);
		assert.equal(JSON.stringify([...env.TIP_KV.m.entries()]).includes("private words"), false);
	});

	it("503 when stores or pepper are missing", async () => {
		const env = makeEnv();
		const token = await membershipToken(env, EMAIL_A);
		const noPepper = await call({ ...env, RESTORE_OTP_PEPPER: " " }, "GET", STATUS, { token });
		assert.equal(noPepper.status, 503);
		assert.equal(noPepper.json?.error, "misconfigured");
		const noOtp = await call({ ...env, OTP_KV: undefined as never }, "GET", STATUS, { token });
		assert.equal(noOtp.status, 503);
	});
});
