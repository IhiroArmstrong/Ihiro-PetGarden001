/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Quiet Line (今日静语) card contrast P2: the card root must paint the near-opaque
// cream fill inline, because createGlassCard() writes GLASS_FILL (.62) inline and
// an inline declaration outranks the component stylesheet rule.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  DailyZenQuoteCardUI,
  QUIET_LINE_CARD_FILL
} from './DailyZenQuoteCardUI.js';
import { GLASS_FILL } from './glassPanelStyles.js';

function makeEl(tag) {
  const el = {
    tagName: String(tag).toUpperCase(),
    id: '',
    className: '',
    hidden: false,
    style: {},
    dataset: {},
    textContent: '',
    children: [],
    append(...nodes) { this.children.push(...nodes); },
    appendChild(node) { this.children.push(node); return node; },
    contains(node) { return node === this || this.children.includes(node); },
    classList: { add() {}, remove() {}, contains() { return false; } },
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    removeAttribute() {},
    remove() {}
  };
  return el;
}

function withMockDocument(fn) {
  const previousDocument = globalThis.document;
  const styles = new Map();
  globalThis.document = {
    head: { appendChild(node) { styles.set(node.id, node); }, append(node) { styles.set(node.id, node); } },
    getElementById: (id) => styles.get(id) || null,
    createElement: (tag) => makeEl(tag),
    addEventListener() {},
    removeEventListener() {}
  };
  try {
    return fn(styles);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
}

describe('Quiet Line card contrast', () => {
  it('uses the near-opaque cream fill rgba(255,252,245,.90)', () => {
    assert.equal(QUIET_LINE_CARD_FILL, 'rgba(255,252,245,.90)');
    assert.notEqual(QUIET_LINE_CARD_FILL, GLASS_FILL);
    // A13 warm-glass guardrail (isWarmSanctuaryGlassRgb) requires alpha < 0.93.
    const alpha = Number(QUIET_LINE_CARD_FILL.match(/,\s*(\.?\d*\.?\d+)\)$/)[1]);
    assert.ok(alpha >= 0.35 && alpha < 0.93, `alpha ${alpha} must be in [0.35, 0.93)`);
  });

  it('paints the Quiet Line card root inline with the near-opaque cream fill', () => {
    withMockDocument(() => {
      const mountRoot = makeEl('div');
      const storage = { getItem: () => null, setItem() {} };
      const ui = new DailyZenQuoteCardUI(mountRoot, { storage });
      assert.equal(ui.root.id, 'daily-zen-quote-card');
      assert.equal(ui.root.style.background, 'rgba(255,252,245,.90)');
    });
  });

  it('keeps the stylesheet root rule on the sanctuary GLASS_FILL token (A11 glass-card-roots)', () => {
    const src = readFileSync(new URL('./DailyZenQuoteCardUI.js', import.meta.url), 'utf8');
    assert.match(src, /\.daily-zen-quote-card \{\s[\s\S]*?background: \$\{GLASS_FILL\};/);
  });
});
