import assert from "node:assert/strict";
import { register } from "node:module";
import { describe, it } from "node:test";
import type { KVNamespace } from "@cloudflare/workers-types";
import { mintPracticeBackupDeviceToken } from "../lib/practiceBackupDeviceToken.ts";
import {
	PRACTICE_BACKUP_ENVELOPE_MAX_BYTES,
	PRACTICE_BACKUP_V4_STORE_KEYS,
	practiceBackupSnapshotKvKey,
} from "../lib/practiceBackupKv.ts";
import type { Env } from "../types.ts";

// The Worker sources use extensionless relative imports (bundler resolution),
// which Node's test runner cannot resolve; map them to ".ts" for this test only.
register(
	"data:text/javascript," +
		encodeURIComponent(`export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (err) {
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\\.[a-z]+$/.test(specifier)) {
      return nextResolve(specifier + ".ts", context);
    }
    throw err;
  }
}`),
	import.meta.url,
);
const { handleDeletePracticeBackup } = await import("./deletePracticeBackup.ts");
const { handleGetPracticeBackup } = await import("./getPracticeBackup.ts");
const { handlePutPracticeBackup } = await import("./putPracticeBackup.ts");

const PEPPER = "test-pepper";
const EMAIL = "user@example.com";

const b64u = (bytes: number, fill = 7) =>
	Buffer.from(new Uint8Array(bytes).fill(fill)).toString("base64url");

function validEnvelope(overrides: Record<string, unknown> = {}) {
	return {
		v: 2,
		alg: "AES-256-GCM",
		kdf: { name: "PBKDF2-SHA256", iter: 600_000 },
		salt: b64u(16),
		iv: b64u(12),
		ct: b64u(64),
		...overrides,
	};
}

function mockKv() {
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
	} as unknown as KVNamespace & { memory: Map<string, string> };
}

async function setup() {
	const backupKv = mockKv();
	const otpKv = mockKv();
	const minted = await mintPracticeBackupDeviceToken({
		kv: otpKv,
		pepper: PEPPER,
		email: EMAIL,
	});
	assert.equal(minted.ok, true);
	const deviceToken = minted.ok ? minted.deviceToken : "";
	const env = {
		PRACTICE_BACKUP_KV: backupKv,
		OTP_KV: otpKv,
		RESTORE_OTP_PEPPER: PEPPER,
	} as unknown as Env;
	return { backupKv, otpKv, deviceToken, env };
}

function post(path: string, body: unknown) {
	return new Request(`https://api.example.com${path}`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: typeof body === "string" ? body : JSON.stringify(body),
	});
}

async function readJson(res: Response) {
	return (await res.json()) as Record<string, unknown>;
}

describe("practice-backup v2 envelope routes", () => {
	it("put → get → delete round trip with a valid v2 envelope", async () => {
		const { env, deviceToken, backupKv } = await setup();
		const envelope = validEnvelope();
		const putRes = await handlePutPracticeBackup(
			post("/api/practice-backup/put", { email: EMAIL, deviceToken, envelope }),
			env,
		);
		assert.equal(putRes.status, 200);
		assert.deepEqual(await readJson(putRes), { ok: true });
		assert.equal(
			backupKv.memory.get(practiceBackupSnapshotKvKey(EMAIL)),
			JSON.stringify(envelope),
		);

		const getRes = await handleGetPracticeBackup(
			post("/api/practice-backup/get", { email: EMAIL, deviceToken }),
			env,
		);
		assert.equal(getRes.status, 200);
		assert.deepEqual(await readJson(getRes), { ok: true, envelope });

		const delRes = await handleDeletePracticeBackup(
			post("/api/practice-backup/delete", { email: EMAIL, deviceToken }),
			env,
		);
		assert.equal(delRes.status, 200);
		assert.deepEqual(await readJson(delRes), { ok: true, deleted: true });

		// delete with deviceToken revokes that token, so check KV directly.
		assert.equal(backupKv.memory.has(practiceBackupSnapshotKvKey(EMAIL)), false);
	});

	it("get returns envelope null when nothing stored", async () => {
		const { env, deviceToken } = await setup();
		const res = await handleGetPracticeBackup(
			post("/api/practice-backup/get", { email: EMAIL, deviceToken }),
			env,
		);
		assert.equal(res.status, 200);
		assert.deepEqual(await readJson(res), { ok: true, envelope: null });
	});

	it("put rejects legacy plaintext snapshot with 400 invalid_envelope", async () => {
		const { env, deviceToken, backupKv } = await setup();
		const snapshot = {
			schemaVersion: 4,
			savedAt: "2026-08-12T00:00:00.000Z",
			stores: Object.fromEntries(PRACTICE_BACKUP_V4_STORE_KEYS.map((k) => [k, null])),
		};
		const res = await handlePutPracticeBackup(
			post("/api/practice-backup/put", { email: EMAIL, deviceToken, snapshot }),
			env,
		);
		assert.equal(res.status, 400);
		assert.equal((await readJson(res)).error, "invalid_envelope");

		const asEnvelope = await handlePutPracticeBackup(
			post("/api/practice-backup/put", { email: EMAIL, deviceToken, envelope: snapshot }),
			env,
		);
		assert.equal(asEnvelope.status, 400);
		assert.equal((await readJson(asEnvelope)).error, "invalid_envelope");
		assert.equal(backupKv.memory.size, 0);
	});

	it("put rejects malformed envelopes with 400 invalid_envelope", async () => {
		const { env, deviceToken, backupKv } = await setup();
		const bad: unknown[] = [
			validEnvelope({ v: 1 }),
			validEnvelope({ alg: "AES-128-GCM" }),
			validEnvelope({ kdf: { name: "scrypt", iter: 600_000 } }),
			validEnvelope({ kdf: { name: "PBKDF2-SHA256", iter: 1_000 } }),
			validEnvelope({ kdf: { name: "PBKDF2-SHA256", iter: 5_000_000 } }),
			validEnvelope({ salt: b64u(8) }),
			validEnvelope({ iv: "abc=" }),
			validEnvelope({ ct: b64u(4) }),
			(() => {
				const e = validEnvelope();
				delete (e as Record<string, unknown>).ct;
				return e;
			})(),
			validEnvelope({ extra: true }),
			"string",
			null,
		];
		for (const envelope of bad) {
			const res = await handlePutPracticeBackup(
				post("/api/practice-backup/put", { email: EMAIL, deviceToken, envelope }),
				env,
			);
			assert.equal(res.status, 400, JSON.stringify(envelope));
			assert.equal((await readJson(res)).error, "invalid_envelope");
		}
		assert.equal(backupKv.memory.size, 0);
	});

	it("put rejects envelopes over 96 KiB with 413 envelope_too_large", async () => {
		const { env, deviceToken, backupKv } = await setup();
		const envelope = validEnvelope({ ct: "A".repeat(PRACTICE_BACKUP_ENVELOPE_MAX_BYTES) });
		const res = await handlePutPracticeBackup(
			post("/api/practice-backup/put", { email: EMAIL, deviceToken, envelope }),
			env,
		);
		assert.equal(res.status, 413);
		assert.equal((await readJson(res)).error, "envelope_too_large");
		assert.equal(backupKv.memory.size, 0);
	});

	it("get hides legacy plaintext or corrupt KV data as envelope null", async () => {
		const { env, deviceToken, backupKv } = await setup();
		backupKv.memory.set(
			practiceBackupSnapshotKvKey(EMAIL),
			JSON.stringify({ schemaVersion: 4, savedAt: "x", stores: {} }),
		);
		let res = await handleGetPracticeBackup(
			post("/api/practice-backup/get", { email: EMAIL, deviceToken }),
			env,
		);
		assert.deepEqual(await readJson(res), { ok: true, envelope: null });
		backupKv.memory.set(practiceBackupSnapshotKvKey(EMAIL), "{broken");
		res = await handleGetPracticeBackup(
			post("/api/practice-backup/get", { email: EMAIL, deviceToken }),
			env,
		);
		assert.deepEqual(await readJson(res), { ok: true, envelope: null });
	});

	it("keeps auth and json guards", async () => {
		const { env, deviceToken } = await setup();
		let res = await handlePutPracticeBackup(
			post("/api/practice-backup/put", { email: EMAIL, deviceToken: "wrong", envelope: validEnvelope() }),
			env,
		);
		assert.equal(res.status, 401);
		res = await handleGetPracticeBackup(
			post("/api/practice-backup/get", { email: EMAIL, deviceToken: "wrong" }),
			env,
		);
		assert.equal(res.status, 401);
		res = await handlePutPracticeBackup(post("/api/practice-backup/put", "{bad"), env);
		assert.equal(res.status, 400);
		assert.equal((await readJson(res)).error, "invalid_json");
		res = await handlePutPracticeBackup(
			post("/api/practice-backup/put", { email: "nope", deviceToken, envelope: validEnvelope() }),
			env,
		);
		assert.equal(res.status, 400);
	});

	it("never logs envelope or plaintext content", async () => {
		const { env, deviceToken } = await setup();
		const calls: unknown[][] = [];
		const orig = { log: console.log, warn: console.warn, error: console.error, info: console.info };
		console.log = (...a: unknown[]) => calls.push(a);
		console.warn = (...a: unknown[]) => calls.push(a);
		console.error = (...a: unknown[]) => calls.push(a);
		console.info = (...a: unknown[]) => calls.push(a);
		try {
			const envelope = validEnvelope();
			await handlePutPracticeBackup(
				post("/api/practice-backup/put", { email: EMAIL, deviceToken, envelope }),
				env,
			);
			await handlePutPracticeBackup(
				post("/api/practice-backup/put", { email: EMAIL, deviceToken, envelope: { secret: "plain" } }),
				env,
			);
			await handleGetPracticeBackup(
				post("/api/practice-backup/get", { email: EMAIL, deviceToken }),
				env,
			);
		} finally {
			Object.assign(console, orig);
		}
		assert.equal(calls.length, 0);
	});
});
