/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Practice Backup cloud routes + backup OTP resilience guard (offline).
 *
 * Locks:
 * - KV read/write/delete failures on request-otp / verify / get / put / delete
 *   return controlled 503 storage_unavailable without echoing KV keys, emails,
 *   tokens or internal error text.
 * - verify: the device token is minted BEFORE the one-time code is consumed, so a
 *   KV fault while minting leaves a valid code usable.
 * - delete (code path): the snapshot is deleted BEFORE the one-time code is
 *   consumed, so a KV fault while deleting leaves a valid code usable.
 * - request-otp: Resend failure log carries purpose only (no upstream detail).
 * - Existing contracts: non-object JSON → 400, bad token → 401, corrupt stored
 *   envelope → envelope null, oversized envelope → 413, leading-zero OTP (#2576).
 *
 * KV is an in-memory Map with optional fault injection; Resend is a stubbed fetch.
 */

import assert from "node:assert/strict";
import { describe, it, afterEach } from "node:test";
import type { KVNamespace } from "@cloudflare/workers-types";
import { register } from "node:module";

register(
	"data:text/javascript," +
		encodeURIComponent(`
      export async function resolve(specifier, context, nextResolve) {
        try { return await nextResolve(specifier, context); }
        catch (err) {
          if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/[.][a-z]+$/i.test(specifier)) {
            return nextResolve(specifier + ".ts", context);
          }
          throw err;
        }
      }
    `),
	import.meta.url,
);

const { handleRequestPracticeBackupOtp } = await import("./requestPracticeBackupOtp.ts");
const { handleVerifyPracticeBackup } = await import("./verifyPracticeBackup.ts");
const { handleGetPracticeBackup } = await import("./getPracticeBackup.ts");
const { handlePutPracticeBackup } = await import("./putPracticeBackup.ts");
const { handleDeletePracticeBackup } = await import("./deletePracticeBackup.ts");
const { issueRestoreOtp, restoreOtpKey } = await import("../lib/restoreOtp.ts");
const { mintPracticeBackupDeviceToken } = await import("../lib/practiceBackupDeviceToken.ts");
const { practiceBackupSnapshotKvKey } = await import("../lib/practiceBackupKv.ts");

const PEPPER = "backup-resilience-pepper";
const EMAIL = "owner@example.com";

type Faults = { get?: boolean; put?: boolean; delete?: boolean; putPrefix?: string };
type MemKv = KVNamespace & { memory: Map<string, string>; faults: Faults };

function mockKv(): MemKv {
	const memory = new Map<string, string>();
	const faults: Faults = {};
	const boom = (op: string, k: string) =>
		new Error(`KV ${op} failed: internal key ${k} for ${EMAIL}`);
	return {
		memory,
		faults,
		put: async (k: string, v: string) => {
			if (faults.put && (!faults.putPrefix || k.startsWith(faults.putPrefix))) throw boom("PUT", k);
			memory.set(k, v);
		},
		get: async (k: string) => {
			if (faults.get) throw boom("GET", k);
			return memory.get(k) ?? null;
		},
		delete: async (k: string) => {
			if (faults.delete) throw boom("DELETE", k);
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

function envOf(otpKv: MemKv, backupKv: MemKv = mockKv(), extra: Record<string, unknown> = {}) {
	return {
		OTP_KV: otpKv,
		PRACTICE_BACKUP_KV: backupKv,
		RESTORE_OTP_PEPPER: PEPPER,
		...extra,
	} as never;
}

async function issueCode(otpKv: MemKv, email = EMAIL): Promise<string> {
	const issued = await issueRestoreOtp({ kv: otpKv, pepper: PEPPER, purpose: "practice-backup", email });
	assert.equal(issued.ok, true);
	return issued.ok ? issued.code : "";
}

async function mintToken(otpKv: MemKv, email = EMAIL): Promise<string> {
	const m = await mintPracticeBackupDeviceToken({ kv: otpKv, pepper: PEPPER, email });
	assert.equal(m.ok, true);
	return m.ok ? m.deviceToken : "";
}

const b64u = (bytes: number, fill = 7) =>
	Buffer.from(new Uint8Array(bytes).fill(fill)).toString("base64url");
function validEnvelope(ctBytes = 64) {
	return {
		v: 2,
		alg: "AES-256-GCM",
		kdf: { name: "PBKDF2-SHA256", iter: 600_000 },
		salt: b64u(16),
		iv: b64u(12),
		ct: b64u(ctBytes),
	};
}

function assertNoLeak(body: Record<string, any>, ...needles: string[]) {
	const text = JSON.stringify(body);
	for (const n of [EMAIL, "internal key", "KV ", "practice-backup:", "restore-otp:", ...needles]) {
		assert.ok(!text.includes(n), `leaked "${n}" in ${text}`);
	}
}

const otpKey = restoreOtpKey("practice-backup", EMAIL);
const realFetch = globalThis.fetch;
const realError = console.error;
afterEach(() => {
	globalThis.fetch = realFetch;
	console.error = realError;
});

describe("practice-backup request-otp resilience", () => {
	it("KV get/put failure → 503 storage_unavailable, no leak", async () => {
		for (const f of [{ get: true }, { put: true }] as Faults[]) {
			const kv = mockKv();
			Object.assign(kv.faults, f);
			const { ctx } = mockCtx();
			const res = await handleRequestPracticeBackupOtp(post({ email: EMAIL }), envOf(kv), ctx);
			assert.equal(res.status, 503);
			const body = await readJson(res);
			assert.equal(body.error, "storage_unavailable");
			assertNoLeak(body);
		}
	});

	it("Resend failure log carries purpose only, never upstream detail or recipient", async () => {
		const kv = mockKv();
		const logs: string[] = [];
		console.error = (...a: unknown[]) => {
			logs.push(a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" "));
		};
		globalThis.fetch = (async () =>
			new Response(JSON.stringify({ message: `Invalid \`to\` field: ${EMAIL}`, name: "validation_error" }), {
				status: 422,
			})) as typeof fetch;
		const { ctx, drain } = mockCtx();
		const res = await handleRequestPracticeBackupOtp(
			post({ email: "  Owner@Example.COM " }),
			envOf(kv, mockKv(), { RESEND_API_KEY: "re_x", RESEND_FROM: "Yin <noreply@example.com>" }),
			ctx,
		);
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { ok: true });
		await drain();
		assert.equal(logs.length, 1);
		assert.ok(logs[0]!.includes("practice-backup"));
		assert.ok(!logs[0]!.includes(EMAIL), logs[0]);
		assert.ok(!logs[0]!.includes("Invalid"), logs[0]);
		assert.ok(kv.memory.has(otpKey));
	});

	it("Resend network rejection is swallowed; still { ok: true }", async () => {
		const kv = mockKv();
		console.error = () => {};
		globalThis.fetch = (async () => {
			throw new TypeError("fetch failed ETIMEDOUT");
		}) as typeof fetch;
		const { ctx, drain } = mockCtx();
		const res = await handleRequestPracticeBackupOtp(
			post({ email: EMAIL }),
			envOf(kv, mockKv(), { RESEND_API_KEY: "re_x", RESEND_FROM: "a@example.com" }),
			ctx,
		);
		assert.equal(res.status, 200);
		await drain();
	});

	it("non-object / malformed JSON bodies keep controlled 400", async () => {
		const kv = mockKv();
		const { ctx } = mockCtx();
		for (const raw of ["null", "[]", "\"str\"", "42", "{"]) {
			const res = await handleRequestPracticeBackupOtp(post(null, raw), envOf(kv), ctx);
			assert.equal(res.status, 400, raw);
			const body = await readJson(res);
			assert.ok(["invalid_email", "invalid_json"].includes(body.error), raw);
		}
	});
});

describe("practice-backup verify resilience", () => {
	it("KV read failure → 503 and the valid code is not consumed", async () => {
		const kv = mockKv();
		const code = await issueCode(kv);
		kv.faults.get = true;
		const res = await handleVerifyPracticeBackup(post({ email: EMAIL, code }), envOf(kv));
		assert.equal(res.status, 503);
		const body = await readJson(res);
		assert.equal(body.error, "storage_unavailable");
		assertNoLeak(body, code);
		kv.faults.get = false;
		assert.ok(kv.memory.has(otpKey));
		const ok = await handleVerifyPracticeBackup(post({ email: EMAIL, code }), envOf(kv));
		assert.equal(ok.status, 200);
	});

	it("KV write failure while minting → 503 and the valid code survives for retry", async () => {
		const kv = mockKv();
		const code = await issueCode(kv);
		kv.faults.put = true;
		kv.faults.putPrefix = "practice-backup-device:";
		const res = await handleVerifyPracticeBackup(post({ email: EMAIL, code }), envOf(kv));
		assert.equal(res.status, 503);
		assertNoLeak(await readJson(res), code);
		assert.ok(kv.memory.has(otpKey), "OTP must survive mint failure");
		kv.faults.put = false;
		const ok = await handleVerifyPracticeBackup(post({ email: EMAIL, code }), envOf(kv));
		assert.equal(ok.status, 200);
		const body = await readJson(ok);
		assert.equal(typeof body.deviceToken, "string");
		assert.ok(!kv.memory.has(otpKey), "OTP consumed after success");
		const again = await handleVerifyPracticeBackup(post({ email: EMAIL, code }), envOf(kv));
		assert.equal(again.status, 401);
	});

	it("wrong code still counts attempts and locks out after 5 failures", async () => {
		const kv = mockKv();
		const code = await issueCode(kv);
		const wrong = code === "000000" ? "111111" : "000000";
		for (let i = 0; i < 5; i++) {
			const r = await handleVerifyPracticeBackup(post({ email: EMAIL, code: wrong }), envOf(kv));
			assert.equal(r.status, 401);
		}
		const locked = await handleVerifyPracticeBackup(post({ email: EMAIL, code }), envOf(kv));
		assert.equal(locked.status, 401);
	});

	it("leading-zero code accepted as string and as JSON number (#2576)", async () => {
		for (const asNumber of [false, true]) {
			const kv = mockKv();
			// Force a stored code of 012345 by rewriting the hash.
			const { hashRestoreOtpCode } = await import("../lib/restoreOtp.ts");
			await issueCode(kv);
			const rec = JSON.parse(kv.memory.get(otpKey)!);
			rec.codeHash = await hashRestoreOtpCode({ pepper: PEPPER, purpose: "practice-backup", email: EMAIL, code: "012345" });
			kv.memory.set(otpKey, JSON.stringify(rec));
			const res = await handleVerifyPracticeBackup(
				post(asNumber ? { email: EMAIL, code: 12345 } : { email: EMAIL, code: "012345" }),
				envOf(kv),
			);
			assert.equal(res.status, 200, String(asNumber));
		}
	});

	it("non-object JSON → controlled 400", async () => {
		const kv = mockKv();
		for (const raw of ["null", "[]", "\"x\""]) {
			const res = await handleVerifyPracticeBackup(post(null, raw), envOf(kv));
			assert.equal(res.status, 400, raw);
		}
		const bad = await handleVerifyPracticeBackup(post(null, "{"), envOf(kv));
		assert.equal((await readJson(bad)).error, "invalid_json");
	});
});

describe("practice-backup get / put resilience", () => {
	it("get: KV failure on token check or envelope read → 503 storage_unavailable", async () => {
		const otpKv = mockKv();
		const backupKv = mockKv();
		const token = await mintToken(otpKv);
		otpKv.faults.get = true;
		let res = await handleGetPracticeBackup(post({ email: EMAIL, deviceToken: token }), envOf(otpKv, backupKv));
		assert.equal(res.status, 503);
		assertNoLeak(await readJson(res), token);
		otpKv.faults.get = false;
		backupKv.faults.get = true;
		res = await handleGetPracticeBackup(post({ email: EMAIL, deviceToken: token }), envOf(otpKv, backupKv));
		assert.equal(res.status, 503);
		assert.equal((await readJson(res)).error, "storage_unavailable");
	});

	it("get: corrupt stored record → envelope null; missing/malformed token → 401", async () => {
		const otpKv = mockKv();
		const backupKv = mockKv();
		const token = await mintToken(otpKv);
		backupKv.memory.set(practiceBackupSnapshotKvKey(EMAIL), "{not json");
		let res = await handleGetPracticeBackup(post({ email: EMAIL, deviceToken: token }), envOf(otpKv, backupKv));
		assert.equal(res.status, 200);
		assert.equal((await readJson(res)).envelope, null);
		for (const deviceToken of [undefined, 42, "", "short", "x".repeat(5000)]) {
			res = await handleGetPracticeBackup(post({ email: EMAIL, deviceToken }), envOf(otpKv, backupKv));
			assert.equal(res.status, 401, String(deviceToken).slice(0, 10));
		}
	});

	it("put: KV write failure → 503; nothing stored; retry succeeds", async () => {
		const otpKv = mockKv();
		const backupKv = mockKv();
		const token = await mintToken(otpKv);
		backupKv.faults.put = true;
		const envelope = validEnvelope();
		let res = await handlePutPracticeBackup(post({ email: EMAIL, deviceToken: token, envelope }), envOf(otpKv, backupKv));
		assert.equal(res.status, 503);
		assertNoLeak(await readJson(res), token);
		assert.equal(backupKv.memory.size, 0);
		backupKv.faults.put = false;
		res = await handlePutPracticeBackup(post({ email: EMAIL, deviceToken: token, envelope }), envOf(otpKv, backupKv));
		assert.equal(res.status, 200);
	});

	it("put: missing / non-object / oversized envelope keep 400 / 413; non-object body → 400", async () => {
		const otpKv = mockKv();
		const backupKv = mockKv();
		const token = await mintToken(otpKv);
		for (const envelope of [undefined, null, [], "abc", 7]) {
			const res = await handlePutPracticeBackup(post({ email: EMAIL, deviceToken: token, envelope }), envOf(otpKv, backupKv));
			assert.equal(res.status, 400);
			assert.equal((await readJson(res)).error, "invalid_envelope");
		}
		const big = await handlePutPracticeBackup(
			post({ email: EMAIL, deviceToken: token, envelope: validEnvelope(80 * 1024) }),
			envOf(otpKv, backupKv),
		);
		assert.equal(big.status, 413);
		for (const raw of ["null", "[]"]) {
			const res = await handlePutPracticeBackup(post(null, raw), envOf(otpKv, backupKv));
			assert.equal(res.status, 400);
		}
		assert.equal(backupKv.memory.size, 0);
	});
});

describe("practice-backup delete resilience", () => {
	it("delete by code: snapshot delete failure → 503 and the valid code survives", async () => {
		const otpKv = mockKv();
		const backupKv = mockKv();
		const code = await issueCode(otpKv);
		backupKv.memory.set(practiceBackupSnapshotKvKey(EMAIL), JSON.stringify(validEnvelope()));
		backupKv.faults.delete = true;
		const res = await handleDeletePracticeBackup(post({ email: EMAIL, code }), envOf(otpKv, backupKv));
		assert.equal(res.status, 503);
		assertNoLeak(await readJson(res), code);
		assert.ok(otpKv.memory.has(otpKey), "OTP must survive delete failure");
		assert.ok(backupKv.memory.has(practiceBackupSnapshotKvKey(EMAIL)));
		backupKv.faults.delete = false;
		const ok = await handleDeletePracticeBackup(post({ email: EMAIL, code }), envOf(otpKv, backupKv));
		assert.equal(ok.status, 200);
		assert.deepEqual(await readJson(ok), { ok: true, deleted: true });
		assert.ok(!otpKv.memory.has(otpKey), "OTP consumed after successful delete");
		assert.ok(!backupKv.memory.has(practiceBackupSnapshotKvKey(EMAIL)));
	});

	it("delete by code: OTP KV read failure → 503, nothing deleted", async () => {
		const otpKv = mockKv();
		const backupKv = mockKv();
		const code = await issueCode(otpKv);
		backupKv.memory.set(practiceBackupSnapshotKvKey(EMAIL), JSON.stringify(validEnvelope()));
		otpKv.faults.get = true;
		const res = await handleDeletePracticeBackup(post({ email: EMAIL, code }), envOf(otpKv, backupKv));
		assert.equal(res.status, 503);
		assert.ok(backupKv.memory.has(practiceBackupSnapshotKvKey(EMAIL)));
	});

	it("delete by wrong code → 401 and snapshot kept; non 6-digit → 400 otp_required", async () => {
		const otpKv = mockKv();
		const backupKv = mockKv();
		const code = await issueCode(otpKv);
		backupKv.memory.set(practiceBackupSnapshotKvKey(EMAIL), JSON.stringify(validEnvelope()));
		const wrong = code === "000000" ? "111111" : "000000";
		let res = await handleDeletePracticeBackup(post({ email: EMAIL, code: wrong }), envOf(otpKv, backupKv));
		assert.equal(res.status, 401);
		res = await handleDeletePracticeBackup(post({ email: EMAIL, code: "12ab" }), envOf(otpKv, backupKv));
		assert.equal(res.status, 400);
		assert.equal((await readJson(res)).error, "otp_required");
		assert.ok(backupKv.memory.has(practiceBackupSnapshotKvKey(EMAIL)));
	});

	it("delete by token: KV failure → 503; success deletes and revokes token", async () => {
		const otpKv = mockKv();
		const backupKv = mockKv();
		const token = await mintToken(otpKv);
		backupKv.memory.set(practiceBackupSnapshotKvKey(EMAIL), JSON.stringify(validEnvelope()));
		otpKv.faults.get = true;
		let res = await handleDeletePracticeBackup(post({ email: EMAIL, deviceToken: token }), envOf(otpKv, backupKv));
		assert.equal(res.status, 503);
		assertNoLeak(await readJson(res), token);
		otpKv.faults.get = false;
		backupKv.faults.delete = true;
		res = await handleDeletePracticeBackup(post({ email: EMAIL, deviceToken: token }), envOf(otpKv, backupKv));
		assert.equal(res.status, 503);
		backupKv.faults.delete = false;
		res = await handleDeletePracticeBackup(post({ email: EMAIL, deviceToken: token }), envOf(otpKv, backupKv));
		assert.equal(res.status, 200);
		const after = await handleGetPracticeBackup(post({ email: EMAIL, deviceToken: token }), envOf(otpKv, backupKv));
		assert.equal(after.status, 401, "token revoked");
	});

	it("delete: non-object JSON / missing auth keep controlled 400", async () => {
		const otpKv = mockKv();
		for (const raw of ["null", "[]"]) {
			const res = await handleDeletePracticeBackup(post(null, raw), envOf(otpKv));
			assert.equal(res.status, 400, raw);
		}
		const res = await handleDeletePracticeBackup(post({ email: EMAIL }), envOf(otpKv));
		assert.equal((await readJson(res)).error, "auth_required");
	});
});
