/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  journeyDailyCardFallbackLines,
  journeyDailyCardFilename,
  paintJourneyDailyCard,
  quoteForJourneyDailyCard,
  saveJourneyDailyCard
} from './journeyDailyCard.js';

describe('journeyDailyCard', () => {
  it('maps locale fallback keys through translate', () => {
    const lines = journeyDailyCardFallbackLines((key) =>
      key === 'JOURNEY_DAILY_CARD_FALLBACK_1' ? '静かな一行' : key
    );
    assert.equal(lines[1], '静かな一行');
    assert.equal(
      quoteForJourneyDailyCard({ dateKey: '2026-10-03', fallbackLines: lines }),
      lines[lines.length - 1]
    );
  });

  it('uses the same-day quiet line, otherwise a stable fallback', () => {
    assert.equal(
      quoteForJourneyDailyCard({
        dateKey: '2026-10-01',
        sameDayQuietLine: 'Sit a while.'
      }),
      'Sit a while.'
    );
    const a = quoteForJourneyDailyCard({ dateKey: '2026-10-01' });
    const b = quoteForJourneyDailyCard({ dateKey: '2026-10-01' });
    assert.equal(a, b);
    assert.ok(a.length > 0);
  });

  it('exports when a row has minutes and does not throw when minutes are zero', async () => {
    const calls = [];
    const canvas = {
      width: 0,
      height: 0,
      getContext() {
        return {
          canvas: thisCanvas,
          fillStyle: '',
          font: '',
          fillRect() {},
          fillText() {},
          measureText(text) {
            return { width: String(text).length * 8 };
          },
          drawImage() {}
        };
      }
    };
    const thisCanvas = canvas;
    const ok = await saveJourneyDailyCard({
      dateKey: '2026-10-01',
      minutes: 10,
      quote: 'A quiet day, kept.',
      createCanvas: () => canvas,
      download: async (_c, filename) => {
        calls.push(filename);
        return true;
      }
    });
    assert.equal(ok, true);
    assert.match(calls[0], /^focus-tiger-daily-card-2026-10-01-\d{9}\.png$/);
    const named = journeyDailyCardFilename({
      dateKey: '2026-10-10',
      at: '2026-10-10T06:30:01.000Z',
      kind: 'focus'
    });
    const namedAgain = journeyDailyCardFilename({
      dateKey: '2026-10-10',
      at: '2026-10-10T06:30:01.000Z',
      kind: 'reflected'
    });
    assert.notEqual(named, namedAgain);
    assert.match(named, /^focus-tiger-daily-card-2026-10-10-focus-\d{9}\.png$/);

    const empty = await saveJourneyDailyCard({
      dateKey: '2026-10-02',
      minutes: 0,
      quote: quoteForJourneyDailyCard({ dateKey: '2026-10-02' }),
      createCanvas: () => canvas,
      download: async () => true
    });
    assert.equal(empty, true);
    paintJourneyDailyCard(canvas.getContext('2d'), {
      dateKey: '2026-10-02',
      minutes: 0,
      quote: 'x'
    });
  });
});
