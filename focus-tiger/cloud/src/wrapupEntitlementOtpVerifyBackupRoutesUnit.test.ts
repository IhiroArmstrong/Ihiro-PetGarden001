/**
 * Cloud routes unit-test wrap-up · Package 3 (offline).
 *
 * Fills route-level gaps for entitlement / OTP / verify / practice-backup routes:
 * - POST /api/verify-membership        (no prior route test)
 * - POST /api/verify-sanctuary         (no prior route test)
 * - POST /api/verify-art-collection    (no prior route test)
 * - POST /api/verify-tip               (no prior route test)
 * - POST /api/restore/request-otp      (companion-addon / art-collection entitled paths, mail, cooldown, missing mail config)
 * - POST /api/practice-backup/request-otp (missing mail config, Resend failure still { ok: true })
 * - Worker router (index.ts) method / OPTIONS / rate-limit / practice-backup disabled gate for the 12 target paths
 *
 * membership-entitlement, verify-companion-addon, verify / get / put / delete practice-backup
 * handler edges are already covered by membershipCompanionAddonRoutesEdge.test.ts,
 * practiceBackupOtpRestoreNewsletterEdge.test.ts and routes/practiceBackupEnvelope.test.ts;
 * this file only adds their router-level contracts.
 *
 * KV is an in-memory Map; Resend is a stubbed global fetch. No network.
 * Run: cd focus-tiger/cloud && node --experimental-strip-types --experimental-json-modules --test src/wrapupEntitlementOtpVerifyBackupRoutesUnit.test.ts
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { register } from "node:module";

// Routes / index use extensionless relative imports; append ".ts" for Node ESM.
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

const { handleVerifyMembership } = await import("./routes/verifyMembership.ts");
const { handleVerifySanctuary } = await import("./routes/verifySanctuary.ts");
const { handleVerifyArtCollection } = await import("./routes/verifyArtCollection.ts");
const { handleVerifyTip } = await import("./routes/verifyTip.ts");
const { handleMembershipEntitlement } = await import("./routes/membershipEntitlement.ts");
const { handleRequestRestoreOtp } = await import("./routes/requestRestoreOtp.ts");
const { handleRequestPracticeBackupOtp } = await import("./routes/requestPracticeBackupOtp.ts");
const { issueRestoreOtp, restoreOtpKey } = await import("./lib/restoreOtp.ts");
const worker = (await import("./index.ts")).default;
import type { Env } from "./types.ts";

const PEPPER = "wrapup-pepper";
const EMAIL = "owner@example.com";
const OTHER = "other@example.com";
const DAY = 86400_000;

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

function post(body: unknown, path = "/x") {
	return new Request("https://api.example.com" + path, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
}
async function readJson(res: Response) {
	return (await res.json()) as Record<string, any>;
}
async function errCode(res: Response) {
	const b = await readJson(res);
	return b.error;
}

function stubResend(status = 200) {
	const sent: Array<{ to: unknown; text: string }> = [];
	const original = globalThis.fetch;
	globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		assert.equal(String(input), "https://api.resend.com/emails");
		const payload = JSON.parse(String(init?.body ?? "{}"));
		sent.push({ to: payload.to, text: String(payload.text ?? "") });
		return new Response(JSON.stringify(status === 200 ? { id: "mail_1" } : { message: "boom" }), { status });
	}) as typeof fetch;
	return { sent, restore: () => { globalThis.fetch = original; } };
}
function mockCtx() {
	const pending: Promise<unknown>[] = [];
	return {
		ctx: { waitUntil: (p: Promise<unknown>) => { pending.push(p); }, passThroughOnException() {} } as unknown as ExecutionContext,
		drain: () => Promise.all(pending),
	};
}

type Purpose = "sanctuary" | "membership" | "practice-backup" | "companion-addon" | "art-collection";
async function issue(otpKv: KVNamespace, purpose: Purpose, email = EMAIL) {
	const r = await issueRestoreOtp({ kv: otpKv, pepper: PEPPER, purpose, email });
	assert.equal(r.ok, true);
	return r.ok ? r.code : "";
}
function wrongOf(code: string) {
	return code === "000000" ? "111111" : "000000";
}

function baseEnv(extra: Record<string, unknown> = {}) {
	const otpKv = mockKv();
	const membershipKv = mockKv();
	const sanctuaryKv = mockKv();
	const tipKv = mockKv();
	const backupKv = mockKv();
	const env = {
		OTP_KV: otpKv,
		MEMBERSHIP_KV: membershipKv,
		SANCTUARY_KV: sanctuaryKv,
		TIP_KV: tipKv,
		PRACTICE_BACKUP_KV: backupKv,
		RESTORE_OTP_PEPPER: PEPPER,
		...extra,
	} as unknown as Env;
	return { otpKv, membershipKv, sanctuaryKv, tipKv, backupKv, env };
}

const membershipRec = (endMs: number) =>
	JSON.stringify({ active: true, periodEndsAt: new Date(endMs).toISOString(), planId: "yin-membership-yearly", receiptId: "cs_m1", subscriptionId: "sub_1" });
const sanctuaryRec = () => JSON.stringify({ unlocked: true, unlockedAt: "2026-01-01T00:00:00Z", receiptId: "cs_s1" });
const artRec = (items: Record<string, unknown>) => JSON.stringify({ items });
const tipRec = (receiptId = "cs_t1", tipCount = 2) =>
	JSON.stringify({ tipped: true, tipCount, lastTippedAt: "2026-02-02T00:00:00Z", receiptId });

// ---------------------------------------------------------------- verify-membership
describe("verify-membership route", () => {
	it("503 when MEMBERSHIP_KV or OTP_KV missing; 503 when pepper blank", async () => {
		const { env } = baseEnv();
		assert.equal((await handleVerifyMembership(post({ email: EMAIL, code: "123456" }), { ...env, MEMBERSHIP_KV: undefined } as Env)).status, 503);
		assert.equal((await handleVerifyMembership(post({ email: EMAIL, code: "123456" }), { ...env, OTP_KV: undefined } as Env)).status, 503);
		const res = await handleVerifyMembership(post({ email: EMAIL, code: "123456" }), { ...env, RESTORE_OTP_PEPPER: "  " } as Env);
		assert.equal(res.status, 503);
		assert.equal(await errCode(res), "misconfigured");
	});

	it("400 invalid_json / invalid_email / otp_required boundaries", async () => {
		const { env, otpKv } = baseEnv();
		for (const raw of ["{bad", "", "not json"]) {
			const res = await handleVerifyMembership(post(raw), env);
			assert.equal(res.status, 400, raw);
			assert.equal(await errCode(res), "invalid_json");
		}
		for (const email of [undefined, 5, "", "nope", "a b@example.com"]) {
			const res = await handleVerifyMembership(post({ email, code: "123456" }), env);
			assert.equal(res.status, 400);
			assert.equal(await errCode(res), "invalid_email");
		}
		for (const code of [undefined, "", "   ", null, {}, "12345", "abcdef"]) {
			const res = await handleVerifyMembership(post({ email: EMAIL, code }), env);
			assert.equal(res.status, 400, JSON.stringify(code));
			assert.equal(await errCode(res), "otp_required");
		}
		assert.equal(otpKv.memory.size, 0);
	});

	it("wrong / absent code → 401 invalid_or_expired_code", async () => {
		const { env, otpKv } = baseEnv();
		let res = await handleVerifyMembership(post({ email: EMAIL, code: "123456" }), env);
		assert.equal(res.status, 401);
		assert.equal(await errCode(res), "invalid_or_expired_code");
		const code = await issue(otpKv, "membership");
		res = await handleVerifyMembership(post({ email: EMAIL, code: wrongOf(code) }), env);
		assert.equal(res.status, 401);
		assert.equal(otpKv.memory.has(restoreOtpKey("membership", EMAIL)), true, "wrong attempt keeps challenge");
	});

	it("code issued for another purpose or another email cannot verify membership", async () => {
		const { env, otpKv, membershipKv } = baseEnv();
		membershipKv.memory.set("membership:" + EMAIL, membershipRec(Date.now() + 10 * DAY));
		const sCode = await issue(otpKv, "sanctuary");
		assert.equal((await handleVerifyMembership(post({ email: EMAIL, code: sCode }), env)).status, 401);
		const oCode = await issue(otpKv, "membership", OTHER);
		assert.equal((await handleVerifyMembership(post({ email: EMAIL, code: oCode }), env)).status, 401);
	});

	it("valid code but no membership record → active:false; code consumed", async () => {
		const { env, otpKv } = baseEnv();
		const code = await issue(otpKv, "membership");
		const res = await handleVerifyMembership(post({ email: EMAIL, code }), env);
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { active: false, unlocked: false });
		assert.equal(otpKv.memory.has(restoreOtpKey("membership", EMAIL)), false);
		assert.equal((await handleVerifyMembership(post({ email: EMAIL, code }), env)).status, 401, "single use");
	});

	it("active membership → active with minted deviceToken usable on membership-entitlement; email normalized", async () => {
		const { env, otpKv, membershipKv } = baseEnv();
		membershipKv.memory.set("membership:" + EMAIL, membershipRec(Date.now() + 10 * DAY));
		const code = await issue(otpKv, "membership");
		const res = await handleVerifyMembership(post({ email: "  Owner@Example.COM ", code: Number(code) }), env);
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.active, true);
		assert.equal(body.unlocked, true);
		assert.equal(body.email, EMAIL);
		assert.equal(body.subscriptionId, "sub_1");
		assert.equal(typeof body.deviceToken, "string");
		assert.ok(body.deviceToken.length >= 32);
		const ent = await handleMembershipEntitlement(post({ email: EMAIL, deviceToken: body.deviceToken }), env);
		assert.equal(ent.status, 200);
		assert.equal((await readJson(ent)).active, true);
		const cross = await handleMembershipEntitlement(post({ email: OTHER, deviceToken: body.deviceToken }), env);
		assert.equal(cross.status, 401, "token bound to email");
	});

	it("within 7-day grace stays active; past grace → grace_exhausted without deviceToken", async () => {
		const { env, otpKv, membershipKv } = baseEnv();
		membershipKv.memory.set("membership:" + EMAIL, membershipRec(Date.now() - 3 * DAY));
		let code = await issue(otpKv, "membership");
		let body = await readJson(await handleVerifyMembership(post({ email: EMAIL, code }), env));
		assert.equal(body.active, true);

		membershipKv.memory.set("membership:" + OTHER, membershipRec(Date.now() - 9 * DAY));
		code = await issue(otpKv, "membership", OTHER);
		const before = otpKv.memory.size;
		const res = await handleVerifyMembership(post({ email: OTHER, code }), env);
		body = await readJson(res);
		assert.equal(res.status, 200);
		assert.equal(body.active, false);
		assert.equal(body.reason, "grace_exhausted");
		assert.equal(body.subscriptionId, "sub_1");
		assert.equal("deviceToken" in body, false);
		assert.equal(otpKv.memory.size, before - 1, "no device token minted");
	});

	it("corrupt membership record treated as no membership", async () => {
		const { env, otpKv, membershipKv } = baseEnv();
		membershipKv.memory.set("membership:" + EMAIL, "{corrupt");
		const code = await issue(otpKv, "membership");
		assert.deepEqual(await readJson(await handleVerifyMembership(post({ email: EMAIL, code }), env)), { active: false, unlocked: false });
	});

	it("locks out after 5 wrong attempts even with the right code", async () => {
		const { env, otpKv, membershipKv } = baseEnv();
		membershipKv.memory.set("membership:" + EMAIL, membershipRec(Date.now() + 10 * DAY));
		const code = await issue(otpKv, "membership");
		for (let i = 0; i < 5; i++) {
			assert.equal((await handleVerifyMembership(post({ email: EMAIL, code: wrongOf(code) }), env)).status, 401);
		}
		assert.equal((await handleVerifyMembership(post({ email: EMAIL, code }), env)).status, 401);
	});
});

// ---------------------------------------------------------------- verify-sanctuary
describe("verify-sanctuary route", () => {
	it("503 when SANCTUARY_KV or OTP_KV missing; 503 when pepper blank", async () => {
		const { env } = baseEnv();
		assert.equal((await handleVerifySanctuary(post({ email: EMAIL, code: "123456" }), { ...env, SANCTUARY_KV: undefined } as Env)).status, 503);
		assert.equal((await handleVerifySanctuary(post({ email: EMAIL, code: "123456" }), { ...env, OTP_KV: undefined } as Env)).status, 503);
		assert.equal((await handleVerifySanctuary(post({ email: EMAIL, code: "123456" }), { ...env, RESTORE_OTP_PEPPER: "" } as Env)).status, 503);
	});

	it("400 invalid_json (bad JSON / null body) / invalid_email / otp_required", async () => {
		const { env } = baseEnv();
		assert.equal(await errCode(await handleVerifySanctuary(post("{"), env)), "invalid_json");
		assert.equal(await errCode(await handleVerifySanctuary(post("null"), env)), "invalid_email");
		assert.equal(await errCode(await handleVerifySanctuary(post({ email: "x", code: "123456" }), env)), "invalid_email");
		for (const code of [undefined, "", "12a456"]) {
			assert.equal(await errCode(await handleVerifySanctuary(post({ email: EMAIL, code }), env)), "otp_required");
		}
	});

	it("unlocked owner: returns unlock without receiptId; numeric code accepted; single use; normalized email", async () => {
		const { env, otpKv, sanctuaryKv } = baseEnv();
		sanctuaryKv.memory.set("sanctuary:" + EMAIL, sanctuaryRec());
		const code = await issue(otpKv, "sanctuary");
		const res = await handleVerifySanctuary(post({ email: "OWNER@example.com ", code: Number(code) }), env);
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.unlocked, true);
		assert.equal(body.unlockedAt, "2026-01-01T00:00:00Z");
		assert.equal(body.itemId, "yin-sanctuary-lifetime");
		assert.equal("receiptId" in body, false);
		assert.equal((await handleVerifySanctuary(post({ email: EMAIL, code }), env)).status, 401);
	});

	it("valid code without purchase or with corrupt record → unlocked:false", async () => {
		const { env, otpKv, sanctuaryKv } = baseEnv();
		let code = await issue(otpKv, "sanctuary");
		assert.deepEqual(await readJson(await handleVerifySanctuary(post({ email: EMAIL, code }), env)), { unlocked: false });
		sanctuaryKv.memory.set("sanctuary:" + OTHER, "{corrupt");
		code = await issue(otpKv, "sanctuary", OTHER);
		assert.deepEqual(await readJson(await handleVerifySanctuary(post({ email: OTHER, code }), env)), { unlocked: false });
	});

	it("wrong code / other-purpose code → 401; lockout after 5 failures", async () => {
		const { env, otpKv, sanctuaryKv } = baseEnv();
		sanctuaryKv.memory.set("sanctuary:" + EMAIL, sanctuaryRec());
		const mCode = await issue(otpKv, "membership");
		assert.equal((await handleVerifySanctuary(post({ email: EMAIL, code: mCode }), env)).status, 401);
		const code = await issue(otpKv, "sanctuary");
		for (let i = 0; i < 5; i++) {
			const res = await handleVerifySanctuary(post({ email: EMAIL, code: wrongOf(code) }), env);
			assert.equal(res.status, 401);
			assert.equal(await errCode(res), "invalid_or_expired_code");
		}
		assert.equal((await handleVerifySanctuary(post({ email: EMAIL, code }), env)).status, 401);
	});
});

// ---------------------------------------------------------------- verify-art-collection
describe("verify-art-collection route", () => {
	it("503 when SANCTUARY_KV or OTP_KV missing; 503 when pepper blank", async () => {
		const { env } = baseEnv();
		assert.equal((await handleVerifyArtCollection(post({ email: EMAIL, code: "123456" }), { ...env, SANCTUARY_KV: undefined } as Env)).status, 503);
		assert.equal((await handleVerifyArtCollection(post({ email: EMAIL, code: "123456" }), { ...env, OTP_KV: undefined } as Env)).status, 503);
		assert.equal((await handleVerifyArtCollection(post({ email: EMAIL, code: "123456" }), { ...env, RESTORE_OTP_PEPPER: "" } as Env)).status, 503);
	});

	it("400 invalid_json / invalid_email / otp_required", async () => {
		const { env } = baseEnv();
		assert.equal(await errCode(await handleVerifyArtCollection(post("{"), env)), "invalid_json");
		assert.equal(await errCode(await handleVerifyArtCollection(post({ email: 1, code: "123456" }), env)), "invalid_email");
		assert.equal(await errCode(await handleVerifyArtCollection(post({ email: EMAIL }), env)), "otp_required");
	});

	it("owner sees owned (non-revoked) items; no HD bucket → downloads empty; normalized email; single use", async () => {
		const { env, otpKv, sanctuaryKv } = baseEnv();
		sanctuaryKv.memory.set("art-collection:" + EMAIL, artRec({
			"celadon-taotie-gu": { ownedAt: "2026-03-01T00:00:00Z", receiptId: "cs_a1" },
			"celadon-taotie-zun": { ownedAt: "2026-03-01T00:00:00Z", receiptId: "cs_a2", revokedAt: "2026-03-05T00:00:00Z" },
		}));
		const code = await issue(otpKv, "art-collection");
		const res = await handleVerifyArtCollection(post({ email: " Owner@example.com", code }), env);
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.signedIn, true);
		assert.equal(body.email, EMAIL);
		assert.deepEqual(Object.keys(body.items).sort(), ["celadon-taotie-gu", "celadon-taotie-zun"]);
		assert.deepEqual(body.downloads, []);
		assert.equal((await handleVerifyArtCollection(post({ email: EMAIL, code }), env)).status, 401);
	});

	it("HD bucket bound: issues download links only for non-revoked owned pieces", async () => {
		const { env, otpKv, sanctuaryKv } = baseEnv({ ART_COLLECTION_HD: {} });
		sanctuaryKv.memory.set("art-collection:" + EMAIL, artRec({
			"celadon-taotie-gu": { ownedAt: "2026-03-01T00:00:00Z", receiptId: "cs_a1" },
			"celadon-taotie-zun": { ownedAt: "2026-03-01T00:00:00Z", receiptId: "cs_a2", revokedAt: "2026-03-05T00:00:00Z" },
		}));
		const code = await issue(otpKv, "art-collection");
		const body = await readJson(await handleVerifyArtCollection(post({ email: EMAIL, code }), env));
		assert.equal(body.downloads.length, 1);
		assert.equal(body.downloads[0].artId, "celadon-taotie-gu");
		assert.equal(body.downloads[0].receiptId, "cs_a1");
		assert.match(body.downloads[0].url, /^\/api\/art-collection-hd\?t=/);
	});

	it("valid code with no purchase / corrupt record → signed in with empty items", async () => {
		const { env, otpKv, sanctuaryKv } = baseEnv({ ART_COLLECTION_HD: {} });
		let code = await issue(otpKv, "art-collection");
		let body = await readJson(await handleVerifyArtCollection(post({ email: EMAIL, code }), env));
		assert.deepEqual(body, { signedIn: true, email: EMAIL, items: {}, downloads: [] });
		sanctuaryKv.memory.set("art-collection:" + OTHER, "{corrupt");
		code = await issue(otpKv, "art-collection", OTHER);
		body = await readJson(await handleVerifyArtCollection(post({ email: OTHER, code }), env));
		assert.deepEqual(body.items, {});
	});

	it("wrong code / companion-addon code → 401", async () => {
		const { env, otpKv } = baseEnv();
		const c = await issue(otpKv, "companion-addon");
		assert.equal((await handleVerifyArtCollection(post({ email: EMAIL, code: c }), env)).status, 401);
		const code = await issue(otpKv, "art-collection");
		const res = await handleVerifyArtCollection(post({ email: EMAIL, code: wrongOf(code) }), env);
		assert.equal(res.status, 401);
		assert.equal(await errCode(res), "invalid_or_expired_code");
	});
});

// ---------------------------------------------------------------- verify-tip
describe("verify-tip route (lookup-only restore)", () => {
	it("503 when TIP_KV missing", async () => {
		const res = await handleVerifyTip(post({ email: EMAIL }), {} as Env);
		assert.equal(res.status, 503);
	});

	it("400 invalid_json / invalid_body / missing_fields / invalid_email", async () => {
		const { env } = baseEnv();
		assert.equal(await errCode(await handleVerifyTip(post("{"), env)), "invalid_json");
		for (const raw of ["null", "[]", "\"x\""]) {
			assert.equal(await errCode(await handleVerifyTip(post(raw), env)), "invalid_body", raw);
		}
		for (const body of [{}, { email: "" }, { email: "   " }, { email: 42 }]) {
			assert.equal(await errCode(await handleVerifyTip(post(body), env)), "missing_fields", JSON.stringify(body));
		}
		assert.equal(await errCode(await handleVerifyTip(post({ email: "not-an-email" }), env)), "invalid_email");
	});

	it("unknown email or corrupt tip record → tipped:false", async () => {
		const { env, tipKv } = baseEnv();
		assert.deepEqual(await readJson(await handleVerifyTip(post({ email: EMAIL }), env)), { tipped: false });
		tipKv.memory.set("tip:" + EMAIL, "{corrupt");
		assert.deepEqual(await readJson(await handleVerifyTip(post({ email: EMAIL }), env)), { tipped: false });
	});

	it("tipped email returns count and date (normalized lookup); hd null without HD bucket", async () => {
		const { env, tipKv } = baseEnv();
		tipKv.memory.set("tip:" + EMAIL, tipRec());
		const body = await readJson(await handleVerifyTip(post({ email: "  OWNER@Example.com " }), env));
		assert.deepEqual(body, { tipped: true, tipCount: 2, lastTippedAt: "2026-02-02T00:00:00Z", hd: null });
	});

	it("HD bucket + SANCTUARY_KV bound: issues tea-gift HD grant for cs_ receipt; non-cs receipt → hd null", async () => {
		const { env, tipKv, sanctuaryKv } = baseEnv({ ART_COLLECTION_HD: {} });
		tipKv.memory.set("tip:" + EMAIL, tipRec("cs_t1"));
		let body = await readJson(await handleVerifyTip(post({ email: EMAIL }), env));
		assert.equal(body.tipped, true);
		assert.ok(body.hd && typeof body.hd.url === "string");
		assert.match(body.hd.url, /^\/api\/art-collection-hd\?t=/);
		assert.ok([...sanctuaryKv.memory.keys()].some((k) => k.includes("hd") || k.includes("grant")), "grant stored");

		tipKv.memory.set("tip:" + OTHER, tipRec("legacy_1"));
		body = await readJson(await handleVerifyTip(post({ email: OTHER }), env));
		assert.equal(body.tipped, true);
		assert.equal(body.hd, null);
	});
});

// ---------------------------------------------------------------- restore request-otp gaps
describe("restore request-otp route (companion-addon / art-collection / mail gaps)", () => {
	const mailEnv = { RESEND_API_KEY: "re_x", RESEND_FROM: "Yin <yin@example.com>" };

	it("503 when SANCTUARY_KV missing for companion-addon and art-collection purposes", async () => {
		const { env } = baseEnv();
		const { ctx } = mockCtx();
		for (const purpose of ["companion-addon", "art-collection"]) {
			const res = await handleRequestRestoreOtp(post({ email: EMAIL, purpose }), { ...env, SANCTUARY_KV: undefined } as Env, ctx);
			assert.equal(res.status, 503, purpose);
		}
	});

	it("entitled companion-addon email gets a purpose-scoped code by mail", async () => {
		const { env, otpKv, sanctuaryKv } = baseEnv(mailEnv);
		sanctuaryKv.memory.set("companion-addon:" + EMAIL, JSON.stringify({ unlocked: true, unlockedAt: "2026-01-01T00:00:00Z", receiptId: "cs_c1", itemId: "companion.addon.lifetime" }));
		const mail = stubResend();
		const { ctx, drain } = mockCtx();
		try {
			const res = await handleRequestRestoreOtp(post({ email: "OWNER@example.com", purpose: "companion-addon" }), env, ctx);
			await drain();
			assert.deepEqual(await readJson(res), { ok: true });
			assert.equal(mail.sent.length, 1);
			assert.equal(String(mail.sent[0].to).toLowerCase(), EMAIL);
			assert.match(mail.sent[0].text, /\b\d{6}\b/);
			assert.equal(otpKv.memory.has(restoreOtpKey("companion-addon", EMAIL)), true);
			assert.equal(otpKv.memory.has(restoreOtpKey("sanctuary", EMAIL)), false);
		} finally {
			mail.restore();
		}
	});

	it("art-collection: owned piece → OTP; only revoked pieces → no OTP, same { ok: true }", async () => {
		const { env, otpKv, sanctuaryKv } = baseEnv(mailEnv);
		sanctuaryKv.memory.set("art-collection:" + EMAIL, artRec({ "celadon-taotie-gu": { ownedAt: "2026-03-01T00:00:00Z", receiptId: "cs_a1" } }));
		sanctuaryKv.memory.set("art-collection:" + OTHER, artRec({ "celadon-taotie-gu": { ownedAt: "2026-03-01T00:00:00Z", receiptId: "cs_a1", revokedAt: "2026-03-02T00:00:00Z" } }));
		const mail = stubResend();
		try {
			const a = mockCtx();
			assert.deepEqual(await readJson(await handleRequestRestoreOtp(post({ email: EMAIL, purpose: "art-collection" }), env, a.ctx)), { ok: true });
			await a.drain();
			const b = mockCtx();
			assert.deepEqual(await readJson(await handleRequestRestoreOtp(post({ email: OTHER, purpose: "art-collection" }), env, b.ctx)), { ok: true });
			await b.drain();
			assert.equal(otpKv.memory.has(restoreOtpKey("art-collection", EMAIL)), true);
			assert.equal(otpKv.memory.has(restoreOtpKey("art-collection", OTHER)), false);
			assert.equal(mail.sent.length, 1);
		} finally {
			mail.restore();
		}
	});

	it("cooldown re-request for entitled email still { ok: true } and sends no second mail", async () => {
		const { env, sanctuaryKv } = baseEnv(mailEnv);
		sanctuaryKv.memory.set("sanctuary:" + EMAIL, sanctuaryRec());
		const mail = stubResend();
		try {
			for (let i = 0; i < 2; i++) {
				const a = mockCtx();
				const res = await handleRequestRestoreOtp(post({ email: EMAIL, purpose: "sanctuary" }), env, a.ctx);
				await a.drain();
				assert.deepEqual(await readJson(res), { ok: true });
			}
			assert.equal(mail.sent.length, 1);
		} finally {
			mail.restore();
		}
	});

	it("mail config missing: OTP still stored, response { ok: true }, nothing sent", async () => {
		const { env, otpKv, sanctuaryKv } = baseEnv();
		sanctuaryKv.memory.set("sanctuary:" + EMAIL, sanctuaryRec());
		const mail = stubResend();
		const { ctx, drain } = mockCtx();
		try {
			const res = await handleRequestRestoreOtp(post({ email: EMAIL, purpose: "sanctuary" }), env, ctx);
			await drain();
			assert.deepEqual(await readJson(res), { ok: true });
			assert.equal(otpKv.memory.has(restoreOtpKey("sanctuary", EMAIL)), true);
			assert.equal(mail.sent.length, 0);
		} finally {
			mail.restore();
		}
	});
});

// ---------------------------------------------------------------- practice-backup request-otp gaps
describe("practice-backup request-otp route (mail gaps)", () => {
	it("mail config missing: OTP stored under practice-backup purpose, { ok: true }", async () => {
		const { env, otpKv } = baseEnv();
		const mail = stubResend();
		const { ctx, drain } = mockCtx();
		try {
			const res = await handleRequestPracticeBackupOtp(post({ email: EMAIL }), env, ctx);
			await drain();
			assert.deepEqual(await readJson(res), { ok: true });
			assert.equal(otpKv.memory.has(restoreOtpKey("practice-backup", EMAIL)), true);
			assert.equal(mail.sent.length, 0);
		} finally {
			mail.restore();
		}
	});

	it("Resend rejection is swallowed: still { ok: true }, code not echoed", async () => {
		const { env } = baseEnv({ RESEND_API_KEY: "re_x", RESEND_FROM: "yin@example.com" });
		const mail = stubResend(500);
		const { ctx, drain } = mockCtx();
		try {
			const res = await handleRequestPracticeBackupOtp(post({ email: EMAIL }), env, ctx);
			await drain();
			assert.equal(res.status, 200);
			assert.deepEqual(await readJson(res), { ok: true });
			assert.equal(mail.sent.length, 1);
		} finally {
			mail.restore();
		}
	});
});

// ---------------------------------------------------------------- router-level contracts
describe("worker router: method / preflight / rate limit / disabled gate for target paths", () => {
	const PATHS = [
		"/api/membership-entitlement",
		"/api/restore/request-otp",
		"/api/practice-backup/request-otp",
		"/api/verify-membership",
		"/api/verify-sanctuary",
		"/api/verify-companion-addon",
		"/api/verify-art-collection",
		"/api/verify-tip",
		"/api/practice-backup/verify",
		"/api/practice-backup/get",
		"/api/practice-backup/put",
		"/api/practice-backup/delete",
	];
	let ipSeq = 0;
	const ip = () => "10.77." + Math.floor(++ipSeq / 250) + "." + (ipSeq % 250);
	function req(path: string, method: string, clientIp: string, body?: unknown) {
		return new Request("https://api.example.com" + path, {
			method,
			headers: { "content-type": "application/json", "cf-connecting-ip": clientIp, origin: "https://example.com" },
			body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body ?? {})) : undefined,
		});
	}

	it("GET → 405 method_not_allowed on all 12 paths", async () => {
		const { env } = baseEnv();
		const { ctx } = mockCtx();
		for (const p of PATHS) {
			const res = await worker.fetch(req(p, "GET", ip()), env, ctx);
			assert.equal(res.status, 405, p);
			assert.equal(await errCode(res), "method_not_allowed", p);
		}
	});

	it("OPTIONS preflight is answered (not 404/405) on all 12 paths", async () => {
		const { env } = baseEnv();
		const { ctx } = mockCtx();
		for (const p of PATHS) {
			const res = await worker.fetch(req(p, "OPTIONS", ip()), env, ctx);
			assert.ok(res.status >= 200 && res.status < 300, p + " " + res.status);
		}
	});

	it("POST reaches the handler (route-level 400 on bad JSON) on all 12 paths", async () => {
		const { env } = baseEnv();
		const { ctx } = mockCtx();
		for (const p of PATHS) {
			const res = await worker.fetch(req(p, "POST", ip(), "{bad"), env, ctx);
			assert.equal(res.status, 400, p);
			assert.equal(await errCode(res), "invalid_json", p);
		}
	});

	it("verify / entitlement paths: 11th POST from same IP within a minute → 429", async () => {
		const { env } = baseEnv();
		const { ctx } = mockCtx();
		for (const p of ["/api/verify-membership", "/api/verify-sanctuary", "/api/verify-companion-addon", "/api/verify-art-collection", "/api/verify-tip", "/api/membership-entitlement", "/api/practice-backup/verify"]) {
			const clientIp = ip();
			for (let i = 0; i < 10; i++) {
				const res = await worker.fetch(req(p, "POST", clientIp, "{bad"), env, ctx);
				assert.equal(res.status, 400, p + " #" + i);
			}
			const limited = await worker.fetch(req(p, "POST", clientIp, "{bad"), env, ctx);
			assert.equal(limited.status, 429, p);
			const other = await worker.fetch(req(p, "POST", ip(), "{bad"), env, ctx);
			assert.equal(other.status, 400, p + " other IP unaffected");
		}
	});

	it("OTP request paths: 6th POST from same IP within a minute → 429", async () => {
		const { env } = baseEnv();
		const { ctx } = mockCtx();
		for (const p of ["/api/restore/request-otp", "/api/practice-backup/request-otp"]) {
			const clientIp = ip();
			for (let i = 0; i < 5; i++) {
				assert.equal((await worker.fetch(req(p, "POST", clientIp, "{bad"), env, ctx)).status, 400, p);
			}
			assert.equal((await worker.fetch(req(p, "POST", clientIp, "{bad"), env, ctx)).status, 429, p);
		}
	});

	it("practice-backup paths return 410 when PRACTICE_BACKUP_WRITES_DISABLED=true", async () => {
		const { env } = baseEnv({ PRACTICE_BACKUP_WRITES_DISABLED: "true" });
		const { ctx } = mockCtx();
		for (const p of PATHS.filter((x) => x.startsWith("/api/practice-backup/"))) {
			const res = await worker.fetch(req(p, "POST", ip(), { email: EMAIL }), env, ctx);
			assert.equal(res.status, 410, p);
		}
		const restore = await worker.fetch(req("/api/restore/request-otp", "POST", ip(), { email: EMAIL, purpose: "sanctuary" }), env, ctx);
		assert.equal(restore.status, 200, "restore OTP not gated by backup flag");
	});
});
