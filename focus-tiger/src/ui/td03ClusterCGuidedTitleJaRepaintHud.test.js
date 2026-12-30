/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * TD-03 Cluster C:
 * - SC-05 desktop Guided Meditation title hidden under the Home v2 top bar.
 * - SC-09 L965/L1328 Home v2 left column + journey bar stay English after
 *   switching to Japanese; 追加 button bottom clipped.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  repaintHomeLayoutV2LocaleLabels,
  watchHomeLayoutV2LocaleLabels,
  resetHomeLayoutV2LeftLiveForTests
} from './homeLayoutV2LeftLive.js';
import { setLocale, getLocale, t } from '../locales/i18n.js';

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');

test('Guided Meditation card starts below the Home v2 top bar so its title is not covered', () => {
  const src = read('./GuidedMeditationUI.js');
  const m = src.match(/body\.ft-home-layout-v2 #guided-meditation \{([\s\S]*?)\n {6}\}/);
  assert.ok(m, 'wide Home v2 top rule for #guided-meditation missing');
  assert.match(m[1], /top:\s*calc\([\s\S]*var\(--ft-v2-topbar-height, 48px\)[\s\S]*var\(--ft-v2-topbar-gap, 8px\)/);
  // Title keeps its drag-chrome marker and visible styling.
  assert.match(src, /data-ft-glass-drag-chrome/);
  assert.match(src, /\.guided-meditation__title \{[\s\S]*?color: var\(--ft-text-primary/);
  assert.doesNotMatch(src, /\.guided-meditation__title \{[^}]*(display:\s*none|opacity:\s*0|visibility:\s*hidden)/);
});

test('Where card scroll viewport leaves room under the goals Add button', () => {
  const src = read('./homeLayoutV2DesignFreezeSkeleton.js');
  assert.match(src, /padding-bottom: 14px;\s*scroll-padding-bottom: 14px;/);
  assert.match(src, /repaintHomeLayoutV2LocaleLabels\(document, t\)/);
  assert.match(src, /watchHomeLayoutV2LocaleLabels\(\)/);
});

function makeDoc() {
  const calm = { textContent: 'Calm' };
  const hudState = { textContent: 'Calm' };
  const min = { textContent: '0 min' };
  const days = { textContent: '0 practice days' };
  const where = { textContent: 'Come practice once today', dataset: {} };
  const lis = ['First steps', 'Settling in', 'Regular pace', 'Long companion'].map((s) => ({ textContent: s, dataset: {}, classList: { toggle() {} } }));
  const strip = { dataset: { journeyStage: '' }, querySelectorAll: () => lis };
  const doc = {
    getElementById(id) {
      if (id === 'hud-state') return hudState;
      if (id === 'hud-time') return { textContent: '00:00' };
      if (id === 'focus-hud') return {};
      return null;
    },
    querySelector(sel) {
      return {
        '.ft-home-v2-calm-copy strong': calm,
        '.ft-home-v2-calm-copy span': { textContent: '00:00' },
        '.ft-home-v2-today-min': min,
        '.ft-home-v2-today-days': days,
        '.ft-home-v2-where-copy': where,
        '.ft-home-v2-journey-strip': strip
      }[sel] ?? null;
    }
  };
  return { doc, calm, hudState, min, days, where, lis };
}

test('repaintHomeLayoutV2LocaleLabels rewrites left column + journey labels in Japanese', () => {
  const prev = getLocale();
  try {
    setLocale('ja', { persist: false });
    const s = makeDoc();
    s.hudState.textContent = t('STATE_IDLE'); // FocusHUD rebuilt in ja
    repaintHomeLayoutV2LocaleLabels(s.doc, t);
    assert.equal(s.calm.textContent, t('STATE_IDLE'));
    assert.notEqual(s.calm.textContent, 'Calm');
    assert.equal(s.min.textContent, '準備ができたら');
    assert.equal(s.days.textContent, '静かな日 0');
    assert.equal(s.where.textContent, t('HOME_V2_WHERE_COPY'));
    assert.equal(s.lis[0].textContent, t('COMPANION_RHYTHM_LABEL_FIRST_STEPS'));
    assert.equal(s.lis[1].textContent, t('COMPANION_RHYTHM_LABEL_SETTLING_IN'));
    assert.equal(s.lis[3].textContent, t('COMPANION_RHYTHM_LABEL_LONG_COMPANION'));
  } finally {
    setLocale(prev, { persist: false });
  }
});

test('watchHomeLayoutV2LocaleLabels repaints on a live locale change', () => {
  const prev = getLocale();
  resetHomeLayoutV2LeftLiveForTests();
  const prevDoc = globalThis.document;
  try {
    setLocale('en', { persist: false });
    const s = makeDoc();
    globalThis.document = s.doc;
    watchHomeLayoutV2LocaleLabels();
    setLocale('ja', { persist: false });
    assert.equal(s.min.textContent, '準備ができたら');
    assert.equal(s.lis[2].textContent, t('COMPANION_RHYTHM_LABEL_REGULAR_PACE'));
  } finally {
    globalThis.document = prevDoc;
    setLocale(prev, { persist: false });
    resetHomeLayoutV2LeftLiveForTests();
  }
});
