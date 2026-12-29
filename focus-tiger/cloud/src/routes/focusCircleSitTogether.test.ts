/** T154-K1 Small Circle · Shared Practice sit-together + 4-state silent presence. */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { register } from "node:module";

register("../../scripts/cloud-ts-loader.mjs", import.meta.url);
const { handleFocusCircle } = (await import("./focusCircle.ts")) as typeof import("./focusCircle.ts");
const { circleSharedSitKvKey } = (await import("../lib/focusCircleSharedSitKv.ts")) as typeof import("../lib/focusCircleSharedSitKv.ts");
const { circlePresenceKvKey } = (await import("../lib/focusCirclePresenceKv.ts")) as typeof import("../lib/focusCirclePresenceKv.ts");

function makeKv() {
	const m = new Map<string, string>();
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

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";
const X = "99999999-9999-4999-8999-999999999999";
const NOW = Date.parse("2026-12-29T08:00:00.000Z");

async function call(env: unknown, body: unknown, nowMs = NOW) {
	const req = new Request("https://cloud.test/api/focus-circle", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	const res = await handleFocusCircle(req, env as never, nowMs);
	const json = (await res.json()) as Record<string, any>;
	return { status: res.status, json };
}

async function setup() {
	const kv = makeKv();
	const env = { TIP_KV: kv };
	const created = await call(env, { schemaVersion: 1, action: "create", memberId: A });
	const circleId = String(created.json.circleId);
	const code = String(created.json.code);
	await call(env, { schemaVersion: 1, action: "join", code, memberId: B });
	await call(env, { schemaVersion: 1, action: "join", code, memberId: C });
	return { kv, env, circleId };
}

describe("T154-K1 shared sit sit_start", () => {
	for (const d of [5, 10, 20]) {
		it(`starts a ${d}-minute sit with authoritative timestamps`, async () => {
			const { env, circleId } = await setup();
			const r = await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: A, durationMin: d });
			assert.equal(r.status, 200);
			assert.equal(r.json.created, true);
			assert.equal(r.json.active, true);
			assert.equal(r.json.serverNowMs, NOW);
			assert.equal(r.json.sit.startsAtMs, NOW + 10_000);
			assert.equal(r.json.sit.durationMin, d);
			assert.equal(r.json.sit.endsAtMs, NOW + 10_000 + d * 60_000);
			assert.equal(r.json.sit.phase, "countdown");
			assert.equal(r.json.sit.participantCount, 1);
			assert.deepEqual(r.json.sit.participants.map((p: any) => p.memberId), [A]);
		});
	}

	it("rejects non-whitelisted or non-integer durations", async () => {
		const { env, circleId } = await setup();
		for (const durationMin of [0, 7, 15, 30, 5.5, "10", null, undefined, -5, [10]]) {
			const r = await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: A, durationMin });
			assert.equal(r.status, 400, String(durationMin));
			assert.equal(r.json.error, "bad_duration");
		}
	});

	it("clamps countdownSec into 0..60 and rejects non-numeric", async () => {
		const { env, circleId } = await setup();
		const zero = await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: A, durationMin: 5, countdownSec: -4 });
		assert.equal(zero.json.sit.startsAtMs, NOW);
		assert.equal(zero.json.sit.phase, "sitting");
		const big = await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: B, durationMin: 5, countdownSec: 999 });
		assert.equal(big.json.created, false, "live sit is joined, not restarted");
		assert.equal(big.json.sit.startsAtMs, NOW);
		const bad = await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: A, durationMin: 5, countdownSec: "x" });
		assert.equal(bad.status, 400);
	});

	it("clamps countdownSec to 60 on a fresh sit", async () => {
		const { env, circleId } = await setup();
		const r = await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: A, durationMin: 10, countdownSec: 500 });
		assert.equal(r.json.sit.startsAtMs, NOW + 60_000);
	});

	it("second sit_start while live joins idempotently without changing timing", async () => {
		const { env, circleId } = await setup();
		const first = await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: A, durationMin: 10 });
		const second = await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: B, durationMin: 20, countdownSec: 0 }, NOW + 1000);
		assert.equal(second.json.created, false);
		assert.equal(second.json.sit.sessionId, first.json.sit.sessionId);
		assert.equal(second.json.sit.durationMin, 10);
		assert.equal(second.json.sit.startsAtMs, first.json.sit.startsAtMs);
		const again = await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: B, durationMin: 20 }, NOW + 2000);
		assert.equal(again.json.sit.participantCount, 2);
	});

	it("after endsAtMs a new sit_start replaces the finished sit", async () => {
		const { env, circleId } = await setup();
		const first = await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: A, durationMin: 5, countdownSec: 0 });
		const end = first.json.sit.endsAtMs;
		const fresh = await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: B, durationMin: 20 }, end);
		assert.equal(fresh.json.created, true);
		assert.notEqual(fresh.json.sit.sessionId, first.json.sit.sessionId);
		assert.equal(fresh.json.sit.durationMin, 20);
		assert.deepEqual(fresh.json.sit.participants.map((p: any) => p.memberId), [B]);
	});

	it("rejects non-members with 403", async () => {
		const { env, circleId } = await setup();
		for (const action of ["sit_start", "sit_join", "sit_leave", "sit_peek"]) {
			const r = await call(env, { schemaVersion: 1, action, circleId, memberId: X, durationMin: 5 });
			assert.equal(r.status, 403, action);
		}
	});
});

describe("T154-K1 shared sit join / leave / peek", () => {
	it("sit_join is idempotent for repeated joins", async () => {
		const { env, circleId } = await setup();
		await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: A, durationMin: 10 });
		await call(env, { schemaVersion: 1, action: "sit_join", circleId, memberId: B }, NOW + 1000);
		const again = await call(env, { schemaVersion: 1, action: "sit_join", circleId, memberId: B }, NOW + 2000);
		assert.equal(again.json.active, true);
		assert.equal(again.json.sit.participantCount, 2);
		const b = again.json.sit.participants.find((p: any) => p.memberId === B);
		assert.equal(b.joinedAtMs, NOW + 1000);
	});

	it("sit_join with no sit or after end returns active:false, sit:null", async () => {
		const { env, circleId } = await setup();
		const none = await call(env, { schemaVersion: 1, action: "sit_join", circleId, memberId: B });
		assert.equal(none.status, 200);
		assert.equal(none.json.active, false);
		assert.equal(none.json.sit, null);
		const started = await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: A, durationMin: 5, countdownSec: 0 });
		const late = await call(env, { schemaVersion: 1, action: "sit_join", circleId, memberId: B }, started.json.sit.endsAtMs + 1);
		assert.equal(late.json.active, false);
		assert.equal(late.json.sit, null);
	});

	it("sit_peek reports phases and prunes after the finished grace window", async () => {
		const { kv, env, circleId } = await setup();
		const started = await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: A, durationMin: 5 });
		const { startsAtMs, endsAtMs } = started.json.sit;
		const cd = await call(env, { schemaVersion: 1, action: "sit_peek", circleId, memberId: B }, NOW + 1000);
		assert.equal(cd.json.sit.phase, "countdown");
		assert.equal(cd.json.serverNowMs, NOW + 1000);
		const st = await call(env, { schemaVersion: 1, action: "sit_peek", circleId, memberId: B }, startsAtMs);
		assert.equal(st.json.sit.phase, "sitting");
		assert.equal(st.json.active, true);
		const fin = await call(env, { schemaVersion: 1, action: "sit_peek", circleId, memberId: B }, endsAtMs);
		assert.equal(fin.json.sit.phase, "finished");
		assert.equal(fin.json.active, false);
		assert.ok(kv.m.has(circleSharedSitKvKey(circleId)));
		const gone = await call(env, { schemaVersion: 1, action: "sit_peek", circleId, memberId: B }, endsAtMs + 60_000);
		assert.equal(gone.json.sit, null);
		assert.equal(gone.json.active, false);
		assert.equal(kv.m.has(circleSharedSitKvKey(circleId)), false);
	});

	it("sit_leave removes the member, is idempotent, and clears when the last participant leaves", async () => {
		const { kv, env, circleId } = await setup();
		await call(env, { schemaVersion: 1, action: "sit_start", circleId, memberId: A, durationMin: 10 });
		await call(env, { schemaVersion: 1, action: "sit_join", circleId, memberId: B });
		const left = await call(env, { schemaVersion: 1, action: "sit_leave", circleId, memberId: B });
		assert.deepEqual(left.json.sit.participants.map((p: any) => p.memberId), [A]);
		const idle = await call(env, { schemaVersion: 1, action: "sit_leave", circleId, memberId: C });
		assert.equal(idle.json.sit.participantCount, 1);
		const last = await call(env, { schemaVersion: 1, action: "sit_leave", circleId, memberId: A });
		assert.equal(last.json.sit, null);
		assert.equal(kv.m.has(circleSharedSitKvKey(circleId)), false);
		const none = await call(env, { schemaVersion: 1, action: "sit_leave", circleId, memberId: A });
		assert.equal(none.status, 200);
		assert.equal(none.json.sit, null);
	});

	it("participants expose only whitelist fields and ignore injected ranking/private text", async () => {
		const { kv, env, circleId } = await setup();
		await call(env, { schemaVersion: 1, action: "identity_set", circleId, memberId: B, nickname: "Bo", badgeKey: "yin" });
		await call(env, {
			schemaVersion: 1,
			action: "sit_start",
			circleId,
			memberId: A,
			durationMin: 5,
			rank: 1,
			totalMinutes: 999,
			streak: 40,
			confide: "private text",
		});
		const joined = await call(env, {
			schemaVersion: 1,
			action: "sit_join",
			circleId,
			memberId: B,
			leaderboard: [{ memberId: A, score: 10 }],
			journal: "secret",
		});
		for (const p of joined.json.sit.participants) {
			for (const k of Object.keys(p)) {
				assert.ok(["memberId", "joinedAtMs", "nickname", "badgeKey"].includes(k), k);
			}
		}
		const b = joined.json.sit.participants.find((p: any) => p.memberId === B);
		assert.equal(b.nickname, "Bo");
		assert.equal(b.badgeKey, "yin");
		const stored = kv.m.get(circleSharedSitKvKey(circleId)) ?? "";
		for (const leak of ["rank", "totalMinutes", "streak", "private text", "leaderboard", "secret", "score"]) {
			assert.equal(stored.includes(leak), false, leak);
			assert.equal(JSON.stringify(joined.json).includes(leak), false, leak);
		}
	});

	it("corrupt shared-sit KV is treated as no sit", async () => {
		const { kv, env, circleId } = await setup();
		kv.m.set(circleSharedSitKvKey(circleId), "{bad");
		const r = await call(env, { schemaVersion: 1, action: "sit_peek", circleId, memberId: A });
		assert.equal(r.status, 200);
		assert.equal(r.json.sit, null);
	});
});

describe("T154-K1 four-state silent presence_heartbeat", () => {
	it("accepts each whitelisted state and returns it on peek", async () => {
		for (const state of ["sitting", "breathing", "reflecting", "finished"]) {
			const { env, circleId } = await setup();
			const hb = await call(env, { schemaVersion: 1, action: "presence_heartbeat", circleId, memberId: B, state });
			assert.equal(hb.status, 200, state);
			assert.equal(hb.json.presenceState, state);
			const peek = await call(env, { schemaVersion: 1, action: "presence_peek", circleId, memberId: A });
			const row = peek.json.presenceStates.find((p: any) => p.memberId === B);
			assert.equal(row.presenceState, state);
			// sittingPeers keeps its legacy shape (T126-K1 deep-equal contract).
			const peer = peek.json.sittingPeers.find((p: any) => p.memberId === B);
			assert.equal(peer.presenceState, undefined);
		}
	});

	it("rejects invalid state codes with 400 and does not record the heartbeat", async () => {
		const { env, circleId } = await setup();
		for (const state of ["chatting", "SITTING", "", 1, null, { s: "sitting" }, "<script>"]) {
			const r = await call(env, { schemaVersion: 1, action: "presence_heartbeat", circleId, memberId: B, state });
			assert.equal(r.status, 400, JSON.stringify(state));
			assert.equal(r.json.error, "bad_presence_state");
		}
		const peek = await call(env, { schemaVersion: 1, action: "presence_peek", circleId, memberId: A });
		assert.equal(peek.json.sittingOthers, 0);
	});

	it("legacy heartbeat without state stays backward compatible and defaults to sitting", async () => {
		const { kv, env, circleId } = await setup();
		const hb = await call(env, { schemaVersion: 1, action: "presence_heartbeat", circleId, memberId: B });
		assert.equal(hb.status, 200);
		assert.equal(typeof hb.json.sittingOthers, "number");
		assert.ok(Array.isArray(hb.json.sittingPeers));
		assert.equal(hb.json.presenceState, "sitting");
		const stored = JSON.parse(kv.m.get(circlePresenceKvKey(circleId)) ?? "{}");
		assert.equal(stored.states, undefined, "default state is not persisted");
	});

	it("omitted state keeps a previously set non-default state", async () => {
		const { env, circleId } = await setup();
		await call(env, { schemaVersion: 1, action: "presence_heartbeat", circleId, memberId: B, state: "reflecting" });
		const hb = await call(env, { schemaVersion: 1, action: "presence_heartbeat", circleId, memberId: B }, NOW + 1000);
		assert.equal(hb.json.presenceState, "reflecting");
	});

	it("expired presence drops its state; extra ranking/private fields are never stored", async () => {
		const { kv, env, circleId } = await setup();
		await call(env, {
			schemaVersion: 1,
			action: "presence_heartbeat",
			circleId,
			memberId: B,
			state: "breathing",
			rank: 1,
			streak: 12,
			totalMinutes: 500,
			confideText: "private words",
		});
		const stored = kv.m.get(circlePresenceKvKey(circleId)) ?? "";
		for (const leak of ["rank", "streak", "totalMinutes", "private words", "confideText"]) {
			assert.equal(stored.includes(leak), false, leak);
		}
		const later = await call(env, { schemaVersion: 1, action: "presence_peek", circleId, memberId: A }, NOW + 121_000);
		assert.deepEqual(later.json.presenceStates, []);
		await call(env, { schemaVersion: 1, action: "presence_heartbeat", circleId, memberId: C }, NOW + 122_000);
		const raw = kv.m.get(circlePresenceKvKey(circleId)) ?? "";
		assert.equal(raw.includes(B), false);
	});

	it("presence_leave clears the member state", async () => {
		const { env, circleId } = await setup();
		await call(env, { schemaVersion: 1, action: "presence_heartbeat", circleId, memberId: B, state: "finished" });
		await call(env, { schemaVersion: 1, action: "presence_leave", circleId, memberId: B });
		const peek = await call(env, { schemaVersion: 1, action: "presence_peek", circleId, memberId: A });
		assert.deepEqual(peek.json.presenceStates, []);
	});

	it("non-member cannot send a state heartbeat", async () => {
		const { env, circleId } = await setup();
		const r = await call(env, { schemaVersion: 1, action: "presence_heartbeat", circleId, memberId: X, state: "sitting" });
		assert.equal(r.status, 403);
	});
});
