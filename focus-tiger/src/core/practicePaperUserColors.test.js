/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { getPracticePaperCheckInRhythm } from './practicePaperCheckInRhythm.js';
import {
  PRACTICE_PAPER_USER_COLOR_PALETTE,
  PRACTICE_PAPER_USER_COLOR_TONES,
  practicePaperUserColorTone,
  withPracticePaperUserColors
} from './practicePaperUserColors.js';

const here = dirname(fileURLToPath(import.meta.url));
const today = '2026-12-26';

function endRow(day, label, hour = 18) {
  const [y, m, d] = day.split('-').map(Number);
  return {
    sessionId: `${day}-${label}-${hour}`,
    ts: new Date(y, m - 1, d, hour, 0, 0).getTime(),
    label,
    phase: 'end'
  };
}

function hueSaturation(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h;
  if (max === r) h = 60 * (((g - b) / d) % 6);
  else if (max === g) h = 60 * ((b - r) / d + 2);
  else h = 60 * ((r - g) / d + 4);
  if (h < 0) h += 360;
  return { h, s, l };
}

describe('practicePaperUserColors (T28)', () => {
  it('maps 顺 / 乱 / 倦 to warm beige / misty blue / pale ochre', () => {
    assert.equal(practicePaperUserColorTone('ease'), 'warm-beige');
    assert.equal(practicePaperUserColorTone('restless'), 'misty-blue');
    assert.equal(practicePaperUserColorTone('tired'), 'pale-ochre');
    assert.deepEqual(PRACTICE_PAPER_USER_COLOR_TONES, {
      ease: 'warm-beige',
      restless: 'misty-blue',
      tired: 'pale-ochre'
    });
  });

  it('keeps days without a check-in and legacy rows without three states neutral', () => {
    for (const value of [null, undefined, '', 'unknown', 3, 'EASE', {}]) {
      assert.equal(practicePaperUserColorTone(value), 'neutral');
    }
  });

  it('colors the rolling 7-day slots, including a tired day, and leaves empty days neutral', () => {
    const block = getPracticePaperCheckInRhythm(
      [
        endRow('2026-12-26', 'tired'),
        endRow('2026-12-24', 'ease'),
        endRow('2026-12-23', 'restless'),
        endRow('2026-12-22', 'tired', 9),
        endRow('2026-12-22', 'ease', 21)
      ],
      today
    );
    const colored = withPracticePaperUserColors(block);
    assert.ok(colored);
    assert.equal(colored.slots.length, 7);
    const byDay = Object.fromEntries(colored.slots.map((s) => [s.dateKey, s]));
    assert.equal(byDay['2026-12-26'].tone, 'pale-ochre');
    assert.equal(byDay['2026-12-26'].label, 'tired');
    assert.equal(byDay['2026-12-24'].tone, 'warm-beige');
    assert.equal(byDay['2026-12-23'].tone, 'misty-blue');
    // latest end check-in of the day wins, same as T65
    assert.equal(byDay['2026-12-22'].tone, 'warm-beige');
    for (const day of ['2026-12-20', '2026-12-21', '2026-12-25']) {
      assert.equal(byDay[day].label, null);
      assert.equal(byDay[day].tone, 'neutral');
    }
  });

  it('treats imported rows without a valid three-state label as neutral', () => {
    const colored = withPracticePaperUserColors({
      slots: [
        { dateKey: '2026-12-25', label: 'legacy-score-4' },
        { dateKey: '2026-12-26' }
      ]
    });
    assert.deepEqual(
      colored.slots.map((s) => [s.label, s.tone]),
      [
        [null, 'neutral'],
        [null, 'neutral']
      ]
    );
  });

  it('keeps the T65 empty window hidden (returns null)', () => {
    assert.equal(withPracticePaperUserColors(getPracticePaperCheckInRhythm([], today)), null);
    assert.equal(withPracticePaperUserColors(null), null);
    assert.equal(withPracticePaperUserColors(undefined), null);
  });

  it('uses a muted product palette with no traffic-light red / yellow / green', () => {
    const fills = ['warm-beige', 'misty-blue', 'pale-ochre'].map(
      (tone) => PRACTICE_PAPER_USER_COLOR_PALETTE[tone]
    );
    assert.equal(new Set(fills).size, 3);
    for (const hex of fills) {
      assert.match(hex, /^#[0-9a-f]{6}$/);
      const { s, l } = hueSaturation(hex);
      assert.ok(s <= 0.6, `${hex} is too saturated (${s.toFixed(2)}) for a quiet paper tone`);
      assert.ok(l >= 0.6, `${hex} is too dark (${l.toFixed(2)})`);
    }
    const traffic = ['#ff0000', '#e53935', '#d32f2f', '#ffff00', '#fdd835', '#ffc107', '#00ff00', '#4caf50', '#2e7d32', '#22c55e', '#ef4444', '#eab308'];
    for (const hex of fills) assert.ok(!traffic.includes(hex), hex);
    assert.equal(PRACTICE_PAPER_USER_COLOR_PALETTE.neutral, 'transparent');
  });

  it('adds no anxiety, clinical, or health-score wording', () => {
    const banned = [
      '异常',
      '不合格',
      '不健康',
      '故障',
      '健康分',
      'abnormal',
      'unhealthy',
      'fail',
      'health score',
      'warning',
      '異常',
      '不合格'
    ];
    const sources = [
      readFileSync(join(here, 'practicePaperUserColors.js'), 'utf8'),
      Object.keys(PRACTICE_PAPER_USER_COLOR_PALETTE).join(' '),
      Object.values(PRACTICE_PAPER_USER_COLOR_TONES).join(' ')
    ].join('\n');
    // Comments may name the banned words to state the prohibition; check identifiers and tone names only.
    const code = sources
      .split('\n')
      .filter((line) => !/^\s*(\*|\/\*|\/\/)/.test(line))
      .join('\n')
      .toLowerCase();
    for (const word of banned) {
      assert.ok(!code.includes(word.toLowerCase()), `banned wording: ${word}`);
    }
    const slice = JSON.parse(
      readFileSync(join(here, '..', 'locales', 'slices', 'practice-paper.json'), 'utf8')
    );
    for (const lang of ['en', 'zh', 'ja']) {
      for (const [key, text] of Object.entries(slice[lang])) {
        if (!key.startsWith('PRACTICE_PAPER_CHECKIN')) continue;
        for (const word of ['异常', '不合格', '不健康', 'abnormal', 'unhealthy']) {
          assert.ok(!String(text).toLowerCase().includes(word), `${lang}.${key}: ${word}`);
        }
      }
    }
  });

  it('wires read-only dots into the Practice Paper check-in rhythm block', () => {
    const ui = readFileSync(join(here, '..', 'ui', 'GrowthJourneyDetailUI.js'), 'utf8');
    assert.match(ui, /withPracticePaperUserColors\(/);
    assert.match(ui, /practice-paper-check-in-dot/);
    assert.match(ui, /dot\.dataset\.tone = slot\.tone/);
    for (const [tone, hex] of Object.entries(PRACTICE_PAPER_USER_COLOR_PALETTE)) {
      if (tone === 'neutral') continue;
      const rule = new RegExp(
        `paper-check-in-dot\\[data-tone='${tone}'\\]\\s*\\{[^}]*background: ${hex};`
      );
      assert.match(ui, rule, tone);
    }
    // labels stay, so color is never the only signal
    assert.match(ui, /awakenCheckInLabelLocaleKey\(slot\.label\)/);
  });
});
