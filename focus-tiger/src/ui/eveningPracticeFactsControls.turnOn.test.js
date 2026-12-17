/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EVENING_PRACTICE_FACTS_CONSENT_KEY,
  readEveningFactsConsent
} from '../core/eveningPracticeFacts.js';
import { mountCoPracticeContractSurface } from './coPracticeContractMount.js';
import { mountEveningPracticeFactsControls } from './eveningPracticeFactsControls.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

function installDocument() {
  const doc = {
    createElement() {
      const listeners = new Map();
      return {
        className: '',
        hidden: false,
        type: '',
        checked: false,
        textContent: '',
        children: [],
        dataset: {},
        scrollCalls: 0,
        append(...nodes) {
          this.children.push(...nodes);
        },
        appendChild(node) {
          this.children.push(node);
        },
        replaceChildren(...nodes) {
          this.children = [...nodes];
        },
        setAttribute() {},
        addEventListener(type, fn) {
          const list = listeners.get(type) || [];
          list.push(fn);
          listeners.set(type, list);
        },
        dispatch(type) {
          for (const fn of listeners.get(type) || []) fn({ type });
        },
        scrollIntoView() {
          this.scrollCalls += 1;
        }
      };
    }
  };
  const previous = globalThis.document;
  globalThis.document = doc;
  return () => {
    globalThis.document = previous;
  };
}

function findByTestId(node, id) {
  if (!node) return null;
  if (node.dataset?.testid === id) return node;
  for (const child of node.children || []) {
    const hit = findByTestId(child, id);
    if (hit) return hit;
  }
  return null;
}

test('F-125 Turn on persists evening consent via the Preferences contract surface', () => {
  const restoreDoc = installDocument();
  const previousStorage = globalThis.localStorage;
  const storage = memoryStorage();
  globalThis.localStorage = storage;
  try {
    const body = document.createElement('div');
    let renders = 0;
    const render = () => {
      renders += 1;
      if (renders > 20) throw new Error('re-entrant remount loop');
      mountCoPracticeContractSurface(body, { onChanged: render });
    };
    render();

    let box = findByTestId(body, 'practice-paper-evening-consent');
    let confirm = findByTestId(body, 'practice-paper-evening-confirm');
    assert.ok(box && confirm);
    assert.equal(box.checked, false);
    assert.equal(confirm.hidden, true);

    box.checked = true;
    box.dispatch('change');
    assert.equal(box.checked, false, 'checking asks for confirmation first');
    assert.equal(confirm.hidden, false, 'Turn on is shown');

    confirm.dispatch('click');

    assert.equal(readEveningFactsConsent(storage).enabled, true, 'consent persisted');
    assert.ok(storage.getItem(EVENING_PRACTICE_FACTS_CONSENT_KEY));
    box = findByTestId(body, 'practice-paper-evening-consent');
    confirm = findByTestId(body, 'practice-paper-evening-confirm');
    assert.equal(box.checked, true, 'checkbox is checked after Turn on');
    assert.equal(confirm.hidden, true, 'Turn on prompt is hidden after confirm');
    assert.ok(findByTestId(body, 'practice-paper-evening-clear'), 'clear appears once enabled');
    assert.equal(renders, 2, 'one remount after confirm, no loop');
  } finally {
    globalThis.localStorage = previousStorage;
    restoreDoc();
  }
});

test('F-125 Turn on still works when a caller hands back a non-Storage value', () => {
  const restoreDoc = installDocument();
  const previousStorage = globalThis.localStorage;
  const storage = memoryStorage();
  globalThis.localStorage = storage;
  try {
    const host = document.createElement('div');
    let changed = 0;
    mountEveningPracticeFactsControls(host, {
      getStorage: () => undefined,
      onChanged: () => {
        changed += 1;
        mountEveningPracticeFactsControls(host, {
          getStorage: () => undefined
        });
      }
    });
    const box = findByTestId(host, 'practice-paper-evening-consent');
    const confirm = findByTestId(host, 'practice-paper-evening-confirm');
    box.checked = true;
    box.dispatch('change');
    assert.equal(confirm.hidden, false);
    confirm.dispatch('click');
    assert.equal(changed, 1);
    assert.equal(readEveningFactsConsent(storage).enabled, true);
    assert.equal(findByTestId(host, 'practice-paper-evening-consent').checked, true);
    assert.equal(findByTestId(host, 'practice-paper-evening-confirm').hidden, true);
  } finally {
    globalThis.localStorage = previousStorage;
    restoreDoc();
  }
});
