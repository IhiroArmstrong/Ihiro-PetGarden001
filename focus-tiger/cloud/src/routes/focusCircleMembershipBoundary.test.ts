/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Focus Circle membership boundary:
 * - status must not reveal the invite code to a caller who is not on the roster
 * - online_leave must not clear presence unless the caller is a member
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { register } from "node:module";

register("../../scripts/cloud-ts-loader.mjs", import.meta.url);
const { handleFocusCircle } = (await import("./focusCircle.ts")) as typeof import("./focusCircle.ts");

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

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";
const D = "44444444-4444-4444-8444-444444444444";
const NOW = Date.parse("2026-12-26T04:00:00.000Z");
const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;

function post(body: unknown) {
	return new Request("https://cloud.test/api/focus-circle", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
}

async function call(env: unknown, body: unknown) {
	const res = await handleFocusCircle(post(body), env as never, NOW);
	const text = await res.text();
	let json: Record<string, unknown> | null = null;
	try {
		json = JSON.parse(text) as Record<string, unknown>;
	} catch {
		json = null;
	}
	return { status: res.status, text, json };
}

async function createCircle(env: unknown, memberId: string) {
	const r = await call(env, { schemaVersion: 1, action: "create", memberId });
	assert.equal(r.status, 200);
	return r.json as { circleId: string; code: string };
}

function snapshot(kv: { m: Store }) {
	return JSON.stringify([...kv.m.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

describe("focus circle status invite-code privacy", () => {
	it("status without memberId is rejected and does not include the invite code", async () => {
		const env = { TIP_KV: makeKv() };
		const c = await createCircle(env, A);
		const missing = await call(env, {
			schemaVersion: 1,
			action: "status",
			circleId: c.circleId,
		});
		assert.equal(missing.status, 400);
		assert.equal(missing.json?.error, "bad_member_id");
		assert.equal(missing.json?.code, undefined);
		assert.ok(!missing.text.includes(c.code));
	});

	it("status from a non-member or a member of another circle does not leak the invite code", async () => {
		const kv = makeKv();
		const env = { TIP_KV: kv };
		const home = await createCircle(env, A);
		await call(env, { schemaVersion: 1, action: "join", code: home.code, memberId: B });
		const other = await createCircle(env, D);

		for (const memberId of [C, D]) {
			const r = await call(env, {
				schemaVersion: 1,
				action: "status",
				circleId: home.circleId,
				memberId,
			});
			assert.equal(r.status, 200, memberId);
			assert.equal(r.json?.ok, true);
			assert.equal(r.json?.isMember, false);
			assert.equal(r.json?.circleId, home.circleId);
			assert.equal(r.json?.memberId, memberId);
			assert.notEqual(r.json?.code, home.code);
			assert.match(String(r.json?.code), CODE_RE);
			assert.ok(!r.text.includes(home.code), "raw status body leaked invite code");
			assert.equal(typeof r.json?.memberCount, "number");
			assert.equal(typeof r.json?.onlineCount, "number");
		}
		assert.notEqual(other.code, "");
	});

	it("status from a verified member still returns the exact invite code", async () => {
		const env = { TIP_KV: makeKv() };
		const home = await createCircle(env, A);
		await call(env, { schemaVersion: 1, action: "join", code: home.code, memberId: B });
		for (const memberId of [A, B]) {
			const r = await call(env, {
				schemaVersion: 1,
				action: "status",
				circleId: home.circleId,
				memberId,
			});
			assert.equal(r.status, 200);
			assert.equal(r.json?.isMember, true);
			assert.equal(r.json?.code, home.code);
			assert.ok(r.text.includes(home.code));
		}
	});

	it("non-member placeholder stays a valid code even if the real invite code collides with it", async () => {
		const kv = makeKv();
		const env = { TIP_KV: kv };
		const home = await createCircle(env, A);
		const idKey = [...kv.m.keys()].find((k) => k.includes(home.circleId) && kv.m.get(k)?.includes(home.code));
		assert.ok(idKey);
		const record = JSON.parse(kv.m.get(idKey as string) as string) as { code: string };
		record.code = "AAAAAA";
		kv.m.set(idKey as string, JSON.stringify(record));
		const r = await call(env, {
			schemaVersion: 1,
			action: "status",
			circleId: home.circleId,
			memberId: C,
		});
		assert.equal(r.status, 200);
		assert.equal(r.json?.isMember, false);
		assert.notEqual(r.json?.code, "AAAAAA");
		assert.match(String(r.json?.code), CODE_RE);
		assert.ok(!r.text.includes("AAAAAA"));
	});
});

describe("focus circle online_leave membership", () => {
	async function seatedCircle() {
		const kv = makeKv();
		const env = { TIP_KV: kv };
		const home = await createCircle(env, A);
		await call(env, { schemaVersion: 1, action: "join", code: home.code, memberId: B });
		await call(env, {
			schemaVersion: 1,
			action: "presence_heartbeat",
			circleId: home.circleId,
			memberId: B,
		});
		const other = await createCircle(env, D);
		return { kv, env, home, other };
	}

	it("online_leave without memberId does not clear a real member's presence", async () => {
		const { kv, env, home } = await seatedCircle();
		const before = snapshot(kv);
		const r = await call(env, {
			schemaVersion: 1,
			action: "online_leave",
			circleId: home.circleId,
		});
		assert.equal(r.status, 400);
		assert.equal(r.json?.error, "bad_member_id");
		assert.equal(snapshot(kv), before);
	});

	it("online_leave from a non-member or foreign-circle member is 403 and leaves presence intact", async () => {
		const { kv, env, home } = await seatedCircle();
		const before = snapshot(kv);
		const statusBefore = await call(env, {
			schemaVersion: 1,
			action: "status",
			circleId: home.circleId,
			memberId: A,
		});
		assert.equal(statusBefore.json?.onlineCount, 2);

		for (const memberId of [C, D]) {
			const r = await call(env, {
				schemaVersion: 1,
				action: "online_leave",
				circleId: home.circleId,
				memberId,
				// Spoof fields are ignored; membership is the roster check on memberId.
				targetMemberId: B,
				sessionId: B,
			});
			assert.equal(r.status, 403, memberId);
			assert.equal(r.json?.error, "not_member");
			assert.equal(snapshot(kv), before);
		}

		const statusAfter = await call(env, {
			schemaVersion: 1,
			action: "status",
			circleId: home.circleId,
			memberId: B,
		});
		assert.equal(statusAfter.json?.onlineCount, 2);
		const peek = await call(env, {
			schemaVersion: 1,
			action: "presence_peek",
			circleId: home.circleId,
			memberId: A,
		});
		assert.equal(peek.json?.sittingOthers, 1);
	});

	it("online_leave from a legitimate member still clears that member's online presence", async () => {
		const { env, home } = await seatedCircle();
		const r = await call(env, {
			schemaVersion: 1,
			action: "online_leave",
			circleId: home.circleId,
			memberId: B,
		});
		assert.equal(r.status, 200);
		assert.equal(r.json?.ok, true);
		assert.equal(r.json?.onlineCount, 1);
		const peek = await call(env, {
			schemaVersion: 1,
			action: "presence_peek",
			circleId: home.circleId,
			memberId: A,
		});
		assert.equal(peek.json?.sittingOthers, 0);
	});
});
