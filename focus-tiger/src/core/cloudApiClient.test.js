/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CLOUD_JSON_DEFAULT_TIMEOUT_MS,
  DEFAULT_CLOUD_API_BASE_URL,
  getCloudApiBaseUrl,
  postCloudJson
} from './cloudApiClient.js';

describe('getCloudApiBaseUrl', () => {
  it('is non-empty in the desktop shell without Vite env', () => {
    const url = getCloudApiBaseUrl({ desktopShell: { isDesktop: true } });
    assert.equal(url, DEFAULT_CLOUD_API_BASE_URL);
  });

  it('uses the page origin in Vite dev so :5174 can proxy /api', () => {
    assert.equal(
      getCloudApiBaseUrl(
        { location: { origin: 'http://127.0.0.1:5174' } },
        { viteDev: true }
      ),
      'http://127.0.0.1:5174'
    );
  });
});

describe('postCloudJson desktop IPC', () => {

  it('forwards DELETE method to the desktop shell', async () => {
    const body = await postCloudJson(
      '/api/custom-ritual-shares/AbCdefghij',
      { method: 'DELETE', body: '{"editToken":"tok"}' },
      {
        desktopShell: {
          cloudPostJson: async (path, raw, extra) => {
            assert.equal(path, '/api/custom-ritual-shares/AbCdefghij');
            assert.equal(raw, '{"editToken":"tok"}');
            assert.equal(extra.method, 'DELETE');
            return { ok: true, body: { ok: true, deleted: true } };
          }
        }
      }
    );
    assert.equal(body.deleted, true);
  });

  it('unwraps the main-process success envelope', async () => {
    const body = await postCloudJson(
      '/api/create-tip-checkout-session',
      { body: '{"email":"a@b.c"}' },
      {
        desktopShell: {
          isDesktop: true,
          cloudPostJson: async (path, raw) => {
            assert.equal(path, '/api/create-tip-checkout-session');
            assert.equal(raw, '{"email":"a@b.c"}');
            return {
              ok: true,
              body: { url: 'https://checkout.stripe.com/c/pay/cs_test' }
            };
          }
        }
      }
    );
    assert.equal(body.url, 'https://checkout.stripe.com/c/pay/cs_test');
  });

  it('surfaces envelope failures with HTTP status for existing UI catch paths', async () => {
    await assert.rejects(
      () =>
        postCloudJson(
          '/api/restore/request-otp',
          { body: '{}' },
          {
            desktopShell: {
              cloudPostJson: async () => ({
                ok: false,
                status: 429,
                detail: 'HTTP 429',
                body: { detail: 'rate limited' }
              })
            }
          }
        ),
      (err) => {
        // Raw `HTTP ${status}` detail converges to a stable code; status / body contract unchanged.
        assert.equal(err.message, 'cloud_http_error');
        assert.equal(err.status, 429);
        assert.equal(err.body.detail, 'rate limited');
        return true;
      }
    );
  });

  it('still surfaces thrown IPC failures so UI catch paths can show an error', async () => {
    await assert.rejects(
      () =>
        postCloudJson(
          '/api/restore/request-otp',
          { body: '{}' },
          {
            desktopShell: {
              cloudPostJson: async () => {
                const err = new Error('HTTP 429');
                err.status = 429;
                throw err;
              }
            }
          }
        ),
      (err) => {
        assert.equal(err.message, 'cloud_http_error');
        assert.equal(err.status, 429);
        return true;
      }
    );
  });

  it('fails hanging desktop IPC with 408 after timeoutMs', async () => {
    const started = Date.now();
    await assert.rejects(
      () =>
        postCloudJson(
          '/api/focus-circle',
          { body: '{}' },
          {
            timeoutMs: 40,
            desktopShell: {
              cloudPostJson: () => new Promise(() => {})
            }
          }
        ),
      (err) => {
        assert.equal(err.message, 'timeout');
        assert.equal(err.status, 408);
        return true;
      }
    );
    assert.ok(Date.now() - started < 1000);
  });

  it('exports a default click-mutation timeout', () => {
    assert.equal(CLOUD_JSON_DEFAULT_TIMEOUT_MS, 12000);
  });
});
