/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Thought Drop: after a reply, the body scrolls only as far as the reply needs,
 * and never stops with the top disclaimer sliced in half under the title.
 * The footer keeps a single Close next to Share (no duplicate Cancel).
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { ConfideToYinUI } from './ConfideToYinUI.js';

/**
 * Lay out fake content boxes in body-content coordinates (px from the top of
 * the scrollable content). getBoundingClientRect reflects body.scrollTop.
 */
function layout(body, boxes) {
  const bodyTop = 100;
  body.getBoundingClientRect = () => ({
    top: bodyTop,
    bottom: bodyTop + body.clientHeight,
    left: 0,
    right: 360,
    width: 360,
    height: body.clientHeight
  });
  for (const [el, top, bottom] of boxes) {
    el.hidden = false;
    el.getBoundingClientRect = () => ({
      top: bodyTop + top - body.scrollTop,
      bottom: bodyTop + bottom - body.scrollTop,
      left: 0,
      right: 360,
      width: 360,
      height: bottom - top
    });
  }
}

function fakeUi() {
  const el = () => ({ hidden: true });
  return {
    blurbEl: el(),
    localAiNoteEl: el(),
    userEl: el(),
    replyEl: el(),
    thinkingEl: el()
  };
}

describe('Thought Drop reply scroll keeps the top disclaimer whole', () => {
  it('does not scroll when the reply is already fully visible', () => {
    const body = { scrollTop: 0, scrollHeight: 900, clientHeight: 600 };
    const ui = fakeUi();
    // blurb 0-40, note 40-70, reply 400-460: all inside a 600px viewport.
    layout(body, [
      [ui.blurbEl, 0, 40],
      [ui.localAiNoteEl, 40, 70],
      [ui.replyEl, 400, 460]
    ]);
    ConfideToYinUI.prototype._scrollBodyToReply.call(ui, body);
    assert.equal(body.scrollTop, 0);
  });

  it('scrolls the minimum to reveal a short reply below the fold', () => {
    const body = { scrollTop: 0, scrollHeight: 1000, clientHeight: 500 };
    const ui = fakeUi();
    // Reply bottom 640 -> minimum scroll 140, which is past the intro (ends 70).
    layout(body, [
      [ui.blurbEl, 0, 40],
      [ui.localAiNoteEl, 40, 70],
      [ui.replyEl, 560, 640]
    ]);
    ConfideToYinUI.prototype._scrollBodyToReply.call(ui, body);
    assert.equal(body.scrollTop, 140);
    assert.ok(body.scrollTop < body.scrollHeight - body.clientHeight, 'not jumped to bottom');
  });

  it('snaps past the disclaimer when the minimum scroll would slice it', () => {
    const body = { scrollTop: 0, scrollHeight: 1000, clientHeight: 500 };
    const ui = fakeUi();
    // Minimum scroll to show reply bottom 530 is 30, inside the intro (0-70).
    // Reply top 470 >= 70 and 530 <= 70 + 500, so snapping to 70 keeps it whole.
    layout(body, [
      [ui.blurbEl, 0, 40],
      [ui.localAiNoteEl, 40, 70],
      [ui.replyEl, 470, 530]
    ]);
    ConfideToYinUI.prototype._scrollBodyToReply.call(ui, body);
    assert.equal(body.scrollTop, 70);
  });

  it('keeps the disclaimer fully shown when the reply still fits at the top', () => {
    const body = { scrollTop: 20, scrollHeight: 1000, clientHeight: 500 };
    const ui = fakeUi();
    // Reply 300-380 is visible at scroll 0, so return to the top instead of
    // leaving the disclaimer cut at 20.
    layout(body, [
      [ui.blurbEl, 0, 40],
      [ui.localAiNoteEl, 40, 70],
      [ui.replyEl, 300, 380]
    ]);
    ConfideToYinUI.prototype._scrollBodyToReply.call(ui, body);
    assert.equal(body.scrollTop, 0);
  });

  it('keeps the first line of a reply taller than the body in view', () => {
    const body = { scrollTop: 0, scrollHeight: 2000, clientHeight: 400 };
    const ui = fakeUi();
    layout(body, [
      [ui.blurbEl, 0, 40],
      [ui.localAiNoteEl, 40, 70],
      [ui.replyEl, 300, 1200]
    ]);
    ConfideToYinUI.prototype._scrollBodyToReply.call(ui, body);
    assert.equal(body.scrollTop, 300);
  });

  it('follows the pending thinking line while the reply is hidden', () => {
    const body = { scrollTop: 0, scrollHeight: 1000, clientHeight: 500 };
    const ui = fakeUi();
    layout(body, [
      [ui.blurbEl, 0, 40],
      [ui.localAiNoteEl, 40, 70],
      [ui.thinkingEl, 600, 640]
    ]);
    ui.replyEl.hidden = true;
    ConfideToYinUI.prototype._scrollBodyToReply.call(ui, body);
    assert.equal(body.scrollTop, 140);
  });
});

describe('Thought Drop footer has a single close control', () => {
  it('renders Share and Close, with no Cancel button', () => {
    const src = readFileSync(new URL('./ConfideToYinUI.js', import.meta.url), 'utf8');
    assert.doesNotMatch(src, /confide-to-yin-cancel/);
    assert.match(src, /this\.actions\.append\(this\.actionEnd\);/);
    assert.match(src, /this\.closeBtn\.dataset\.testid = 'confide-to-yin-close';/);
    assert.match(
      src,
      /\.confide-to-yin__actions-end \{[^}]*margin-left: auto;/
    );
  });
});
