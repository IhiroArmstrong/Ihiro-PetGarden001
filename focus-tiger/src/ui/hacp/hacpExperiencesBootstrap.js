/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T167-K2A — single bootstrap for the three quiet co-practice experiences.
 * Imported by threeBreathsQuickSessionBootstrap (own module from index.html),
 * so src/main.js stays untouched.
 */

import { initTodaysQuietQuestion } from './todaysQuietQuestionUI.js';
import { initQuietInquiry } from './quietInquiryUI.js';
import { initGentleSharedTheme } from './gentleSharedThemeUI.js';

export function bootHacpQuietExperiences(opts = {}) {
  const results = {};
  try {
    results.quietQuestion = initTodaysQuietQuestion(opts);
  } catch {
    results.quietQuestion = null;
  }
  try {
    results.quietInquiry = initQuietInquiry(opts);
  } catch {
    results.quietInquiry = null;
  }
  try {
    results.sharedTheme = initGentleSharedTheme(opts);
  } catch {
    results.sharedTheme = null;
  }
  return results;
}
