import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	base64UrlDecodedLength,
	getPracticeBackupEnvelope,
	parsePracticeBackupEnvelopeV2,
	PRACTICE_BACKUP_ENVELOPE_MAX_BYTES,
	PRACTICE_BACKUP_V4_STORE_KEYS,
	practiceBackupSnapshotKvKey,
	putPracticeBackupEnvelope,
} from "./practiceBackupKv.ts";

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

function legacyPlainSnapshot() {
	return {
		schemaVersion: 4,
		savedAt: "2026-08-12T00:00:00.000Z",
		stores: Object.fromEntries(PRACTICE_BACKUP_V4_STORE_KEYS.map((k) => [k, null])),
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

describe("practiceBackupKv v2 envelope", () => {
	it("accepts a valid v2 envelope and returns a canonical copy", () => {
		const parsed = parsePracticeBackupEnvelopeV2(validEnvelope());
		assert.equal(parsed.ok, true);
		if (parsed.ok) {
			assert.deepEqual(parsed.envelope, validEnvelope());
			assert.equal(
				parsed.byteLength,
				new TextEncoder().encode(JSON.stringify(validEnvelope())).byteLength,
			);
		}
	});

	it("accepts iteration bounds 100000 and 2000000", () => {
		for (const iter of [100_000, 2_000_000]) {
			const parsed = parsePracticeBackupEnvelopeV2(
				validEnvelope({ kdf: { name: "PBKDF2-SHA256", iter } }),
			);
			assert.equal(parsed.ok, true, String(iter));
		}
	});

	it("rejects legacy plaintext snapshot shape", () => {
		const parsed = parsePracticeBackupEnvelopeV2(legacyPlainSnapshot());
		assert.equal(parsed.ok, false);
	});

	it("rejects non-objects", () => {
		for (const v of [null, undefined, "x", 2, [], true]) {
			assert.equal(parsePracticeBackupEnvelopeV2(v).ok, false);
		}
	});

	it("rejects missing or extra top-level keys", () => {
		const missing = validEnvelope();
		delete (missing as Record<string, unknown>).iv;
		assert.equal(parsePracticeBackupEnvelopeV2(missing).ok, false);
		assert.equal(parsePracticeBackupEnvelopeV2(validEnvelope({ savedAt: "x" })).ok, false);
	});

	it("rejects wrong version, alg, kdf name", () => {
		assert.equal(parsePracticeBackupEnvelopeV2(validEnvelope({ v: 1 })).ok, false);
		assert.equal(parsePracticeBackupEnvelopeV2(validEnvelope({ v: "2" })).ok, false);
		assert.equal(parsePracticeBackupEnvelopeV2(validEnvelope({ alg: "AES-128-GCM" })).ok, false);
		assert.equal(
			parsePracticeBackupEnvelopeV2(
				validEnvelope({ kdf: { name: "PBKDF2-SHA512", iter: 600_000 } }),
			).ok,
			false,
		);
		assert.equal(parsePracticeBackupEnvelopeV2(validEnvelope({ kdf: "PBKDF2-SHA256" })).ok, false);
		assert.equal(
			parsePracticeBackupEnvelopeV2(
				validEnvelope({ kdf: { name: "PBKDF2-SHA256", iter: 600_000, extra: 1 } }),
			).ok,
			false,
		);
	});

	it("rejects out-of-range or non-integer iter", () => {
		for (const iter of [99_999, 2_000_001, 600_000.5, "600000", Number.NaN]) {
			const parsed = parsePracticeBackupEnvelopeV2(
				validEnvelope({ kdf: { name: "PBKDF2-SHA256", iter } }),
			);
			assert.equal(parsed.ok, false, String(iter));
		}
	});

	it("rejects bad base64url or wrong decoded lengths for salt/iv/ct", () => {
		assert.equal(parsePracticeBackupEnvelopeV2(validEnvelope({ salt: b64u(15) })).ok, false);
		assert.equal(parsePracticeBackupEnvelopeV2(validEnvelope({ salt: b64u(17) })).ok, false);
		assert.equal(parsePracticeBackupEnvelopeV2(validEnvelope({ iv: b64u(16) })).ok, false);
		assert.equal(parsePracticeBackupEnvelopeV2(validEnvelope({ ct: b64u(15) })).ok, false);
		assert.equal(parsePracticeBackupEnvelopeV2(validEnvelope({ ct: "" })).ok, false);
		assert.equal(
			parsePracticeBackupEnvelopeV2(validEnvelope({ salt: b64u(16) + "=" })).ok,
			false,
		);
		assert.equal(
			parsePracticeBackupEnvelopeV2(validEnvelope({ iv: "+/" + b64u(12).slice(2) })).ok,
			false,
		);
		assert.equal(parsePracticeBackupEnvelopeV2(validEnvelope({ ct: 123 })).ok, false);
	});

	it("enforces the 96 KiB UTF-8 byte cap on the serialized envelope", () => {
		// base64url chars are 1 byte each, so grow ct until just over the cap.
		const base = validEnvelope({ ct: "" });
		const overhead = JSON.stringify({ ...base, ct: "x" }).length - 1;
		const fitCtLen = PRACTICE_BACKUP_ENVELOPE_MAX_BYTES - overhead;
		const fit = parsePracticeBackupEnvelopeV2(validEnvelope({ ct: "A".repeat(fitCtLen) }));
		assert.equal(fit.ok, true);
		if (fit.ok) assert.equal(fit.byteLength, PRACTICE_BACKUP_ENVELOPE_MAX_BYTES);
		const over = parsePracticeBackupEnvelopeV2(validEnvelope({ ct: "A".repeat(fitCtLen + 4) }));
		assert.equal(over.ok, false);
		if (!over.ok) {
			assert.equal(over.tooLarge, true);
			assert.equal(over.reason, "envelope_too_large");
		}
	});

	it("base64UrlDecodedLength matches strict unpadded base64url rules", () => {
		assert.equal(base64UrlDecodedLength(b64u(16)), 16);
		assert.equal(base64UrlDecodedLength(b64u(12)), 12);
		assert.equal(base64UrlDecodedLength("A"), null);
		assert.equal(base64UrlDecodedLength("ab=c"), null);
		assert.equal(base64UrlDecodedLength(""), null);
	});

	it("kv key is email scoped", () => {
		assert.equal(
			practiceBackupSnapshotKvKey("A@Example.COM"),
			"practice-backup:v1:a@example.com",
		);
	});

	it("stores and reads back a v2 envelope; bad KV data reads as null", async () => {
		const kv = mockKv();
		const parsed = parsePracticeBackupEnvelopeV2(validEnvelope());
		assert.equal(parsed.ok, true);
		if (!parsed.ok) return;
		await putPracticeBackupEnvelope(kv, "A@Example.com", parsed.envelope);
		assert.deepEqual(await getPracticeBackupEnvelope(kv, "a@example.com"), validEnvelope());
		assert.equal(await getPracticeBackupEnvelope(kv, "nobody@example.com"), null);

		kv.memory.set(practiceBackupSnapshotKvKey("legacy@example.com"), JSON.stringify(legacyPlainSnapshot()));
		assert.equal(await getPracticeBackupEnvelope(kv, "legacy@example.com"), null);
		kv.memory.set(practiceBackupSnapshotKvKey("bad@example.com"), "{not json");
		assert.equal(await getPracticeBackupEnvelope(kv, "bad@example.com"), null);
		kv.memory.set(
			practiceBackupSnapshotKvKey("tampered@example.com"),
			JSON.stringify(validEnvelope({ alg: "AES-128-GCM" })),
		);
		assert.equal(await getPracticeBackupEnvelope(kv, "tampered@example.com"), null);
	});
});
