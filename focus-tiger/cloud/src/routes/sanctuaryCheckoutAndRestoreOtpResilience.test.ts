/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Sanctuary Lifetime checkout / confirm / verify / restore-OTP resilience guard (offline).
 *
 * Locks:
 * - Stripe failures on create / confirm never echo upstream error text (fixed detail, 502 stripe_error).
 * - confirm: sessionId must be `cs_` + [A-Za-z0-9_] (≤ 255); missing payment_status never unlocks;
 *   KV read/write failure → controlled 503 storage_unavailable.
 * - verify: KV failure → 503 storage_unavailable and a valid one-time code is NOT consumed;
 *   leading-zero OTP (#2576) still accepted as string and as JSON number.
 * - restore request-otp: KV failure → 503 storage_unavailable; Resend failure log carries purpose only;
 *   entitled vs non-entitled still answer the same { ok: true }.
 * - Malformed / non-object JSON bodies keep their existing controlled 400 codes.
 *
 * KV is an in-memory Map; Stripe / Resend are stubbed global fetch. No network.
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

const { handleCreateSanctuaryCheckoutSession } = await import("./createSanctuaryCheckoutSession.ts");
const { handleConfirmSanctuarySession } = await import("./confirmSanctuarySession.ts");
const { handleVerifySanctuary } = await import("./verifySanctuary.ts");
const { handleRequestRestoreOtp } = await import("./requestRestoreOtp.ts");
const { issueRestoreOtp, restoreOtpKey } = await import("../lib/restoreOtp.ts");
const { readFileSync } = await import("node:fs");

const PEPPER = "resilience-pepper";
const EMAIL = "owner@example.com";
const SECRET_LEAK = "Invalid API Key provided: sk_live_****LEAK";

type MemKv = KVNamespace & { memory: Map<string, string> };
function mockKv(opts: { failGet?: boolean; failPut?: boolean } = {}): MemKv {
	const memory = new Map<string, string>();
	return {
		memory,
		put: async (k: string, v: string) => {
			if (opts.failPut) throw new Error("KV PUT failed: internal key " + k);
			memory.set(k, v);
		},
		get: async (k: string) => {
			if (opts.failGet) throw new Error("KV GET failed: internal key " + k);
			return memory.get(k) ?? null;
		},
		delete: async (k: string) => {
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

function stubStripe(reply: { status?: number; body?: unknown; raw?: string } | "throw") {
	const calls: string[] = [];
	globalThis.fetch = (async (input: RequestInfo | URL) => {
		calls.push(String(input instanceof Request ? input.url : input));
		if (reply === "throw") throw new TypeError("fetch failed: ETIMEDOUT api.stripe.com");
		if (reply.raw !== undefined) return new Response(reply.raw, { status: reply.status ?? 200 });
		return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200 });
	}) as typeof fetch;
	return calls;
}

function mockCtx() {
	const pending: Promise<unknown>[] = [];
	const ctx = {
		waitUntil: (p: Promise<unknown>) => {
			pending.push(p);
		},
		passThroughOnException: () => {},
	} as unknown as ExecutionContext;
	return { ctx, drain: () => Promise.all(pending) };
}

const createEnv = {
	STRIPE_SECRET_KEY: "sk_test_sanct",
	STRIPE_SANCTUARY_PRICE_ID: "price_sanct",
	SANCTUARY_CHECKOUT_SUCCESS_URL: "http://127.0.0.1:5173/?product=1&sanctuary_session={CHECKOUT_SESSION_ID}",
	SANCTUARY_CHECKOUT_CANCEL_URL: "http://127.0.0.1:5173/?product=1",
} as never;

function assertNoLeak(body: Record<string, any>, ...needles: string[]) {
	const text = JSON.stringify(body);
	for (const n of [SECRET_LEAK, "sk_live", "ETIMEDOUT", "internal key", "sanctuary:", "restore-otp:", ...needles]) {
		assert.equal(text.includes(n), false, `response leaked "${n}": ${text}`);
	}
}

describe("create-sanctuary-checkout-session resilience", () => {
	it("Stripe non-2xx / network failure: 502 stripe_error with fixed detail, no upstream text", async () => {
		for (const reply of [
			{ status: 401, body: { error: { message: SECRET_LEAK } } },
			{ status: 500, body: { error: { message: "No such price: price_sanct" } } },
			"throw" as const,
		]) {
			stubStripe(reply);
			const res = await handleCreateSanctuaryCheckoutSession(post({}), createEnv);
			assert.equal(res.status, 502);
			const body = await readJson(res);
			assert.equal(body.error, "stripe_error");
			assert.equal(body.detail, "Checkout is temporarily unavailable");
			assertNoLeak(body, "price_sanct");
		}
	});

	it("non-object JSON bodies still create a session without customer_email (unchanged contract)", async () => {
		for (const raw of ["null", "[]", "\"x\"", "42", "{bad", ""]) {
			const calls = stubStripe({ body: { id: "cs_ok", url: "https://checkout.stripe.com/c/pay/cs_ok" } });
			const res = await handleCreateSanctuaryCheckoutSession(post(null, raw), createEnv);
			assert.equal(res.status, 200, raw);
			assert.equal(calls.length, 1);
		}
	});

	it("oversized email is rejected with 400 invalid_email before calling Stripe", async () => {
		const calls = stubStripe({ body: { id: "cs_ok", url: "https://x" } });
		const res = await handleCreateSanctuaryCheckoutSession(post({ email: "a".repeat(300) + "@example.com" }), createEnv);
		assert.equal(res.status, 400);
		assert.equal((await readJson(res)).error, "invalid_email");
		assert.equal(calls.length, 0);
	});
});

describe("confirm-sanctuary-session resilience", () => {
	const paid = (extra: Record<string, unknown> = {}) => ({
		body: {
			id: "cs_paid",
			metadata: { product: "sanctuary", itemId: "yin-sanctuary-lifetime" },
			mode: "payment",
			payment_status: "paid",
			customer_details: { email: " Seeker@Example.COM " },
			...extra,
		},
	});

	it("malformed sessionId (slash, dot, space, unicode, overlong) → 400 invalid_session, no Stripe call", async () => {
		const kv = mockKv();
		const calls = stubStripe(paid());
		for (const id of ["cs_../x", "cs_a/b", "cs_a.b", "cs_a b", "cs_a%2F", "cs_é", "cs_", "cs_" + "a".repeat(300)]) {
			const res = await handleConfirmSanctuarySession(post({ sessionId: id }), { STRIPE_SECRET_KEY: "sk", SANCTUARY_KV: kv } as never);
			assert.equal(res.status, 400, id);
			assert.equal((await readJson(res)).error, "invalid_session", id);
		}
		assert.equal(calls.length, 0);
	});

	it("Stripe error / network failure: 502 stripe_error with fixed detail", async () => {
		const kv = mockKv();
		for (const reply of [{ status: 404, body: { error: { message: SECRET_LEAK } } }, "throw" as const]) {
			stubStripe(reply);
			const res = await handleConfirmSanctuarySession(post({ sessionId: "cs_paid" }), { STRIPE_SECRET_KEY: "sk", SANCTUARY_KV: kv } as never);
			assert.equal(res.status, 502);
			const body = await readJson(res);
			assert.equal(body.error, "stripe_error");
			assert.equal(body.detail, "Could not confirm the purchase right now");
			assertNoLeak(body);
		}
		assert.equal(kv.memory.size, 0);
	});

	it("missing payment_status does not unlock and writes nothing", async () => {
		const kv = mockKv();
		stubStripe(paid({ payment_status: undefined }));
		const res = await handleConfirmSanctuarySession(post({ sessionId: "cs_paid" }), { STRIPE_SECRET_KEY: "sk", SANCTUARY_KV: kv } as never);
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { unlocked: false, reason: "not_paid" });
		assert.equal(kv.memory.size, 0);
	});

	it("KV write / read failure → 503 storage_unavailable without internal key; retry succeeds", async () => {
		for (const opts of [{ failPut: true }, { failGet: true }]) {
			const kv = mockKv(opts);
			stubStripe(paid());
			const res = await handleConfirmSanctuarySession(post({ sessionId: "cs_paid" }), { STRIPE_SECRET_KEY: "sk", SANCTUARY_KV: kv } as never);
			assert.equal(res.status, 503);
			const body = await readJson(res);
			assert.equal(body.error, "storage_unavailable");
			assertNoLeak(body, "seeker@example.com");
		}
		const ok = mockKv();
		stubStripe(paid());
		const res = await handleConfirmSanctuarySession(post({ sessionId: "cs_paid" }), { STRIPE_SECRET_KEY: "sk", SANCTUARY_KV: ok } as never);
		assert.deepEqual(await readJson(res), { unlocked: true, sessionId: "cs_paid", itemId: "yin-sanctuary-lifetime" });
		assert.ok(ok.memory.has("sanctuary:seeker@example.com"));
	});
});

describe("verify-sanctuary resilience", () => {
	const sanctuaryRec = () => JSON.stringify({ unlocked: true, unlockedAt: "2026-01-01T00:00:00Z", receiptId: "cs_s1" });
	const envOf = (otpKv: MemKv, sanctuaryKv: MemKv) =>
		({ OTP_KV: otpKv, SANCTUARY_KV: sanctuaryKv, RESTORE_OTP_PEPPER: PEPPER }) as never;

	it("SANCTUARY_KV outage → 503 storage_unavailable and the valid code is not consumed", async () => {
		const otpKv = mockKv();
		const issued = await issueRestoreOtp({ kv: otpKv, pepper: PEPPER, purpose: "sanctuary", email: EMAIL });
		assert.ok(issued.ok);
		const code = (issued as { code: string }).code;
		const down = await handleVerifySanctuary(post({ email: EMAIL, code }), envOf(otpKv, mockKv({ failGet: true })));
		assert.equal(down.status, 503);
		const body = await readJson(down);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body, code, EMAIL);
		assert.ok(otpKv.memory.has(restoreOtpKey("sanctuary", EMAIL)), "code must survive the outage");

		const ok = mockKv();
		ok.memory.set("sanctuary:" + EMAIL, sanctuaryRec());
		const res = await handleVerifySanctuary(post({ email: EMAIL, code }), envOf(otpKv, ok));
		assert.equal(res.status, 200);
		assert.equal((await readJson(res)).unlocked, true);
	});

	it("OTP_KV outage → 503 storage_unavailable", async () => {
		const sanctuaryKv = mockKv();
		sanctuaryKv.memory.set("sanctuary:" + EMAIL, sanctuaryRec());
		const res = await handleVerifySanctuary(post({ email: EMAIL, code: "123456" }), envOf(mockKv({ failGet: true }), sanctuaryKv));
		assert.equal(res.status, 503);
		assert.equal((await readJson(res)).error, "storage_unavailable");
	});

	it("leading-zero code (#2576) still accepted as string and as JSON number", async () => {
		for (const asNumber of [false, true]) {
			const otpKv = mockKv();
			const sanctuaryKv = mockKv();
			sanctuaryKv.memory.set("sanctuary:" + EMAIL, sanctuaryRec());
			const { hashRestoreOtpCode } = await import("../lib/restoreOtp.ts");
			const codeHash = await hashRestoreOtpCode({ pepper: PEPPER, purpose: "sanctuary", email: EMAIL, code: "012345" });
			const now = Math.floor(Date.now() / 1000);
			otpKv.memory.set(
				restoreOtpKey("sanctuary", EMAIL),
				JSON.stringify({ codeHash, expiresAt: now + 600, attempts: 0, purpose: "sanctuary", createdAt: now, sentAt: [now] }),
			);
			const res = await handleVerifySanctuary(
				post({ email: " OWNER@Example.com ", code: asNumber ? 12345 : "012345" }),
				envOf(otpKv, sanctuaryKv),
			);
			assert.equal(res.status, 200, String(asNumber));
			assert.equal((await readJson(res)).unlocked, true);
		}
	});

	it("non-object JSON bodies keep controlled 400 codes", async () => {
		const env = envOf(mockKv(), mockKv());
		assert.equal((await readJson(await handleVerifySanctuary(post(null, "{"), env))).error, "invalid_json");
		for (const raw of ["null", "[]", "\"x\"", "7"]) {
			const res = await handleVerifySanctuary(post(null, raw), env);
			assert.equal(res.status, 400, raw);
			assert.equal((await readJson(res)).error, "invalid_email", raw);
		}
	});
});

describe("restore request-otp resilience", () => {
	const mailEnv = { RESEND_API_KEY: "re_x", RESEND_FROM: "Yin <yin@example.com>" };
	const envOf = (otpKv: MemKv, sanctuaryKv: MemKv) =>
		({ OTP_KV: otpKv, SANCTUARY_KV: sanctuaryKv, RESTORE_OTP_PEPPER: PEPPER, ...mailEnv }) as never;

	it("entitlement KV outage → 503 storage_unavailable, nothing issued", async () => {
		const otpKv = mockKv();
		const { ctx } = mockCtx();
		const res = await handleRequestRestoreOtp(post({ email: EMAIL, purpose: "sanctuary" }), envOf(otpKv, mockKv({ failGet: true })), ctx);
		assert.equal(res.status, 503);
		const body = await readJson(res);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body, EMAIL);
		assert.equal(otpKv.memory.size, 0);
	});

	it("OTP_KV write outage → 503 storage_unavailable", async () => {
		const sanctuaryKv = mockKv();
		sanctuaryKv.memory.set("sanctuary:" + EMAIL, JSON.stringify({ unlocked: true, unlockedAt: "x", receiptId: "cs_1" }));
		const { ctx } = mockCtx();
		const res = await handleRequestRestoreOtp(post({ email: EMAIL, purpose: "sanctuary" }), envOf(mockKv({ failGet: true }), sanctuaryKv), ctx);
		assert.equal(res.status, 503);
		assert.equal((await readJson(res)).error, "storage_unavailable");
	});

	it("missing SANCTUARY_KV still 503 misconfigured (unchanged)", async () => {
		const { ctx } = mockCtx();
		const res = await handleRequestRestoreOtp(post({ email: EMAIL, purpose: "sanctuary" }), { OTP_KV: mockKv(), RESTORE_OTP_PEPPER: PEPPER } as never, ctx);
		assert.equal(res.status, 503);
		assert.equal((await readJson(res)).error, "misconfigured");
	});

	it("Resend failure: response stays { ok: true }; log has purpose only, no upstream detail / email / code", async () => {
		const otpKv = mockKv();
		const sanctuaryKv = mockKv();
		sanctuaryKv.memory.set("sanctuary:" + EMAIL, JSON.stringify({ unlocked: true, unlockedAt: "x", receiptId: "cs_1" }));
		globalThis.fetch = (async () =>
			new Response(JSON.stringify({ message: "Invalid `to` field: " + EMAIL }), { status: 422 })) as typeof fetch;
		const logs: string[] = [];
		const origErr = console.error;
		console.error = (...args: unknown[]) => {
			logs.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" "));
		};
		try {
			const { ctx, drain } = mockCtx();
			const res = await handleRequestRestoreOtp(post({ email: EMAIL, purpose: "sanctuary" }), envOf(otpKv, sanctuaryKv), ctx);
			await drain();
			assert.deepEqual(await readJson(res), { ok: true });
		} finally {
			console.error = origErr;
		}
		assert.equal(logs.length, 1);
		assert.match(logs[0], /resend failed/);
		assert.equal(logs[0].includes(EMAIL), false, logs[0]);
		assert.equal(logs[0].includes("Invalid"), false, logs[0]);
	});

	it("non-object JSON bodies → 400 invalid_email (unchanged)", async () => {
		const { ctx } = mockCtx();
		for (const raw of ["null", "[]", "\"x\""]) {
			const res = await handleRequestRestoreOtp(post(null, raw), envOf(mockKv(), mockKv()), ctx);
			assert.equal(res.status, 400, raw);
		}
		assert.equal((await readJson(await handleRequestRestoreOtp(post(null, "{"), envOf(mockKv(), mockKv()), ctx))).error, "invalid_json");
	});
});

describe("legacy price audit", () => {
	it("the four Sanctuary routes carry no stale $89.99 / $29.99 / companion add-on price copy", () => {
		for (const f of ["createSanctuaryCheckoutSession", "confirmSanctuarySession", "verifySanctuary", "requestRestoreOtp"]) {
			const src = readFileSync(new URL("./" + f + ".ts", import.meta.url), "utf8");
			assert.doesNotMatch(src, /89\.99|29\.99|\$\s?\d/, f);
		}
	});
});
