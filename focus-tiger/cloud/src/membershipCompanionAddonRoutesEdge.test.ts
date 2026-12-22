/**
 * Cloud membership / AI Companion add-on route edge guard (offline).
 *
 * Covers routes without dedicated tests on origin/develop:
 * - POST /api/membership-entitlement      (membershipEntitlement.ts)
 * - POST /api/verify-companion-addon     (verifyCompanionAddon.ts)
 * - POST /api/confirm-companion-addon-session (confirmCompanionAddonSession.ts)
 * - POST /api/confirm-membership-session (confirmMembershipSession.ts)
 *
 * KV is an in-memory Map; Stripe is a stubbed global fetch. No network.
 */

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import { register } from "node:module";

// Several cloud routes (membershipEntitlement / verifyCompanionAddon /
// confirmCompanionAddonSession) use extensionless relative imports, which Node's
// ESM resolver cannot load directly. Register a tiny resolve hook that appends
// ".ts" for extensionless relative specifiers, then load modules dynamically.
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

const { handleMembershipEntitlement } = await import("./routes/membershipEntitlement.ts");
const { handleVerifyCompanionAddon } = await import("./routes/verifyCompanionAddon.ts");
const { handleConfirmCompanionAddonSession } = await import("./routes/confirmCompanionAddonSession.ts");
const { handleConfirmMembershipSession } = await import("./routes/confirmMembershipSession.ts");
const { hashMembershipDeviceToken, membershipDeviceKvKey, mintMembershipDeviceToken } = await import(
	"./lib/membershipDeviceToken.ts"
);
const { hashRestoreOtpCode, restoreOtpKey } = await import("./lib/restoreOtp.ts");
const { membershipKvKey } = await import("./lib/membershipKv.ts");
const { companionAddonKvKey } = await import("./lib/companionAddonKv.ts");

const PEPPER = "edge-pepper";
const DAY_MS = 24 * 60 * 60 * 1000;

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
	return new Request("https://edge.test/api/x", {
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

function stubStripe(routes: Record<string, { status?: number; body: unknown }>) {
	globalThis.fetch = (async (input: RequestInfo | URL) => {
		const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
		fetchCalls.push(url);
		for (const [suffix, r] of Object.entries(routes)) {
			if (url.includes(suffix)) {
				return new Response(JSON.stringify(r.body), {
					status: r.status ?? 200,
					headers: { "content-type": "application/json" },
				});
			}
		}
		return new Response(JSON.stringify({ error: { message: "unexpected" } }), { status: 404 });
	}) as typeof fetch;
}

async function seedDeviceToken(kv: Kv, email: string, expiresAt?: number): Promise<string> {
	const minted = await mintMembershipDeviceToken({
		kv: kv as unknown as KVNamespace,
		pepper: PEPPER,
		email,
		subscriptionId: "sub_1",
	});
	assert.equal(minted.ok, true);
	const token = (minted as { ok: true; deviceToken: string }).deviceToken;
	if (expiresAt !== undefined) {
		const key = membershipDeviceKvKey(await hashMembershipDeviceToken(PEPPER, token));
		const rec = JSON.parse((await kv.get(key))!);
		rec.expiresAt = expiresAt;
		await kv.put(key, JSON.stringify(rec));
	}
	return token;
}

function membershipRecord(periodEndsAt: string) {
	return JSON.stringify({
		active: true,
		periodEndsAt,
		planId: "yin-membership",
		receiptId: "cs_orig",
		subscriptionId: "sub_1",
	});
}

describe("membership-entitlement edge", () => {
	const email = "User@Example.com";

	it("503 when MEMBERSHIP_KV or OTP_KV is missing", async () => {
		const kv = memKv();
		let res = await handleMembershipEntitlement(post({ email, deviceToken: "x" }), { OTP_KV: kv } as never);
		assert.equal(res.status, 503);
		res = await handleMembershipEntitlement(post({ email, deviceToken: "x" }), { MEMBERSHIP_KV: kv } as never);
		assert.equal(res.status, 503);
	});

	it("400 invalid_json for malformed body, null body and non-JSON", async () => {
		const kv = memKv();
		const env = { MEMBERSHIP_KV: kv, OTP_KV: kv, RESTORE_OTP_PEPPER: PEPPER } as never;
		for (const raw of ["{bad", "", "not json"]) {
			const res = await handleMembershipEntitlement(post(null, raw), env);
			assert.equal(res.status, 400);
			assert.equal((await readJson(res)).error, "invalid_json");
		}
		const nullRes = await handleMembershipEntitlement(post(null), env);
		assert.equal(nullRes.status, 400);
	});

	it("400 invalid_email for missing, malformed or non-string email", async () => {
		const kv = memKv();
		const env = { MEMBERSHIP_KV: kv, OTP_KV: kv, RESTORE_OTP_PEPPER: PEPPER } as never;
		for (const e of [undefined, "", "nope", "a@b", 42, { x: 1 }]) {
			const res = await handleMembershipEntitlement(post({ email: e, deviceToken: "x".repeat(20) }), env);
			assert.equal(res.status, 400, String(e));
			assert.equal((await readJson(res)).error, "invalid_email");
		}
	});

	it("401 when deviceToken is missing, blank or non-string", async () => {
		const kv = memKv();
		const env = { MEMBERSHIP_KV: kv, OTP_KV: kv, RESTORE_OTP_PEPPER: PEPPER } as never;
		for (const t of [undefined, "", "   ", 12345, null]) {
			const res = await handleMembershipEntitlement(post({ email, deviceToken: t }), env);
			assert.equal(res.status, 401, String(t));
		}
	});

	it("503 misconfigured when pepper is empty", async () => {
		const kv = memKv();
		const res = await handleMembershipEntitlement(post({ email, deviceToken: "a".repeat(32) }), {
			MEMBERSHIP_KV: kv,
			OTP_KV: kv,
			RESTORE_OTP_PEPPER: "  ",
		} as never);
		assert.equal(res.status, 503);
	});

	it("401 for unknown, too-short, expired, or other-email device tokens", async () => {
		const kv = memKv();
		const env = { MEMBERSHIP_KV: kv, OTP_KV: kv, RESTORE_OTP_PEPPER: PEPPER } as never;
		const unknown = await handleMembershipEntitlement(post({ email, deviceToken: "z".repeat(40) }), env);
		assert.equal(unknown.status, 401);
		const short = await handleMembershipEntitlement(post({ email, deviceToken: "short" }), env);
		assert.equal(short.status, 401);

		const expiredToken = await seedDeviceToken(kv, email, Math.floor(Date.now() / 1000) - 10);
		const expired = await handleMembershipEntitlement(post({ email, deviceToken: expiredToken }), env);
		assert.equal(expired.status, 401);

		const otherToken = await seedDeviceToken(kv, "other@example.com");
		const mismatch = await handleMembershipEntitlement(post({ email, deviceToken: otherToken }), env);
		assert.equal(mismatch.status, 401);
		assert.equal((await readJson(mismatch)).error, "invalid_token");
	});

	it("valid token without membership record returns inactive shape", async () => {
		const kv = memKv();
		const token = await seedDeviceToken(kv, email);
		const res = await handleMembershipEntitlement(post({ email, deviceToken: token }), {
			MEMBERSHIP_KV: kv,
			OTP_KV: kv,
			RESTORE_OTP_PEPPER: PEPPER,
		} as never);
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.active, false);
		assert.equal(body.unlocked, false);
	});

	it("corrupt membership record is treated as inactive, not a 500", async () => {
		const kv = memKv();
		const token = await seedDeviceToken(kv, email);
		await kv.put(membershipKvKey(email), "{corrupt");
		const res = await handleMembershipEntitlement(post({ email, deviceToken: token }), {
			MEMBERSHIP_KV: kv,
			OTP_KV: kv,
			RESTORE_OTP_PEPPER: PEPPER,
		} as never);
		assert.equal(res.status, 200);
		assert.equal((await readJson(res)).active, false);
	});

	it("active membership within period and within 7-day grace is active; past grace is inactive", async () => {
		const env = (kv: Kv) => ({ MEMBERSHIP_KV: kv, OTP_KV: kv, RESTORE_OTP_PEPPER: PEPPER }) as never;
		for (const [offsetDays, expected] of [
			[10, true],
			[-3, true],
			[-8, false],
		] as const) {
			const kv = memKv();
			const token = await seedDeviceToken(kv, email);
			await kv.put(
				membershipKvKey(email),
				membershipRecord(new Date(Date.now() + offsetDays * DAY_MS).toISOString()),
			);
			const res = await handleMembershipEntitlement(post({ email, deviceToken: token }), env(kv));
			const body = await readJson(res);
			assert.equal(body.active, expected, `offset ${offsetDays}`);
			assert.equal(body.unlocked, expected);
		}
	});

	it("email lookup is case/space-insensitive and does not consume the device token", async () => {
		const kv = memKv();
		const token = await seedDeviceToken(kv, email);
		await kv.put(membershipKvKey(email), membershipRecord(new Date(Date.now() + 5 * DAY_MS).toISOString()));
		const env = { MEMBERSHIP_KV: kv, OTP_KV: kv, RESTORE_OTP_PEPPER: PEPPER } as never;
		for (let i = 0; i < 2; i++) {
			const res = await handleMembershipEntitlement(post({ email: "  USER@example.COM ", deviceToken: token }), env);
			assert.equal((await readJson(res)).active, true);
		}
	});
});

async function seedOtp(kv: Kv, purpose: string, email: string, code: string, expiresInSec = 600) {
	const now = Math.floor(Date.now() / 1000);
	const codeHash = await hashRestoreOtpCode({ pepper: PEPPER, purpose: purpose as never, email, code });
	await kv.put(
		restoreOtpKey(purpose as never, email),
		JSON.stringify({ codeHash, expiresAt: now + expiresInSec, attempts: 0, purpose, createdAt: now, sentAt: [now] }),
	);
}

describe("verify-companion-addon edge", () => {
	const email = "addon@example.com";
	const envOf = (s: Kv, o: Kv, pepper = PEPPER) =>
		({ SANCTUARY_KV: s, OTP_KV: o, RESTORE_OTP_PEPPER: pepper }) as never;

	it("503 when SANCTUARY_KV or OTP_KV missing", async () => {
		const kv = memKv();
		assert.equal((await handleVerifyCompanionAddon(post({ email, code: "1" }), { OTP_KV: kv } as never)).status, 503);
		assert.equal(
			(await handleVerifyCompanionAddon(post({ email, code: "1" }), { SANCTUARY_KV: kv } as never)).status,
			503,
		);
	});

	it("400 invalid_json / invalid_email / otp_required boundaries", async () => {
		const kv = memKv();
		const env = envOf(kv, kv);
		assert.equal((await handleVerifyCompanionAddon(post(null, "{bad"), env)).status, 400);
		assert.equal((await handleVerifyCompanionAddon(post(null), env)).status, 400);
		const badEmail = await handleVerifyCompanionAddon(post({ email: "nope", code: "123456" }), env);
		assert.equal((await readJson(badEmail)).error, "invalid_email");
		for (const code of [undefined, "", "   ", null, {}, []]) {
			const res = await handleVerifyCompanionAddon(post({ email, code }), env);
			assert.equal(res.status, 400, JSON.stringify(code));
			assert.equal((await readJson(res)).error, "otp_required");
		}
	});

	it("503 when pepper missing; 401 for wrong, expired or absent code", async () => {
		const kv = memKv();
		assert.equal(
			(await handleVerifyCompanionAddon(post({ email, code: "123456" }), envOf(kv, kv, ""))).status,
			503,
		);
		const absent = await handleVerifyCompanionAddon(post({ email, code: "123456" }), envOf(kv, kv));
		assert.equal(absent.status, 401);

		await seedOtp(kv, "companion-addon", email, "123456");
		const wrong = await handleVerifyCompanionAddon(post({ email, code: "654321" }), envOf(kv, kv));
		assert.equal(wrong.status, 401);

		await seedOtp(kv, "companion-addon", email, "123456", -5);
		const expired = await handleVerifyCompanionAddon(post({ email, code: "123456" }), envOf(kv, kv));
		assert.equal(expired.status, 401);
	});

	it("a code issued for another purpose (membership) cannot unlock the add-on", async () => {
		const kv = memKv();
		await seedOtp(kv, "membership", email, "123456");
		const res = await handleVerifyCompanionAddon(post({ email, code: "123456" }), envOf(kv, kv));
		assert.equal(res.status, 401);
	});

	it("valid code with no purchase returns unlocked:false; with purchase returns unlock without receiptId", async () => {
		const kv = memKv();
		await seedOtp(kv, "companion-addon", email, "123456");
		let res = await handleVerifyCompanionAddon(post({ email, code: "123456" }), envOf(kv, kv));
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { unlocked: false });

		await kv.put(
			companionAddonKvKey(email),
			JSON.stringify({
				unlocked: true,
				unlockedAt: "2026-12-01T00:00:00.000Z",
				receiptId: "cs_secret_receipt",
				itemId: "companion.addon.lifetime",
			}),
		);
		await seedOtp(kv, "companion-addon", email, "222222");
		res = await handleVerifyCompanionAddon(post({ email: " ADDON@example.com", code: 222222 }), envOf(kv, kv));
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.unlocked, true);
		assert.equal(body.itemId, "companion.addon.lifetime");
		assert.equal("receiptId" in body, false);
	});

	it("OTP is single-use: replaying the same code fails", async () => {
		const kv = memKv();
		await seedOtp(kv, "companion-addon", email, "123456");
		assert.equal((await handleVerifyCompanionAddon(post({ email, code: "123456" }), envOf(kv, kv))).status, 200);
		assert.equal((await handleVerifyCompanionAddon(post({ email, code: "123456" }), envOf(kv, kv))).status, 401);
	});

	it("corrupt add-on record is treated as not unlocked", async () => {
		const kv = memKv();
		await kv.put(companionAddonKvKey(email), "{bad");
		await seedOtp(kv, "companion-addon", email, "123456");
		const res = await handleVerifyCompanionAddon(post({ email, code: "123456" }), envOf(kv, kv));
		assert.deepEqual(await readJson(res), { unlocked: false });
	});
});

describe("confirm-companion-addon-session edge", () => {
	const envOf = (kv: Kv | null, secret = "sk_test") =>
		({ SANCTUARY_KV: kv ?? undefined, STRIPE_SECRET_KEY: secret }) as never;

	it("503 when Stripe secret or SANCTUARY_KV missing, without calling Stripe", async () => {
		const kv = memKv();
		stubStripe({});
		assert.equal((await handleConfirmCompanionAddonSession(post({ sessionId: "cs_1" }), envOf(kv, " "))).status, 503);
		assert.equal((await handleConfirmCompanionAddonSession(post({ sessionId: "cs_1" }), envOf(null))).status, 503);
		assert.equal(fetchCalls.length, 0);
	});

	it("400 invalid_json and invalid_session boundaries, without calling Stripe", async () => {
		const kv = memKv();
		stubStripe({});
		assert.equal((await handleConfirmCompanionAddonSession(post(null, "{bad"), envOf(kv))).status, 400);
		assert.equal((await handleConfirmCompanionAddonSession(post(null), envOf(kv))).status, 400);
		for (const id of [undefined, "", "pi_123", "cs", 123, " CS_abc"]) {
			const res = await handleConfirmCompanionAddonSession(post({ sessionId: id }), envOf(kv));
			assert.equal(res.status, 400, String(id));
			assert.equal((await readJson(res)).error, "invalid_session");
		}
		assert.equal(fetchCalls.length, 0);
	});

	it("502 when Stripe rejects the session; nothing written", async () => {
		const kv = memKv();
		stubStripe({ "/checkout/sessions/": { status: 404, body: { error: { message: "No such checkout.session" } } } });
		const res = await handleConfirmCompanionAddonSession(post({ sessionId: "cs_missing" }), envOf(kv));
		assert.equal(res.status, 502);
		assert.equal(kv.store.size, 0);
	});

	it("403 for other products or subscription mode; unpaid returns unlocked:false", async () => {
		const kv = memKv();
		stubStripe({
			"/checkout/sessions/cs_tip": {
				body: { id: "cs_tip", metadata: { product: "tip" }, mode: "payment", payment_status: "paid" },
			},
			"/checkout/sessions/cs_sub": {
				body: { id: "cs_sub", metadata: { product: "companion-addon" }, mode: "subscription", payment_status: "paid" },
			},
			"/checkout/sessions/cs_unpaid": {
				body: {
					id: "cs_unpaid",
					metadata: { product: "companion-addon" },
					mode: "payment",
					payment_status: "unpaid",
					customer_details: { email: "buyer@example.com" },
				},
			},
		});
		assert.equal((await handleConfirmCompanionAddonSession(post({ sessionId: "cs_tip" }), envOf(kv))).status, 403);
		assert.equal((await handleConfirmCompanionAddonSession(post({ sessionId: "cs_sub" }), envOf(kv))).status, 403);
		const unpaid = await handleConfirmCompanionAddonSession(post({ sessionId: "cs_unpaid" }), envOf(kv));
		assert.equal(unpaid.status, 200);
		assert.deepEqual(await readJson(unpaid), { unlocked: false, reason: "not_paid" });
		assert.equal(kv.store.size, 0);
	});

	it("paid add-on writes normalized email record once and is idempotent on repeat confirm", async () => {
		const kv = memKv();
		stubStripe({
			"/checkout/sessions/cs_paid": {
				body: {
					id: "cs_paid",
					metadata: { product: "companion-addon" },
					mode: "payment",
					payment_status: "paid",
					customer_details: { email: " Buyer@Example.COM " },
				},
			},
		});
		const res = await handleConfirmCompanionAddonSession(post({ sessionId: " cs_paid " }), envOf(kv));
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.unlocked, true);
		assert.equal(body.itemId, "companion.addon.lifetime");
		const stored = JSON.parse((await kv.get(companionAddonKvKey("buyer@example.com")))!);
		assert.equal(stored.receiptId, "cs_paid");
		assert.equal(stored.unlocked, true);

		await handleConfirmCompanionAddonSession(post({ sessionId: "cs_paid" }), envOf(kv));
		assert.equal(kv.store.size, 1);
		assert.deepEqual(JSON.parse((await kv.get(companionAddonKvKey("buyer@example.com")))!), stored);
	});

	it("paid add-on without any email still answers unlocked:true but writes nothing", async () => {
		const kv = memKv();
		stubStripe({
			"/checkout/sessions/cs_noemail": {
				body: { id: "cs_noemail", metadata: { product: "companion-addon" }, mode: "payment", payment_status: "paid" },
			},
		});
		const res = await handleConfirmCompanionAddonSession(post({ sessionId: "cs_noemail" }), envOf(kv));
		assert.equal((await readJson(res)).unlocked, true);
		assert.equal(kv.store.size, 0);
	});
});

describe("confirm-membership-session edge", () => {
	const envOf = (kv: Kv | null, extra: Record<string, unknown> = {}) =>
		({ MEMBERSHIP_KV: kv ?? undefined, STRIPE_SECRET_KEY: "sk_test", ...extra }) as never;

	const future = Math.floor(Date.now() / 1000) + 20 * 24 * 3600;

	it("503 when secret or MEMBERSHIP_KV missing", async () => {
		const kv = memKv();
		stubStripe({});
		assert.equal(
			(await handleConfirmMembershipSession(post({ sessionId: "cs_1" }), { MEMBERSHIP_KV: kv } as never)).status,
			503,
		);
		assert.equal((await handleConfirmMembershipSession(post({ sessionId: "cs_1" }), envOf(null))).status, 503);
		assert.equal(fetchCalls.length, 0);
	});

	it("400 invalid_json / invalid_session without calling Stripe", async () => {
		const kv = memKv();
		stubStripe({});
		assert.equal((await handleConfirmMembershipSession(post(null, "{bad"), envOf(kv))).status, 400);
		for (const id of [undefined, "", "sub_1", 7]) {
			const res = await handleConfirmMembershipSession(post({ sessionId: id }), envOf(kv));
			assert.equal((await readJson(res)).error, "invalid_session", String(id));
		}
		assert.equal(fetchCalls.length, 0);
	});

	it("403 when session is not a membership or not subscription mode", async () => {
		const kv = memKv();
		stubStripe({
			"/checkout/sessions/cs_addon": { body: { id: "cs_addon", metadata: { product: "companion-addon" }, mode: "payment" } },
			"/checkout/sessions/cs_pay": { body: { id: "cs_pay", metadata: { product: "membership" }, mode: "payment" } },
		});
		const a = await handleConfirmMembershipSession(post({ sessionId: "cs_addon" }), envOf(kv));
		assert.equal(a.status, 403);
		assert.equal((await readJson(a)).error, "not_membership");
		const b = await handleConfirmMembershipSession(post({ sessionId: "cs_pay" }), envOf(kv));
		assert.equal(b.status, 403);
		assert.equal((await readJson(b)).error, "not_subscription");
		assert.equal(kv.store.size, 0);
	});

	it("missing subscription id returns inactive without writing", async () => {
		const kv = memKv();
		stubStripe({
			"/checkout/sessions/cs_nosub": { body: { id: "cs_nosub", metadata: { product: "membership" }, mode: "subscription" } },
		});
		const res = await handleConfirmMembershipSession(post({ sessionId: "cs_nosub" }), envOf(kv));
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { active: false, unlocked: false, reason: "missing_subscription" });
		assert.equal(kv.store.size, 0);
	});

	it("inactive subscription statuses do not unlock or write", async () => {
		for (const status of ["canceled", "past_due", "incomplete", "unpaid"]) {
			const kv = memKv();
			stubStripe({
				"/checkout/sessions/cs_m": {
					body: { id: "cs_m", metadata: { product: "membership" }, mode: "subscription", subscription: "sub_9" },
				},
				"/subscriptions/sub_9": { body: { id: "sub_9", status, current_period_end: future } },
			});
			const res = await handleConfirmMembershipSession(post({ sessionId: "cs_m" }), envOf(kv));
			const body = await readJson(res);
			assert.equal(body.active, false, status);
			assert.equal(body.reason, "not_active", status);
			assert.equal(kv.store.size, 0, status);
		}
	});

	it("502 when subscription retrieval fails", async () => {
		const kv = memKv();
		stubStripe({
			"/checkout/sessions/cs_m": {
				body: { id: "cs_m", metadata: { product: "membership" }, mode: "subscription", subscription: { id: "sub_9" } },
			},
			"/subscriptions/sub_9": { status: 500, body: { error: { message: "stripe down" } } },
		});
		const res = await handleConfirmMembershipSession(post({ sessionId: "cs_m" }), envOf(kv));
		assert.equal(res.status, 502);
		assert.equal(kv.store.size, 0);
	});

	it("active subscription writes membership by normalized email and mints a device token when OTP_KV + pepper exist", async () => {
		const kv = memKv();
		const otp = memKv();
		stubStripe({
			"/checkout/sessions/cs_m": {
				body: {
					id: "cs_m",
					metadata: { product: "membership", planId: "yin-membership" },
					mode: "subscription",
					subscription: "sub_9",
					customer_details: { email: " Member@Example.com " },
				},
			},
			"/subscriptions/sub_9": { body: { id: "sub_9", status: "active", current_period_end: future } },
		});
		const res = await handleConfirmMembershipSession(
			post({ sessionId: "cs_m" }),
			envOf(kv, { OTP_KV: otp, RESTORE_OTP_PEPPER: PEPPER }),
		);
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.active, true);
		assert.equal(body.email, "member@example.com");
		assert.equal(typeof body.deviceToken, "string");
		assert.ok(await kv.get(membershipKvKey("member@example.com")));

		// The minted token works on membership-entitlement.
		const ent = await handleMembershipEntitlement(
			post({ email: "member@example.com", deviceToken: body.deviceToken }),
			{ MEMBERSHIP_KV: kv, OTP_KV: otp, RESTORE_OTP_PEPPER: PEPPER } as never,
		);
		assert.equal((await readJson(ent)).active, true);

		// Repeat confirm is idempotent for the stored record.
		const before = await kv.get(membershipKvKey("member@example.com"));
		await handleConfirmMembershipSession(post({ sessionId: "cs_m" }), envOf(kv, { OTP_KV: otp, RESTORE_OTP_PEPPER: PEPPER }));
		assert.equal(await kv.get(membershipKvKey("member@example.com")), before);
	});

	it("active subscription without OTP_KV returns deviceToken null", async () => {
		const kv = memKv();
		stubStripe({
			"/checkout/sessions/cs_t": {
				body: {
					id: "cs_t",
					metadata: { product: "membership" },
					mode: "subscription",
					subscription: "sub_t",
					customer_email: "trial@example.com",
				},
			},
			"/subscriptions/sub_t": { body: { id: "sub_t", status: "trialing", current_period_end: future } },
		});
		const body = await readJson(await handleConfirmMembershipSession(post({ sessionId: "cs_t" }), envOf(kv)));
		assert.equal(body.active, true);
		assert.equal(body.deviceToken, null);
	});
});
