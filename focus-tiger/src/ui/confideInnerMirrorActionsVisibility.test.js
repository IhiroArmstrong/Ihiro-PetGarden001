/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Testie T35 / T35b P2-1: after 3+ consecutive Thought Drops at 1440x900 (EN / JA),
// "Leave this line" was scrolled into view but "Look at this week" /
// "この一週間を見る" (stacked below it) had its centre covered by the bottom
// .confide-to-yin__actions bar, and "Look at this month" sat past the body edge.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConfideToYinUI } from './ConfideToYinUI.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'ConfideToYinUI.js'), 'utf8');

const GAP = 8;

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

/**
 * Fake layout where every rect moves up as body.scrollTop grows, like a real
 * scroll container. Buttons are {top, bottom} in viewport coords at scrollTop 0.
 */
function fakeUi({ bodyTop = 150, bodyBottom = 759, leave, weekly = null, monthly = null, monthlyHidden = false }) {
  const ui = Object.create(ConfideToYinUI.prototype);
  ui._open = true;
  const body = {
    scrollTop: 0,
    getBoundingClientRect: () => ({ top: bodyTop, bottom: bodyBottom })
  };
  const rectOf = (box) => () => ({
    top: box.top - body.scrollTop,
    bottom: box.bottom - body.scrollTop
  });
  ui.bodyEl = body;
  ui.innerMirrorWrap = {
    hidden: false,
    querySelector: (sel) =>
      sel === '[data-testid="inner-mirror-monthly"]' && monthly
        ? {
            hidden: monthlyHidden,
            querySelector: (s) =>
              s === '[data-testid="inner-mirror-monthly-open"]'
                ? { hidden: false, getBoundingClientRect: rectOf(monthly) }
                : null
          }
        : null
  };
  ui.innerMirrorLeaveBtn = { hidden: false, getBoundingClientRect: rectOf(leave) };
  ui.innerMirrorWeeklyOpenBtn = weekly
    ? { hidden: false, getBoundingClientRect: rectOf(weekly) }
    : undefined;
  ui.innerMirrorWeeklyPanel = { hidden: true };
  return ui;
}

function visibleBottom(ui, box) {
  return box.bottom - ui.bodyEl.scrollTop;
}

describe('T35 P2-1 Inner Mirror action row visibility above the footer', () => {
  it('EN 3rd drop: brings Leave, Look at this week and Look at this month fully above the footer with clearance', () => {
    withSyncRaf(() => {
      // Measured layout from Testie T35 (card bottom 824, footer top ~759).
      const leave = { top: 722, bottom: 762 };
      const weekly = { top: 762, bottom: 802 };
      const monthly = { top: 812, bottom: 852 };
      const ui = fakeUi({ leave, weekly, monthly });
      ui._scrollInnerMirrorLeaveIntoView();
      const bodyBottom = 759;
      assert.ok(ui.bodyEl.scrollTop > 0, 'scrolls down');
      for (const box of [leave, weekly, monthly]) {
        assert.ok(
          visibleBottom(ui, box) + GAP <= bodyBottom + 0.001,
          'button bottom clears the footer'
        );
      }
      // Leave stays inside the body viewport.
      assert.ok(leave.top - ui.bodyEl.scrollTop >= 150);
    });
  });

  it('JA 3rd drop: 残す visible but この一週間を見る centre under the footer is fixed', () => {
    withSyncRaf(() => {
      const leave = { top: 710, bottom: 752 };
      const weekly = { top: 752, bottom: 794 };
      const monthly = { top: 804, bottom: 846 };
      const ui = fakeUi({ leave, weekly, monthly });
      // Before: weekly centre (773) is below the body bottom (759).
      assert.ok((weekly.top + weekly.bottom) / 2 > 759);
      ui._scrollInnerMirrorLeaveIntoView();
      assert.ok(visibleBottom(ui, weekly) <= 759 - GAP + 0.001);
      assert.ok(visibleBottom(ui, monthly) <= 759 - GAP + 0.001);
    });
  });

  it('does not scroll when the whole row already clears the footer', () => {
    withSyncRaf(() => {
      const ui = fakeUi({
        leave: { top: 500, bottom: 540 },
        weekly: { top: 540, bottom: 580 },
        monthly: { top: 590, bottom: 630 }
      });
      ui._scrollInnerMirrorLeaveIntoView();
      assert.equal(ui.bodyEl.scrollTop, 0);
    });
  });

  it('ignores a hidden monthly toggle and a missing weekly button', () => {
    withSyncRaf(() => {
      const ui = fakeUi({
        leave: { top: 650, bottom: 700 },
        weekly: null,
        monthly: { top: 800, bottom: 840 },
        monthlyHidden: true
      });
      ui._scrollInnerMirrorLeaveIntoView();
      assert.equal(ui.bodyEl.scrollTop, 0);
    });
  });

  it('keeps T28 P2-1 behaviour when only Leave this line is present', () => {
    withSyncRaf(() => {
      const ui = fakeUi({ bodyTop: 120, bodyBottom: 700, leave: { top: 684, bottom: 720 } });
      ui._scrollInnerMirrorLeaveIntoView();
      assert.equal(ui.bodyEl.scrollTop, 28);
    });
  });

  it('never pushes Leave this line above the body top when the row is taller than the body', () => {
    withSyncRaf(() => {
      const leave = { top: 170, bottom: 210 };
      const ui = fakeUi({
        bodyTop: 150,
        bodyBottom: 300,
        leave,
        weekly: { top: 210, bottom: 330 },
        monthly: { top: 330, bottom: 450 }
      });
      ui._scrollInnerMirrorLeaveIntoView();
      assert.equal(ui.bodyEl.scrollTop, 20);
    });
  });

  it('re-runs the row scroll when the monthly toggle is mounted later', () => {
    assert.match(src, /_watchInnerMirrorActionRowLayout\(\)/);
    const start = src.indexOf('  _watchInnerMirrorActionRowLayout() {');
    assert.ok(start > 0);
    const body = src.slice(start, src.indexOf('\n  }\n', start));
    assert.match(body, /new Observer/);
    assert.match(body, /childList: true/);
    assert.match(body, /this\._scrollInnerMirrorLeaveIntoView\(\)/);
    assert.match(src, /this\._innerMirrorRowObserver\?\.disconnect\?\.\(\)/);
  });

  it('keeps the footer in flow below the scrollable body with a bottom inset', () => {
    assert.match(src, /this\.root\.append\(this\.titleEl, this\.bodyEl, this\.actions\);/);
    const start = src.indexOf('.confide-to-yin__body {');
    const block = src.slice(start, src.indexOf('}', start));
    assert.match(block, /overflow-y:\s*auto;/);
    assert.match(block, /padding-bottom:\s*8px;/);
    const actionsCss = src.slice(src.indexOf('.confide-to-yin__actions {'));
    const actionsBlock = actionsCss.slice(0, actionsCss.indexOf('}'));
    assert.doesNotMatch(actionsBlock, /position:\s*(absolute|sticky|fixed)/);
  });

  it('leaves the T129 Let it go wiring untouched', () => {
    assert.match(src, /this\.actionEnd\.append\(this\.letItGoBtn\);/);
    assert.match(src, /this\.actionEnd\.append\(this\.sendBtn, this\.closeBtn\);/);
  });
});
