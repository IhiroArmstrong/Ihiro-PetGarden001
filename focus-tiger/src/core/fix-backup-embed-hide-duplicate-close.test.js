/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Backup & restore sub-page (375 Sit options drawer + wide ⋯ sheet):
 * the panel's own bottom Close duplicates the sheet's ← / × and must be
 * hidden only while the panel is embedded. Standalone Backup dialog keeps it.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  adoptPreferencePanelIntoSheet,
  preferenceSheetEmbedCss,
  releasePreferencePanelFromSheet
} from './preferenceSheetEmbed.js';

const here = dirname(fileURLToPath(import.meta.url));
const panelSrc = readFileSync(join(here, '../ui/LocalPracticeDataPanelUI.js'), 'utf8');

/** Rules of the shared embed CSS as [{ selectors: string[], body }]. */
function parseRules(css) {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selectors: m[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    body: m[2]
  }));
}

function hidesSelector(css, selector) {
  return parseRules(css).some(
    (rule) => rule.selectors.includes(selector) && /display:\s*none\s*!important/.test(rule.body)
  );
}

describe('Backup embed: hide duplicate bottom Close', () => {
  it('the Backup close button is class-only (no id / testid ending in -close)', () => {
    assert.match(panelSrc, /this\.closeBtn\.className = 'local-practice-data-panel__close'/);
    const block = panelSrc.slice(
      panelSrc.indexOf('this.closeBtn = document.createElement'),
      panelSrc.indexOf('this.root.append(')
    );
    assert.doesNotMatch(block, /\.id\s*=/);
    assert.doesNotMatch(block, /testid/);
  });

  it('embedded Backup panel hides its own Close button', () => {
    const css = preferenceSheetEmbedCss();
    assert.equal(
      hidesSelector(css, '[data-pref-sheet-embed="1"] .local-practice-data-panel__close'),
      true
    );
  });

  it('every rule hiding the Backup Close is scoped to the embed marker', () => {
    const css = preferenceSheetEmbedCss();
    const touching = parseRules(css).filter((rule) =>
      rule.selectors.some((s) => s.includes('.local-practice-data-panel__close'))
    );
    assert.ok(touching.length >= 1);
    for (const rule of touching) {
      for (const sel of rule.selectors) {
        if (!sel.includes('.local-practice-data-panel__close')) continue;
        assert.match(sel, /^\[data-pref-sheet-embed="1"\] /);
      }
    }
    // The panel's own stylesheet never hides its Close.
    const own = panelSrc.slice(panelSrc.indexOf('.local-practice-data-panel__close {'));
    assert.doesNotMatch(own.slice(0, own.indexOf('}')), /display:\s*none/);
  });

  it('the sheet back arrow still closes Backup via the hidden button (click target kept)', () => {
    const src = readFileSync(join(here, 'preferenceSheetEmbed.js'), 'utf8');
    const line = /const PREF_EMBED_CLOSE_BUTTON =\s*'([^']+)'/.exec(src);
    assert.ok(line);
    assert.ok(line[1].includes('.local-practice-data-panel__close'));
  });

  it('standalone Backup dialog: release clears the embed marker', () => {
    if (typeof document === 'undefined') {
      // No DOM in node --test: verify the marker lifecycle in source instead.
      const src = readFileSync(join(here, 'preferenceSheetEmbed.js'), 'utf8');
      assert.match(src, /panel\.dataset\.prefSheetEmbed = '1'/);
      assert.match(src, /delete panel\.dataset\.prefSheetEmbed/);
      // Marker is only ever written by the sheet adopt path.
      const writers = [];
      for (const f of ['../ui/NarrowIdleShell.js', '../ui/WideIdleMoreMenu.js']) {
        writers.push(readFileSync(join(here, f), 'utf8'));
      }
      assert.equal(typeof adoptPreferencePanelIntoSheet, 'function');
      assert.equal(typeof releasePreferencePanelFromSheet, 'function');
      for (const w of writers) assert.match(w, /adoptPreferencePanelIntoSheet/);
      assert.doesNotMatch(panelSrc, /prefSheetEmbed/);
      return;
    }
    const home = document.createElement('div');
    const panel = document.createElement('div');
    const slot = document.createElement('div');
    home.appendChild(panel);
    document.body.append(home, slot);
    adoptPreferencePanelIntoSheet(panel, slot);
    assert.equal(panel.dataset.prefSheetEmbed, '1');
    releasePreferencePanelFromSheet(panel);
    assert.equal(panel.dataset.prefSheetEmbed, undefined);
    assert.equal(panel.parentNode, home);
    home.remove();
    slot.remove();
  });
});
