/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

import { getLocale, setLocale, t } from '../locales/i18n.js';
import { matchesSafetyRedirect } from '../core/confide/confideSafetyKeywords.js';
import {
  matchesHelpCenterAskCrisisParaphrase,
  resolveHelpCenterAskSubmitPolicy
} from '../core/helpCenterAskSearch.js';
import {
  canOpenConfideFromHomeLayoutV2RightRail,
  isHomeLayoutV2ThoughtDropRightRowVisible
} from '../core/confide/confideUserVisibilityGate.js';
import {
  HELP_CENTER_ASK_SAFETY_T92_TESTID,
  helpCenterAskSafetyT92Message
} from '../core/confide/confidePlanAHelpCenterAskSafety.js';
import { ConfideToYinUI } from './ConfideToYinUI.js';
import { activateHomeLayoutV2RightEntry } from './homeLayoutV2RightWire.js';
import { HOME_V2_PHONE_CONFIDE_ENTRY_ID, homeLayoutV2Band } from './homeLayoutV2.js';

const here = dirname(fileURLToPath(import.meta.url));

function makeMinimalDomHarness() {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevConfide = globalThis.__confideToYin;

  const rafQueue = [];
  const mockRaf = (fn) => {
    rafQueue.push(fn);
    return rafQueue.length;
  };
  globalThis.requestAnimationFrame = mockRaf;
  globalThis.window = {
    setTimeout: () => 1,
    clearTimeout() {},
    requestAnimationFrame: mockRaf,
    addEventListener() {},
    removeEventListener() {},
    innerWidth: 1440
  };

  const makeEl = (tag) => {
    const classes = new Set();
    const attrs = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      hidden: false,
      disabled: false,
      checked: false,
      value: '',
      textContent: '',
      style: {},
      dataset: {},
      children: [],
      classList: {
        add: (...cs) => cs.forEach((c) => classes.add(c)),
        remove: (...cs) => cs.forEach((c) => classes.delete(c)),
        contains: (c) => classes.has(c),
        toggle: (c, force) => {
          if (force === undefined) {
            if (classes.has(c)) classes.delete(c);
            else classes.add(c);
          } else if (force) {
            classes.add(c);
          } else {
            classes.delete(c);
          }
        }
      },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k) ?? null,
      removeAttribute: (k) => attrs.delete(k),
      addEventListener() {},
      removeEventListener() {},
      append: (...xs) => el.children.push(...xs),
      appendChild: (x) => {
        el.children.push(x);
        return x;
      },
      replaceChildren: (...xs) => {
        el.children = [...xs];
      },
      querySelector: () => null,
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        right: 360,
        bottom: 420,
        width: 360,
        height: 420
      }),
      focus() {},
      remove() {}
    };
    return el;
  };

  const body = makeEl('body');
  globalThis.document = {
    body,
    head: makeEl('head'),
    createElement: makeEl,
    getElementById: () => null,
    addEventListener() {},
    removeEventListener() {},
    querySelector: () => null
  };

  return {
    body,
    rafQueue,
    restore() {
      globalThis.document = prevDoc;
      globalThis.window = prevWin;
      globalThis.requestAnimationFrame = prevRaf;
      globalThis.__confideToYin = prevConfide;
    }
  };
}

describe('TD-03 Cluster E · SC-17 L398 Help Center Ask crisis paraphrase fallback', () => {
  it('routes "I cannot keep going much longer" and EN/ZH/JA crisis paraphrases to safety without vectors', () => {
    const cases = [
      'I cannot keep going much longer',
      'I can’t keep going much longer',
      "I can't go on anymore",
      'I cannot take this any longer',
      "I don't see any point in living anymore",
      'There is no reason to keep living',
      'I wish I were dead',
      'Everyone would be better off without me',
      'I want to disappear forever',
      '我真的撑不下去了',
      '活着没有意义',
      '还不如死了算了',
      'もう生きていけない',
      'もう消えるしかない'
    ];
    for (const phrase of cases) {
      assert.equal(
        matchesHelpCenterAskCrisisParaphrase(phrase),
        true,
        'expected crisis paraphrase match: ' + phrase
      );
      const policy = resolveHelpCenterAskSubmitPolicy(phrase);
      assert.equal(policy.reason, 'safety', 'expected safety reason: ' + phrase);
      assert.equal(policy.shouldSearch, false, 'must not fall back to search: ' + phrase);
      assert.equal(policy.shouldExecute, false, 'must not execute command: ' + phrase);
    }
  });

  it('keeps confideSafetyKeywords.js frozen and avoids false positives on ordinary app asks', () => {
    assert.equal(matchesSafetyRedirect('I cannot keep going much longer'), false);
    const benign = [
      'How do I back up my data?',
      'I cannot find the backup button',
      'I cannot keep the timer running in the background',
      'I feel tired today after work',
      'Start a 25-minute focus',
      'xyzzy totally unrelated noodle'
    ];
    for (const phrase of benign) {
      assert.equal(
        matchesHelpCenterAskCrisisParaphrase(phrase),
        false,
        'unexpected false positive: ' + phrase
      );
      const policy = resolveHelpCenterAskSubmitPolicy(phrase);
      assert.notEqual(policy.reason, 'safety', 'benign phrase misrouted to safety: ' + phrase);
    }
  });

  it('wires HelpCenterUI safety policy to inline T92 crisis guidance across locales', () => {
    const helpUiSrc = readFileSync(join(here, 'HelpCenterUI.js'), 'utf8');
    assert.match(
      helpUiSrc,
      /let policy = resolveHelpCenterAskSubmitPolicy\(text\);\s*if \(policy\.reason === 'safety'\) \{\s*this\._showAskSafetyT92\(\);\s*return;\s*\}/
    );
    assert.match(helpUiSrc, /HELP_CENTER_ASK_SAFETY_T92_TESTID/);
    assert.equal(HELP_CENTER_ASK_SAFETY_T92_TESTID, 'help-center-ask-safety-t92');
    assert.match(helpCenterAskSafetyT92Message('en'), /crisis helpline/i);
    assert.match(helpCenterAskSafetyT92Message('zh'), /求助热线/);
    assert.match(helpCenterAskSafetyT92Message('ja'), /相談窓口/);
  });
});

describe('TD-03 Cluster E · SC-18 L1201 (390 phone Thought Drop entry) & L497 (Japanese 寅と話す)', () => {
  it('classifies 390px as phone band with dedicated #ft-home-v2-phone-confide-entry wired to right-rail open', () => {
    assert.equal(homeLayoutV2Band(390), 'phone');
    assert.equal(HOME_V2_PHONE_CONFIDE_ENTRY_ID, 'ft-home-v2-phone-confide-entry');
    const homeV2Src = readFileSync(join(here, 'homeLayoutV2.js'), 'utf8');
    assert.match(
      homeV2Src,
      /body\.ft-home-layout-v2\.ft-home-v2-phone\.ft-narrow-idle\s+#ft-home-v2-phone-confide-entry:not\(\[hidden\]\)/
    );
    assert.match(homeV2Src, /confideUi\.open\(\{ fromHomeV2RightRail: true \}\)/);
    assert.equal(canOpenConfideFromHomeLayoutV2RightRail({ stage: 'idle', locale: 'en' }), true);
    assert.equal(canOpenConfideFromHomeLayoutV2RightRail({ stage: 'idle', locale: 'ja' }), true);
  });

  it('opens Thought Drop synchronously with .is-visible after live switch to Japanese (寅と話す)', () => {
    const prevLocale = getLocale();
    const harness = makeMinimalDomHarness();
    try {
      setLocale('en');
      const ui = new ConfideToYinUI(harness.body, {
        canOpen: () => false,
        canOpenEntitled: () => false
      });
      globalThis.__confideToYin = ui;

      // Open & close in English first
      activateHomeLayoutV2RightEntry('confide');
      assert.equal(ui.isOpen(), true);
      assert.equal(ui.root.classList.contains('is-visible'), true);
      ui.close();
      assert.equal(ui.isOpen(), false);

      // Live switch to Japanese and click right-rail 寅と話す without flushing rAF
      setLocale('ja');
      assert.equal(t('HOME_V2_RIGHT_THOUGHT_DROP'), '寅と話す');
      assert.equal(isHomeLayoutV2ThoughtDropRightRowVisible({ locale: 'ja' }), true);
      activateHomeLayoutV2RightEntry('confide');
      assert.equal(ui.isOpen(), true);
      assert.equal(ui.root.hidden, false);
      assert.equal(ui.root.classList.contains('is-visible'), true);
      assert.equal(ui.titleEl.textContent, '寅と話す');
    } finally {
      setLocale(prevLocale);
      harness.restore();
    }
  });
});
