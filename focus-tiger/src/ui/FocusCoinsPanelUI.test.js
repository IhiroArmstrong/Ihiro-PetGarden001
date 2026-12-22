/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listShopFocusCoinSkus } from '../core/focusCoinsLedger.js';
import { YIN_COIN_COLLECTIONS_TABS } from './FocusCoinsPanelUI.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'FocusCoinsPanelUI.js'), 'utf8');
const publicUi = join(here, '../../public/ui/focus-coins');

test("Yin's Collections overlay backdrop contract", () => {
  assert.match(src, /id: 'yin-coin-panel-backdrop'/);
  assert.match(src, /testId: 'yin-coin-panel-backdrop'/);
  assert.match(src, /showOverlayBackdrop\(this\.backdrop\)/);
  assert.match(src, /hideOverlayBackdrop\(this\.backdrop\)/);
});

test("Yin's Collections panel is Journey-log glass family (z-index 18, 220ms fade, :active)", () => {
  assert.match(src, /id: 'yin-coin-panel'/);
  assert.match(src, /z-index: \$\{Z\.GLASS_CARD\}/);
  assert.match(src, /const FADE_MS = OVERLAY_BACKDROP_FADE_MS/);
  assert.match(src, /\.yin-coin-panel__btn:active:not\(:disabled\)/);
  assert.match(src, /yin-coin-panel__scroll/);
  assert.match(src, /overflow-y: auto/);
  assert.doesNotMatch(src, /\.yin-coin-panel \{[^}]*overflow: auto/s);
  assert.match(src, /listFocusCoinSurfaceSections/);
});

test("Yin's Collections scrolls inside an inner viewport, not the frosted shell", () => {
  assert.match(src, /dataset\.testid = 'yin-coin-panel-scroll'/);
  assert.match(src, /overflow: hidden/);
  assert.match(src, /display: flex/);
  assert.match(src, /flex-direction: column/);
});

test("Yin's Collections is a compact readable card, not a full-height frost slab", () => {
  assert.match(src, /yin-coin-panel-styles-v10/);
  assert.match(src, /min-height: 12rem/);
  assert.match(src, /GLASS_FILL_STRONG/);
  assert.match(src, /strong: true/);
  assert.match(src, /max-height: min\(72vh, 640px\)/);
  assert.match(src, /yin-coin-panel__btn--chrome-close/);
  assert.match(src, /dataset\.testid = 'yin-coin-empty'/);
  assert.match(src, /YIN_COIN_EMPTY_SHELF/);
  assert.match(src, /color: #2c1f14;\s*opacity: 1;/);
  assert.doesNotMatch(src, /left: max\(56vw, calc\(100vw - 360px\)\)/);
  assert.doesNotMatch(src, /max-height: none;/);
});

test('Collections Bond / busy copy uses the center toast so the panel cannot bury it', () => {
  const main = readFileSync(join(here, '../main.js'), 'utf8');
  assert.match(
    main,
    /onMessage:\s*\(message\)\s*=>\s*\n?\s*mindfulToast\.show\(message,\s*\{\s*placement:\s*'center'\s*\}\)/
  );
});

test('first bonded piece keeps a one-time art bridge on the success card', () => {
  assert.match(src, /dataset\.testid = 'yin-coin-art-bridge'/);
  assert.match(src, /dataset\.testid = 'yin-coin-art-bridge-open'/);
  assert.match(src, /dataset\.testid = 'yin-coin-art-bridge-dismiss'/);
  assert.match(src, /shouldShowArtBridge/);
  assert.match(src, /markArtBridgeSeen/);
  assert.match(src, /onOpenArtCollection/);
  assert.match(src, /YIN_COIN_ART_BRIDGE/);
  assert.match(src, /_presentArtBridge\(\)/);
  assert.match(src, /isCollectionsArtBridgeInView/);
  assert.doesNotMatch(
    src,
    /if \(showBridge\) \{[\s\S]*markArtBridgeSeen/
  );
});

test('curio thumb opens a still and a short note inside the panel', () => {
  assert.match(src, /yin-coin-curio-detail/);
  assert.match(src, /yin-coin-panel__thumb-img--pending/);
  assert.match(src, /_showCurio\(row\)/);
  const created = src.indexOf("this.detail = document.createElement('div')");
  const mounted = src.indexOf('this.root.append(this.headingEl, this.scrollEl, this.detail)');
  assert.ok(created > 0 && mounted > created);
});

test('panel source maps shop SKUs via listFocusCoinSurfaceSections', () => {
  assert.equal(listShopFocusCoinSkus().length, 8);
  assert.match(src, /listFocusCoinSurfaceSections\(ctx\)/);
  assert.match(src, /dataset\.sku = row\.id/);
  assert.match(src, /YIN_COIN_SECTION_OBTAINED/);
  assert.match(src, /YIN_COIN_SECTION_PENDING/);
  assert.match(src, /yin-coin-panel__row--owned/);
  assert.match(src, /yin-coin-panel__owned-seal/);
  assert.match(src, /dataset\.testid = 'yin-coin-save-piece'/);
  assert.match(src, /if \(row\.thumbSrc\) \{[\s\S]*yin-coin-save-piece/);
});

test('Collections wave play eases backdrop blur via body class', () => {
  assert.match(src, /YIN_COIN_WAVE_FOCUS_BODY_CLASS/);
  assert.match(src, /releaseYinCoinWaveFocus/);
  const main = readFileSync(join(here, '../main.js'), 'utf8');
  assert.match(main, /acquireYinCoinWaveFocus/);
  assert.match(main, /releaseYinCoinWaveFocus/);
});

test('Yin Coin marks are UI chrome files (relief header + flat icon)', () => {
  assert.match(src, /MARK_SRC = '\/ui\/focus-coins\/yin-coin-mark.png'/);
  assert.match(src, /ICON_SRC = '\/ui\/focus-coins\/yin-coin-mark-icon.png'/);
  assert.match(src, /dataset\.testid = 'yin-coin-mark'/);
  assert.match(src, /dataset\.testid = 'yin-coin-balance-icon'/);
  assert.equal(existsSync(join(publicUi, 'yin-coin-mark.png')), true);
  assert.equal(existsSync(join(publicUi, 'yin-coin-mark-icon.png')), true);
});

test('Collections panel Play is a footer control, not a shop SKU row', () => {
  assert.match(src, /dataset\.testid = 'yin-coin-wave-play'/);
  assert.match(src, /YIN_COIN_WAVE_PLAY/);
  assert.match(src, /YIN_COIN_WAVE_BUSY/);
  assert.doesNotMatch(src, /gesture\.wave-hello/);
  assert.equal(listShopFocusCoinSkus().includes('gesture.wave-hello'), false);
});

test('Collections header shows locale brand tagline under panel title', () => {
  assert.match(src, /dataset\.testid = 'yin-coin-brand-tagline'/);
  assert.match(src, /BRAND_YIN_WAY_TAGLINE/);
  const en = JSON.parse(
    readFileSync(join(here, '../locales/en.json'), 'utf8')
  );
  const ja = JSON.parse(
    readFileSync(join(here, '../locales/ja.json'), 'utf8')
  );
  const zh = JSON.parse(
    readFileSync(join(here, '../locales/zh.json'), 'utf8')
  );
  assert.equal(en.BRAND_YIN_WAY_TAGLINE, 'Walking the Yin Way?');
  assert.equal(ja.BRAND_YIN_WAY_TAGLINE, '寅の道を歩む？');
  assert.equal(zh.BRAND_YIN_WAY_TAGLINE, '體驗寅之道嗎？');
});

test('not-for-sale copy names sitting-together over time, not years of sitting', () => {
  const en = JSON.parse(
    readFileSync(join(here, '../locales/en.json'), 'utf8')
  );
  const zh = JSON.parse(
    readFileSync(join(here, '../locales/zh.json'), 'utf8')
  );
  assert.equal(/years of sitting/i.test(en.YIN_COIN_NOT_FOR_SALE), false);
  assert.match(en.YIN_COIN_NOT_FOR_SALE, /sitting together over time/i);
  assert.match(zh.YIN_COIN_NOT_FOR_SALE, /同坐日久/);
});

test('Collections D.4 uses object-card states and bond-only CTA', () => {
  assert.match(src, /dataset\.state = row\.owned/);
  assert.match(src, /yin-coin-panel__btn--bond/);
  assert.match(src, /yin-coin-panel__faint/);
  assert.match(src, /YIN_COIN_NOT_YET/);
});

test("Yin's Collections four-tab shell: titles list, merch waitlist, scroll save", () => {
  assert.deepEqual(YIN_COIN_COLLECTIONS_TABS, [
    'bond',
    'titles',
    'scroll',
    'imprints'
  ]);
  assert.match(src, /YIN_COIN_COLLECTIONS_TABS/);
  assert.match(src, /dataset\.testid = 'yin-coin-tabs'/);
  assert.match(src, /YIN_COIN_TAB_BOND/);
  assert.match(src, /YIN_COIN_TAB_TITLES/);
  assert.match(src, /YIN_COIN_TAB_SCROLL/);
  assert.match(src, /YIN_COIN_TAB_IMPRINTS/);
  assert.match(src, /YIN_COIN_TAB_COMING_SOON/);
  assert.match(src, /this\._setTab\('bond'/);
  assert.match(src, /yin-coin-panel__tab-placeholder/);
  assert.match(src, /dataset\.testid = 'yin-coin-imprints-list'/);
  assert.doesNotMatch(
    src,
    /yin-coin-tab-placeholder-imprints/
  );
  assert.match(src, /yin-coin-titles-list/);
  assert.match(src, /yin-coin-merch/);
  assert.doesNotMatch(src, /yin-coin-tab-placeholder-titles/);
  assert.match(src, /yin-coin-scroll-save/);
  assert.doesNotMatch(src, /yin-coin-tab-placeholder-scroll/);
  const en = JSON.parse(
    readFileSync(join(here, '../locales/en.json'), 'utf8')
  );
  const zh = JSON.parse(
    readFileSync(join(here, '../locales/zh.json'), 'utf8')
  );
  assert.equal(zh.YIN_COIN_TAB_BOND, '结缘点缀');
  assert.equal(zh.YIN_COIN_TAB_TITLES, '陪伴称号');
  assert.equal(zh.YIN_COIN_TAB_SCROLL, '记忆小册');
  assert.equal(zh.YIN_COIN_TAB_IMPRINTS, '勋章印记');
  assert.equal(en.YIN_COIN_TAB_COMING_SOON, 'Coming soon');
});

test('Collections imprints tab renders memorial rows; imprint tiers reopen card', () => {
  assert.match(src, /getMemorialRows/);
  assert.match(src, /imprintsListEl/);
  assert.match(src, /COLLECTIONS_SCARCITY_SECTION/);
  assert.match(src, /yin-coin-panel__memorial-row/);
  assert.match(src, /formatCollectionsScarcityExplanation/);
  assert.match(src, /isMemorialImprintOpenable/);
  assert.match(src, /onMemorialImprintOpen/);
  assert.match(src, /imprint-minutes-/);
  assert.match(src, /_memorialRowEl[\s\S]*addEventListener\('click'/);
  assert.doesNotMatch(
    src,
    /this\.listEl\.append\(\s*this\._sectionHeader\('COLLECTIONS_SCARCITY_SECTION'\)/
  );
  assert.match(
    src,
    /this\.imprintsListEl\.append\(\s*this\._sectionHeader\('COLLECTIONS_SCARCITY_SECTION'\)/
  );
});

test('row 3: note click must not outside-dismiss Collections', () => {
  assert.match(src, /shouldIgnoreOutsideDismissTarget/);
  assert.match(
    src,
    /_onDocPointer[\s\S]*shouldIgnoreOutsideDismissTarget\(event\.target\)/
  );
});

/**
 * Static cascade check (no DOM lib in node:test): within the injected panel
 * stylesheet, any author `display` on `.cls` beats the UA `[hidden]` rule, so
 * `.cls[hidden]` needs its own `display: none` declared with !important or at
 * least equal specificity later in the sheet.
 */
function hiddenIsOverriddenByDisplay(css, cls) {
  const escaped = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const setsDisplay = new RegExp(
    `(?:^|[,{}\\s])${escaped}(?:\\s*,[^{]*)?\\s*\\{[^}]*display:\\s*(?!none)[a-z-]+`,
    'm'
  );
  if (!setsDisplay.test(css)) return false;
  const guard = new RegExp(
    `${escaped}\\[hidden\\]\\s*\\{[^}]*display:\\s*none`,
    'm'
  );
  return !guard.test(css);
}

test('art bridge stays hidden for a new user (no unlocked art) and its [hidden] is not beaten by display:flex', () => {
  // Built hidden; only _presentArtBridge() may reveal it when the gate says so.
  assert.match(src, /this\.artBridge\.className = 'yin-coin-panel__art-bridge';\s*this\.artBridge\.hidden = true;/);
  assert.match(
    src,
    /_presentArtBridge\(\) \{[\s\S]*?if \(!show\) \{\s*this\.artBridge\.hidden = true;\s*return;\s*\}/  );
  // The show path still reveals it once art is unlocked / the bridge is due.
  assert.match(src, /_fillArtBridgeCopy\(\);\s*this\.artBridge\.hidden = false;/);
  // Later author rule sets display:flex on the bridge ...
  assert.match(src, /\.yin-coin-panel__art-bridge \{\s*display: flex;/);
  // ... so the [hidden] guard must exist, otherwise the empty bordered box
  // with two blank pill buttons shows above the tab bar.
  assert.match(
    src,
    /\.yin-coin-panel__art-bridge\[hidden\] \{\s*display: none !important;\s*\}/
  );
  assert.equal(hiddenIsOverriddenByDisplay(src, '.yin-coin-panel__art-bridge'), false);
});

test('every Collections element toggled via .hidden keeps [hidden] effective against author display rules', () => {
  const toggled = [
    '.yin-coin-panel',
    '.yin-coin-panel__detail',
    '.yin-coin-panel__tab-pane',
    '.yin-coin-panel__art-bridge',
    '.yin-coin-panel__ceremonial'
  ];
  for (const cls of toggled) {
    assert.equal(
      hiddenIsOverriddenByDisplay(src, cls),
      false,
      `${cls} sets display but has no [hidden] { display: none } guard`
    );
  }
});
