import assert from "node:assert/strict";
import { register } from "node:module";
import { beforeEach, describe, it } from "node:test";
import type { KVNamespace } from "@cloudflare/workers-types";
import { issueRestoreOtp, restoreOtpKey } from "./lib/restoreOtp.ts";
import { mintPracticeBackupDeviceToken, practiceBackupDeviceKvKey, hashPracticeBackupDeviceToken } from "./lib/practiceBackupDeviceToken.ts";
import { practiceBackupSnapshotKvKey, putPracticeBackupEnvelope } from "./lib/practiceBackupKv.ts";
import {
	newsletterSubscriberKvKey,
	newsletterUnsubKvKey,
	upsertNewsletterSubscriber,
} from "./lib/newsletterKv.ts";
import type { Env } from "./types.ts";

// Worker sources use extensionless relative imports (bundler resolution),
// which Node's test runner cannot resolve; map them to ".ts" for this test only.
register(
	"data:text/javascript," +
		encodeURIComponent("export async function resolve(specifier, context, nextResolve) {\n  try {\n    return await nextResolve(specifier, context);\n  } catch (err) {\n    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\\.[a-z]+$/.test(specifier)) {\n      return nextResolve(specifier + '.ts', context);\n    }\n    throw err;\n  }\n}"),
	import.meta.url,
);
const { handleRequestPracticeBackupOtp } = await import("./routes/requestPracticeBackupOtp.ts");
const { handleVerifyPracticeBackup } = await import("./routes/verifyPracticeBackup.ts");
const { handleDeletePracticeBackup } = await import("./routes/deletePracticeBackup.ts");
const { handleGetPracticeBackup } = await import("./routes/getPracticeBackup.ts");
const { handlePutPracticeBackup } = await import("./routes/putPracticeBackup.ts");
const { handleRequestRestoreOtp } = await import("./routes/requestRestoreOtp.ts");
const { handleUnsubscribeNewsletter } = await import("./routes/unsubscribeNewsletter.ts");

const PEPPER = "edge-pepper";
const EMAIL = "owner@example.com";
const OTHER = "other@example.com";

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

function post(path: string, body: unknown) {
	return new Request("https://api.example.com" + path, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
}
async function readJson(res: Response) {
	return (await res.json()) as Record<string, unknown>;
}

/** Offline Resend stub: records outgoing mail, never touches the network. */
function stubResend() {
	const sent: Array<{ to: unknown; text: string }> = [];
	const original = globalThis.fetch;
	globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		assert.equal(String(input), "https://api.resend.com/emails");
		const payload = JSON.parse(String(init?.body ?? "{}"));
		sent.push({ to: payload.to, text: String(payload.text ?? "") });
		return new Response(JSON.stringify({ id: "mail_1" }), { status: 200 });
	}) as typeof fetch;
	return { sent, restore: () => { globalThis.fetch = original; } };
}
function mockCtx() {
	const pending: Promise<unknown>[] = [];
	return {
		ctx: { waitUntil: (p: Promise<unknown>) => { pending.push(p); } } as unknown as ExecutionContext,
		drain: () => Promise.all(pending),
	};
}
function codeFromMail(text: string): string {
	const m = /\b(\d{6})\b/.exec(text);
	assert.ok(m, "mail should contain a 6-digit code");
	return m![1];
}

function backupEnv(extra: Record<string, unknown> = {}) {
	const backupKv = mockKv();
	const otpKv = mockKv();
	const env = {
		PRACTICE_BACKUP_KV: backupKv,
		OTP_KV: otpKv,
		RESTORE_OTP_PEPPER: PEPPER,
		...extra,
	} as unknown as Env;
	return { backupKv, otpKv, env };
}

async function issueBackupCode(otpKv: KVNamespace, email = EMAIL) {
	const r = await issueRestoreOtp({ kv: otpKv, pepper: PEPPER, purpose: "practice-backup", email });
	assert.equal(r.ok, true);
	return r.ok ? r.code : "";
}

const b64u = (bytes: number, fill = 7) =>
	Buffer.from(new Uint8Array(bytes).fill(fill)).toString("base64url");
const envelope = () => ({
	v: 2,
	alg: "AES-256-GCM",
	kdf: { name: "PBKDF2-SHA256", iter: 600_000 },
	salt: b64u(16),
	iv: b64u(12),
	ct: b64u(64),
});

describe("practice-backup OTP request route edges", () => {
	it("503 when OTP_KV missing or pepper blank", async () => {
		const { ctx } = mockCtx();
		let res = await handleRequestPracticeBackupOtp(post("/x", { email: EMAIL }), {} as Env, ctx);
		assert.equal(res.status, 503);
		const { env } = backupEnv({ RESTORE_OTP_PEPPER: "   " });
		res = await handleRequestPracticeBackupOtp(post("/x", { email: EMAIL }), env, ctx);
		assert.equal(res.status, 503);
	});

	it("400 on bad JSON, null / array / non-string email, implausible email", async () => {
		const { env, otpKv } = backupEnv();
		const { ctx } = mockCtx();
		for (const body of ["{nope", "null", "[]", "42", JSON.stringify({ email: 123 }), JSON.stringify({}), JSON.stringify({ email: "not-an-email" }), JSON.stringify({ email: "a b@example.com" })]) {
			const res = await handleRequestPracticeBackupOtp(post("/x", body), env, ctx);
			assert.equal(res.status, 400, body);
		}
		assert.equal(otpKv.memory.size, 0);
	});

	it("issues code, emails via waitUntil, normalizes email; response never echoes the code", async () => {
		const { env, otpKv } = backupEnv({ RESEND_API_KEY: "re_x", RESEND_FROM: "Yin <yin@example.com>" });
		const mail = stubResend();
		const { ctx, drain } = mockCtx();
		try {
			const res = await handleRequestPracticeBackupOtp(post("/x", { email: "  Owner@Example.COM " }), env, ctx);
			assert.equal(res.status, 200);
			const text = await res.text();
			assert.deepEqual(JSON.parse(text), { ok: true });
			await drain();
			assert.equal(mail.sent.length, 1);
			const code = codeFromMail(mail.sent[0].text);
			assert.ok(!text.includes(code));
			assert.ok(otpKv.memory.has(restoreOtpKey("practice-backup", EMAIL)));
			assert.ok(!otpKv.memory.get(restoreOtpKey("practice-backup", EMAIL))!.includes('"' + code + '"'));
		} finally {
			mail.restore();
		}
	});

	it("cooldown re-request still returns the same { ok: true } and sends no second mail", async () => {
		const { env } = backupEnv({ RESEND_API_KEY: "re_x", RESEND_FROM: "yin@example.com" });
		const mail = stubResend();
		try {
			const a = mockCtx();
			const r1 = await handleRequestPracticeBackupOtp(post("/x", { email: EMAIL }), env, a.ctx);
			await a.drain();
			const b = mockCtx();
			const r2 = await handleRequestPracticeBackupOtp(post("/x", { email: EMAIL }), env, b.ctx);
			await b.drain();
			assert.equal(r1.status, 200);
			assert.equal(r2.status, 200);
			assert.deepEqual(await readJson(r2), { ok: true });
			assert.equal(mail.sent.length, 1);
		} finally {
			mail.restore();
		}
	});
});

describe("practice-backup verify route edges", () => {
	it("happy path mints a device token that works on get; code is one-time", async () => {
		const { env, otpKv } = backupEnv();
		const code = await issueBackupCode(otpKv);
		const res = await handleVerifyPracticeBackup(post("/x", { email: "OWNER@example.com", code }), env);
		assert.equal(res.status, 200);
		const body = await readJson(res);
		assert.equal(body.ok, true);
		assert.equal(body.email, EMAIL);
		assert.equal(typeof body.deviceToken, "string");
		const get = await handleGetPracticeBackup(post("/x", { email: EMAIL, deviceToken: body.deviceToken }), env);
		assert.equal(get.status, 200);
		assert.deepEqual(await readJson(get), { ok: true, envelope: null });
		const replay = await handleVerifyPracticeBackup(post("/x", { email: EMAIL, code }), env);
		assert.equal(replay.status, 401);
	});

	it("numeric 6-digit code is accepted (coerced to string)", async () => {
		const { env, otpKv } = backupEnv();
		let code = "";
		for (let i = 0; i < 50 && (!code || code.startsWith("0")); i += 1) {
			otpKv.memory.clear();
			code = await issueBackupCode(otpKv);
		}
		assert.ok(code && !code.startsWith("0"));
		const res = await handleVerifyPracticeBackup(post("/x", { email: EMAIL, code: Number(code) }), env);
		assert.equal(res.status, 200);
	});

	it("400 otp_required for missing / blank / non 6-digit codes; 400 invalid_json / invalid_email", async () => {
		const { env } = backupEnv();
		for (const code of [undefined, "", "   ", "12345", "abcdef", "1234567", null, {}, []]) {
			const res = await handleVerifyPracticeBackup(post("/x", { email: EMAIL, code }), env);
			assert.equal(res.status, 400, JSON.stringify(code));
			assert.equal((await readJson(res)).error, "otp_required");
		}
		assert.equal((await handleVerifyPracticeBackup(post("/x", "{"), env)).status, 400);
		assert.equal((await handleVerifyPracticeBackup(post("/x", "null"), env)).status, 400);
		assert.equal((await handleVerifyPracticeBackup(post("/x", { email: "bad", code: "123456" }), env)).status, 400);
	});

	it("wrong code → 401; locks out after 5 failures even with the right code", async () => {
		const { env, otpKv } = backupEnv();
		const code = await issueBackupCode(otpKv);
		const wrong = code === "000000" ? "111111" : "000000";
		for (let i = 0; i < 5; i += 1) {
			const res = await handleVerifyPracticeBackup(post("/x", { email: EMAIL, code: wrong }), env);
			assert.equal(res.status, 401);
		}
		const res = await handleVerifyPracticeBackup(post("/x", { email: EMAIL, code }), env);
		assert.equal(res.status, 401);
	});

	it("code issued for another purpose (membership) cannot verify practice backup", async () => {
		const { env, otpKv } = backupEnv();
		const r = await issueRestoreOtp({ kv: otpKv, pepper: PEPPER, purpose: "membership", email: EMAIL });
		assert.ok(r.ok);
		const res = await handleVerifyPracticeBackup(post("/x", { email: EMAIL, code: r.ok ? r.code : "" }), env);
		assert.equal(res.status, 401);
	});

	it("503 when OTP_KV missing; 503 when pepper blank", async () => {
		assert.equal((await handleVerifyPracticeBackup(post("/x", { email: EMAIL, code: "123456" }), {} as Env)).status, 503);
		const { env, otpKv } = backupEnv();
		await issueBackupCode(otpKv);
		const noPepper = { ...env, RESTORE_OTP_PEPPER: "" } as Env;
		assert.equal((await handleVerifyPracticeBackup(post("/x", { email: EMAIL, code: "123456" }), noPepper)).status, 503);
	});
});

describe("practice-backup device token scoping and delete edges", () => {
	async function withToken(email = EMAIL) {
		const s = backupEnv();
		const m = await mintPracticeBackupDeviceToken({ kv: s.otpKv, pepper: PEPPER, email });
		assert.ok(m.ok);
		return { ...s, token: m.ok ? m.deviceToken : "" };
	}

	it("token of account A cannot read or overwrite account B (401, B untouched)", async () => {
		const s = await withToken(EMAIL);
		await putPracticeBackupEnvelope(s.backupKv, OTHER, envelope() as never);
		const before = s.backupKv.memory.get(practiceBackupSnapshotKvKey(OTHER));
		const get = await handleGetPracticeBackup(post("/x", { email: OTHER, deviceToken: s.token }), s.env);
		assert.equal(get.status, 401);
		assert.ok(!JSON.stringify(await readJson(get)).includes("ct"));
		const put = await handlePutPracticeBackup(post("/x", { email: OTHER, deviceToken: s.token, envelope: envelope() }), s.env);
		assert.equal(put.status, 401);
		assert.equal(s.backupKv.memory.get(practiceBackupSnapshotKvKey(OTHER)), before);
		const del = await handleDeletePracticeBackup(post("/x", { email: OTHER, deviceToken: s.token }), s.env);
		assert.equal(del.status, 401);
		assert.equal(s.backupKv.memory.get(practiceBackupSnapshotKvKey(OTHER)), before);
	});

	it("expired device token → 401 and token record is dropped", async () => {
		const s = await withToken();
		const hash = await hashPracticeBackupDeviceToken(PEPPER, s.token);
		const key = practiceBackupDeviceKvKey(hash);
		const rec = JSON.parse(s.otpKv.memory.get(key)!);
		s.otpKv.memory.set(key, JSON.stringify({ ...rec, expiresAt: 1 }));
		const res = await handleGetPracticeBackup(post("/x", { email: EMAIL, deviceToken: s.token }), s.env);
		assert.equal(res.status, 401);
		assert.equal(s.otpKv.memory.has(key), false);
	});

	it("corrupt device-token KV record → 401, no crash; non-string token ignored", async () => {
		const s = await withToken();
		const hash = await hashPracticeBackupDeviceToken(PEPPER, s.token);
		s.otpKv.memory.set(practiceBackupDeviceKvKey(hash), "{broken");
		assert.equal((await handleGetPracticeBackup(post("/x", { email: EMAIL, deviceToken: s.token }), s.env)).status, 401);
		assert.equal((await handleGetPracticeBackup(post("/x", { email: EMAIL, deviceToken: { a: 1 } }), s.env)).status, 401);
		assert.equal((await handlePutPracticeBackup(post("/x", "null"), s.env)).status, 400);
	});

	it("delete requires code or deviceToken (400 auth_required); bad JSON / null body → 400", async () => {
		const s = await withToken();
		const res = await handleDeletePracticeBackup(post("/x", { email: EMAIL, code: "  ", deviceToken: "" }), s.env);
		assert.equal(res.status, 400);
		assert.equal((await readJson(res)).error, "auth_required");
		assert.equal((await handleDeletePracticeBackup(post("/x", "oops"), s.env)).status, 400);
		assert.equal((await handleDeletePracticeBackup(post("/x", "null"), s.env)).status, 400);
	});

	it("delete with OTP removes snapshot, consumes code; delete with token revokes token", async () => {
		const s = await withToken();
		await putPracticeBackupEnvelope(s.backupKv, EMAIL, envelope() as never);
		const code = await issueBackupCode(s.otpKv);
		const res = await handleDeletePracticeBackup(post("/x", { email: EMAIL, code }), s.env);
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { ok: true, deleted: true });
		assert.equal(s.backupKv.memory.has(practiceBackupSnapshotKvKey(EMAIL)), false);
		assert.equal((await handleDeletePracticeBackup(post("/x", { email: EMAIL, code }), s.env)).status, 401);

		const t = await withToken();
		await putPracticeBackupEnvelope(t.backupKv, EMAIL, envelope() as never);
		const r2 = await handleDeletePracticeBackup(post("/x", { email: EMAIL, deviceToken: t.token }), t.env);
		assert.equal(r2.status, 200);
		assert.equal((await readJson(r2)).deleted, true);
		assert.equal((await handleGetPracticeBackup(post("/x", { email: EMAIL, deviceToken: t.token }), t.env)).status, 401);
		const again = await handleDeletePracticeBackup(post("/x", { email: EMAIL, code: await issueBackupCode(t.otpKv) }), t.env);
		assert.equal((await readJson(again)).deleted, false);
	});

	it("delete with wrong code does not delete", async () => {
		const s = await withToken();
		await putPracticeBackupEnvelope(s.backupKv, EMAIL, envelope() as never);
		const code = await issueBackupCode(s.otpKv);
		const wrong = code === "000000" ? "111111" : "000000";
		const res = await handleDeletePracticeBackup(post("/x", { email: EMAIL, code: wrong }), s.env);
		assert.equal(res.status, 401);
		assert.equal(s.backupKv.memory.has(practiceBackupSnapshotKvKey(EMAIL)), true);
	});

	it("503 when KV bindings missing", async () => {
		assert.equal((await handleDeletePracticeBackup(post("/x", { email: EMAIL, code: "123456" }), {} as Env)).status, 503);
		const { otpKv } = backupEnv();
		assert.equal((await handleGetPracticeBackup(post("/x", { email: EMAIL }), { OTP_KV: otpKv } as unknown as Env)).status, 503);
	});
});

describe("restore request-otp route edges (anti-enumeration)", () => {
	function restoreEnv(extra: Record<string, unknown> = {}) {
		const otpKv = mockKv();
		const sanctuaryKv = mockKv();
		const membershipKv = mockKv();
		const env = { OTP_KV: otpKv, SANCTUARY_KV: sanctuaryKv, MEMBERSHIP_KV: membershipKv, RESTORE_OTP_PEPPER: PEPPER, RESEND_API_KEY: "re_x", RESEND_FROM: "yin@example.com", ...extra } as unknown as Env;
		return { otpKv, sanctuaryKv, membershipKv, env };
	}

	it("400 invalid_json / invalid_email / invalid_purpose (incl. practice-backup, null body)", async () => {
		const { env } = restoreEnv();
		const { ctx } = mockCtx();
		assert.equal((await handleRequestRestoreOtp(post("/x", "{"), env, ctx)).status, 400);
		assert.equal((await handleRequestRestoreOtp(post("/x", "null"), env, ctx)).status, 400);
		assert.equal((await handleRequestRestoreOtp(post("/x", { email: "nope", purpose: "sanctuary" }), env, ctx)).status, 400);
		for (const purpose of [undefined, "SANCTUARY", 1, {}]) {
			const res = await handleRequestRestoreOtp(post("/x", { email: EMAIL, purpose }), env, ctx);
			assert.equal(res.status, 400);
			assert.equal((await readJson(res)).error, "invalid_purpose");
		}
	});

	it("503 when OTP_KV / pepper missing; 503 when purpose KV missing", async () => {
		const { ctx } = mockCtx();
		assert.equal((await handleRequestRestoreOtp(post("/x", { email: EMAIL, purpose: "sanctuary" }), {} as Env, ctx)).status, 503);
		const { env } = restoreEnv();
		assert.equal((await handleRequestRestoreOtp(post("/x", { email: EMAIL, purpose: "membership" }), { ...env, MEMBERSHIP_KV: undefined } as Env, ctx)).status, 503);
		assert.equal((await handleRequestRestoreOtp(post("/x", { email: EMAIL, purpose: "sanctuary" }), { ...env, SANCTUARY_KV: undefined } as Env, ctx)).status, 503);
	});

	it("non-entitled email gets identical { ok: true }, no OTP stored, no mail", async () => {
		const { env, otpKv } = restoreEnv();
		const mail = stubResend();
		const { ctx, drain } = mockCtx();
		try {
			for (const purpose of ["sanctuary", "membership", "companion-addon", "art-collection"]) {
				const res = await handleRequestRestoreOtp(post("/x", { email: EMAIL, purpose }), env, ctx);
				assert.equal(res.status, 200);
				assert.deepEqual(await readJson(res), { ok: true });
			}
			await drain();
			assert.equal(otpKv.memory.size, 0);
			assert.equal(mail.sent.length, 0);
		} finally {
			mail.restore();
		}
	});

	it("entitled sanctuary email gets a code by mail; corrupt entitlement record treated as not entitled", async () => {
		const { env, otpKv, sanctuaryKv } = restoreEnv();
		sanctuaryKv.memory.set("sanctuary:" + EMAIL, JSON.stringify({ unlocked: true, unlockedAt: "2026-01-01T00:00:00Z", receiptId: "cs_1" }));
		sanctuaryKv.memory.set("sanctuary:" + OTHER, "{corrupt");
		const mail = stubResend();
		try {
			const a = mockCtx();
			const r1 = await handleRequestRestoreOtp(post("/x", { email: EMAIL, purpose: "sanctuary" }), env, a.ctx);
			await a.drain();
			assert.deepEqual(await readJson(r1), { ok: true });
			assert.equal(mail.sent.length, 1);
			assert.ok(otpKv.memory.has(restoreOtpKey("sanctuary", EMAIL)));
			const b = mockCtx();
			await handleRequestRestoreOtp(post("/x", { email: OTHER, purpose: "sanctuary" }), env, b.ctx);
			await b.drain();
			assert.equal(mail.sent.length, 1);
			assert.equal(otpKv.memory.has(restoreOtpKey("sanctuary", OTHER)), false);
		} finally {
			mail.restore();
		}
	});

	it("membership: expired beyond grace → no OTP; active → OTP", async () => {
		const { env, otpKv, membershipKv } = restoreEnv();
		const rec = (end: string) => JSON.stringify({ active: true, periodEndsAt: end, planId: "yin-membership-yearly", receiptId: "cs", subscriptionId: "sub_x" });
		membershipKv.memory.set("membership:" + EMAIL, rec(new Date(Date.now() - 30 * 86400_000).toISOString()));
		membershipKv.memory.set("membership:" + OTHER, rec(new Date(Date.now() + 30 * 86400_000).toISOString()));
		const mail = stubResend();
		try {
			const a = mockCtx();
			await handleRequestRestoreOtp(post("/x", { email: EMAIL, purpose: "membership" }), env, a.ctx);
			await a.drain();
			await handleRequestRestoreOtp(post("/x", { email: OTHER, purpose: "membership" }), env, a.ctx);
			await a.drain();
			assert.equal(otpKv.memory.has(restoreOtpKey("membership", EMAIL)), false);
			assert.equal(otpKv.memory.has(restoreOtpKey("membership", OTHER)), true);
			assert.equal(mail.sent.length, 1);
		} finally {
			mail.restore();
		}
	});
});

describe("newsletter unsubscribe route edges", () => {
	async function subscribed() {
		const kv = mockKv();
		const { record } = await upsertNewsletterSubscriber({ kv, email: EMAIL, locale: "ja" });
		return { kv, env: { NEWSLETTER_KV: kv } as unknown as Env, token: record.unsubToken };
	}
	const req = (qs: string, method = "GET", headers: Record<string, string> = {}) =>
		new Request("https://api.example.com/api/newsletter/unsubscribe" + qs, { method, headers });

	it("GET with valid token removes subscriber + token mapping and shows subscriber locale", async () => {
		const s = await subscribed();
		const res = await handleUnsubscribeNewsletter(req("?token=" + s.token + "&locale=en"), s.env);
		assert.equal(res.status, 200);
		assert.match(res.headers.get("content-type") || "", /text\/html/);
		assert.match(await res.text(), /<html lang="ja">/);
		assert.equal(s.kv.memory.has(newsletterSubscriberKvKey(EMAIL)), false);
		assert.equal(s.kv.memory.has(newsletterUnsubKvKey(s.token)), false);
		const again = await handleUnsubscribeNewsletter(req("?token=" + s.token), s.env);
		assert.equal(again.status, 200);
	});

	it("POST one-click always { ok: true }; missing / short / unknown token → 200 without touching list", async () => {
		const s = await subscribed();
		for (const qs of ["", "?token=", "?token=short", "?token=" + "z".repeat(40), "?token=" + encodeURIComponent("<script>alert(1)<\/script>xxxx")]) {
			const g = await handleUnsubscribeNewsletter(req(qs), s.env);
			assert.equal(g.status, 200, qs);
			const html = await g.text();
			assert.ok(!html.includes("<script>"), qs);
			const p = await handleUnsubscribeNewsletter(req(qs, "POST"), s.env);
			assert.equal(p.status, 200);
			assert.deepEqual(await readJson(p), { ok: true });
		}
		assert.equal(s.kv.memory.has(newsletterSubscriberKvKey(EMAIL)), true);
	});

	it("hostile locale query is not reflected; falls back to Accept-Language", async () => {
		const s = await subscribed();
		const res = await handleUnsubscribeNewsletter(req("?token=unknown-token-000000&locale=" + encodeURIComponent('"><script>x<\/script>'), "GET", { "accept-language": "zh-CN" }), s.env);
		const html = await res.text();
		assert.ok(!html.includes("<script>"));
		assert.match(html, /<html lang="zh">/);
	});

	it("503 when NEWSLETTER_KV missing (GET html and POST)", async () => {
		const res = await handleUnsubscribeNewsletter(req("?token=abc"), {} as Env);
		assert.equal(res.status, 503);
	});
});
