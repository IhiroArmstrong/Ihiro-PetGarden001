/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  watchHomeLayoutV2CalmFace,
  resetHomeLayoutV2LeftLiveForTests
} from './homeLayoutV2LeftLive.js';

test('homeLayoutV2Phase2 includes current locale in sync opts, journey dirty check, and heatmap frame key', () => {
  const src = fs.readFileSync(
    new URL('./homeLayoutV2Phase2.js', import.meta.url),
    'utf8'
  );
  assert.match(src, /import\s*\{[^}]*\bgetLocale\b[^}]*\}\s*from\s*'\.\.\/locales\/i18n\.js'/);
  assert.match(src, /locale:\s*getLocale\(\)/);
  assert.match(src, /prev\.locale\s*!==\s*next\.locale/);
  assert.match(src, /prev\.locale\s*===\s*next\.locale/);
  assert.match(src, /const frameKey\s*=\s*\[\s*getLocale\(\)/);
});

test('watchHomeLayoutV2CalmFace observes #focus-hud so innerHTML rebuild on locale switch updates Calm label', () => {
  resetHomeLayoutV2LeftLiveForTests();
  const prevMO = globalThis.MutationObserver;
  /** @type {Array<{ target: any, cb: () => void, disconnected: boolean }>} */
  const observers = [];
  globalThis.MutationObserver = class FakeMutationObserver {
    constructor(cb) {
      this.cb = cb;
      this.disconnected = false;
      this.target = null;
      observers.push(this);
    }
    observe(target) {
      this.target = target;
    }
    disconnect() {
      this.disconnected = true;
    }
  };

  try {
    const hudRoot = { id: 'focus-hud' };
    let hudStateText = 'Calm';
    const calmStrong = { textContent: 'Calm' };
    const calmClock = { textContent: '00:00' };

    const doc = {
      getElementById(id) {
        if (id === 'focus-hud') return hudRoot;
        if (id === 'hud-state') return { textContent: hudStateText };
        if (id === 'hud-time') return { textContent: '00:00' };
        return null;
      },
      querySelector(sel) {
        if (sel === '.ft-home-v2-calm-copy strong') return calmStrong;
        if (sel === '.ft-home-v2-calm-copy span') return calmClock;
        return null;
      }
    };

    watchHomeLayoutV2CalmFace(doc);
    assert.equal(observers.length, 1);
    assert.equal(observers[0].target, hudRoot);

    // Simulate FocusHUD._ensureElements() replacing innerHTML on live switch to ja
    hudStateText = '穏やか';
    observers[0].cb();
    assert.equal(calmStrong.textContent, '穏やか');
  } finally {
    resetHomeLayoutV2LeftLiveForTests();
    globalThis.MutationObserver = prevMO;
  }
});

test('watchHomeLayoutV2CalmFace re-binds if #hud-state node is replaced without #focus-hud wrapper', () => {
  resetHomeLayoutV2LeftLiveForTests();
  const prevMO = globalThis.MutationObserver;
  /** @type {Array<{ targets: any[], disconnected: boolean }>} */
  const observers = [];
  globalThis.MutationObserver = class FakeMutationObserver {
    constructor() {
      this.targets = [];
      this.disconnected = false;
      observers.push(this);
    }
    observe(target) {
      this.targets.push(target);
    }
    disconnect() {
      this.disconnected = true;
    }
  };

  try {
    let stateNode = { textContent: 'Calm' };
    const timeNode = { textContent: '00:00' };
    const doc = {
      getElementById(id) {
        if (id === 'hud-state') return stateNode;
        if (id === 'hud-time') return timeNode;
        return null;
      }
    };

    watchHomeLayoutV2CalmFace(doc);
    assert.equal(observers.length, 1);
    assert.equal(observers[0].disconnected, false);

    // Replace #hud-state node (simulating innerHTML rebuild)
    stateNode = { textContent: '穏やか' };
    watchHomeLayoutV2CalmFace(doc);
    assert.equal(observers.length, 2);
    assert.equal(observers[0].disconnected, true);
    assert.equal(observers[1].targets[0], stateNode);
  } finally {
    resetHomeLayoutV2LeftLiveForTests();
    globalThis.MutationObserver = prevMO;
  }
});
