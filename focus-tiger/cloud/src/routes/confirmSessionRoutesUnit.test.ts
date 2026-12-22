/**
 * Wrapup pack 2 · confirm-session route unit guard (offline).
 *
 * - POST /api/confirm-sanctuary-session (confirmSanctuarySession.ts): no dedicated tests on origin/develop.
 * - POST /api/confirm-membership-session (confirmMembershipSession.ts) and
 *   POST /api/confirm-companion-addon-session (confirmCompanionAddonSession.ts):
 *   only the gaps left by src/membershipCompanionAddonRoutesEdge.test.ts.
 *
 * Stripe is a stubbed global fetch; KV is an in-memory Map. No network.
 */

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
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

const { handleConfirmSanctuarySession } = await import("./confirmSanctuarySession.ts");
const { handleConfirmMembershipSession } = await import("./confirmMembershipSession.ts");
const { handleConfirmCompanionAddonSession } = await import("./confirmCompanionAddonSession.ts");
const { sanctuaryKvKey } = await import("../lib/sanctuaryKv.ts");
const { membershipKvKey } = await import("../lib/membershipKv.ts");
const { companionAddonKvKey } = await import("../lib/companionAddonKv.ts");

function memKv() {
	const store = new Map<string, string>();
	return {
		store,
		async get(key: string) {
			return store.has(key) ? store.get(key)! : null;
		},
		async put(key: string, value: string) {
			store.set(key, String(value));
		},
		async delete(key: string) {
			store.delete(key);
		},
	};
}
type Kv = ReturnType<typeof memKv>;

function post(body: unknown, raw?: string): Request {
	return new Request("https://cloud.test/api/x", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: raw !== undefined ? raw : JSON.stringify(body),
	});
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
	return (await res.json()) as Record<string, unknown>;
}

const realFetch = globalThis.fetch;
let fetchCalls: string[] = [];
beforeEach(() => {
	fetchCalls = [];
});
afterEach(() => {
	globalThis.fetch = realFetch;
});

type Reply = { status?: number; body?: unknown; raw?: string } | "throw";

function stubStripe(routes: Record<string, Reply>) {
	globalThis.fetch = (async (input: RequestInfo | URL) => {
		const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
		fetchCalls.push(url);
		for (const [suffix, r] of Object.entries(routes)) {
			if (url.includes(suffix)) {
				if (r === "throw") throw new TypeError("network down");
				return new Response(r.raw !== undefined ? r.raw : JSON.stringify(r.body ?? {}), {
					status: r.status ?? 200,
					headers: { "content-type": "application/json" },
				});
			}
		}
		return new Response(JSON.stringify({ error: { message: "unexpected " + url } }), { status: 404 });
	}) as typeof fetch;
}

describe("confirm-sanctuary-session", () => {
	const envOf = (kv: Kv | null, secret = "sk_test") =>
		({ SANCTUARY_KV: kv ?? undefined, STRIPE_SECRET_KEY: secret }) as never;

	it("503 when Stripe secret or SANCTUARY_KV missing, without calling Stripe", async () => {
		const kv = memKv();
		stubStripe({});
		assert.equal((await handleConfirmSanctuarySession(post({ sessionId: "cs_1" }), envOf(kv, "  "))).status, 503);
		assert.equal((await handleConfirmSanctuarySession(post({ sessionId: "cs_1" }), envOf(null))).status, 503);
		assert.equal(fetchCalls.length, 0);
	});

	it("400 invalid_json / invalid_session, without calling Stripe", async () => {
		const kv = memKv();
		stubStripe({});
		for (const raw of ["{bad", ""]) {
			const res = await handleConfirmSanctuarySession(post(null, raw), envOf(kv));
			assert.equal(res.status, 400);
			assert.equal((await readJson(res)).error, "invalid_json");
		}
		for (const id of [undefined, "", "   ", "pi_1", "sub_1", 42, null]) {
			const res = await handleConfirmSanctuarySession(post({ sessionId: id }), envOf(kv));
			assert.equal(res.status, 400, String(id));
			assert.equal((await readJson(res)).error, "invalid_session");
		}
		const nullBody = await handleConfirmSanctuarySession(post(null), envOf(kv));
		assert.equal(nullBody.status, 400);
		assert.equal(fetchCalls.length, 0);
	});

	it("502 when Stripe rejects, network fails or reply is not JSON; nothing written", async () => {
		const kv = memKv();
		for (const reply of [
			{ status: 404, body: { error: { message: "No such checkout.session" } } },
			"throw",
			{ status: 200, raw: "not json" },
		] as Reply[]) {
			stubStripe({ "/checkout/sessions/": reply });
			const res = await handleConfirmSanctuarySession(post({ sessionId: "cs_x" }), envOf(kv));
			assert.equal(res.status, 502);
			assert.equal((await readJson(res)).error, "stripe_error");
		}
		assert.equal(kv.store.size, 0);
	});

	it("403 not_sanctuary for tip / missing metadata; 403 not_one_time for subscription mode", async () => {
		const kv = memKv();
		stubStripe({
			"/checkout/sessions/cs_tip": { body: { id: "cs_tip", metadata: { product: "tip" }, mode: "payment", payment_status: "paid" } },
			"/checkout/sessions/cs_none": { body: { id: "cs_none", mode: "payment", payment_status: "paid" } },
			"/checkout/sessions/cs_sub": { body: { id: "cs_sub", metadata: { product: "sanctuary" }, mode: "subscription", payment_status: "paid" } },
		});
		for (const id of ["cs_tip", "cs_none"]) {
			const res = await handleConfirmSanctuarySession(post({ sessionId: id }), envOf(kv));
			assert.equal(res.status, 403, id);
			assert.equal((await readJson(res)).error, "not_sanctuary");
		}
		const sub = await handleConfirmSanctuarySession(post({ sessionId: "cs_sub" }), envOf(kv));
		assert.equal(sub.status, 403);
		assert.equal((await readJson(sub)).error, "not_one_time");
		assert.equal(kv.store.size, 0);
	});

	it("unpaid / no_payment_required-other statuses return unlocked:false and write nothing", async () => {
		const kv = memKv();
		stubStripe({
			"/checkout/sessions/cs_unpaid": {
				body: { id: "cs_unpaid", metadata: { product: "sanctuary" }, mode: "payment", payment_status: "unpaid", customer_details: { email: "a@example.com" } },
			},
		});
		const res = await handleConfirmSanctuarySession(post({ sessionId: "cs_unpaid" }), envOf(kv));
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { unlocked: false, reason: "not_paid" });
		assert.equal(kv.store.size, 0);
	});

	it("paid Sanctuary writes normalized email once, keeps metadata itemId, and is idempotent on repeat", async () => {
		const kv = memKv();
		stubStripe({
			"/checkout/sessions/cs_paid": {
				body: {
					id: "cs_paid",
					metadata: { product: "sanctuary", itemId: "yin-sanctuary-lifetime" },
					mode: "payment",
					payment_status: "paid",
					customer_details: { email: " Seeker@Example.COM " },
				},
			},
		});
		const res = await handleConfirmSanctuarySession(post({ sessionId: " cs_paid " }), envOf(kv));
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { unlocked: true, sessionId: "cs_paid", itemId: "yin-sanctuary-lifetime" });
		const key = sanctuaryKvKey("seeker@example.com");
		const stored = JSON.parse((await kv.get(key))!);
		assert.equal(stored.unlocked, true);
		assert.equal(stored.receiptId, "cs_paid");

		await handleConfirmSanctuarySession(post({ sessionId: "cs_paid" }), envOf(kv));
		assert.equal(kv.store.size, 1);
		assert.deepEqual(JSON.parse((await kv.get(key))!), stored);
	});

	it("paid Sanctuary falls back to customer_email; without any email answers unlocked:true but writes nothing", async () => {
		const kv = memKv();
		stubStripe({
			"/checkout/sessions/cs_ce": {
				body: { id: "cs_ce", metadata: { product: "sanctuary" }, mode: "payment", payment_status: "paid", customer_email: "Fallback@Example.com" },
			},
			"/checkout/sessions/cs_noemail": {
				body: { id: "cs_noemail", metadata: { product: "sanctuary" }, mode: "payment", payment_status: "paid" },
			},
		});
		const a = await handleConfirmSanctuarySession(post({ sessionId: "cs_ce" }), envOf(kv));
		assert.equal((await readJson(a)).unlocked, true);
		assert.ok(await kv.get(sanctuaryKvKey("fallback@example.com")));
		const b = await handleConfirmSanctuarySession(post({ sessionId: "cs_noemail" }), envOf(kv));
		assert.equal((await readJson(b)).unlocked, true);
		assert.equal(kv.store.size, 1);
	});
});

describe("confirm-membership-session gaps", () => {
	const future = Math.floor(Date.now() / 1000) + 20 * 24 * 3600;
	const envOf = (kv: Kv, extra: Record<string, unknown> = {}) =>
		({ MEMBERSHIP_KV: kv, STRIPE_SECRET_KEY: "sk_test", ...extra }) as never;

	it("502 when Checkout Session retrieval fails", async () => {
		const kv = memKv();
		stubStripe({ "/checkout/sessions/": { status: 500, body: { error: { message: "stripe down" } } } });
		const res = await handleConfirmMembershipSession(post({ sessionId: "cs_m" }), envOf(kv));
		assert.equal(res.status, 502);
		assert.equal(kv.store.size, 0);
	});

	it("502 when active subscription has no current_period_end; nothing written", async () => {
		const kv = memKv();
		stubStripe({
			"/checkout/sessions/cs_m": { body: { id: "cs_m", metadata: { product: "membership" }, mode: "subscription", subscription: "sub_9" } },
			"/subscriptions/sub_9": { body: { id: "sub_9", status: "active" } },
		});
		const res = await handleConfirmMembershipSession(post({ sessionId: "cs_m" }), envOf(kv));
		assert.equal(res.status, 502);
		assert.equal((await readJson(res)).detail, "subscription missing current_period_end");
		assert.equal(kv.store.size, 0);
	});

	it("reads Basil-style period end from subscription items", async () => {
		const kv = memKv();
		stubStripe({
			"/checkout/sessions/cs_m": {
				body: { id: "cs_m", metadata: { product: "membership" }, mode: "subscription", subscription: "sub_9", customer_email: "b@example.com" },
			},
			"/subscriptions/sub_9": { body: { id: "sub_9", status: "active", items: { data: [{ current_period_end: future }] } } },
		});
		const body = await readJson(await handleConfirmMembershipSession(post({ sessionId: "cs_m" }), envOf(kv)));
		assert.equal(body.active, true);
		assert.equal(body.periodEndsAt, new Date(future * 1000).toISOString());
	});

	it("falls back to Stripe customer email when the session carries none", async () => {
		const kv = memKv();
		stubStripe({
			"/checkout/sessions/cs_m": { body: { id: "cs_m", metadata: { product: "membership" }, mode: "subscription", subscription: "sub_9" } },
			"/subscriptions/sub_9": { body: { id: "sub_9", status: "active", current_period_end: future, customer: "cus_7" } },
			"/customers/cus_7": { body: { id: "cus_7", email: " FromCustomer@Example.com " } },
		});
		const body = await readJson(await handleConfirmMembershipSession(post({ sessionId: "cs_m" }), envOf(kv)));
		assert.equal(body.email, "fromcustomer@example.com");
		assert.ok(await kv.get(membershipKvKey("fromcustomer@example.com")));
	});

	it("rewrites an existing record after a payment failure stamp or a new receipt", async () => {
		const kv = memKv();
		await kv.put(
			membershipKvKey("m@example.com"),
			JSON.stringify({
				active: true,
				periodEndsAt: new Date(future * 1000).toISOString(),
				planId: "yin-membership",
				receiptId: "cs_m",
				subscriptionId: "sub_9",
				lastPaymentFailedAt: "2026-12-01T00:00:00.000Z",
			}),
		);
		stubStripe({
			"/checkout/sessions/cs_m": {
				body: { id: "cs_m", metadata: { product: "membership" }, mode: "subscription", subscription: "sub_9", customer_email: "m@example.com" },
			},
			"/subscriptions/sub_9": { body: { id: "sub_9", status: "active", current_period_end: future } },
		});
		const body = await readJson(await handleConfirmMembershipSession(post({ sessionId: "cs_m" }), envOf(kv)));
		assert.equal(body.active, true);
		const rec = JSON.parse((await kv.get(membershipKvKey("m@example.com")))!);
		assert.equal(rec.lastPaymentFailedAt, undefined);
	});
});

describe("confirm-companion-addon-session gaps", () => {
	it("network failure talking to Stripe returns 502 and writes nothing", async () => {
		const kv = memKv();
		stubStripe({ "/checkout/sessions/": "throw" });
		const res = await handleConfirmCompanionAddonSession(
			post({ sessionId: "cs_a" }),
			{ SANCTUARY_KV: kv, STRIPE_SECRET_KEY: "sk" } as never,
		);
		assert.equal(res.status, 502);
		assert.equal(kv.store.size, 0);
	});

	it("does not overwrite an existing add-on record for the same email", async () => {
		const kv = memKv();
		const key = companionAddonKvKey("c@example.com");
		const original = { unlocked: true, unlockedAt: "2026-01-01T00:00:00.000Z", receiptId: "cs_first", itemId: "companion.addon.lifetime" };
		await kv.put(key, JSON.stringify(original));
		stubStripe({
			"/checkout/sessions/cs_second": {
				body: { id: "cs_second", metadata: { product: "companion-addon" }, mode: "payment", payment_status: "paid", customer_email: "c@example.com" },
			},
		});
		const res = await handleConfirmCompanionAddonSession(
			post({ sessionId: "cs_second" }),
			{ SANCTUARY_KV: kv, STRIPE_SECRET_KEY: "sk" } as never,
		);
		assert.equal((await readJson(res)).unlocked, true);
		assert.deepEqual(JSON.parse((await kv.get(key))!), original);
	});
});
