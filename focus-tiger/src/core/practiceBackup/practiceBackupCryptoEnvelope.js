/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T121 · Zero-knowledge client-side v2 envelope encryption for cloud practice backup.
 * Web Crypto native AES-256-GCM + PBKDF2-SHA256 (600,000 iterations default).
 * Plaintext snapshots and passphrases are never logged.
 */

export const PRACTICE_BACKUP_ENVELOPE_VERSION = 2;
export const PRACTICE_BACKUP_ENVELOPE_ALG = 'AES-256-GCM';
export const PRACTICE_BACKUP_ENVELOPE_KDF_NAME = 'PBKDF2-SHA256';
export const PRACTICE_BACKUP_PBKDF2_DEFAULT_ITERATIONS = 600_000;
export const PRACTICE_BACKUP_PBKDF2_MIN_ITERATIONS = 100_000;
export const PRACTICE_BACKUP_PBKDF2_MAX_ITERATIONS = 2_000_000;
export const PRACTICE_BACKUP_SALT_BYTES = 16;
export const PRACTICE_BACKUP_IV_BYTES = 12;
export const PRACTICE_BACKUP_GCM_TAG_BYTES = 16;
export const PRACTICE_BACKUP_ENVELOPE_MAX_BYTES = 96 * 1024;
export const PRACTICE_BACKUP_PASSPHRASE_MIN_LENGTH = 8;

const ENVELOPE_TOP_KEYS = Object.freeze(['v', 'alg', 'kdf', 'salt', 'iv', 'ct']);
const KDF_KEYS = Object.freeze(['name', 'iter']);
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;
const SUGGESTED_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

function getWebCrypto() {
  const c = globalThis.crypto;
  if (!c || !c.subtle || typeof c.getRandomValues !== 'function') {
    const err = new Error('web_crypto_unavailable');
    /** @type {{ code?: string }} */ (err).code = 'web_crypto_unavailable';
    throw err;
  }
  return c;
}

/**
 * @param {number} iter
 * @returns {string}
 */
export function buildPracticeBackupEnvelopeAad(iter) {
  return `ft-practice-backup|v${PRACTICE_BACKUP_ENVELOPE_VERSION}|${PRACTICE_BACKUP_ENVELOPE_ALG}|${PRACTICE_BACKUP_ENVELOPE_KDF_NAME}|${iter}`;
}

/**
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export function encodeBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * Strict unpadded base64url decoder. Returns null on invalid input.
 * @param {unknown} str
 * @returns {Uint8Array | null}
 */
export function decodeBase64Url(str) {
  if (typeof str !== 'string' || str.length === 0) return null;
  if (!BASE64URL_RE.test(str)) return null;
  if (str.length % 4 === 1) return null;
  const padLen = (4 - (str.length % 4)) % 4;
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  try {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * @param {unknown} passphrase
 * @returns {{ ok: true } | { ok: false, reason: 'empty' | 'too_short' }}
 */
export function validatePassphrase(passphrase) {
  if (typeof passphrase !== 'string' || passphrase.trim().length === 0) {
    return { ok: false, reason: 'empty' };
  }
  if (passphrase.length < PRACTICE_BACKUP_PASSPHRASE_MIN_LENGTH) {
    return { ok: false, reason: 'too_short' };
  }
  return { ok: true };
}

/**
 * Generate a human-readable high-entropy suggested passphrase (4x4 groups, >= 8 chars).
 * @returns {string}
 */
export function generateSuggestedPassphrase() {
  const c = getWebCrypto();
  const raw = new Uint8Array(16);
  c.getRandomValues(raw);
  const chars = [];
  for (let i = 0; i < raw.length; i += 1) {
    chars.push(SUGGESTED_ALPHABET[raw[i] % SUGGESTED_ALPHABET.length]);
  }
  return [
    chars.slice(0, 4).join(''),
    chars.slice(4, 8).join(''),
    chars.slice(8, 12).join(''),
    chars.slice(12, 16).join('')
  ].join('-');
}

/**
 * Fast structural discriminator for v2 encrypted envelopes.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isPracticeBackupEnvelopeV2(value) {
  return Boolean(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      /** @type {{ v?: unknown }} */ (value).v === PRACTICE_BACKUP_ENVELOPE_VERSION
  );
}

/**
 * Strict validation for a v2 encrypted practice backup envelope.
 * @param {unknown} envelope
 * @param {{ minIterations?: number, maxIterations?: number, maxBytes?: number }} [opts]
 * @returns {{ ok: true, byteLength: number, saltBytes: Uint8Array, ivBytes: Uint8Array, ctBytes: Uint8Array, iterations: number } | { ok: false, reason: string }}
 */
export function validatePracticeBackupEnvelopeV2(envelope, opts = {}) {
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
    return { ok: false, reason: 'invalid_envelope' };
  }
  const obj = /** @type {Record<string, unknown>} */ (envelope);
  const keys = Object.keys(obj);
  if (
    keys.length !== ENVELOPE_TOP_KEYS.length ||
    !ENVELOPE_TOP_KEYS.every((k) => Object.prototype.hasOwnProperty.call(obj, k))
  ) {
    return { ok: false, reason: 'invalid_envelope_keys' };
  }
  if (obj.v !== PRACTICE_BACKUP_ENVELOPE_VERSION) {
    return { ok: false, reason: 'unsupported_version' };
  }
  if (obj.alg !== PRACTICE_BACKUP_ENVELOPE_ALG) {
    return { ok: false, reason: 'unsupported_alg' };
  }
  const kdf = obj.kdf;
  if (!kdf || typeof kdf !== 'object' || Array.isArray(kdf)) {
    return { ok: false, reason: 'invalid_kdf' };
  }
  const kdfObj = /** @type {Record<string, unknown>} */ (kdf);
  const kdfKeys = Object.keys(kdfObj);
  if (
    kdfKeys.length !== KDF_KEYS.length ||
    !KDF_KEYS.every((k) => Object.prototype.hasOwnProperty.call(kdfObj, k))
  ) {
    return { ok: false, reason: 'invalid_kdf_keys' };
  }
  if (kdfObj.name !== PRACTICE_BACKUP_ENVELOPE_KDF_NAME) {
    return { ok: false, reason: 'unsupported_kdf' };
  }
  const minIter = opts.minIterations ?? PRACTICE_BACKUP_PBKDF2_MIN_ITERATIONS;
  const maxIter = opts.maxIterations ?? PRACTICE_BACKUP_PBKDF2_MAX_ITERATIONS;
  const iter = kdfObj.iter;
  if (typeof iter !== 'number' || !Number.isInteger(iter) || iter < minIter || iter > maxIter) {
    return { ok: false, reason: 'invalid_kdf_iter' };
  }
  const saltBytes = decodeBase64Url(obj.salt);
  if (!saltBytes || saltBytes.byteLength !== PRACTICE_BACKUP_SALT_BYTES) {
    return { ok: false, reason: 'invalid_salt' };
  }
  const ivBytes = decodeBase64Url(obj.iv);
  if (!ivBytes || ivBytes.byteLength !== PRACTICE_BACKUP_IV_BYTES) {
    return { ok: false, reason: 'invalid_iv' };
  }
  const ctBytes = decodeBase64Url(obj.ct);
  if (!ctBytes || ctBytes.byteLength < PRACTICE_BACKUP_GCM_TAG_BYTES) {
    return { ok: false, reason: 'invalid_ct' };
  }
  const maxBytes = opts.maxBytes ?? PRACTICE_BACKUP_ENVELOPE_MAX_BYTES;
  const byteLength = textEncoder.encode(JSON.stringify(obj)).byteLength;
  if (byteLength > maxBytes) {
    return { ok: false, reason: 'envelope_too_large' };
  }
  return { ok: true, byteLength, saltBytes, ivBytes, ctBytes, iterations: iter };
}

/**
 * Derive a non-extractable AES-256-GCM CryptoKey from a passphrase and salt.
 * @param {string} passphrase
 * @param {Uint8Array} saltBytes
 * @param {number} [iterations]
 * @returns {Promise<CryptoKey>}
 */
export async function derivePracticeBackupKey(
  passphrase,
  saltBytes,
  iterations = PRACTICE_BACKUP_PBKDF2_DEFAULT_ITERATIONS
) {
  const c = getWebCrypto();
  const baseKey = await c.subtle.importKey(
    'raw',
    textEncoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return c.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256'
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: 256
    },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt a practice backup snapshot into a v2 zero-knowledge envelope.
 * Accepts either a raw passphrase string or a pre-derived in-memory key session record.
 * Always generates a fresh 12-byte random IV.
 *
 * @param {unknown} snapshot
 * @param {string | { key: CryptoKey, saltBytes: Uint8Array, iterations: number }} credential
 * @param {{ iterations?: number, saltBytes?: Uint8Array, maxBytes?: number }} [opts]
 * @returns {Promise<{ v: 2, alg: 'AES-256-GCM', kdf: { name: 'PBKDF2-SHA256', iter: number }, salt: string, iv: string, ct: string }>}
 */
export async function encryptPracticeBackupEnvelope(snapshot, credential, opts = {}) {
  const c = getWebCrypto();
  /** @type {CryptoKey} */
  let key;
  /** @type {Uint8Array} */
  let saltBytes;
  /** @type {number} */
  let iterations;

  if (typeof credential === 'string') {
    const check = validatePassphrase(credential);
    if (!check.ok) {
      const err = new Error(check.reason === 'too_short' ? 'passphrase_too_short' : 'passphrase_empty');
      /** @type {{ reason?: string }} */ (err).reason = err.message;
      throw err;
    }
    iterations = opts.iterations ?? PRACTICE_BACKUP_PBKDF2_DEFAULT_ITERATIONS;
    if (opts.saltBytes instanceof Uint8Array && opts.saltBytes.byteLength === PRACTICE_BACKUP_SALT_BYTES) {
      saltBytes = opts.saltBytes;
    } else {
      saltBytes = new Uint8Array(PRACTICE_BACKUP_SALT_BYTES);
      c.getRandomValues(saltBytes);
    }
    key = await derivePracticeBackupKey(credential, saltBytes, iterations);
  } else if (
    credential &&
    typeof credential === 'object' &&
    credential.key &&
    credential.saltBytes instanceof Uint8Array &&
    credential.saltBytes.byteLength === PRACTICE_BACKUP_SALT_BYTES &&
    Number.isInteger(credential.iterations)
  ) {
    key = credential.key;
    saltBytes = credential.saltBytes;
    iterations = credential.iterations;
  } else {
    const err = new Error('invalid_credential');
    /** @type {{ reason?: string }} */ (err).reason = 'invalid_credential';
    throw err;
  }

  const ivBytes = new Uint8Array(PRACTICE_BACKUP_IV_BYTES);
  c.getRandomValues(ivBytes);
  const aadBytes = textEncoder.encode(buildPracticeBackupEnvelopeAad(iterations));
  const plaintextBytes = textEncoder.encode(JSON.stringify(snapshot));

  const ctBuffer = await c.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: ivBytes,
      additionalData: aadBytes
    },
    key,
    plaintextBytes
  );
  const ctBytes = new Uint8Array(ctBuffer);

  const envelope = {
    v: /** @type {const} */ (PRACTICE_BACKUP_ENVELOPE_VERSION),
    alg: /** @type {const} */ (PRACTICE_BACKUP_ENVELOPE_ALG),
    kdf: {
      name: /** @type {const} */ (PRACTICE_BACKUP_ENVELOPE_KDF_NAME),
      iter: iterations
    },
    salt: encodeBase64Url(saltBytes),
    iv: encodeBase64Url(ivBytes),
    ct: encodeBase64Url(ctBytes)
  };

  const maxBytes = opts.maxBytes ?? PRACTICE_BACKUP_ENVELOPE_MAX_BYTES;
  const serializedBytes = textEncoder.encode(JSON.stringify(envelope)).byteLength;
  if (serializedBytes > maxBytes) {
    const err = new Error('envelope_too_large');
    /** @type {{ reason?: string }} */ (err).reason = 'envelope_too_large';
    throw err;
  }
  return envelope;
}

/**
 * Decrypt a v2 zero-knowledge envelope with a passphrase or matching in-memory key session.
 *
 * @param {unknown} envelope
 * @param {string | { key: CryptoKey, saltBase64Url?: string, saltBytes?: Uint8Array, iterations: number }} credential
 * @param {{ minIterations?: number, maxIterations?: number, maxBytes?: number }} [opts]
 * @returns {Promise<{ ok: true, snapshot: unknown, key: CryptoKey, saltBytes: Uint8Array, iterations: number } | { ok: false, reason: string }>}
 */
export async function decryptPracticeBackupEnvelope(envelope, credential, opts = {}) {
  const valid = validatePracticeBackupEnvelopeV2(envelope, opts);
  if (!valid.ok) {
    return { ok: false, reason: valid.reason };
  }
  const c = getWebCrypto();
  const { saltBytes, ivBytes, ctBytes, iterations } = valid;
  const envObj = /** @type {{ salt: string }} */ (envelope);

  /** @type {CryptoKey} */
  let key;
  if (typeof credential === 'string') {
    if (credential.length === 0) {
      return { ok: false, reason: 'wrong_passphrase' };
    }
    key = await derivePracticeBackupKey(credential, saltBytes, iterations);
  } else if (
    credential &&
    typeof credential === 'object' &&
    credential.key &&
    credential.iterations === iterations
  ) {
    const credSaltB64 =
      credential.saltBase64Url ??
      (credential.saltBytes instanceof Uint8Array
        ? encodeBase64Url(credential.saltBytes)
        : '');
    if (credSaltB64 !== envObj.salt) {
      return { ok: false, reason: 'key_salt_mismatch' };
    }
    key = credential.key;
  } else {
    return { ok: false, reason: 'invalid_credential' };
  }

  const aadBytes = textEncoder.encode(buildPracticeBackupEnvelopeAad(iterations));
  let plainBuf;
  try {
    plainBuf = await c.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: ivBytes,
        additionalData: aadBytes
      },
      key,
      ctBytes
    );
  } catch {
    return { ok: false, reason: 'wrong_passphrase' };
  }

  try {
    const jsonText = textDecoder.decode(new Uint8Array(plainBuf));
    const snapshot = JSON.parse(jsonText);
    return { ok: true, snapshot, key, saltBytes, iterations };
  } catch {
    return { ok: false, reason: 'corrupt_plaintext' };
  }
}
