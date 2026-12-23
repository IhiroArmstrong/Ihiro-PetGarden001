/**
 * Regression: a restore OTP sent as a JSON number loses its leading zeros
 * (e.g. "012345" arrives as 12345). Verify routes must restore the 6-digit
 * form before checking the code, otherwise about 1 in 10 codes fail with 400.
 * This also made the "numeric code accepted" cases in
 * wrapupEntitlementOtpVerifyBackupRoutesUnit.test.ts flaky in PR smoke.
 * Offline: in-memory KV, no network.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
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

const { handleVerifySanctuary } = await import("./routes/verifySanctuary.ts");
const { handleVerifyMembership } = await import("./routes/verifyMembership.ts");
const { hashRestoreOtpCode, restoreOtpKey } = await import("./lib/restoreOtp.ts");
import type { Env } from "./types.ts";

const PEPPER = "leading-zero-pepper";
const EMAIL = "owner@example.com";
const LEADING_ZERO_CODE = "012345";

type MemKv = KVNamespace & { memory: Map<string, string> };
function mockKv(): MemKv {
	const memory = new Map<string, string>();
	return {
		memory,
		put: async (k: string, v: string) => {
			memory.set(k, v);
		},
		get: async (k: string) => memory.get(k) ?? null,
		delete: async (k: string) => {
			memory.delete(k);
		},
	} as unknown as MemKv;
}

function post(body: unknown) {
	return new Request("https://api.example.com/x", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
}

async function seedOtp(otpKv: MemKv, purpose: string, code: string) {
	const now = Math.floor(Date.now() / 1000);
	const codeHash = await hashRestoreOtpCode({ pepper: PEPPER, purpose: purpose as never, email: EMAIL, code });
	otpKv.memory.set(
		restoreOtpKey(purpose as never, EMAIL),
		JSON.stringify({ codeHash, expiresAt: now + 600, attempts: 0, purpose, createdAt: now, sentAt: [now] }),
	);
}

function baseEnv() {
	const otpKv = mockKv();
	const membershipKv = mockKv();
	const sanctuaryKv = mockKv();
	const env = {
		OTP_KV: otpKv,
		MEMBERSHIP_KV: membershipKv,
		SANCTUARY_KV: sanctuaryKv,
		RESTORE_OTP_PEPPER: PEPPER,
	} as unknown as Env;
	return { env, otpKv, membershipKv, sanctuaryKv };
}

describe("numeric OTP with leading zeros", () => {
	it("verify-sanctuary accepts a leading-zero code sent as a JSON number", async () => {
		const { env, otpKv, sanctuaryKv } = baseEnv();
		sanctuaryKv.memory.set(
			"sanctuary:" + EMAIL,
			JSON.stringify({ unlocked: true, unlockedAt: "2026-01-01T00:00:00Z", receiptId: "cs_s1" }),
		);
		await seedOtp(otpKv, "sanctuary", LEADING_ZERO_CODE);
		const res = await handleVerifySanctuary(post({ email: EMAIL, code: Number(LEADING_ZERO_CODE) }), env);
		assert.equal(res.status, 200);
		assert.equal(((await res.json()) as { unlocked?: boolean }).unlocked, true);
	});

	it("verify-sanctuary still accepts the same leading-zero code sent as a string", async () => {
		const { env, otpKv } = baseEnv();
		await seedOtp(otpKv, "sanctuary", LEADING_ZERO_CODE);
		const res = await handleVerifySanctuary(post({ email: EMAIL, code: LEADING_ZERO_CODE }), env);
		assert.equal(res.status, 200);
	});

	it("verify-membership accepts a leading-zero code sent as a JSON number", async () => {
		const { env, otpKv } = baseEnv();
		await seedOtp(otpKv, "membership", LEADING_ZERO_CODE);
		const res = await handleVerifyMembership(post({ email: EMAIL, code: Number(LEADING_ZERO_CODE) }), env);
		assert.equal(res.status, 200);
	});

	it("verify-sanctuary still rejects a numeric code that is not the issued one", async () => {
		const { env, otpKv } = baseEnv();
		await seedOtp(otpKv, "sanctuary", LEADING_ZERO_CODE);
		const res = await handleVerifySanctuary(post({ email: EMAIL, code: 12346 }), env);
		assert.equal(res.status, 401);
	});
});
