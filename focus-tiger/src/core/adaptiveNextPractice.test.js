/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { T54_RESEARCH_RECEIVE_FIELDS } from './t54ResearchReceive.js';
import {
  ADAPTIVE_NEXT_HOURLY_MS,
  ADAPTIVE_NEXT_PRACTICE_IDS,
  ADAPTIVE_NEXT_PRACTICE_STORAGE_KEY,
  adaptiveNextCopyKey,
  isAdaptiveNextHourlyInviteUsed,
  selectAdaptiveNextPractice
} from './adaptiveNextPractice.js';

const CATALOG = Object.freeze({
  continueSlot: true,
  sameDurationMinutes: 25,
  shorterMinutes: 15,
  pauseFirst: true,
  ground: true,
  sitWithQuestion: true,
  deskAnchor: false
});

describe('T107 adaptive next practice', () => {
  it('adaptation off yields no suggestion', () => {
    assert.equal(
      selectAdaptiveNextPractice({
        adaptationEnabled: false,
        endLabel: 'ease',
        reason: 'pick',
        catalog: CATALOG
      }),
      null
    );
  });

  it('ease may offer continue slot without auto-start', () => {
    const offer = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      endLabel: 'ease',
      reason: 'pick',
      catalog: CATALOG
    });
    assert.equal(offer?.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.CONTINUE_SLOT);
    assert.equal(offer?.invite, true);
  });

  it('ease falls back to same duration when continue slot is absent', () => {
    const offer = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      endLabel: 'ease',
      reason: 'pick',
      catalog: { ...CATALOG, continueSlot: false }
    });
    assert.equal(offer?.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.SAME_DURATION);
    assert.equal(offer?.minutes, 25);
  });

  it('ease respects hourly invite cap', () => {
    assert.equal(
      selectAdaptiveNextPractice({
        adaptationEnabled: true,
        hourlyInviteUsed: true,
        endLabel: 'ease',
        reason: 'pick',
        catalog: CATALOG
      }),
      null
    );
  });

  it('tired prefers shorter duration, never longer', () => {
    const offer = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      endLabel: 'tired',
      reason: 'pick',
      catalog: CATALOG
    });
    assert.equal(offer?.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.SHORTER_DURATION);
    assert.equal(offer?.minutes, 15);
    assert.equal(offer?.invite, false);
  });

  it('tired without shorter offers pause-first', () => {
    const offer = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      endLabel: 'tired',
      reason: 'pick',
      catalog: { ...CATALOG, shorterMinutes: null }
    });
    assert.equal(offer?.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.PAUSE_FIRST);
  });

  it('skip echoes last offer and does not punish', () => {
    const offer = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      endLabel: null,
      reason: 'dismiss',
      catalog: CATALOG,
      lastOffer: {
        lastOfferId: ADAPTIVE_NEXT_PRACTICE_IDS.SAME_DURATION,
        lastMinutes: 25
      }
    });
    assert.equal(offer?.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.SAME_DURATION);
    assert.equal(offer?.invite, false);
  });

  it('skip with no last offer is empty', () => {
    assert.equal(
      selectAdaptiveNextPractice({
        adaptationEnabled: true,
        reason: 'timeout',
        catalog: CATALOG
      }),
      null
    );
  });

  it('paused invite class yields nothing', () => {
    assert.equal(
      selectAdaptiveNextPractice({
        adaptationEnabled: true,
        invitePaused: true,
        endLabel: 'ease',
        reason: 'pick',
        catalog: CATALOG
      }),
      null
    );
  });

  it('desk anchor stays hidden until T70 ships', () => {
    const offer = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      reason: 'dismiss',
      catalog: CATALOG,
      lastOffer: { lastOfferId: ADAPTIVE_NEXT_PRACTICE_IDS.DESK_ANCHOR }
    });
    assert.equal(offer, null);
  });

  it('hourly helper only counts ease invites inside one hour', () => {
    const now = 1_000_000;
    assert.equal(
      isAdaptiveNextHourlyInviteUsed(
        {
          lastOfferId: ADAPTIVE_NEXT_PRACTICE_IDS.CONTINUE_SLOT,
          lastOfferTs: now - 1_000,
          lastLabel: 'ease'
        },
        now
      ),
      true
    );
    assert.equal(
      isAdaptiveNextHourlyInviteUsed(
        {
          lastOfferId: ADAPTIVE_NEXT_PRACTICE_IDS.CONTINUE_SLOT,
          lastOfferTs: now - ADAPTIVE_NEXT_HOURLY_MS - 1,
          lastLabel: 'ease'
        },
        now
      ),
      false
    );
    assert.equal(
      isAdaptiveNextHourlyInviteUsed(
        {
          lastOfferId: ADAPTIVE_NEXT_PRACTICE_IDS.SHORTER_DURATION,
          lastOfferTs: now - 1_000,
          lastLabel: 'tired'
        },
        now
      ),
      false
    );
  });

  it('copy keys stay observational', () => {
    assert.equal(
      adaptiveNextCopyKey(ADAPTIVE_NEXT_PRACTICE_IDS.PAUSE_FIRST),
      'ADAPTIVE_NEXT_PAUSE_FIRST'
    );
  });

  it('storage key is not a T54 research field', () => {
    assert.equal(
      T54_RESEARCH_RECEIVE_FIELDS.includes(ADAPTIVE_NEXT_PRACTICE_STORAGE_KEY),
      false
    );
  });

  it('locale slice has en/zh/ja and no streak guilt', () => {
    const slice = JSON.parse(
      readFileSync(
        join(
          dirname(fileURLToPath(import.meta.url)),
          '../locales/slices/adaptive-next-practice.json'
        ),
        'utf8'
      )
    );
    const keys = Object.keys(slice.en);
    assert.deepEqual(Object.keys(slice.zh).sort(), keys.slice().sort());
    assert.deepEqual(Object.keys(slice.ja).sort(), keys.slice().sort());
    const banned = /streak|keep it up|don't stop|连胜|もっと頑張/i;
    for (const locale of Object.values(slice)) {
      for (const line of Object.values(locale)) {
        assert.equal(banned.test(String(line)), false, line);
        assert.notEqual(String(line).trim(), '');
      }
    }
    assert.notEqual(slice.ja.ADAPTIVE_NEXT_PROMPT, slice.en.ADAPTIVE_NEXT_PROMPT);
  });
});
