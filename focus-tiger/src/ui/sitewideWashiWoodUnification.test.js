/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const theme = readFileSync(new URL('../styles/washi-wood-theme.css', import.meta.url), 'utf8');
const site = readFileSync(new URL('../styles/washi-wood-sitewide.css', import.meta.url), 'utf8');
const indexHtml = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

const CATEGORIES = {
  topBarPopoversAndAccount: [
    '#help-center',
    '#email-journey-restore-panel',
    '#yin-support-modal',
    '#yin-membership-card',
    '#in-app-notification-center-panel',
    '.ambient-soundscape__panel',
    '.ft-wide-more__menu',
    '#language-preference-panel',
    '#onboarding-privacy-sheet'
  ],
  corePracticePanels: [
    '#simple-sit-overlay .simple-sit-card',
    '#focus-duration-picker',
    '#confide-to-yin-card',
    '#guided-meditation',
    '#custom-rituals-library-panel',
    '#ground-exercise-choice'
  ],
  leftRailExpandedPages: [
    '#growth-journey-detail',
    '#journey-log',
    '.reflection-collection-panel__panel',
    '.reflection-periodic-lookback__panel',
    '#focus-circle-panel',
    '.qc-shared-layer .qc-panel',
    '.quiet-wisdom__panel',
    '.qwc-collection .qwc-panel',
    '.growth-portfolio__panel',
    '.ft-clarity-weekly-card',
    '.ft-inner-capability-timeline-card',
    '#yin-coin-panel'
  ],
  preferencesAndToasts: [
    '#local-practice-data-panel',
    '#reminder-preference-panel',
    '#work-end-preference-panel',
    '[class$="-pref__panel"]',
    '.apple-focus-companion-preference',
    '.apple-widget-card',
    '.mac-menubar-settings-card',
    '.qww-card',
    '.quiet-moments-and-focus-toast',
    '#mindful-acknowledge-toast',
    '#voice-command-undo-toast',
    '#ft-soft-update-prompt'
  ]
};

describe('T161-K2 site-wide washi-wood unification', () => {
  it('is loaded site-wide through the shared theme stylesheet', () => {
    assert.match(theme, /@import url\('\.\/washi-wood-sitewide\.css'\)/);
    assert.match(indexHtml, /washi-wood-theme\.css/);
  });

  it('covers all four surface categories', () => {
    for (const [name, selectors] of Object.entries(CATEGORIES)) {
      for (const sel of selectors) {
        assert.ok(site.includes(sel), name + ' missing ' + sel);
      }
    }
  });

  it('consumes shared day/night washi, wood and shoji tokens', () => {
    for (const token of [
      '--washi-surface-strong',
      '--washi-fiber-image',
      '--washi-backdrop-blur',
      '--washi-inner-highlight',
      '--wood-frame-border',
      '--shoji-divider',
      '--washi-shadow-float',
      '--washi-ink'
    ]) {
      assert.ok(site.includes('var(' + token + ')'), token);
    }
    assert.match(theme, /:root:has\(#ft-zen-space-backdrop\[data-night-backdrop='true'\]\)/);
    assert.doesNotMatch(site, /background(-color)?:\s*(#fff\b|#ffffff|white|rgba\(255,\s*255,\s*255)/i);
  });

  it('only paints surfaces and never touches stacking, display or interaction', () => {
    assert.doesNotMatch(site, /z-index/);
    assert.doesNotMatch(site, /(^|[\s;{])(display|opacity|visibility|pointer-events|overflow|position)\s*:/m);
  });

  it('softens night-mode home left-rail small secondary buttons', () => {
    const night = site.slice(site.indexOf('Night-mode home left-rail'));
    assert.match(night, /:root:has\(#ft-zen-space-backdrop\[data-night-backdrop='true'\]\)/);
    for (const sel of [
      '.t144-goals-notes-entry',
      '.ft-home-v2-where-more-btn',
      'button.qc-shared-primary',
      'button.qc-shared-secondary',
      'button.qc-duration'
    ]) {
      assert.ok(night.includes(sel), sel);
    }
    assert.match(night, /rgba\(240, 229, 210, 0\.46\)/);
    assert.match(night, /color: #2c1f14 !important/);
    assert.doesNotMatch(site, /#ft-home-begin-practice/);
  });

  it('introduces no forbidden button fills, JA anywhere wrap, religious EN copy or Badge', () => {
    assert.doesNotMatch(site, /background[^;]*(#2c1f14|#000\b|black|mint|rgba\(\s*0,\s*0,\s*0)/i);
    assert.doesNotMatch(site, /overflow-wrap:\s*anywhere/);
    assert.doesNotMatch(site, /\b(zen buddh|buddha|sutra|dharma|karma|temple|monk)\b/i);
    assert.doesNotMatch(site, /badge/i);
  });
});
