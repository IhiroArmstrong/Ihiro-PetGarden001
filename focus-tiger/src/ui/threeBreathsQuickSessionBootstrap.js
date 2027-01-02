/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T132 auto-boot: listen for the desktop Three Breaths trigger (own module from index.html, keeps src/main.js untouched). */

import {
  attachThreeBreathsDesktopTrigger,
  createThreeBreathsQuickSession
} from './threeBreathsQuickSession.js';
// T163: desktop global shortcut (⌘⇧Y) summons the Voice OS command bar.
import { installVoiceOsGlobalHotkeyBridge } from './voiceOsGlobalHotkeyBridge.js';
import { mountVoiceOsHotkeySettingsEntry } from './VoiceOsHotkeyPreferenceUI.js';
// T164: Preferences → Hot Keys overview card, ⌘/ toggle and hover key-cap hints.
import { mountHotKeysOverview } from './HotKeysOverviewUI.js';
// SC-07 + SC-12: site-wide panel bring-to-front focus stack & scrollable panel drag-resize.
import { initPanelFocusStackManager } from './panelFocusStackManager.js';
import { initScrollablePanelResize } from './scrollablePanelResize.js';
// T167-K2A: Today's Quiet Question, Quiet Inquiry and Gentle Shared Theme.
import { bootHacpQuietExperiences } from './hacp/hacpExperiencesBootstrap.js';

function boot() {
  try {
    const session = createThreeBreathsQuickSession();
    attachThreeBreathsDesktopTrigger(session);
  } catch {
    // Never break app boot.
  }
  try {
    installVoiceOsGlobalHotkeyBridge(window);
  } catch {
    // Web / non-desktop builds degrade silently.
  }
  try {
    mountVoiceOsHotkeySettingsEntry(document);
  } catch {
    // Never break app boot.
  }
  try {
    mountHotKeysOverview(document, window);
  } catch {
    // Never break app boot.
  }
  try {
    initPanelFocusStackManager({ doc: document, root: document.body });
  } catch {
    // Never break app boot.
  }
  try {
    initScrollablePanelResize({ doc: document, win: window });
  } catch {
    // Never break app boot.
  }
  try {
    bootHacpQuietExperiences({ document, window });
  } catch {
    // Never break app boot.
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
}
