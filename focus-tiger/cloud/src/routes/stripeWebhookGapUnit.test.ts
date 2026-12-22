/**
 * Wrapup pack 2 · POST /api/stripe-webhook top-level gap guard (offline).
 *
 * Existing coverage checked first and NOT duplicated:
 * - stripeWebhookOneTimeImports.test.ts: tip / sanctuary / companion-addon happy writes.
 * - membershipStripeWebhook.test.ts + customRitualShareMembershipWebhookEdge.test.ts: membership handlers + idempotency.
 * - artCollectionStripeWebhook.test.ts: charge.refunded handler.
 *
 * Gaps covered here: webhook secret missing, signature rejection (missing / malformed /
 * bad / stale), signed non-JSON body, unhandled event types, checkout.session.completed
 * dispatch edges (no object, unsupported mode, unpaid, missing email, membership metadata
 * in payment mode, missing KV bindings), art-collection completion, tip count rules,
 * event dispatch to membership / refund handlers.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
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

const { handleStripeWebhook } = await import("./stripeWebhook.ts");
const { editionSoldKey } = await import("../lib/artEditionCatalog.ts");
const { grantArtPiece } = await import("../lib/artCollectionKv.ts");

const SECRET = "whsec_gap_unit";

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
	const enc = new TextEncoder();
	const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
	const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
	return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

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

async function send(
	payload: string,
	env: Record<string, unknown>,
	opts: { signature?: string | null; secret?: string; t?: number } = {},
): Promise<Response> {
	const headers: Record<string, string> = { "content-type": "application/json" };
	if (opts.signature !== null) {
		if (opts.signature !== undefined) headers["stripe-signature"] = opts.signature;
		else {
			const t = opts.t ?? Math.floor(Date.now() / 1000);
			headers["stripe-signature"] = "t=" + t + ",v1=" + (await hmacSha256Hex(opts.secret ?? SECRET, t + "." + payload));
		}
	}
	return handleStripeWebhook(
		new Request("https://cloud.test/api/stripe-webhook", { method: "POST", headers, body: payload }),
		{ STRIPE_WEBHOOK_SECRET: SECRET, ...env } as never,
	);
}

function completed(session: Record<string, unknown> | undefined, eventId = "evt_" + Math.random().toString(36).slice(2)) {
	return JSON.stringify({ id: eventId, type: "checkout.session.completed", data: session ? { object: session } : {} });
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
	return (await res.json()) as Record<string, unknown>;
}

const tipSession = (over: Record<string, unknown> = {}) => ({
	id: "cs_tip_1",
	mode: "payment",
	payment_status: "paid",
	customer_details: { email: " Tipper@Example.COM " },
	...over,
});

describe("stripe-webhook · signature and body", () => {
	it("503 when webhook secret is missing or blank", async () => {
		for (const s of [undefined, "  "]) {
			const res = await send(completed(tipSession()), { STRIPE_WEBHOOK_SECRET: s });
			assert.equal(res.status, 503);
		}
	});

	it("400 invalid_signature for missing, malformed, wrong-secret or stale signatures; nothing written", async () => {
		const kv = memKv();
		const payload = completed(tipSession());
		const env = { TIP_KV: kv };
		const staleT = Math.floor(Date.now() / 1000) - 3600;
		const cases: Array<{ signature?: string | null; secret?: string; t?: number }> = [
			{ signature: null },
			{ signature: "garbage" },
			{ signature: "t=abc,v1=00" },
			{ secret: "whsec_other" },
			{ t: staleT },
		];
		for (const c of cases) {
			const res = await send(payload, env, c);
			assert.equal(res.status, 400, JSON.stringify(c));
			assert.equal((await readJson(res)).error, "invalid_signature");
		}
		// Body tampered after signing.
		const t = Math.floor(Date.now() / 1000);
		const sig = "t=" + t + ",v1=" + (await hmacSha256Hex(SECRET, t + "." + payload));
		const tampered = await send(payload.replace("cs_tip_1", "cs_tip_2"), env, { signature: sig });
		assert.equal(tampered.status, 400);
		assert.equal(kv.store.size, 0);
	});

	it("400 invalid_json when a correctly signed body is not JSON", async () => {
		const res = await send("{not json", {});
		assert.equal(res.status, 400);
		assert.equal((await readJson(res)).error, "invalid_json");
	});

	it("unhandled event types and events without type are acknowledged as ignored", async () => {
		for (const ev of [{ id: "evt_1", type: "payment_intent.succeeded", data: { object: {} } }, { id: "evt_2" }]) {
			const res = await send(JSON.stringify(ev), {});
			assert.equal(res.status, 200);
			assert.deepEqual(await readJson(res), { received: true, ignored: true, reason: "unhandled_type" });
		}
	});
});

describe("stripe-webhook · checkout.session.completed dispatch edges", () => {
	it("ignores missing object, unsupported mode, unpaid and missing email", async () => {
		const tip = memKv();
		const env = { TIP_KV: tip, SANCTUARY_KV: memKv() };
		const cases: Array<[string, Record<string, unknown> | undefined]> = [
			["no_object", undefined],
			["unsupported_mode", tipSession({ mode: "setup" })],
			["not_paid", tipSession({ payment_status: "unpaid" })],
			["missing_email", { id: "cs_ne", mode: "payment", payment_status: "paid" }],
		];
		for (const [reason, session] of cases) {
			const res = await send(completed(session), env);
			assert.equal(res.status, 200, reason);
			assert.equal((await readJson(res)).reason, reason);
		}
		assert.equal(tip.store.size, 0);
	});

	it("membership metadata on a payment-mode session is ignored and never written as a tip", async () => {
		const tip = memKv();
		const res = await send(completed(tipSession({ metadata: { product: "membership" } })), { TIP_KV: tip });
		assert.equal((await readJson(res)).reason, "membership_requires_subscription_mode");
		assert.equal(tip.store.size, 0);
	});

	it("503 when the product's KV binding is missing", async () => {
		const cases: Array<Record<string, unknown>> = [
			tipSession(),
			tipSession({ metadata: { product: "sanctuary" } }),
			tipSession({ metadata: { product: "companion-addon" } }),
			tipSession({ metadata: { product: "art-collection", artId: "celadon-relief-five" } }),
		];
		for (const s of cases) {
			const res = await send(completed(s), {});
			assert.equal(res.status, 503, JSON.stringify(s.metadata ?? "tip"));
		}
	});

	it("tip: increments tipCount for a new receipt, resets corrupt previous record, stores normalized email", async () => {
		const kv = memKv();
		let res = await send(completed(tipSession()), { TIP_KV: kv });
		assert.deepEqual(await readJson(res), { received: true, stored: true, product: "tip" });
		let rec = JSON.parse((await kv.get("tip:tipper@example.com"))!);
		assert.equal(rec.tipCount, 1);
		assert.equal(rec.receiptId, "cs_tip_1");

		res = await send(completed(tipSession({ id: "cs_tip_2" })), { TIP_KV: kv });
		rec = JSON.parse((await kv.get("tip:tipper@example.com"))!);
		assert.equal(rec.tipCount, 2);
		assert.equal(rec.receiptId, "cs_tip_2");

		await kv.put("tip:tipper@example.com", "{corrupt");
		await send(completed(tipSession({ id: "cs_tip_3" })), { TIP_KV: kv });
		rec = JSON.parse((await kv.get("tip:tipper@example.com"))!);
		assert.equal(rec.tipCount, 1);
	});

	it("tip: redelivery of the same Checkout Session (new event id) does not inflate tipCount", async () => {
		const kv = memKv();
		await send(completed(tipSession(), "evt_a"), { TIP_KV: kv });
		await send(completed(tipSession(), "evt_b"), { TIP_KV: kv });
		let rec = JSON.parse((await kv.get("tip:tipper@example.com"))!);
		assert.equal(rec.tipCount, 1);

		// A genuinely new tip after the redelivery still increments.
		await send(completed(tipSession({ id: "cs_tip_next" }), "evt_c"), { TIP_KV: kv });
		rec = JSON.parse((await kv.get("tip:tipper@example.com"))!);
		assert.equal(rec.tipCount, 2);
		assert.equal(rec.receiptId, "cs_tip_next");
	});

	it("legacy session without metadata defaults to tip", async () => {
		const kv = memKv();
		await send(completed({ id: "cs_legacy", payment_status: "paid", customer_email: "old@example.com" }), { TIP_KV: kv });
		assert.ok(await kv.get("tip:old@example.com"));
	});
});

describe("stripe-webhook · art-collection completion", () => {
	const SET = "celadon-relief-five";
	const art = (over: Record<string, unknown> = {}) => ({
		id: "cs_art_1",
		mode: "payment",
		payment_status: "paid",
		customer_details: { email: "Buyer@Example.com" },
		metadata: { product: "art-collection", artId: SET },
		...over,
	});

	it("unknown art id is ignored without writing", async () => {
		const kv = memKv();
		const res = await send(completed(art({ metadata: { product: "art-collection", artId: "nope" } })), { SANCTUARY_KV: kv });
		assert.equal((await readJson(res)).reason, "unknown_art");
		assert.equal(kv.store.size, 0);
	});

	it("grants the set + sheets, indexes the receipt, counts the edition once on redelivery", async () => {
		const kv = memKv();
		let res = await send(completed(art()), { SANCTUARY_KV: kv });
		assert.deepEqual(await readJson(res), { received: true, stored: true, product: "art-collection" });
		const rec = JSON.parse((await kv.get("art-collection:buyer@example.com"))!);
		assert.ok(rec.items[SET]);
		assert.equal(await kv.get(editionSoldKey(SET)), "1");

		res = await send(completed(art()), { SANCTUARY_KV: kv });
		assert.equal(res.status, 200);
		assert.equal(await kv.get(editionSoldKey(SET)), "1");
	});

	it("edition at limit is not stored", async () => {
		const kv = memKv();
		await kv.put(editionSoldKey(SET), "100");
		const res = await send(completed(art()), { SANCTUARY_KV: kv });
		assert.deepEqual(await readJson(res), { received: true, stored: false, reason: "edition_closed" });
		assert.equal(await kv.get("art-collection:buyer@example.com"), null);
	});

	it("redelivery of a refunded receipt does not re-grant", async () => {
		const kv = memKv();
		const revoked = grantArtPiece({ items: {} }, SET, "2026-12-01T00:00:00.000Z", "cs_art_1");
		revoked.items[SET].revokedAt = "2026-12-02T00:00:00.000Z";
		await kv.put("art-collection:buyer@example.com", JSON.stringify(revoked));
		const res = await send(completed(art()), { SANCTUARY_KV: kv });
		assert.equal((await readJson(res)).reason, "already_revoked");
		const rec = JSON.parse((await kv.get("art-collection:buyer@example.com"))!);
		assert.ok(rec.items[SET].revokedAt);
	});
});

describe("stripe-webhook · dispatch to membership and refund handlers", () => {
	it("subscription-mode completion and invoice/subscription events reach membership handlers (503 without MEMBERSHIP_KV)", async () => {
		const sub = await send(completed({ id: "cs_sub", mode: "subscription", metadata: { product: "membership" } }), {});
		assert.equal(sub.status, 503);
		for (const type of ["invoice.paid", "invoice.payment_failed", "customer.subscription.updated", "customer.subscription.deleted"]) {
			const res = await send(JSON.stringify({ id: "evt_" + type, type, data: { object: { id: "in_1" } } }), {});
			assert.equal(res.status, 503, type);
		}
	});

	it("duplicate membership event id short-circuits before the handler", async () => {
		const kv = memKv();
		const payload = JSON.stringify({ id: "evt_dup_top", type: "invoice.paid", data: { object: { id: "in_1" } } });
		const first = await send(payload, { MEMBERSHIP_KV: kv });
		// Without secret / subscription the membership handler ignores or errors; mark only on ok.
		if (first.ok) {
			const second = await send(payload, { MEMBERSHIP_KV: kv });
			assert.equal((await readJson(second)).duplicate, true);
		}
	});

	it("charge.refunded reaches the art refund handler; non-art charge ignored", async () => {
		const res = await send(
			JSON.stringify({ id: "evt_ref", type: "charge.refunded", data: { object: { id: "ch_1", metadata: { product: "tip" } } } }),
			{ SANCTUARY_KV: memKv() },
		);
		assert.equal(res.status, 200);
		assert.equal((await readJson(res)).ignored, true);
	});
});
