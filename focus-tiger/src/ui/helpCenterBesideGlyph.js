/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Compact gold compass for Idle Help Center chrome beside «?» (wide heatmap cluster + narrow ActionBar).
 * Same drawing as {@link SANCTUARY_NAV_COMPASS_SVG}, cropped so the outer
 * ring (r=24) fills the agreed 32px slot instead of floating inside a 72 box.
 */
export const HELP_CENTER_BESIDE_GLYPH_PX = 32;

export const HELP_CENTER_BESIDE_GLYPH = `<svg class="onboarding-hint-help__glyph ft-narrow-help-center-glyph ft-help-center-beside-compass" viewBox="10 10 52 52" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
  <circle cx="36" cy="36" r="24" fill="none" stroke="rgba(165,130,85,0.5)" stroke-width="1.75"/>
  <circle cx="36" cy="36" r="18" fill="none" stroke="rgba(198,156,88,0.45)" stroke-width="1.25"/>
  <path d="M36 14 L40 38 L36 36 L32 38 Z" fill="rgba(198,156,88,0.95)"/>
  <path d="M36 58 L32 34 L36 36 L40 34 Z" fill="rgba(139,115,85,0.65)"/>
  <circle cx="36" cy="36" r="3.5" fill="rgba(120,90,50,0.85)"/>
</svg>`;
