/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  shouldSyncHomeCtasForRecords,
  WideIdleMoreMenu
} from './WideIdleMoreMenu.js';

/**
 * @param {unknown} target
 * @returns {{ target: unknown }}
 */
const record = (target) => ({ target });

/**
 * @param {unknown[]} owned
 * @returns {{ contains: (node: unknown) => boolean }}
 */
const rowContaining = (owned) => ({
  contains: (node) => owned.includes(node)
});

describe('shouldSyncHomeCtasForRecords', () => {
  it('ignores mutations the home CTA row made to itself', () => {
    const ball = { id: 'ft-wide-home-sit' };
    const ctaRow = rowContaining([ball]);

    // The row writes aria-disabled/hidden on its own balls; reacting to that
    // re-enters the observer forever and freezes the page.
    assert.equal(shouldSyncHomeCtasForRecords([record(ctaRow)], ctaRow), false);
    assert.equal(shouldSyncHomeCtasForRecords([record(ball)], ctaRow), false);
    assert.equal(
      shouldSyncHomeCtasForRecords([record(ball), record(ctaRow)], ctaRow),
      false
    );
  });

  it('syncs when the proxied dock chrome changes', () => {
    const ball = { id: 'ft-wide-home-sit' };
    const ctaRow = rowContaining([ball]);
    const sitPill = { id: 'btn-focus' };

    assert.equal(shouldSyncHomeCtasForRecords([record(sitPill)], ctaRow), true);
    assert.equal(
      shouldSyncHomeCtasForRecords([record(ball), record(sitPill)], ctaRow),
      true
    );
  });

  it('is inert without records and permissive before the row mounts', () => {
    assert.equal(shouldSyncHomeCtasForRecords([], rowContaining([])), false);
    assert.equal(shouldSyncHomeCtasForRecords(null, rowContaining([])), false);
    assert.equal(shouldSyncHomeCtasForRecords([record({})], null), true);
  });
});

describe('wide more menu click reception', () => {
  it('menu rows have :active press (Journey log 0–1s)', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /\.ft-wide-more__item:active:not\(:disabled\)/);
  });

  it('does not dismiss ⋯ when the click is an onboarding tip, menu chrome, or side nav', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /shouldIgnoreOutsideDismissTarget/);
    assert.match(src, /this\.menu\?\.contains\(target\)/);
    assert.match(src, /this\.radialRoot\?\.contains\(target\)/);
  });

  it('pins Sign in above radial group lists', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /item\.pinToMenuTop/);
    assert.match(src, /ft-wide-more__sign-in-pin/);
    assert.match(src, /const showPin = this\._menuFlat \|\| Boolean\(this\._activeListGroup\)/);
    assert.doesNotMatch(src, /WIDE_MENU_RADIAL_GROUP_KEYS\.push/);
  });

  it('still reveals the ⋯ shell if list refresh throws', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(
      src,
      /try \{\s*this\._refreshItems\(\);\s*this\._refreshRadial\(\);/
    );
    assert.match(src, /refresh after radial group failed/);
    assert.match(src, /this\._syncMenuLayers\(\);\s*this\._sync\(\);/);
  });

  it('opens ⋯ whenever the button role is on screen', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(
      src,
      /return role === 'visible' \|\| role === 'edge-recall'/
    );
    assert.doesNotMatch(
      src,
      /return !this\._suppressed \|\| this\._keepQuickStart/
    );
  });

  it('keeps the H1 side nav while a group sheet is open', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /const showRadial = !this\._homeRailListOnly/);
    assert.match(
      src,
      /const radialListOnly =[\s\S]*_homeRailListOnly/
    );
    assert.match(
      src,
      /if \(this\.radialRoot\) this\.radialRoot\.hidden = !showRadial/
    );
  });

  it('aligns the group sheet top with the active side-nav row', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /_positionGroupSheet\(groupKey\)/);
    assert.match(src, /getBoundingClientRect\(\)/);
    assert.match(
      src,
      /const listPhase = Boolean\(this\._activeListGroup\);[\s\S]*_positionGroupSheet\(this\._activeListGroup\)/
    );
  });

  it('docks the ⋯ sheet to the right edge instead of growing over Yin', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /ft-wide-more__backdrop/);
    assert.match(
      src,
      /body:has\(#journey-log\.is-visible\) #ft-wide-more-menu/
    );
    assert.match(src, /width: min\(400px, calc\(100vw - 48px\)\)/);
    assert.match(src, /max-width: 420px/);
    assert.match(src, /height: auto;/);
    assert.match(src, /z-index: \$\{Z\.SUPPORT_MODAL\}/);
    assert.doesNotMatch(src, /bottom: calc\(100% \+ 10px\)/);
  });

  it('wide ⋯ menu uses accordion sections with Practice expanded by default (D.3)', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /ft-wide-more__section-header/);
    assert.match(src, /DEFAULT_EXPANDED_MENU_GROUP = 'MENU_GROUP_PRACTICE'/);
    assert.match(src, /aria-expanded/);
  });

  it('radial group sheet hides section header that duplicates the sheet title', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /skipRadialDuplicateHeader/);
    assert.match(
      src,
      /item\.labelKey === this\._activeListGroup/
    );
  });

  it('radial group list orphans rows when a non-active group label is skipped', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(
      src,
      /if \(!showGroup\) \{[\s\S]*sectionItems = null;[\s\S]*continue;/
    );
  });

  it('hides the Breath/Quick home ball while Companion 三选一 is staged', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(
      src,
      /ft-wide-stage-companion #ft-wide-home-quickstart/
    );
    assert.match(src, /companionOpen/);
  });

  it('does not re-center wide reminder panels (T42 lives on ReminderPreferenceUI)', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.doesNotMatch(src, /ft-wide-stage-reminder \.reminder-pref__panel/);
    assert.doesNotMatch(src, /ft-wide-stage-work-end \.work-end-pref__panel/);
  });

  it('clearStage skips onClearStage while a growth glass card is the overlay', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /isGrowthCardOverlayActive/);
    assert.match(
      src,
      /if \(this\.handlers\.isGrowthCardOverlayActive\?\.\(\)\) return;[\s\S]*onClearStage/
    );
  });

  it('openMenu dismisses idle visual-primary overlays (companion trio) before opening', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /_dismissIdleVisualPrimaryOverlays/);
    assert.match(
      src,
      /openMenu\(opts = \{\}\) \{[\s\S]*_dismissIdleVisualPrimaryOverlays\(\);[\s\S]*this\._menuOpen = true/
    );
    assert.match(src, /clearStage\(\) \{[\s\S]*_dismissIdleVisualPrimaryOverlays\(\)/);
  });

  it('reminder panel lives on body as viewport-fixed (escapes cluster filter)', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'ReminderPreferenceUI.js'), 'utf8');
    assert.match(src, /position: fixed/);
    assert.match(src, /shouldIgnoreOutsideDismissTarget/);
    assert.match(src, /doc\.body \|\| mountRoot/);
  });

  it('home balls use glass hover tips instead of native title', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /attachGlassHoverTip/);
    assert.match(src, /_quickHomeTip\?\.setText/);
    assert.doesNotMatch(src, /sitHomeBtn\.title\s*=/);
  });

  it('does not hang a second glass tip on radial group icons', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.doesNotMatch(src, /ft-wide-more-radial-tip-/);
  });

  it('wide ⋯ index is a labeled side nav, not a polar fan', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /ft-pref-card/);
    assert.match(src, /ft-wide-more-sidenav/);
    assert.match(src, /HOME_SIDE_NAV_HEADING/);
    assert.doesNotMatch(src, /layoutWideMenuRadialIcons/);
  });

  it('5173-21: menu rows use home v2 right-rail card chrome (wide only)', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /\.ft-wide-more__item \{[\s\S]*border-radius:\s*18px/);
    assert.match(
      src,
      /\.ft-wide-more__item \{[\s\S]*background:\s*rgba\(255,\s*252,\s*245,\s*0\.96\)/
    );
    assert.match(
      src,
      /\.ft-wide-more__menu \.ft-pref-card \{[\s\S]*background:\s*transparent/
    );
    assert.match(
      src,
      /\.ft-wide-more__menu \.ft-pref-card__items \{[\s\S]*gap:\s*8px/
    );
    assert.match(src, /\.ft-wide-more__menu \.ft-pref-row \{/);
    assert.match(src, /\.ft-wide-more__menu \.ft-pref-row__title \{/);
    assert.match(src, /\.ft-wide-more__menu \.ft-pref-row__hint \{/);
    assert.match(src, /\.ft-wide-more__section-items \{[\s\S]*gap:\s*8px/);
    assert.match(
      src,
      /\.ft-wide-more__menu \.ft-pref-card__items > li\.ft-secondary-menu-row[\s\S]*border-radius:\s*18px/
    );
    assert.doesNotMatch(src, /\n\s+\.ft-pref-card \{/);
    assert.doesNotMatch(src, /\n\s+\.ft-pref-card__label \{/);
    assert.doesNotMatch(src, /\n\s+\.ft-pref-card__items \{/);
    assert.doesNotMatch(src, /\n\s+\.ft-pref-row \{/);
    assert.doesNotMatch(src, /\n\s+\.ft-pref-card__items > li\.ft-secondary-menu-row/);
  });

  it('Begin Practice proxies Sit and hides with the Sit ball', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /id="ft-home-begin-practice"/);
    assert.match(src, /HOME_BEGIN_PRACTICE/);
    assert.match(
      src,
      /ft-wide-home-ctas\.is-arrival-quick #ft-home-begin-practice/
    );
    assert.match(src, /this\.beginPracticeBtn\.textContent = beginLabel/);
  });

  it('H5 idle greeting sits above Begin Practice and is not a button', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /id="ft-home-idle-greeting"/);
    assert.match(src, /id="ft-home-idle-greeting"[^>]*hidden aria-hidden="true" style="display: none !important;"/);
    assert.match(src, /setBoolPropIfChanged\(this\.greetingEl, 'hidden', true\)/);
    assert.match(src, /pointer-events: none/);
    assert.match(
      src,
      /ft-wide-home-ctas\.is-arrival-quick #ft-home-idle-greeting/
    );
    assert.doesNotMatch(src, /<button[^>]+id="ft-home-idle-greeting"/);
  });

  it('exposes openMenuGroup and proxyMenuItem for the H2 right rail', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /openMenuGroup\(groupKey\)/);
    assert.match(src, /proxyMenuItem\(key/);
    assert.match(src, /this\.onAfterSync\?\.\(\)/);
    assert.match(src, /new HomeThreeZoneUI/);
  });

  it('hides side NAVIGATION when H2 home rail opens a group list', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /_homeRailListOnly/);
    assert.match(src, /openMenu\(\{ homeRailListOnly: true \}\)/);
    assert.match(src, /const showRadial = !this\._homeRailListOnly/);
    assert.match(src, /Home-rail previews: one group list only/);
    const groupFn = src.match(
      /openMenuGroup\(groupKey\) \{[\s\S]*?\n  \}/
    )?.[0];
    assert.ok(groupFn);
    assert.doesNotMatch(groupFn, /_openRadialGroup/);
  });

  it('hides ⋯ during Honesty bridge but keeps escape hatch for overlay suppress', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /moreRole === 'edge-recall'/);
    assert.match(src, /_honestyBridgeActive/);
  });

  it('registers wide menu sheets for glass drag and respects manual placement', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /dataset\.ftGlassCard = '1'/);
    assert.match(src, /data-ft-glass-drag-chrome/);
    assert.match(src, /ftUserDragged/);
    assert.match(src, /_resetIdleMenuDragGeometry/);
  });

  it('keeps the Preferences sheet open for embedded glass cards (H8)', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /shouldEmbedPreferenceInSheet/);
    assert.match(src, /_enterPreferencePage/);
    assert.match(src, /ft-pref-sheet-back/);
    assert.match(src, /if \(this\._prefPage\) return;/);
  });

  it('sheet title click exits H8 preference subpage', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /sheetTitle\.addEventListener\('click'/);
    assert.match(src, /isMindflowNebulaUserMountEnabled/);
  });

  it('side-nav re-click on active group exits H8 preference subpage', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(
      src,
      /_openRadialGroup\(groupKey\) \{[\s\S]*?if \(this\._prefPage\) \{[\s\S]*?this\._activeListGroup === groupKey\) \{[\s\S]*?_exitPreferencePage/
    );
  });
});

describe('row 7 favorites header', () => {
  it('uses shouldSkipRadialDuplicateGroupHeader so unlabeled group rows are not in 收藏区', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    assert.match(src, /shouldSkipRadialDuplicateGroupHeader/);
    assert.match(src, /favoritesSectionPresent/);
  });
});

// --- v2 top-bar gear (Preferences) ⇄ ⋯ direct switch -----------------------

const noop = () => {};

/** Minimal element stub: enough for WideIdleMoreMenu to build and toggle. */
function fakeElement(tag = 'div') {
  const attrs = {};
  const listeners = {};
  const classes = new Set();
  const el = {
    tagName: tag.toUpperCase(),
    id: '',
    hidden: false,
    disabled: false,
    textContent: '',
    innerHTML: '',
    dataset: {},
    offsetHeight: 200,
    offsetWidth: 300,
    style: { removeProperty: noop, setProperty: noop },
    classList: {
      add: (...names) => names.forEach((n) => classes.add(n)),
      remove: (...names) => names.forEach((n) => classes.delete(n)),
      toggle: (n, force) => {
        const on = force === undefined ? !classes.has(n) : Boolean(force);
        if (on) classes.add(n);
        else classes.delete(n);
        return on;
      },
      contains: (n) => classes.has(n)
    },
    setAttribute: (k, v) => {
      attrs[k] = String(v);
    },
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    removeAttribute: (k) => {
      delete attrs[k];
    },
    hasAttribute: (k) => k in attrs,
    addEventListener: (type, fn) => {
      (listeners[type] ||= []).push(fn);
    },
    removeEventListener: (type, fn) => {
      listeners[type] = (listeners[type] || []).filter((f) => f !== fn);
    },
    dispatch: (type) => {
      for (const fn of listeners[type] || []) {
        fn({ type, target: el, stopPropagation: noop, preventDefault: noop });
      }
    },
    append: noop,
    appendChild: (child) => child,
    remove: noop,
    contains: () => false,
    querySelector: () => null,
    querySelectorAll: () => [],
    closest: () => null,
    focus: noop,
    matches: () => false,
    insertAdjacentHTML: noop,
    getBoundingClientRect: () => ({
      left: 0,
      top: 0,
      right: 44,
      bottom: 44,
      width: 44,
      height: 44
    })
  };
  return el;
}

/** Install a fake wide (1440px) product document; returns a restore fn. */
function installFakeWideDocument() {
  const keys = [
    'document',
    'window',
    'location',
    'innerWidth',
    'innerHeight',
    'matchMedia',
    'addEventListener',
    'removeEventListener',
    'localStorage',
    'getComputedStyle',
    'requestAnimationFrame',
    'MutationObserver',
    'ResizeObserver'
  ];
  const saved = new Map(
    keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)])
  );
  const byId = {
    'session-start-dock': fakeElement('div'),
    'btn-focus': fakeElement('button')
  };
  const doc = {
    body: fakeElement('body'),
    documentElement: fakeElement('html'),
    head: fakeElement('head'),
    createElement: (tag) => fakeElement(tag),
    createElementNS: (_ns, tag) => fakeElement(tag),
    getElementById: (id) => byId[id] ?? null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: noop,
    removeEventListener: noop
  };
  const define = (k, v) =>
    Object.defineProperty(globalThis, k, {
      value: v,
      configurable: true,
      writable: true
    });
  define('document', doc);
  define('window', globalThis);
  define('location', {
    search: '?product=1',
    href: 'http://localhost/?product=1'
  });
  define('innerWidth', 1440);
  define('innerHeight', 900);
  define('matchMedia', () => ({
    matches: true,
    addEventListener: noop,
    removeEventListener: noop,
    addListener: noop,
    removeListener: noop
  }));
  define('addEventListener', noop);
  define('removeEventListener', noop);
  define('localStorage', {
    getItem: () => null,
    setItem: noop,
    removeItem: noop,
    key: () => null,
    length: 0
  });
  define('getComputedStyle', () => ({ getPropertyValue: () => '' }));
  define('requestAnimationFrame', () => 0);
  define(
    'MutationObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );
  define(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );
  return () => {
    for (const [k, desc] of saved) {
      if (desc) Object.defineProperty(globalThis, k, desc);
      else delete globalThis[k];
    }
  };
}

describe('v2 top-bar gear Preferences ⇄ ⋯ switch', () => {
  it('switches Preferences → full ⋯ in one click, and full ⋯ → Preferences in one step', () => {
    const restore = installFakeWideDocument();
    try {
      const menu = new WideIdleMoreMenu({});
      assert.ok(menu.moreBtn, 'wide ⋯ button should be built');
      const expanded = () => menu.moreBtn.getAttribute('aria-expanded');

      // Gear → Preferences-only sheet, then one ⋯ click opens the full menu.
      menu.openPreferencesCatalog();
      assert.equal(menu._menuOpen, true);
      assert.equal(menu._homeRailListOnly, true);
      assert.equal(menu._activeListGroup, 'MENU_GROUP_PREFERENCES');

      menu.moreBtn.dispatch('click');
      assert.equal(menu._menuOpen, true, '⋯ must not merely close Preferences');
      assert.equal(menu._homeRailListOnly, false);
      assert.equal(menu._activeListGroup, null);
      assert.equal(expanded(), 'true');
      assert.equal(menu.menu.hidden, false);

      // Second ⋯ click closes the full menu as before.
      menu.moreBtn.dispatch('click');
      assert.equal(menu._menuOpen, false);
      assert.equal(expanded(), 'false');

      // Closed ⋯ still opens the full menu.
      menu.moreBtn.dispatch('click');
      assert.equal(menu._menuOpen, true);
      assert.equal(menu._homeRailListOnly, false);

      // Full ⋯ → gear switches straight to the Preferences-only sheet.
      menu.openPreferencesCatalog();
      assert.equal(menu._menuOpen, true);
      assert.equal(menu._homeRailListOnly, true);
      assert.equal(menu._activeListGroup, 'MENU_GROUP_PREFERENCES');
      assert.equal(expanded(), 'true');
      assert.equal(menu.backdrop.hidden, false);

      // An embedded H8 preference page must not survive the switch.
      menu._enterPreferencePage('sound');
      assert.equal(menu._prefPage, 'sound');
      menu.moreBtn.dispatch('click');
      assert.equal(menu._menuOpen, true);
      assert.equal(menu._homeRailListOnly, false);
      assert.equal(menu._prefPage, null);
      assert.equal(menu.listEl.hidden, false);
    } finally {
      restore();
    }
  });
});
