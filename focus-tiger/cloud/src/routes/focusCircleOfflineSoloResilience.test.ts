/**
 * Focus Circle + Lantern Presence cloud routes: input validation, solo /
 * zero-online boundaries, out-of-range was-here timestamps, and zero-PII
 * error payloads.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { register } from "node:module";

// focusCircle.ts / lanternPresence.ts use extensionless relative imports
// (bundler resolution). Node 24 native type stripping does not resolve those,
// so register the repo's cloud TS loader (adds ".ts") before importing routes.
register("../../scripts/cloud-ts-loader.mjs", import.meta.url);
const { handleFocusCircle } = (await import("./focusCircle.ts")) as typeof import("./focusCircle.ts");
const { handleLanternPresence } = (await import("./lanternPresence.ts")) as typeof import("./lanternPresence.ts");
import {
	isFocusCircleEpochMs,
	toLocalDayKey,
} from "../lib/focusCircleWasHereKv.ts";

type Store = Map<string, string>;

function makeKv(opts: { failGet?: boolean; failPut?: boolean } = {}) {
	const m: Store = new Map();
	return {
		m,
		async get(k: string) {
			if (opts.failGet) throw new Error("KV GET failed for " + k + " ip=203.0.113.9");
			return m.has(k) ? (m.get(k) as string) : null;
		},
		async put(k: string, v: string) {
			if (opts.failPut) throw new Error("KV PUT failed: ENOSPC /secret/path");
			m.set(k, v);
		},
		async delete(k: string) {
			m.delete(k);
		},
	};
}

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";
const NOW = Date.parse("2026-12-26T04:00:00.000Z");

function post(body: unknown, raw?: string) {
	return new Request("https://cloud.test/api/focus-circle", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			"cf-connecting-ip": "203.0.113.9",
			"x-user-email": "person@example.com",
		},
		body: raw ?? JSON.stringify(body),
	});
}

async function call(
	handler: typeof handleFocusCircle,
	env: unknown,
	body: unknown,
	raw?: string,
) {
	const res = await handler(post(body, raw), env as never, NOW);
	const text = await res.text();
	let json: Record<string, unknown> | null = null;
	try {
		json = JSON.parse(text) as Record<string, unknown>;
	} catch {
		json = null;
	}
	return { status: res.status, text, json };
}

const PII = /203\.0\.113\.9|person@example\.com|ENOSPC|\/secret\/path|KV GET failed|at \w+ \(/;

async function createCircle(env: unknown) {
	const r = await call(handleFocusCircle, env, {
		schemaVersion: 1,
		action: "create",
		memberId: A,
	});
	assert.equal(r.status, 200);
	return r.json as { circleId: string; code: string };
}

describe("focus circle cloud resilience", () => {
	it("rejects invalid JSON, non-object bodies, bad schema and bad actions with controlled 400s", async () => {
		const env = { TIP_KV: makeKv() };
		for (const handler of [handleFocusCircle, handleLanternPresence]) {
			const bad = await call(handler, env, null, "{not json");
			assert.equal(bad.status, 400);
			assert.equal(bad.json?.error, "invalid_json");
			const empty = await call(handler, env, null, "");
			assert.equal(empty.status, 400);
			assert.equal(empty.json?.error, "invalid_json");
			for (const body of [[], "str", 5, null, true]) {
				const r = await call(handler, env, body);
				assert.equal(r.status, 400, JSON.stringify(body));
				assert.ok(["invalid_body", "invalid_json"].includes(String(r.json?.error)));
			}
			const schema = await call(handler, env, { schemaVersion: 2, action: "peek" });
			assert.equal(schema.status, 400);
			assert.equal(schema.json?.error, "bad_schema");
			for (const action of ["__proto__", "constructor", "toString", "", 7, null]) {
				const r = await call(handler, env, { schemaVersion: 1, action });
				assert.equal(r.status, 400, String(action));
				assert.equal(r.json?.error, "bad_action");
			}
		}
		assert.equal(({} as Record<string, unknown>).polluted, undefined);
	});

	it("rejects malformed ids, codes, oversized fields and prototype keys without echoing input", async () => {
		const kv = makeKv();
		const env = { TIP_KV: kv };
		const huge = "x".repeat(50_000);
		const cases: Array<[Record<string, unknown>, string]> = [
			[{ action: "create", memberId: "__proto__" }, "bad_member_id"],
			[{ action: "create", memberId: huge }, "bad_member_id"],
			[{ action: "create" }, "bad_member_id"],
			[{ action: "join", code: "__proto__", memberId: A }, "bad_code"],
			[{ action: "join", code: huge, memberId: A }, "bad_code"],
			[{ action: "join", code: "ABC234", memberId: "constructor" }, "bad_member_id"],
			[{ action: "beside_join", code: "__proto__", memberId: A }, "bad_beside_code"],
			[{ action: "status", circleId: "__proto__", memberId: A }, "bad_circle_id"],
			[{ action: "status", circleId: huge, memberId: A }, "bad_circle_id"],
			[{ action: "presence_peek", circleId: C, memberId: { toString: "x" } }, "bad_member_id"],
		];
		for (const [body, code] of cases) {
			const r = await call(handleFocusCircle, env, { schemaVersion: 1, ...body });
			assert.equal(r.status, 400, JSON.stringify(body).slice(0, 80));
			assert.equal(r.json?.error, code);
			assert.ok(!r.text.includes("xxxx"), "echoed oversized input");
			assert.ok(r.text.length < 600);
		}
		for (const sessionId of ["__proto__", "constructor", huge, "", 12]) {
			const r = await call(handleLanternPresence, env, {
				schemaVersion: 1,
				action: "heartbeat",
				sessionId,
			});
			assert.equal(r.status, 400);
			assert.equal(r.json?.error, "bad_session_id");
		}
		assert.equal(kv.m.size, 0, "invalid input must not write KV");
		assert.equal(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted"), false);
	});

	it("solo circle reports counts of 1 / 0 others, and last member leaving deletes the circle", async () => {
		const kv = makeKv();
		const env = { TIP_KV: kv };
		const c = await createCircle(env);
		const status = await call(handleFocusCircle, env, {
			schemaVersion: 1,
			action: "status",
			circleId: c.circleId,
			memberId: A,
		});
		assert.equal(status.status, 200);
		assert.equal(status.json?.memberCount, 1);
		assert.equal(status.json?.onlineCount, 1);
		const peek = await call(handleFocusCircle, env, {
			schemaVersion: 1,
			action: "presence_peek",
			circleId: c.circleId,
			memberId: A,
			viewerDayKey: "2026-12-26",
		});
		assert.equal(peek.status, 200);
		assert.equal(peek.json?.sittingOthers, 0);
		assert.equal(peek.json?.hereTodayOthers, 0);
		const hb = await call(handleFocusCircle, env, {
			schemaVersion: 1,
			action: "presence_heartbeat",
			circleId: c.circleId,
			memberId: A,
		});
		assert.equal(hb.json?.sittingOthers, 0);
		const leave = await call(handleFocusCircle, env, {
			schemaVersion: 1,
			action: "leave",
			circleId: c.circleId,
			memberId: A,
		});
		assert.equal(leave.status, 200);
		assert.equal(leave.json?.memberCount, 0);
		assert.equal(kv.m.size, 0, "empty circle left KV residue");
		const after = await call(handleFocusCircle, env, {
			schemaVersion: 1,
			action: "status",
			circleId: c.circleId,
			memberId: A,
		});
		assert.equal(after.status, 404);
		assert.equal(after.json?.error, "circle_not_found");
		const leaveAgain = await call(handleFocusCircle, env, {
			schemaVersion: 1,
			action: "leave",
			circleId: c.circleId,
			memberId: A,
		});
		assert.equal(leaveAgain.status, 404);
	});

	it("expired presence entries drop out of sitting and online counts", async () => {
		const kv = makeKv();
		const env = { TIP_KV: kv };
		const c = await createCircle(env);
		await call(handleFocusCircle, env, { schemaVersion: 1, action: "join", code: c.code, memberId: B });
		await call(handleFocusCircle, env, { schemaVersion: 1, action: "presence_heartbeat", circleId: c.circleId, memberId: B });
		const live = await call(handleFocusCircle, env, { schemaVersion: 1, action: "presence_peek", circleId: c.circleId, memberId: A });
		assert.equal(live.json?.sittingOthers, 1);
		const later = await handleFocusCircle(
			post({ schemaVersion: 1, action: "presence_peek", circleId: c.circleId, memberId: A }),
			env as never,
			NOW + 10 * 60_000,
		);
		const laterJson = (await later.json()) as Record<string, unknown>;
		assert.equal(laterJson.sittingOthers, 0);
		const statusLater = await handleFocusCircle(
			post({ schemaVersion: 1, action: "status", circleId: c.circleId, memberId: A }),
			env as never,
			NOW + 10 * 60_000,
		);
		const statusJson = (await statusLater.json()) as Record<string, unknown>;
		assert.equal(statusJson.onlineCount, 1, "only the caller who just touched status is online");
	});

	it("out-of-range was-here timestamps never poison presence_peek or status", async () => {
		assert.equal(isFocusCircleEpochMs(NOW), true);
		assert.equal(isFocusCircleEpochMs(1e20), false);
		assert.equal(isFocusCircleEpochMs(-1e20), false);
		assert.equal(isFocusCircleEpochMs(Number.NaN), false);
		assert.equal(isFocusCircleEpochMs("1700000000000"), false);
		assert.equal(toLocalDayKey(1e20, "UTC"), "");
		assert.equal(toLocalDayKey(Number.NaN, "UTC"), "");
		assert.equal(toLocalDayKey(NOW, "UTC"), "2026-12-26");

		const kv = makeKv();
		const env = { TIP_KV: kv };
		const c = await createCircle(env);
		await call(handleFocusCircle, env, { schemaVersion: 1, action: "join", code: c.code, memberId: B });
		for (const markedAtMs of [1e20, -1e20, 8.64e15 + 1]) {
			const mark = await call(handleFocusCircle, env, {
				schemaVersion: 1,
				action: "was_here_mark",
				circleId: c.circleId,
				memberId: B,
				markerDayKey: "2026-12-26",
				markedAtMs,
			});
			assert.equal(mark.status, 200, String(markedAtMs));
			const stored = JSON.parse(kv.m.get("circle:v1:here:" + c.circleId) as string) as {
				members: Record<string, { markedAtMs: number }>;
			};
			assert.equal(stored.members[B].markedAtMs, NOW, "out-of-range timestamp was stored");
			const peek = await call(handleFocusCircle, env, {
				schemaVersion: 1,
				action: "presence_peek",
				circleId: c.circleId,
				memberId: A,
				viewerDayKey: "2026-12-26",
			});
			assert.equal(peek.status, 200);
			assert.equal(peek.json?.hereTodayOthers, 1);
		}

		// Already-poisoned KV (written before this fix) must not 500 either.
		kv.m.set(
			"circle:v1:here:" + c.circleId,
			JSON.stringify({
				schemaVersion: 1,
				members: { [B]: { markedAtMs: 1e20, markerDayKey: "2026-12-26" } },
			}),
		);
		const poisonedPeek = await call(handleFocusCircle, env, {
			schemaVersion: 1,
			action: "presence_peek",
			circleId: c.circleId,
			memberId: A,
			viewerDayKey: "2026-12-26",
		});
		assert.equal(poisonedPeek.status, 200);
		assert.equal(poisonedPeek.json?.hereTodayOthers, 0);
		const poisonedStatus = await call(handleFocusCircle, env, {
			schemaVersion: 1,
			action: "status",
			circleId: c.circleId,
			memberId: A,
			viewerDayKey: "2026-12-26",
		});
		assert.equal(poisonedStatus.status, 200);
	});

	it("lantern room: zero sitting, solo heartbeat, unknown leave, expired sessions", async () => {
		const kv = makeKv();
		const env = { TIP_KV: kv };
		const peek0 = await call(handleLanternPresence, env, { schemaVersion: 1, action: "peek" });
		assert.equal(peek0.status, 200);
		assert.equal(peek0.json?.sitting, 0);
		const hb = await call(handleLanternPresence, env, { schemaVersion: 1, action: "heartbeat", sessionId: A });
		assert.equal(hb.json?.sitting, 1);
		const unknownLeave = await call(handleLanternPresence, env, { schemaVersion: 1, action: "leave", sessionId: B });
		assert.equal(unknownLeave.status, 200);
		assert.equal(unknownLeave.json?.sitting, 1);
		const expired = await handleLanternPresence(
			post({ schemaVersion: 1, action: "peek" }),
			env as never,
			NOW + 10 * 60_000,
		);
		assert.equal(((await expired.json()) as Record<string, unknown>).sitting, 0);
		const leave = await call(handleLanternPresence, env, { schemaVersion: 1, action: "leave", sessionId: A });
		assert.equal(leave.json?.sitting, 0);
		// Corrupt KV record degrades to an empty room instead of 500.
		kv.m.set("lantern:v1:live", "{broken");
		const corrupt = await call(handleLanternPresence, env, { schemaVersion: 1, action: "peek" });
		assert.equal(corrupt.status, 200);
		assert.equal(corrupt.json?.sitting, 0);
	});

	it("KV failures and missing KV return controlled 500 codes without PII or internals", async () => {
		const missing = await call(handleFocusCircle, {}, { schemaVersion: 1, action: "create", memberId: A });
		assert.equal(missing.status, 500);
		assert.equal(missing.json?.error, "kv_missing");
		const missingLantern = await call(handleLanternPresence, {}, { schemaVersion: 1, action: "peek" });
		assert.equal(missingLantern.status, 500);
		assert.equal(missingLantern.json?.error, "kv_missing");

		const failing = { TIP_KV: makeKv({ failGet: true }) };
		const r = await call(handleFocusCircle, failing, { schemaVersion: 1, action: "status", circleId: C, memberId: A });
		assert.equal(r.status, 500);
		assert.equal(r.json?.error, "kv_failed");
		assert.doesNotMatch(r.text, PII);
		const l = await call(handleLanternPresence, failing, { schemaVersion: 1, action: "heartbeat", sessionId: A });
		assert.equal(l.status, 500);
		assert.equal(l.json?.error, "kv_failed");
		assert.doesNotMatch(l.text, PII);

		const putFail = { TIP_KV: makeKv({ failPut: true }) };
		const p = await call(handleFocusCircle, putFail, { schemaVersion: 1, action: "create", memberId: A });
		assert.equal(p.status, 500);
		assert.equal(p.json?.error, "kv_failed");
		assert.doesNotMatch(p.text, PII);
	});

	it("responses never echo request headers, IP, email or free text fields", async () => {
		const kv = makeKv();
		const env = { TIP_KV: kv };
		const c = await createCircle(env);
		const r = await call(handleFocusCircle, env, {
			schemaVersion: 1,
			action: "identity_set",
			circleId: c.circleId,
			memberId: A,
			nickname: "Quiet",
			badgeKey: "tiger",
			email: "person@example.com",
		});
		assert.equal(r.status, 200);
		const peek = await call(handleFocusCircle, env, { schemaVersion: 1, action: "witness_peek", circleId: c.circleId, memberId: A });
		assert.equal(peek.status, 200);
		for (const text of [r.text, peek.text, ...kv.m.values()]) {
			assert.doesNotMatch(text, PII);
		}
		const badNick = await call(handleFocusCircle, env, {
			schemaVersion: 1,
			action: "identity_set",
			circleId: c.circleId,
			memberId: A,
			nickname: "secret-".repeat(20),
			badgeKey: null,
		});
		assert.equal(badNick.status, 400);
		assert.ok(!badNick.text.includes("secret-"));
		const nonMember = await call(handleFocusCircle, env, { schemaVersion: 1, action: "witness_peek", circleId: c.circleId, memberId: C });
		assert.equal(nonMember.status, 403);
		assert.equal(nonMember.json?.error, "not_member");
	});
});
