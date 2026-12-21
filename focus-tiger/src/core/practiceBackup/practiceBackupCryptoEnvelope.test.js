/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PRACTICE_BACKUP_ENVELOPE_ALG,
  PRACTICE_BACKUP_ENVELOPE_KDF_NAME,
  PRACTICE_BACKUP_ENVELOPE_MAX_BYTES,
  PRACTICE_BACKUP_ENVELOPE_VERSION,
  PRACTICE_BACKUP_PBKDF2_DEFAULT_ITERATIONS,
  decodeBase64Url,
  decryptPracticeBackupEnvelope,
  encodeBase64Url,
  encryptPracticeBackupEnvelope,
  generateSuggestedPassphrase,
  isPracticeBackupEnvelopeV2,
  validatePassphrase,
  validatePracticeBackupEnvelopeV2
} from './practiceBackupCryptoEnvelope.js';

const FAST_ITER = 1000;
const FAST_VALIDATE = { minIterations: FAST_ITER };

describe('practiceBackupCryptoEnvelope · T121', () => {
  it('round-trips with default 600,000 PBKDF2-SHA256 iterations and validates v2 envelope', async () => {
    const snapshot = {
      schemaVersion: 4,
      savedAt: '2026-12-21T08:00:00.000Z',
      stores: {
        'focus-tiger.journey-log.v1': { entries: [{ minutes: 15, note: '静坐' }] }
      }
    };
    const envelope = await encryptPracticeBackupEnvelope(snapshot, 'my-secret-passphrase');
    assert.equal(isPracticeBackupEnvelopeV2(envelope), true);
    assert.equal(envelope.v, PRACTICE_BACKUP_ENVELOPE_VERSION);
    assert.equal(envelope.alg, PRACTICE_BACKUP_ENVELOPE_ALG);
    assert.equal(envelope.kdf.name, PRACTICE_BACKUP_ENVELOPE_KDF_NAME);
    assert.equal(envelope.kdf.iter, PRACTICE_BACKUP_PBKDF2_DEFAULT_ITERATIONS);

    const valid = validatePracticeBackupEnvelopeV2(envelope);
    assert.equal(valid.ok, true);
    assert.equal(JSON.stringify(envelope).includes('静坐'), false);

    const dec = await decryptPracticeBackupEnvelope(envelope, 'my-secret-passphrase');
    assert.equal(dec.ok, true);
    if (dec.ok) {
      assert.deepEqual(dec.snapshot, snapshot);
      assert.equal(dec.key.extractable, false);
    }
  });

  it('returns wrong_passphrase when passphrase is incorrect', async () => {
    const envelope = await encryptPracticeBackupEnvelope(
      { schemaVersion: 4, savedAt: '2026-12-21T08:00:00.000Z', stores: {} },
      'correct-pass-123',
      { iterations: FAST_ITER }
    );
    const dec = await decryptPracticeBackupEnvelope(envelope, 'wrong-pass-456', FAST_VALIDATE);
    assert.equal(dec.ok, false);
    if (!dec.ok) {
      assert.equal(dec.reason, 'wrong_passphrase');
    }
  });

  it('generates a fresh random 12-byte IV on every encryption with the same key/salt', async () => {
    const saltBytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(saltBytes);
    const snap = { schemaVersion: 4, savedAt: '2026-12-21T08:00:00.000Z', stores: {} };
    const e1 = await encryptPracticeBackupEnvelope(snap, 'same-pass-1234', {
      iterations: FAST_ITER,
      saltBytes
    });
    const e2 = await encryptPracticeBackupEnvelope(snap, 'same-pass-1234', {
      iterations: FAST_ITER,
      saltBytes
    });
    assert.equal(e1.salt, e2.salt);
    assert.notEqual(e1.iv, e2.iv);
    assert.notEqual(e1.ct, e2.ct);
  });

  it('rejects tampered ciphertext or AAD header parameters', async () => {
    const envelope = await encryptPracticeBackupEnvelope(
      { schemaVersion: 4, savedAt: '2026-12-21T08:00:00.000Z', stores: { a: 1 } },
      'tamper-test-pass',
      { iterations: FAST_ITER }
    );
    // Tamper ciphertext byte
    const ctBytes = decodeBase64Url(envelope.ct);
    assert.ok(ctBytes);
    ctBytes[0] ^= 0xff;
    const tamperedCt = { ...envelope, ct: encodeBase64Url(ctBytes) };
    const decCt = await decryptPracticeBackupEnvelope(tamperedCt, 'tamper-test-pass', FAST_VALIDATE);
    assert.equal(decCt.ok, false);
    if (!decCt.ok) assert.equal(decCt.reason, 'wrong_passphrase');

    // Tamper kdf.iter (breaks AAD binding)
    const tamperedIter = { ...envelope, kdf: { ...envelope.kdf, iter: FAST_ITER + 1 } };
    const decIter = await decryptPracticeBackupEnvelope(
      tamperedIter,
      'tamper-test-pass',
      FAST_VALIDATE
    );
    assert.equal(decIter.ok, false);
    if (!decIter.ok) assert.equal(decIter.reason, 'wrong_passphrase');
  });

  it('strictly validates v2 envelope structure and 96 KiB UTF-8 byte ceiling', async () => {
    assert.equal(isPracticeBackupEnvelopeV2({ schemaVersion: 4, stores: {} }), false);
    assert.equal(validatePracticeBackupEnvelopeV2({ schemaVersion: 4, stores: {} }).ok, false);

    const envelope = await encryptPracticeBackupEnvelope(
      { schemaVersion: 4, savedAt: '2026-12-21T08:00:00.000Z', stores: {} },
      'valid-pass-1234',
      { iterations: FAST_ITER }
    );
    // Extra top-level key rejected
    assert.equal(
      validatePracticeBackupEnvelopeV2({ ...envelope, extra: 1 }, FAST_VALIDATE).ok,
      false
    );
    // Oversized envelope rejected on encrypt
    const huge = { schemaVersion: 4, savedAt: '2026-12-21', stores: { big: 'x'.repeat(80 * 1024) } };
    await assert.rejects(
      () => encryptPracticeBackupEnvelope(huge, 'valid-pass-1234', { iterations: FAST_ITER }),
      (err) => err instanceof Error && err.message === 'envelope_too_large'
    );
    assert.equal(PRACTICE_BACKUP_ENVELOPE_MAX_BYTES, 96 * 1024);
  });

  it('validates passphrase length and generates strong suggested passphrases', () => {
    assert.deepEqual(validatePassphrase(''), { ok: false, reason: 'empty' });
    assert.deepEqual(validatePassphrase('   '), { ok: false, reason: 'empty' });
    assert.deepEqual(validatePassphrase('short7!'), { ok: false, reason: 'too_short' });
    assert.deepEqual(validatePassphrase('12345678'), { ok: true });

    const p1 = generateSuggestedPassphrase();
    const p2 = generateSuggestedPassphrase();
    assert.equal(validatePassphrase(p1).ok, true);
    assert.notEqual(p1, p2);
  });

  it('decodes unpadded base64url and rejects standard base64 chars or padding', () => {
    const bytes = new Uint8Array([0, 251, 255, 42, 99]);
    const enc = encodeBase64Url(bytes);
    assert.equal(/[+/=]/.test(enc), false);
    assert.deepEqual(decodeBase64Url(enc), bytes);
    assert.equal(decodeBase64Url('abc+def='), null);
  });
});
