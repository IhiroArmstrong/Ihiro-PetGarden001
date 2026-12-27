/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// PorcelainCollectionShelfUI — executable checks on a minimal DOM stub (no jsdom).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

import {
  PORCELAIN_COLLECTION_SHELF_COPY_KEYS,
  PORCELAIN_COLLECTION_SHELF_TESTID,
  appendPorcelainCollectionShelf,
  createPorcelainCollectionShelf
} from './PorcelainCollectionShelfUI.js';
import {
  PORCELAIN_COLLECTION_OBJECTS,
  PORCELAIN_COLLECTION_SERIES
} from '../core/porcelainCollectionCatalog.js';

const here = dirname(fileURLToPath(import.meta.url));
const localesDir = join(here, '..', 'locales');
const slice = JSON.parse(
  readFileSync(join(localesDir, 'slices', 'porcelain-collection-shelf-ui.json'), 'utf8')
);
const catalogSlice = JSON.parse(
  readFileSync(join(localesDir, 'slices', 'porcelain-collection-catalog.json'), 'utf8')
);
const source = readFileSync(join(here, 'PorcelainCollectionShelfUI.js'), 'utf8');

const LOCALES = ['en', 'zh', 'ja'];
const RELIGIOUS_EN =
  /\b(zen|buddhist|buddhists|buddha|buddhas|monk|monks|temple|temples|prayer|prayers|sutra|sutras|karma|enlightenment|dharma|shrine|shrines|incense|offering|offerings|ritual|rituals|sacred|worship|meditation hall|sangha)\b/i;

function translatorFor(locale) {
  return (key) => slice[locale][key] ?? catalogSlice[locale][key] ?? key;
}

function makeDoc() {
  const ids = new Map();
  function mk(tag) {
    const attrs = new Map();
    const node = {
      tagName: String(tag).toUpperCase(),
      children: [],
      attrs,
      dataset: {},
      listeners: {},
      style: {},
      className: '',
      _id: '',
      _text: '',
      parentNode: null,
      get id() {
        return this._id;
      },
      set id(v) {
        this._id = String(v);
        ids.set(this._id, this);
      },
      get textContent() {
        if (this.children.length === 0) return this._text;
        return this.children.map((c) => c.textContent).join('');
      },
      set textContent(v) {
        this.children = [];
        this._text = v == null ? '' : String(v);
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === 'id') this.id = v;
      },
      getAttribute(k) {
        return attrs.has(k) ? attrs.get(k) : null;
      },
      appendChild(c) {
        if (c.parentNode) c.parentNode.children = c.parentNode.children.filter((x) => x !== c);
        this.children.push(c);
        c.parentNode = this;
        return c;
      },
      append(...cs) {
        cs.forEach((c) => this.appendChild(c));
      },
      replaceChildren(...cs) {
        for (const c of this.children) c.parentNode = null;
        this.children = [];
        this._text = '';
        cs.forEach((c) => this.appendChild(c));
      },
      remove() {
        if (this.parentNode) {
          this.parentNode.children = this.parentNode.children.filter((x) => x !== this);
        }
        this.parentNode = null;
      },
      addEventListener(type, fn) {
        (this.listeners[type] ||= []).push(fn);
      },
      click() {
        for (const fn of [...(this.listeners.click || [])]) fn({ type: 'click', target: this });
      },
      querySelector(sel) {
        return this.querySelectorAll(sel)[0] ?? null;
      },
      querySelectorAll(sel) {
        const m = /^\[data-testid="([^"]+)"\]$/.exec(sel);
        if (!m) throw new Error('stub supports only [data-testid="..."]: ' + sel);
        return descendants(this).filter((n) => n.dataset.testid === m[1]);
      }
    };
    Object.defineProperty(node, 'ownerDocument', { get: () => doc, configurable: true });
    return node;
  }
  const doc = {
    createElement: mk,
    getElementById: (id) => ids.get(id) || null,
    head: null,
    body: null
  };
  doc.head = mk('head');
  doc.body = mk('body');
  return doc;
}

function descendants(node) {
  const out = [];
  for (const c of node.children) {
    out.push(c, ...descendants(c));
  }
  return out;
}

function byTestId(root, id) {
  return descendants(root).filter((n) => n.dataset.testid === id);
}

function cards(root) {
  return byTestId(root, 'porcelain-collection-shelf-card');
}

function seriesSections(root) {
  return byTestId(root, 'porcelain-collection-shelf-series');
}

function withStorageGuard(fn) {
  const calls = [];
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const guard = new Proxy(
    {},
    {
      get(_t, prop) {
        calls.push(String(prop));
        return undefined;
      },
      set(_t, prop) {
        calls.push('set:' + String(prop));
        return true;
      }
    }
  );
  Object.defineProperty(globalThis, 'localStorage', { value: guard, configurable: true });
  try {
    fn();
  } finally {
    if (prev) Object.defineProperty(globalThis, 'localStorage', prev);
    else delete globalThis.localStorage;
  }
  return calls;
}

describe('PorcelainCollectionShelfUI (59 porcelain keepsakes)', () => {
  it('renders all 10 glaze series and all 59 keepsake cards', () => {
    const doc = makeDoc();
    const shelf = createPorcelainCollectionShelf({ document: doc, translate: translatorFor('en') });
    assert.equal(shelf.dataset.testid, PORCELAIN_COLLECTION_SHELF_TESTID);
    assert.equal(PORCELAIN_COLLECTION_SERIES.length, 10);
    assert.equal(PORCELAIN_COLLECTION_OBJECTS.length, 59);
    const sections = seriesSections(shelf);
    assert.equal(sections.length, 10);
    assert.deepEqual(
      sections.map((s) => s.dataset.seriesId),
      PORCELAIN_COLLECTION_SERIES.map((s) => s.id)
    );
    const all = cards(shelf);
    assert.equal(all.length, 59);
    assert.deepEqual(
      all.map((c) => c.dataset.objectId).sort(),
      PORCELAIN_COLLECTION_OBJECTS.map((o) => o.id).sort()
    );
    assert.equal(shelf.dataset.visibleCount, '59');
  });

  it('points every image at /ui/collection-objects/ with lazy async loading and alt text', () => {
    const doc = makeDoc();
    const shelf = createPorcelainCollectionShelf({ document: doc, translate: translatorFor('en') });
    const imgs = byTestId(shelf, 'porcelain-collection-shelf-art');
    assert.equal(imgs.length, 59);
    const expected = new Set(PORCELAIN_COLLECTION_OBJECTS.map((o) => o.src));
    for (const img of imgs) {
      const src = img.getAttribute('src');
      assert.ok(src.startsWith('/ui/collection-objects/'), src);
      assert.ok(expected.has(src), 'unknown src ' + src);
      assert.equal(img.getAttribute('loading'), 'lazy');
      assert.equal(img.getAttribute('decoding'), 'async');
      const alt = img.getAttribute('alt');
      assert.ok(alt && alt.trim().length > 0 && !alt.includes('{name}'), 'alt: ' + alt);
    }
    assert.equal(new Set(imgs.map((i) => i.getAttribute('src'))).size, 59);
  });

  it('keeps every keepsake image in original colour (filter: none)', () => {
    const doc = makeDoc();
    const shelf = createPorcelainCollectionShelf({ document: doc, translate: translatorFor('en') });
    for (const img of byTestId(shelf, 'porcelain-collection-shelf-art')) {
      assert.equal(img.style.filter, 'none');
    }
    const style = doc.getElementById('porcelain-collection-shelf-styles-v1');
    assert.ok(style, 'style injected');
    assert.match(style.textContent, /\.porcelain-collection-shelf__art \{[^}]*filter: none;/);
    assert.doesNotMatch(style.textContent, /grayscale\(|brightness\(|saturate\(|sepia\(|opacity: 0\./);
    assert.match(style.textContent, /prefers-reduced-motion: reduce/);
    assert.match(style.textContent, /rgba\(255, 252, 245, 0\.62\)/);
    assert.doesNotMatch(source, /innerHTML/);
  });

  it('injects its stylesheet only once', () => {
    const doc = makeDoc();
    createPorcelainCollectionShelf({ document: doc, translate: translatorFor('en') });
    createPorcelainCollectionShelf({ document: doc, translate: translatorFor('en') });
    assert.equal(doc.head.children.filter((n) => n.id === 'porcelain-collection-shelf-styles-v1').length, 1);
  });

  it('filters by series in memory and restores all 59 when switching back to All', () => {
    const doc = makeDoc();
    const shelf = createPorcelainCollectionShelf({ document: doc, translate: translatorFor('en') });
    const filters = byTestId(shelf, 'porcelain-collection-shelf-filters')[0];
    assert.equal(filters.children.length, 11);
    const allBtn = byTestId(shelf, 'porcelain-collection-shelf-filter-all')[0];
    assert.equal(allBtn.getAttribute('aria-pressed'), 'true');
    assert.equal(allBtn.textContent, 'All 59 keepsakes');

    for (const s of PORCELAIN_COLLECTION_SERIES) {
      const expected = PORCELAIN_COLLECTION_OBJECTS.filter((o) => o.seriesId === s.id).length;
      const btn = byTestId(shelf, 'porcelain-collection-shelf-filter-' + s.id)[0];
      btn.click();
      assert.equal(shelf.dataset.activeSeries, s.id);
      assert.equal(btn.getAttribute('aria-pressed'), 'true');
      assert.equal(allBtn.getAttribute('aria-pressed'), 'false');
      const sections = seriesSections(shelf);
      assert.equal(sections.length, 1);
      assert.equal(sections[0].dataset.seriesId, s.id);
      const shown = cards(shelf);
      assert.equal(shown.length, expected, s.id);
      assert.ok(shown.every((c) => c.dataset.seriesId === s.id));
      assert.equal(shelf.dataset.visibleCount, String(expected));
    }

    allBtn.click();
    assert.equal(shelf.dataset.activeSeries, 'all');
    assert.equal(allBtn.getAttribute('aria-pressed'), 'true');
    assert.equal(seriesSections(shelf).length, 10);
    assert.equal(cards(shelf).length, 59);
  });

  it('honours a valid initialSeriesId and falls back to all for unknown ids', () => {
    const doc = makeDoc();
    const celadon = createPorcelainCollectionShelf({
      document: doc,
      translate: translatorFor('en'),
      initialSeriesId: 'celadon'
    });
    assert.equal(celadon.dataset.activeSeries, 'celadon');
    assert.equal(cards(celadon).length, 21);
    const bogus = createPorcelainCollectionShelf({
      document: doc,
      translate: translatorFor('en'),
      initialSeriesId: 'nope'
    });
    assert.equal(bogus.dataset.activeSeries, 'all');
    assert.equal(cards(bogus).length, 59);
  });

  it('never reads or writes localStorage', () => {
    const calls = withStorageGuard(() => {
      const doc = makeDoc();
      const host = doc.createElement('div');
      const shelf = appendPorcelainCollectionShelf(host, { document: doc, translate: translatorFor('en') });
      byTestId(shelf, 'porcelain-collection-shelf-filter-tixi-carved')[0].click();
      byTestId(shelf, 'porcelain-collection-shelf-filter-all')[0].click();
    });
    assert.deepEqual(calls, []);
    assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB/);
  });

  it('has non-empty EN / ZH / JA shelf copy, no religious English wording, and no key clash with the catalog slice', () => {
    const keys = Object.values(PORCELAIN_COLLECTION_SHELF_COPY_KEYS);
    for (const locale of LOCALES) {
      assert.deepEqual(Object.keys(slice[locale]).sort(), [...keys].sort(), locale);
      for (const key of keys) {
        const value = slice[locale][key];
        assert.equal(typeof value, 'string');
        assert.ok(value.trim().length > 0, locale + '.' + key);
        assert.ok(!Object.hasOwn(catalogSlice[locale], key), 'key clash ' + key);
      }
    }
    for (const key of keys) {
      assert.ok(!RELIGIOUS_EN.test(slice.en[key]), 'religious wording: ' + slice.en[key]);
      assert.ok(!/\bbadges?\b/i.test(slice.en[key]), 'badge wording: ' + slice.en[key]);
    }
    assert.match(slice.en.PORCELAIN_COLLECTION_SHELF_TITLE, /Keepsakes/);
    assert.match(slice.zh.PORCELAIN_COLLECTION_SHELF_TITLE, /同行珍藏|成长珍藏/);
    assert.match(slice.ja.PORCELAIN_COLLECTION_SHELF_TITLE, /記念の品/);
    for (const key of keys) {
      assert.match(slice.ja[key], /[\u3040-\u30FF\u4E00-\u9FFF]/, 'ja lacks Japanese script: ' + key);
    }
    for (const ph of ['{count}']) {
      for (const locale of LOCALES) {
        assert.ok(slice[locale].PORCELAIN_COLLECTION_SHELF_FILTER_ALL.includes(ph));
      }
    }
  });

  it('renders localized titles and series names in EN / ZH / JA', () => {
    const expectTitle = { en: 'Porcelain Keepsakes', zh: '瓷器同行珍藏', ja: '磁器の記念の品' };
    for (const locale of LOCALES) {
      const doc = makeDoc();
      const shelf = createPorcelainCollectionShelf({ document: doc, translate: translatorFor(locale) });
      assert.equal(byTestId(shelf, 'porcelain-collection-shelf-title')[0].textContent, expectTitle[locale]);
      const subtitle = byTestId(shelf, 'porcelain-collection-shelf-subtitle')[0].textContent;
      assert.ok(subtitle.includes('59') && !subtitle.includes('{count}'), subtitle);
      const firstSeries = seriesSections(shelf)[0];
      const heading = firstSeries.children[0].textContent;
      assert.ok(heading.startsWith(catalogSlice[locale][PORCELAIN_COLLECTION_SERIES[0].titleKey]), heading);
      const names = descendants(shelf)
        .filter((n) => n.className === 'porcelain-collection-shelf__name')
        .map((n) => n.textContent);
      assert.equal(names.length, 59);
      assert.ok(names.every((n) => n && !n.startsWith('PORCELAIN_COLLECTION_')));
      for (const n of descendants(shelf)) {
        assert.ok(!/^PORCELAIN_COLLECTION_/.test(n._text), 'untranslated key in ' + locale);
      }
    }
  });

  it('uses the real i18n dictionaries when no translator is passed', async () => {
    const { tInLocale } = await import('../locales/i18n.js');
    for (const locale of LOCALES) {
      const doc = makeDoc();
      const shelf = createPorcelainCollectionShelf({ document: doc, locale });
      const title = byTestId(shelf, 'porcelain-collection-shelf-title')[0].textContent;
      assert.equal(title, tInLocale(locale, 'PORCELAIN_COLLECTION_SHELF_TITLE'));
      assert.notEqual(title, 'PORCELAIN_COLLECTION_SHELF_TITLE', 'slice not indexed for ' + locale);
      assert.equal(cards(shelf).length, 59);
    }
  });

  it('appendPorcelainCollectionShelf mounts once and does not duplicate', () => {
    const doc = makeDoc();
    const host = doc.createElement('div');
    assert.equal(appendPorcelainCollectionShelf(null), null);
    assert.equal(appendPorcelainCollectionShelf({}), null);
    const first = appendPorcelainCollectionShelf(host, { document: doc, translate: translatorFor('zh') });
    assert.ok(first);
    assert.equal(host.children.length, 1);
    const second = appendPorcelainCollectionShelf(host, { document: doc, translate: translatorFor('zh') });
    assert.equal(second, first);
    assert.equal(host.children.length, 1);
    assert.equal(cards(first).length, 59);
    assert.equal(byTestId(first, 'porcelain-collection-shelf-title')[0].textContent, '瓷器同行珍藏');
  });
});
