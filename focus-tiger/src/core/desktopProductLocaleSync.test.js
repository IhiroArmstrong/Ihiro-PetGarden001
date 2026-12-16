/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  syncDesktopProductLocale,
  wireDesktopProductLocaleSync
} from './desktopProductLocaleSync.js';

describe('desktopProductLocaleSync', () => {
  it('calls desktopShell.setProductLocale when bridge exists', () => {
    let called = '';
    globalThis.window = {
      desktopShell: {
        setProductLocale: (locale) => {
          called = locale;
        }
      }
    };
    syncDesktopProductLocale('ja');
    assert.equal(called, 'ja');
    delete globalThis.window;
  });

  it('wires boot locale and onLocaleChange', () => {
    const calls = [];
    globalThis.window = {
      desktopShell: {
        setProductLocale: (locale) => {
          calls.push(locale);
        }
      }
    };
    wireDesktopProductLocaleSync({
      getLocale: () => 'en',
      onLocaleChange: (cb) => {
        cb('ja');
      }
    });
    assert.deepEqual(calls, ['en', 'ja']);
    delete globalThis.window;
  });
});