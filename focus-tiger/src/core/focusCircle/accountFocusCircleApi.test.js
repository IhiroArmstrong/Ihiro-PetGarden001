/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ACCOUNT_FOCUS_CIRCLE_BIND_PATH,
  ACCOUNT_FOCUS_CIRCLE_GET_PATH,
  ACCOUNT_FOCUS_CIRCLE_RESTORE_PATH,
  accountFocusCircleErrorCopyKey,
  bindAccountFocusCircle,
  classifyAccountFocusCircleError,
  getAccountFocusCircleStatus,
  resolveAccountDeviceToken,
  restoreAccountFocusCircle
} from './accountFocusCircleApi.js';
import {
  readFocusCircleMembership,
  writeFocusCircleMembership
} from '../focusCircleMembership.js';
import { writeMembershipDeviceCredential } from '../membershipDeviceCredential.js';
import { enablePracticeBackupOptIn } from '../practiceBackup/practiceBackupSync.js';
import t160Slice from '../../locales/slices/t160-k2-unified-account-hub.json' with { type: 'json' };

function memStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

function jsonResp(status, data) {
  const text = typeof data === 'string' ? data : JSON.stringify(data);
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return text;
    },
    async json() {
      return JSON.parse(text);
    }
  };
}

describe('accountFocusCircleApi (T160-K2)', () => {
  it('resolves deviceToken from practice backup opt-in or membership credential', () => {
    const s = memStorage();
    assert.equal(resolveAccountDeviceToken(s), null);

    writeMembershipDeviceCredential(s, {
      email: 'member@example.com',
      deviceToken: 'mem_token_1234567890abcdef'
    });
    assert.equal(resolveAccountDeviceToken(s), 'mem_token_1234567890abcdef');

    enablePracticeBackupOptIn(s, {
      email: 'member@example.com',
      deviceToken: 'pb_token_1234567890abcdef'
    });
    assert.equal(resolveAccountDeviceToken(s), 'pb_token_1234567890abcdef');
  });

  it('GET /api/account/focus-circle handles unbound and bound payloads with Bearer auth', async () => {
    const seen = [];
    const storage = memStorage();
    enablePracticeBackupOptIn(storage, {
      email: 'user@example.com',
      deviceToken: 'tok_bearer_1234567890123456'
    });

    const unbound = await getAccountFocusCircleStatus({
      storage,
      cloudBaseUrl: 'https://api.samatia.test/',
      fetchImpl: async (url, init) => {
        seen.push({ url, init });
        return jsonResp(200, { ok: true, schemaVersion: 1, bound: false });
      }
    });
    assert.equal(unbound.ok, true);
    assert.equal(unbound.bound, false);
    assert.equal(seen[0].url, 'https://api.samatia.test' + ACCOUNT_FOCUS_CIRCLE_GET_PATH);
    assert.equal(seen[0].init.method, 'GET');
    assert.equal(seen[0].init.headers.Authorization, 'Bearer tok_bearer_1234567890123456');

    const bound = await getAccountFocusCircleStatus({
      storage,
      cloudBaseUrl: 'https://api.samatia.test',
      fetchImpl: async () =>
        jsonResp(200, {
          ok: true,
          schemaVersion: 1,
          bound: true,
          memberId: 'mem-1',
          circleId: 'cir-1',
          boundAt: '2026-12-30T10:00:00Z',
          circle: { available: true, isMember: true, memberCount: 3 }
        })
    });
    assert.equal(bound.ok, true);
    assert.equal(bound.bound, true);
    assert.equal(bound.circleId, 'cir-1');
    assert.equal(bound.memberId, 'mem-1');
    assert.equal(bound.circle.memberCount, 3);
    assert.equal(bound.circle.available, true);
    assert.equal(bound.circle.isMember, true);
  });

  it('POST /api/account/focus-circle/bind sends strict 3-field whitelist and persists returned memberCredential', async () => {
    const storage = memStorage();
    writeFocusCircleMembership(storage, {
      circleId: 'cir-9',
      memberId: 'mem-9',
      code: 'ABCD23',
      memberCount: 2
    });
    let sentBody = null;
    let sentUrl = '';
    const res = await bindAccountFocusCircle({
      circleId: 'cir-9',
      memberId: 'mem-9',
      code: 'abcd23',
      extraEvilField: 'must-not-be-sent',
      nickname: 'must-not-be-sent',
      storage,
      deviceToken: 'tok_bind_1234567890123456',
      cloudBaseUrl: 'https://api.samatia.test',
      fetchImpl: async (url, init) => {
        sentUrl = url;
        sentBody = JSON.parse(init.body);
        return jsonResp(200, {
          ok: true,
          schemaVersion: 1,
          bound: true,
          idempotent: false,
          memberId: 'mem-9',
          circleId: 'cir-9',
          boundAt: '2026-12-30T11:00:00Z',
          memberCredential: 'cred_secret_xyz'
        });
      }
    });

    assert.equal(sentUrl, 'https://api.samatia.test' + ACCOUNT_FOCUS_CIRCLE_BIND_PATH);
    assert.deepEqual(Object.keys(sentBody).sort(), ['circleId', 'code', 'memberId']);
    assert.deepEqual(sentBody, { circleId: 'cir-9', memberId: 'mem-9', code: 'ABCD23' });
    assert.equal(res.ok, true);
    assert.equal(res.bound, true);
    assert.equal(res.memberCredential, 'cred_secret_xyz');

    const stored = readFocusCircleMembership(storage);
    assert.equal(stored.circleId, 'cir-9');
    assert.equal(stored.memberCredential, 'cred_secret_xyz');
  });

  it('POST /api/account/focus-circle/restore sends {} and writes restored identity into local Focus Circle store', async () => {
    const storage = memStorage();
    assert.equal(readFocusCircleMembership(storage), null);

    let sentBody = null;
    let sentUrl = '';
    const res = await restoreAccountFocusCircle({
      storage,
      deviceToken: 'tok_restore_1234567890123',
      cloudBaseUrl: 'https://api.samatia.test',
      fetchImpl: async (url, init) => {
        sentUrl = url;
        sentBody = JSON.parse(init.body);
        return jsonResp(200, {
          ok: true,
          schemaVersion: 1,
          restored: true,
          circleId: 'cir-restored',
          memberId: 'mem-restored',
          code: 'EFGH45',
          memberCount: 4,
          boundAt: '2026-12-30T12:00:00Z',
          memberCredential: 'cred_restored_999'
        });
      }
    });

    assert.equal(sentUrl, 'https://api.samatia.test' + ACCOUNT_FOCUS_CIRCLE_RESTORE_PATH);
    assert.deepEqual(sentBody, {});
    assert.equal(res.ok, true);
    assert.equal(res.restored, true);
    assert.equal(res.memberCount, 4);

    const local = readFocusCircleMembership(storage);
    assert.deepEqual(local, {
      circleId: 'cir-restored',
      memberId: 'mem-restored',
      code: 'EFGH45',
      memberCount: 4,
      memberCredential: 'cred_restored_999'
    });
  });

  it('maps every error status, 404/409 code, network failure, and undeployed Worker HTML to gentle localized copy', async () => {
    const cases = [
      [{ status: 401, errorCode: 'unauthorized' }, 'unauthorized'],
      [{ status: 403, errorCode: 'forbidden' }, 'forbidden'],
      [{ status: 404, errorCode: 'not_bound' }, 'not_bound'],
      [{ status: 404, errorCode: 'circle_not_found' }, 'circle_not_found'],
      [{ status: 404, isNonJson: true }, 'service_unavailable'],
      [{ status: 409, errorCode: 'email_bound_to_other_member' }, 'email_bound_to_other_member'],
      [{ status: 409, errorCode: 'member_bound_to_other_email' }, 'member_bound_to_other_email'],
      [{ status: 409, errorCode: 'circle_unavailable' }, 'circle_unavailable'],
      [{ status: 409, errorCode: 'not_member' }, 'not_member'],
      [{ status: 409, errorCode: 'something_else' }, 'conflict'],
      [{ status: 429, errorCode: 'rate_limited' }, 'rate_limited'],
      [{ status: 503, errorCode: 'service_unavailable' }, 'service_unavailable'],
      [{ isNetworkError: true }, 'network'],
      [{ status: 200, isNonJson: true }, 'service_unavailable']
    ];

    for (const [input, expected] of cases) {
      const code = classifyAccountFocusCircleError(input);
      assert.equal(code, expected);
      const key = accountFocusCircleErrorCopyKey(code);
      for (const loc of ['en', 'ja', 'zh']) {
        const text = t160Slice[loc]?.[key] || '';
        assert.ok(text.length > 6, `copy missing for ${key} (${loc})`);
        assert.doesNotMatch(text, /email_bound_to_other_member|member_bound_to_other_email|circle_unavailable|not_member|not_bound|circle_not_found|409|404|503|TypeError/);
      }
    }

    // End-to-end network error & HTML 404 from old Worker
    const netErr = await getAccountFocusCircleStatus({
      deviceToken: 'tok_1234567890123456',
      cloudBaseUrl: 'https://api.samatia.test',
      fetchImpl: async () => {
        throw new TypeError('fetch failed ECONNREFUSED');
      }
    });
    assert.deepEqual(netErr, { ok: false, errorCode: 'network' });

    const html404 = await getAccountFocusCircleStatus({
      deviceToken: 'tok_1234567890123456',
      cloudBaseUrl: 'https://api.samatia.test',
      fetchImpl: async () => jsonResp(404, '<html><body>Not Found</body></html>')
    });
    assert.deepEqual(html404, { ok: false, errorCode: 'service_unavailable' });
  });
});
