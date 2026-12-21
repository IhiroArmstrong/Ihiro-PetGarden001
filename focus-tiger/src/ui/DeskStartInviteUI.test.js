/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));

describe('DeskStartInviteUI & deskStartAnchorWire contract (T70 §2)', () => {
  const inviteSrc = readFileSync(join(here, 'DeskStartInviteUI.js'), 'utf8');
  const wireSrc = readFileSync(join(here, 'deskStartAnchorWire.js'), 'utf8');

  it('exposes all approved invite bar data-testid anchors', () => {
    assert.match(inviteSrc, /const ROOT_ID = 'desk-start-invite'/);
    assert.match(inviteSrc, /root.dataset.testid = ROOT_ID/);
    assert.match(inviteSrc, /prompt.dataset.testid = 'desk-start-invite-prompt'/);
    assert.match(inviteSrc, /yes.dataset.testid = 'desk-start-invite-yes'/);
    assert.match(inviteSrc, /no.dataset.testid = 'desk-start-invite-dismiss'/);
  });

  it('uses approved Z tokens and yields during focusing/busy via wire helper', () => {
    assert.ok(inviteSrc.includes('z-index: ${Z.OVERLAY_DIM}'));
    assert.match(wireSrc, /OVERLAY_SOURCES.DESK_START_INVITE/);
    assert.match(wireSrc, /INVITE_OUTCOME_KINDS.DESK_START/);
    assert.match(wireSrc, /isInviteKindAdaptationPaused/);
    assert.match(wireSrc, /markDeskStartInviteShownForDate/);
  });

  it('matches approved trilingual copy in desk-start.json', () => {
    const slice = JSON.parse(
      readFileSync(join(here, '../locales/slices/desk-start.json'), 'utf8')
    );
    assert.equal(slice.en.DESK_START_PANEL_TITLE, 'Start-of-day time');
    assert.equal(slice.zh.DESK_START_PANEL_TITLE, '开桌时间');
    assert.equal(slice.ja.DESK_START_PANEL_TITLE, 'はじめる時間');
    assert.equal(
      slice.en.DESK_START_INVITE_PROMPT,
      "You said you'd start around {{target}}. It's {{now}}. Sit for a moment first, if you like — breakfast can come along too."
    );
    assert.equal(
      slice.zh.DESK_START_INVITE_PROMPT,
      '你说大约 {{target}} 开始。现在 {{now}}。想的话，先坐一会儿，早饭也可以慢慢来。'
    );
    assert.equal(
      slice.ja.DESK_START_INVITE_PROMPT,
      '{{target}} ごろに始める、と決めていました。今は {{now}}。よければ、先に少し座りませんか。朝ごはんも、そのあとで大丈夫です。'
    );
    assert.equal(slice.en.DESK_START_INVITE_YES, 'Yes');
    assert.equal(slice.en.DESK_START_INVITE_NOT_NOW, 'Not now');
    assert.equal(slice.zh.DESK_START_INVITE_YES, '好');
    assert.equal(slice.zh.DESK_START_INVITE_NOT_NOW, '先不用');
    assert.equal(slice.ja.DESK_START_INVITE_YES, 'はい');
    assert.equal(slice.ja.DESK_START_INVITE_NOT_NOW, '今はしない');
  });
});
