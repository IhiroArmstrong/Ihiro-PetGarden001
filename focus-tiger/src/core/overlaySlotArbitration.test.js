/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { STATES } from './StateManager.js';
import {
  COLD_START_GOAL_OPTIONS_SEEN_KEY,
  COLD_START_GOAL_SEEN_KEY
} from './coldStartGoalGate.js';
import { computePostSessionOverlayActive } from './SessionUiGate.js';
import { isReminderBusySession } from './InAppReminderBannerController.js';
import { isHonestyPhaseBusy, isHonestyUiBusy } from './sessionChromeSync.js';
import {
  FIRST_CARD_DEFER_PRIORITY,
  OVERLAY_SLOT_KIND,
  OVERLAY_SOURCES,
  OVERLAY_SOURCE_CONTRACTS,
  OVERLAY_OUTSIDE_DISMISS,
  OVERLAY_DORMANT_WAKE
} from './overlaySlotContractRegistry.js';
import {
  buildOverlaySnapshot,
  deriveSceneAnimOverlayBusy,
  deriveOverlayBusyForSprite,
  derivePostSessionOverlayFromSources,
  derivePostSessionOverlayActiveTarget,
  deriveReminderBusySession,
  deriveReminderBusySessionTarget,
  deriveTeaBubbleBusy,
  deriveTeaBubbleBusyTarget,
  deriveMomentWhisperBusy,
  deriveFocusAwarenessCardBusy,
  deriveFocusingSoftCardBusy,
  deriveIdleYinTapOverlayBusy,
  derivePracticeBackupBusy,
  deriveConfideOpenBlocked,
  deriveSeasonalThemeBusy,
  deriveElectronIdleContextMenuBlocked,
  deriveHonestyIdleEntryBlocked,
  requestOverlaySlot,
  canAttemptFirstCard
} from './overlaySlotArbitration.js';

/** Inline replica of main.isSceneAnimOverlayBusy (pre-PR-2). */
function legacySceneAnimOverlayBusy(flags) {
  return (
    flags.honestyPhase !== 'hidden' ||
    flags.arrivalOpen ||
    flags.reflectionOpen ||
    flags.microRitualOpen ||
    flags.focusDurationPickerOpen
  );
}

/** Inline replica of main contextual tea isBusy. */
function legacyTeaBubbleBusy(flags) {
  return (
    flags.tipJarOpen ||
    flags.supportModalOpen ||
    flags.sanctuaryOpen ||
    flags.membershipOpen ||
    flags.mustardSeedOpen ||
    flags.reflectionOpen ||
    flags.arrivalOpen ||
    flags.compassOpen
  );
}

/** Inline replica of main.isMomentWhisperBusy. */
function legacyMomentWhisperBusy(flags, forKey) {
  if (flags.compassOpen) return true;
  if (flags.sessionState === STATES.CELEBRATE) return true;
  if (flags.microRitualOpen) return true;
  if (
    forKey !== 'arrive' &&
    flags.honestyPhase &&
    flags.honestyPhase !== 'hidden'
  ) {
    return true;
  }
  if (flags.companionPickerOpen) return true;
  if (forKey !== 'arrive' && flags.arrivalOpen) return true;
  if (forKey !== 'reflect' && flags.reflectionOpen) return true;
  return false;
}

describe('buildOverlaySnapshot', () => {
  it('defaults to idle / hidden honesty', () => {
    const s = buildOverlaySnapshot();
    assert.equal(s.sessionState, STATES.IDLE);
    assert.equal(s.honestyPhase, 'hidden');
    assert.equal(s.arrivalOpen, false);
  });
});

describe('legacy derive equivalence (Phase A regression)', () => {
  const phases = ['hidden', 'prompt', 'duration', 'breath', 'thanks'];

  for (const honestyPhase of phases) {
    for (const arrivalOpen of [false, true]) {
      for (const reflectionOpen of [false, true]) {
        for (const microRitualOpen of [false, true]) {
          for (const focusDurationPickerOpen of [false, true]) {
            it(`sceneAnim busy parity phase=${honestyPhase}`, () => {
              const flags = {
                honestyPhase,
                arrivalOpen,
                reflectionOpen,
                microRitualOpen,
                focusDurationPickerOpen
              };
              const snapshot = buildOverlaySnapshot(flags);
              assert.equal(
                deriveSceneAnimOverlayBusy(snapshot),
                legacySceneAnimOverlayBusy(flags)
              );
              assert.equal(
                deriveOverlayBusyForSprite(snapshot),
                legacySceneAnimOverlayBusy(flags)
              );
            });
          }
        }
      }
    }
  }

  it('postSession sources match computePostSessionOverlayActive array', () => {
    const combos = [
      [true, false, false, false, false],
      [false, true, false, true, false],
      [false, false, true, false, true]
    ];
    for (const [a, r, m, rf, fdp] of combos) {
      const snapshot = buildOverlaySnapshot({
        arrivalOpen: a,
        reflectionOpen: r,
        microRitualOpen: m,
        ritualFlowOpen: rf,
        focusDurationPickerOpen: fdp
      });
      assert.equal(
        derivePostSessionOverlayFromSources(snapshot),
        computePostSessionOverlayActive([a, r, m, rf, fdp])
      );
    }
  });

  it('mustard-seed NOT in legacy postSession sources (C1 gap preserved)', () => {
    const snapshot = buildOverlaySnapshot({
      mustardSeedOpen: true,
      arrivalOpen: false,
      reflectionOpen: false
    });
    assert.equal(derivePostSessionOverlayFromSources(snapshot), false);
  });

  it('reminder busy matches isReminderBusySession', () => {
    const states = [STATES.IDLE, STATES.FOCUSING, STATES.CELEBRATE];
    for (const sessionState of states) {
      for (const arrivalOpen of [false, true]) {
        const snapshot = buildOverlaySnapshot({ sessionState, arrivalOpen });
        assert.equal(
          deriveReminderBusySession(snapshot),
          isReminderBusySession({
            state: sessionState,
            arrivalOpen,
            reflectionOpen: false,
            microRitualOpen: false
          })
        );
      }
    }
  });

  it('tea bubble busy parity', () => {
    const flags = {
      tipJarOpen: true,
      supportModalOpen: false,
      sanctuaryOpen: false,
      membershipOpen: false,
      mustardSeedOpen: false,
      reflectionOpen: true,
      arrivalOpen: false,
      compassOpen: false
    };
    const snapshot = buildOverlaySnapshot(flags);
    assert.equal(deriveTeaBubbleBusy(snapshot), legacyTeaBubbleBusy(flags));
  });

  it('tea bubble legacy gap: honesty breath NOT busy (C2 pre-fix)', () => {
    const snapshot = buildOverlaySnapshot({ honestyPhase: 'breath' });
    assert.equal(deriveTeaBubbleBusy(snapshot), false);
  });

  it('moment whisper key-aware parity', () => {
    const flags = {
      compassOpen: false,
      sessionState: STATES.IDLE,
      microRitualOpen: false,
      honestyPhase: 'prompt',
      companionPickerOpen: false,
      arrivalOpen: true,
      reflectionOpen: true
    };
    const snapshot = buildOverlaySnapshot(flags);
    assert.equal(
      deriveMomentWhisperBusy(snapshot, 'arrive'),
      legacyMomentWhisperBusy(flags, 'arrive')
    );
    assert.equal(
      deriveMomentWhisperBusy(snapshot, 'reflect'),
      legacyMomentWhisperBusy(flags, 'reflect')
    );
    assert.equal(
      deriveMomentWhisperBusy(snapshot, 'focus'),
      legacyMomentWhisperBusy(flags, 'focus')
    );
  });

  it('focus awareness busy includes all honesty phases', () => {
    const snapshot = buildOverlaySnapshot({
      honestyPhase: 'prompt',
      arrivalOpen: false
    });
    assert.equal(deriveFocusAwarenessCardBusy(snapshot), true);
  });

  it('idle yin tap uses gate flag and honesty phase subset', () => {
    const gateOnly = buildOverlaySnapshot({
      postSessionOverlayActive: true,
      honestyPhase: 'prompt'
    });
    assert.equal(deriveIdleYinTapOverlayBusy(gateOnly), true);

    const phaseOnly = buildOverlaySnapshot({
      honestyPhase: 'duration',
      postSessionOverlayActive: false
    });
    assert.equal(deriveIdleYinTapOverlayBusy(phaseOnly), true);

    const promptOnly = buildOverlaySnapshot({
      honestyPhase: 'prompt',
      postSessionOverlayActive: false
    });
    assert.equal(deriveIdleYinTapOverlayBusy(promptOnly), false);
  });

  it('confideOpen occupies idle tap and enter-sleep (registry, not main OR)', () => {
    assert.equal(deriveIdleYinTapOverlayBusy({ confideOpen: true }), true);
    assert.equal(
      deriveIdleYinTapOverlayBusy(buildOverlaySnapshot({ confideOpen: true })),
      true
    );
    assert.equal(
      deriveSceneAnimOverlayBusy(buildOverlaySnapshot({ confideOpen: true })),
      true
    );
  });

  it('Support family occupies enter-sleep via blocksEnterSleep', () => {
    assert.equal(
      deriveSceneAnimOverlayBusy(
        buildOverlaySnapshot({ supportModalOpen: true })
      ),
      true
    );
    assert.equal(
      deriveSceneAnimOverlayBusy(buildOverlaySnapshot({ tipJarOpen: true })),
      true
    );
    assert.equal(
      deriveIdleYinTapOverlayBusy(
        buildOverlaySnapshot({ supportModalOpen: true })
      ),
      true
    );
  });

  it('Privacy sheet occupies idle tap when purpose is hidden', () => {
    assert.equal(
      deriveIdleYinTapOverlayBusy(
        buildOverlaySnapshot({
          privacySheetOpen: true,
          purposeCardOpen: false
        })
      ),
      true
    );
  });

  it('practice backup busy parity', () => {
    const snapshot = buildOverlaySnapshot({
      sessionState: STATES.IDLE,
      arrivalOpen: true,
      honestyPhase: 'hidden',
      postSessionOverlayActive: false
    });
    const d = derivePracticeBackupBusy(snapshot);
    assert.equal(d.busy, true);
    assert.equal(d.retry, true);
  });

  it('confide blocked when bridge visible', () => {
    const snapshot = buildOverlaySnapshot({ honestyBridgeVisible: true });
    assert.equal(deriveConfideOpenBlocked(snapshot), true);
  });

  it('seasonal theme busy is arrival|reflection|micro only', () => {
    assert.equal(
      deriveSeasonalThemeBusy(buildOverlaySnapshot({ ritualFlowOpen: true })),
      false
    );
    assert.equal(
      deriveSeasonalThemeBusy(buildOverlaySnapshot({ microRitualOpen: true })),
      true
    );
  });

  it('electron context menu blocked when honesty prompt', () => {
    const snapshot = buildOverlaySnapshot({ honestyPhase: 'prompt' });
    assert.equal(deriveElectronIdleContextMenuBlocked(snapshot), true);
  });

  it('honesty idle entry blocked includes focusing', () => {
    const snapshot = buildOverlaySnapshot({ sessionState: STATES.FOCUSING });
    assert.equal(deriveHonestyIdleEntryBlocked(snapshot), true);
  });
});

describe('target matrix (C1–C6 · PR-2 contract)', () => {
  it('C1: mustard-seed in target postSession sources', () => {
    const snapshot = buildOverlaySnapshot({ mustardSeedOpen: true });
    assert.equal(derivePostSessionOverlayActiveTarget(snapshot), true);
    assert.equal(derivePostSessionOverlayFromSources(snapshot), false);
  });

  it('C2: tea bubble target blocks honesty breath', () => {
    const snapshot = buildOverlaySnapshot({ honestyPhase: 'breath' });
    assert.equal(deriveTeaBubbleBusyTarget(snapshot), true);
    assert.equal(deriveTeaBubbleBusy(snapshot), false);
  });

  it('C3: tea bubble target blocks micro ritual', () => {
    const snapshot = buildOverlaySnapshot({ microRitualOpen: true });
    assert.equal(deriveTeaBubbleBusyTarget(snapshot), true);
  });

  it('C4: reminder target blocks compass open', () => {
    const snapshot = buildOverlaySnapshot({ compassOpen: true });
    assert.equal(deriveReminderBusySession(snapshot), false);
    assert.equal(deriveReminderBusySessionTarget(snapshot), true);
    const d = requestOverlaySlot({
      source: OVERLAY_SOURCES.REMINDER_BANNER,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot
    });
    assert.equal(d.canShow, false);
    assert.ok(d.mustYieldTo.includes(OVERLAY_SOURCES.GROWTH_COMPASS));
  });

  it('C5: reminder target blocks mustard seed', () => {
    const snapshot = buildOverlaySnapshot({ mustardSeedOpen: true });
    assert.equal(deriveReminderBusySessionTarget(snapshot), true);
    const d = requestOverlaySlot({
      source: OVERLAY_SOURCES.REMINDER_BANNER,
      intent: 'show',
      snapshot
    });
    assert.equal(d.canShow, false);
  });

  it('reminder target blocks cold start deck, practice study invite, welcome sequence', () => {
    assert.equal(
      deriveReminderBusySessionTarget(
        buildOverlaySnapshot({
          coldStartGoalOpen: true,
          practiceStudyFirstSitInviteImminent: false
        })
      ),
      true
    );
    assert.equal(
      deriveReminderBusySessionTarget(
        buildOverlaySnapshot({
          practiceStudyFirstSitInviteOpen: true,
          practiceStudyFirstSitInviteImminent: false
        })
      ),
      true
    );
    assert.equal(
      deriveReminderBusySessionTarget(
        buildOverlaySnapshot({
          welcomeSequencePlaying: true,
          practiceStudyFirstSitInviteImminent: false
        })
      ),
      true
    );
  });

  it('reminder target is not busy when optsSeen=1 but direction banner is not open', () => {
    const prev = globalThis.localStorage;
    const store = new Map([
      [COLD_START_GOAL_SEEN_KEY, '1'],
      [COLD_START_GOAL_OPTIONS_SEEN_KEY, '1']
    ]);
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, v)
    };
    try {
      const snapshot = buildOverlaySnapshot({
        sessionState: STATES.IDLE,
        practiceStudyFirstSitInviteImminent: false
      });
      assert.equal(deriveReminderBusySessionTarget(snapshot), false);
    } finally {
      globalThis.localStorage = prev;
    }
  });

  it('reminder target is busy only when direction-update banner is actually open', () => {
    assert.equal(
      deriveReminderBusySessionTarget(
        buildOverlaySnapshot({
          todayDirectionOptionsBannerOpen: true,
          practiceStudyFirstSitInviteImminent: false
        })
      ),
      true
    );
  });

  it('reminder target is busy when practice study invite is imminent', () => {
    assert.equal(
      deriveReminderBusySessionTarget(
        buildOverlaySnapshot({ practiceStudyFirstSitInviteImminent: true })
      ),
      true
    );
  });

  it('reminder target reads a live visible practice-study invite as busy', () => {
    const prevDoc = globalThis.document;
    globalThis.document = {
      getElementById: (id) =>
        id === 'practice-study-first-sit-invite'
          ? {
              hidden: false,
              classList: { contains: (name) => name === 'is-visible' }
            }
          : null
    };
    try {
      const snapshot = buildOverlaySnapshot({
        sessionState: STATES.IDLE,
        practiceStudyFirstSitInviteImminent: false
      });
      assert.equal(deriveReminderBusySessionTarget(snapshot), true);
    } finally {
      globalThis.document = prevDoc;
    }
  });

  it('reminder target blocks email journey sit-complete prompt like practice study invite', () => {
    assert.equal(
      deriveReminderBusySessionTarget(
        buildOverlaySnapshot({
          emailJourneySitPromptOpen: true,
          practiceStudyFirstSitInviteImminent: false
        })
      ),
      true
    );
  });

  it('reminder target reads a live visible email sit-complete prompt as busy', () => {
    const prevDoc = globalThis.document;
    globalThis.document = {
      getElementById: (id) =>
        id === 'email-journey-sit-complete-prompt'
          ? {
              hidden: false,
              classList: { contains: (name) => name === 'is-visible' }
            }
          : null
    };
    try {
      const snapshot = buildOverlaySnapshot({
        sessionState: STATES.IDLE,
        practiceStudyFirstSitInviteImminent: false
      });
      assert.equal(deriveReminderBusySessionTarget(snapshot), true);
    } finally {
      globalThis.document = prevDoc;
    }
  });

  it('reminder target reads a live visible direction-update bar as busy', () => {
    const prevDoc = globalThis.document;
    globalThis.document = {
      getElementById: (id) =>
        id === 'today-direction-options-banner'
          ? {
              hidden: false,
              classList: { contains: (name) => name === 'is-visible' }
            }
          : null
    };
    try {
      const snapshot = buildOverlaySnapshot({
        sessionState: STATES.IDLE,
        practiceStudyFirstSitInviteImminent: false
      });
      assert.equal(deriveReminderBusySessionTarget(snapshot), true);
    } finally {
      globalThis.document = prevDoc;
    }
  });

  it('reminder target blocks ritual flow, duration picker, flower welcome', () => {
    assert.equal(
      deriveReminderBusySessionTarget(
        buildOverlaySnapshot({ ritualFlowOpen: true })
      ),
      true
    );
    assert.equal(
      deriveReminderBusySessionTarget(
        buildOverlaySnapshot({ focusDurationPickerOpen: true })
      ),
      true
    );
    assert.equal(
      deriveReminderBusySessionTarget(
        buildOverlaySnapshot({ flowerWelcomeVisible: true })
      ),
      true
    );
  });

  it('reminder target aligns with tea bubble on honesty prompt', () => {
    const snapshot = buildOverlaySnapshot({ honestyPhase: 'prompt' });
    assert.equal(deriveReminderBusySessionTarget(snapshot), true);
    assert.equal(deriveTeaBubbleBusyTarget(snapshot), true);
    assert.equal(isHonestyPhaseBusy('prompt'), false);
  });

  it('focus awareness busy includes mustard seed and ritual flow', () => {
    assert.equal(
      deriveFocusAwarenessCardBusy(
        buildOverlaySnapshot({ mustardSeedOpen: true })
      ),
      true
    );
    assert.equal(
      deriveFocusAwarenessCardBusy(
        buildOverlaySnapshot({ ritualFlowOpen: true })
      ),
      true
    );
  });

  it('C6: first-card queue flower > goal > compass > wellness', () => {
    assert.deepEqual(FIRST_CARD_DEFER_PRIORITY, [
      OVERLAY_SOURCES.FLOWER_WELCOME,
      OVERLAY_SOURCES.COLD_START_GOAL,
      OVERLAY_SOURCES.GROWTH_COMPASS,
      OVERLAY_SOURCES.WELLNESS_FIRST
    ]);

    const withFlower = buildOverlaySnapshot({ flowerWelcomeVisible: true });
    assert.equal(
      canAttemptFirstCard(OVERLAY_SOURCES.COLD_START_GOAL, withFlower),
      false
    );
    assert.equal(
      canAttemptFirstCard(OVERLAY_SOURCES.GROWTH_COMPASS, withFlower),
      false
    );
    assert.equal(
      canAttemptFirstCard(OVERLAY_SOURCES.WELLNESS_FIRST, withFlower),
      false
    );

    const withGoal = buildOverlaySnapshot({ coldStartGoalOpen: true });
    assert.equal(
      canAttemptFirstCard(OVERLAY_SOURCES.GROWTH_COMPASS, withGoal),
      false
    );
    assert.equal(
      canAttemptFirstCard(OVERLAY_SOURCES.COLD_START_GOAL, withGoal),
      true
    );

    const withCompass = buildOverlaySnapshot({ compassOpen: true });
    assert.equal(
      canAttemptFirstCard(OVERLAY_SOURCES.WELLNESS_FIRST, withCompass),
      false
    );
    assert.equal(
      canAttemptFirstCard(OVERLAY_SOURCES.GROWTH_COMPASS, withCompass),
      true
    );

    const withConfide = buildOverlaySnapshot({ confideOpen: true });
    assert.equal(
      canAttemptFirstCard(OVERLAY_SOURCES.GROWTH_COMPASS, withConfide),
      false
    );
    assert.equal(
      canAttemptFirstCard(OVERLAY_SOURCES.WELLNESS_FIRST, withConfide),
      false
    );
  });

  it('C6b: first cards wait for the welcome first-paint sequence, not the bubble', () => {
    // 气泡（3.0s + 0.6s 淡出）比吹花序列（65 帧 @10fps ≈ 6.5s）先走；
    // 门闩只认「气泡开着」时，毛玻璃卡会压在还没播完的吹花上。
    const bubbleGoneSequencePlaying = buildOverlaySnapshot({
      flowerWelcomeVisible: false,
      welcomeSequencePlaying: true
    });
    assert.equal(
      canAttemptFirstCard(
        OVERLAY_SOURCES.COLD_START_GOAL,
        bubbleGoneSequencePlaying
      ),
      false
    );
    assert.equal(
      canAttemptFirstCard(
        OVERLAY_SOURCES.GROWTH_COMPASS,
        bubbleGoneSequencePlaying
      ),
      false
    );
    assert.equal(
      canAttemptFirstCard(
        OVERLAY_SOURCES.WELLNESS_FIRST,
        bubbleGoneSequencePlaying
      ),
      false
    );

    const decision = requestOverlaySlot({
      source: OVERLAY_SOURCES.COLD_START_GOAL,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: bubbleGoneSequencePlaying
    });
    assert.equal(decision.canShow, false);
    // 串与 overlaySlotArbitration.WELCOME_SEQUENCE_BLOCKER 一致；此处故意写死，
    // 好让修复前本用例以断言失败落红（而不是 import 不存在的符号报错）。
    assert.equal(
      decision.mustYieldTo.includes('welcome-sequence-playing'),
      true,
      'defer 原因须点名「序列在播」，而非气泡'
    );

    // 序列播完 → 四选卡照旧能开（不得把冷启动第一张卡永久挡死）
    const sequenceDone = buildOverlaySnapshot({
      flowerWelcomeVisible: false,
      welcomeSequencePlaying: false
    });
    assert.equal(
      canAttemptFirstCard(OVERLAY_SOURCES.COLD_START_GOAL, sequenceDone),
      true
    );
  });
});

describe('requestOverlaySlot', () => {
  it('honesty prompt show granted without postSession yield', () => {
    const snapshot = buildOverlaySnapshot({ honestyPhase: 'prompt' });
    const d = requestOverlaySlot({
      source: OVERLAY_SOURCES.HONESTY_PROMPT,
      kind: OVERLAY_SLOT_KIND.BUSY_ONLY,
      intent: 'show',
      snapshot
    });
    assert.equal(d.canShow, true);
    assert.equal(d.reason, 'honesty-prompt-not-post-session');
  });

  it('arrival blocks compass first card', () => {
    const snapshot = buildOverlaySnapshot({ arrivalOpen: true });
    const d = requestOverlaySlot({
      source: OVERLAY_SOURCES.GROWTH_COMPASS,
      kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
      intent: 'show',
      snapshot
    });
    assert.equal(d.canShow, false);
    assert.ok(d.mustYieldTo.includes(OVERLAY_SOURCES.ARRIVAL));
  });

  it('focus awareness allowed during focusing', () => {
    const snapshot = buildOverlaySnapshot({ sessionState: STATES.FOCUSING });
    const d = requestOverlaySlot({
      source: OVERLAY_SOURCES.FOCUS_AWARENESS,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot
    });
    assert.equal(d.canShow, true);
  });

  it('recover reset practice allowed during focusing for T51 nod-in', () => {
    const snapshot = buildOverlaySnapshot({ sessionState: STATES.FOCUSING });
    const d = requestOverlaySlot({
      source: OVERLAY_SOURCES.RECOVER_RESET_PRACTICE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot
    });
    assert.equal(d.canShow, true);
  });

  it('awaken invite allowed during focusing and yields to Confide', () => {
    const open = requestOverlaySlot({
      source: OVERLAY_SOURCES.AWAKEN_INVITE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: buildOverlaySnapshot({ sessionState: STATES.FOCUSING })
    });
    assert.equal(open.canShow, true);
    const blocked = requestOverlaySlot({
      source: OVERLAY_SOURCES.AWAKEN_INVITE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: buildOverlaySnapshot({
        sessionState: STATES.FOCUSING,
        confideOpen: true
      })
    });
    assert.equal(blocked.canShow, false);
    assert.ok(blocked.mustYieldTo.includes(OVERLAY_SOURCES.CONFIDE));
  });

  it('recover reset practice allowed on idle when no blockers', () => {
    const snapshot = buildOverlaySnapshot({ sessionState: STATES.IDLE });
    const d = requestOverlaySlot({
      source: OVERLAY_SOURCES.RECOVER_RESET_PRACTICE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot
    });
    assert.equal(d.canShow, true);
  });

  it('recover reset practice yields to awareness peers during idle', () => {
    const withAwareness = buildOverlaySnapshot({
      sessionState: STATES.IDLE,
      focusAwarenessOpen: true
    });
    const awarenessBlock = requestOverlaySlot({
      source: OVERLAY_SOURCES.RECOVER_RESET_PRACTICE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: withAwareness
    });
    assert.equal(awarenessBlock.canShow, false);
    assert.ok(awarenessBlock.mustYieldTo.includes('focusing-soft-card-busy'));
  });

  it('transition moment granted on idle when no blockers', () => {
    const snapshot = buildOverlaySnapshot({ sessionState: STATES.IDLE });
    const d = requestOverlaySlot({
      source: OVERLAY_SOURCES.TRANSITION_MOMENT,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot
    });
    assert.equal(d.canShow, true);
  });

  it('transition moment yields during focusing and when confide open', () => {
    const focusing = buildOverlaySnapshot({ sessionState: STATES.FOCUSING });
    const focusingBlock = requestOverlaySlot({
      source: OVERLAY_SOURCES.TRANSITION_MOMENT,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: focusing
    });
    assert.equal(focusingBlock.canShow, false);
    assert.ok(focusingBlock.mustYieldTo.includes('session-not-idle'));

    const confide = buildOverlaySnapshot({
      sessionState: STATES.IDLE,
      confideOpen: true
    });
    const confideBlock = requestOverlaySlot({
      source: OVERLAY_SOURCES.TRANSITION_MOMENT,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: confide
    });
    assert.equal(confideBlock.canShow, false);
    assert.ok(confideBlock.mustYieldTo.includes(OVERLAY_SOURCES.CONFIDE));
  });

  it('transition moment whisper does not block idle yin tap when open', () => {
    const snapshot = buildOverlaySnapshot({ transitionMomentOpen: true });
    assert.equal(deriveIdleYinTapOverlayBusy(snapshot), false);
  });

  it('awaken invite does not block idle yin tap or scene-anim busy', () => {
    const snapshot = buildOverlaySnapshot({ awakenInviteOpen: true });
    assert.equal(deriveIdleYinTapOverlayBusy(snapshot), false);
    assert.equal(deriveSceneAnimOverlayBusy(snapshot), false);
  });

  it('recover reset practice can show during focusing after invite released', () => {
    const snapshot = buildOverlaySnapshot({
      sessionState: STATES.FOCUSING,
      awakenInviteOpen: false,
      recoverResetPracticeOpen: false
    });
    const d = requestOverlaySlot({
      source: OVERLAY_SOURCES.RECOVER_RESET_PRACTICE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot
    });
    assert.equal(d.canShow, true);
  });

  it('recover reset practice yields to an open awaken invite', () => {
    const snapshot = buildOverlaySnapshot({
      sessionState: STATES.FOCUSING,
      awakenInviteOpen: true
    });
    const d = requestOverlaySlot({
      source: OVERLAY_SOURCES.RECOVER_RESET_PRACTICE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot
    });
    assert.equal(d.canShow, false);
    assert.ok(d.mustYieldTo.includes('focusing-soft-card-busy'));
  });

  it('recover reset practice blocks idle yin tap when open', () => {
    const snapshot = buildOverlaySnapshot({ recoverResetPracticeOpen: true });
    assert.equal(deriveIdleYinTapOverlayBusy(snapshot), true);
  });

  it('deriveFocusingSoftCardBusy mutual exclusion', () => {
    assert.equal(
      deriveFocusingSoftCardBusy(
        buildOverlaySnapshot({ recoverResetPracticeOpen: true })
      ),
      true
    );
    assert.equal(
      deriveFocusingSoftCardBusy(
        buildOverlaySnapshot({ focusAwarenessOpen: true })
      ),
      true
    );
  });

  it('reminder blocked during focusing via session hard gate', () => {
    const snapshot = buildOverlaySnapshot({ sessionState: STATES.FOCUSING });
    const d = requestOverlaySlot({
      source: OVERLAY_SOURCES.REMINDER_BANNER,
      intent: 'show',
      snapshot
    });
    assert.equal(d.canShow, false);
    assert.ok(d.mustYieldTo.includes('session-hard-gate'));
  });

  it('witness leave yields to post-session overlay and growth cards', () => {
    const snapshot = buildOverlaySnapshot({
      reflectionOpen: true,
      focusCircleWitnessLeaveVisible: false
    });
    const d = requestOverlaySlot({
      source: OVERLAY_SOURCES.FOCUS_CIRCLE_WITNESS_LEAVE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot
    });
    assert.equal(d.canShow, false);
    assert.ok(d.mustYieldTo.includes(OVERLAY_SOURCES.REFLECTION));
  });

  it('witness leave yields to flower welcome and compass', () => {
    const snapshot = buildOverlaySnapshot({
      flowerWelcomeVisible: true,
      compassOpen: true
    });
    const d = requestOverlaySlot({
      source: OVERLAY_SOURCES.FOCUS_CIRCLE_WITNESS_LEAVE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot
    });
    assert.equal(d.canShow, false);
    assert.ok(d.mustYieldTo.includes(OVERLAY_SOURCES.FLOWER_WELCOME));
    assert.ok(d.mustYieldTo.includes(OVERLAY_SOURCES.GROWTH_COMPASS));
  });
});

describe('overlaySlotContractRegistry', () => {
  it('every OVERLAY_SOURCES used in contracts is registered', () => {
    const registered = new Set(OVERLAY_SOURCE_CONTRACTS.map((c) => c.id));
    for (const value of Object.values(OVERLAY_SOURCES)) {
      if (value === OVERLAY_SOURCES.SOFT_UPDATE) continue;
      if (value === OVERLAY_SOURCES.SEASONAL_WHISPER) continue;
      assert.ok(registered.has(value), `missing contract for ${value}`);
    }
  });

  it('honesty prompt contract is BUSY_ONLY', () => {
    const row = OVERLAY_SOURCE_CONTRACTS.find(
      (c) => c.id === OVERLAY_SOURCES.HONESTY_PROMPT
    );
    assert.equal(row?.kind, OVERLAY_SLOT_KIND.BUSY_ONLY);
  });

  it('every contract has occupancy five-field shape', () => {
    for (const row of OVERLAY_SOURCE_CONTRACTS) {
      assert.equal(typeof row.blocksIdleYinTap, 'boolean', row.id);
      assert.equal(typeof row.blocksEnterSleep, 'boolean', row.id);
      assert.ok(
        Object.values(OVERLAY_OUTSIDE_DISMISS).includes(row.outsideDismiss),
        row.id
      );
      assert.equal(typeof row.dismissRoot, 'string', row.id);
      assert.ok(
        Object.values(OVERLAY_DORMANT_WAKE).includes(row.dormantWakeOnOpen),
        row.id
      );
    }
  });

  it('Confide requires dormant wake; glass cards do not in this slice', () => {
    const confide = OVERLAY_SOURCE_CONTRACTS.find(
      (c) => c.id === OVERLAY_SOURCES.CONFIDE
    );
    assert.equal(confide?.dormantWakeOnOpen, OVERLAY_DORMANT_WAKE.REQUIRED);
    const journey = OVERLAY_SOURCE_CONTRACTS.find(
      (c) => c.id === OVERLAY_SOURCES.JOURNEY_LOG
    );
    assert.equal(journey?.dormantWakeOnOpen, OVERLAY_DORMANT_WAKE.NOT_NEEDED);
  });
});

describe('email journey sit prompt · T93 D4', () => {
  it('yields to Support and T83, not to idle', () => {
    const idle = requestOverlaySlot({
      source: OVERLAY_SOURCES.EMAIL_JOURNEY_SIT_PROMPT,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: buildOverlaySnapshot({ sessionState: STATES.IDLE })
    });
    assert.equal(idle.canShow, true);
    const support = requestOverlaySlot({
      source: OVERLAY_SOURCES.EMAIL_JOURNEY_SIT_PROMPT,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: buildOverlaySnapshot({
        sessionState: STATES.IDLE,
        supportModalOpen: true
      })
    });
    assert.equal(support.canShow, false);
    assert.ok(support.mustYieldTo.includes(OVERLAY_SOURCES.SUPPORT_MODAL));
    const t83 = requestOverlaySlot({
      source: OVERLAY_SOURCES.EMAIL_JOURNEY_SIT_PROMPT,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot: buildOverlaySnapshot({
        sessionState: STATES.IDLE,
        practiceStudyFirstSitInviteOpen: true
      })
    });
    assert.equal(t83.canShow, false);
    assert.ok(
      t83.mustYieldTo.includes(OVERLAY_SOURCES.PRACTICE_STUDY_FIRST_SIT_INVITE)
    );
  });
});

describe('custom ritual overlay occupancy (P1f)', () => {
  it('library and playback snapshot fields default false', () => {
    const s = buildOverlaySnapshot();
    assert.equal(s.customRitualsLibraryOpen, false);
    assert.equal(s.customRitualOpen, false);
  });

  it('customRitualOpen sets overlayBusy like MicroRitual / Guided Meditation', () => {
    const snapshot = buildOverlaySnapshot({ customRitualOpen: true });
    assert.equal(deriveSceneAnimOverlayBusy(snapshot), true);
    assert.equal(deriveIdleYinTapOverlayBusy(snapshot), true);
    assert.equal(deriveFocusingSoftCardBusy(snapshot), true);
    assert.equal(deriveReminderBusySessionTarget(snapshot), true);
    assert.equal(deriveTeaBubbleBusyTarget(snapshot), true);
  });

  it('customRitualsLibraryOpen sets overlayBusy and occupies growth card', () => {
    const snapshot = buildOverlaySnapshot({ customRitualsLibraryOpen: true });
    assert.equal(deriveSceneAnimOverlayBusy(snapshot), true);
    assert.equal(deriveIdleYinTapOverlayBusy(snapshot), true);
    const awareness = requestOverlaySlot({
      source: OVERLAY_SOURCES.FOCUS_AWARENESS,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot
    });
    assert.equal(awareness.canShow, false);
    const recover = requestOverlaySlot({
      source: OVERLAY_SOURCES.RECOVER_RESET_PRACTICE,
      kind: OVERLAY_SLOT_KIND.VISUAL_SECONDARY,
      intent: 'show',
      snapshot
    });
    assert.equal(recover.canShow, false);
    assert.ok(recover.mustYieldTo.includes(OVERLAY_SOURCES.MY_PRACTICES_LIBRARY));
  });

  it('custom ritual playback yields competing visual-primary show', () => {
    const snapshot = buildOverlaySnapshot({ customRitualOpen: true });
    const d = requestOverlaySlot({
      source: OVERLAY_SOURCES.GROWTH_COMPASS,
      kind: OVERLAY_SLOT_KIND.GROWTH_CARD,
      intent: 'show',
      snapshot
    });
    assert.equal(d.canShow, false);
    assert.ok(d.mustYieldTo.includes(OVERLAY_SOURCES.CUSTOM_RITUAL));
  });
});

describe('honesty phase helpers alignment', () => {
  it('isHonestyPhaseBusy excludes prompt', () => {
    assert.equal(isHonestyPhaseBusy('prompt'), false);
    assert.equal(isHonestyPhaseBusy('duration'), true);
  });

  it('isHonestyUiBusy includes prompt', () => {
    assert.equal(isHonestyUiBusy('prompt'), true);
    assert.equal(isHonestyUiBusy('hidden'), false);
  });
});
