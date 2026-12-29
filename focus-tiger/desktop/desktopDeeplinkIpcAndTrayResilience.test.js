/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Resilience guard for the Electron desktop deep-link / IPC / tray policy boundary:
// desktop/practiceDeepLinkDispatch.js, checkoutReturnDelivery.js, ipcGuard.js,
// trayPolicy.js and productLocalePolicy.js (re-export of trayPolicy.js).
// Pure Node, no Electron. IPC senderFrame validation and pending deep-link
// queueing live in desktop/main.js, which is out of scope for this guard.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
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

const SHARE = 'abcdefghij';

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ft-deeplink-ipc-tray-'));
}

describe('practiceDeepLinkDispatch: malformed deep links never throw or leak', () => {
  it('classifies non-string, blank, illegal-scheme and host look-alike URLs as foreign', () => {
    for (const raw of [
      undefined,
      null,
      0,
      42n,
      true,
      {},
      [],
      Symbol('focus-tiger://app/?start=sit&min=5'),
      new URL('focus-tiger://app/?start=sit&min=5'),
      '',
      '   ',
      'https://app/?start=sit&min=5',
      'javascript:alert(1)',
      'file:///etc/passwd',
      'focus-tiger://evil/?start=sit&min=5',
      'focus-tiger://app.evil/?start=sit&min=5',
      'focus-tiger://APP/?start=sit&min=5',
      'focus-tiger://app\\..\\..\\etc?start=sit&min=5',
      'focus-tiger:app?start=sit&min=5',
      'focus-tiger:///app?start=sit&min=5',
    ]) {
      let out;
      assert.doesNotThrow(() => {
        out = classifyDesktopDeepLink(raw);
      }, String(typeof raw));
      assert.deepEqual(out, { kind: 'foreign', search: '' }, String(raw));
    }
  });

  it('rejects raw control characters / NUL and never forwards them', () => {
    for (const raw of [
      'focus-tiger://app/?practiceShare=' + SHARE + '\u0000',
      'focus-tiger://app/?practiceShare=abc\tdefghij',
      'focus-tiger://app/?start=sit&min=5\n',
      'focus-tiger://app/\n?start=sit&min=5',
      'focus-tiger://app/?start=sit&min=5#\u0000',
      '\u0001focus-tiger://app/?start=sit&min=5'
    ]) {
      const out = classifyDesktopDeepLink(raw);
      const clean = classifyDesktopDeepLink(raw.trim());
      if (raw.trim() === raw || /[\u0000-\u001f]/.test(raw.trim())) {
        // #2868: embedded or non-whitespace control characters reject the whole link.
        assert.deepEqual(out, { kind: 'foreign', search: '' }, JSON.stringify(raw));
      } else {
        // Surrounding whitespace such as a trailing newline is still trimmed.
        assert.ok(['practice', 'practiceShare'].includes(out.kind), JSON.stringify(raw));
        assert.deepEqual(out, clean, JSON.stringify(raw));
      }
      assert.doesNotMatch(out.search, /[\u0000-\u001f]/, JSON.stringify(raw));
      assert.doesNotMatch(desktopPracticeLoadUrl(out.search), /[\u0000-\u001f]/, JSON.stringify(raw));
      const withoutControls = raw.replace(/[\u0000-\u001f]/g, '');
      assert.ok(
        ['practice', 'practiceShare'].includes(classifyDesktopDeepLink(withoutControls).kind),
        JSON.stringify(raw)
      );
    }
  });

  it('treats prototype-like keys as plain query text and keeps share id bounds', () => {
    const proto = classifyDesktopDeepLink('focus-tiger://app/?__proto__=x&constructor=y&practiceShare=' + SHARE);
    assert.equal(proto.kind, 'practiceShare');
    assert.equal(Object.prototype.x, undefined);
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=__proto__').kind, 'open');
    // 'constructor' is 11 plain alphanumerics, so it is a syntactically valid share id.
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=constructor').kind, 'practiceShare');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=' + 'a'.repeat(9)).kind, 'open');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=' + 'a'.repeat(33)).kind, 'open');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=../../../../etc').kind, 'open');
    for (const q of ['start=__proto__&min=5', 'start=sit&min=__proto__', 'start=constructor&min=constructor', 'start=sit&min=Infinity', 'start=sit&min=NaN']) {
      assert.equal(classifyDesktopDeepLink('focus-tiger://app/?' + q).kind, 'discard', q);
    }
  });

  it('handles oversized URLs without throwing and keeps checkout ahead of practice', () => {
    const big = classifyDesktopDeepLink('focus-tiger://app/?practiceShare=' + 'a'.repeat(1_000_000));
    // #2868: URLs over 2048 characters are rejected entirely.
    assert.equal(big.kind, 'foreign');
    assert.equal(big.search, '');
    const many = classifyDesktopDeepLink('focus-tiger://app/?start=sit&min=5&' + 'a&'.repeat(5000));
    assert.equal(many.kind, 'foreign');
    assert.equal(many.search, '');
    // Shorter, still-invalid share ids and extra parameters retain their classification.
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=' + 'a'.repeat(1000)).kind, 'open');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?start=sit&min=5&' + 'a&'.repeat(100)).kind, 'practice');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?pro_session=cs_1&practiceShare=' + SHARE).kind, 'checkout');
  });

  it('classification is repeatable, so replayed / duplicate dispatch yields the same result', () => {
    const urls = [
      'focus-tiger://app/?practiceShare=' + SHARE,
      'focus-tiger://app/?start=breath&min=1',
      'focus-tiger://app/?tip=1',
      'focus-tiger://app/?start=walk',
      null
    ];
    const first = urls.map((u) => classifyDesktopDeepLink(u));
    for (let i = 0; i < 3; i += 1) assert.deepEqual(urls.map((u) => classifyDesktopDeepLink(u)), first);
    assert.deepEqual(first.map((c) => c.kind), ['practiceShare', 'practice', 'checkout', 'discard', 'foreign']);
  });

  it('load URL builder tolerates empty / non-string search and stays on the desktop origin', () => {
    for (const s of [undefined, null, '', '?']) assert.equal(desktopPracticeLoadUrl(s), 'focus-tiger://app/index.html?');
    for (const s of ['//evil.com/', '#//evil', 'a=b#/../../x', '?practiceShare=' + SHARE]) {
      const u = new URL(desktopPracticeLoadUrl(s));
      assert.equal(u.protocol, 'focus-tiger:', s);
      assert.equal(u.host, 'app', s);
    }
  });
});

describe('checkoutReturnDelivery: plan never loses the return query', () => {
  it('delivers in-page only for a shown document and loads once otherwise', () => {
    for (const pageUrl of ['focus-tiger://app/index.html', 'https://x/', 'http://127.0.0.1:5173/']) {
      assert.equal(planDesktopCheckoutReturn({ pageUrl, isLoading: false, search: '?pro_session=cs_1' }).mode, 'in-page', pageUrl);
      assert.equal(planDesktopCheckoutReturn({ pageUrl, isLoading: true, search: '?pro_session=cs_1' }).mode, 'load', pageUrl);
    }
    for (const pageUrl of ['', 'about:blank', 'file:///x', undefined, null]) {
      assert.equal(planDesktopCheckoutReturn({ pageUrl, isLoading: false, search: '?pro_session=cs_1' }).mode, 'load', String(pageUrl));
    }
  });

  it('keeps the checkout query (plus product=1) in both modes and is replay-safe', () => {
    const input = { pageUrl: 'focus-tiger://app/index.html', isLoading: false, search: '?membership_session=cs_2&cancel=1' };
    const a = planDesktopCheckoutReturn(input);
    const b = planDesktopCheckoutReturn(input);
    assert.deepEqual(a, b);
    assert.equal(a.search, 'membership_session=cs_2&cancel=1&product=1');
    assert.equal(planDesktopCheckoutReturn({ ...input, isLoading: true }).search, a.search);
  });

  it('percent-encodes control characters and keeps prototype-like keys as plain text', () => {
    const plan = planDesktopCheckoutReturn({ search: '?a=b\r\nX: y&__proto__=1&constructor=2' });
    assert.doesNotMatch(plan.search, /[\u0000-\u001f]/);
    assert.equal(plan.search, 'a=b%0D%0AX%3A+y&__proto__=1&constructor=2&product=1');
    assert.equal(Object.prototype['1'], undefined);
    for (const search of [undefined, null, '', '?', 0, false]) {
      assert.equal(planDesktopCheckoutReturn({ search }).search, 'product=1', String(search));
    }
  });
});

describe('ipcGuard: URL / path allowlists fail closed', () => {
  it('checkout return URL check rejects non-strings, illegal schemes and look-alike hosts', () => {
    for (const raw of [undefined, null, 1, {}, [], Symbol('x'), '', '  ', 'https://app/?a=1', 'focus-tiger://evil/', 'focus-tiger://ap\u0000p/', 'not a url']) {
      assert.doesNotThrow(() => isDesktopCheckoutReturnUrl(raw));
      assert.equal(isDesktopCheckoutReturnUrl(raw), false, String(raw));
      assert.equal(desktopCheckoutReturnSearch(raw), '', String(raw));
    }
    assert.equal(isDesktopCheckoutReturnUrl('focus-tiger://app/?pro_session=cs_1#frag'), true);
    assert.equal(desktopCheckoutReturnSearch('focus-tiger://app/?pro_session=cs_1#frag'), '?pro_session=cs_1');
    assert.equal(desktopCheckoutReturnSearch('focus-tiger://app/?a=\u0000b'), '?a=%00b');
  });

  it('external URL allowlist refuses non-https schemes and non-strings without throwing', () => {
    for (const raw of [undefined, null, 1, {}, [], 'javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,x', 'http://example.com', 'http://127.0.0.1:8787/']) {
      assert.doesNotThrow(() => isAllowedExternalUrl(raw));
      assert.equal(isAllowedExternalUrl(raw), false, String(raw));
    }
    assert.equal(isAllowedExternalUrl('https://checkout.stripe.com/c/pay/cs_1'), true);
    assert.equal(isAllowedExternalUrl('http://127.0.0.1:8787/', { allowLocalHttp: true }), true);
    assert.equal(isAllowedExternalUrl('http://127.0.0.1:8787/', null), false);
  });

  it('cloud API path allowlist blocks traversal, control chars and non-strings', () => {
    for (const p of [undefined, null, {}, '/api/../admin', '/api/%2e%2e/admin', '/api/..%252f..%252f', '/api/\\..', '/api/\u0000', '/admin', '/api/x?y=1']) {
      assert.doesNotThrow(() => isAllowedCloudApiPath(p));
      assert.equal(isAllowedCloudApiPath(p), false, JSON.stringify(p));
    }
    assert.equal(isAllowedCloudApiPath('/api/custom-ritual-shares/' + SHARE), true);
  });

  it('cloud method and body helpers keep GET restricted to share reads', () => {
    assert.equal(isAllowedDesktopCloudMethod('/api/custom-ritual-shares/' + SHARE, 'GET'), true);
    assert.equal(isAllowedDesktopCloudMethod('/api/other', 'GET'), false);
    assert.equal(isAllowedDesktopCloudMethod(null, 'GET'), false);
    assert.equal(isAllowedDesktopCloudMethod('/api/x', 'PUT'), false);
    assert.equal(isAllowedDesktopCloudMethod('/api/x', undefined), true);
    assert.equal(desktopCloudFetchBody('GET', '{"a":1}'), undefined);
    assert.equal(desktopCloudFetchBody('POST', null), '{}');
  });

  it('stable error detail never returns raw exception text, paths or status lines', () => {
    for (const d of ['ENOENT: no such file or directory, open \'/Users/x\'', 'HTTP 500', 'Error: boom\n    at foo', {}, null, 5]) {
      assert.equal(stableCloudErrorDetail(d, 'cloud_http_error'), 'cloud_http_error', String(d));
    }
    assert.equal(stableCloudErrorDetail('wrong_passphrase', 'fb'), 'wrong_passphrase');
  });
});

describe('trayPolicy: resolveTrayIconPath degrades to null on boundary options', () => {
  it('returns null instead of throwing for missing, null or non-object options', () => {
    for (const opts of [undefined, null, 5, 'x', true, Symbol('o')]) {
      let out = 'unset';
      assert.doesNotThrow(() => {
        out = resolveIcon(opts);
      }, String(opts));
      assert.equal(out, null, String(opts));
    }
    assert.doesNotThrow(() => tray.resolveTrayIconPath());
    assert.equal(tray.resolveTrayIconPath(), null);
  });

  it('returns null for missing or non-string desktopDir', () => {
    for (const opts of [{}, { isPackaged: true }, { desktopDir: null }, { desktopDir: 5 }, { desktopDir: [] }, { desktopDir: {} }, { desktopDir: new String('/x') }]) {
      let out = 'unset';
      assert.doesNotThrow(() => {
        out = tray.resolveTrayIconPath(opts);
      }, JSON.stringify(opts));
      assert.equal(out, null, JSON.stringify(opts));
    }
  });

  it('returns null when an option getter throws', () => {
    for (const key of ['desktopDir', 'isPackaged', 'existsSync']) {
      const opts = { desktopDir: '/x', isPackaged: true, existsSync: () => true };
      Object.defineProperty(opts, key, {
        get() {
          throw new Error('boom-' + key);
        }
      });
      assert.equal(tray.resolveTrayIconPath(opts), null, key);
    }
    const proxy = new Proxy({}, {
      get() {
        throw new Error('boom-proxy');
      }
    });
    assert.equal(tray.resolveTrayIconPath(proxy), null);
  });

  it('keeps packaged vs dev resolution for valid options', () => {
    const seen = [];
    const existsSync = (p) => {
      seen.push(p);
      return true;
    };
    assert.equal(
      tray.resolveTrayIconPath({ desktopDir: '/app/desktop', isPackaged: true, existsSync }),
      path.join('/app/desktop', 'dist', 'icons', 'pwa-192.png')
    );
    assert.equal(
      tray.resolveTrayIconPath({ desktopDir: '/app/desktop', isPackaged: false, existsSync }),
      path.join('/app/desktop', '..', 'public', 'icons', 'pwa-192.png')
    );
    assert.equal(seen.length, 2);
    assert.equal(tray.resolveTrayIconPath({ desktopDir: '/app/desktop', isPackaged: true, existsSync: () => false }), null);
    assert.equal(
      tray.resolveTrayIconPath({
        desktopDir: '/app/desktop',
        isPackaged: true,
        existsSync: () => {
          throw new Error('EACCES');
        }
      }),
      null
    );
  });
});

function resolveIcon(opts) {
  return tray.resolveTrayIconPath(opts);
}

describe('trayPolicy / productLocalePolicy: locale fallback never crashes', () => {
  it('productLocalePolicy re-exports the trayPolicy implementations', () => {
    for (const name of ['productLocalePrefsPath', 'normalizeProductLocale', 'loadProductLocalePrefs', 'saveProductLocalePrefs', 'resolveTrayMenuLocale']) {
      assert.equal(localePolicy[name], tray[name], name);
    }
  });

  it('normalizes abnormal locales to en or ja without throwing', () => {
    for (const v of ['ja', 'JA', ' ja-JP ', 'ja-jp']) assert.equal(tray.normalizeProductLocale(v), 'ja', v);
    for (const v of [null, undefined, 5, true, {}, [], Symbol('ja'), '__proto__', 'constructor', 'zh-CN', 'ja_JP', '   ', 'ＪＡ', NaN, Infinity]) {
      let out;
      assert.doesNotThrow(() => {
        out = tray.normalizeProductLocale(v);
      }, String(typeof v));
      assert.equal(out, 'en', String(typeof v));
    }
  });

  it('tray labels fall back to English for abnormal locales and return fresh objects', () => {
    for (const l of [null, undefined, {}, '__proto__', 'constructor', 5, Symbol('ja')]) {
      assert.equal(tray.trayMenuLabels(l).show, 'Show', String(typeof l));
    }
    assert.equal(tray.trayMenuLabels('JA-jp').show, '表示');
    assert.notEqual(tray.trayMenuLabels('en'), tray.trayMenuLabels('en'));
  });

  it('resolveTrayMenuLocale follows only the product locale', () => {
    assert.equal(tray.resolveTrayMenuLocale({ productLocale: 'ja-JP', appLocale: 'zh-CN' }), 'ja');
    assert.equal(tray.resolveTrayMenuLocale({ productLocale: 'en', appLocale: 'ja-JP' }), 'en');
    assert.equal(tray.resolveTrayMenuLocale(), 'en');
    for (const v of [undefined, 5, 'ja', true]) assert.equal(tray.resolveTrayMenuLocale(v), 'en');
  });

  it('close / hide helpers are stable for ordinary state', () => {
    assert.equal(tray.shouldQuitOnWindowClose(), false);
    assert.equal(tray.shouldQuitOnWindowClose({ isQuitting: true }), true);
    assert.equal(tray.isTrayHideReason('tray'), true);
    assert.equal(tray.isTrayHideReason(null), false);
  });

  it('prefs load falls back to en for missing dirs and hostile files; save normalizes', () => {
    const dir = tmpDir();
    try {
      assert.equal(tray.loadProductLocalePrefs(path.join(dir, 'missing')), 'en');
      assert.equal(tray.loadProductLocalePrefs(null), 'en');
      fs.writeFileSync(tray.productLocalePrefsPath(dir), '{"__proto__":{"locale":"ja"}}');
      assert.equal(tray.loadProductLocalePrefs(dir), 'en');
      assert.deepEqual(tray.saveProductLocalePrefs(dir, { locale: ' JA ' }), { locale: 'ja' });
      assert.equal(tray.loadProductLocalePrefs(dir), 'ja');
      assert.deepEqual(tray.saveProductLocalePrefs(dir, { locale: '__proto__' }), { locale: 'en' });
      assert.equal(Object.prototype.locale, undefined);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
