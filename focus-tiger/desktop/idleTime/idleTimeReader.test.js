/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { createIdleTimeReader, readIdleTime } from './idleTimeReader.js';

const invalid = { ok: false, idleSeconds: null, reason: 'invalid-value' };
const unavailable = { ok: false, idleSeconds: null, reason: 'unavailable' };
const failed = { ok: false, idleSeconds: null, reason: 'read-failed' };

describe('#32-K2b read-only idle time reader', () => {
  it('reads the current idle seconds once per call with the injected receiver', () => {
    const monitor = {
      calls: 0,
      current: 42,
      getSystemIdleTime() {
        this.calls += 1;
        return this.current;
      }
    };
    const reader = createIdleTimeReader({ powerMonitor: monitor });
    assert.equal(monitor.calls, 0);
    assert.deepEqual(reader.read(), { ok: true, idleSeconds: 42 });
    assert.equal(monitor.calls, 1);
    monitor.current = 125.5;
    assert.deepEqual(reader.read(), { ok: true, idleSeconds: 125.5 });
    assert.equal(monitor.calls, 2);
    assert.deepEqual(readIdleTime(monitor), { ok: true, idleSeconds: 125.5 });
    assert.equal(monitor.calls, 3);
  });

  it('accepts zero as a valid idle time', () => {
    assert.deepEqual(readIdleTime({ getSystemIdleTime: () => 0 }), { ok: true, idleSeconds: 0 });
    const negativeZero = readIdleTime({ getSystemIdleTime: () => -0 });
    assert.deepEqual(negativeZero, { ok: true, idleSeconds: 0 });
    assert.equal(Object.is(negativeZero.idleSeconds, -0), false);
  });

  it('rejects non-number values without coercion', () => {
    let coerced = 0;
    const object = {
      valueOf() { coerced += 1; return 1; },
      toString() { coerced += 1; return '1'; }
    };
    // Objects used as assertion reports should not be coerced by the test either.
    const values = ['12', '0', '', null, undefined, true, false, [], [3], {}, new Number(3), 3n, Symbol('idle'), () => 1];
    for (const value of values) {
      assert.deepEqual(readIdleTime({ getSystemIdleTime: () => value }), invalid);
    }
    assert.deepEqual(readIdleTime({ getSystemIdleTime: () => object }), invalid);
    assert.equal(coerced, 0);
  });

  it('rejects negative seconds', () => {
    for (const value of [-1, -0.01, -Number.MAX_VALUE]) {
      assert.deepEqual(readIdleTime({ getSystemIdleTime: () => value }), invalid);
    }
  });

  it('rejects NaN', () => {
    assert.deepEqual(readIdleTime({ getSystemIdleTime: () => NaN }), invalid);
  });

  it('rejects positive and negative Infinity', () => {
    for (const value of [Infinity, -Infinity]) {
      assert.deepEqual(readIdleTime({ getSystemIdleTime: () => value }), invalid);
    }
  });

  it('falls back when the injected reader throws', () => {
    for (const error of [new Error('boom'), 'boom', null, undefined]) {
      assert.deepEqual(readIdleTime({ getSystemIdleTime() { throw error; } }), failed);
    }
  });

  it('falls back when powerMonitor or getSystemIdleTime is missing', () => {
    const monitors = [undefined, null, {}, { getSystemIdleTime: null }, { getSystemIdleTime: 12 }, 3, 'monitor'];
    for (const monitor of monitors) {
      assert.deepEqual(readIdleTime(/** @type {any} */ (monitor)), unavailable);
    }
    assert.deepEqual(readIdleTime(), unavailable);
    assert.deepEqual(createIdleTimeReader().read(), unavailable);
    assert.deepEqual(createIdleTimeReader(null).read(), unavailable);
  });

  it('never returns underlying error messages or stacks', () => {
    const error = new Error('private underlying failure');
    error.stack = 'private stack trace';
    const throwingGetter = {
      get getSystemIdleTime() { throw error; }
    };
    const results = [
      readIdleTime({ getSystemIdleTime() { throw error; } }),
      readIdleTime(/** @type {any} */ (throwingGetter)),
      createIdleTimeReader({ get powerMonitor() { throw error; } }).read(),
      readIdleTime({ getSystemIdleTime() { throw 'private underlying failure'; } })
    ];
    for (const result of results) {
      const text = JSON.stringify(result);
      assert.equal(text.includes('private'), false);
      assert.deepEqual(Object.keys(result).sort(), ['idleSeconds', 'ok', 'reason']);
      assert.equal(result.ok, false);
      assert.equal(result.idleSeconds, null);
    }
  });

  it('handles an unexpected rejected promise as an invalid value', async () => {
    const result = readIdleTime({ getSystemIdleTime: () => /** @type {any} */ (Promise.reject(new Error('private rejection'))) });
    assert.deepEqual(result, invalid);
    await new Promise((resolve) => setImmediate(resolve));
  });

  it('recovers on the next read after a failure', () => {
    let failNext = true;
    const reader = createIdleTimeReader({
      powerMonitor: {
        getSystemIdleTime() {
          if (failNext) throw new Error('temporary');
          return 7;
        }
      }
    });
    assert.deepEqual(reader.read(), failed);
    failNext = false;
    assert.deepEqual(reader.read(), { ok: true, idleSeconds: 7 });
  });

  it('only reads the injected method and does not access other capabilities', () => {
    const touched = [];
    const monitor = new Proxy({ getSystemIdleTime: () => 9 }, {
      get(target, key, receiver) {
        touched.push(key);
        return Reflect.get(target, key, receiver);
      },
      set() { throw new Error('unexpected write'); }
    });
    assert.deepEqual(createIdleTimeReader({ powerMonitor: monitor }).read(), { ok: true, idleSeconds: 9 });
    assert.deepEqual([...new Set(touched)], ['getSystemIdleTime']);
  });

  it('has no dependencies, input listeners, window inspection, timers, or storage', () => {
    const source = fs.readFileSync(new URL('./idleTimeReader.js', import.meta.url), 'utf8');
    const forbidden = [
      /\b(?:import|require|process|electron|fs)\b/,
      /key(?:board|down|up|press)|globalShortcut|uiohook|iohook/i,
      /\b(?:window|windows|BrowserWindow|desktopCapturer|screen)\b/,
      /getSources|getAllWindows|getFocusedWindow|getIdleState|getSystemIdleState/,
      /addEventListener|addListener|setInterval|setTimeout|\.on\s*\(/,
      /localStorage|sessionStorage|focus-tiger\.[\w-]+\.v1|writeFile/
    ];
    for (const pattern of forbidden) {
      assert.doesNotMatch(source, pattern);
    }
  });
});
