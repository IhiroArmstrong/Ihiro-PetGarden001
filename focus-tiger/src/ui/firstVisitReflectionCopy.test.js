/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import collections from '../locales/slices/collections-legacy-yin-way-copy.json' with { type: 'json' };
import firstVisit from '../locales/slices/first-visit-reflection-copy.json' with { type: 'json' };
import { getLocale, setLocale, tInLocale } from '../locales/i18n.js';
import { RETENTION_FUNNEL_STORAGE_KEY } from '../core/RetentionTelemetry.js';
import { BRAND_YIN_WAY_FIRST_REFLECT_STORAGE_KEY, readBrandYinWayFirstReflectState } from '../core/brandYinWayFirstReflectGate.js';
import { resolveBrandYinWayTagline } from '../core/brandYinWayTagline.js';
import { mountReflectionBrandTagline } from './reflectionBrandTaglineMount.js';
import { TigerReflectionMoment } from './TigerReflectionMoment.js';

const EN = 'Quiet moments worth keeping.';
const JA = '心に残したい、静かなひととき。';
const legacy = /walking the yin way|yin way|寅の道|寅之道/i;
const locales = /** @type {const} */ (['en', 'ja', 'zh']);

function makeElement(tag = 'div') {
  const el = {
    tag,
    dataset: {},
    style: { cssText: '' },
    ownText: '',
    /** @type {ReturnType<typeof makeElement>[]} */
    children: [],
    /** @param {any} child */
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    get textContent() {
      return [this.ownText, ...this.children.map((child) => child.textContent)]
        .filter(Boolean)
        .join('\n');
    },
    /** @param {string} value */
    set textContent(value) {
      this.ownText = String(value);
      this.children = [];
    }
  };
  return el;
}

/**
 * @param {any} root
 */
function assertNewBilingualCopy(root) {
  assert.equal(root.children.length, 1);
  const host = root.children[0];
  assert.equal(host.dataset.testid, 'reflection-brand-yin-way-tagline');
  assert.deepEqual(
    host.children.map((/** @type {any} */ child) => ({
      tag: child.tag,
      role: child.dataset.role,
      text: child.textContent
    })),
    [
      { tag: 'p', role: 'primary', text: EN },
      { tag: 'p', role: 'secondary', text: `(${JA})` }
    ]
  );
  assert.doesNotMatch(root.textContent, legacy);
}

/** @param {(env: any) => void} run */
function withEnvironment(run) {
  const g = /** @type {any} */ (globalThis);
  const savedStorage = Object.getOwnPropertyDescriptor(g, 'localStorage');
  const savedDocument = Object.getOwnPropertyDescriptor(g, 'document');
  const map = new Map([
    [
      RETENTION_FUNNEL_STORAGE_KEY,
      JSON.stringify({ firstSessionCompleteAt: 1, emitted: { firstSession: true } })
    ]
  ]);
  const storage = {
    /** @param {string} key */
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    /** @param {string} key @param {string} value */
    setItem: (key, value) => {
      map.set(key, String(value));
    },
    /** @param {string} key */
    removeItem: (key) => {
      map.delete(key);
    }
  };
  const previous = getLocale();
  Object.defineProperty(g, 'localStorage', { configurable: true, writable: true, value: storage });
  Object.defineProperty(g, 'document', {
    configurable: true,
    writable: true,
    value: {
      documentElement: {},
      /** @param {string} tag */
      createElement: (tag) => makeElement(tag)
    }
  });
  try {
    run({ storage, map });
  } finally {
    setLocale(previous, { persist: false });
    if (savedStorage) Object.defineProperty(g, 'localStorage', savedStorage);
    else delete g.localStorage;
    if (savedDocument) Object.defineProperty(g, 'document', savedDocument);
    else delete g.document;
  }
}

test('first-visit reflection slice overrides legacy copy in every locale', () => {
  for (const locale of locales) {
    assert.equal(firstVisit[locale].BRAND_YIN_WAY_TAGLINE_FIRST_VISIT_EN, collections.en.BRAND_YIN_WAY_TAGLINE);
    assert.equal(firstVisit[locale].BRAND_YIN_WAY_TAGLINE_FIRST_VISIT_JA, collections.ja.BRAND_YIN_WAY_TAGLINE);
    assert.equal(tInLocale(locale, 'BRAND_YIN_WAY_TAGLINE_FIRST_VISIT_EN'), EN);
    assert.equal(tInLocale(locale, 'BRAND_YIN_WAY_TAGLINE_FIRST_VISIT_JA'), JA);
    assert.equal(tInLocale(locale, 'BRAND_YIN_WAY_TAGLINE'), collections[locale].BRAND_YIN_WAY_TAGLINE);
  }
});

test('TigerReflectionMoment renders the new bilingual first-visit footer in EN and JA', () => {
  withEnvironment(({ storage }) => {
    for (const locale of /** @type {const} */ (['en', 'ja'])) {
      setLocale(locale, { persist: false });
      storage.removeItem(BRAND_YIN_WAY_FIRST_REFLECT_STORAGE_KEY);
      const root = makeElement();
      const card = Object.assign(Object.create(TigerReflectionMoment.prototype), {
        root,
        brandTaglineHost: null
      });

      card._mountBrandTaglineIfNeeded();
      assertNewBilingualCopy(root);
      assert.equal(card.brandTaglineHost, root.children[0]);
      assert.equal(readBrandYinWayFirstReflectState(storage).shown, true);

      card._mountBrandTaglineIfNeeded();
      assert.equal(root.children.length, 1);

      const laterRoot = makeElement();
      const laterCard = Object.assign(Object.create(TigerReflectionMoment.prototype), {
        root: laterRoot,
        brandTaglineHost: null
      });
      laterCard._mountBrandTaglineIfNeeded();
      assert.equal(laterRoot.children.length, 0);
    }
  });
});

test('draft Chinese dictionary renders the same bilingual first-visit footer', () => {
  const root = makeElement();
  const resolved = resolveBrandYinWayTagline({
    bilingualFirstVisit: true,
    t: (key) => tInLocale('zh', key)
  });
  assert.equal(resolved.bilingual, true);
  mountReflectionBrandTagline(/** @type {any} */ (root), resolved, {
    createElement: /** @type {any} */ ((/** @type {string} */ tag) => makeElement(tag))
  });
  assertNewBilingualCopy(root);
});
