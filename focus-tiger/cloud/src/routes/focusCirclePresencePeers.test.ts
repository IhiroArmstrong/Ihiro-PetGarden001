/**
 * Focus Circle presence_peek & presence_heartbeat optional sittingPeers field
 * (T126-K1 backward-compatible companion nickname / badge enrichment).
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { register } from "node:module";

register("../../scripts/cloud-ts-loader.mjs", import.meta.url);
const { handleFocusCircle } = (await import("./focusCircle.ts")) as typeof import("./focusCircle.ts");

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
const NOW = Date.parse("2026-12-27T12:00:00.000Z");

async function call(env: unknown, body: unknown, nowMs = NOW) {
	const req = new Request("https://cloud.test/api/focus-circle", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	const res = await handleFocusCircle(req, env as never, nowMs);
	const json = (await res.json()) as Record<string, unknown>;
	return { status: res.status, json };
}

describe("T126-K1 focusCircle presence_peek / presence_heartbeat sittingPeers", () => {
	it("returns optional sittingPeers with nickname/badgeKey while keeping legacy counts intact", async () => {
		const env = { TIP_KV: makeKv() };

		const created = await call(env, { schemaVersion: 1, action: "create", memberId: A });
		assert.equal(created.status, 200);
		const circleId = String(created.json.circleId);
		const code = String(created.json.code);

		await call(env, { schemaVersion: 1, action: "join", code, memberId: B });
		await call(env, { schemaVersion: 1, action: "join", code, memberId: C });

		// Member B sets nickname + badgeKey; Member C keeps anonymous default
		await call(env, {
			schemaVersion: 1,
			action: "identity_set",
			circleId,
			memberId: B,
			nickname: "Mina",
			badgeKey: "yin",
		});

		// Both B and C sit
		await call(env, { schemaVersion: 1, action: "presence_heartbeat", circleId, memberId: B });
		await call(env, { schemaVersion: 1, action: "presence_heartbeat", circleId, memberId: C });

		// Member A peeks: sees B (with nickname/badge) and C (anonymous), never self
		const peek = await call(env, {
			schemaVersion: 1,
			action: "presence_peek",
			circleId,
			memberId: A,
		});
		assert.equal(peek.status, 200);
		assert.equal(peek.json.ok, true);
		assert.equal(peek.json.sittingOthers, 2);
		const peers = peek.json.sittingPeers as Array<{ memberId: string; nickname?: string; badgeKey?: string }>;
		assert.ok(Array.isArray(peers));
		assert.equal(peers.length, 2);
		assert.deepEqual(peers[0], { memberId: B, nickname: "Mina", badgeKey: "yin" });
		assert.deepEqual(peers[1], { memberId: C });

		// When Member A starts sitting (presence_heartbeat), A also receives sittingPeers
		const hb = await call(env, {
			schemaVersion: 1,
			action: "presence_heartbeat",
			circleId,
			memberId: A,
		});
		assert.equal(hb.status, 200);
		assert.equal(hb.json.sittingOthers, 2);
		const hbPeers = hb.json.sittingPeers as Array<{ memberId: string; nickname?: string; badgeKey?: string }>;
		assert.equal(hbPeers.length, 2);
		assert.equal(hbPeers[0].nickname, "Mina");
	});
});
