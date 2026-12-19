/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GROWTH_JOURNEY_FOCUS_STAGE_KEY } from '../core/growthJourneyStage.js';
import {
  mountHomeLayoutV2YourFocus,
  paintHomeLayoutV2YourFocus,
  resetHomeLayoutV2YourFocusForTests,
  YOUR_FOCUS_ROOT_ID
} from './homeLayoutV2YourFocusPicker.js';

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function echo(key) {
  return key;
}

describe('Your Focus picker', () => {
  it('shows the unselected prompt and writes a chosen stage', () => {
    resetHomeLayoutV2YourFocusForTests();
    const storage = memStorage();
    const host = {
      ownerDocument: globalThis.document,
      appendChild(el) {
        this.child = el;
        return el;
      },
      querySelector() {
        return this.child || null;
      }
    };
    if (typeof document === 'undefined' || !document.body) {
      return;
    }
    const body = document.createElement('div');
    const root = mountHomeLayoutV2YourFocus(body, {
      getStorage: () => storage,
      translate: echo,
      doc: document
    });
    assert.ok(root);
    assert.equal(root.id, YOUR_FOCUS_ROOT_ID);
    assert.match(root.innerHTML, /YOUR_FOCUS_PROMPT/);
    assert.equal(root.querySelector('.is-current'), null);
    const notice = root.querySelector('[data-focus-stage="notice"]');
    notice.dispatchEvent(new Event('click', { bubbles: true }));
    assert.ok(storage.getItem(GROWTH_JOURNEY_FOCUS_STAGE_KEY));
    paintHomeLayoutV2YourFocus(root, storage, echo);
    assert.ok(
      root.querySelector('[data-focus-stage="notice"]').classList.contains(
        'is-current'
      )
    );
    const begin = root.querySelector('[data-focus-stage="begin"]');
    begin.dispatchEvent(new Event('click', { bubbles: true }));
    paintHomeLayoutV2YourFocus(root, storage, echo);
    assert.ok(
      root.querySelector('[data-focus-stage="begin"]').classList.contains(
        'is-current'
      )
    );
    resetHomeLayoutV2YourFocusForTests();
  });
});
