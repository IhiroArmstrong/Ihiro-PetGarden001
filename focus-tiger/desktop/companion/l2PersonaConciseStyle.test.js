/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Practice-connected companionship (knife A): concise persona style lock.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildCompanionL2Prompt,
  L2_CONCISE_COMPANION_STYLE,
  L2_PRACTICE_TRAJECTORY_ECHO
} from './l2Persona.js';

describe('concise companion persona (practice-connected knife A)', () => {
  const observe = buildCompanionL2Prompt({ text: 'I could not sleep.', locale: 'en' });
  const chat = buildCompanionL2Prompt({ text: 'What do you like?', locale: 'en' });

  it('asks for a short reply of two or three sentences', () => {
    for (const p of [observe, chat]) {
      assert.ok(p.includes(L2_CONCISE_COMPANION_STYLE));
      assert.match(p, /two or three sentences/);
    }
  });

  it('rules out lecturing, long explanations and lists', () => {
    for (const p of [observe, chat]) {
      assert.match(p, /Do not lecture/);
      assert.match(p, /do not give a long explanation/);
      assert.match(p, /bulleted or numbered list/);
      assert.match(p, /Do not list steps\./);
    }
  });

  it('echoes a real recent practice lightly and returns to the present', () => {
    for (const p of [observe, chat]) {
      assert.ok(p.includes(L2_PRACTICE_TRAJECTORY_ECHO));
      assert.match(p, /acknowledge it lightly/);
      assert.match(p, /bring attention back to the present moment/);
      assert.match(p, /never invent a practice history/);
    }
  });

  it('keeps the existing safety and companionship locks', () => {
    for (const p of [observe, chat]) {
      assert.match(p, /You are a quiet companion, not a doctor or therapist\./);
      assert.match(p, /Do not assert how long this person has practiced/);
      assert.ok(p.endsWith('Yin:'));
    }
  });

  it('style lines come before the user line', () => {
    const p = buildCompanionL2Prompt({
      text: 'Hello there',
      localCompanionContext: ['Most recent completed practice: 10-minute sit, yesterday']
    });
    assert.ok(p.indexOf(L2_CONCISE_COMPANION_STYLE) < p.indexOf('User: Hello there'));
    assert.match(p, /Most recent completed practice: 10-minute sit, yesterday/);
  });
});
