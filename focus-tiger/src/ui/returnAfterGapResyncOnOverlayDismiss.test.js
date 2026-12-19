/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * PR #2241 follow-up: closing cold-start / direction overlays must re-run
 * `globalThis.__inAppReminder.sync()` so return-after-gap welcome is not stuck
 * behind the ~60s reminder poll.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, name), 'utf8');

const SYNC_SNIPPET =
  /queueMicrotask\(\(\) => \{\s*globalThis\.__inAppReminder\?\.sync\?\.\(\);\s*\}\)/;

describe('return-after-gap resync on overlay dismiss (source contract)', () => {
  it('PracticeStudyFirstSitInviteUI.hide triggers in-app reminder sync after fade dismiss', () => {
    const src = read('PracticeStudyFirstSitInviteUI.js');
    const hide = src.match(/hide\(opts = \{\}\) \{[\s\S]*?\n  \}/)?.[0];
    assert.ok(hide, 'hide() missing');
    assert.match(hide, /root\.classList\.remove\('is-visible'\)/);
    assert.match(hide, /if \(wasVisible\)/);
    assert.match(hide, SYNC_SNIPPET);
    const immediateBranch = hide.match(
      /if \(opts\.immediate\) \{[\s\S]*?return;\s*\}/
    )?.[0];
    assert.ok(immediateBranch);
    assert.doesNotMatch(immediateBranch, /__inAppReminder/);
  });

  it('TodayDirectionOptionsBannerUI.hide triggers in-app reminder sync when visible', () => {
    const src = read('TodayDirectionOptionsBannerUI.js');
    const hide = src.match(
      /hide\(\{ immediate = false, silent = false \} = \{\}\) \{[\s\S]*?\n  \}/
    )?.[0];
    assert.ok(hide, 'hide() missing');
    assert.match(hide, /const wasVisible = this\._visible/);
    assert.match(hide, /this\.element\.classList\.remove\('is-visible'\)/);
    assert.match(hide, /if \(wasVisible\)/);
    assert.match(hide, SYNC_SNIPPET);
  });

  it('EmailJourneySitCompletePromptUI.hide triggers in-app reminder sync after fade dismiss', () => {
    const src = read('EmailJourneySitCompletePromptUI.js');
    const hide = src.match(/hide\(opts = \{\}\) \{[\s\S]*?\n  \}/)?.[0];
    assert.ok(hide, 'hide() missing');
    assert.match(hide, /root\.classList\.remove\('is-visible'\)/);
    assert.match(hide, /if \(wasVisible\)/);
    assert.match(hide, SYNC_SNIPPET);
  });

  it('EmailJourneySitCompletePromptUI mount hides the reminder banner', () => {
    const src = read('EmailJourneySitCompletePromptUI.js');
    const mount = src.match(/_mount\(\) \{[\s\S]*?\n  \}/)?.[0];
    assert.ok(mount, '_mount() missing');
    assert.match(mount, /root\.classList\.add\('is-visible'\)/);
    assert.match(
      mount,
      /globalThis\.__inAppReminder\?\.banner\?\.hide\?\.\(\{ silent: true \}\)/
    );
  });

  it('InAppReminderBannerUI.show does not write shown while email sit-complete prompt covers it', () => {
    const src = read('InAppReminderBannerUI.js');
    const show = src.match(/show\(messageKey[\s\S]*?\n  \}/)?.[0];
    assert.ok(show, 'show() missing');
    const noteAt = show.indexOf('noteInAppReminderBannerDisplayed');
    const coverAt = show.indexOf('isEmailJourneySitCompletePromptCoveringReminder');
    assert.ok(
      coverAt >= 0,
      'show() must check whether #email-journey-sit-complete-prompt is covering'
    );
    assert.match(src, /email-journey-sit-complete-prompt/);
    assert.match(src, /is-visible/);
    assert.ok(noteAt >= 0, 'show() must still note displayed when uncovered');
    assert.ok(
      coverAt < noteAt,
      'covering check must run before noteInAppReminderBannerDisplayed'
    );
  });

  it('WhySamatiaDeckUI.close triggers in-app reminder sync after deck closes', () => {
    const src = read('WhySamatiaDeckUI.js');
    const close = src.match(/close\(\) \{[\s\S]*?\n  \}/)?.[0];
    assert.ok(close, 'close() missing');
    assert.match(close, /this\._open = false/);
    assert.match(close, /this\.root\.classList\.remove\('is-visible'\)/);
    assert.match(close, SYNC_SNIPPET);
    assert.match(src, /_handleSkip\(\) \{[\s\S]*this\.close\(\)/);
  });
});