/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const theme = readFileSync(new URL('../styles/washi-wood-theme.css', import.meta.url), 'utf8');
const site = readFileSync(new URL('../styles/washi-wood-sitewide.css', import.meta.url), 'utf8');

const HEADER_BAR_SELECTORS = [
  '#help-center .help-center__header',
  '#custom-rituals-library-panel .custom-rituals-library-panel__header',
  '#in-app-notification-center-panel .in-app-notification-center__head',
  '#presence-signals-panel .presence-signals-panel__head',
  '#in-app-feedback .in-app-feedback__header',
  '.ft-wide-more__menu .ft-wide-more__head',
  '.qwc-collection .qwc-header',
  '#session-start-dock .session-start-dock__panel-header'
];

const DIRECT_TITLE_SELECTORS = [
  '#focus-circle-panel > .focus-circle-panel__title',
  '#quiet-together-panel > .quiet-together-panel__title',
  '#local-practice-data-panel > .local-practice-data-panel__title',
  '#email-journey-restore-panel > .email-journey-restore-panel__title',
  '#journey-log > .journey-log__title',
  '#growth-journey-detail > .growth-journey-detail__title',
  '#confide-to-yin-card > .confide-to-yin__title',
  '#guided-meditation > .guided-meditation__title',
  '#hot-keys-overview > .hot-keys-overview__title',
  '#language-preference-panel > .language-pref__title'
];

const PILL_ACTION_BUTTONS = [
  '#help-center .help-center__back',
  '#help-center .help-center__close',
  '#custom-rituals-library-panel .custom-rituals-library-panel__close',
  '#in-app-notification-center-panel .in-app-notification-center__close',
  '.ft-wide-more__menu .ft-wide-more__close',
  '.ft-wide-more__menu .ft-pref-sheet-back',
  '#focus-circle-panel .focus-circle-panel__close',
  '#quiet-together-panel .quiet-together-panel__close',
  '#local-practice-data-panel .local-practice-data-panel__close',
  '#email-journey-restore-panel .email-journey-restore-panel__close',
  '#hot-keys-overview .hot-keys-overview__close'
];

describe('SC-13 site-wide panel header unification', () => {
  it('defines day and night shared panel header tokens and reusable utility classes in washi-wood-theme.css', () => {
    for (const token of [
      '--panel-header-min-h',
      '--panel-header-px',
      '--panel-header-py',
      '--panel-header-gap',
      '--panel-header-title-color',
      '--panel-header-btn-bg',
      '--panel-header-btn-hover-bg',
      '--panel-header-btn-border',
      '--panel-header-btn-hover-border',
      '--panel-header-btn-shadow'
    ]) {
      assert.ok(theme.includes(token), 'missing theme token ' + token);
    }
    assert.ok(theme.includes('.ft-washi-panel-header'));
    assert.ok(theme.includes('.ft-washi-header-btn'));
  });

  it('unifies all audited panel header bars with soft shoji bottom divider', () => {
    for (const sel of HEADER_BAR_SELECTORS) {
      assert.ok(site.includes(sel), 'missing header bar selector ' + sel);
    }
    assert.ok(site.includes('border-bottom: 1px solid var(--shoji-divider)'));
  });

  it('unifies top-level panel titles and warm frosted pill Back / Close buttons', () => {
    for (const sel of DIRECT_TITLE_SELECTORS) {
      assert.ok(site.includes(sel), 'missing direct title selector ' + sel);
    }
    for (const sel of PILL_ACTION_BUTTONS) {
      assert.ok(site.includes(sel), 'missing pill header button selector ' + sel);
    }
    assert.ok(site.includes('var(--panel-header-btn-bg)'));
    assert.ok(site.includes('border-radius: 999px !important'));
  });
});
