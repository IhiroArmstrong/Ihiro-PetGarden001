/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// U5 P2: Thought Drop at 1280x800 — after Leave, "Look at this week" and, after
// Correct, the correction box were clipped at the bottom of the scrollable body,
// right above the Cancel / Share / Close footer. Leave / Correct must scroll the
// body so the Inner Mirror tail clears the footer.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConfideToYinUI } from './ConfideToYinUI.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'ConfideToYinUI.js'), 'utf8');

function methodBody(name) {
  const start = src.indexOf('  ' + name + '(');
  assert.ok(start >= 0, name + ' exists');
  const end = src.indexOf('\n  }\n', start);
  return src.slice(start, end);
}

function withSyncRaf(fn) {
  const prev = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = (cb) => {
    cb();
    return 0;
  };
  try {
    fn();
  } finally {
    globalThis.requestAnimationFrame = prev;
  }
}

function fakeUi({
  bodyTop = 124,
  bodyBottom = 661,
  wrapBottom = 690,
  saveBottom = null,
  saveHidden = true,
  slotHidden = true,
  wrapHidden = false
} = {}) {
  const ui = Object.create(ConfideToYinUI.prototype);
  ui._open = true;
  ui.root = { scrollTop: 0 };
  ui.bodyEl = {
    scrollTop: 0,
    getBoundingClientRect: () => ({ top: bodyTop, bottom: bodyBottom })
  };
  ui.innerMirrorWrap = {
    hidden: wrapHidden,
    getBoundingClientRect: () => ({ top: 480, bottom: wrapBottom })
  };
  ui.innerMirrorCorrectSaveBtn =
    saveBottom == null
      ? null
      : { hidden: saveHidden, getBoundingClientRect: () => ({ bottom: saveBottom }) };
  ui.innerMirrorCorrectVoiceSlot = { hidden: slotHidden };
  return ui;
}

describe('U5 P2 Thought Drop footer clearance after Leave / Correct', () => {
  it('keeps the card layered: fixed title, scrollable body, non-shrinking footer in flow', () => {
    assert.match(src, /this\.root\.append\(this\.titleEl, this\.bodyEl, this\.actions\);/);
    assert.match(
      src,
      /\.confide-to-yin__body\s*\{[^}]*flex:\s*1 1 auto;[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto;/
    );
    assert.match(src, /\.confide-to-yin__actions\s*\{[^}]*flex:\s*0 0 auto;/);
    const actionsCss = src.slice(src.indexOf('.confide-to-yin__actions {'));
    const actionsBlock = actionsCss.slice(0, actionsCss.indexOf('}'));
    assert.doesNotMatch(actionsBlock, /position:\s*(absolute|sticky|fixed)/);
  });

  it('keeps a bottom safe inset inside the scrollable body and no centering that clips the top', () => {
    const start = src.indexOf('.confide-to-yin__body {');
    const block = src.slice(start, src.indexOf('}', start));
    assert.match(block, /padding-bottom:\s*8px;/);
    assert.match(block, /box-sizing:\s*border-box;/);
    assert.doesNotMatch(block, /justify-content:\s*center/);
    assert.doesNotMatch(block, /align-content:\s*center/);
  });

  it('Leave scrolls the Inner Mirror tail (Forget / Correct / Look at this week) into the body', () => {
    assert.match(methodBody('_onInnerMirrorLeave'), /this\._scrollInnerMirrorTailIntoView\(\)/);
  });

  it('Correct focuses the box without ancestor scrolling and scrolls the tail when weekly is closed', () => {
    const body = methodBody('_onInnerMirrorCorrectStart');
    assert.match(body, /this\.innerMirrorCorrectInput\.focus\(\{ preventScroll: true \}\)/);
    assert.match(
      body,
      /if \(this\._innerMirrorWeeklyOpen\) this\._scrollInnerMirrorWeeklyIntoView\(\);\s*else this\._scrollInnerMirrorTailIntoView\(\);/
    );
  });

  it('after Leave: scrolls the body (not the root) so the clipped tail clears the footer with a gap', () => {
    withSyncRaf(() => {
      // u5-3 geometry: body bottom 661, "Look at this week" cut at ~661 (wrap ends ~690).
      const ui = fakeUi({ wrapBottom: 690 });
      ui._scrollInnerMirrorTailIntoView();
      assert.equal(ui.bodyEl.scrollTop, 29 + 8);
      assert.equal(ui.root.scrollTop, 0);
    });
  });

  it('after Correct: includes the correction Save button when it sits below the wrap bottom', () => {
    withSyncRaf(() => {
      const ui = fakeUi({
        wrapBottom: 700,
        saveBottom: 740,
        saveHidden: false,
        slotHidden: false
      });
      ui._scrollInnerMirrorTailIntoView();
      assert.equal(ui.bodyEl.scrollTop, 740 - 661 + 8);
    });
  });

  it('does not scroll when the tail is already fully inside the body', () => {
    withSyncRaf(() => {
      const ui = fakeUi({ wrapBottom: 640 });
      ui.bodyEl.scrollTop = 12;
      ui._scrollInnerMirrorTailIntoView();
      assert.equal(ui.bodyEl.scrollTop, 12);
    });
  });

  it('does nothing when the Inner Mirror block is hidden', () => {
    withSyncRaf(() => {
      const ui = fakeUi({ wrapBottom: 900, wrapHidden: true });
      ui._scrollInnerMirrorTailIntoView();
      assert.equal(ui.bodyEl.scrollTop, 0);
    });
  });

  it('leaves the Inner Mirror voice input mounts in place', () => {
    assert.match(src, /testIdPrefix: 'inner-mirror-correct-voice-input'/);
    assert.match(src, /testIdPrefix: 'inner-mirror-change-voice-input'/);
    assert.match(src, /mountParent: this\.innerMirrorCorrectVoiceSlot/);
  });
});
