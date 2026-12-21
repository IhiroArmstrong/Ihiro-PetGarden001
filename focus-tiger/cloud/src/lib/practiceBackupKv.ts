/**
 * Practice-memory cloud backup KV helpers (PRACTICE_BACKUP_KV only).
 *
 * T121 Slice B: the cloud stores only the zero-knowledge v2 envelope produced by
 * the client (practiceBackupCryptoEnvelope.js). The Worker validates the envelope
 * shell only and never sees, decrypts, or logs plaintext or ciphertext content.
 */

/** @deprecated Legacy plaintext snapshot schema (pre-T121). Kept only for reference; cloud no longer accepts it. */
export const PRACTICE_BACKUP_SCHEMA_VERSION = 4;

/** Legacy cloud snapshot (6 keys). No longer accepted by the cloud (T121). */
export const PRACTICE_BACKUP_V1_STORE_KEYS = [
	"focus-tiger.journey-log.v1",
	"focus-tiger.practice-days.v1",
	"focus-tiger.milestone-glow.v1",
	"focus-tiger.entitlement-ownership.v1",
	"focus-tiger.ritual-completions.v1",
	"focus-tiger.mustard-seed-seal.v1",
] as const;

export const PRACTICE_BACKUP_V2_STORE_KEYS = [
	...PRACTICE_BACKUP_V1_STORE_KEYS,
	"focus-tiger.lotus-pond.v1",
	"focus-tiger.growth-journey-stage.v1",
] as const;

export const PRACTICE_BACKUP_V3_STORE_KEYS = [
	...PRACTICE_BACKUP_V2_STORE_KEYS,
	"focus-tiger.in-app-notifications.v1",
] as const;

export const PRACTICE_BACKUP_V4_STORE_KEYS = [
	...PRACTICE_BACKUP_V3_STORE_KEYS,
	"focus-tiger.growth-journey-focus-stage.v1",
] as const;

export const PRACTICE_BACKUP_STORE_KEYS = PRACTICE_BACKUP_V4_STORE_KEYS;

/** @deprecated Legacy plaintext snapshot cap (chars). */
export const PRACTICE_BACKUP_MAX_BYTES = 64 * 1024;

// ---- T121 v2 encrypted envelope contract (must match client Slice A) ----

export const PRACTICE_BACKUP_ENVELOPE_VERSION = 2;
export const PRACTICE_BACKUP_ENVELOPE_ALG = "AES-256-GCM";
export const PRACTICE_BACKUP_ENVELOPE_KDF_NAME = "PBKDF2-SHA256";
export const PRACTICE_BACKUP_PBKDF2_MIN_ITERATIONS = 100_000;
export const PRACTICE_BACKUP_PBKDF2_MAX_ITERATIONS = 2_000_000;
export const PRACTICE_BACKUP_SALT_BYTES = 16;
export const PRACTICE_BACKUP_IV_BYTES = 12;
export const PRACTICE_BACKUP_GCM_TAG_BYTES = 16;
/** Serialized envelope UTF-8 byte cap (96 KiB). */
export const PRACTICE_BACKUP_ENVELOPE_MAX_BYTES = 96 * 1024;

const ENVELOPE_TOP_KEYS = ["v", "alg", "kdf", "salt", "iv", "ct"] as const;
const KDF_KEYS = ["name", "iter"] as const;
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;

export type PracticeBackupEnvelopeV2 = {
	v: 2;
	alg: "AES-256-GCM";
	kdf: { name: "PBKDF2-SHA256"; iter: number };
	salt: string;
	iv: string;
	ct: string;
};

export type PracticeBackupEnvelopeParseResult =
	| { ok: true; envelope: PracticeBackupEnvelopeV2; byteLength: number }
	| { ok: false; reason: string; tooLarge: boolean };

/** Strict unpadded base64url decode length; returns null on invalid input. */
export function base64UrlDecodedLength(value: unknown): number | null {
	if (typeof value !== "string" || value.length === 0) return null;
	if (!BASE64URL_RE.test(value)) return null;
	const rem = value.length % 4;
	if (rem === 1) return null;
	return Math.floor((value.length * 3) / 4);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasExactKeys(
	obj: Record<string, unknown>,
	expected: readonly string[],
): boolean {
	const keys = Object.keys(obj);
	return (
		keys.length === expected.length &&
		expected.every((k) => Object.prototype.hasOwnProperty.call(obj, k))
	);
}

const textEncoder = new TextEncoder();

/**
 * Strict structural validation of a v2 encrypted envelope. Mirrors
 * validatePracticeBackupEnvelopeV2 in the client (Slice A). Reasons are
 * structural codes only and never echo envelope content.
 */
export function parsePracticeBackupEnvelopeV2(
	raw: unknown,
): PracticeBackupEnvelopeParseResult {
	const fail = (reason: string): PracticeBackupEnvelopeParseResult => ({
		ok: false,
		reason,
		tooLarge: false,
	});
	if (!isPlainObject(raw)) return fail("invalid_envelope");
	if (!hasExactKeys(raw, ENVELOPE_TOP_KEYS)) return fail("invalid_envelope_keys");
	if (raw.v !== PRACTICE_BACKUP_ENVELOPE_VERSION) return fail("unsupported_version");
	if (raw.alg !== PRACTICE_BACKUP_ENVELOPE_ALG) return fail("unsupported_alg");
	const kdf = raw.kdf;
	if (!isPlainObject(kdf)) return fail("invalid_kdf");
	if (!hasExactKeys(kdf, KDF_KEYS)) return fail("invalid_kdf_keys");
	if (kdf.name !== PRACTICE_BACKUP_ENVELOPE_KDF_NAME) return fail("unsupported_kdf");
	const iter = kdf.iter;
	if (
		typeof iter !== "number" ||
		!Number.isInteger(iter) ||
		iter < PRACTICE_BACKUP_PBKDF2_MIN_ITERATIONS ||
		iter > PRACTICE_BACKUP_PBKDF2_MAX_ITERATIONS
	) {
		return fail("invalid_kdf_iter");
	}
	const saltLen = base64UrlDecodedLength(raw.salt);
	if (saltLen !== PRACTICE_BACKUP_SALT_BYTES) return fail("invalid_salt");
	const ivLen = base64UrlDecodedLength(raw.iv);
	if (ivLen !== PRACTICE_BACKUP_IV_BYTES) return fail("invalid_iv");
	const ctLen = base64UrlDecodedLength(raw.ct);
	if (ctLen === null || ctLen < PRACTICE_BACKUP_GCM_TAG_BYTES) {
		return fail("invalid_ct");
	}
	const envelope: PracticeBackupEnvelopeV2 = {
		v: 2,
		alg: "AES-256-GCM",
		kdf: { name: "PBKDF2-SHA256", iter },
		salt: raw.salt as string,
		iv: raw.iv as string,
		ct: raw.ct as string,
	};
	const byteLength = textEncoder.encode(JSON.stringify(envelope)).byteLength;
	if (byteLength > PRACTICE_BACKUP_ENVELOPE_MAX_BYTES) {
		return { ok: false, reason: "envelope_too_large", tooLarge: true };
	}
	return { ok: true, envelope, byteLength };
}

export function practiceBackupStoreKeysForSchemaVersion(
	schemaVersion: number,
): readonly string[] | null {
	if (schemaVersion === 1) return PRACTICE_BACKUP_V1_STORE_KEYS;
	if (schemaVersion === 2) {
		return PRACTICE_BACKUP_V2_STORE_KEYS;
	}
	if (schemaVersion === 3) {
		return PRACTICE_BACKUP_V3_STORE_KEYS;
	}
	if (schemaVersion === PRACTICE_BACKUP_SCHEMA_VERSION) {
		return PRACTICE_BACKUP_V4_STORE_KEYS;
	}
	return null;
}

export function practiceBackupSnapshotKvKey(email: string): string {
	return `practice-backup:v1:${email.trim().toLowerCase()}`;
}

export function isPracticeBackupStoreKey(
	k: string,
): k is (typeof PRACTICE_BACKUP_V4_STORE_KEYS)[number] {
	return (PRACTICE_BACKUP_V4_STORE_KEYS as readonly string[]).includes(k);
}

export async function putPracticeBackupEnvelope(
	kv: KVNamespace,
	email: string,
	envelope: PracticeBackupEnvelopeV2,
): Promise<void> {
	await kv.put(
		practiceBackupSnapshotKvKey(email),
		JSON.stringify(envelope),
	);
}

/**
 * Read the stored v2 envelope. Returns null when absent, unparsable, or not a
 * valid v2 envelope (e.g. a legacy plaintext snapshot). Never logs content.
 */
export async function getPracticeBackupEnvelope(
	kv: KVNamespace,
	email: string,
): Promise<PracticeBackupEnvelopeV2 | null> {
	const raw = await kv.get(practiceBackupSnapshotKvKey(email));
	if (!raw) return null;
	try {
		const parsed = parsePracticeBackupEnvelopeV2(JSON.parse(raw));
		return parsed.ok ? parsed.envelope : null;
	} catch {
		return null;
	}
}

export async function deletePracticeBackupSnapshot(
	kv: KVNamespace,
	email: string,
): Promise<boolean> {
	const key = practiceBackupSnapshotKvKey(email);
	const existing = await kv.get(key);
	await kv.delete(key);
	return Boolean(existing);
}
