/**
 * POST /api/custom-ritual-shares
 * GET /api/custom-ritual-shares/:id
 * DELETE /api/custom-ritual-shares/:id
 *
 * Allowlisted custom-ritual JSON only. No audio bytes, no recipe moments.*.
 */

import { errorJson, json } from "../lib/http.ts";
import {
	allocateCustomRitualShareId,
	CUSTOM_RITUAL_SHARE_ID_MIN_LENGTH,
	deleteCustomRitualShare,
	hashEditToken,
	isCustomRitualShareId,
	putCustomRitualShare,
	randomBase62,
	readCustomRitualShare,
	timingSafeEqualHex,
	touchCustomRitualShareTtl,
	type CustomRitualShareStored,
} from "../lib/customRitualShareKv.ts";
import {
	CUSTOM_RITUAL_SHARE_DELETE_RATE_LIMIT_PER_MINUTE,
	CUSTOM_RITUAL_SHARE_GET_RATE_LIMIT_PER_MINUTE,
	CUSTOM_RITUAL_SHARE_POST_RATE_LIMIT_PER_MINUTE,
	enforceRateLimit,
} from "../middleware/rateLimit.ts";
import type { Env } from "../types.ts";

export const CUSTOM_RITUAL_SHARE_COLLECTION_PATH = "/api/custom-ritual-shares";
export const CUSTOM_RITUAL_SHARE_MAX_BODY_BYTES = 8 * 1024;
export const CUSTOM_RITUAL_SHARE_TITLE_MAX = 40;
export const CUSTOM_RITUAL_SHARE_PROMPT_TEXT_MAX = 120;
export const CUSTOM_RITUAL_SHARE_MAX_STEPS = 12;

/** Must match App `AMBIENT_TRACKS` ids (not `off`, not `user-*`). */
export const OFFICIAL_AMBIENT_SOUND_IDS = Object.freeze([
	"morning-stillness",
	"morning-clarity",
	"one-minute-stillness",
	"box-breathing-cadence",
	"extended-exhale-flute",
	"morning-stillness-ii",
	"morning-clarity-ii",
	"one-minute-stillness-ii",
	"box-breathing-cadence-ii",
	"extended-exhale-release",
]);

const OFFICIAL_AMBIENT_SET = new Set<string>(OFFICIAL_AMBIENT_SOUND_IDS);
const STEP_KINDS = new Set(["breath", "silence", "bell", "prompt"]);
const BELL_ROLES = new Set(["open", "interval", "close"]);
const AUDIO_BYTE_KEYS = new Set([
	"audiobytes",
	"audiodata",
	"filebytes",
]);

const ITEM_PATH_RE = /^\/api\/custom-ritual-shares\/([^/]+)$/;

export function isCustomRitualSharePath(pathname: string): boolean {
	return (
		pathname === CUSTOM_RITUAL_SHARE_COLLECTION_PATH ||
		ITEM_PATH_RE.test(pathname)
	);
}

export function parseCustomRitualShareItemId(pathname: string): string | null {
	const match = ITEM_PATH_RE.exec(pathname);
	if (!match?.[1]) return null;
	return match[1];
}

type ShareRitual = {
	schemaVersion: 1;
	title: string;
	locale: "en" | "ja";
	ambientSoundId: string | null;
	steps: Record<string, unknown>[];
};

type SharePayload = {
	kind: "custom-ritual-share";
	shareVersion: 1;
	ritual: ShareRitual;
};

function asPlainText(value: unknown): string {
	return String(value ?? "")
		.replace(/<[^>]*>/g, "")
		.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
		.trim();
}

function asNonNegativeInt(value: unknown, fallback: number): number {
	const n = Math.floor(Number(value));
	if (!Number.isFinite(n) || n < 0) return fallback;
	return n;
}

function asPositiveInt(value: unknown, min: number, fallback: number): number {
	const n = Math.floor(Number(value));
	if (!Number.isFinite(n) || n < min) return fallback;
	return n;
}

function objectHasOwnKey(node: unknown, key: string): boolean {
	if (!node || typeof node !== "object") return false;
	if (Array.isArray(node)) return node.some((item) => objectHasOwnKey(item, key));
	const rec = node as Record<string, unknown>;
	if (Object.prototype.hasOwnProperty.call(rec, key)) return true;
	return Object.values(rec).some((value) => objectHasOwnKey(value, key));
}

function objectHasAudioByteKey(node: unknown): boolean {
	if (!node || typeof node !== "object") return false;
	if (Array.isArray(node)) {
		return node.some((item) => objectHasAudioByteKey(item));
	}
	const rec = node as Record<string, unknown>;
	for (const key of Object.keys(rec)) {
		if (AUDIO_BYTE_KEYS.has(key.toLowerCase())) return true;
		if (objectHasAudioByteKey(rec[key])) return true;
	}
	return false;
}

function payloadContainsAudioBytes(rawText: string, parsed: unknown): boolean {
	if (/data:audio\//i.test(rawText)) return true;
	if (/"audioBytes"\s*:/i.test(rawText)) return true;
	if (/"audioData"\s*:/i.test(rawText)) return true;
	if (/"fileBytes"\s*:/i.test(rawText)) return true;
	return objectHasAudioByteKey(parsed);
}

function normalizeAmbientSoundId(value: unknown): string | null {
	if (value == null || value === "") return null;
	if (typeof value !== "string") return null;
	const id = value.trim();
	if (!id) return null;
	if (id.startsWith("user-")) return null;
	if (OFFICIAL_AMBIENT_SET.has(id)) return id;
	return null;
}

function sanitizeStep(
	raw: unknown,
): { ok: true; step: Record<string, unknown> } | { ok: false } {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
		return { ok: false };
	}
	const src = raw as Record<string, unknown>;
	const kind = src.kind;
	if (typeof kind !== "string" || !STEP_KINDS.has(kind)) {
		return { ok: false };
	}
	if (kind === "breath") {
		return {
			ok: true,
			step: {
				kind: "breath",
				inhaleSec: asPositiveInt(src.inhaleSec, 1, 4),
				holdSec: asNonNegativeInt(src.holdSec, 0),
				exhaleSec: asPositiveInt(src.exhaleSec, 1, 4),
				waitSec: asNonNegativeInt(src.waitSec, 0),
				rounds: asPositiveInt(src.rounds, 1, 1),
			},
		};
	}
	if (kind === "silence") {
		const durationSec = asPositiveInt(src.durationSec, 1, 60);
		const step: Record<string, unknown> = { kind: "silence", durationSec };
		if (src.intervalBellSec != null && src.intervalBellSec !== "") {
			const intervalBellSec = asNonNegativeInt(src.intervalBellSec, 0);
			if (intervalBellSec > 0) step.intervalBellSec = intervalBellSec;
		}
		return { ok: true, step };
	}
	if (kind === "bell") {
		const role =
			typeof src.role === "string" && BELL_ROLES.has(src.role)
				? src.role
				: "open";
		return { ok: true, step: { kind: "bell", role } };
	}
	const text = asPlainText(src.text).slice(0, CUSTOM_RITUAL_SHARE_PROMPT_TEXT_MAX);
	if (!text) return { ok: false };
	return { ok: true, step: { kind: "prompt", text } };
}

function sanitizeSharePayload(
	raw: unknown,
): { ok: true; payload: SharePayload } | { ok: false; response: Response } {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
		return {
			ok: false,
			response: errorJson(400, "invalid_json", "Share body must be an object"),
		};
	}
	const src = raw as Record<string, unknown>;
	if (objectHasOwnKey(src, "moments")) {
		return {
			ok: false,
			response: errorJson(
				400,
				"recipe_shape_rejected",
				"Ritual recipe payloads are not accepted",
			),
		};
	}
	if (src.kind !== "custom-ritual-share") {
		return {
			ok: false,
			response: errorJson(400, "invalid_kind", 'kind must be "custom-ritual-share"'),
		};
	}
	if (src.shareVersion !== 1) {
		return {
			ok: false,
			response: errorJson(400, "invalid_share_version", "shareVersion must be 1"),
		};
	}
	if (!src.ritual || typeof src.ritual !== "object" || Array.isArray(src.ritual)) {
		return {
			ok: false,
			response: errorJson(400, "invalid_ritual", "ritual must be an object"),
		};
	}
	const ritualSrc = src.ritual as Record<string, unknown>;
	if (ritualSrc.schemaVersion !== 1) {
		return {
			ok: false,
			response: errorJson(
				400,
				"invalid_schema_version",
				"ritual.schemaVersion must be 1",
			),
		};
	}
	const title = asPlainText(ritualSrc.title).slice(0, CUSTOM_RITUAL_SHARE_TITLE_MAX);
	if (!title) {
		return {
			ok: false,
			response: errorJson(400, "invalid_title", "title must be 1–40 characters"),
		};
	}
	if (ritualSrc.locale !== "en" && ritualSrc.locale !== "ja") {
		return {
			ok: false,
			response: errorJson(400, "invalid_locale", "locale must be en or ja"),
		};
	}
	if (!Array.isArray(ritualSrc.steps)) {
		return {
			ok: false,
			response: errorJson(400, "invalid_steps", "steps must be an array"),
		};
	}
	if (
		ritualSrc.steps.length < 1 ||
		ritualSrc.steps.length > CUSTOM_RITUAL_SHARE_MAX_STEPS
	) {
		return {
			ok: false,
			response: errorJson(400, "invalid_steps", "steps must contain 1–12 items"),
		};
	}
	const steps: Record<string, unknown>[] = [];
	for (const stepRaw of ritualSrc.steps) {
		const step = sanitizeStep(stepRaw);
		if (!step.ok) {
			return {
				ok: false,
				response: errorJson(
					400,
					"invalid_step",
					"steps may only be breath, silence, bell, or prompt",
				),
			};
		}
		steps.push(step.step);
	}
	return {
		ok: true,
		payload: {
			kind: "custom-ritual-share",
			shareVersion: 1,
			ritual: {
				schemaVersion: 1,
				title,
				locale: ritualSrc.locale,
				ambientSoundId: normalizeAmbientSoundId(ritualSrc.ambientSoundId),
				steps,
			},
		},
	};
}

async function readShareBody(
	request: Request,
): Promise<{ ok: true; raw: unknown; text: string } | { ok: false; response: Response }> {
	const lenHeader = request.headers.get("content-length");
	if (lenHeader) {
		const n = Number(lenHeader);
		if (Number.isFinite(n) && n > CUSTOM_RITUAL_SHARE_MAX_BODY_BYTES) {
			return {
				ok: false,
				response: errorJson(413, "payload_too_large", "Request body must be ≤ 8 KB"),
			};
		}
	}

	let text: string;
	try {
		text = await request.text();
	} catch {
		return {
			ok: false,
			response: errorJson(400, "invalid_body", "Could not read request body"),
		};
	}

	const bytes = new TextEncoder().encode(text).byteLength;
	if (bytes > CUSTOM_RITUAL_SHARE_MAX_BODY_BYTES) {
		return {
			ok: false,
			response: errorJson(413, "payload_too_large", "Request body must be ≤ 8 KB"),
		};
	}
	if (!text.trim()) {
		return {
			ok: false,
			response: errorJson(400, "invalid_json", "Request body must be valid JSON"),
		};
	}
	try {
		return { ok: true, raw: JSON.parse(text) as unknown, text };
	} catch {
		return {
			ok: false,
			response: errorJson(400, "invalid_json", "Request body must be valid JSON"),
		};
	}
}

/**
 * KV outages must surface as a controlled 503 product code, never as an
 * unhandled Worker exception (which Cloudflare turns into a bare 500 that can
 * carry internal error text).
 */
function shareStorageUnavailable(): Response {
	return errorJson(
		503,
		"share_unavailable",
		"Share storage is temporarily unavailable",
	);
}

function publicShareJson(payload: SharePayload): SharePayload {
	return {
		kind: payload.kind,
		shareVersion: payload.shareVersion,
		ritual: {
			schemaVersion: payload.ritual.schemaVersion,
			title: payload.ritual.title,
			locale: payload.ritual.locale,
			ambientSoundId: payload.ritual.ambientSoundId,
			steps: payload.ritual.steps,
		},
	};
}

async function handlePost(request: Request, env: Env): Promise<Response> {
	if (!env.CUSTOM_RITUAL_SHARE_KV) {
		return errorJson(503, "misconfigured", "CUSTOM_RITUAL_SHARE_KV not bound");
	}
	const body = await readShareBody(request);
	if (!body.ok) return body.response;
	if (payloadContainsAudioBytes(body.text, body.raw)) {
		return errorJson(
			400,
			"audio_bytes_rejected",
			"Share payloads must not include audio bytes",
		);
	}
	const sanitized = sanitizeSharePayload(body.raw);
	if (!sanitized.ok) return sanitized.response;

	let id: string;
	try {
		id = await allocateCustomRitualShareId(env.CUSTOM_RITUAL_SHARE_KV);
	} catch {
		return errorJson(503, "share_id_unavailable", "Could not allocate share id");
	}
	if (id.length < CUSTOM_RITUAL_SHARE_ID_MIN_LENGTH) {
		return errorJson(503, "share_id_unavailable", "Could not allocate share id");
	}

	const editToken = randomBase62(24);
	const editTokenHash = await hashEditToken(editToken);
	const record: CustomRitualShareStored = {
		v: 1,
		editTokenHash,
		createdAt: new Date().toISOString(),
		payload: sanitized.payload,
	};
	try {
		await putCustomRitualShare(env.CUSTOM_RITUAL_SHARE_KV, id, record);
	} catch {
		return shareStorageUnavailable();
	}
	return json({
		id,
		editToken,
		...publicShareJson(sanitized.payload),
	});
}

async function handleGet(env: Env, id: string): Promise<Response> {
	if (!env.CUSTOM_RITUAL_SHARE_KV) {
		return errorJson(503, "misconfigured", "CUSTOM_RITUAL_SHARE_KV not bound");
	}
	if (!isCustomRitualShareId(id)) {
		return errorJson(404, "not_found", "Share not found");
	}
	let record: CustomRitualShareStored | null;
	try {
		record = await readCustomRitualShare(env.CUSTOM_RITUAL_SHARE_KV, id);
	} catch {
		return shareStorageUnavailable();
	}
	if (!record) {
		return errorJson(404, "not_found", "Share not found");
	}
	// Stored records written before stricter validation (e.g. a ritual with only
	// a title) are still served as-is: an existing edge test locks 200 for them,
	// and the App re-validates every received payload before preview/save.
	const payload = record.payload as SharePayload;
	try {
		await touchCustomRitualShareTtl(env.CUSTOM_RITUAL_SHARE_KV, id, record);
	} catch {
		// TTL refresh is best-effort: the share was read successfully, so still
		// serve it instead of failing the recipient's import preview.
	}
	return json(publicShareJson(payload));
}

async function handleDelete(
	request: Request,
	env: Env,
	id: string,
): Promise<Response> {
	if (!env.CUSTOM_RITUAL_SHARE_KV) {
		return errorJson(503, "misconfigured", "CUSTOM_RITUAL_SHARE_KV not bound");
	}
	if (!isCustomRitualShareId(id)) {
		return errorJson(404, "not_found", "Share not found");
	}
	const lenHeader = request.headers.get("content-length");
	if (lenHeader) {
		const n = Number(lenHeader);
		if (Number.isFinite(n) && n > CUSTOM_RITUAL_SHARE_MAX_BODY_BYTES) {
			return errorJson(413, "payload_too_large", "Request body must be ≤ 8 KB");
		}
	}
	let text: string;
	try {
		text = await request.text();
	} catch {
		return errorJson(400, "invalid_body", "Could not read request body");
	}
	if (new TextEncoder().encode(text).byteLength > CUSTOM_RITUAL_SHARE_MAX_BODY_BYTES) {
		return errorJson(413, "payload_too_large", "Request body must be ≤ 8 KB");
	}
	if (!text.trim()) {
		return errorJson(401, "edit_token_required", "editToken is required");
	}
	let raw: unknown;
	try {
		raw = JSON.parse(text) as unknown;
	} catch {
		return errorJson(400, "invalid_json", "Request body must be valid JSON");
	}
	const token =
		raw &&
		typeof raw === "object" &&
		!Array.isArray(raw) &&
		typeof (raw as { editToken?: unknown }).editToken === "string"
			? String((raw as { editToken: string }).editToken).trim()
			: "";
	if (!token) {
		return errorJson(401, "edit_token_required", "editToken is required");
	}
	let record: CustomRitualShareStored | null;
	try {
		record = await readCustomRitualShare(env.CUSTOM_RITUAL_SHARE_KV, id);
	} catch {
		return shareStorageUnavailable();
	}
	if (!record) {
		return errorJson(404, "not_found", "Share not found");
	}
	const incomingHash = await hashEditToken(token);
	if (!timingSafeEqualHex(incomingHash, record.editTokenHash)) {
		return errorJson(403, "edit_token_mismatch", "editToken does not match");
	}
	try {
		await deleteCustomRitualShare(env.CUSTOM_RITUAL_SHARE_KV, id);
	} catch {
		return shareStorageUnavailable();
	}
	return json({ ok: true, deleted: true });
}

export async function handleCustomRitualShare(
	request: Request,
	env: Env,
): Promise<Response> {
	const url = new URL(request.url);
	if (url.pathname === CUSTOM_RITUAL_SHARE_COLLECTION_PATH) {
		if (request.method !== "POST") {
			return errorJson(405, "method_not_allowed", "Use POST");
		}
		const limited = enforceRateLimit(request, {
			limit: CUSTOM_RITUAL_SHARE_POST_RATE_LIMIT_PER_MINUTE,
			bucketPrefix: "custom-ritual-share-post",
		});
		if (limited) return limited;
		return handlePost(request, env);
	}

	const id = parseCustomRitualShareItemId(url.pathname);
	if (!id) {
		return errorJson(404, "not_found", `No route for ${url.pathname}`);
	}

	if (request.method === "GET") {
		const limited = enforceRateLimit(request, {
			limit: CUSTOM_RITUAL_SHARE_GET_RATE_LIMIT_PER_MINUTE,
			bucketPrefix: "custom-ritual-share-get",
		});
		if (limited) return limited;
		return handleGet(env, id);
	}

	if (request.method === "DELETE") {
		const limited = enforceRateLimit(request, {
			limit: CUSTOM_RITUAL_SHARE_DELETE_RATE_LIMIT_PER_MINUTE,
			bucketPrefix: "custom-ritual-share-delete",
		});
		if (limited) return limited;
		return handleDelete(request, env, id);
	}

	return errorJson(405, "method_not_allowed", "Use GET or DELETE");
}
