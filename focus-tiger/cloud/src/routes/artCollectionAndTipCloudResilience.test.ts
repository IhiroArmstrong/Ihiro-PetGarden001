/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Art Collection + Tip cloud route resilience guard (offline).
 *
 * Locks:
 * - Stripe failures on create-art-collection-checkout / confirm-art-collection / create-tip-checkout
 *   never echo upstream error text (fixed detail, 502 stripe_error).
 * - confirm: sessionId must be `cs_` + [A-Za-z0-9_] (≤ 255); only payment_status === "paid"
 *   unlocks (missing / unpaid / no_payment_required stay pending and write nothing);
 *   KV failure → 503 storage_unavailable.
 * - verify-art-collection: SANCTUARY_KV failure → 503 and a valid one-time code is NOT consumed.
 * - get-art-collection-hd: malformed / oversized / path-like tokens → 403 invalid_grant before KV;
 *   KV / R2 failure → 503 storage_unavailable.
 * - art-collection refund webhook: charge id charset guard; KV / Stripe lookup failure → 503
 *   storage_unavailable (Stripe retries) with no charge id or upstream text logged.
 * - create checkout edition counter KV failure / verify-tip KV failure → 503 storage_unavailable.
 *
 * KV / R2 are in-memory; Stripe is a stubbed global fetch. No network.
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

const { handleCreateArtCollectionCheckoutSession } = await import("./createArtCollectionCheckoutSession.ts");
const { handleConfirmArtCollectionSession } = await import("./confirmArtCollectionSession.ts");
const { handleVerifyArtCollection } = await import("./verifyArtCollection.ts");
const { handleGetArtCollectionHd } = await import("./getArtCollectionHd.ts");
const { handleArtCollectionChargeRefunded } = await import("./artCollectionStripeWebhook.ts");
const { handleCreateTipCheckoutSession } = await import("./createTipCheckoutSession.ts");
const { handleVerifyTip } = await import("./verifyTip.ts");
const { issueRestoreOtp, restoreOtpKey } = await import("../lib/restoreOtp.ts");
const { grantArtPiece, writeArtCollection, indexArtCollectionPurchase, parseArtCollectionRecord } =
	await import("../lib/artCollectionKv.ts");
const { issueArtHdGrant } = await import("../lib/artCollectionHdGrant.ts");
const { editionSoldKey } = await import("../lib/artEditionCatalog.ts");

const PEPPER = "art-tip-resilience-pepper";
const EMAIL = "buyer@example.com";
const ART = "celadon-taotie-gu";
const SET = "celadon-relief-five";
const SECRET_LEAK = "Invalid API Key provided: sk_live_****LEAK";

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
const realError = console.error;
afterEach(() => {
	globalThis.fetch = realFetch;
	console.error = realError;
});

function stubStripe(reply: { status?: number; body?: unknown } | "throw") {
	const calls: string[] = [];
	globalThis.fetch = (async (input: RequestInfo | URL) => {
		const url = String(input instanceof Request ? input.url : input);
		calls.push(url);
		if (reply === "throw") throw new TypeError("fetch failed: ETIMEDOUT api.stripe.com");
		return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200 });
	}) as typeof fetch;
	return calls;
}

function assertNoLeak(body: unknown, ...needles: string[]) {
	const text = JSON.stringify(body);
	for (const n of [SECRET_LEAK, "sk_live", "ETIMEDOUT", "internal key", "art-collection:", "restore-otp:", EMAIL, ...needles]) {
		assert.equal(text.includes(n), false, `response leaked "${n}": ${text}`);
	}
}

const artEnv = (extra: Record<string, unknown> = {}) =>
	({
		STRIPE_SECRET_KEY: "sk_art",
		ART_COLLECTION_CHECKOUT_SUCCESS_URL: "http://127.0.0.1:5173/?product=1&art_session={CHECKOUT_SESSION_ID}",
		ART_COLLECTION_CHECKOUT_CANCEL_URL: "http://127.0.0.1:5173/?product=1",
		...extra,
	}) as never;

const tipEnv = (extra: Record<string, unknown> = {}) =>
	({
		STRIPE_SECRET_KEY: "sk_tip",
		STRIPE_PRICE_ID: "price_tip",
		CHECKOUT_SUCCESS_URL: "http://127.0.0.1:5173/?product=1&tip_session={CHECKOUT_SESSION_ID}",
		CHECKOUT_CANCEL_URL: "http://127.0.0.1:5173/?product=1&tip_cancel=1",
		...extra,
	}) as never;

function artSession(payment_status: string | undefined, id = "cs_test_paid") {
	const body: Record<string, unknown> = {
		id,
		mode: "payment",
		customer_details: { email: EMAIL },
		metadata: { product: "art-collection", artId: ART },
	};
	if (payment_status !== undefined) body.payment_status = payment_status;
	return { status: 200, body };
}

describe("create-art-collection-checkout / create-tip-checkout · error convergence", () => {
	it("art checkout: Stripe error body is not echoed (502 stripe_error, fixed detail)", async () => {
		stubStripe({ status: 401, body: { error: { message: SECRET_LEAK } } });
		const res = await handleCreateArtCollectionCheckoutSession(post({ artId: SET, email: EMAIL }), artEnv());
		assert.equal(res.status, 502);
		const body = await readJson(res);
		assert.equal(body.error, "stripe_error");
		assertNoLeak(body);
	});

	it("art checkout: network failure is not echoed", async () => {
		stubStripe("throw");
		const res = await handleCreateArtCollectionCheckoutSession(post({ artId: SET, email: EMAIL }), artEnv());
		assert.equal(res.status, 502);
		assertNoLeak(await readJson(res));
	});

	it("art checkout: edition counter KV failure → 503 storage_unavailable, no Stripe call", async () => {
		const calls = stubStripe({ status: 200, body: { id: "cs_x", url: "https://checkout.stripe.com/x" } });
		const res = await handleCreateArtCollectionCheckoutSession(
			post({ artId: SET, email: EMAIL }),
			artEnv({ SANCTUARY_KV: mockKv({ failGet: true }) }),
		);
		assert.equal(res.status, 503);
		const body = await readJson(res);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body, editionSoldKey(SET));
		assert.equal(calls.length, 0);
	});

	it("tip checkout: Stripe error body / network failure are not echoed", async () => {
		stubStripe({ status: 401, body: { error: { message: SECRET_LEAK } } });
		let res = await handleCreateTipCheckoutSession(post({}), tipEnv());
		assert.equal(res.status, 502);
		let body = await readJson(res);
		assert.equal(body.error, "stripe_error");
		assertNoLeak(body);

		stubStripe("throw");
		res = await handleCreateTipCheckoutSession(post({ email: EMAIL }), tipEnv());
		assert.equal(res.status, 502);
		body = await readJson(res);
		assertNoLeak(body);
	});
});

describe("confirm-art-collection-session · session id, payment status, storage", () => {
	const env = (kv: MemKv) => ({ STRIPE_SECRET_KEY: "sk_art", SANCTUARY_KV: kv, RESTORE_OTP_PEPPER: PEPPER }) as never;

	it("rejects malformed / traversal / oversized sessionId with 400 before calling Stripe", async () => {
		const calls = stubStripe(artSession("paid"));
		for (const sessionId of [
			"cs_",
			"cs_../secret",
			"cs_a/b",
			"cs_a?b",
			"cs_a b",
			"cs_a%2e%2e",
			"cs_" + "a".repeat(253),
			"pi_123",
			"",
		]) {
			const res = await handleConfirmArtCollectionSession(post({ sessionId }), env(mockKv()));
			assert.equal(res.status, 400, JSON.stringify(sessionId));
			assert.equal((await readJson(res)).error, "invalid_session");
		}
		assert.equal(calls.length, 0);
	});

	it("malformed JSON → 400 invalid_json", async () => {
		stubStripe(artSession("paid"));
		const res = await handleConfirmArtCollectionSession(post(null, "{bad"), env(mockKv()));
		assert.equal(res.status, 400);
		assert.equal((await readJson(res)).error, "invalid_json");
	});

	it("Stripe retrieve failure → 502 stripe_error without upstream text", async () => {
		stubStripe({ status: 401, body: { error: { message: SECRET_LEAK } } });
		let res = await handleConfirmArtCollectionSession(post({ sessionId: "cs_test_paid" }), env(mockKv()));
		assert.equal(res.status, 502);
		let body = await readJson(res);
		assert.equal(body.error, "stripe_error");
		assertNoLeak(body);

		stubStripe("throw");
		res = await handleConfirmArtCollectionSession(post({ sessionId: "cs_test_paid" }), env(mockKv()));
		assert.equal(res.status, 502);
		assertNoLeak(await readJson(res));
	});

	it("missing / unpaid / no_payment_required payment_status never unlocks and writes nothing", async () => {
		for (const status of [undefined, "unpaid", "no_payment_required"]) {
			stubStripe(artSession(status));
			const kv = mockKv();
			const res = await handleConfirmArtCollectionSession(post({ sessionId: "cs_test_paid" }), env(kv));
			assert.equal(res.status, 200, String(status));
			const body = await readJson(res);
			assert.equal(body.owned, false, String(status));
			assert.equal(body.pending, true, String(status));
			assert.equal(kv.memory.size, 0, String(status));
		}
	});

	it("paid session unlocks and stores ownership", async () => {
		stubStripe(artSession("paid"));
		const kv = mockKv();
		const res = await handleConfirmArtCollectionSession(post({ sessionId: "cs_test_paid" }), env(kv));
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.owned, true);
		assert.equal(body.email, EMAIL);
		const saved = parseArtCollectionRecord(kv.memory.get("art-collection:" + EMAIL) ?? null);
		assert.ok(saved.items[ART]);
	});

	it("KV read / write failure → 503 storage_unavailable without leaking keys or email", async () => {
		stubStripe(artSession("paid"));
		let res = await handleConfirmArtCollectionSession(post({ sessionId: "cs_test_paid" }), env(mockKv({ failGet: true })));
		assert.equal(res.status, 503);
		let body = await readJson(res);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body);

		stubStripe(artSession("paid"));
		res = await handleConfirmArtCollectionSession(post({ sessionId: "cs_test_paid" }), env(mockKv({ failPut: true })));
		assert.equal(res.status, 503);
		body = await readJson(res);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body);
	});
});

describe("verify-art-collection · OTP is not burned by a storage outage", () => {
	async function setup(kvOpts: { failGet?: boolean } = {}) {
		const otpKv = mockKv();
		const sanctuaryKv = mockKv();
		await writeArtCollection(
			sanctuaryKv,
			EMAIL,
			grantArtPiece({ items: {} }, ART, "2026-10-03T00:00:00.000Z", "cs_test_paid"),
		);
		const issued = await issueRestoreOtp({ kv: otpKv, pepper: PEPPER, purpose: "art-collection", email: EMAIL });
		assert.ok(issued.ok);
		const code = issued.ok ? issued.code : "";
		const failing = mockKv({ failGet: true });
		for (const [k, v] of sanctuaryKv.memory) failing.memory.set(k, v);
		const env = {
			SANCTUARY_KV: kvOpts.failGet ? failing : sanctuaryKv,
			OTP_KV: otpKv,
			RESTORE_OTP_PEPPER: PEPPER,
		} as never;
		return { otpKv, sanctuaryKv, code, env };
	}

	it("SANCTUARY_KV failure → 503 storage_unavailable and the valid code still works afterwards", async () => {
		const { otpKv, code, env, sanctuaryKv } = await setup({ failGet: true });
		const key = restoreOtpKey("art-collection", EMAIL);
		assert.ok(otpKv.memory.has(key));
		const res = await handleVerifyArtCollection(post({ email: EMAIL, code }), env);
		assert.equal(res.status, 503);
		const body = await readJson(res);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body);
		assert.ok(otpKv.memory.has(key), "OTP must not be consumed when the ownership read fails");

		const ok = await handleVerifyArtCollection(post({ email: EMAIL, code }), {
			SANCTUARY_KV: sanctuaryKv,
			OTP_KV: otpKv,
			RESTORE_OTP_PEPPER: PEPPER,
		} as never);
		assert.equal(ok.status, 200);
		const okBody = await readJson(ok);
		assert.equal(okBody.signedIn, true);
		assert.ok(okBody.items[ART]);
	});

	it("OTP_KV failure → 503 storage_unavailable without leaking keys", async () => {
		const { sanctuaryKv, code } = await setup();
		const res = await handleVerifyArtCollection(post({ email: EMAIL, code }), {
			SANCTUARY_KV: sanctuaryKv,
			OTP_KV: mockKv({ failGet: true }),
			RESTORE_OTP_PEPPER: PEPPER,
		} as never);
		assert.equal(res.status, 503);
		assertNoLeak(await readJson(res));
	});
});

describe("get-art-collection-hd · token guard and storage failures", () => {
	async function granted() {
		const kv = mockKv();
		await writeArtCollection(kv, EMAIL, grantArtPiece({ items: {} }, ART, "2026-10-08T00:00:00.000Z", "cs_test_paid"));
		const grant = await issueArtHdGrant({ kv, pepper: PEPPER, email: EMAIL, artId: ART, receiptId: "cs_test_paid" });
		assert.ok(grant);
		return { kv, url: grant!.url };
	}
	const bucket = (fail = false) =>
		({
			get: async () => {
				if (fail) throw new Error("R2 GET failed: internal key private/art-hd/hd-sp-01.png");
				return null;
			},
		}) as unknown as R2Bucket;

	it("malformed / oversized / path-like tokens → 403 invalid_grant without reading KV", async () => {
		let reads = 0;
		const kv = {
			get: async () => {
				reads++;
				return null;
			},
			put: async () => {},
			delete: async () => {},
		} as unknown as KVNamespace;
		for (const t of ["../../etc/passwd", "..%2f..%2f", "a".repeat(44), "short", "abc/def", "x".repeat(5000), "abc%00def"]) {
			const res = await handleGetArtCollectionHd(
				new Request("https://cloud.test/api/art-collection-hd?t=" + encodeURIComponent(t)),
				{ SANCTUARY_KV: kv, RESTORE_OTP_PEPPER: PEPPER, ART_COLLECTION_HD: bucket() } as never,
			);
			assert.equal(res.status, 403, t);
			assert.equal((await readJson(res)).error, "invalid_grant", t);
		}
		assert.equal(reads, 0);
	});

	it("issued token has the expected 43-char base64url shape and reaches the shelf lookup", async () => {
		const { url } = await granted();
		const t = new URL("https://cloud.test" + url).searchParams.get("t") || "";
		assert.match(t, /^[A-Za-z0-9_-]{43}$/);
	});

	it("blank pepper still answers 503 misconfigured for a malformed token", async () => {
		const res = await handleGetArtCollectionHd(
			new Request("https://cloud.test/api/art-collection-hd?t=../x"),
			{ SANCTUARY_KV: mockKv(), RESTORE_OTP_PEPPER: "", ART_COLLECTION_HD: bucket() } as never,
		);
		assert.equal(res.status, 503);
		assert.equal((await readJson(res)).error, "misconfigured");
	});

	it("KV failure → 503 storage_unavailable", async () => {
		const res = await handleGetArtCollectionHd(
			new Request("https://cloud.test/api/art-collection-hd?t=" + "A".repeat(43)),
			{ SANCTUARY_KV: mockKv({ failGet: true }), RESTORE_OTP_PEPPER: PEPPER, ART_COLLECTION_HD: bucket() } as never,
		);
		assert.equal(res.status, 503);
		const body = await readJson(res);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body);
	});

	it("R2 failure → 503 storage_unavailable and the grant is not consumed", async () => {
		const { kv, url } = await granted();
		const before = kv.memory.size;
		const res = await handleGetArtCollectionHd(new Request("https://cloud.test" + url), {
			SANCTUARY_KV: kv,
			RESTORE_OTP_PEPPER: PEPPER,
			ART_COLLECTION_HD: bucket(true),
		} as never);
		assert.equal(res.status, 503);
		const body = await readJson(res);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body, "private/art-hd");
		assert.equal(kv.memory.size, before);
	});
});

describe("art-collection refund webhook · charge id guard and retryable failures", () => {
	it("charge ids with illegal characters are ignored without touching KV", async () => {
		let reads = 0;
		const kv = { get: async () => { reads++; return null; } } as unknown as KVNamespace;
		for (const id of ["ch_../x", "ch_a/b", "ch_", "ch_" + "a".repeat(253), "pi_123"]) {
			const res = await handleArtCollectionChargeRefunded({ SANCTUARY_KV: kv } as never, { id } as never);
			assert.equal(res.status, 200, id);
			assert.equal((await readJson(res)).reason, "no_charge", id);
		}
		assert.equal(reads, 0);
	});

	it("KV failure on the charge index → 503 storage_unavailable (Stripe retries)", async () => {
		const res = await handleArtCollectionChargeRefunded(
			{ SANCTUARY_KV: mockKv({ failGet: true }) } as never,
			{ id: "ch_test_a", metadata: { product: "art-collection", artId: ART } } as never,
		);
		assert.equal(res.status, 503);
		const body = await readJson(res);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body, "ch_test_a");
	});

	it("Stripe lookup failure → 503, and neither charge id nor upstream text is logged", async () => {
		stubStripe({ status: 401, body: { error: { message: SECRET_LEAK } } });
		const logged: string[] = [];
		console.error = (...args: unknown[]) => {
			logged.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" "));
		};
		const res = await handleArtCollectionChargeRefunded(
			{ SANCTUARY_KV: mockKv(), STRIPE_SECRET_KEY: "sk_art" } as never,
			{ id: "ch_test_b", payment_intent: "pi_test_b", metadata: { product: "art-collection", artId: ART } } as never,
		);
		assert.equal(res.status, 503);
		assertNoLeak(await readJson(res), "ch_test_b");
		const all = logged.join("\n");
		assert.equal(all.includes(SECRET_LEAK), false);
		assert.equal(all.includes("ch_test_b"), false);
	});

	it("charge index hit still revokes (idempotent on replay)", async () => {
		const kv = mockKv();
		await writeArtCollection(kv, EMAIL, grantArtPiece({ items: {} }, ART, "2026-10-03T00:00:00.000Z", "cs_test_a"));
		await indexArtCollectionPurchase(kv, { email: EMAIL, artId: ART, receiptId: "cs_test_a", chargeId: "ch_test_a" });
		const first = await handleArtCollectionChargeRefunded({ SANCTUARY_KV: kv } as never, { id: "ch_test_a" } as never);
		assert.equal((await readJson(first)).stored, true);
		const replay = await handleArtCollectionChargeRefunded({ SANCTUARY_KV: kv } as never, { id: "ch_test_a" } as never);
		assert.equal(replay.status, 200);
		assert.equal((await readJson(replay)).ignored, true);
		const saved = parseArtCollectionRecord(kv.memory.get("art-collection:" + EMAIL) ?? null);
		assert.ok(saved.items[ART]?.revokedAt);
	});
});

describe("verify-tip · storage failure", () => {
	it("TIP_KV failure → 503 storage_unavailable without leaking keys or email", async () => {
		const res = await handleVerifyTip(post({ email: EMAIL }), { TIP_KV: mockKv({ failGet: true }) } as never);
		assert.equal(res.status, 503);
		const body = await readJson(res);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body, "tip:");
	});

	it("unknown email still answers tipped false", async () => {
		const res = await handleVerifyTip(post({ email: EMAIL }), { TIP_KV: mockKv() } as never);
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { tipped: false });
	});
});
