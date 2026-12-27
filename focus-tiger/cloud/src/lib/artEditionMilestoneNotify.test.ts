/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** #29 · Art Collection edition sales milestone alerts. */

import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { register } from "node:module";

register(
	"data:text/javascript," +
		encodeURIComponent(`export async function resolve(specifier, context, nextResolve) {
  try { return await nextResolve(specifier, context); }
  catch (err) {
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\\.[a-z]+$/.test(specifier)) {
      return nextResolve(specifier + ".ts", context);
    }
    throw err;
  }
}`),
	import.meta.url,
);

const {
	ART_EDITION_MILESTONE_THRESHOLDS,
	artEditionMilestoneSentKey,
	crossedArtEditionMilestones,
	maybeNotifyArtEditionMilestone,
} = await import("./artEditionMilestoneNotify.ts");
const { editionSoldKey } = await import("./artEditionCatalog.ts");
const { handleStripeWebhook } = await import("../routes/stripeWebhook.ts");
const { handleConfirmArtCollectionSession } = await import("../routes/confirmArtCollectionSession.ts");

const SET = "celadon-relief-five";
const HOOK = "https://hooks.example.test/admin";
const ADMIN = "admin@example.test";

type Call = { url: string; body: Record<string, unknown> };

function memKv(opts: { failMilestoneGet?: boolean; failMilestonePut?: boolean } = {}) {
	const store = new Map<string, string>();
	return {
		store,
		async get(key: string) {
			if (opts.failMilestoneGet && key.startsWith("art-edition-milestone-sent:")) throw new Error("kv down");
			return store.has(key) ? store.get(key)! : null;
		},
		async put(key: string, value: string) {
			if (opts.failMilestonePut && key.startsWith("art-edition-milestone-sent:")) throw new Error("kv down");
			store.set(key, String(value));
		},
		async delete(key: string) {
			store.delete(key);
		},
	};
}
type Kv = ReturnType<typeof memKv>;

function recorder(mode: "ok" | "500" | "reject" = "ok") {
	const calls: Call[] = [];
	const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
		calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : {} });
		if (mode === "reject") throw new Error("network down");
		return new Response("{}", { status: mode === "500" ? 500 : 200 });
	}) as typeof fetch;
	return { calls, impl };
}

const fullEnv = (kv: Kv, extra: Record<string, unknown> = {}) =>
	({
		SANCTUARY_KV: kv,
		ADMIN_NOTIFY_WEBHOOK_URL: HOOK,
		ADMIN_FEEDBACK_EMAIL: ADMIN,
		RESEND_API_KEY: "re_test_key",
		RESEND_FROM: "Samatia <hello@example.test>",
		...extra,
	}) as never;

async function sell(kv: Kv, env: never, from: number, fetchImpl: typeof fetch) {
	// Simulate noteEditionSale having written the incremented count.
	await kv.put(editionSoldKey(SET), String(from + 1));
	return maybeNotifyArtEditionMilestone({
		env,
		setId: SET,
		previousSoldCount: from,
		nextSoldCount: from + 1,
		editionCap: 100,
		fetchImpl,
	});
}

describe("#29 milestone thresholds", () => {
	it("defaults are 1, 10, 80", () => {
		assert.deepEqual([...ART_EDITION_MILESTONE_THRESHOLDS], [1, 10, 80]);
		assert.equal(artEditionMilestoneSentKey(SET, 10), `art-edition-milestone-sent:${SET}:10`);
	});

	it("crosses only at 1, 10, 80", () => {
		const hits: number[] = [];
		for (let prev = 0; prev < 100; prev++) {
			hits.push(...crossedArtEditionMilestones(prev, prev + 1));
		}
		assert.deepEqual(hits, [1, 10, 80]);
		for (const n of [2, 9, 11, 79, 81]) {
			assert.deepEqual(crossedArtEditionMilestones(n - 1, n), [], String(n));
		}
		assert.deepEqual(crossedArtEditionMilestones(0, 10), [1, 10]);
		assert.deepEqual(crossedArtEditionMilestones(10, 10), []);
		assert.deepEqual(crossedArtEditionMilestones(11, 10), []);
	});
});

describe("#29 maybeNotifyArtEditionMilestone", () => {
	it("fires webhook and email once per threshold, idempotent on repeats", async () => {
		const kv = memKv();
		const env = fullEnv(kv);
		const rec = recorder();
		for (const from of [0, 9, 79]) {
			const r = await sell(kv, env, from, rec.impl);
			assert.equal(r.attempted.length, 1);
			assert.equal(r.webhookOk, 1);
			assert.equal(r.emailOk, 1);
			const again = await sell(kv, env, from, rec.impl);
			assert.deepEqual(again.attempted, []);
		}
		const hooks = rec.calls.filter((c) => c.url === HOOK);
		const mails = rec.calls.filter((c) => c.url === "https://api.resend.com/emails");
		assert.equal(hooks.length, 3);
		assert.equal(mails.length, 3);
		assert.deepEqual(hooks.map((c) => c.body.threshold), [1, 10, 80]);
		const first = hooks[0].body;
		assert.equal(first.setId, SET);
		assert.equal(first.soldCount, 1);
		assert.equal(first.editionCap, 100);
		assert.equal(first.remaining, 99);
		assert.equal(typeof first.timestamp, "string");
		assert.equal(JSON.stringify(rec.calls).includes("buyer@"), false);
		assert.deepEqual(mails[2].body.to, [ADMIN]);
		assert.match(String(mails[2].body.subject), /80 sold/);
		for (const t of [1, 10, 80]) assert.ok(kv.store.has(artEditionMilestoneSentKey(SET, t)));
	});

	it("does not fire on non-threshold counts", async () => {
		const kv = memKv();
		const rec = recorder();
		for (const n of [2, 9, 11, 79, 81]) {
			const r = await sell(kv, fullEnv(kv), n - 1, rec.impl);
			assert.deepEqual(r.attempted, []);
		}
		assert.equal(rec.calls.length, 0);
	});

	it("supports custom thresholds", async () => {
		const kv = memKv();
		const rec = recorder();
		await kv.put(editionSoldKey(SET), "5");
		const r = await maybeNotifyArtEditionMilestone({
			env: fullEnv(kv),
			setId: SET,
			previousSoldCount: 4,
			nextSoldCount: 5,
			editionCap: 100,
			thresholds: [5],
			fetchImpl: rec.impl,
		});
		assert.deepEqual(r.attempted, [5]);
	});

	it("unconfigured channels are skipped quietly and claim no marker", async () => {
		const kv = memKv();
		const rec = recorder();
		const r = await sell(kv, { SANCTUARY_KV: kv } as never, 0, rec.impl);
		assert.deepEqual(r.attempted, []);
		assert.equal(rec.calls.length, 0);
		assert.equal(kv.store.has(artEditionMilestoneSentKey(SET, 1)), false);

		// Email without RESEND_FROM is not ready; webhook alone still fires.
		const rec2 = recorder();
		const r2 = await sell(kv, { SANCTUARY_KV: kv, ADMIN_NOTIFY_WEBHOOK_URL: HOOK, ADMIN_FEEDBACK_EMAIL: ADMIN, RESEND_API_KEY: "k" } as never, 0, rec2.impl);
		assert.deepEqual(r2.attempted, [1]);
		assert.equal(rec2.calls.length, 1);
		assert.equal(rec2.calls[0].url, HOOK);
	});

	it("invalid webhook URL is ignored", async () => {
		const kv = memKv();
		const rec = recorder();
		const r = await sell(kv, { SANCTUARY_KV: kv, ADMIN_NOTIFY_WEBHOOK_URL: "not a url" } as never, 0, rec.impl);
		assert.deepEqual(r.attempted, []);
		assert.equal(rec.calls.length, 0);
	});

	it("never throws when fetch rejects, returns 500, or KV throws", async () => {
		for (const mode of ["reject", "500"] as const) {
			const kv = memKv();
			const rec = recorder(mode);
			const r = await sell(kv, fullEnv(kv), 0, rec.impl);
			assert.deepEqual(r.attempted, [1]);
			assert.equal(r.webhookOk, 0);
			assert.equal(r.emailOk, 0);
		}
		for (const opts of [{ failMilestoneGet: true }, { failMilestonePut: true }]) {
			const kv = memKv(opts);
			const rec = recorder();
			const r = await sell(kv, fullEnv(kv), 0, rec.impl);
			assert.deepEqual(r.attempted, []);
			assert.equal(rec.calls.length, 0);
		}
		const r = await maybeNotifyArtEditionMilestone({ env: {} as never, setId: SET, previousSoldCount: 0, nextSoldCount: 1, editionCap: 100 });
		assert.deepEqual(r.attempted, []);
	});
});

// —— purchase-path integration ——

const SECRET = "whsec_milestone";
const originalFetch = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = originalFetch;
});

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
	const enc = new TextEncoder();
	const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
	const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
	return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Global fetch stub: records admin webhook / Resend calls; serves Stripe session lookups. */
function stubGlobalFetch(opts: { mode?: "ok" | "500" | "reject"; stripeSession?: Record<string, unknown> } = {}) {
	const calls: Call[] = [];
	globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
		if (url.startsWith("https://api.stripe.com/")) {
			return new Response(JSON.stringify(opts.stripeSession ?? {}), { status: 200 });
		}
		calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : {} });
		if (opts.mode === "reject") throw new Error("network down");
		return new Response("{}", { status: opts.mode === "500" ? 500 : 200 });
	}) as typeof fetch;
	return calls;
}

async function webhookBuy(kv: Kv, n: number, envExtra: Record<string, unknown> = {}) {
	const session = {
		id: `cs_art_${n}`,
		mode: "payment",
		payment_status: "paid",
		customer_details: { email: `buyer${n}@example.com` },
		metadata: { product: "art-collection", artId: SET },
	};
	const payload = JSON.stringify({ id: `evt_${n}_${Math.random()}`, type: "checkout.session.completed", data: { object: session } });
	const t = Math.floor(Date.now() / 1000);
	return handleStripeWebhook(
		new Request("https://cloud.test/api/stripe-webhook", {
			method: "POST",
			headers: { "content-type": "application/json", "stripe-signature": `t=${t},v1=${await hmacSha256Hex(SECRET, t + "." + payload)}` },
			body: payload,
		}),
		{ STRIPE_WEBHOOK_SECRET: SECRET, SANCTUARY_KV: kv, ...envExtra } as never,
	);
}

const ADMIN_ENV = {
	ADMIN_NOTIFY_WEBHOOK_URL: HOOK,
	ADMIN_FEEDBACK_EMAIL: ADMIN,
	RESEND_API_KEY: "re_test_key",
	RESEND_FROM: "Samatia <hello@example.test>",
};

describe("#29 stripe webhook purchase path", () => {
	it("alerts at 1, 10, 80 exactly once and not at 2, 9, 11, 79, 81", async () => {
		const kv = memKv();
		const calls = stubGlobalFetch();
		const firedAt: number[] = [];
		for (let n = 1; n <= 82; n++) {
			const before = calls.length;
			const res = await webhookBuy(kv, n, ADMIN_ENV);
			assert.equal(res.status, 200);
			assert.equal(await kv.get(editionSoldKey(SET)), String(n));
			if (calls.length > before) firedAt.push(n);
		}
		assert.deepEqual(firedAt, [1, 10, 80]);
		assert.equal(calls.filter((c) => c.url === HOOK).length, 3);
		assert.equal(calls.filter((c) => c.url === "https://api.resend.com/emails").length, 3);

		// Redelivery of the first purchase does not re-alert.
		const before = calls.length;
		const replay = await webhookBuy(kv, 1, ADMIN_ENV);
		assert.equal(replay.status, 200);
		assert.equal(calls.length, before);
		assert.equal(await kv.get(editionSoldKey(SET)), "82");
	});

	it("unconfigured notify keeps 200 and sends nothing", async () => {
		const kv = memKv();
		const calls = stubGlobalFetch();
		const res = await webhookBuy(kv, 1);
		assert.equal(res.status, 200);
		assert.deepEqual(await res.json(), { received: true, stored: true, product: "art-collection" });
		assert.equal(calls.length, 0);
	});

	it("still 200 and stored when notify fetch rejects, returns 500, or marker KV throws", async () => {
		for (const mode of ["reject", "500"] as const) {
			const kv = memKv();
			stubGlobalFetch({ mode });
			const res = await webhookBuy(kv, 1, ADMIN_ENV);
			assert.equal(res.status, 200);
			assert.equal((await res.json() as { stored?: boolean }).stored, true);
			assert.equal(await kv.get(editionSoldKey(SET)), "1");
		}
		const kv = memKv({ failMilestonePut: true });
		const calls = stubGlobalFetch();
		const res = await webhookBuy(kv, 1, ADMIN_ENV);
		assert.equal(res.status, 200);
		assert.equal(calls.length, 0);
	});
});

describe("#29 confirm-art-collection-session purchase path", () => {
	it("alerts on the confirm path and does not double-alert when the webhook follows", async () => {
		const kv = memKv();
		const calls = stubGlobalFetch({
			stripeSession: {
				id: "cs_art_confirm_1",
				mode: "payment",
				payment_status: "paid",
				customer_details: { email: "confirm@example.com" },
				metadata: { product: "art-collection", artId: SET },
			},
		});
		const res = await handleConfirmArtCollectionSession(
			new Request("https://cloud.test/api/confirm-art-collection-session", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ sessionId: "cs_art_confirm_1" }),
			}),
			{ STRIPE_SECRET_KEY: "sk_test", SANCTUARY_KV: kv, ...ADMIN_ENV } as never,
		);
		assert.equal(res.status, 200);
		assert.equal(await kv.get(editionSoldKey(SET)), "1");
		assert.equal(calls.filter((c) => c.url === HOOK).length, 1);

		// Same purchase redelivered by the Stripe webhook: already owned, so no increment and no second alert.
		const t = Math.floor(Date.now() / 1000);
		const payload = JSON.stringify({
			id: 'evt_confirm_replay',
			type: 'checkout.session.completed',
			data: {
				object: {
					id: 'cs_art_confirm_1',
					mode: 'payment',
					payment_status: 'paid',
					customer_details: { email: 'confirm@example.com' },
					metadata: { product: 'art-collection', artId: SET },
				},
			},
		});
		const again = await handleStripeWebhook(
			new Request('https://cloud.test/api/stripe-webhook', {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'stripe-signature': `t=${t},v1=${await hmacSha256Hex(SECRET, t + '.' + payload)}` },
				body: payload,
			}),
			{ STRIPE_WEBHOOK_SECRET: SECRET, SANCTUARY_KV: kv, ...ADMIN_ENV } as never,
		);
		assert.equal(again.status, 200);
		assert.equal(await kv.get(editionSoldKey(SET)), '1');
		assert.equal(calls.filter((c) => c.url === HOOK).length, 1);
	});
});
