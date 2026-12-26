/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_EXPANDED_FLAT_MENU_GROUPS,
  FOCUS_CIRCLE_ENTRY_GROUP,
  FOCUS_CIRCLE_ENTRY_LABEL_KEY,
  FOCUS_CIRCLE_ENTRY_PROXY,
  FOCUS_CIRCLE_SIDE_NAV_SHORTCUT_CLASS,
  isFocusCircleSideNavAnchorGroup,
  shouldRenderFocusCircleSideNavShortcut
} from './focusCircleEntryVisibility.js';
import { listSecondaryChromeEntries } from '../core/idleChromeOrchestration.js';
import { wideMoreMenuGroupForProxy } from '../core/wideMenuRadialLayout.js';

const here = dirname(fileURLToPath(import.meta.url));
const menuSrc = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');

describe('Queue #14: Focus Circle entry visible without opening You are not alone', () => {
  it('flat ⋯ accordion expands You are not alone by default, keeping Practice and Records', () => {
    assert.ok(DEFAULT_EXPANDED_FLAT_MENU_GROUPS.includes('MENU_GROUP_PRACTICE'));
    assert.ok(DEFAULT_EXPANDED_FLAT_MENU_GROUPS.includes('MENU_GROUP_RECORDS'));
    assert.ok(DEFAULT_EXPANDED_FLAT_MENU_GROUPS.includes(FOCUS_CIRCLE_ENTRY_GROUP));
    assert.equal(
      DEFAULT_EXPANDED_FLAT_MENU_GROUPS.includes('MENU_GROUP_PREFERENCES'),
      false
    );
    assert.match(
      menuSrc,
      /const DEFAULT_EXPANDED_MENU_GROUPS = DEFAULT_EXPANDED_FLAT_MENU_GROUPS;/
    );
    // First flat open and the M-33 session memory both seed from the defaults.
    assert.match(menuSrc, /this\._expandedGroups = new Set\(DEFAULT_EXPANDED_MENU_GROUPS\)/);
    assert.match(
      menuSrc,
      /if \(!this\._rememberedFlatExpandedGroups\) \{[\s\S]*DEFAULT_EXPANDED_MENU_GROUPS/
    );
  });

  it('accordion toggle still collapses and expands groups, and keeps aria-expanded', () => {
    assert.match(
      menuSrc,
      /if \(this\._expandedGroups\.has\(item\.labelKey\)\) \{\s*this\._expandedGroups\.delete\(item\.labelKey\);\s*\} else \{\s*this\._expandedGroups\.add\(item\.labelKey\);/
    );
    assert.match(menuSrc, /header\.setAttribute\('aria-expanded', expanded \? 'true' : 'false'\)/);
    assert.match(menuSrc, /sectionItems\.hidden = !expanded;/);
  });

  it('Focus Circle stays inside You are not alone in the menu model', () => {
    assert.equal(wideMoreMenuGroupForProxy(FOCUS_CIRCLE_ENTRY_PROXY), FOCUS_CIRCLE_ENTRY_GROUP);
    const entries = listSecondaryChromeEntries('wide-more', {});
    const idx = entries.findIndex((row) => row.proxy === FOCUS_CIRCLE_ENTRY_PROXY);
    assert.ok(idx > 0, 'focus-circle row missing');
    let group = null;
    for (let i = idx; i >= 0; i -= 1) {
      if (entries[i].kind === 'group-label') {
        group = entries[i].labelKey;
        break;
      }
    }
    assert.equal(group, FOCUS_CIRCLE_ENTRY_GROUP);
    assert.equal(entries[idx].labelKey, FOCUS_CIRCLE_ENTRY_LABEL_KEY);
  });

  it('wide side nav renders one quiet My circle row right under You are not alone', () => {
    assert.equal(isFocusCircleSideNavAnchorGroup('MENU_GROUP_NOT_ALONE'), true);
    assert.equal(isFocusCircleSideNavAnchorGroup('MENU_GROUP_PRACTICE'), false);
    assert.match(
      menuSrc,
      /this\.radialRoot\.appendChild\(btn\);\s*if \(\s*isFocusCircleSideNavAnchorGroup\(groupKey\) &&\s*shouldRenderFocusCircleSideNavShortcut\(/
    );
    assert.match(menuSrc, /btn\.textContent = t\(FOCUS_CIRCLE_ENTRY_LABEL_KEY\);/);
    // Not a sixth group row: e2e counts .ft-wide-more-radial__icon === 5.
    assert.notEqual(FOCUS_CIRCLE_SIDE_NAV_SHORTCUT_CLASS, 'ft-wide-more-radial__icon');
    assert.match(menuSrc, /btn\.className = FOCUS_CIRCLE_SIDE_NAV_SHORTCUT_CLASS;/);
    const create = menuSrc.slice(
      menuSrc.indexOf('_createFocusCircleSideNavShortcut() {'),
      menuSrc.indexOf('_activateFocusCircleSideNavShortcut() {')
    );
    assert.ok(create.length > 0);
    assert.doesNotMatch(create, /dataset\.group/);
    assert.doesNotMatch(create, /ft-wide-more-radial__icon/);
  });

  it('side nav shortcut is skipped on the flat accordion and list-only sheets', () => {
    assert.equal(shouldRenderFocusCircleSideNavShortcut({}), true);
    assert.equal(shouldRenderFocusCircleSideNavShortcut({ menuFlat: false }), true);
    assert.equal(shouldRenderFocusCircleSideNavShortcut({ menuFlat: true }), false);
    assert.equal(
      shouldRenderFocusCircleSideNavShortcut({ homeRailListOnly: true }),
      false
    );
  });

  it('shortcut opens the same Focus Circle proxy and keyboard Enter/Space reach it', () => {
    assert.match(
      menuSrc,
      /_activateFocusCircleSideNavShortcut\(\) \{\s*this\.closeMenu\(\);\s*requestAnimationFrame\(\(\) => this\._proxy\(FOCUS_CIRCLE_ENTRY_PROXY\)\);/
    );
    assert.match(
      menuSrc,
      /active\?\.classList\?\.contains\(FOCUS_CIRCLE_SIDE_NAV_SHORTCUT_CLASS\)[\s\S]*?this\._activateFocusCircleSideNavShortcut\(\);\s*return;/
    );
    // Locale switches rebuild the side nav, so the row label follows EN/ZH/JA.
    assert.match(
      menuSrc,
      /if \(this\._menuOpen\) \{\s*this\._refreshRadial\(\);\s*this\._refreshItems\(\);/
    );
  });

  it('adds no new copy and does not touch z-index layering', () => {
    const helper = readFileSync(join(here, 'focusCircleEntryVisibility.js'), 'utf8');
    assert.doesNotMatch(helper, /z-index/);
    const css = menuSrc.slice(
      menuSrc.indexOf('.ft-wide-more-sidenav__circle-entry {'),
      menuSrc.indexOf('.ft-wide-more__menu {')
    );
    assert.ok(css.length > 0);
    assert.doesNotMatch(css, /z-index/);
  });
});
