/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard for the Electron desktop main-process security & policy modules:
// desktop/ipcGuard.js, checkoutReturnDelivery.js, practiceDeepLinkDispatch.js,
// productLocalePolicy.js (re-export of trayPolicy.js) and trayPolicy.js.
// Pure Node, no Electron. IPC senderFrame validation and window queueing live in
// desktop/main.js, which is out of scope for this guard.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  CUSTOM_RITUAL_SHARE_GET_PATH_RE,
  DESKTOP_CHECKOUT_SCHEME,
  DESKTOP_CUSTOM_ORIGIN,
  desktopCheckoutReturnSearch,
  desktopCloudFetchBody,
  isAllowedCloudApiPath,
  isAllowedDesktopCloudMethod,
  isAllowedExternalUrl,
  isDesktopCheckoutReturnUrl,
  stableCloudErrorDetail
} from './ipcGuard.js';
import { planDesktopCheckoutReturn } from './checkoutReturnDelivery.js';
import { classifyDesktopDeepLink, desktopPracticeLoadUrl } from './practiceDeepLinkDispatch.js';
import * as localePolicy from './productLocalePolicy.js';
import * as tray from './trayPolicy.js';

const SHARE_PATH = '/api/custom-ritual-shares/abcdefghij';

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ft-desktop-edge-'));
}

describe('ipcGuard: cloud API path allowlist hardening', () => {
  it('rejects dot-dot segments in literal, single, double and triple encoded form', () => {
    let dots = '..';
    for (let depth = 0; depth <= 3; depth += 1) {
      assert.equal(isAllowedCloudApiPath(`/api/${dots}/admin`), false, `depth ${depth}`);
      assert.equal(isAllowedCloudApiPath(`/api/x/${dots}`), false, `depth ${depth} tail`);
      dots = dots.replace(/%/g, '%25').replace(/\./g, '%2e');
    }
  });

  it('rejects overlong UTF-8 dots, encoded backslashes and DEL / C1 kept as plain text do not crash', () => {
    assert.equal(isAllowedCloudApiPath('/api/%e0%80%ae/x'), false);
    assert.equal(isAllowedCloudApiPath('/api/%2e%2e%5cadmin'), false);
    assert.equal(isAllowedCloudApiPath('/api/%c0%ae%c0%ae/x'), false);
    for (const s of ['/api/x\u007f', '/api/x\u0085', '/api/\uff0e\uff0e/x']) {
      assert.doesNotThrow(() => isAllowedCloudApiPath(s), JSON.stringify(s));
      assert.equal(typeof isAllowedCloudApiPath(s), 'boolean');
    }
  });

  it('rejects paths carrying userinfo-like @, scheme or protocol-relative prefixes', () => {
    for (const s of ['//api/x', 'http://evil.com/api/x', '/api/x\\..\\..', '\\api\\x', '/api/x?y=1', '/api/x#y']) {
      assert.equal(isAllowedCloudApiPath(s), false, JSON.stringify(s));
    }
  });

  it('accepts plain nested API paths and returns a boolean for boxed strings without throwing', () => {
    for (const s of ['/api/health', '/api/a/b/c', '/api/custom-ritual-shares/abcdefghij']) {
      assert.equal(isAllowedCloudApiPath(s), true, s);
    }
    assert.equal(isAllowedCloudApiPath(new String('/api/health')), false);
  });
});

describe('ipcGuard: cloud method and body', () => {
  it('GET share regex is anchored and bounded to 10..32 alphanumerics', () => {
    assert.equal(CUSTOM_RITUAL_SHARE_GET_PATH_RE.test(SHARE_PATH), true);
    for (const s of [
      '/api/custom-ritual-shares/abcdefghi',
      '/api/custom-ritual-shares/' + 'a'.repeat(33),
      SHARE_PATH + '/x',
      'x' + SHARE_PATH,
      SHARE_PATH + '\n',
      '/api/custom-ritual-shares/abc-def-ghij',
      '/api/custom-ritual-shares/__proto__abc'
    ]) {
      assert.equal(CUSTOM_RITUAL_SHARE_GET_PATH_RE.test(s), false, JSON.stringify(s));
      assert.equal(isAllowedDesktopCloudMethod(s, 'GET'), false, JSON.stringify(s));
    }
  });

  it('stringifies odd methods and refuses verbs outside POST / DELETE / share GET', () => {
    assert.equal(isAllowedDesktopCloudMethod(SHARE_PATH, ['GET']), true);
    assert.equal(isAllowedDesktopCloudMethod('/api/x', ['GET']), false);
    for (const m of ['PUT', 'PATCH', 'OPTIONS', 'TRACE', 'CONNECT', '__proto__', 'constructor', 'POST\n']) {
      assert.equal(isAllowedDesktopCloudMethod('/api/x', m), false, JSON.stringify(m));
    }
    assert.equal(isAllowedDesktopCloudMethod('/api/x', ' delete '), false);
  });

  it('GET never carries a body; POST stringifies primitives and defaults nullish / empty to {}', () => {
    assert.equal(desktopCloudFetchBody('GET', '{"a":1}'), undefined);
    assert.equal(desktopCloudFetchBody('GET', '{"a":1}'), undefined);
    assert.equal(desktopCloudFetchBody('POST', null), '{}');
    assert.equal(desktopCloudFetchBody('POST', undefined), '{}');
    assert.equal(desktopCloudFetchBody('POST', ''), '{}');
    assert.equal(desktopCloudFetchBody(undefined, '{"a":1}'), '{"a":1}');
    assert.equal(desktopCloudFetchBody('DELETE', 0), '0');
    assert.equal(desktopCloudFetchBody('POST', false), 'false');
  });
});

describe('ipcGuard: external URL allowlist', () => {
  it('allows https with odd but https-only spellings and refuses non-https schemes', () => {
    for (const u of ['https:a.com', 'https://user:pw@a.com', 'HTTPS://A.COM/x', 'https://a.com/\n']) {
      assert.equal(isAllowedExternalUrl(u), true, JSON.stringify(u));
    }
    for (const u of ['blob:https://a.com/x', 'https://', 'https://[bad', 'ftps://a.com', ' about:blank', 'focus-tiger://app/']) {
      assert.equal(isAllowedExternalUrl(u), false, JSON.stringify(u));
    }
  });

  it('loopback http requires allowLocalHttp to be exactly boolean true', () => {
    for (const options of [undefined, null, {}, { allowLocalHttp: 'true' }, { allowLocalHttp: 1 }, { allowLocalHttp: false }]) {
      assert.equal(isAllowedExternalUrl('http://127.0.0.1:8787/', options), false, JSON.stringify(options));
    }
    assert.equal(isAllowedExternalUrl('http://127.0.0.1:8787/', { allowLocalHttp: true }), true);
    assert.equal(isAllowedExternalUrl('http://127.1/', { allowLocalHttp: true }), true);
    assert.equal(isAllowedExternalUrl('http://[::1]/', { allowLocalHttp: true }), false);
    assert.equal(isAllowedExternalUrl('http://0.0.0.0/', { allowLocalHttp: true }), false);
  });
});

describe('ipcGuard: checkout return URL and search', () => {
  it('exports the stable custom origin and scheme', () => {
    assert.equal(DESKTOP_CUSTOM_ORIGIN, 'focus-tiger://app');
    assert.equal(DESKTOP_CHECKOUT_SCHEME, 'focus-tiger');
  });

  it('strips fragments and keeps only the query of an accepted return URL', () => {
    assert.equal(desktopCheckoutReturnSearch('focus-tiger://app/?pro_session=cs_1#start=evil'), '?pro_session=cs_1');
    assert.equal(desktopCheckoutReturnSearch('focus-tiger://app/index.html?a=b'), '?a=b');
    assert.equal(desktopCheckoutReturnSearch('focus-tiger://app/'), '');
    assert.equal(desktopCheckoutReturnSearch('https://app/?a=b'), '');
    assert.equal(desktopCheckoutReturnSearch(null), '');
  });

  it('refuses control characters inside the host and look-alike hosts, tolerates URL-parser whitespace', () => {
    for (const u of ['focus-tiger://ap\u0000p/', 'focus-tiger://app%00/', 'focus-tiger://app:443/']) {
      assert.equal(isDesktopCheckoutReturnUrl(u), false, JSON.stringify(u));
    }
    assert.equal(isDesktopCheckoutReturnUrl('focus-tiger://app\n/?a=1'), true);
    assert.equal(isDesktopCheckoutReturnUrl('\tfocus-tiger://app/?a=1'), true);
    for (const v of [undefined, 0, {}, [], true, Symbol('x')]) {
      assert.equal(isDesktopCheckoutReturnUrl(v), false, String(typeof v));
    }
  });
});

describe('ipcGuard: stable cloud error detail', () => {
  it('keeps trimmed snake_case codes up to 64 chars and falls back otherwise', () => {
    assert.equal(stableCloudErrorDetail('a'.repeat(64), 'fb'), 'a'.repeat(64));
    assert.equal(stableCloudErrorDetail('a'.repeat(65), 'fb'), 'fb');
    assert.equal(stableCloudErrorDetail(' wrong_passphrase ', 'fb'), 'wrong_passphrase');
    for (const d of ['Wrong_Passphrase', 'wrong-passphrase', '1abc', '_abc', 'a b', 'HTTP 500', '__proto__', 'a\nb', { toString: () => 'ok_code' }, 5, null, undefined]) {
      assert.equal(stableCloudErrorDetail(d, 'fb'), 'fb', JSON.stringify(d) ?? String(d));
    }
    assert.equal(stableCloudErrorDetail('constructor', 'fb'), 'constructor');
  });
});

describe('checkoutReturnDelivery: plan edge guard', () => {
  it('adds product=1 only when the product key is absent (case-sensitive)', () => {
    assert.equal(planDesktopCheckoutReturn({ search: '?Product=1' }).search, 'Product=1&product=1');
    assert.equal(planDesktopCheckoutReturn({ search: '?product=0' }).search, 'product=0');
    assert.equal(planDesktopCheckoutReturn({ search: '?product=' }).search, 'product=');
  });

  it('percent-encodes fragments, newlines and NUL so the query cannot break out of the search', () => {
    assert.equal(planDesktopCheckoutReturn({ search: '?pro_session=a#b' }).search, 'pro_session=a%23b&product=1');
    assert.equal(planDesktopCheckoutReturn({ search: '?a=b\n' }).search, 'a=b%0A&product=1');
    assert.equal(planDesktopCheckoutReturn({ search: '?%00' }).search, '%00=&product=1');
    const long = planDesktopCheckoutReturn({ search: '?x=' + 'a'.repeat(20000) });
    assert.equal(long.search.length, 'x='.length + 20000 + '&product=1'.length);
  });

  it('passes prototype-like keys through as plain query text', () => {
    assert.equal(planDesktopCheckoutReturn({ search: '?__proto__=x&constructor=y' }).search, '__proto__=x&constructor=y&product=1');
    assert.equal({}.x, undefined);
  });

  it('primitive inputs behave like an empty plan; explicit null is outside the caller contract', () => {
    for (const v of [5, true]) {
      assert.deepEqual(planDesktopCheckoutReturn(v), { mode: 'load', search: 'product=1' });
    }
    assert.throws(() => planDesktopCheckoutReturn(null), TypeError);
  });

  it('does not treat non-string page URLs that stringify to a document prefix specially beyond String()', () => {
    assert.equal(planDesktopCheckoutReturn({ pageUrl: ['https://x/'], search: '' }).mode, 'in-page');
    assert.equal(planDesktopCheckoutReturn({ pageUrl: { toString: () => 'focus-tiger://app/' }, search: '' }).mode, 'in-page');
    assert.equal(planDesktopCheckoutReturn({ pageUrl: 'HTTPS://x/', search: '' }).mode, 'load');
  });
});

describe('practiceDeepLinkDispatch: classifier edge guard', () => {
  it('keeps practice intent when a fragment follows the query and ignores fragment-only params', () => {
    const a = classifyDesktopDeepLink('focus-tiger://app/?start=sit&min=5#x');
    assert.equal(a.kind, 'practice');
    assert.deepEqual(a.intent, { start: 'sit', minutes: 5 });
    assert.equal(classifyDesktopDeepLink('focus-tiger://app#?start=sit&min=5').kind, 'open');
  });

  it('discards prototype-like, scientific and fractional minutes and keeps decoded starts', () => {
    for (const q of ['start=__proto__', 'start=constructor', 'start=sit&min=1e1', 'start=sit&min=5.5', 'start=sit&min=Infinity', 'start=sit&min=-1']) {
      assert.equal(classifyDesktopDeepLink('focus-tiger://app/?' + q).kind, 'discard', q);
    }
    const ok = classifyDesktopDeepLink('focus-tiger://app/?start=%73it&min=%205%20');
    assert.equal(ok.kind, 'practice');
  });

  it('practiceShare bounds and precedence: empty / blank start falls through to a valid share id', () => {
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=' + 'a'.repeat(33)).kind, 'open');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=' + 'a'.repeat(9)).kind, 'open');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=__proto__').kind, 'open');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?start=&practiceShare=abcdefghij').kind, 'practiceShare');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=abcdefghij&start=%20').kind, 'practiceShare');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=abcdefghij&start=nope').kind, 'discard');
  });

  it('uppercase START is not the practice param; checkout requires a cs_ session or thanks flag', () => {
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?START=sit&min=5').kind, 'open');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?pro_session=cs_x').kind, 'checkout');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?pro_session=').kind, 'open');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?tip=1').kind, 'checkout');
  });

  it('classification is pure and repeatable (duplicate / re-entrant dispatch safe)', () => {
    const urls = ['focus-tiger://app/?start=sit&min=5', 'focus-tiger://app/?pro_session=cs_1', 'https://x/', null];
    const first = urls.map((u) => classifyDesktopDeepLink(u));
    for (let i = 0; i < 5; i += 1) {
      assert.deepEqual(urls.map((u) => classifyDesktopDeepLink(u)), first);
    }
  });
});

describe('practiceDeepLinkDispatch: load URL builder', () => {
  it('never leaves the desktop origin even when the query carries a fragment marker', () => {
    for (const s of ['#x', 'a=b#//evil', '?#@evil', 'a=b#/../../x']) {
      for (const dev of [false, true]) {
        const u = new URL(desktopPracticeLoadUrl(s, { isDev: dev }));
        if (dev) {
          assert.equal(u.origin, 'http://127.0.0.1:5173', s);
        } else {
          assert.equal(u.protocol, 'focus-tiger:', s);
          assert.equal(u.host, 'app', s);
        }
      }
    }
  });

  it('explicit null opts is outside the caller contract (default only applies to undefined)', () => {
    assert.equal(desktopPracticeLoadUrl('a=b', undefined), 'focus-tiger://app/index.html?a=b');
    assert.throws(() => desktopPracticeLoadUrl('a=b', null), TypeError);
  });
});

describe('productLocalePolicy / trayPolicy: locale normalization', () => {
  it('re-exports identical implementations', () => {
    for (const name of ['productLocalePrefsPath', 'normalizeProductLocale', 'loadProductLocalePrefs', 'saveProductLocalePrefs', 'resolveTrayMenuLocale']) {
      assert.equal(localePolicy[name], tray[name], name);
    }
  });

  it('underscore region tags such as ja_JP are not treated as ja (hyphen tags only)', () => {
    for (const v of ['ja_JP', 'ja_jp', 'JA_JP']) assert.equal(tray.normalizeProductLocale(v), 'en', v);
    for (const v of ['ja-JP', 'ja', ' JA-jp ']) assert.equal(tray.normalizeProductLocale(v), 'ja', v);
  });

  it('resolveTrayMenuLocale tolerates primitives but explicit null is outside the caller contract', () => {
    for (const v of [undefined, 5, 'ja', true]) assert.equal(tray.resolveTrayMenuLocale(v), 'en');
    assert.equal(tray.resolveTrayMenuLocale({ productLocale: 'ja-JP', appLocale: 'zh-CN' }), 'ja');
    assert.throws(() => tray.resolveTrayMenuLocale(null), TypeError);
  });

  it('tray labels: ja prefix match, zh kept for direct callers, prototype-like names fall back to English', () => {
    assert.equal(tray.trayMenuLabels('ja_JP').show, '表示');
    assert.equal(tray.trayMenuLabels(['ja']).show, '表示');
    assert.equal(tray.trayMenuLabels('zh-Hant').show, '显示');
    for (const l of ['constructor', '__proto__', 'toString', 'hasOwnProperty', Symbol('ja'), null, undefined, {}, ' ja']) {
      assert.equal(tray.trayMenuLabels(l).show, 'Show', String(typeof l === 'symbol' ? 'symbol' : l));
    }
    const keys = ['show', 'quit', 'preferences', 'alwaysOnTop', 'companionWindow', 'sitFullscreen', 'floatingMarker', 'hideInFullScreen'];
    for (const l of ['en', 'ja', 'zh']) {
      const labels = tray.trayMenuLabels(l);
      assert.deepEqual(Object.keys(labels).sort(), [...keys].sort());
      for (const k of keys) assert.ok(typeof labels[k] === 'string' && labels[k].length > 0, `${l}.${k}`);
      assert.notEqual(labels, tray.trayMenuLabels(l));
    }
  });
});

describe('trayPolicy: close / hide state and icon path', () => {
  it('red-close quits only for truthy isQuitting; primitives behave as not quitting; null is outside contract', () => {
    assert.equal(tray.shouldQuitOnWindowClose(), false);
    assert.equal(tray.shouldQuitOnWindowClose({}), false);
    for (const v of [5, 'x', true]) assert.equal(tray.shouldQuitOnWindowClose(v), false);
    assert.equal(tray.shouldQuitOnWindowClose({ isQuitting: true }), true);
    for (const v of [false, 0, '', null, undefined]) assert.equal(tray.shouldQuitOnWindowClose({ isQuitting: v }), false);
    assert.throws(() => tray.shouldQuitOnWindowClose(null), TypeError);
  });

  it('tray hide reason is exact and idempotent across repeated checks', () => {
    assert.equal(tray.HIDE_REASON_TRAY, 'tray');
    assert.equal(tray.HIDE_REASON_NONE, 'none');
    for (let i = 0; i < 3; i += 1) {
      assert.equal(tray.isTrayHideReason('tray'), true);
      for (const r of ['none', 'TRAY', ' tray', '', null, undefined, {}, ['tray']]) assert.equal(tray.isTrayHideReason(r), false, JSON.stringify(r));
    }
    assert.equal(tray.DESKTOP_DISPLAY_NAME, 'Samatia');
  });

  it('resolveTrayIconPath picks packaged vs dev location and degrades to null', () => {
    const seen = [];
    const exists = (p) => {
      seen.push(p);
      return true;
    };
    assert.equal(tray.resolveTrayIconPath({ desktopDir: '/app/desktop', isPackaged: true, existsSync: exists }), path.join('/app/desktop', 'dist', 'icons', 'pwa-192.png'));
    assert.equal(tray.resolveTrayIconPath({ desktopDir: '/app/desktop', isPackaged: false, existsSync: exists }), path.join('/app/desktop', '..', 'public', 'icons', 'pwa-192.png'));
    assert.equal(seen.length, 2);
    assert.equal(tray.resolveTrayIconPath({ desktopDir: '/definitely/missing', isPackaged: true }), null);
    assert.equal(tray.resolveTrayIconPath({ desktopDir: '/definitely/missing', isPackaged: false }), null);
    assert.equal(
      tray.resolveTrayIconPath({
        desktopDir: '/x',
        isPackaged: true,
        existsSync: () => {
          throw new Error('EACCES');
        }
      }),
      null
    );
    assert.equal(tray.resolveTrayIconPath({ desktopDir: '/x', isPackaged: true, existsSync: () => false }), null);
  });
});

describe('productLocalePolicy: prefs file edge guard', () => {
  it('save tolerates missing / null / string prefs and writes en; load reads ja only from a normalized file', () => {
    const dir = tmpDir();
    try {
      assert.deepEqual(tray.saveProductLocalePrefs(path.join(dir, 'a'), null), { locale: 'en' });
      assert.deepEqual(tray.saveProductLocalePrefs(path.join(dir, 'b')), { locale: 'en' });
      assert.deepEqual(tray.saveProductLocalePrefs(path.join(dir, 'c'), 'ja'), { locale: 'en' });
      assert.deepEqual(tray.saveProductLocalePrefs(path.join(dir, 'd'), { locale: 'JA-jp' }), { locale: 'ja' });
      assert.equal(tray.loadProductLocalePrefs(path.join(dir, 'd')), 'ja');
      // repeated saves are idempotent
      assert.deepEqual(tray.saveProductLocalePrefs(path.join(dir, 'd'), { locale: 'ja' }), { locale: 'ja' });
      assert.equal(fs.readFileSync(tray.productLocalePrefsPath(path.join(dir, 'd')), 'utf8'), '{"locale":"ja"}\n');
      assert.deepEqual(tray.saveProductLocalePrefs(path.join(dir, 'e'), JSON.parse('{"__proto__":{"locale":"ja"}}')), { locale: 'en' });
      assert.equal(tray.loadProductLocalePrefs(path.join(dir, 'e')), 'en');
      assert.equal({}.locale, undefined);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('save to a path whose parent is a file fails loudly rather than reporting success', () => {
    const dir = tmpDir();
    try {
      const file = path.join(dir, 'not-a-dir');
      fs.writeFileSync(file, 'x');
      assert.throws(() => tray.saveProductLocalePrefs(path.join(file, 'sub'), { locale: 'ja' }));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
