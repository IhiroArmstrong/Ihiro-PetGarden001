/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Membership checkout / confirm / verify / portal / entitlement resilience guard (offline).
 *
 * Locks:
 * - Stripe failures on create-membership-checkout / confirm-membership / membership portal
 *   never echo upstream error text (fixed detail, 502 stripe_error).
 * - confirm: sessionId must be `cs_` + [A-Za-z0-9_] (≤ 255); a stored/returned subscription id
 *   outside `sub_` + [A-Za-z0-9_] is treated as missing; payment_status "unpaid" never unlocks;
 *   trialing / no_payment_required still unlocks; KV failure → 503 storage_unavailable;
 *   OTP_KV failure while minting the device token → 200 with deviceToken null.
 * - verify: MEMBERSHIP_KV failure → 503 storage_unavailable and a valid one-time code is NOT consumed.
 * - portal: stored subscription id / Stripe customer id charset guard; KV failure → 503.
 * - entitlement: KV failure → 503 storage_unavailable instead of an unhandled exception.
 *
 * KV is an in-memory Map; Stripe is a stubbed global fetch. No network.
 */

import assert from "node:assert/strict";
import { describe, it, afterEach } from "node:test";
import { register } from "node:module";

register(
	"data:text/javascript," +
		encodeURIComponent(`
      import { existsSync } from "node:fs";
      import { fileURLToPath } from "node:url";
      export async function resolve(specifier, context, nextResolve) {
        try { return await nextResolve(specifier, context); }
        catch (err) {
          if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/[.][a-z]+$/i.test(specifier) && context.parentURL) {
            const cand = new URL(specifier + ".ts", context.parentURL);
            if (existsSync(fileURLToPath(cand))) return nextResolve(specifier + ".ts", context);
          }
          throw err;
        }
      }
    `),
	import.meta.url,
);

const { handleCreateMembershipCheckoutSession } = await import("./createMembershipCheckoutSession.ts");
const { handleConfirmMembershipSession } = await import("./confirmMembershipSession.ts");
const { handleVerifyMembership } = await import("./verifyMembership.ts");
const { handleCreateMembershipPortalSession } = await import("./createMembershipPortalSession.ts");
const { handleMembershipEntitlement } = await import("./membershipEntitlement.ts");
const { issueRestoreOtp, restoreOtpKey } = await import("../lib/restoreOtp.ts");
const { mintMembershipDeviceToken } = await import("../lib/membershipDeviceToken.ts");
const { membershipKvKey } = await import("../lib/membershipKv.ts");

const PEPPER = "membership-resilience-pepper";
const EMAIL = "member@example.com";
const SECRET_LEAK = "Invalid API Key provided: sk_live_****LEAK";
const FUTURE_SEC = Math.floor(Date.now() / 1000) + 20 * 24 * 3600;

type MemKv = KVNamespace & { memory: Map<string, string> };
function mockKv(opts: { failGet?: boolean; failPut?: boolean; failDelete?: boolean } = {}): MemKv {
	const memory = new Map<string, string>();
	return {
		memory,
		put: async (k: string, v: string) => {
			if (opts.failPut) throw new Error("KV PUT failed: internal key " + k);
			memory.set(k, String(v));
		},
		get: async (k: string) => {
			if (opts.failGet) throw new Error("KV GET failed: internal key " + k);
			return memory.get(k) ?? null;
		},
		delete: async (k: string) => {
			if (opts.failDelete) throw new Error("KV DELETE failed: internal key " + k);
			memory.delete(k);
		},
	} as unknown as MemKv;
}

function post(body: unknown, raw?: string) {
	return new Request("https://api.example.com/x", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: raw !== undefined ? raw : JSON.stringify(body),
	});
}
async function readJson(res: Response) {
	return (await res.json()) as Record<string, any>;
}

const realFetch = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = realFetch;
});

type Reply = { status?: number; body?: unknown; raw?: string } | "throw";

/** Route by URL substring; unmatched → 404. Records every Stripe URL called. */
function stubStripe(routes: Record<string, Reply> | Reply) {
	const calls: string[] = [];
	globalThis.fetch = (async (input: RequestInfo | URL) => {
		const url = String(input instanceof Request ? input.url : input);
		calls.push(url);
		let reply: Reply;
		if (typeof routes === "string" || "status" in (routes as object) || "body" in (routes as object) || "raw" in (routes as object)) {
			reply = routes as Reply;
		} else {
			reply = { status: 404, body: {} };
			for (const [suffix, r] of Object.entries(routes as Record<string, Reply>)) {
				if (url.includes(suffix)) {
					reply = r;
					break;
				}
			}
		}
		if (reply === "throw") throw new TypeError("fetch failed: ETIMEDOUT api.stripe.com");
		if (reply.raw !== undefined) return new Response(reply.raw, { status: reply.status ?? 200 });
		return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200 });
	}) as typeof fetch;
	return calls;
}

function assertNoLeak(body: Record<string, any>, ...needles: string[]) {
	const text = JSON.stringify(body);
	for (const n of [SECRET_LEAK, "sk_live", "ETIMEDOUT", "internal key", "membership:", "restore-otp:", EMAIL, ...needles]) {
		assert.equal(text.includes(n), false, `response leaked "${n}": ${text}`);
	}
}

function membershipRecord(subscriptionId = "sub_1") {
	return JSON.stringify({
		active: true,
		periodEndsAt: new Date(Date.now() + 20 * 86400000).toISOString(),
		planId: "yin-membership",
		receiptId: "cs_orig",
		subscriptionId,
	});
}

async function deviceTokenFor(otp: MemKv, email = EMAIL) {
	const minted = await mintMembershipDeviceToken({ kv: otp, pepper: PEPPER, email, subscriptionId: "sub_1" });
	assert.equal(minted.ok, true);
	return (minted as { ok: true; deviceToken: string }).deviceToken;
}

describe("create-membership-checkout-session resilience", () => {
	const env = {
		STRIPE_SECRET_KEY: "sk_test_member",
		STRIPE_MEMBERSHIP_PRICE_ID: "price_month_live",
		MEMBERSHIP_CHECKOUT_SUCCESS_URL: "http://127.0.0.1:5173/?product=1&membership_session={CHECKOUT_SESSION_ID}",
		MEMBERSHIP_CHECKOUT_CANCEL_URL: "http://127.0.0.1:5173/?product=1",
	} as never;

	it("Stripe non-2xx / network failure / non-JSON reply: 502 stripe_error with fixed detail, no upstream text", async () => {
		for (const reply of [
			{ status: 401, body: { error: { message: SECRET_LEAK } } },
			{ status: 400, body: { error: { message: "No such price: price_month_live for member@example.com" } } },
			{ raw: "<html>bad gateway</html>", status: 502 },
			"throw" as const,
		]) {
			stubStripe(reply);
			const res = await handleCreateMembershipCheckoutSession(post({ email: EMAIL }), env);
			assert.equal(res.status, 502);
			const body = await readJson(res);
			assert.equal(body.error, "stripe_error");
			assert.equal(body.detail, "Checkout is temporarily unavailable");
			assertNoLeak(body, "price_month_live");
		}
	});

	it("success contract unchanged: { url, sessionId }", async () => {
		stubStripe({ body: { id: "cs_test_ok", url: "https://checkout.stripe.com/c/pay/cs_test_ok" } });
		const res = await handleCreateMembershipCheckoutSession(post({}), env);
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { url: "https://checkout.stripe.com/c/pay/cs_test_ok", sessionId: "cs_test_ok" });
	});
});

describe("confirm-membership-session resilience", () => {
	const envOf = (kv: MemKv, extra: Record<string, unknown> = {}) =>
		({ MEMBERSHIP_KV: kv, STRIPE_SECRET_KEY: "sk_test", ...extra }) as never;

	const activeRoutes = (sessionExtra: Record<string, unknown> = {}, subExtra: Record<string, unknown> = {}) => ({
		"/checkout/sessions/": {
			body: {
				id: "cs_m",
				metadata: { product: "membership", planId: "yin-membership" },
				mode: "subscription",
				subscription: "sub_9",
				customer_details: { email: EMAIL },
				...sessionExtra,
			},
		},
		"/subscriptions/sub_9": { body: { id: "sub_9", status: "active", current_period_end: FUTURE_SEC, ...subExtra } },
	});

	it("sessionId with path / query / fragment / space / oversize chars → 400 invalid_session, Stripe never called", async () => {
		const kv = mockKv();
		const calls = stubStripe(activeRoutes());
		for (const id of [
			"cs_../customers/cus_1",
			"cs_a/b",
			"cs_a?expand[]=customer",
			"cs_a#frag",
			"cs_a b",
			"cs_a%2Fb",
			"cs_",
			"cs_" + "a".repeat(253),
		]) {
			const res = await handleConfirmMembershipSession(post({ sessionId: id }), envOf(kv));
			assert.equal(res.status, 400, id);
			assert.equal((await readJson(res)).error, "invalid_session", id);
		}
		assert.equal(calls.length, 0);
		assert.equal(kv.memory.size, 0);
	});

	it("ordinary ids (cs_test_…, cs_live_…) still accepted", async () => {
		for (const id of ["cs_test_a1B2", "cs_live_a1B2", "cs_" + "a".repeat(252)]) {
			const kv = mockKv();
			stubStripe(activeRoutes({ id }));
			const res = await handleConfirmMembershipSession(post({ sessionId: id }), envOf(kv));
			assert.equal(res.status, 200, id);
			assert.equal((await readJson(res)).active, true, id);
		}
	});

	it("Stripe failure on session or subscription retrieve: 502 stripe_error fixed detail, no upstream text", async () => {
		const cases: Array<Record<string, Reply>> = [
			{ "/checkout/sessions/": { status: 401, body: { error: { message: SECRET_LEAK } } } },
			{ "/checkout/sessions/": "throw" },
			{ "/checkout/sessions/": { raw: "not json", status: 200 } },
			{ ...activeRoutes(), "/subscriptions/sub_9": { status: 500, body: { error: { message: SECRET_LEAK } } } },
		];
		for (const routes of cases) {
			const kv = mockKv();
			stubStripe(routes);
			const res = await handleConfirmMembershipSession(post({ sessionId: "cs_m" }), envOf(kv));
			assert.equal(res.status, 502);
			const body = await readJson(res);
			assert.equal(body.error, "stripe_error");
			assert.equal(body.detail, "Could not confirm the membership right now");
			assertNoLeak(body);
			assert.equal(kv.memory.size, 0);
		}
	});

	it("payment_status unpaid never unlocks even when the subscription reads active; nothing written", async () => {
		const kv = mockKv();
		stubStripe(activeRoutes({ payment_status: "unpaid" }));
		const res = await handleConfirmMembershipSession(post({ sessionId: "cs_m" }), envOf(kv));
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.active, false);
		assert.equal(body.unlocked, false);
		assert.equal(body.reason, "not_active");
		assert.equal(kv.memory.size, 0);
	});

	it("payment_status paid / no_payment_required (trial) / missing still unlock when subscription is active|trialing", async () => {
		for (const [payment_status, status] of [
			["paid", "active"],
			["no_payment_required", "trialing"],
			[undefined, "trialing"],
		] as const) {
			const kv = mockKv();
			stubStripe(activeRoutes(payment_status ? { payment_status } : {}, { status }));
			const body = await readJson(await handleConfirmMembershipSession(post({ sessionId: "cs_m" }), envOf(kv)));
			assert.equal(body.active, true, String(payment_status));
			assert.ok(await kv.get(membershipKvKey(EMAIL)));
		}
	});

	it("missing subscription status does not unlock", async () => {
		const kv = mockKv();
		stubStripe(activeRoutes({ payment_status: "paid" }, { status: undefined }));
		const body = await readJson(await handleConfirmMembershipSession(post({ sessionId: "cs_m" }), envOf(kv)));
		assert.equal(body.active, false);
		assert.equal(kv.memory.size, 0);
	});

	it("subscription id with unsafe characters is treated as missing_subscription, subscription never fetched", async () => {
		const kv = mockKv();
		const calls = stubStripe(activeRoutes({ subscription: "sub_../customers/cus_1" }));
		const res = await handleConfirmMembershipSession(post({ sessionId: "cs_m" }), envOf(kv));
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { active: false, unlocked: false, reason: "missing_subscription" });
		assert.equal(calls.some((u) => u.includes("/subscriptions/")), false);
		assert.equal(kv.memory.size, 0);
	});

	it("MEMBERSHIP_KV read/write failure → 503 storage_unavailable, no key or email leaked", async () => {
		for (const kv of [mockKv({ failGet: true }), mockKv({ failPut: true })]) {
			stubStripe(activeRoutes({ payment_status: "paid" }));
			const res = await handleConfirmMembershipSession(post({ sessionId: "cs_m" }), envOf(kv));
			assert.equal(res.status, 503);
			const body = await readJson(res);
			assert.equal(body.error, "storage_unavailable");
			assertNoLeak(body);
		}
	});

	it("OTP_KV failure while minting device token → confirmed 200 with deviceToken null", async () => {
		const kv = mockKv();
		stubStripe(activeRoutes({ payment_status: "paid" }));
		const res = await handleConfirmMembershipSession(
			post({ sessionId: "cs_m" }),
			envOf(kv, { OTP_KV: mockKv({ failPut: true }), RESTORE_OTP_PEPPER: PEPPER }),
		);
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.active, true);
		assert.equal(body.deviceToken, null);
		assert.ok(await kv.get(membershipKvKey(EMAIL)));
	});
});

describe("verify-membership resilience", () => {
	async function seedOtp(otp: MemKv) {
		const issued = await issueRestoreOtp({ kv: otp, pepper: PEPPER, purpose: "membership", email: EMAIL });
		assert.equal(issued.ok, true);
		return (issued as { ok: true; code: string }).code;
	}

	it("MEMBERSHIP_KV read failure → 503 storage_unavailable and the valid code is NOT consumed", async () => {
		const otp = mockKv();
		const code = await seedOtp(otp);
		const failing = mockKv({ failGet: true });
		let res = await handleVerifyMembership(
			post({ email: EMAIL, code }),
			{ MEMBERSHIP_KV: failing, OTP_KV: otp, RESTORE_OTP_PEPPER: PEPPER } as never,
		);
		assert.equal(res.status, 503);
		const body = await readJson(res);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body);
		assert.ok(otp.memory.has(restoreOtpKey("membership", EMAIL)), "code must survive the KV outage");

		// KV recovers: the same code still verifies.
		const kv = mockKv();
		await kv.put(membershipKvKey(EMAIL), membershipRecord());
		res = await handleVerifyMembership(
			post({ email: EMAIL, code }),
			{ MEMBERSHIP_KV: kv, OTP_KV: otp, RESTORE_OTP_PEPPER: PEPPER } as never,
		);
		assert.equal(res.status, 200);
		assert.equal((await readJson(res)).active, true);
	});

	it("OTP_KV failure during consume → 503 storage_unavailable, no internal text", async () => {
		const kv = mockKv();
		await kv.put(membershipKvKey(EMAIL), membershipRecord());
		const res = await handleVerifyMembership(
			post({ email: EMAIL, code: "123456" }),
			{ MEMBERSHIP_KV: kv, OTP_KV: mockKv({ failGet: true }), RESTORE_OTP_PEPPER: PEPPER } as never,
		);
		assert.equal(res.status, 503);
		const body = await readJson(res);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body);
	});

	it("valid code with no membership record is still consumed (single use unchanged)", async () => {
		const otp = mockKv();
		const code = await seedOtp(otp);
		const env = { MEMBERSHIP_KV: mockKv(), OTP_KV: otp, RESTORE_OTP_PEPPER: PEPPER } as never;
		let res = await handleVerifyMembership(post({ email: EMAIL, code }), env);
		assert.deepEqual(await readJson(res), { active: false, unlocked: false });
		res = await handleVerifyMembership(post({ email: EMAIL, code }), env);
		assert.equal(res.status, 401);
	});

	it("wrong code still 401 after reading the record first; record untouched", async () => {
		const otp = mockKv();
		await seedOtp(otp);
		const kv = mockKv();
		await kv.put(membershipKvKey(EMAIL), membershipRecord());
		const res = await handleVerifyMembership(
			post({ email: EMAIL, code: "000001" }),
			{ MEMBERSHIP_KV: kv, OTP_KV: otp, RESTORE_OTP_PEPPER: PEPPER } as never,
		);
		assert.equal(res.status, 401);
		assert.equal((await readJson(res)).error, "invalid_or_expired_code");
	});
});

describe("create-membership-portal-session resilience", () => {
	async function setup(subscriptionId = "sub_1") {
		const membership = mockKv();
		const otp = mockKv();
		const token = await deviceTokenFor(otp);
		await membership.put(membershipKvKey(EMAIL), membershipRecord(subscriptionId));
		const env = {
			STRIPE_SECRET_KEY: "sk_portal",
			MEMBERSHIP_KV: membership,
			OTP_KV: otp,
			RESTORE_OTP_PEPPER: PEPPER,
			MEMBERSHIP_PORTAL_RETURN_URL: "https://app.test/?product=1",
		} as never;
		return { membership, otp, token, env };
	}
	const portalOk: Record<string, Reply> = {
		"/subscriptions/": { body: { id: "sub_1", customer: "cus_1" } },
		"/billing_portal/sessions": { body: { id: "bps_1", url: "https://billing.stripe.com/p/session/x" } },
	};

	it("Stripe failure on retrieve / portal create: 502 stripe_error fixed detail, no upstream text", async () => {
		for (const routes of [
			{ ...portalOk, "/subscriptions/": { status: 401, body: { error: { message: SECRET_LEAK } } } },
			{ ...portalOk, "/billing_portal/sessions": { status: 400, body: { error: { message: "portal not configured" } } } },
			"throw" as const,
		]) {
			const { env, token } = await setup();
			stubStripe(routes);
			const res = await handleCreateMembershipPortalSession(post({ email: EMAIL, deviceToken: token }), env);
			assert.equal(res.status, 502);
			const body = await readJson(res);
			assert.equal(body.error, "stripe_error");
			assert.equal(body.detail, "Billing portal is temporarily unavailable");
			assertNoLeak(body, "portal not configured");
		}
	});

	it("stored subscription id with unsafe characters → 502 without calling Stripe", async () => {
		const { env, token } = await setup("sub_../customers/cus_1");
		const calls = stubStripe(portalOk);
		const res = await handleCreateMembershipPortalSession(post({ email: EMAIL, deviceToken: token }), env);
		assert.equal(res.status, 502);
		assert.equal((await readJson(res)).detail, "Billing portal is temporarily unavailable");
		assert.equal(calls.length, 0);
	});

	it("Stripe customer id with unsafe characters → 502 subscription missing customer, portal never created", async () => {
		const { env, token } = await setup();
		const calls = stubStripe({ ...portalOk, "/subscriptions/": { body: { id: "sub_1", customer: "cus_1/../x" } } });
		const res = await handleCreateMembershipPortalSession(post({ email: EMAIL, deviceToken: token }), env);
		assert.equal(res.status, 502);
		assert.equal((await readJson(res)).detail, "subscription missing customer");
		assert.equal(calls.some((u) => u.includes("/billing_portal/")), false);
	});

	it("KV failure on token check or membership read → 503 storage_unavailable", async () => {
		{
			const { env, token, membership } = await setup();
			stubStripe(portalOk);
			const res = await handleCreateMembershipPortalSession(
				post({ email: EMAIL, deviceToken: token }),
				{ ...(env as object), OTP_KV: mockKv({ failGet: true }), MEMBERSHIP_KV: membership } as never,
			);
			assert.equal(res.status, 503);
			const body = await readJson(res);
			assert.equal(body.error, "storage_unavailable");
			assertNoLeak(body);
		}
		{
			const { env, token, otp } = await setup();
			stubStripe(portalOk);
			const res = await handleCreateMembershipPortalSession(
				post({ email: EMAIL, deviceToken: token }),
				{ ...(env as object), OTP_KV: otp, MEMBERSHIP_KV: mockKv({ failGet: true }) } as never,
			);
			assert.equal(res.status, 503);
			assert.equal((await readJson(res)).error, "storage_unavailable");
		}
	});
});

describe("membership-entitlement resilience", () => {
	it("KV failure on token check or membership read → 503 storage_unavailable, no key or email leaked", async () => {
		const otp = mockKv();
		const token = await deviceTokenFor(otp);
		const kv = mockKv();
		await kv.put(membershipKvKey(EMAIL), membershipRecord());

		let res = await handleMembershipEntitlement(
			post({ email: EMAIL, deviceToken: token }),
			{ MEMBERSHIP_KV: kv, OTP_KV: mockKv({ failGet: true }), RESTORE_OTP_PEPPER: PEPPER } as never,
		);
		assert.equal(res.status, 503);
		let body = await readJson(res);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body);

		res = await handleMembershipEntitlement(
			post({ email: EMAIL, deviceToken: token }),
			{ MEMBERSHIP_KV: mockKv({ failGet: true }), OTP_KV: otp, RESTORE_OTP_PEPPER: PEPPER } as never,
		);
		assert.equal(res.status, 503);
		body = await readJson(res);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body);
	});

	it("healthy KV still returns the active entitlement shape", async () => {
		const otp = mockKv();
		const token = await deviceTokenFor(otp);
		const kv = mockKv();
		await kv.put(membershipKvKey(EMAIL), membershipRecord());
		const res = await handleMembershipEntitlement(
			post({ email: EMAIL, deviceToken: token }),
			{ MEMBERSHIP_KV: kv, OTP_KV: otp, RESTORE_OTP_PEPPER: PEPPER } as never,
		);
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.active, true);
		assert.equal(body.subscription.via, "payment");
	});
});
