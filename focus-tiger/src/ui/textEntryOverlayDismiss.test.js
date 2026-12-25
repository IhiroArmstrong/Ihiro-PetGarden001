/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

function readUi(name) {
  return readFileSync(join(here, name), 'utf8');
}

test('Stay in touch has Cancel and does not close on outside pointer', () => {
  const src = readUi('NewsletterCaptureUI.js');
  assert.match(src, /newsletter-capture-cancel/);
  assert.match(src, /NEWSLETTER_CANCEL/);
  assert.match(src, /SB19_HOLD/);
  assert.doesNotMatch(src, /_onDocPointer/);
});

test('Confide footer has one Close next to Share and no duplicate Cancel', () => {
  const src = readUi('ConfideToYinUI.js');
  assert.doesNotMatch(src, /confide-to-yin-cancel/);
  assert.doesNotMatch(src, /CONFIDE_PANEL_CANCEL/);
  assert.match(src, /confide-to-yin-close/);
  assert.match(src, /this\.closeBtn\.addEventListener\('click', \(\) => this\.close\(\)\);/);
  assert.match(src, /this\.actionEnd\.append\(this\.sendBtn, this\.closeBtn\);/);
  assert.match(src, /confide-to-yin__actions-end/);
  assert.match(src, /shouldSubmitConfideOnEnter/);
});

test('Confide scrolls the card to the latest reply after Share', () => {
  const src = readUi('ConfideToYinUI.js');
  assert.match(src, /_scrollReplyIntoView/);
  assert.match(src, /this\.root\.scrollTop = this\.root\.scrollHeight/);
  assert.match(src, /_showReply[\s\S]*_scrollReplyIntoView/);
});

test('Confide shows a floating thinking pill while Local AI is pending', () => {
  const src = readUi('ConfideToYinUI.js');
  assert.match(src, /confide-to-yin-thinking/);
  assert.match(src, /CONFIDE_PANEL_THINKING/);
  assert.match(src, /confide-to-yin__thinking-copy/);
  assert.match(src, /_showPendingReply/);
  assert.match(src, /_runL3Generate[\s\S]*_showPendingReply/);
  assert.match(src, /_tryReadHybridThenContinue[\s\S]*_showPendingReply/);
  assert.match(src, /_showReply[\s\S]*_hideThinkingIndicator/);
  assert.match(src, /_armPendingReplyWatchdog/);
  assert.match(src, /min-width: 1\.1em/);
  assert.match(src, /confide-to-yin-thinking-shimmer/);
  assert.match(src, /background-clip:\s*text/);
  assert.doesNotMatch(src, /keyframes confide-to-yin-thinking-dots[\s\S]*width: 0\.2em/);
});

test('Tip jar and Sanctuary (always-visible email) do not close on outside pointer', () => {
  assert.doesNotMatch(readUi('TipJarUI.js'), /_onDocPointer/);
  assert.doesNotMatch(readUi('SanctuaryUnlockUI.js'), /_onDocPointer/);
});

test('Journey backup draft is kept when the backup panel is open', () => {
  const src = readUi('JourneyLogUI.js');
  assert.match(src, /if \(this\._backupPanelOpen\) return;/);
});

test('Membership restore ignores backdrop and outside dismiss', () => {
  const src = readUi('MembershipUnlockUI.js');
  assert.match(src, /if \(this\._view === 'restore'\) return;/);
});
