/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard: local backup storage registry, Focus Coins wallet store and
// Yin's Art Collection checkout boundaries. Fully offline (in-memory storage,
// stubbed postJson / openUrl, no network, no Chromium).

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PRACTICE_BACKUP_EXPORT_KEYS,
  LOCAL_BACKUP_EXCLUDE_ROWS,
  LOCAL_BACKUP_NAMED_EXCLUDE_ROWS,
  LOCAL_BACKUP_RESET_ONLY_KEYS,
  listUnclassifiedResetKeys,
  listUnclassifiedNewResetKeys,
  isPracticeBackupExportKey
} from './practiceBackup/localBackupStorageRegistry.js';
import {
  FocusCoinsStore,
  FOCUS_COINS_STORAGE_KEY,
  parseFocusCoinsWallet,
  parseFocusCoinsAcquiredOn,
  unionOwnedIds
} from './focusCoinsStore.js';
import {
  beginYinArtCheckout,
  confirmYinArtReturnQuery,
  ensureArtSheetHd,
  verifyYinArtSignIn
} from './yinArtCollectionCheckout.js';
import { readYinArtNotice, visibleYinArtOwnership } from './yinArtCollection.js';

function memoryStorage(seed = {}) {
  const bag = new Map(Object.entries(seed));
  return {
    bag,
    failWrite: false,
    getItem(k) {
      return bag.has(k) ? bag.get(k) : null;
    },
    setItem(k, v) {
      if (this.failWrite) throw new DOMException('full', 'QuotaExceededError');
      bag.set(k, String(v));
    },
    removeItem(k) {
      bag.delete(k);
    }
  };
}

const NOW = () => new Date(2026, 11, 22, 10, 0, 0);

// Fixture keys assembled at runtime so they are not quoted `focus-tiger.*.v1`
// literals (localStateKeyLiteralScan reverse-scans every .js under src/).
const BRAND_NEW_FIXTURE_KEY = ['focus-tiger', 'brand-new', 'v1'].join('.');
const NEW_FIXTURE_KEY = ['focus-tiger', 'new', 'v1'].join('.');

describe('localBackupStorageRegistry edge guard', () => {
  it('export and exclude lists have no duplicates and never overlap', () => {
    const exclude = LOCAL_BACKUP_EXCLUDE_ROWS.map((r) => r.key);
    assert.equal(new Set(PRACTICE_BACKUP_EXPORT_KEYS).size, PRACTICE_BACKUP_EXPORT_KEYS.length);
    assert.equal(new Set(exclude).size, exclude.length);
    assert.deepEqual(PRACTICE_BACKUP_EXPORT_KEYS.filter((k) => exclude.includes(k)), []);
    assert.equal(
      LOCAL_BACKUP_EXCLUDE_ROWS.length,
      LOCAL_BACKUP_NAMED_EXCLUDE_ROWS.length + LOCAL_BACKUP_RESET_ONLY_KEYS.length
    );
  });

  it('registry lists are frozen and every key is a focus-tiger.* string', () => {
    assert.ok(Object.isFrozen(PRACTICE_BACKUP_EXPORT_KEYS));
    assert.ok(Object.isFrozen(LOCAL_BACKUP_EXCLUDE_ROWS));
    for (const k of [...PRACTICE_BACKUP_EXPORT_KEYS, ...LOCAL_BACKUP_EXCLUDE_ROWS.map((r) => r.key)]) {
      assert.equal(typeof k, 'string');
      assert.match(k, /^focus-tiger\./);
    }
    for (const row of LOCAL_BACKUP_EXCLUDE_ROWS) {
      assert.ok(['exclude-derived', 'exclude-ephemeral', 'exclude-product'].includes(row.tier), row.key);
    }
  });

  it('sensitive / consent / journal keys are never exported', () => {
    for (const k of [
      'focus-tiger.practice-backup.v1',
      'focus-tiger.confide-consent.v1',
      'focus-tiger.growth-journal.v1',
      'focus-tiger.inner-mirror.v1',
      'focus-tiger.entitlement-cache.v1'
    ]) {
      assert.equal(isPracticeBackupExportKey(k), false, k);
    }
    assert.equal(isPracticeBackupExportKey('focus-tiger.focus-coins.v1'), true);
  });

  it('isPracticeBackupExportKey rejects non-string / prototype-like / coercible inputs', () => {
    const first = PRACTICE_BACKUP_EXPORT_KEYS[0];
    for (const bad of [undefined, null, '', 0, {}, [first], '__proto__', 'constructor', { toString: () => first }]) {
      assert.equal(isPracticeBackupExportKey(bad), false);
    }
  });

  it('listUnclassifiedResetKeys reports only keys missing from export and exclude', () => {
    const reset = [PRACTICE_BACKUP_EXPORT_KEYS[0], LOCAL_BACKUP_RESET_ONLY_KEYS[0], BRAND_NEW_FIXTURE_KEY];
    assert.deepEqual(listUnclassifiedResetKeys(reset), [BRAND_NEW_FIXTURE_KEY]);
    assert.deepEqual(listUnclassifiedResetKeys([]), []);
  });

  it('listUnclassifiedNewResetKeys ignores keys already on develop and handles missing develop list', () => {
    const develop = ['a'];
    assert.deepEqual(listUnclassifiedNewResetKeys(['a', NEW_FIXTURE_KEY], develop), [NEW_FIXTURE_KEY]);
    assert.deepEqual(listUnclassifiedNewResetKeys(['a'], null), []);
    assert.deepEqual(listUnclassifiedNewResetKeys([NEW_FIXTURE_KEY], []), [NEW_FIXTURE_KEY]);
  });
});

describe('FocusCoinsStore edge guard', () => {
  const seed = (obj) => memoryStorage({ [FOCUS_COINS_STORAGE_KEY]: typeof obj === 'string' ? obj : JSON.stringify(obj) });

  it('corrupt JSON / non-object / missing key falls back to an empty wallet', () => {
    for (const raw of ['{broken', 'null', '42', '"str"', '[]x']) {
      const st = new FocusCoinsStore({ storage: seed(raw), now: NOW });
      assert.equal(st.getBalance(), 0, raw);
    }
    assert.equal(new FocusCoinsStore({ storage: memoryStorage(), now: NOW }).getBalance(), 0);
    assert.equal(new FocusCoinsStore({ storage: null, now: NOW }).getBalance(), 0);
  });

  it('negative / NaN / string / fractional persisted balances are normalized', () => {
    assert.equal(new FocusCoinsStore({ storage: seed({ balance: -5 }), now: NOW }).getBalance(), 0);
    assert.equal(new FocusCoinsStore({ storage: seed({ balance: 'NaN' }), now: NOW }).getBalance(), 0);
    assert.equal(new FocusCoinsStore({ storage: seed({ balance: {} }), now: NOW }).getBalance(), 0);
    assert.equal(new FocusCoinsStore({ storage: seed({ balance: '12' }), now: NOW }).getBalance(), 12);
    assert.equal(new FocusCoinsStore({ storage: seed({ balance: 7.9 }), now: NOW }).getBalance(), 7);
  });

  it('regression: persisted 1e309 (Infinity) does not poison the balance or wipe it on reload', () => {
    const storage = seed('{"balance": 1e309, "dateKey": "2026-12-22"}');
    const st = new FocusCoinsStore({ storage, now: NOW });
    assert.equal(st.getBalance(), 0);
    st.commitGrant({ points: 3 });
    assert.equal(st.getBalance(), 3);
    assert.equal(JSON.parse(storage.getItem(FOCUS_COINS_STORAGE_KEY)).balance, 3);
    st.reloadFromStorage();
    assert.equal(st.getBalance(), 3);
    const again = new FocusCoinsStore({ storage, now: NOW });
    assert.equal(again.getBalance(), 3);
  });

  it('regression: non-finite grant points are ignored instead of turning the balance infinite', () => {
    const storage = memoryStorage();
    const st = new FocusCoinsStore({ storage, now: NOW });
    st.commitGrant({ points: 5 });
    st.commitGrant({ points: Infinity });
    st.commitGrant({ points: NaN });
    st.commitGrant({ points: -4 });
    st.commitGrant(undefined);
    assert.equal(st.getBalance(), 5);
    st.reloadFromStorage();
    assert.equal(st.getBalance(), 5);
  });

  it('regression: balance overflow keeps the previous finite balance', () => {
    const storage = memoryStorage();
    const st = new FocusCoinsStore({ storage, now: NOW });
    st.commitGrant({ points: 1e308 });
    st.commitGrant({ points: 1e308 });
    assert.ok(Number.isFinite(st.getBalance()));
    assert.equal(st.getBalance(), 1e308);
    st.reloadFromStorage();
    assert.equal(st.getBalance(), 1e308);
  });

  it('regression: redeem with a non-finite balance never persists null', () => {
    const storage = memoryStorage();
    const st = new FocusCoinsStore({ storage, now: NOW });
    st.commitGrant({ points: 9 });
    st.commitRedeem({ balance: '1e309' });
    const persisted = JSON.parse(storage.getItem(FOCUS_COINS_STORAGE_KEY)).balance;
    assert.equal(typeof persisted, 'number');
    assert.ok(Number.isFinite(st.getBalance()) && st.getBalance() >= 0);
  });

  it('redeem clamps negative balances to zero and unions owned ids (never shrinks)', () => {
    const st = new FocusCoinsStore({ storage: memoryStorage(), now: NOW });
    st.commitGrant({ points: 10 });
    st.commitRedeem({ balance: 4, ownedIds: ['a'] });
    st.commitRedeem({ balance: -3, ownedIds: ['b', 7, null] });
    const snap = st.getSnapshot();
    assert.equal(snap.balance, 0);
    assert.deepEqual(snap.ownedIds, ['a', 'b']);
    assert.equal(snap.acquiredOn.a, '2026-12-22');
  });

  it('equipTitle only accepts owned string ids; null unequips', () => {
    const st = new FocusCoinsStore({ storage: memoryStorage(), now: NOW });
    st.commitRedeem({ balance: 0, ownedIds: ['t1'] });
    assert.equal(st.equipTitle('nope'), false);
    assert.equal(st.equipTitle(5), false);
    assert.equal(st.equipTitle('t1'), true);
    assert.equal(st.getSnapshot().equippedTitle, 't1');
    assert.equal(st.equipTitle(null), true);
    assert.equal(st.getSnapshot().equippedTitle, null);
  });

  it('QuotaExceededError keeps the newer in-memory wallet until reload', () => {
    const storage = memoryStorage();
    const st = new FocusCoinsStore({ storage, now: NOW });
    st.commitGrant({ points: 2 });
    storage.failWrite = true;
    st.commitGrant({ points: 3 });
    assert.equal(st.getBalance(), 5);
    assert.equal(JSON.parse(storage.getItem(FOCUS_COINS_STORAGE_KEY)).balance, 2);
    storage.failWrite = false;
    st.commitGrant({ points: 1 });
    assert.equal(JSON.parse(storage.getItem(FOCUS_COINS_STORAGE_KEY)).balance, 6);
  });

  it('day rollover resets day counters but keeps balance', () => {
    let day = 22;
    const now = () => new Date(2026, 11, day, 10, 0, 0);
    const st = new FocusCoinsStore({ storage: memoryStorage(), now });
    st.commitGrant({ points: 4, nextDay: { durationGranted: 4 } });
    assert.equal(st.getSnapshot().day.durationGranted, 4);
    day = 23;
    const snap = st.getSnapshot();
    assert.equal(snap.balance, 4);
    assert.equal(snap.day.durationGranted, 0);
  });

  it('snapshots are copies: mutating them does not change the store', () => {
    const st = new FocusCoinsStore({ storage: memoryStorage(), now: NOW });
    st.commitRedeem({ balance: 0, ownedIds: ['x'] });
    const snap = st.getSnapshot();
    snap.ownedIds.push('evil');
    snap.balance = 999;
    assert.deepEqual(st.getSnapshot().ownedIds, ['x']);
    assert.equal(st.getBalance(), 0);
  });

  it('parse helpers tolerate garbage input', () => {
    assert.deepEqual(unionOwnedIds(null, ['a', 1, 'a']), ['a']);
    assert.deepEqual(parseFocusCoinsAcquiredOn({ a: '2026-1-1', b: '2026-01-01', z: '2026-01-01' }, ['a', 'b']), { b: '2026-01-01' });
    assert.deepEqual(parseFocusCoinsAcquiredOn('x', []), {});
    const w = parseFocusCoinsWallet({ ownedIds: 'nope', equippedTitle: 3, lifetimeMarks: 1 }, '2026-12-22');
    assert.deepEqual(w.ownedIds, []);
    assert.equal(w.equippedTitle, null);
    assert.deepEqual(w.lifetimeMarks, { honestyWake: false, activeRecover: false });
  });
});

describe('yinArtCollectionCheckout edge guard', () => {
  it('unknown / non-string artId fails without posting', async () => {
    let posted = 0;
    const postJson = async () => { posted += 1; return { url: 'https://checkout.stripe.com/x' }; };
    for (const artId of [undefined, '', 'nope', 42, { toString: () => 'gold-inlaid-ge' }]) {
      assert.deepEqual(await beginYinArtCheckout({ artId, postJson, openUrl: async () => {} }), { phase: 'failed', reason: 'unknown' });
    }
    assert.equal(posted, 0);
  });

  it('missing / non-string url, network error and openUrl failure map to unavailable without leaking errors', async () => {
    for (const body of [null, 'str', {}, { url: 5 }, { url: '' }]) {
      const r = await beginYinArtCheckout({ artId: 'gold-inlaid-ge', postJson: async () => body, openUrl: async () => {} });
      assert.deepEqual(r, { phase: 'failed', reason: 'unavailable' });
    }
    const net = await beginYinArtCheckout({ artId: 'gold-inlaid-ge', postJson: async () => { throw new Error('ECONNRESET secret stack'); }, openUrl: async () => {} });
    assert.deepEqual(net, { phase: 'failed', reason: 'unavailable' });
    let opened = 0;
    const ok = await beginYinArtCheckout({ artId: 'gold-inlaid-ge', postJson: async () => ({ url: 'https://checkout.stripe.com/x' }), openUrl: async () => { opened += 1; } });
    assert.deepEqual(ok, { phase: 'opening', reason: 'opening' });
    assert.equal(opened, 1);
  });

  it('sends the artId in the checkout body', async () => {
    let sent = null;
    await beginYinArtCheckout({
      artId: 'pale-jade-ding',
      postJson: async (path, init) => { sent = { path, body: JSON.parse(init.body) }; return { url: 'https://checkout.stripe.com/x' }; },
      openUrl: async () => {}
    });
    assert.equal(sent.path, '/api/create-art-collection-checkout-session');
    assert.equal(sent.body.artId, 'pale-jade-ding');
  });

  function confirmDeps(search, postJson) {
    const local = memoryStorage();
    const session = memoryStorage();
    const replaced = [];
    return { local, session, replaced, opts: { localStorage: local, sessionStorage: session, getSearch: () => search, replaceUrl: (p) => replaced.push(p), postJson } };
  }

  it('no art params / non cs_ session id is not consumed and does not call the server', async () => {
    let posted = 0;
    for (const search of ['', '?product=1', '?art_session=pi_123', '?art_session=', '?art_session=CS_upper']) {
      const d = confirmDeps(search, async () => { posted += 1; return {}; });
      assert.deepEqual(await confirmYinArtReturnQuery(d.opts), { consumed: false, owned: false, outcome: null });
      assert.deepEqual(d.replaced, []);
    }
    assert.equal(posted, 0);
  });

  it('cancel strips art params, keeps other query params and records a cancel notice', async () => {
    const d = confirmDeps('?product=1&art=cancel&art_session=cs_x', async () => { throw new Error('should not post'); });
    const r = await confirmYinArtReturnQuery(d.opts);
    assert.equal(r.outcome, 'cancel');
    assert.equal(d.replaced.length, 1);
    assert.ok(!d.replaced[0].includes('art'));
    assert.equal(readYinArtNotice(d.session).kind, 'cancel');
  });

  it('missing postJson, thrown errors and malformed paid records fail without ownership or leaked messages', async () => {
    const cases = [
      undefined,
      async () => { throw new Error('stripe down: sk_live_secret'); },
      async () => null,
      async () => 'garbage',
      async () => ({ owned: true, email: 'a@b.c', artId: 'moonlit-celadon-jar', ownedAt: '2026-10-03T00:00:00.000Z' }),
      async () => ({ owned: 'true', email: 'a@b.c', artId: 'moonlit-celadon-jar', ownedAt: 'x', receiptId: 'cs_1' })
    ];
    for (const postJson of cases) {
      const d = confirmDeps('?art_session=cs_test_1', postJson);
      const r = await confirmYinArtReturnQuery(d.opts);
      assert.deepEqual(r, { consumed: true, owned: false, outcome: 'failed' });
      assert.equal(readYinArtNotice(d.session).kind, 'failed');
      assert.ok(!JSON.stringify(readYinArtNotice(d.session)).includes('secret'));
    }
  });

  it('paid confirm grants once and a repeated return is idempotent', async () => {
    const paid = { owned: true, email: 'Yin@Example.com', artId: 'moonlit-celadon-jar', ownedAt: '2026-10-03T12:00:00.000Z', receiptId: 'cs_test_paid' };
    const d = confirmDeps('?product=1&art_session=cs_test_paid', async () => paid);
    const r1 = await confirmYinArtReturnQuery(d.opts);
    assert.equal(r1.outcome, 'success');
    const d2 = { ...d.opts };
    const r2 = await confirmYinArtReturnQuery(d2);
    assert.equal(r2.outcome, 'success');
    const owned = visibleYinArtOwnership(d.local, d.session);
    assert.deepEqual(Object.keys(owned), ['moonlit-celadon-jar']);
    assert.equal(owned['moonlit-celadon-jar'].ownedAt, '2026-10-03T12:00:00.000Z');
  });

  it('paid confirm for an unknown artId does not record ownership', async () => {
    const d = confirmDeps('?art_session=cs_test_paid', async () => ({ owned: true, email: 'a@b.c', artId: 'forged-piece', ownedAt: '2026-10-03T12:00:00.000Z', receiptId: 'cs_test_paid' }));
    await confirmYinArtReturnQuery(d.opts);
    assert.deepEqual(visibleYinArtOwnership(d.local, d.session), {});
  });

  it('ensureArtSheetHd rejects bad ids / receipts before posting and tolerates bad responses', async () => {
    let posted = 0;
    const postJson = async () => { posted += 1; return { downloads: [] }; };
    assert.equal(await ensureArtSheetHd({ receiptId: 'cs_1', sheetId: '', postJson }), false);
    assert.equal(await ensureArtSheetHd({ receiptId: 'pi_1', sheetId: 'moonlit-celadon-jar', postJson }), false);
    assert.equal(posted, 0);
    assert.equal(await ensureArtSheetHd({ receiptId: 'cs_1', sheetId: 'moonlit-celadon-jar', postJson }), false);
    assert.equal(await ensureArtSheetHd({ receiptId: 'cs_1', sheetId: 'moonlit-celadon-jar', postJson: async () => null }), false);
  });

  it('verifyYinArtSignIn maps rejection, malformed body and network errors to rejected', async () => {
    const local = memoryStorage();
    const session = memoryStorage();
    for (const postJson of [async () => ({ signedIn: false }), async () => ({ signedIn: true }), async () => null, async () => { throw new Error('offline'); }]) {
      assert.deepEqual(await verifyYinArtSignIn({ email: 'a@b.c', code: '123456', localStorage: local, sessionStorage: session, postJson }), { ok: false, reason: 'rejected' });
    }
  });
});
