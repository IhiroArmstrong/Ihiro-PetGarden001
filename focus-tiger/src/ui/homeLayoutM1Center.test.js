/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { WideIdleMoreMenu } from './WideIdleMoreMenu.js';
import { createHomeLayoutV2MicroRitualHandler } from '../core/homeLayoutV2PracticeHooks.js';

const here = dirname(fileURLToPath(import.meta.url));

describe('home layout M1 center', () => {
  it('Begin Practice on v2 calls the existing breath handler, not Sit', () => {
    const menuSrc = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(menuSrc, /_proxyHome\('micro-ritual'\)/);
    assert.match(menuSrc, /invokeHandler\(this\.handlers, 'onMicroRitual'\)/);
    assert.match(menuSrc, /const beginBlocked = v2 \? false : !sitOk/);

    assert.match(menuSrc, /isHomeLayoutV2Enabled\(\)\) \{\s*this\.clearStage\(\);\s*this\._proxyHome\('micro-ritual'\)/);
    assert.match(menuSrc, /this\._proxyHome\('sit'\)/);
    let breathOpens = 0;
    const menu = Object.create(WideIdleMoreMenu.prototype);
    menu.handlers = {
      onMicroRitual() {
        breathOpens += 1;
      }
    };
    menu._proxyHome('micro-ritual');
    assert.equal(breathOpens, 1);
  });

  it('the existing breath handler opens the duration picker and does not start a timer', () => {
    let opened = 0;
    let chrome = 0;
    const open = createHomeLayoutV2MicroRitualHandler({
      stateManager: { state: 'IDLE' },
      STATES: { FOCUSING: 'FOCUSING', CELEBRATE: 'CELEBRATE' },
      bootAmbientHints: { onboardingHints: { markSeen() {} } },
      beginMicroRitualChrome() {
        chrome += 1;
      },
      microRitualUI: () => ({
        openDurationPicker() {
          opened += 1;
        }
      }),
      resyncSessionChrome() {},
      syncOnboardingAutoHints() {}
    });
    open();
    assert.equal(opened, 1);
    assert.equal(chrome, 1);
  });

  it('centers the ready line and Begin Practice under the tiger without moving side bars', () => {
    const skeleton = readFileSync(
      join(here, 'homeLayoutV2DesignFreezeSkeleton.js'),
      'utf8'
    );
    assert.match(skeleton, /HOME_V2_CENTER_GREETING_TOP_RATIO = 0\.822/);
    assert.match(skeleton, /HOME_V2_CENTER_BUTTON_TOP_RATIO = 0\.873/);
    assert.match(skeleton, /#ft-home-idle-greeting[\s\S]*text-align:\s*center/);
    assert.match(skeleton, /#ft-home-idle-greeting[\s\S]*var\(--ft-v2-center-edge\)/);
    assert.match(skeleton, /#ft-wide-home-ctas[\s\S]*var\(--ft-v2-center-edge\)/);
    assert.doesNotMatch(skeleton, /--ft-v2-side:\s*\d+px/);
    assert.doesNotMatch(skeleton, /--ft-v2-bottom:\s*\d+px/);
  });
});
