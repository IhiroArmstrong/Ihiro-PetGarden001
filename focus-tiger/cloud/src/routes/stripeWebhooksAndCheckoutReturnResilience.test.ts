/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Stripe webhook / desktop checkout return / Pro checkout + confirm resilience guard (offline).
 *
 * Locks:
 * - stripe-webhook: signed JSON `null` / non-object body → 400 invalid_json (used to throw);
 *   oversized body → 413 payload_too_large; KV failure → 503 storage_unavailable without
 *   internal text; one-time checkout with missing payment_status never grants; subscription
 *   checkout with payment_status "unpaid" never activates membership.
 * - membership webhook handlers: Stripe retrieve failures never echo upstream error text.
 * - desktop-return: deep link always targets the fixed shell origin; query is percent-encoded
 *   so markup / quotes cannot break out of attributes or the inline script; no stale brand.
 * - create-pro-checkout-session: Stripe failure → fixed 502 detail.
 * - confirm-pro-session: sessionId must be `cs_` + [A-Za-z0-9_] (≤ 255); missing / unpaid
 *   payment_status never unlocks; "paid" and "no_payment_required" still unlock; Stripe
 *   failure → fixed 502 detail; KV failure → 503 storage_unavailable.
 *
 * KV is an in-memory Map; Stripe is stubbed global fetch. No network.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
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

const { handleStripeWebhook } = await import("./stripeWebhook.ts");
const { handleDesktopCheckoutReturn } = await import("./desktopCheckoutReturn.ts");
const { handleCreateProCheckoutSession } = await import("./createProCheckoutSession.ts");
const { handleConfirmProSession } = await import("./confirmProSession.ts");

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WHSEC = "whsec_resilience_unit";
const STRIPE_LEAK = "Invalid API Key provided: sk_live_****LEAK";
const KV_LEAK = "KV GET failed for key membership:owner@example.com";

type MemKv = { memory: Map<string, string>; get(k: string): Promise<string | null>; put(k: string, v: string): Promise<void>; delete(k: string): Promise<void> };
function memKv(): MemKv {
	const memory = new Map<string, string>();
	return {
		memory,
		async get(k) {
			return memory.has(k) ? memory.get(k)! : null;
		},
		async put(k, v) {
			memory.set(k, String(v));
		},
		async delete(k) {
			memory.delete(k);
		},
	};
}
function throwingKv(): MemKv {
	const boom = async () => {
		throw new Error(KV_LEAK);
	};
	return { memory: new Map(), get: boom, put: boom, delete: boom } as MemKv;
}

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
	const enc = new TextEncoder();
	const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
	const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
	return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sendWebhook(payload: string, env: Record<string, unknown>, extraHeaders: Record<string, string> = {}): Promise<Response> {
	const t = Math.floor(Date.now() / 1000);
	const sig = await hmacSha256Hex(WHSEC, t + "." + payload);
	return handleStripeWebhook(
		new Request("https://cloud.test/api/stripe-webhook", {
			method: "POST",
			headers: { "content-type": "application/json", "stripe-signature": "t=" + t + ",v1=" + sig, ...extraHeaders },
			body: payload,
		}),
		{ STRIPE_WEBHOOK_SECRET: WHSEC, ...env } as never,
	);
}

function completed(session: Record<string, unknown>, eventId = "evt_" + Math.random().toString(36).slice(2)): string {
	return JSON.stringify({ id: eventId, type: "checkout.session.completed", data: { object: session } });
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
	return (await res.json()) as Record<string, unknown>;
}

const originalFetch = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = originalFetch;
});

type Route = { body?: unknown; status?: number; throws?: string };
function stubStripe(routes: Record<string, Route>): string[] {
	const calls: string[] = [];
	globalThis.fetch = (async (input: RequestInfo | URL) => {
		const url = String(input);
		calls.push(url);
		for (const [frag, r] of Object.entries(routes)) {
			if (url.includes(frag)) {
				if (r.throws) throw new Error(r.throws);
				return new Response(JSON.stringify(r.body ?? {}), { status: r.status ?? 200 });
			}
		}
		return new Response("{}", { status: 404 });
	}) as typeof fetch;
	return calls;
}

describe("stripe-webhook · malformed / oversized bodies", () => {
	it("signed JSON null or non-object body → 400 invalid_json, nothing written", async () => {
		const kv = memKv();
		for (const body of ["null", "[]", "42", '"str"', "true"]) {
			const res = await sendWebhook(body, { TIP_KV: kv });
			assert.equal(res.status, 400, body);
			assert.equal((await readJson(res)).error, "invalid_json", body);
		}
		assert.equal(kv.memory.size, 0);
	});

	it("oversized body → 413 payload_too_large (declared length or actual length)", async () => {
		const big = JSON.stringify({ id: "evt_big", type: "ping", pad: "a".repeat(1_000_001) });
		const res = await sendWebhook(big, {});
		assert.equal(res.status, 413);
		assert.equal((await readJson(res)).error, "payload_too_large");
		const declared = await sendWebhook(JSON.stringify({ type: "ping" }), {}, { "content-length": "5000000" });
		assert.equal(declared.status, 413);
	});

	it("normal small signed event still accepted", async () => {
		const res = await sendWebhook(JSON.stringify({ id: "evt_ping", type: "ping" }), {});
		assert.equal(res.status, 200);
		assert.equal((await readJson(res)).ignored, true);
	});
});

describe("stripe-webhook · KV failure converges to 503 storage_unavailable", () => {
	it("tip write path: KV throw → 503 without internal text / email / key", async () => {
		const res = await sendWebhook(
			completed({ id: "cs_tip_kv", mode: "payment", payment_status: "paid", customer_email: "owner@example.com" }),
			{ TIP_KV: throwingKv() },
		);
		assert.equal(res.status, 503);
		const text = await res.text();
		assert.match(text, /storage_unavailable/);
		assert.doesNotMatch(text, /owner@example\.com|KV GET|membership:/);
	});

	it("membership invoice.paid and subscription.deleted: KV throw → 503", async () => {
		for (const type of ["invoice.paid", "customer.subscription.deleted", "customer.subscription.updated"]) {
			const res = await sendWebhook(
				JSON.stringify({ id: "evt_" + type, type, data: { object: { id: "sub_1", subscription: "sub_1" } } }),
				{ MEMBERSHIP_KV: throwingKv(), STRIPE_SECRET_KEY: "sk_test" },
			);
			assert.equal(res.status, 503, type);
			const text = await res.text();
			assert.match(text, /storage_unavailable/, type);
			assert.doesNotMatch(text, /owner@example\.com|KV GET/, type);
		}
	});
});

describe("stripe-webhook · payment_status gating", () => {
	it("one-time checkout with missing payment_status never grants tip / sanctuary", async () => {
		const tip = memKv();
		const r1 = await sendWebhook(completed({ id: "cs_np", mode: "payment", customer_email: "t@example.com" }), { TIP_KV: tip });
		assert.equal(r1.status, 200);
		assert.equal((await readJson(r1)).reason, "not_paid");
		assert.equal(tip.memory.size, 0);

		const sanc = memKv();
		const r2 = await sendWebhook(
			completed({ id: "cs_ns", mode: "payment", metadata: { product: "sanctuary" }, customer_email: "s@example.com" }),
			{ SANCTUARY_KV: sanc },
		);
		assert.equal((await readJson(r2)).reason, "not_paid");
		assert.equal(sanc.memory.size, 0);
	});

	it("one-time paid checkout still stores tip (replay of same receipt stays duplicate)", async () => {
		const tip = memKv();
		const session = { id: "cs_paid", mode: "payment", payment_status: "paid", customer_email: "t@example.com" };
		const r1 = await sendWebhook(completed(session, "evt_a"), { TIP_KV: tip });
		assert.equal((await readJson(r1)).stored, true);
		const r2 = await sendWebhook(completed(session, "evt_b"), { TIP_KV: tip });
		assert.equal((await readJson(r2)).duplicate, true);
	});

	it("subscription checkout with payment_status unpaid never activates membership", async () => {
		const kv = memKv();
		const calls = stubStripe({
			"/subscriptions/sub_m": { body: { id: "sub_m", status: "active", current_period_end: 1_800_000_000, metadata: { product: "membership" } } },
		});
		const res = await sendWebhook(
			completed({ id: "cs_m", mode: "subscription", payment_status: "unpaid", metadata: { product: "membership" }, subscription: "sub_m", customer_email: "m@example.com" }),
			{ MEMBERSHIP_KV: kv, STRIPE_SECRET_KEY: "sk_test" },
		);
		assert.equal(res.status, 200);
		assert.equal((await readJson(res)).reason, "not_paid");
		assert.equal(kv.memory.size, 0);
		assert.equal(calls.length, 0);
	});

	it("subscription checkout paid / no_payment_required still activates membership", async () => {
		for (const ps of ["paid", "no_payment_required"]) {
			const kv = memKv();
			stubStripe({
				"/subscriptions/sub_m": { body: { id: "sub_m", status: "active", current_period_end: 1_800_000_000, metadata: { product: "membership" } } },
			});
			const res = await sendWebhook(
				completed({ id: "cs_m_" + ps, mode: "subscription", payment_status: ps, metadata: { product: "membership" }, subscription: "sub_m", customer_email: "m@example.com" }),
				{ MEMBERSHIP_KV: kv, STRIPE_SECRET_KEY: "sk_test" },
			);
			assert.equal(res.status, 200, ps);
			assert.equal((await readJson(res)).stored, true, ps);
			assert.ok(kv.memory.size > 0, ps);
		}
	});
});

describe("membership webhook · Stripe failure text never echoed", () => {
	it("subscription checkout retrieve failure → 502 with fixed detail", async () => {
		stubStripe({ "/subscriptions/": { throws: STRIPE_LEAK } });
		const res = await sendWebhook(
			completed({ id: "cs_m", mode: "subscription", payment_status: "paid", metadata: { product: "membership" }, subscription: "sub_m", customer_email: "m@example.com" }),
			{ MEMBERSHIP_KV: memKv(), STRIPE_SECRET_KEY: "sk_test" },
		);
		assert.equal(res.status, 502);
		const text = await res.text();
		assert.match(text, /stripe_error/);
		assert.doesNotMatch(text, /sk_live|LEAK|Invalid API Key/);
	});

	it("invoice.paid retrieve failure → 502 with fixed detail", async () => {
		stubStripe({ "/subscriptions/": { throws: STRIPE_LEAK } });
		const res = await sendWebhook(
			JSON.stringify({ id: "evt_inv", type: "invoice.paid", data: { object: { id: "in_1", subscription: "sub_m", customer_email: "m@example.com" } } }),
			{ MEMBERSHIP_KV: memKv(), STRIPE_SECRET_KEY: "sk_test" },
		);
		assert.equal(res.status, 502);
		const text = await res.text();
		assert.doesNotMatch(text, /sk_live|LEAK|Invalid API Key/);
	});
});

describe("desktop checkout return · fixed target and escaping", () => {
	it("malicious query stays percent-encoded inside attribute and script contexts", async () => {
		const payloads = [
			'"><script>alert(1)</script>',
			"</script><script>alert(1)</script>",
			"' onmouseover='alert(1)",
			"\";alert(1)//",
		];
		for (const p of payloads) {
			const u = new URL("https://worker.test/checkout/desktop-return");
			u.searchParams.set("product", "1");
			u.searchParams.set("pro_session", p);
			const res = handleDesktopCheckoutReturn(new Request(u.toString()));
			assert.equal(res.status, 200);
			const html = await res.text();
			assert.doesNotMatch(html, /<script>alert/, p);
			assert.doesNotMatch(html, /onmouseover='/, p);
			const hrefs = [...html.matchAll(/(?:href|url=)[^"\s>]*"?/g)].map((m) => m[0]);
			for (const h of hrefs) assert.ok(!h.includes("<"), h);
			assert.match(html, /focus-tiger:\/\/app\/\?/);
		}
	});

	it("redirect-like params cannot change the deep-link origin (no open redirect)", async () => {
		for (const q of ["next=https://evil.example", "url=javascript:alert(1)", "redirect=//evil.example"]) {
			const res = handleDesktopCheckoutReturn(new Request("https://worker.test/checkout/desktop-return?" + q));
			const html = await res.text();
			const targets = [...html.matchAll(/(?:url=|href="|location\.replace\(")([^"&]*)/g)].map((m) => m[1]);
			assert.ok(targets.length >= 3, html);
			for (const t of targets) assert.ok(t.startsWith("focus-tiger://app/"), t);
		}
	});

	it("bridge copy uses Samatia only; no stale brand or price text", async () => {
		const res = handleDesktopCheckoutReturn(new Request("https://worker.test/checkout/desktop-return?product=1"));
		const html = await res.text();
		assert.doesNotMatch(html, /Focus Tiger|\$89\.99|\$29\.99/);
		assert.match(html, /Samatia/);
		const src = readFileSync(path.join(HERE, "desktopCheckoutReturn.ts"), "utf8");
		assert.doesNotMatch(src, /\$89\.99|\$29\.99/);
	});
});

describe("create-pro-checkout-session · Stripe failure", () => {
	const env = {
		STRIPE_SECRET_KEY: "sk_test",
		STRIPE_PRO_PRICE_ID: "price_pro",
		PRO_CHECKOUT_SUCCESS_URL: "https://app.test/?product=1&pro_session={CHECKOUT_SESSION_ID}",
		PRO_CHECKOUT_CANCEL_URL: "https://app.test/?product=1",
	};
	const post = (body: string) => new Request("https://cloud.test/api/create-pro-checkout-session", { method: "POST", body });

	it("Stripe throw / Stripe error response → 502 stripe_error with fixed detail", async () => {
		stubStripe({ "/checkout/sessions": { throws: STRIPE_LEAK } });
		let res = await handleCreateProCheckoutSession(post("{}"), env as never);
		assert.equal(res.status, 502);
		let text = await res.text();
		assert.match(text, /stripe_error/);
		assert.doesNotMatch(text, /sk_live|LEAK|Invalid API Key/);

		stubStripe({ "/checkout/sessions": { status: 401, body: { error: { message: STRIPE_LEAK } } } });
		res = await handleCreateProCheckoutSession(post("null"), env as never);
		assert.equal(res.status, 502);
		text = await res.text();
		assert.doesNotMatch(text, /sk_live|LEAK|Invalid API Key/);
	});

	it("happy path still returns url + sessionId and sends the configured Pro price", async () => {
		const seen: string[] = [];
		globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
			seen.push(String(init?.body ?? ""));
			return new Response(JSON.stringify({ id: "cs_new", url: "https://checkout.stripe.test/cs_new" }), { status: 200 });
		}) as typeof fetch;
		const res = await handleCreateProCheckoutSession(post(JSON.stringify({ email: "  Buyer@Example.COM " })), env as never);
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { url: "https://checkout.stripe.test/cs_new", sessionId: "cs_new" });
		assert.match(decodeURIComponent(seen[0]), /price_pro/);
	});
});

describe("confirm-pro-session · input, payment and failure gating", () => {
	const post = (body: unknown) =>
		new Request("https://cloud.test/api/confirm-pro-session", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });
	const envOf = (kv: MemKv) => ({ STRIPE_SECRET_KEY: "sk_test", MEMBERSHIP_KV: kv, OTP_KV: memKv() });
	const activeSub = { id: "sub_p", status: "active", current_period_end: 1_800_000_000, metadata: { product: "pro" } };
	const proSession = (over: Record<string, unknown> = {}) => ({
		id: "cs_p",
		metadata: { product: "pro" },
		mode: "subscription",
		subscription: "sub_p",
		customer_email: "p@example.com",
		...over,
	});

	it("malformed sessionId (path chars, spaces, too long, non-string) → 400 invalid_session, Stripe never called", async () => {
		const calls = stubStripe({});
		for (const id of ["cs_../x", "cs_a/b", "cs_a b", "cs_", "cs_" + "a".repeat(253), "pi_123", "cs_a?x=1"]) {
			const res = await handleConfirmProSession(post({ sessionId: id }), envOf(memKv()) as never);
			assert.equal(res.status, 400, id);
			assert.equal((await readJson(res)).error, "invalid_session", id);
		}
		const res = await handleConfirmProSession(post({ sessionId: 123 }), envOf(memKv()) as never);
		assert.equal(res.status, 400);
		assert.equal(calls.length, 0);
	});

	it("missing or unpaid payment_status never unlocks and writes nothing", async () => {
		for (const ps of [undefined, "unpaid"]) {
			const kv = memKv();
			const s = proSession(ps ? { payment_status: ps } : {});
			stubStripe({ "/checkout/sessions/cs_p": { body: s }, "/subscriptions/sub_p": { body: activeSub } });
			const res = await handleConfirmProSession(post({ sessionId: "cs_p" }), envOf(kv) as never);
			assert.equal(res.status, 200, String(ps));
			const body = await readJson(res);
			assert.equal(body.unlocked, false, String(ps));
			assert.equal(body.reason, "not_paid", String(ps));
			assert.equal(kv.memory.size, 0, String(ps));
		}
	});

	it("paid and no_payment_required unlock and persist membership; repeat confirm is idempotent", async () => {
		for (const ps of ["paid", "no_payment_required"]) {
			const kv = memKv();
			stubStripe({ "/checkout/sessions/cs_p": { body: proSession({ payment_status: ps }) }, "/subscriptions/sub_p": { body: activeSub } });
			const res = await handleConfirmProSession(post({ sessionId: "cs_p" }), envOf(kv) as never);
			assert.equal(res.status, 200, ps);
			const body = await readJson(res);
			assert.equal(body.unlocked, true, ps);
			assert.equal(body.email, "p@example.com", ps);
			const size = kv.memory.size;
			assert.ok(size > 0, ps);
			const again = await handleConfirmProSession(post({ sessionId: "cs_p" }), envOf(kv) as never);
			assert.equal((await readJson(again)).unlocked, true, ps);
			assert.equal(kv.memory.size, size, ps);
		}
	});

	it("Stripe failure → 502 stripe_error with fixed detail", async () => {
		stubStripe({ "/checkout/sessions/": { throws: STRIPE_LEAK } });
		let res = await handleConfirmProSession(post({ sessionId: "cs_p" }), envOf(memKv()) as never);
		assert.equal(res.status, 502);
		let text = await res.text();
		assert.match(text, /stripe_error/);
		assert.doesNotMatch(text, /sk_live|LEAK|Invalid API Key/);

		stubStripe({ "/checkout/sessions/cs_p": { body: proSession({ payment_status: "paid" }) }, "/subscriptions/": { throws: STRIPE_LEAK } });
		res = await handleConfirmProSession(post({ sessionId: "cs_p" }), envOf(memKv()) as never);
		assert.equal(res.status, 502);
		text = await res.text();
		assert.doesNotMatch(text, /sk_live|LEAK|Invalid API Key/);
	});

	it("KV failure → 503 storage_unavailable without internal text", async () => {
		stubStripe({ "/checkout/sessions/cs_p": { body: proSession({ payment_status: "paid" }) }, "/subscriptions/sub_p": { body: activeSub } });
		const res = await handleConfirmProSession(post({ sessionId: "cs_p" }), envOf(throwingKv()) as never);
		assert.equal(res.status, 503);
		const text = await res.text();
		assert.match(text, /storage_unavailable/);
		assert.doesNotMatch(text, /owner@example\.com|KV GET|membership:/);
	});

	it("null / array JSON body keeps controlled 400 invalid_session", async () => {
		for (const b of ["null", "[]"]) {
			const res = await handleConfirmProSession(post(b), envOf(memKv()) as never);
			assert.equal(res.status, 400, b);
		}
	});
});
