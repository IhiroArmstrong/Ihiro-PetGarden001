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
const narrowSrc = readFileSync(join(here, 'NarrowIdleShell.js'), 'utf8');
const panelSrc = readFileSync(join(here, 'InAppNotificationCenterUI.js'), 'utf8');
const entrySrc = readFileSync(join(here, 'InAppNotificationEntryChrome.js'), 'utf8');

test('375 Messages: clicking #ft-narrow-in-app-notifications-row closes Sit options drawer', () => {
  assert.match(entrySrc, /this\.narrowRow\.id = 'ft-narrow-in-app-notifications-row'/);
  assert.match(
    narrowSrc,
    /this\.notificationsEntrySlot\?\.addEventListener\('click',[\s\S]*?#ft-narrow-in-app-notifications-row[\s\S]*?this\.closeSheet\(\);/
  );
});

test('375 Messages: NarrowIdleShell hides home CTAs, Begin Practice, greeting, and grabber when Messages is open', () => {
  assert.match(panelSrc, /this\.root\.id = 'in-app-notification-center-panel'/);
  assert.match(panelSrc, /this\.root\.classList\.add\('is-open'\)/);

  const blockStart = narrowSrc.indexOf('body.ft-home-v2-inbox-open .ft-narrow-home-ctas,');
  assert.ok(blockStart > 0, 'Expected inbox-open hide rule block in NarrowIdleShell.js');
  const block = narrowSrc.slice(blockStart, blockStart + 900);

  for (const selector of [
    'body.ft-home-v2-inbox-open .ft-narrow-home-ctas',
    'body.ft-home-v2-inbox-open #ft-narrow-home-begin-practice',
    'body.ft-home-v2-inbox-open #ft-narrow-home-idle-greeting',
    'body.ft-home-v2-inbox-open .ft-narrow-grabber',
    'body:has(#in-app-notification-center-panel.is-open:not([hidden]))',
    '#ft-narrow-home-begin-practice',
    '#ft-narrow-home-idle-greeting',
    '.ft-narrow-grabber'
  ]) {
    assert.ok(block.includes(selector), `Expected selector ${selector} in NarrowIdleShell inbox hide rule`);
  }

  assert.match(block, /visibility:\s*hidden\s*!important;/);
  assert.match(block, /pointer-events:\s*none\s*!important;/);
  assert.match(block, /opacity:\s*0\s*!important;/);
});

test('375 Messages: inbox hide rule adds no bare z-index literals', () => {
  const blockStart = narrowSrc.indexOf('body.ft-home-v2-inbox-open .ft-narrow-home-ctas,');
  assert.ok(blockStart > 0);
  const blockEnd = narrowSrc.indexOf('}', blockStart);
  const block = narrowSrc.slice(blockStart, blockEnd + 1);
  assert.doesNotMatch(block, /z-index\s*:/);
});
