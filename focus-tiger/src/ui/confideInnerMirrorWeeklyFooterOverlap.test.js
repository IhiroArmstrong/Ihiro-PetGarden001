/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// F-150: Inner Mirror weekly review at 1280x800 must not leave the ask button /
// "Mark this as a change" clipped under the Cancel / Share / Close footer.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConfideToYinUI } from './ConfideToYinUI.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'ConfideToYinUI.js'), 'utf8');

function methodBody(name) {
  const start = src.indexOf(`  ${name}() {`);
  assert.ok(start >= 0, `${name} exists`);
  const end = src.indexOf('\n  }\n', start);
  return src.slice(start, end);
}

function fakeUi({ bodyTop, bodyBottom, panelTop, panelBottom, hidden = false }) {
  const ui = Object.create(ConfideToYinUI.prototype);
  ui._open = true;
  ui.bodyEl = {
    scrollTop: 0,
    getBoundingClientRect: () => ({ top: bodyTop, bottom: bodyBottom })
  };
  ui.innerMirrorWeeklyPanel = {
    hidden,
    getBoundingClientRect: () => ({ top: panelTop, bottom: panelBottom })
  };
  return ui;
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

describe('F-150 Inner Mirror weekly review footer overlap', () => {
  it('opening "Look at this week" scrolls the weekly panel into the body viewport', () => {
    assert.match(
      methodBody('_onInnerMirrorWeeklyOpen'),
      /this\._scrollInnerMirrorWeeklyIntoView\(\)/
    );
  });

  it('the ask-once follow-up re-scrolls while the weekly panel is open', () => {
    assert.match(
      methodBody('_onInnerMirrorCorrectStart'),
      /if \(this\._innerMirrorWeeklyOpen\) this\._scrollInnerMirrorWeeklyIntoView\(\)/
    );
  });

  it('scrolls the scrollable body (not the overflow:hidden root) so the panel bottom clears the footer', () => {
    withSyncRaf(() => {
      // Measured 1280x800 geometry before fix: body 124..661, weekly panel 620..839.
      const ui = fakeUi({ bodyTop: 124, bodyBottom: 661, panelTop: 620, panelBottom: 839 });
      ui.root = { scrollTop: 0 };
      ui._scrollInnerMirrorWeeklyIntoView();
      assert.equal(ui.bodyEl.scrollTop, 178);
      assert.equal(ui.root.scrollTop, 0);
    });
  });

  it('does not scroll when the weekly panel is already fully inside the body', () => {
    withSyncRaf(() => {
      const ui = fakeUi({ bodyTop: 124, bodyBottom: 661, panelTop: 401, panelBottom: 620 });
      ui._scrollInnerMirrorWeeklyIntoView();
      assert.equal(ui.bodyEl.scrollTop, 0);
    });
  });

  it('never scrolls past the panel top when the panel is taller than the body', () => {
    withSyncRaf(() => {
      const ui = fakeUi({ bodyTop: 124, bodyBottom: 661, panelTop: 300, panelBottom: 1000 });
      ui._scrollInnerMirrorWeeklyIntoView();
      assert.equal(ui.bodyEl.scrollTop, 176);
    });
  });

  it('does nothing while the weekly panel is hidden', () => {
    withSyncRaf(() => {
      const ui = fakeUi({ bodyTop: 124, bodyBottom: 661, panelTop: 620, panelBottom: 839, hidden: true });
      ui._scrollInnerMirrorWeeklyIntoView();
      assert.equal(ui.bodyEl.scrollTop, 0);
    });
  });

  it('keeps the body as the scroll container with a fixed footer', () => {
    assert.match(
      src,
      /\.confide-to-yin__body\s*\{[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto;/
    );
    assert.match(src, /\.confide-to-yin__actions\s*\{[^}]*flex:\s*0 0 auto;/);
  });
});
