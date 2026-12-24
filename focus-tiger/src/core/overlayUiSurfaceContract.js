/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Overlay UI surface checklist (DOC_CODE_CONTRACT O-04).
 *
 * This table is the category contract for clickable stacked UI — not a
 * post-hoc list of last week's bugs. Every `OVERLAY_UI_FILE_SOURCES` file
 * must have a row. New occupancy overlays may not use `mode: 'gap'`.
 *
 * Scan: `scripts/overlay-contract-ui-check.js`.
 * Persistence mutations use `mutationFeedback.{pending,success,fail}`
 * (definition: INTERACTION_FEEDBACK_PRINCIPLES.md「持久化三态可见性」).
 */

/** Known body-level occluders. Full z-index constant extraction is deferred (Z-dim). */
export const OVERLAY_UI_KNOWN_OCCLUDERS = Object.freeze({
  NARROW_SHELL: 30,
  ONBOARDING_HINT: 34
});

export const OVERLAY_UI_SURFACE_COLUMNS = Object.freeze([
  'registry',
  'slotRequest',
  'zIndexFloor',
  'mountPointer',
  'mutationFeedback',
  'e2eOverlap',
  'trackerCoverage'
]);

export const OVERLAY_UI_MUTATION_FEEDBACK_KEYS = Object.freeze([
  'pending',
  'success',
  'fail'
]);

/** Slice 1 wrong-key anchor: success confirm must not live on the fail key. */
export const OVERLAY_UI_SUCCESS_TOKENS_FORBIDDEN_IN_FAIL = Object.freeze([
  'reminder-preference-saved'
]);

/** @type {{ mode: 'gap', grandfather: true }} */
const GAP = Object.freeze({ mode: 'gap', grandfather: true });

/** @type {Readonly<{ pending: typeof GAP, success: typeof GAP, fail: typeof GAP }>} */
const MUTATION_GAP = Object.freeze({
  pending: GAP,
  success: GAP,
  fail: GAP
});

/**
 * @param {{ pending?: object, success?: object, fail?: object }} [partial]
 */
function mutationStates(partial = {}) {
  return Object.freeze({
    pending: partial.pending ?? GAP,
    success: partial.success ?? GAP,
    fail: partial.fail ?? GAP
  });
}

/**
 * @param {object} row
 */
function surface(row) {
  return Object.freeze({
    occupancy: true,
    ...row
  });
}

function deriveSlot() {
  return Object.freeze({ mode: 'derive' });
}

function requestSlot(uiTokens, wiringTokens) {
  return Object.freeze({
    mode: 'request',
    uiTokens: Object.freeze([...uiTokens]),
    wiringFiles: Object.freeze(['src/main.js']),
    wiringTokens: Object.freeze([...wiringTokens])
  });
}

function overlayStack() {
  return Object.freeze({ mode: 'ui-overlay-stack' });
}

function bodyMin(min = OVERLAY_UI_KNOWN_OCCLUDERS.ONBOARDING_HINT) {
  return Object.freeze({ mode: 'body-min', min });
}

function glassCard(file) {
  return surface({
    file,
    slotRequest: deriveSlot(),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: MUTATION_GAP,
    e2eOverlap: GAP,
    trackerCoverage: GAP
  });
}

/**
 * @type {ReadonlyArray<object>}
 */
export const OVERLAY_UI_SURFACE = Object.freeze([
  surface({
    file: 'ArrivalPracticeUI.js',
    slotRequest: deriveSlot(),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: MUTATION_GAP,
    e2eOverlap: GAP,
    trackerCoverage: GAP
  }),
  glassCard('TigerReflectionMoment.js'),
  glassCard('RitualFlowUI.js'),
  glassCard('MicroRitualUI.js'),
  surface({
    file: 'HonestyCheckInUI.js',
    slotRequest: deriveSlot(),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: MUTATION_GAP,
    e2eOverlap: GAP,
    trackerCoverage: GAP
  }),
  glassCard('FocusDurationPickerUI.js'),
  glassCard('CompanionModePicker.js'),
  glassCard('ColdStartGoalCardUI.js'),
  glassCard('WhySamatiaDeckUI.js'),
  surface({
    file: 'ColdStartOpeningStageUI.js',
    slotRequest: deriveSlot(),
    zIndexFloor: bodyMin(OVERLAY_UI_KNOWN_OCCLUDERS.ONBOARDING_HINT),
    mount: 'body',
    mutationFeedback: mutationStates({
      pending: Object.freeze({ mode: 'na', reason: 'seen-flag-written-on-curtain' }),
      success: Object.freeze({ mode: 'na', reason: 'seen-flag-written-on-curtain' }),
      fail: Object.freeze({ mode: 'na', reason: 'seen-flag-written-on-curtain' })
    }),
    e2eOverlap: Object.freeze({
      mode: 'token',
      files: Object.freeze(['src/ui/ColdStartOpeningStageUI.test.js']),
      tokens: Object.freeze(['cold-start-opening-stage', 'ft-opening-stage-active'])
    }),
    trackerCoverage: Object.freeze({
      mode: 'token',
      files: Object.freeze(['docs/issue-entries/feat-cold-start-opening-stage.md']),
      tokens: Object.freeze(['cold-start-opening-stage'])
    })
  }),
  glassCard('FiveMomentsCompassUI.js'),
  glassCard('GroundExerciseChoiceUI.js'),
  surface({
    file: 'GuidedMeditationUI.js',
    slotRequest: deriveSlot(),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: mutationStates({
      pending: Object.freeze({
        mode: 'token',
        files: Object.freeze(['src/ui/GuidedMeditationUI.js']),
        tokens: Object.freeze([
          'GUIDED_MEDITATION_STATUS_SPEAKING',
          'GUIDED_MEDITATION_STATUS_SILENCE',
          'GUIDED_MEDITATION_STATUS_WEB_TEXT'
        ])
      }),
      success: Object.freeze({
        mode: 'token',
        files: Object.freeze(['src/ui/GuidedMeditationUI.js']),
        tokens: Object.freeze(['GUIDED_MEDITATION_STATUS_CREDITED'])
      }),
      fail: Object.freeze({
        mode: 'token',
        files: Object.freeze(['src/ui/GuidedMeditationUI.js']),
        tokens: Object.freeze([
          'GUIDED_MEDITATION_STATUS_INCOMPLETE'
        ])
      })
    }),
    e2eOverlap: Object.freeze({
      mode: 'token',
      files: Object.freeze(['e2e/guided-meditation-mvp.spec.js']),
      tokens: Object.freeze(['guided-meditation', 'ft-wide-more-btn'])
    }),
    trackerCoverage: Object.freeze({
      mode: 'token',
      files: Object.freeze([
        'docs/tracker-entries/feature-guided-meditation-script-v1.md'
      ]),
      tokens: Object.freeze(['待人工测试'])
    })
  }),
  glassCard('MustardSeedSealCardUI.js'),
  glassCard('PracticeImprintCardUI.js'),
  surface({
    file: 'CoPracticeGiftArtCardUI.js',
    slotRequest: deriveSlot(),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: mutationStates({
      pending: Object.freeze({ mode: 'na', reason: 'grant-persisted-before-card' }),
      success: Object.freeze({ mode: 'na', reason: 'close-does-not-write' }),
      fail: Object.freeze({ mode: 'na', reason: 'close-does-not-write' })
    }),
    e2eOverlap: Object.freeze({
      mode: 'token',
      files: Object.freeze(['e2e/co-practice-gift-art.spec.js']),
      tokens: Object.freeze([
        'co-practice-gift-art-card',
        'ft-wide-more-btn'
      ])
    }),
    trackerCoverage: Object.freeze({
      mode: 'token',
      files: Object.freeze([
        'docs/tracker-entries/feature-t68-co-practice-gift-art.md'
      ]),
      tokens: Object.freeze(['待人工测试'])
    })
  }),
  glassCard('ConfideToYinUI.js'),
  glassCard('JourneyLogUI.js'),
  glassCard('HelpCenterUI.js'),
  glassCard('InAppNotificationCenterUI.js'),
  surface({
    file: 'GrowthJourneyDetailUI.js',
    slotRequest: deriveSlot(),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: mutationStates({
      pending: Object.freeze({ mode: 'na', reason: 'no-persistence' }),
      success: Object.freeze({ mode: 'na', reason: 'no-persistence' }),
      fail: Object.freeze({ mode: 'na', reason: 'no-persistence' })
    }),
    e2eOverlap: Object.freeze({
      mode: 'na',
      reason: 'read-only-detail-covered-by-growthJourneyDetail-unit-test'
    }),
    trackerCoverage: Object.freeze({
      mode: 'token',
      files: Object.freeze([
        'docs/tracker-entries/feature-growth-journey-detail.md'
      ]),
      tokens: Object.freeze(['待人工测试'])
    })
  }),
  glassCard('FocusCoinsPanelUI.js'),
  glassCard('DailyZenQuoteCardUI.js'),
  surface({
    file: 'ContemplativeInquiryUI.js',
    slotRequest: deriveSlot(),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: MUTATION_GAP,
    e2eOverlap: {
      mode: 'spec',
      path: 'e2e/contemplative-inquiry.spec.js',
      tokens: Object.freeze([
        'contemplative-inquiry-done',
        'contemplative-inquiry-land',
        'contemplative-inquiry-question'
      ])
    },
    trackerCoverage: Object.freeze({
      mode: 'token',
      files: Object.freeze([
        'docs/tracker-entries/feature-t79-r1-landing-copy.md',
        'docs/tracker-entries/feature-t79-r1-sit-question-hud.md'
      ]),
      tokens: Object.freeze(['待人工测试'])
    })
  }),
  surface({
    file: 'DailyNoticingUI.js',
    slotRequest: deriveSlot(),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: MUTATION_GAP,
    e2eOverlap: {
      mode: 'spec',
      path: 'e2e/daily-noticing-menu.spec.js',
      tokens: Object.freeze(['daily-noticing-card', 'daily-noticing-skip'])
    },
    trackerCoverage: Object.freeze({
      mode: 'token',
      files: Object.freeze([
        'docs/tracker-entries/feature-t110-daily-noticing-stop-loss.md'
      ]),
      tokens: Object.freeze(['待人工测试'])
    })
  }),
  glassCard('DigitalWallpapersCardUI.js'),
  glassCard('ArtCollectionPanelUI.js'),
  glassCard('ZenCinemaCardUI.js'),
  glassCard('NewsletterCaptureUI.js'),
  glassCard('PresenceSignalsPanelUI.js'),
  glassCard('PracticeMarksPanelUI.js'),
  surface({
    file: 'CustomRitualsLibraryPanelUI.js',
    slotRequest: deriveSlot(),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: MUTATION_GAP,
    e2eOverlap: {
      mode: 'spec',
      path: 'e2e/custom-rituals.spec.js',
      tokens: Object.freeze([
        'custom-rituals-library-panel',
        'custom-ritual-playback',
        '/?product=1'
      ])
    },
    trackerCoverage: Object.freeze({
      mode: 'token',
      files: Object.freeze([
        'docs/tracker-entries/feat-custom-rituals-p1f-overlay-e2e.md'
      ]),
      tokens: Object.freeze(['待人工测试'])
    })
  }),
  glassCard('LanguagePreferenceUI.js'),
  glassCard('SupportYinModalUI.js'),
  glassCard('TipJarUI.js'),
  glassCard('SanctuaryUnlockUI.js'),
  glassCard('MembershipUnlockUI.js'),
  surface({
    file: 'OnboardingHintsUI.js',
    slotRequest: deriveSlot(),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: MUTATION_GAP,
    e2eOverlap: GAP,
    trackerCoverage: GAP
  }),
  surface({
    file: 'FlowerBlowWelcomeBubbleUI.js',
    slotRequest: deriveSlot(),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: MUTATION_GAP,
    e2eOverlap: {
      mode: 'spec',
      path: 'e2e/in-app-reminder.spec.js',
      tokens: Object.freeze(['flower-blow-welcome-bubble', 'reminder-preference-saved'])
    },
    trackerCoverage: GAP
  }),
  surface({
    file: 'TodayDirectionOptionsBannerUI.js',
    slotRequest: deriveSlot(),
    zIndexFloor: bodyMin(),
    mount: 'ui-overlay',
    mutationFeedback: MUTATION_GAP,
    e2eOverlap: {
      mode: 'spec',
      path: 'e2e/today-direction-options-refresh.spec.js',
      tokens: Object.freeze(['today-direction-options-banner'])
    },
    trackerCoverage: GAP
  }),
  surface({
    file: 'InAppReminderBannerUI.js',
    slotRequest: deriveSlot(),
    zIndexFloor: bodyMin(),
    mount: 'mixed',
    mutationFeedback: MUTATION_GAP,
    e2eOverlap: {
      mode: 'spec',
      path: 'e2e/in-app-reminder.spec.js',
      tokens: Object.freeze(['ft-onboarding-hint-bubble', 'reminder-preference-saved'])
    },
    trackerCoverage: GAP
  }),
  glassCard('ContextualTeaTipBubbleUI.js'),
  glassCard('MomentWhisperUI.js'),
  glassCard('FocusAwarenessCardUI.js'),
  surface({
    file: 'AwakenInviteUI.js',
    slotRequest: requestSlot(
      ['requestSlot', 'releaseSlot'],
      ['AWAKEN_INVITE', 'requestOverlaySlot']
    ),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: mutationStates({
      pending: Object.freeze({ mode: 'na', reason: 'local-cooldown-only' }),
      success: Object.freeze({ mode: 'na', reason: 'local-cooldown-only' }),
      fail: Object.freeze({ mode: 'na', reason: 'local-cooldown-only' })
    }),
    e2eOverlap: {
      mode: 'spec',
      path: 'e2e/awaken-invite.spec.js',
      tokens: Object.freeze(['awaken-invite', 'awaken-invite-yes'])
    },
    trackerCoverage: {
      mode: 'token',
      files: Object.freeze([
        'docs/tracker-entries/feature-t51-awaken-invite-orchestrator.md'
      ]),
      tokens: Object.freeze(['待人工测试', 'awaken-invite'])
    }
  }),
  surface({
    file: 'WorkEndInviteUI.js',
    slotRequest: requestSlot(
      ['requestSlot', 'releaseSlot'],
      ['AWAKEN_INVITE', 'requestOverlaySlot']
    ),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: mutationStates({
      pending: Object.freeze({ mode: 'na', reason: 'local-cooldown-only' }),
      success: Object.freeze({ mode: 'na', reason: 'local-cooldown-only' }),
      fail: Object.freeze({ mode: 'na', reason: 'local-cooldown-only' })
    }),
    e2eOverlap: GAP,
    trackerCoverage: GAP
  }),
  surface({
    file: 'DeskStartInviteUI.js',
    slotRequest: requestSlot(
      ['requestSlot', 'releaseSlot'],
      ['DESK_START_INVITE', 'requestOverlaySlot']
    ),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: mutationStates({
      pending: Object.freeze({ mode: 'na', reason: 'local-cooldown-only' }),
      success: Object.freeze({ mode: 'na', reason: 'local-cooldown-only' }),
      fail: Object.freeze({ mode: 'na', reason: 'local-cooldown-only' })
    }),
    e2eOverlap: GAP,
    trackerCoverage: GAP
  }),
  surface({
    file: 'PracticeStudyFirstSitInviteUI.js',
    slotRequest: requestSlot(
      ['requestSlot', 'releaseSlot'],
      ['PRACTICE_STUDY_FIRST_SIT_INVITE', 'requestOverlaySlot']
    ),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: mutationStates({
      pending: Object.freeze({ mode: 'na', reason: 'local-dismiss-only' }),
      success: Object.freeze({ mode: 'na', reason: 'local-dismiss-only' }),
      fail: Object.freeze({ mode: 'na', reason: 'local-dismiss-only' })
    }),
    e2eOverlap: GAP,
    trackerCoverage: GAP
  }),
  surface({
    file: 'EmailJourneySitCompletePromptUI.js',
    slotRequest: Object.freeze({
      mode: 'request',
      uiTokens: Object.freeze(['requestSlot', 'releaseSlot']),
      wiringFiles: Object.freeze(['src/ui/emailJourneyD4Chrome.js']),
      wiringTokens: Object.freeze([
        'EMAIL_JOURNEY_SIT_PROMPT',
        'requestOverlaySlot'
      ])
    }),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: mutationStates({
      pending: Object.freeze({ mode: 'na', reason: 'local-dismiss-only' }),
      success: Object.freeze({ mode: 'na', reason: 'opens-restore-panel' }),
      fail: Object.freeze({ mode: 'na', reason: 'local-dismiss-only' })
    }),
    e2eOverlap: GAP,
    trackerCoverage: GAP
  }),
  surface({
    file: 'AwakenCheckInUI.js',
    slotRequest: requestSlot(
      ['requestMidSlot', 'releaseMidSlot'],
      ['AWAKEN_CHECK_IN', 'requestOverlaySlot']
    ),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: mutationStates({
      pending: Object.freeze({ mode: 'na', reason: 'local-label-only' }),
      success: Object.freeze({ mode: 'na', reason: 'local-label-only' }),
      fail: Object.freeze({ mode: 'na', reason: 'local-label-only' })
    }),
    e2eOverlap: {
      mode: 'spec',
      path: 'e2e/awaken-check-in.spec.js',
      tokens: Object.freeze(['awaken-check-in', 'awaken-check-in-ease'])
    },
    trackerCoverage: {
      mode: 'token',
      files: Object.freeze([
        'docs/tracker-entries/feature-t52-awaken-micro-check-in.md'
      ]),
      tokens: Object.freeze(['待人工测试', 'awaken-check-in'])
    }
  }),
  glassCard('CalmActionRecoverCardUI.js'),
  glassCard('CalmActionArriveCardUI.js'),
  surface({
    file: 'TransitionMomentUI.js',
    slotRequest: requestSlot(
      ['requestSlot', 'releaseSlot'],
      ['TRANSITION_MOMENT', 'requestOverlaySlot']
    ),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: MUTATION_GAP,
    e2eOverlap: GAP,
    trackerCoverage: GAP
  }),
  surface({
    file: 'RecoverResetPracticeUI.js',
    slotRequest: requestSlot(
      ['requestSlot', 'releaseSlot'],
      ['RECOVER_RESET_PRACTICE', 'requestOverlaySlot']
    ),
    zIndexFloor: overlayStack(),
    mount: 'ui-overlay',
    mutationFeedback: MUTATION_GAP,
    e2eOverlap: GAP,
    trackerCoverage: GAP
  }),
  surface({
    file: 'FocusCircleWitnessLeaveUI.js',
    slotRequest: requestSlot(
      [
        'requestLeaveSlot',
        'requestRespondSlot',
        'releaseLeaveSlot'
      ],
      [
        'FOCUS_CIRCLE_WITNESS_LEAVE',
        'FOCUS_CIRCLE_WITNESS_RESPOND',
        'requestOverlaySlot'
      ]
    ),
    zIndexFloor: bodyMin(),
    mount: 'body',
    mutationFeedback: mutationStates({
      pending: Object.freeze({
        mode: 'token',
        tokens: Object.freeze([
          'FOCUS_CIRCLE_WITNESS_SUBMIT_PENDING',
          'aria-busy'
        ])
      }),
      fail: Object.freeze({
        mode: 'token',
        tokens: Object.freeze([
          'FOCUS_CIRCLE_WITNESS_SUBMIT_ERROR',
          'witnessSubmitErrorLocaleKey'
        ])
      })
    }),
    e2eOverlap: GAP,
    trackerCoverage: {
      mode: 'token',
      files: Object.freeze([
        'docs/tracker-entries/fix-focus-circle-witness-leave-glass.md'
      ]),
      tokens: Object.freeze(['待人工测试', '选句'])
    }
  }),
  surface({
    file: 'PresenceFieldPreferenceUI.js',
    occupancy: false,
    slotRequest: Object.freeze({
      mode: 'na',
      reason: 'settings-panel-not-arbitrated'
    }),
    zIndexFloor: Object.freeze({
      mode: 'na',
      reason: 'settings-panel-z-15-same-band-as-mindflow-pref'
    }),
    mount: 'body',
    mutationFeedback: mutationStates({
      pending: Object.freeze({ mode: 'na', reason: 'local-sync-write' }),
      success: Object.freeze({
        mode: 'token',
        tokens: Object.freeze(['presence-field-toggle'])
      }),
      fail: Object.freeze({
        mode: 'token',
        tokens: Object.freeze(['PRESENCE_FIELD_SAVE_FAILED'])
      })
    }),
    e2eOverlap: GAP,
    trackerCoverage: {
      mode: 'token',
      files: Object.freeze([
        'docs/tracker-entries/feature-presence-field-v0.md'
      ]),
      tokens: Object.freeze(['待人工测试'])
    }
  }),
  surface({
    file: 'ReminderPreferenceUI.js',
    occupancy: false,
    slotRequest: Object.freeze({
      mode: 'na',
      reason: 'settings-panel-not-arbitrated'
    }),
    zIndexFloor: bodyMin(),
    mount: 'body',
    mutationFeedback: mutationStates({
      pending: Object.freeze({
        mode: 'token',
        tokens: Object.freeze(['reminder-preference-ics-pending'])
      }),
      success: Object.freeze({
        mode: 'token',
        tokens: Object.freeze(['reminder-preference-saved'])
      }),
      fail: Object.freeze({
        mode: 'token',
        tokens: Object.freeze(['reminder-preference-ics-fail'])
      })
    }),
    e2eOverlap: {
      mode: 'spec',
      path: 'e2e/in-app-reminder.spec.js',
      tokens: Object.freeze([
        'ft-onboarding-hint-bubble',
        'reminder-preference-saved',
        'reminder-preference-ics-export'
      ])
    },
    trackerCoverage: {
      mode: 'token',
      files: Object.freeze([
        'docs/tracker-entries/feature-ics-reminder-export.md'
      ]),
      tokens: Object.freeze(['待人工测试'])
    }
  }),
  surface({
    file: 'WorkEndPreferenceUI.js',
    occupancy: false,
    slotRequest: Object.freeze({
      mode: 'na',
      reason: 'settings-panel-not-arbitrated'
    }),
    zIndexFloor: bodyMin(),
    mount: 'body',
    mutationFeedback: mutationStates({
      success: Object.freeze({
        mode: 'token',
        tokens: Object.freeze(['work-end-preference-saved'])
      })
    }),
    e2eOverlap: GAP,
    trackerCoverage: GAP
  }),
  surface({
    file: 'DeskStartPreferenceUI.js',
    occupancy: false,
    slotRequest: Object.freeze({
      mode: 'na',
      reason: 'settings-panel-not-arbitrated'
    }),
    zIndexFloor: bodyMin(),
    mount: 'body',
    mutationFeedback: mutationStates({
      success: Object.freeze({
        mode: 'token',
        tokens: Object.freeze(['desk-start-preference-saved'])
      })
    }),
    e2eOverlap: GAP,
    trackerCoverage: GAP
  }),
  surface({
    file: 'BadgeAwardMomentUI.js',
    occupancy: false,
    slotRequest: Object.freeze({
      mode: 'na',
      reason: 'transient-ceremony-not-occupancy-card'
    }),
    zIndexFloor: Object.freeze({
      mode: 'na',
      reason: 'fixed-z-19-dim-and-z-23-fly-below-menu'
    }),
    mount: 'body',
    mutationFeedback: mutationStates({
      pending: Object.freeze({ mode: 'na', reason: 'no-persistence' }),
      success: Object.freeze({ mode: 'na', reason: 'no-persistence' }),
      fail: Object.freeze({ mode: 'na', reason: 'no-persistence' })
    }),
    e2eOverlap: Object.freeze({
      mode: 'na',
      reason: 'gates-covered-by-badgeAwardMoment-unit-test'
    }),
    trackerCoverage: Object.freeze({
      mode: 'token',
      files: Object.freeze([
        'docs/tracker-entries/feature-badge-award-moment.md'
      ]),
      tokens: Object.freeze(['待人工测试', 'badge-award-moment'])
    })
  })
]);
