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
  readAdaptiveCoPracticeContext,
  resolveAdaptiveObservationalBackRef,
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

describe('T107 + T108 + T85 co-practice closed-loop selection', () => {
  it('readAdaptiveCoPracticeContext gathers T108 goals, Your Focus, local notes, desk-start, and T85 helpfulness without consent popups', async () => {
    const { GROWTH_STATE_STORAGE_KEY } = await import('./growthState/growthStateStore.js');
    const { GROWTH_JOURNEY_FOCUS_STAGE_KEY } = await import('./growthJourneyStage.js');
    const { GROWTH_JOURNAL_STORAGE_KEY } = await import('./growthJournal/growthJournalStore.js');
    const { DESK_START_PREFERENCE_STORAGE_KEY } = await import('./deskStartPreference.js');
    const { LOCAL_HELPFULNESS_STORAGE_KEY } = await import('./localHelpfulnessStore.js');
    const { AWAKEN_CHECKIN_STORAGE_KEY } = await import('./awakenCheckInStore.js');

    const map = new Map([
      [
        GROWTH_STATE_STORAGE_KEY,
        JSON.stringify({
          v: 1,
          goalsConsentAt: null,
          goals: [
            { id: 'g1', text: 'Stay grounded during afternoon work', status: 'active', createdAt: 100 }
          ],
          derivedSuppress: { adaptation: false }
        })
      ],
      [GROWTH_JOURNEY_FOCUS_STAGE_KEY, 'steady'],
      [
        GROWTH_JOURNAL_STORAGE_KEY,
        JSON.stringify({
          v: 1,
          entries: [{ id: 'd1', source: 'diary', at: '2026-12-25T08:00:00.000Z', text: 'Noticed shoulders tensing.' }]
        })
      ],
      [DESK_START_PREFERENCE_STORAGE_KEY, JSON.stringify({ hour: 9, minute: 15 })],
      [
        LOCAL_HELPFULNESS_STORAGE_KEY,
        JSON.stringify({ score: 2, dateKey: '2026-12-25', at: '2026-12-25T08:30:00.000Z' })
      ],
      [
        AWAKEN_CHECKIN_STORAGE_KEY,
        JSON.stringify([{ sessionId: 's1', ts: Date.now(), phase: 'end', label: 'restless' }])
      ]
    ]);
    const storage = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k)
    };

    const ctx = readAdaptiveCoPracticeContext({ storage });
    assert.equal(ctx.primaryGoal, 'Stay grounded during afternoon work');
    assert.equal(ctx.focusStage, 'steady');
    assert.equal(ctx.recentDiaryCount, 1);
    assert.equal(ctx.hasDeskStartAnchor, true);
    assert.equal(ctx.helpfulnessScore, 2);
    assert.equal(ctx.lowHelpfulness, true);
    assert.deepEqual(ctx.recentEndLabels, ['restless']);
  });

  it('selects GROUND on restless when steady/begin focus, repeated restless, grounding goal, or low helpfulness', () => {
    const byFocus = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      endLabel: 'restless',
      reason: 'pick',
      catalog: CATALOG,
      coPracticeContext: { focusStage: 'steady' }
    });
    assert.equal(byFocus?.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.GROUND);
    assert.equal(byFocus?.invite, false);

    const byRepeatedRestless = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      endLabel: 'restless',
      reason: 'pick',
      catalog: CATALOG,
      coPracticeContext: { recentEndLabels: ['restless', 'restless'] }
    });
    assert.equal(byRepeatedRestless?.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.GROUND);

    const byLowHelpfulness = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      endLabel: 'restless',
      reason: 'pick',
      catalog: CATALOG,
      coPracticeContext: { helpfulnessScore: 1, lowHelpfulness: true }
    });
    assert.equal(byLowHelpfulness?.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.GROUND);
  });

  it('selects SIT_WITH_QUESTION on ease when notice/integrated focus or local noticing notes exist', () => {
    const byNotes = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      endLabel: 'ease',
      reason: 'pick',
      catalog: CATALOG,
      coPracticeContext: { recentDiaryCount: 1, latestDiaryText: 'Noticed quiet curiosity.' }
    });
    assert.equal(byNotes?.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.SIT_WITH_QUESTION);
    assert.equal(byNotes?.invite, false);

    const byFocus = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      endLabel: 'ease',
      reason: 'pick',
      catalog: CATALOG,
      coPracticeContext: { focusStage: 'notice' }
    });
    assert.equal(byFocus?.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.SIT_WITH_QUESTION);
  });

  it('selects DESK_ANCHOR only when desk-start time is configured (catalog.deskAnchor === true)', () => {
    const withoutDeskTime = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      endLabel: 'ease',
      reason: 'pick',
      catalog: { ...CATALOG, deskAnchor: false },
      coPracticeContext: { focusStage: 'practice', primaryGoal: 'Start morning desk work calmly' }
    });
    assert.notEqual(withoutDeskTime?.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.DESK_ANCHOR);

    const withDeskTime = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      endLabel: 'ease',
      reason: 'pick',
      catalog: { ...CATALOG, deskAnchor: true },
      coPracticeContext: { focusStage: 'practice', primaryGoal: 'Start morning desk work calmly' }
    });
    assert.equal(withDeskTime?.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.DESK_ANCHOR);
    assert.equal(withDeskTime?.invite, false);
  });

  it('T85 low helpfulness softens repeated tired shorter-duration into pause-first; missing helpfulness acts as skip', () => {
    const missingHelp = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      endLabel: 'tired',
      reason: 'pick',
      catalog: CATALOG,
      lastOffer: { lastOfferId: ADAPTIVE_NEXT_PRACTICE_IDS.SHORTER_DURATION },
      coPracticeContext: { helpfulnessScore: null, lowHelpfulness: false }
    });
    assert.equal(missingHelp?.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.SHORTER_DURATION);

    const lowHelp = selectAdaptiveNextPractice({
      adaptationEnabled: true,
      endLabel: 'tired',
      reason: 'pick',
      catalog: CATALOG,
      lastOffer: { lastOfferId: ADAPTIVE_NEXT_PRACTICE_IDS.SHORTER_DURATION },
      coPracticeContext: { helpfulnessScore: 2, lowHelpfulness: true }
    });
    assert.equal(lowHelp?.practiceId, ADAPTIVE_NEXT_PRACTICE_IDS.PAUSE_FIRST);
  });

  it('resolveAdaptiveObservationalBackRef follows goal > focus > notes > endLabel priority', () => {
    assert.deepEqual(
      resolveAdaptiveObservationalBackRef(
        { primaryGoal: 'Pause before replying', focusStage: 'notice', recentDiaryCount: 2 },
        'ease'
      ),
      { key: 'ADAPTIVE_NEXT_BACKREF_GOAL', goal: 'Pause before replying' }
    );
    assert.deepEqual(
      resolveAdaptiveObservationalBackRef({ focusStage: 'steady', recentDiaryCount: 1 }, 'restless'),
      { key: 'ADAPTIVE_NEXT_BACKREF_FOCUS', focusTitleKey: 'GROWTH_JOURNEY_FOCUS_TITLE_STEADY' }
    );
    assert.deepEqual(
      resolveAdaptiveObservationalBackRef({ recentDiaryCount: 1 }, 'ease'),
      { key: 'ADAPTIVE_NEXT_BACKREF_NOTES' }
    );
    assert.deepEqual(
      resolveAdaptiveObservationalBackRef({}, 'tired'),
      { key: 'ADAPTIVE_NEXT_BACKREF_TIRED' }
    );
  });
});

describe('#2606 orientation in the co-practice context', () => {
  const KEY = 'focus-tiger.cold-start-goal-choice.v1';
  function mem(seed = {}) {
    const map = new Map(Object.entries(seed));
    return {
      map,
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k)
    };
  }
  const LABELS = {
    'study-work': 'COLD_START_ORIENT_D1_LABEL',
    breath: 'COLD_START_ORIENT_D2_LABEL',
    mindfulness: 'COLD_START_ORIENT_D3_LABEL',
    confide: 'COLD_START_ORIENT_D4_LABEL'
  };

  it('reads each saved D1–D4 orientation and resolves an orientation-aligned back-reference', () => {
    for (const [id, labelKey] of Object.entries(LABELS)) {
      const storage = mem({ [KEY]: id });
      const ctx = readAdaptiveCoPracticeContext({ storage });
      assert.equal(ctx.orientation, id);
      assert.deepEqual(resolveAdaptiveObservationalBackRef(ctx, null), {
        key: 'ADAPTIVE_NEXT_BACKREF_FOCUS',
        focusTitleKey: labelKey
      });
      assert.equal(storage.map.get(KEY), id, 'read is side-effect free');
    }
  });

  it('browse, D5, empty, corrupt and throwing storage yield no orientation and keep the old null result', () => {
    for (const raw of ['browse', 'growth-journey', 'focus', 'calm', '', '{"choice":"breath"}', 'BREATH', '???']) {
      const storage = mem({ [KEY]: raw });
      const ctx = readAdaptiveCoPracticeContext({ storage });
      assert.equal(ctx.orientation, null, raw);
      assert.equal(resolveAdaptiveObservationalBackRef(ctx, null), null, raw);
      assert.equal(storage.map.get(KEY), raw, 'corrupt value is not removed by a read');
    }
    const empty = readAdaptiveCoPracticeContext({ storage: mem() });
    assert.equal(empty.orientation, null);
    assert.equal(resolveAdaptiveObservationalBackRef(empty, null), null);
    assert.equal(readAdaptiveCoPracticeContext({ storage: null }).orientation, null);
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      }
    };
    assert.equal(readAdaptiveCoPracticeContext({ storage: throwing }).orientation, null);
    assert.equal(resolveAdaptiveObservationalBackRef({ orientation: 'browse' }, null), null);
    assert.equal(resolveAdaptiveObservationalBackRef({ orientation: 42 }, null), null);
  });

  it('orientation never overrides an authorized goal, Your Focus, notes, or an end label', () => {
    assert.deepEqual(
      resolveAdaptiveObservationalBackRef({ orientation: 'breath', primaryGoal: 'Pause before replying' }, null),
      { key: 'ADAPTIVE_NEXT_BACKREF_GOAL', goal: 'Pause before replying' }
    );
    assert.deepEqual(
      resolveAdaptiveObservationalBackRef({ orientation: 'confide', focusStage: 'steady' }, null),
      { key: 'ADAPTIVE_NEXT_BACKREF_FOCUS', focusTitleKey: 'GROWTH_JOURNEY_FOCUS_TITLE_STEADY' }
    );
    assert.deepEqual(
      resolveAdaptiveObservationalBackRef({ orientation: 'mindfulness', recentDiaryCount: 1 }, null),
      { key: 'ADAPTIVE_NEXT_BACKREF_NOTES' }
    );
    assert.deepEqual(
      resolveAdaptiveObservationalBackRef({ orientation: 'study-work', recentChangeCount: 1 }, null),
      { key: 'ADAPTIVE_NEXT_BACKREF_NOTES' }
    );
    assert.deepEqual(
      resolveAdaptiveObservationalBackRef({ orientation: 'breath' }, 'tired'),
      { key: 'ADAPTIVE_NEXT_BACKREF_TIRED' }
    );
  });

  it('orientation label keys exist in en/zh/ja and the focus back-reference has a {{focus}} slot', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const orient = JSON.parse(
      readFileSync(join(here, '../locales/slices/cold-start-goal-orientation.json'), 'utf8')
    );
    const adaptive = JSON.parse(
      readFileSync(join(here, '../locales/slices/adaptive-next-practice.json'), 'utf8')
    );
    for (const locale of ['en', 'zh', 'ja']) {
      assert.match(adaptive[locale].ADAPTIVE_NEXT_BACKREF_FOCUS, /\{\{focus\}\}/);
      for (const labelKey of Object.values(LABELS)) {
        assert.equal(typeof orient[locale][labelKey], 'string');
        assert.ok(orient[locale][labelKey].trim());
      }
    }
  });
});
