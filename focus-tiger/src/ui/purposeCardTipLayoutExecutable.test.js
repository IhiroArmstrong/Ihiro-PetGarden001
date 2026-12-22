/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 4 — purposeCardTipLayout executable edge coverage (complements purposeCardTipLayout.test.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rectsOverlap, resolvePurposeCardAwayFromTips } from './purposeCardTipLayout.js';

const R = (left, top, right, bottom) => ({ left, top, right, bottom });

test('rectsOverlap default pad of 8 treats near misses as collisions', () => {
  assert.equal(rectsOverlap(R(0, 0, 100, 80), R(107, 0, 200, 80)), true);
  assert.equal(rectsOverlap(R(0, 0, 100, 80), R(109, 0, 200, 80)), false);
  assert.equal(rectsOverlap(R(0, 0, 100, 80), R(0, 87, 100, 120)), true);
  assert.equal(rectsOverlap(R(0, 0, 100, 80), R(0, 89, 100, 120)), false);
});

test('rectsOverlap checks all four separation sides with pad 0', () => {
  const a = R(100, 100, 200, 200);
  assert.equal(rectsOverlap(a, R(0, 100, 99, 200), 0), false);
  assert.equal(rectsOverlap(a, R(201, 100, 300, 200), 0), false);
  assert.equal(rectsOverlap(a, R(0, 100, 100, 200), 0), true);
  assert.equal(rectsOverlap(a, R(100, 0, 200, 99), 0), false);
  assert.equal(rectsOverlap(a, R(100, 201, 200, 300), 0), false);
  assert.equal(rectsOverlap(a, R(120, 120, 130, 130), 0), true);
});

test('rectsOverlap left-side separation beyond pad', () => {
  assert.equal(rectsOverlap(R(100, 0, 200, 50), R(0, 0, 80, 50), 8), false);
  assert.equal(rectsOverlap(R(100, 0, 200, 50), R(0, 0, 95, 50), 8), true);
});

test('no tips keeps card position, clamped into viewport margins', () => {
  assert.deepEqual(resolvePurposeCardAwayFromTips({ left: 300, top: 200, width: 280, height: 140 }, [], { vw: 1440, vh: 900 }), { left: 300, top: 200 });
  assert.deepEqual(resolvePurposeCardAwayFromTips({ left: -50, top: 0, width: 280, height: 140 }, [], { vw: 1440, vh: 900 }), { left: 12, top: 12 });
  assert.deepEqual(resolvePurposeCardAwayFromTips({ left: 1400, top: 880, width: 280, height: 140 }, [], { vw: 1440, vh: 900 }), { left: 1440 - 280 - 12, top: 900 - 140 - 12 });
});

test('collision with no room on the right moves the card above the tip', () => {
  const tip = R(900, 600, 1300, 700);
  const next = resolvePurposeCardAwayFromTips({ left: 1000, top: 620, width: 300, height: 140 }, [tip], { vw: 1440, vh: 900 });
  assert.equal(next.top, 600 - 140 - 12);
  assert.ok(next.left >= 12 && next.left + 300 <= 1440 - 12);
  assert.equal(rectsOverlap({ left: next.left, top: next.top, right: next.left + 300, bottom: next.top + 140 }, tip), false);
});

test('above fallback clamps left when card sits past the right margin', () => {
  const tip = R(1000, 500, 1430, 700);
  const next = resolvePurposeCardAwayFromTips({ left: 1300, top: 520, width: 300, height: 140 }, [tip], { vw: 1440, vh: 900 });
  assert.equal(next.top, 500 - 140 - 12);
  assert.equal(next.left, 1440 - 300 - 12);
});

test('no room right or above drops the card below the tip', () => {
  const tip = R(300, 20, 1100, 120);
  const next = resolvePurposeCardAwayFromTips({ left: 400, top: 30, width: 600, height: 140 }, [tip], { vw: 1280, vh: 800 });
  assert.equal(next.top, 120 + 12);
  assert.equal(next.left, 300);
  assert.equal(rectsOverlap({ left: next.left, top: next.top, right: next.left + 600, bottom: next.top + 140 }, tip), false);
});

test('below fallback is clamped to viewport bottom and left margin', () => {
  const tip = R(-40, 10, 1270, 700);
  const next = resolvePurposeCardAwayFromTips({ left: 100, top: 30, width: 900, height: 140 }, [tip], { vw: 1280, vh: 800 });
  assert.equal(next.left, 12);
  assert.equal(next.top, 800 - 140 - 12);
});

test('custom gap is honoured when shifting right', () => {
  const tip = R(20, 100, 260, 160);
  const next = resolvePurposeCardAwayFromTips({ left: 12, top: 110, width: 280, height: 140 }, [tip], { vw: 1440, vh: 900, gap: 30 });
  assert.equal(next.left, 290);
  assert.equal(next.top, 110);
});

test('multiple tips: iterates until clear or loop cap, result stays in viewport', () => {
  const tips = [R(20, 100, 260, 160), R(300, 100, 560, 160), R(600, 100, 860, 160)];
  const next = resolvePurposeCardAwayFromTips({ left: 12, top: 110, width: 200, height: 50 }, tips, { vw: 1440, vh: 900 });
  const box = { left: next.left, top: next.top, right: next.left + 200, bottom: next.top + 50 };
  assert.ok(tips.every((t) => !rectsOverlap(box, t)));
  const many = Array.from({ length: 30 }, (_, i) => R(i * 40, 0, i * 40 + 39, 900));
  const capped = resolvePurposeCardAwayFromTips({ left: 0, top: 100, width: 30, height: 50 }, many, { vw: 1440, vh: 900 });
  assert.ok(capped.left >= 12 && capped.top >= 12);
});
