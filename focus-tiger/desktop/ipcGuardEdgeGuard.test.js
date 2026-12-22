/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard for desktop/ipcGuard.js: cloud path allowlist, external URL allowlist,
// checkout-return URL check, method/body rules and stable error detail. Pure Node.

import assert from 'node:assert/strict';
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

describe('ipcGuard cloud API path allowlist', () => {
  it('rejects non-strings and paths outside /api/ without throwing', () => {
    for (const v of [undefined, null, 0, 42, true, {}, [], ['/api/x'], Symbol('api'), () => {}]) {
      assert.equal(isAllowedCloudApiPath(v), false, String(typeof v));
    }
    for (const v of ['', '/', '/api', '/apix/y', 'api/x', ' /api/x', 'https://evil.com/api/x', '//evil.com/api/x', '/API/x']) {
      assert.equal(isAllowedCloudApiPath(v), false, v);
    }
    assert.equal(isAllowedCloudApiPath('/api/'), true);
    assert.equal(isAllowedCloudApiPath('/api/entitlement/status'), true);
  });

  it('rejects traversal in literal, encoded, double and triple encoded form', () => {
    for (const v of [
      '/api/../admin',
      '/api/..',
      '/api/%2e%2e/admin',
      '/api/%2E%2E/admin',
      '/api/.%2e/admin',
      '/api/%252e%252e/admin',
      '/api/%25252e%25252e/admin',
      '/api/..\\admin',
      '/api/%2e%2e%2fadmin',
      '/api/%2e%2e%5cadmin'
    ]) {
      assert.equal(isAllowedCloudApiPath(v), false, v);
    }
  });

  it('rejects malformed percent-encoding instead of throwing URIError', () => {
    for (const v of ['/api/%', '/api/%E0%A4%A', '/api/%zz', '/api/%c0%ae%c0%ae/x', '/api/%2']) {
      assert.doesNotThrow(() => isAllowedCloudApiPath(v));
      assert.equal(isAllowedCloudApiPath(v), false, v);
    }
  });

  it('rejects query, hash, whitespace, control characters and backslashes', () => {
    for (const v of [
      '/api/x?y=1',
      '/api/x#frag',
      '/api/x y',
      '/api/x\ty',
      '/api/x\ny',
      '/api/x\0',
      '/api/x%00',
      '/api/x%0d%0a',
      '/api/x\\y',
      '/api/x%5cy'
    ]) {
      assert.equal(isAllowedCloudApiPath(v), false, JSON.stringify(v));
    }
  });

  it('keeps encoded slashes and dot segments that stay under /api/ (documented behaviour)', () => {
    assert.equal(isAllowedCloudApiPath('/api//evil'), true);
    assert.equal(isAllowedCloudApiPath('/api/./x'), true);
    assert.equal(isAllowedCloudApiPath('/api/%2F%2Fevil.com'), true);
  });
});

describe('ipcGuard desktop cloud method and body', () => {
  const share = '/api/custom-ritual-shares/abcdefghij';

  it('defaults missing method to POST and accepts POST / DELETE case-insensitively', () => {
    for (const m of [undefined, null, '', 'POST', 'post', 'Delete', 'delete']) {
      assert.equal(isAllowedDesktopCloudMethod('/api/anything', m), true, String(m));
    }
  });

  it('allows GET only for the custom ritual share id shape', () => {
    assert.equal(isAllowedDesktopCloudMethod(share, 'GET'), true);
    assert.equal(isAllowedDesktopCloudMethod(share, 'get'), true);
    assert.equal(isAllowedDesktopCloudMethod('/api/custom-ritual-shares/short', 'GET'), false);
    assert.equal(isAllowedDesktopCloudMethod(share + '/extra', 'GET'), false);
    assert.equal(isAllowedDesktopCloudMethod('/api/custom-ritual-shares/abcdefghij?x=1', 'GET'), false);
    assert.equal(isAllowedDesktopCloudMethod(null, 'GET'), false);
    assert.equal(isAllowedDesktopCloudMethod(undefined, 'GET'), false);
    assert.equal(CUSTOM_RITUAL_SHARE_GET_PATH_RE.test('__proto__'), false);
  });

  it('refuses other verbs', () => {
    for (const m of ['PUT', 'PATCH', 'HEAD', 'OPTIONS', 'TRACE', '__proto__', 'constructor']) {
      assert.equal(isAllowedDesktopCloudMethod(share, m), false, m);
    }
  });

  it('never sends a body on GET and defaults empty bodies to {}', () => {
    assert.equal(desktopCloudFetchBody('GET', '{"a":1}'), undefined);
    assert.equal(desktopCloudFetchBody('get', 'x'), undefined);
    assert.equal(desktopCloudFetchBody('POST', null), '{}');
    assert.equal(desktopCloudFetchBody('POST', undefined), '{}');
    assert.equal(desktopCloudFetchBody('POST', ''), '{}');
    assert.equal(desktopCloudFetchBody('POST', '{"a":1}'), '{"a":1}');
    assert.equal(desktopCloudFetchBody(undefined, 0), '0');
  });
});

describe('ipcGuard external URL allowlist', () => {
  it('allows https only by default and blocks script, data, file and plain http schemes', () => {
    assert.equal(isAllowedExternalUrl('https://checkout.stripe.com/c/pay/cs_test'), true);
    assert.equal(isAllowedExternalUrl('HTTPS://EXAMPLE.COM'), true);
    for (const v of [
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'data:text/html,<script>1<\/script>',
      'file:///etc/passwd',
      'file://app',
      'http://example.com',
      'http://127.0.0.1:8787',
      'http://localhost:8787',
      'focus-tiger://app/',
      'about:blank',
      'blob:https://example.com/x'
    ]) {
      assert.equal(isAllowedExternalUrl(v), false, v);
    }
  });

  it('allows loopback http only when explicitly enabled, and resists prefix / userinfo tricks', () => {
    const dev = { allowLocalHttp: true };
    assert.equal(isAllowedExternalUrl('http://127.0.0.1:8787/x', dev), true);
    assert.equal(isAllowedExternalUrl('http://LOCALHOST:8787/', dev), true);
    for (const v of [
      'http://localhost:5173.evil.com/',
      'http://localhost@evil.com/',
      'http://localhost.evil.com/',
      'http://127.0.0.1.evil.com/',
      'http://evil.com/?localhost',
      'http://[::1]/',
      'http://0.0.0.0/'
    ]) {
      assert.equal(isAllowedExternalUrl(v, dev), false, v);
    }
    for (const opts of [{}, { allowLocalHttp: 'true' }, { allowLocalHttp: 1 }]) {
      assert.equal(isAllowedExternalUrl('http://localhost/', opts), false);
    }
  });

  it('rejects non-strings, blanks and unparsable URLs without throwing', () => {
    for (const v of [undefined, null, 1, {}, [], '', '   ', 'https://', 'http://', 'not a url', '://x']) {
      assert.doesNotThrow(() => isAllowedExternalUrl(v, { allowLocalHttp: true }));
      assert.equal(isAllowedExternalUrl(v, { allowLocalHttp: true }), false, JSON.stringify(v));
    }
  });
});

describe('ipcGuard desktop checkout return URL', () => {
  it('accepts only the focus-tiger://app origin', () => {
    assert.equal(DESKTOP_CUSTOM_ORIGIN, 'focus-tiger://app');
    assert.equal(DESKTOP_CHECKOUT_SCHEME, 'focus-tiger');
    for (const v of ['focus-tiger://app', 'focus-tiger://app/', 'focus-tiger://app/index.html?product=1', ' focus-tiger://app/?x=1', 'focus-tiger://user@app/']) {
      assert.equal(isDesktopCheckoutReturnUrl(v), true, v);
    }
  });

  it('rejects other schemes, hosts, ports, encoded hosts and malformed input without throwing', () => {
    for (const v of [
      undefined,
      null,
      7,
      {},
      '',
      '  ',
      'focus-tiger://evil/',
      'focus-tiger://app.evil/',
      'focus-tiger://app:1234/',
      'focus-tiger://APP/',
      'FOCUS-TIGER://APP/',
      'focus-tiger:app',
      'focus-tiger:///app',
      'focus-tiger://%61pp/',
      'https://app/',
      'file://app',
      'javascript:focus-tiger://app',
      'http://'
    ]) {
      assert.doesNotThrow(() => isDesktopCheckoutReturnUrl(v));
      assert.equal(isDesktopCheckoutReturnUrl(v), false, JSON.stringify(v));
      assert.equal(desktopCheckoutReturnSearch(v), '', JSON.stringify(v));
    }
  });

  it('returns only the query string of an accepted return URL', () => {
    assert.equal(desktopCheckoutReturnSearch('focus-tiger://app/?product=1&pro_session=cs_1'), '?product=1&pro_session=cs_1');
    assert.equal(desktopCheckoutReturnSearch('focus-tiger://app/?product=1#frag'), '?product=1');
    assert.equal(desktopCheckoutReturnSearch('focus-tiger://app/'), '');
  });
});

describe('ipcGuard stable cloud error detail', () => {
  it('keeps snake_case codes and replaces everything else with the fallback', () => {
    assert.equal(stableCloudErrorDetail('wrong_passphrase', 'cloud_failed'), 'wrong_passphrase');
    assert.equal(stableCloudErrorDetail('  not_found  ', 'cloud_failed'), 'not_found');
    assert.equal(stableCloudErrorDetail('a'.repeat(64), 'cloud_failed'), 'a'.repeat(64));
    for (const v of [
      'a'.repeat(65),
      'HTTP 500',
      'Error: boom',
      'A_b',
      '1abc',
      '_abc',
      'a-b',
      'a b',
      '',
      null,
      undefined,
      0,
      {},
      ['not_found'],
      '__proto__'
    ]) {
      assert.equal(stableCloudErrorDetail(v, 'cloud_failed'), 'cloud_failed', JSON.stringify(v));
    }
  });
});
