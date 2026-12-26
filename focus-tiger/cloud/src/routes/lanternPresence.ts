/**
 * POST /api/lantern-presence
 * Anonymous Quiet Together / Global Lanterns — peek | heartbeat | leave.
 * No email, no account. Session id is ephemeral.
 */

import { errorJson, json } from "../lib/http";
import {
	LANTERN_PRESENCE_KV_KEY,
	LANTERN_PRESENCE_MAX_SESSIONS,
	LANTERN_PRESENCE_SCHEMA_VERSION,
	LANTERN_PRESENCE_TTL_MS,
	applyLanternHeartbeat,
	applyLanternLeave,
	countLanternSessions,
	isLanternSessionId,
	parseLanternPresenceRecord,
	type LanternSessions,
} from "../lib/lanternPresenceKv";
import type { Env } from "../types";

const ACTIONS = new Set(["peek", "heartbeat", "leave"]);

type KvLike = { get(key: string): Promise<string | null>; put(key: string, value: string): Promise<void> };

async function loadSessions(kv: KvLike) {
	const raw = await kv.get(LANTERN_PRESENCE_KV_KEY);
	const record = parseLanternPresenceRecord(raw);
	return record.sessions;
}

/**
 * A stored expiry can only be at most one TTL ahead of the writer's clock.
 * Allow generous clock skew, but drop corrupted far-future expiries (e.g.
 * 1e308) that would otherwise count forever and, because the cap keeps the
 * latest expiries, evict real sitters on the next heartbeat.
 */
const LANTERN_PRESENCE_MAX_FUTURE_SKEW_MS = 10 * 60_000;

function dropImplausibleLanternExpiries(
	sessions: LanternSessions,
	nowMs: number,
): LanternSessions {
	const horizon = nowMs + LANTERN_PRESENCE_TTL_MS + LANTERN_PRESENCE_MAX_FUTURE_SKEW_MS;
	const out: LanternSessions = {};
	for (const [id, exp] of Object.entries(sessions)) {
		const expiry = Number(exp);
		if (Number.isFinite(expiry) && expiry > horizon) continue;
		out[id] = exp;
	}
	return out;
}

function boundedSitting(sitting: number): number {
	return Math.min(sitting, LANTERN_PRESENCE_MAX_SESSIONS);
}

async function saveSessions(kv: KvLike, sessions: Record<string, number>) {
	await kv.put(
		LANTERN_PRESENCE_KV_KEY,
		JSON.stringify({
			schemaVersion: LANTERN_PRESENCE_SCHEMA_VERSION,
			sessions,
		}),
	);
}

/**
 * @param {Request} request
 * @param {Env} env
 */
export async function handleLanternPresence(
	request: Request,
	env: Env,
	nowMs = Date.now(),
): Promise<Response> {
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return errorJson(400, "invalid_json", "Request body must be valid JSON");
	}
	if (!body || typeof body !== "object" || Array.isArray(body)) {
		return errorJson(400, "invalid_body", "Request body must be a JSON object");
	}
	const o = body as Record<string, unknown>;
	if (o.schemaVersion !== LANTERN_PRESENCE_SCHEMA_VERSION) {
		return errorJson(400, "bad_schema", "Unsupported schemaVersion");
	}
	const action = typeof o.action === "string" ? o.action : "";
	if (!ACTIONS.has(action)) {
		return errorJson(400, "bad_action", "action must be peek, heartbeat, or leave");
	}

	const kv = env.TIP_KV;
	if (!kv) {
		return errorJson(500, "kv_missing", "Presence store unavailable");
	}

	// nowMs is server-side (injectable for tests). A non-finite clock would
	// store null expiries / miscount, so fall back to the real clock.
	const now = Number.isFinite(nowMs) ? nowMs : Date.now();

	try {
		if (action === "peek") {
			const sessions = dropImplausibleLanternExpiries(await loadSessions(kv), now);
			const sitting = boundedSitting(countLanternSessions(sessions, now));
			return json({
				ok: true,
				schemaVersion: LANTERN_PRESENCE_SCHEMA_VERSION,
				sitting,
			});
		}

		const sessionId =
			typeof o.sessionId === "string" ? o.sessionId.trim() : "";
		if (!isLanternSessionId(sessionId)) {
			return errorJson(400, "bad_session_id", "sessionId must be a UUID");
		}

		const sessions = dropImplausibleLanternExpiries(await loadSessions(kv), now);
		const next =
			action === "heartbeat"
				? applyLanternHeartbeat(sessions, sessionId, now)
				: applyLanternLeave(sessions, sessionId, now);
		await saveSessions(kv, next);
		return json({
			ok: true,
			schemaVersion: LANTERN_PRESENCE_SCHEMA_VERSION,
			sitting: boundedSitting(countLanternSessions(next, now)),
		});
	} catch {
		return errorJson(500, "kv_failed", "Could not update presence");
	}
}
