/**
 * Wrapup pack 2 · checkout + portal route unit guard (offline).
 *
 * Routes under test (no dedicated tests on origin/develop):
 * - POST /api/create-tip-checkout-session              (createTipCheckoutSession.ts)
 * - POST /api/create-sanctuary-checkout-session        (createSanctuaryCheckoutSession.ts)
 * - POST /api/create-pro-checkout-session              (createProCheckoutSession.ts)
 * - POST /api/create-companion-addon-checkout-session  (createCompanionAddonCheckoutSession.ts)
 * - POST /api/create-art-collection-checkout-session   (createArtCollectionCheckoutSession.ts)
 * - POST /api/create-membership-portal-session         (createMembershipPortalSession.ts)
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

const { handleCreateTipCheckoutSession } = await import("./createTipCheckoutSession.ts");
const { handleCreateSanctuaryCheckoutSession } = await import("./createSanctuaryCheckoutSession.ts");
const { handleCreateProCheckoutSession } = await import("./createProCheckoutSession.ts");
const { handleCreateCompanionAddonCheckoutSession } = await import("./createCompanionAddonCheckoutSession.ts");
const { handleCreateArtCollectionCheckoutSession } = await import("./createArtCollectionCheckoutSession.ts");
const { handleCreateMembershipPortalSession } = await import("./createMembershipPortalSession.ts");
const { mintMembershipDeviceToken } = await import("../lib/membershipDeviceToken.ts");
const { membershipKvKey } = await import("../lib/membershipKv.ts");
const { editionSoldKey } = await import("../lib/artEditionCatalog.ts");

type Handler = (request: Request, env: never) => Promise<Response>;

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

function post(body: unknown, raw?: string, url = "https://cloud.test/api/x"): Request {
	return new Request(url, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: raw !== undefined ? raw : JSON.stringify(body),
	});
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
	return (await res.json()) as Record<string, unknown>;
}

const realFetch = globalThis.fetch;
type Call = { url: string; auth: string; params: URLSearchParams };
let calls: Call[] = [];

beforeEach(() => {
	calls = [];
});
afterEach(() => {
	globalThis.fetch = realFetch;
});

type Reply = { status?: number; body?: unknown; raw?: string } | "throw";

function stubStripe(reply: (call: Call) => Reply) {
	globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
		const headers = new Headers(init?.headers);
		const call: Call = {
			url,
			auth: headers.get("authorization") || "",
			params: new URLSearchParams(typeof init?.body === "string" ? init.body : ""),
		};
		calls.push(call);
		const r = reply(call);
		if (r === "throw") throw new TypeError("network down");
		return new Response(r.raw !== undefined ? r.raw : JSON.stringify(r.body ?? {}), {
			status: r.status ?? 200,
			headers: { "content-type": "application/json" },
		});
	}) as typeof fetch;
}

const okSession = (): Reply => ({ body: { id: "cs_test_1", url: "https://checkout.stripe.com/c/pay/cs_test_1" } });

type CheckoutCase = {
	name: string;
	handler: Handler;
	env: Record<string, string>;
	required: string[];
	mode: "payment" | "subscription";
	priceEnv: string;
	successEnv: string;
	cancelEnv: string;
	metadata: Record<string, string>;
};

const CHECKOUTS: CheckoutCase[] = [
	{
		name: "tip",
		handler: handleCreateTipCheckoutSession as Handler,
		env: {
			STRIPE_SECRET_KEY: "sk_tip",
			STRIPE_PRICE_ID: "price_tip",
			CHECKOUT_SUCCESS_URL: "http://127.0.0.1:5173/?product=1&tip_session={CHECKOUT_SESSION_ID}",
			CHECKOUT_CANCEL_URL: "http://127.0.0.1:5173/?product=1&tip_cancel=1",
		},
		required: ["STRIPE_SECRET_KEY", "STRIPE_PRICE_ID", "CHECKOUT_SUCCESS_URL", "CHECKOUT_CANCEL_URL"],
		mode: "payment",
		priceEnv: "STRIPE_PRICE_ID",
		successEnv: "CHECKOUT_SUCCESS_URL",
		cancelEnv: "CHECKOUT_CANCEL_URL",
		metadata: { product: "tip" },
	},
	{
		name: "sanctuary",
		handler: handleCreateSanctuaryCheckoutSession as Handler,
		env: {
			STRIPE_SECRET_KEY: "sk_sanct",
			STRIPE_SANCTUARY_PRICE_ID: "price_sanct",
			SANCTUARY_CHECKOUT_SUCCESS_URL: "http://127.0.0.1:5173/?product=1&sanctuary_session={CHECKOUT_SESSION_ID}",
			SANCTUARY_CHECKOUT_CANCEL_URL: "http://127.0.0.1:5173/?product=1",
		},
		required: [
			"STRIPE_SECRET_KEY",
			"STRIPE_SANCTUARY_PRICE_ID",
			"SANCTUARY_CHECKOUT_SUCCESS_URL",
			"SANCTUARY_CHECKOUT_CANCEL_URL",
		],
		mode: "payment",
		priceEnv: "STRIPE_SANCTUARY_PRICE_ID",
		successEnv: "SANCTUARY_CHECKOUT_SUCCESS_URL",
		cancelEnv: "SANCTUARY_CHECKOUT_CANCEL_URL",
		metadata: { product: "sanctuary", itemId: "yin-sanctuary-lifetime" },
	},
	{
		name: "pro",
		handler: handleCreateProCheckoutSession as Handler,
		env: {
			STRIPE_SECRET_KEY: "sk_pro",
			STRIPE_PRO_PRICE_ID: "price_pro",
			PRO_CHECKOUT_SUCCESS_URL: "http://127.0.0.1:5173/?product=1&pro_session={CHECKOUT_SESSION_ID}",
			PRO_CHECKOUT_CANCEL_URL: "http://127.0.0.1:5173/?product=1",
		},
		required: ["STRIPE_SECRET_KEY", "STRIPE_PRO_PRICE_ID", "PRO_CHECKOUT_SUCCESS_URL", "PRO_CHECKOUT_CANCEL_URL"],
		mode: "subscription",
		priceEnv: "STRIPE_PRO_PRICE_ID",
		successEnv: "PRO_CHECKOUT_SUCCESS_URL",
		cancelEnv: "PRO_CHECKOUT_CANCEL_URL",
		metadata: { product: "pro", planId: "focus-tiger-pro" },
	},
	{
		name: "companion-addon",
		handler: handleCreateCompanionAddonCheckoutSession as Handler,
		env: {
			STRIPE_SECRET_KEY: "sk_addon",
			STRIPE_COMPANION_ADDON_PRICE_ID: "price_addon",
			COMPANION_ADDON_CHECKOUT_SUCCESS_URL: "http://127.0.0.1:5173/?product=1&addon_session={CHECKOUT_SESSION_ID}",
			COMPANION_ADDON_CHECKOUT_CANCEL_URL: "http://127.0.0.1:5173/?product=1",
		},
		required: [
			"STRIPE_SECRET_KEY",
			"STRIPE_COMPANION_ADDON_PRICE_ID",
			"COMPANION_ADDON_CHECKOUT_SUCCESS_URL",
			"COMPANION_ADDON_CHECKOUT_CANCEL_URL",
		],
		mode: "payment",
		priceEnv: "STRIPE_COMPANION_ADDON_PRICE_ID",
		successEnv: "COMPANION_ADDON_CHECKOUT_SUCCESS_URL",
		cancelEnv: "COMPANION_ADDON_CHECKOUT_CANCEL_URL",
		metadata: { product: "companion-addon", itemId: "companion.addon.lifetime" },
	},
];

for (const c of CHECKOUTS) {
	describe("create-" + c.name + "-checkout-session", () => {
		it("503 misconfigured when any required env is missing or blank, without calling Stripe", async () => {
			stubStripe(okSession);
			for (const key of c.required) {
				for (const v of [undefined, "   "]) {
					const env = { ...c.env, [key]: v } as never;
					const res = await c.handler(post({}), env);
					assert.equal(res.status, 503, key + "=" + String(v));
					assert.equal((await readJson(res)).error, "misconfigured");
				}
			}
			assert.equal(calls.length, 0);
		});

		it("empty / non-JSON / null body still creates a session without customer_email", async () => {
			stubStripe(okSession);
			for (const raw of ["", "{bad", "null", "[]"]) {
				const res = await c.handler(post(null, raw), c.env as never);
				assert.equal(res.status, 200, raw);
				assert.deepEqual(await readJson(res), {
					url: "https://checkout.stripe.com/c/pay/cs_test_1",
					sessionId: "cs_test_1",
				});
			}
			for (const call of calls) {
				assert.equal(call.params.has("customer_email"), false);
			}
			assert.equal(calls.length, 4);
		});

		it("sends the product's own price, mode, metadata and configured return URLs with the bearer secret", async () => {
			stubStripe(okSession);
			const res = await c.handler(post({}), c.env as never);
			assert.equal(res.status, 200);
			assert.equal(calls.length, 1);
			const call = calls[0];
			assert.equal(call.url, "https://api.stripe.com/v1/checkout/sessions");
			assert.equal(call.auth, "Bearer " + c.env.STRIPE_SECRET_KEY);
			assert.equal(call.params.get("mode"), c.mode);
			assert.equal(call.params.get("line_items[0][price]"), c.env[c.priceEnv]);
			assert.equal(call.params.get("line_items[0][quantity]"), "1");
			assert.equal(call.params.get("success_url"), c.env[c.successEnv]);
			assert.equal(call.params.get("cancel_url"), c.env[c.cancelEnv]);
			for (const [k, v] of Object.entries(c.metadata)) {
				assert.equal(call.params.get("metadata[" + k + "]"), v, k);
				if (c.mode === "subscription") {
					assert.equal(call.params.get("subscription_data[metadata][" + k + "]"), v, "sub " + k);
				}
			}
		});

		it("normalizes a plausible email and rejects an implausible one with 400", async () => {
			stubStripe(okSession);
			const ok = await c.handler(post({ email: "  Buyer@Example.COM " }), c.env as never);
			assert.equal(ok.status, 200);
			assert.equal(calls[0].params.get("customer_email"), "buyer@example.com");
			for (const bad of ["nope", "a@b", "a b@example.com"]) {
				const res = await c.handler(post({ email: bad }), c.env as never);
				assert.equal(res.status, 400, bad);
				assert.equal((await readJson(res)).error, "invalid_email");
			}
			// Blank / non-string email is ignored (Checkout collects it).
			for (const ignored of ["   ", 42, null]) {
				const res = await c.handler(post({ email: ignored }), c.env as never);
				assert.equal(res.status, 200, String(ignored));
			}
			assert.equal(calls.length, 4);
		});

		it("desktop returnSurface rewrites return URLs to the Worker bridge; loopback pageOrigin is honoured; foreign origin is not", async () => {
			stubStripe(okSession);
			await c.handler(post({ returnSurface: "desktop" }, undefined, "https://worker.test/api/x"), c.env as never);
			const desk = calls[0].params.get("success_url")!;
			assert.ok(desk.startsWith("https://worker.test/checkout/desktop-return?"), desk);
			assert.ok(desk.includes("{CHECKOUT_SESSION_ID}") || desk.includes("%7BCHECKOUT_SESSION_ID%7D"), desk);
			assert.ok(calls[0].params.get("cancel_url")!.startsWith("https://worker.test/checkout/desktop-return"));

			await c.handler(post({ pageOrigin: "http://localhost:5174" }), c.env as never);
			assert.ok(calls[1].params.get("success_url")!.startsWith("http://localhost:5174/?product=1"), calls[1].params.get("success_url")!);

			await c.handler(post({ pageOrigin: "https://evil.example" }), c.env as never);
			assert.equal(calls[2].params.get("success_url"), c.env[c.successEnv]);
			assert.equal(calls[2].params.get("cancel_url"), c.env[c.cancelEnv]);
		});

		it("502 stripe_error on Stripe non-2xx, network failure, non-JSON reply or missing url", async () => {
			const replies: Array<() => Reply> = [
				() => ({ status: 402, body: { error: { message: "card declined" } } }),
				() => "throw",
				() => ({ status: 200, raw: "<html>oops</html>" }),
				() => ({ status: 200, body: { id: "cs_nourl", url: null } }),
			];
			for (const reply of replies) {
				stubStripe(reply);
				const res = await c.handler(post({}), c.env as never);
				assert.equal(res.status, 502);
				assert.equal((await readJson(res)).error, "stripe_error");
			}
		});
	});
}

describe("create-art-collection-checkout-session", () => {
	const SET = "celadon-relief-five";
	const envOf = (extra: Record<string, unknown> = {}) =>
		({
			STRIPE_SECRET_KEY: "sk_art",
			ART_COLLECTION_CHECKOUT_SUCCESS_URL: "http://127.0.0.1:5173/?product=1&art_session={CHECKOUT_SESSION_ID}",
			ART_COLLECTION_CHECKOUT_CANCEL_URL: "http://127.0.0.1:5173/?product=1",
			...extra,
		}) as never;

	it("503 when secret or return URLs are missing", async () => {
		stubStripe(okSession);
		for (const key of ["STRIPE_SECRET_KEY", "ART_COLLECTION_CHECKOUT_SUCCESS_URL", "ART_COLLECTION_CHECKOUT_CANCEL_URL"]) {
			const res = await handleCreateArtCollectionCheckoutSession(
				post({ artId: SET, email: "a@example.com" }),
				envOf({ [key]: "" }),
			);
			assert.equal(res.status, 503, key);
		}
		assert.equal(calls.length, 0);
	});

	it("400 invalid_json for empty or malformed body", async () => {
		stubStripe(okSession);
		for (const raw of ["", "{bad"]) {
			const res = await handleCreateArtCollectionCheckoutSession(post(null, raw), envOf());
			assert.equal(res.status, 400);
			assert.equal((await readJson(res)).error, "invalid_json");
		}
		assert.equal(calls.length, 0);
	});

	it("400 invalid_email when email missing / implausible / non-string", async () => {
		stubStripe(okSession);
		for (const email of [undefined, "", "nope", 42]) {
			const res = await handleCreateArtCollectionCheckoutSession(post({ artId: SET, email }), envOf());
			assert.equal(res.status, 400, String(email));
			assert.equal((await readJson(res)).error, "invalid_email");
		}
		assert.equal(calls.length, 0);
	});

	it("400 unknown_art for missing ids, single old sheets and unknown ids", async () => {
		stubStripe(okSession);
		for (const artId of [undefined, "", "celadon-taotie-gu", "celadon-relief-dragon-gu", "no-such"]) {
			const res = await handleCreateArtCollectionCheckoutSession(
				post({ artId, email: "a@example.com" }),
				envOf(),
			);
			assert.equal(res.status, 400, String(artId));
			assert.equal((await readJson(res)).error, "unknown_art");
		}
		assert.equal(calls.length, 0);
	});

	it("409 edition_closed once the sold counter reaches the limit; below the limit proceeds", async () => {
		stubStripe(okSession);
		const kv = memKv();
		await kv.put(editionSoldKey(SET), "100");
		const closed = await handleCreateArtCollectionCheckoutSession(
			post({ artId: SET, email: "a@example.com" }),
			envOf({ SANCTUARY_KV: kv }),
		);
		assert.equal(closed.status, 409);
		assert.equal((await readJson(closed)).error, "edition_closed");
		assert.equal(calls.length, 0);

		await kv.put(editionSoldKey(SET), "99");
		const open = await handleCreateArtCollectionCheckoutSession(
			post({ artId: SET, email: "a@example.com" }),
			envOf({ SANCTUARY_KV: kv }),
		);
		assert.equal(open.status, 200);
	});

	it("creates a one-time session with server-side price_data, art metadata and normalized email", async () => {
		stubStripe(okSession);
		const res = await handleCreateArtCollectionCheckoutSession(
			post({ artId: " " + SET + " ", email: " Buyer@Example.COM " }),
			envOf(),
		);
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), {
			url: "https://checkout.stripe.com/c/pay/cs_test_1",
			sessionId: "cs_test_1",
		});
		const p = calls[0].params;
		assert.equal(calls[0].auth, "Bearer sk_art");
		assert.equal(p.get("mode"), "payment");
		assert.equal(p.get("line_items[0][quantity]"), "1");
		assert.equal(p.get("line_items[0][price_data][currency]"), "usd");
		assert.equal(p.get("line_items[0][price_data][unit_amount]"), "995");
		assert.equal(p.get("line_items[0][price_data][product_data][name]"), "Celadon relief five");
		assert.equal(p.get("metadata[product]"), "art-collection");
		assert.equal(p.get("metadata[artId]"), SET);
		assert.equal(p.get("payment_intent_data[metadata][artId]"), SET);
		assert.equal(p.get("customer_email"), "buyer@example.com");
	});

	it("client-supplied amount / currency cannot change the server price", async () => {
		stubStripe(okSession);
		await handleCreateArtCollectionCheckoutSession(
			post({ artId: SET, email: "a@example.com", unitAmount: 1, currency: "jpy", quantity: 50 }),
			envOf(),
		);
		assert.equal(calls[0].params.get("line_items[0][price_data][unit_amount]"), "995");
		assert.equal(calls[0].params.get("line_items[0][price_data][currency]"), "usd");
		assert.equal(calls[0].params.get("line_items[0][quantity]"), "1");
	});

	it("502 stripe_error on Stripe failure or network error", async () => {
		stubStripe(() => ({ status: 500, body: { error: { message: "stripe down" } } }));
		let res = await handleCreateArtCollectionCheckoutSession(post({ artId: SET, email: "a@example.com" }), envOf());
		assert.equal(res.status, 502);
		stubStripe(() => "throw");
		res = await handleCreateArtCollectionCheckoutSession(post({ artId: SET, email: "a@example.com" }), envOf());
		assert.equal(res.status, 502);
	});
});

describe("create-membership-portal-session", () => {
	const PEPPER = "portal-pepper";
	const EMAIL = "member@example.com";

	async function setup(opts: { subscriptionId?: string | null; record?: string } = {}) {
		const membership = memKv();
		const otp = memKv();
		const minted = await mintMembershipDeviceToken({
			kv: otp as never,
			pepper: PEPPER,
			email: EMAIL,
			subscriptionId: "sub_1",
		});
		assert.equal(minted.ok, true);
		const token = (minted as { ok: true; deviceToken: string }).deviceToken;
		if (opts.record !== undefined) {
			await membership.put(membershipKvKey(EMAIL), opts.record);
		} else if (opts.subscriptionId !== null) {
			await membership.put(
				membershipKvKey(EMAIL),
				JSON.stringify({
					active: true,
					periodEndsAt: new Date(Date.now() + 86400000).toISOString(),
					planId: "yin-membership",
					receiptId: "cs_1",
					subscriptionId: opts.subscriptionId ?? "sub_1",
				}),
			);
		}
		const env = {
			STRIPE_SECRET_KEY: "sk_portal",
			MEMBERSHIP_KV: membership,
			OTP_KV: otp,
			RESTORE_OTP_PEPPER: PEPPER,
			MEMBERSHIP_PORTAL_RETURN_URL: "https://app.test/?product=1",
		};
		return { membership, otp, token, env };
	}

	const portalOk = (call: Call): Reply => {
		if (call.url.includes("/subscriptions/")) return { body: { id: "sub_1", customer: "cus_1" } };
		if (call.url.includes("/billing_portal/sessions")) return { body: { id: "bps_1", url: "https://billing.stripe.com/p/session/x" } };
		return { status: 404, body: {} };
	};

	it("503 when secret, MEMBERSHIP_KV or OTP_KV is missing", async () => {
		const { env } = await setup();
		stubStripe(portalOk);
		for (const key of ["STRIPE_SECRET_KEY", "MEMBERSHIP_KV", "OTP_KV"]) {
			const res = await handleCreateMembershipPortalSession(
				post({ email: EMAIL, deviceToken: "x" }),
				{ ...env, [key]: undefined } as never,
			);
			assert.equal(res.status, 503, key);
		}
		assert.equal(calls.length, 0);
	});

	it("400 invalid_json, 400 invalid_email, 401 missing deviceToken", async () => {
		const { env, token } = await setup();
		stubStripe(portalOk);
		for (const raw of ["", "{bad"]) {
			const res = await handleCreateMembershipPortalSession(post(null, raw), env as never);
			assert.equal((await readJson(res)).error, "invalid_json");
		}
		for (const email of [undefined, "nope", 7]) {
			const res = await handleCreateMembershipPortalSession(post({ email, deviceToken: token }), env as never);
			assert.equal(res.status, 400, String(email));
			assert.equal((await readJson(res)).error, "invalid_email");
		}
		for (const t of [undefined, "", "   ", 9]) {
			const res = await handleCreateMembershipPortalSession(post({ email: EMAIL, deviceToken: t }), env as never);
			assert.equal(res.status, 401, String(t));
		}
		assert.equal(calls.length, 0);
	});

	it("503 when pepper missing; 401 for unknown token or token of another email", async () => {
		const { env, token, otp } = await setup();
		stubStripe(portalOk);
		let res = await handleCreateMembershipPortalSession(
			post({ email: EMAIL, deviceToken: token }),
			{ ...env, RESTORE_OTP_PEPPER: "" } as never,
		);
		assert.equal(res.status, 503);
		res = await handleCreateMembershipPortalSession(
			post({ email: EMAIL, deviceToken: "z".repeat(32) }),
			env as never,
		);
		assert.equal(res.status, 401);
		const other = await mintMembershipDeviceToken({
			kv: otp as never,
			pepper: PEPPER,
			email: "other@example.com",
			subscriptionId: "sub_2",
		});
		res = await handleCreateMembershipPortalSession(
			post({ email: EMAIL, deviceToken: (other as { ok: true; deviceToken: string }).deviceToken }),
			env as never,
		);
		assert.equal(res.status, 401);
		assert.equal(calls.length, 0);
	});

	it("404 when the email has no membership or the record has no subscriptionId or is corrupt", async () => {
		stubStripe(portalOk);
		for (const opts of [{ subscriptionId: null }, { record: JSON.stringify({ active: true }) }, { record: "{broken" }]) {
			const { env, token } = await setup(opts);
			const res = await handleCreateMembershipPortalSession(post({ email: EMAIL, deviceToken: token }), env as never);
			assert.equal(res.status, 404, JSON.stringify(opts));
		}
		assert.equal(calls.length, 0);
	});

	it("returns the portal URL for a valid member, using the configured return URL and customer id", async () => {
		const { env, token } = await setup();
		stubStripe(portalOk);
		const res = await handleCreateMembershipPortalSession(
			post({ email: " Member@Example.com ", deviceToken: token }),
			env as never,
		);
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { url: "https://billing.stripe.com/p/session/x" });
		assert.equal(calls.length, 2);
		assert.ok(calls[0].url.endsWith("/subscriptions/sub_1"));
		assert.equal(calls[1].params.get("customer"), "cus_1");
		assert.equal(calls[1].params.get("return_url"), "https://app.test/?product=1");
		assert.equal(calls[1].auth, "Bearer sk_portal");
	});

	it("falls back to MEMBERSHIP_CHECKOUT_CANCEL_URL, then loopback, for the portal return URL", async () => {
		stubStripe(portalOk);
		const a = await setup();
		await handleCreateMembershipPortalSession(
			post({ email: EMAIL, deviceToken: a.token }),
			{ ...a.env, MEMBERSHIP_PORTAL_RETURN_URL: "", MEMBERSHIP_CHECKOUT_CANCEL_URL: "https://cancel.test/" } as never,
		);
		assert.equal(calls[1].params.get("return_url"), "https://cancel.test/");
		calls = [];
		const b = await setup();
		await handleCreateMembershipPortalSession(
			post({ email: EMAIL, deviceToken: b.token }),
			{ ...b.env, MEMBERSHIP_PORTAL_RETURN_URL: "" } as never,
		);
		assert.equal(calls[1].params.get("return_url"), "http://127.0.0.1:5173/?product=1");
	});

	it("502 when subscription has no customer, subscription retrieve fails, or portal create fails", async () => {
		const { env, token } = await setup();
		stubStripe((call) =>
			call.url.includes("/subscriptions/") ? { body: { id: "sub_1", customer: null } } : portalOk(call),
		);
		let res = await handleCreateMembershipPortalSession(post({ email: EMAIL, deviceToken: token }), env as never);
		assert.equal(res.status, 502);
		assert.equal((await readJson(res)).detail, "subscription missing customer");

		stubStripe((call) =>
			call.url.includes("/subscriptions/") ? { status: 404, body: { error: { message: "No such subscription" } } } : portalOk(call),
		);
		res = await handleCreateMembershipPortalSession(post({ email: EMAIL, deviceToken: token }), env as never);
		assert.equal(res.status, 502);

		stubStripe((call) =>
			call.url.includes("/billing_portal/") ? { status: 400, body: { error: { message: "portal not configured" } } } : portalOk(call),
		);
		res = await handleCreateMembershipPortalSession(post({ email: EMAIL, deviceToken: token }), env as never);
		assert.equal(res.status, 502);
		assert.equal((await readJson(res)).detail, "Billing portal is temporarily unavailable");

		stubStripe(() => "throw");
		res = await handleCreateMembershipPortalSession(post({ email: EMAIL, deviceToken: token }), env as never);
		assert.equal(res.status, 502);
	});
});
