/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  getHomeLayoutV2Phase2IdleStores,
  registerHomeLayoutV2GrowthJourneyDetailUI,
  registerHomeLayoutV2WhereControls
} from '../core/homeLayoutV2Phase2Stores.js';
import {
  mountHomeV2TodayPanelHoverHelp,
  registerHomeV2TodayPanelHelpOpen
} from './homeLayoutV2TodayPanelHelp.js';
import {
  mountHomeV2CalmPanelHoverHelp,
  registerHomeV2CalmPanelHelpOpen
} from './homeLayoutV2CalmPanelHelp.js';
import {
  mountCompanionModePanelHoverHelp,
  registerCompanionModePanelHoverHelpOpen
} from './companionModePanelHoverHelp.js';
import {
  mountYinCoinPanelHoverHelp,
  registerYinCoinPanelHoverHelpOpen
} from './yinCoinPanelHoverHelp.js';
import {
  mountPracticeMarksPanelHoverHelp,
  registerPracticeMarksPanelHoverHelpOpen
} from './practiceMarksPanelHoverHelp.js';
import {
  mountQuietTogetherPanelHoverHelp,
  registerQuietTogetherPanelHoverHelpOpen
} from './quietTogetherPanelHoverHelp.js';
import {
  mountFocusCirclePanelHoverHelp,
  registerFocusCirclePanelHoverHelpOpen
} from './focusCirclePanelHoverHelp.js';
import {
  mountHonestyCheckInPanelHoverHelp,
  registerHonestyCheckInPanelHoverHelpOpen
} from './honestyCheckInPanelHoverHelp.js';
import {
  mountCoPracticeContractPanelHoverHelp,
  registerCoPracticeContractPanelHoverHelpOpen
} from './coPracticeContractPanelHoverHelp.js';
import {
  mountEmailJourneyRestorePanelHoverHelp,
  registerEmailJourneyRestorePanelHoverHelpOpen
} from './emailJourneyRestorePanelHoverHelp.js';
import {
  mountCustomRitualsLibraryPanelHoverHelp,
  registerCustomRitualsLibraryPanelHoverHelpOpen
} from './customRitualsLibraryPanelHoverHelp.js';
import { deckCustomRitualsLibraryPanelUI } from './idleGrowthPanelMenuUi.js';

/**
 * Remount title-bar ? on each open / in-panel refresh (no import cycles via panel modules).
 */
function wireHonestyAndCoPracticePanelHoverHelpRemounts() {
  const honestyUi = globalThis.window?.__honestyCheckInUI;
  if (honestyUi && !honestyUi.__ftPanelHoverHelpPatched) {
    honestyUi.__ftPanelHoverHelpPatched = true;
    const showDuration = honestyUi.showDurationChoices.bind(honestyUi);
    honestyUi.showDurationChoices = () => {
      showDuration();
      mountHonestyCheckInPanelHoverHelp(honestyUi);
    };
    const refreshHonesty = honestyUi._refreshTexts.bind(honestyUi);
    honestyUi._refreshTexts = () => {
      refreshHonesty();
      if (honestyUi.phase === 'duration') {
        mountHonestyCheckInPanelHoverHelp(honestyUi);
      }
    };
  }
  const contractPanel = globalThis.window?.__coPracticeContractPanel;
  if (contractPanel && !contractPanel.__ftPanelHoverHelpPatched) {
    contractPanel.__ftPanelHoverHelpPatched = true;
    const openContract = contractPanel.openPanel.bind(contractPanel);
    contractPanel.openPanel = () => {
      openContract();
      mountCoPracticeContractPanelHoverHelp(contractPanel);
    };
    const refreshContract = contractPanel._refreshTexts.bind(contractPanel);
    contractPanel._refreshTexts = () => {
      refreshContract();
      if (contractPanel.isOpen?.()) {
        mountCoPracticeContractPanelHoverHelp(contractPanel);
      }
    };
    const renderBody = contractPanel._renderBody.bind(contractPanel);
    contractPanel._renderBody = () => {
      renderBody();
      if (contractPanel.isOpen?.()) {
        mountCoPracticeContractPanelHoverHelp(contractPanel);
      }
    };
  }
}

/**
 * Remount title-bar ? on each open / in-panel refresh (no import cycles via panel modules).
 */
function wireAccountAndMyPracticesPanelHoverHelpRemounts() {
  const emailPanel = globalThis.window?.__emailJourneyRestorePanel;
  if (emailPanel && !emailPanel.__ftPanelHoverHelpPatched) {
    emailPanel.__ftPanelHoverHelpPatched = true;
    const openEmail = emailPanel.openPanel.bind(emailPanel);
    emailPanel.openPanel = () => {
      openEmail();
      mountEmailJourneyRestorePanelHoverHelp(emailPanel);
    };
    const refreshBound = emailPanel._refreshBound.bind(emailPanel);
    emailPanel._refreshBound = () => {
      refreshBound();
      if (emailPanel.isOpen?.()) {
        mountEmailJourneyRestorePanelHoverHelp(emailPanel);
      }
    };
    const refreshEmailTexts = emailPanel._refreshTexts.bind(emailPanel);
    emailPanel._refreshTexts = () => {
      refreshEmailTexts();
      if (emailPanel.isOpen?.()) {
        mountEmailJourneyRestorePanelHoverHelp(emailPanel);
      }
    };
  }
  const ritualsPanel = deckCustomRitualsLibraryPanelUI();
  if (ritualsPanel && !ritualsPanel.__ftPanelHoverHelpPatched) {
    ritualsPanel.__ftPanelHoverHelpPatched = true;
    const remountRitualsHelp = () => {
      if (ritualsPanel.isOpen?.()) {
        mountCustomRitualsLibraryPanelHoverHelp(ritualsPanel);
      }
    };
    const openRituals = ritualsPanel.open.bind(ritualsPanel);
    ritualsPanel.open = () => {
      openRituals();
      mountCustomRitualsLibraryPanelHoverHelp(ritualsPanel);
    };
    const renderList = ritualsPanel._renderList.bind(ritualsPanel);
    ritualsPanel._renderList = () => {
      renderList();
      remountRitualsHelp();
    };
    const showList = ritualsPanel._showList.bind(ritualsPanel);
    ritualsPanel._showList = () => {
      showList();
      remountRitualsHelp();
    };
    const openNewEditor = ritualsPanel._openNewEditor.bind(ritualsPanel);
    ritualsPanel._openNewEditor = () => {
      openNewEditor();
      remountRitualsHelp();
    };
    const openEditEditor = ritualsPanel._openEditEditor.bind(ritualsPanel);
    ritualsPanel._openEditEditor = (id) => {
      openEditEditor(id);
      remountRitualsHelp();
    };
    const refreshRitualsTexts = ritualsPanel._refreshTexts.bind(ritualsPanel);
    ritualsPanel._refreshTexts = () => {
      refreshRitualsTexts();
      remountRitualsHelp();
    };
  }
}

function wireNotAlonePanelHoverHelpRemounts() {
  const quietPanel = globalThis.window?.__quietTogetherPanel;
  if (quietPanel && !quietPanel.__ftPanelHoverHelpPatched) {
    quietPanel.__ftPanelHoverHelpPatched = true;
    const openQuiet = quietPanel.openPanel.bind(quietPanel);
    quietPanel.openPanel = () => {
      openQuiet();
      mountQuietTogetherPanelHoverHelp(quietPanel);
    };
    const refreshQuiet = quietPanel._refreshTexts.bind(quietPanel);
    quietPanel._refreshTexts = () => {
      refreshQuiet();
      if (quietPanel.isOpen?.()) mountQuietTogetherPanelHoverHelp(quietPanel);
    };
  }
  const circlePanel = globalThis.window?.__focusCirclePanel;
  if (circlePanel && !circlePanel.__ftPanelHoverHelpPatched) {
    circlePanel.__ftPanelHoverHelpPatched = true;
    const openCircle = circlePanel.openPanel.bind(circlePanel);
    circlePanel.openPanel = () => {
      openCircle();
      mountFocusCirclePanelHoverHelp(circlePanel);
    };
    const refreshCircle = circlePanel._refreshTexts.bind(circlePanel);
    circlePanel._refreshTexts = () => {
      refreshCircle();
      if (circlePanel.isOpen?.()) mountFocusCirclePanelHoverHelp(circlePanel);
    };
  }
}

/**
 * @param {string} targetId
 * @param {{ getElementById?: Function }} [doc]
 * @returns {boolean}
 */
export function activateHomeLayoutV2WhereControl(targetId, doc = document) {
  const stores = getHomeLayoutV2Phase2IdleStores();
  stores?.whereControls?.beforeActivate?.();
  if (targetId === 'onboarding-hint-help') {
    const run = stores?.whereControls?.onPurposeHelp;
    if (typeof run === 'function') {
      run();
      return true;
    }
  }
  if (targetId === 'onboarding-hint-help-center') {
    const run = stores?.whereControls?.onHelpCenter;
    if (typeof run === 'function') {
      run();
      return true;
    }
  }
  const target = doc?.getElementById?.(targetId);
  if (typeof target?.click !== 'function') return false;
  target.click();
  return true;
}

/**
 * @param {{
 *   growthJourneyDetailUI: import('./GrowthJourneyDetailUI.js').GrowthJourneyDetailUI | null,
 *   helpCenterUI: { close: () => void },
 *   getOnboardingHints: () => {
 *     onHelpCenterClose?: () => void,
 *     openPurposeOnly?: (o?: object) => void
 *   } | null | undefined,
 *   openHelpCenterFromChrome: () => void,
 *   getYinCoinPanelUI?: () => { close?: () => void } | null,
 *   deckPracticeMarksPanelUI?: () => { close?: () => void },
 *   closeGrowthOverlayCards?: (opts?: { except?: string | null }) => void,
 *   companionModePicker?: import('./CompanionModePicker.js').CompanionModePicker | null,
 * }} deps
 */
export function wireHomeLayoutV2LeftColumnIntegrations(deps) {
  registerHomeLayoutV2GrowthJourneyDetailUI(deps.growthJourneyDetailUI);
  const openHelpArticleAboveOverlays = (articleId) => {
    const stores = getHomeLayoutV2Phase2IdleStores();
    deps.getOnboardingHints()?.onHelpCenterClose?.();
    if (typeof window !== 'undefined') {
      window.__onboardingHints?._hidePurposeCard?.();
    }
    deps.getYinCoinPanelUI?.()?.close?.();
    deps.deckPracticeMarksPanelUI?.()?.close?.();
    if (typeof deps.closeGrowthOverlayCards === 'function') {
      deps.closeGrowthOverlayCards({ except: 'help-center' });
    } else {
      stores?.closeGrowthOverlayCards?.({ except: 'help-center' });
    }
    deps.helpCenterUI.openArticle(articleId);
  };
  registerHomeV2TodayPanelHelpOpen(openHelpArticleAboveOverlays);
  mountHomeV2TodayPanelHoverHelp();
  registerHomeV2CalmPanelHelpOpen(openHelpArticleAboveOverlays);
  mountHomeV2CalmPanelHoverHelp();
  registerCompanionModePanelHoverHelpOpen((articleId) => {
    deps.companionModePicker?.hide?.();
    openHelpArticleAboveOverlays(articleId);
  });
  if (deps.companionModePicker) {
    const remountCompanionHelp = () => {
      mountCompanionModePanelHoverHelp(deps.companionModePicker);
    };
    deps.companionModePicker.setPanelRenderedListener(remountCompanionHelp);
    remountCompanionHelp();
  }
  registerYinCoinPanelHoverHelpOpen(openHelpArticleAboveOverlays);
  mountYinCoinPanelHoverHelp();
  registerPracticeMarksPanelHoverHelpOpen(openHelpArticleAboveOverlays);
  deps.deckPracticeMarksPanelUI?.();
  mountPracticeMarksPanelHoverHelp();
  registerQuietTogetherPanelHoverHelpOpen((articleId) => {
    globalThis.window?.__quietTogetherPanel?.closePanel?.();
    openHelpArticleAboveOverlays(articleId);
  });
  registerFocusCirclePanelHoverHelpOpen((articleId) => {
    globalThis.window?.__focusCirclePanel?.closePanel?.();
    openHelpArticleAboveOverlays(articleId);
  });
  registerHonestyCheckInPanelHoverHelpOpen((articleId) => {
    globalThis.window?.__honestyCheckInUI?.hide?.();
    openHelpArticleAboveOverlays(articleId);
  });
  registerCoPracticeContractPanelHoverHelpOpen((articleId) => {
    globalThis.window?.__wideIdleMoreMenu?.closeMenu?.();
    globalThis.window?.__narrowIdleShell?.closeSheet?.();
    globalThis.window?.__coPracticeContractPanel?.closePanel?.();
    openHelpArticleAboveOverlays(articleId);
  });
  registerEmailJourneyRestorePanelHoverHelpOpen((articleId) => {
    globalThis.window?.__emailJourneyRestorePanel?.closePanel?.();
    globalThis.window?.__wideIdleMoreMenu?.closeMenu?.();
    globalThis.window?.__narrowIdleShell?.closeSheet?.();
    openHelpArticleAboveOverlays(articleId);
  });
  registerCustomRitualsLibraryPanelHoverHelpOpen((articleId) => {
    deckCustomRitualsLibraryPanelUI()?.close?.();
    openHelpArticleAboveOverlays(articleId);
  });
  wireHonestyAndCoPracticePanelHoverHelpRemounts();
  wireAccountAndMyPracticesPanelHoverHelpRemounts();
  wireNotAlonePanelHoverHelpRemounts();
  registerHomeLayoutV2WhereControls({
    beforeActivate() {
      deps.helpCenterUI.close();
      deps.getOnboardingHints()?.onHelpCenterClose?.();
    },
    onPurposeHelp() {
      const hints = deps.getOnboardingHints();
      hints?.onHelpCenterClose?.();
      hints?.openPurposeOnly?.({ markHelpDone: true, pin: true });
    },
    onHelpCenter() {
      deps.getOnboardingHints()?.onHelpCenterClose?.();
      deps.openHelpCenterFromChrome();
    }
  });
}