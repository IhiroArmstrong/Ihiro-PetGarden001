/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { installDom } from './edgeGuardDomHarness.helper.mjs';
import { Z } from './zIndexLayers.js';

if (typeof globalThis.HTMLElement === 'undefined') {
  globalThis.HTMLElement = class {};
}
if (typeof globalThis.customElements === 'undefined') {
  globalThis.customElements = { get: () => undefined, define() {} };
}
const { OnboardingHintsUI } = await import('./OnboardingHintsUI.js');

const hintsSrc = readFileSync(new URL('./OnboardingHintsUI.js', import.meta.url), 'utf8');
const tokensSrc = readFileSync(new URL('./z-index-tokens.css', import.meta.url), 'utf8');

function addStarterCard(doc, text = 'A quiet minute is enough.') {
  const card = doc.createElement('div');
  card.className = 'cold-start-sixty-starter-reflection';
  card.dataset.testid = 'cold-start-sixty-starter-reflection';
  card.setAttribute('data-testid', 'cold-start-sixty-starter-reflection');
  const line = doc.createElement('p');
  line.textContent = text;
  card.appendChild(line);
  doc.body.appendChild(card);
  return card;
}

function mountHints() {
  const root = document.createElement('div');
  document.body.appendChild(root);
  return new OnboardingHintsUI(root);
}

test('T38 P2-1: starter Reflection card yields while Privacy is open and returns on Back', () => {
  installDom();
  const hints = mountHints();
  const card = addStarterCard(document, 'Sit with this minute.');
  hints.openPrivacySheetForSettings();
  assert.equal(hints.isPrivacySheetOpen(), true);
  assert.equal(card.hidden, true, 'starter mini-card yields so it cannot cover Privacy Back');
  assert.equal(card.getAttribute('data-ft-privacy-yielded'), '1');
  assert.equal(card.parentNode, document.body, 'card stays in the document');
  assert.equal(card.textContent, 'Sit with this minute.', 'card copy is preserved');

  hints._privacyBackEl.click();
  assert.equal(hints.isPrivacySheetOpen(), false);
  assert.equal(card.hidden, false, 'mini-card returns after Privacy closes');
  assert.equal(card.getAttribute('data-ft-privacy-yielded'), null);
  assert.equal(card.textContent, 'Sit with this minute.');
  hints.dispose();
});

test('T38 P2-1: standalone Privacy close and backdrop dismiss also restore the mini-card', () => {
  installDom();
  const hints = mountHints();
  const card = addStarterCard(document);

  hints.openPrivacySheetForSettings({ preserveOverlay: true });
  assert.equal(card.hidden, true);
  hints._closePrivacySheetToPurpose();
  assert.equal(hints.isPrivacySheetOpen(), false);
  assert.equal(card.hidden, false);

  hints.openPrivacySheetForSettings({ preserveOverlay: true });
  assert.equal(card.hidden, true);
  hints._dismissPrivacyAndPurpose();
  assert.equal(hints.isPrivacySheetOpen(), false);
  assert.equal(card.hidden, false);
  hints.dispose();
});

test('T38 P2-1: a mini-card that appears while Privacy is open is yielded too', () => {
  installDom();
  const hints = mountHints();
  hints.openPrivacySheetForSettings();
  const late = addStarterCard(document, 'late card');
  hints._beginStarterReflectionPrivacyYield();
  assert.equal(late.hidden, true);
  assert.equal(late.textContent, 'late card');
  hints._hidePrivacySheet();
  assert.equal(late.hidden, false);
  hints.dispose();
});

test('T38 P2-1: a mini-card removed while Privacy is open is not resurrected', () => {
  installDom();
  const hints = mountHints();
  const card = addStarterCard(document);
  hints.openPrivacySheetForSettings();
  assert.equal(card.hidden, true);
  card.remove();
  hints._privacyBackEl.click();
  assert.equal(card.parentNode, null);
  assert.equal(
    document.body.children.some((el) => el.dataset?.testid === 'cold-start-sixty-starter-reflection'),
    false
  );
  hints.dispose();
});

test('T38 P2-1: other overlays are not hidden, and a pre-hidden mini-card stays hidden', () => {
  installDom();
  const hints = mountHints();
  const other = document.createElement('div');
  other.id = 'tiger-reflection-moment';
  other.hidden = false;
  document.body.appendChild(other);

  const card = addStarterCard(document);
  card.hidden = true;
  hints.openPrivacySheetForSettings();
  assert.equal(other.hidden, false, 'regular Reflection is untouched');
  assert.equal(card.getAttribute('data-ft-privacy-yielded'), null);
  hints._hidePrivacySheet();
  assert.equal(card.hidden, true, 'pre-hidden card is not revealed');
  assert.equal(other.hidden, false);
  hints.dispose();
});

test('T38 P2-1: Privacy and starter stacking tokens stay unchanged', () => {
  assert.equal(Z.PRIVACY_SHEET, 29);
  assert.equal(Z.NAV_FAN, 36);
  assert.match(tokensSrc, /--z-privacy-sheet:\s*29;/);
  assert.match(tokensSrc, /--z-nav-fan:\s*36;/);
  assert.match(hintsSrc, /\.onboarding-privacy-sheet \{[\s\S]*?z-index: \$\{Z\.PRIVACY_SHEET\};/);
  assert.doesNotMatch(hintsSrc, /z-index:\s*3[0-9]/);
});
