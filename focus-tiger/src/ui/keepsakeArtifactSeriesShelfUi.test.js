/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// #27 display layer: standalone Keepsake artifact series shelf.
// Minimal DOM stub (no jsdom), executable rendering checks.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

import {
  KEEPSAKE_ARTIFACT_SERIES_SHELF_TESTID,
  appendKeepsakeArtifactSeriesShelf,
  buildKeepsakeArtifactSeriesDisplay,
  buildKeepsakeArtifactSeriesShelf,
  createKeepsakeArtifactSeriesShelf,
  mountKeepsakeArtifactSeriesShelf,
  resolveKeepsakeArtifactSeriesDisplay
} from './KeepsakeArtifactSeriesShelfUI.js';
import { appendSupremeKeepsakeShelf } from './SupremeKeepsakeShelfUI.js';
import { KEEPSAKE_ARTIFACT_CATALOG } from '../core/keepsakeArtifactSeries.js';

const here = dirname(fileURLToPath(import.meta.url));
const slice = JSON.parse(
  readFileSync(join(here, '..', 'locales', 'slices', 'keepsake-artifact-series.json'), 'utf8')
);
const shelfSrc = readFileSync(join(here, 'KeepsakeArtifactSeriesShelfUI.js'), 'utf8');
const panelSrc = readFileSync(join(here, 'FocusCoinsPanelUI.js'), 'utf8');

function makeDocument() {
  const byId = new Map();
  const doc = {
    head: null,
    createElement(tag) {
      const node = {
        tagName: String(tag).toUpperCase(),
        ownerDocument: doc,
        children: [],
        attrs: new Map(),
        dataset: {},
        style: {},
        className: '',
        id: '',
        textContent: '',
        parentNode: null,
        setAttribute(k, v) {
          this.attrs.set(k, String(v));
          if (k === 'id') {
            this.id = String(v);
            byId.set(this.id, this);
          }
        },
        getAttribute(k) {
          return this.attrs.has(k) ? this.attrs.get(k) : null;
        },
        appendChild(c) {
          this.children.push(c);
          c.parentNode = this;
          if (c.id) byId.set(c.id, c);
          return c;
        },
        append(...cs) {
          for (const c of cs) this.appendChild(c);
        },
        replaceChildren(...cs) {
          this.children = [...cs];
        }
      };
      return node;
    },
    getElementById(id) {
      return byId.get(id) ?? null;
    }
  };
  doc.head = doc.createElement('head');
  return doc;
}

function walk(node, out = []) {
  out.push(node);
  for (const c of node.children ?? []) walk(c, out);
  return out;
}

function byTestId(root, id) {
  return walk(root).find((n) => n.dataset?.testid === id) ?? null;
}

function allByTag(root, tag) {
  return walk(root).filter((n) => n.tagName === String(tag).toUpperCase());
}

function translator(locale) {
  return (key) => slice[locale][key] ?? key;
}

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const writes = [];
  return {
    writes,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      writes.push(['set', k]);
      map.set(k, String(v));
    },
    removeItem: (k) => {
      writes.push(['remove', k]);
      map.delete(k);
    },
    clear: () => {
      writes.push(['clear']);
      map.clear();
    },
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    }
  };
}

function render(model, locale = 'en') {
  const doc = makeDocument();
  return createKeepsakeArtifactSeriesShelf(doc, model, translator(locale));
}

describe('KeepsakeArtifactSeriesShelfUI (#27 display)', () => {
  it('mounts alongside the #26 supreme shelf without changing gold/silver', () => {
    const doc = makeDocument();
    const list = doc.createElement('ul');
    list.dataset.testid = 'yin-coin-imprints-list';
    const supreme = appendSupremeKeepsakeShelf(list, memoryStorage());
    const series = appendKeepsakeArtifactSeriesShelf(list, memoryStorage());
    assert.ok(supreme);
    assert.ok(series);
    assert.equal(list.children.length, 2);
    assert.equal(list.children[0], supreme);
    assert.equal(list.children[1], series);
    assert.equal(series.dataset.testid, KEEPSAKE_ARTIFACT_SERIES_SHELF_TESTID);
    assert.ok(byTestId(supreme, 'supreme-keepsake-gold-art'));
    assert.ok(byTestId(supreme, 'supreme-keepsake-silver-art'));
    assert.match(byTestId(supreme, 'supreme-keepsake-gold-art').src, /yin-medallion-supreme-gold\.png$/);
    assert.match(byTestId(supreme, 'supreme-keepsake-silver-art').src, /yin-medallion-supreme-silver\.png$/);
    // Follow-up mount: the panel appends #27 right after the #26 supreme shelf.
    assert.match(panelSrc, /appendKeepsakeArtifactSeriesShelf\(this\.imprintsListEl\)/);
    assert.match(panelSrc, /appendSupremeKeepsakeShelf\(this\.imprintsListEl\)/);
  });

  it('exports mount/build aliases', () => {
    assert.equal(mountKeepsakeArtifactSeriesShelf, appendKeepsakeArtifactSeriesShelf);
    assert.equal(buildKeepsakeArtifactSeriesShelf, createKeepsakeArtifactSeriesShelf);
    assert.equal(appendKeepsakeArtifactSeriesShelf(null), null);
  });

  it('renders the three imprint tier slots 600/3000/10800 → 43/44/45 in true colour', () => {
    const model = buildKeepsakeArtifactSeriesDisplay({ lifetimeMinutes: 3000, practiceDayCount: 0 });
    assert.deepEqual(
      model.imprintSlots.map((s) => [s.minutes, s.artifactIndex, s.earned]),
      [
        [600, 43, true],
        [3000, 44, true],
        [10800, 45, false]
      ]
    );
    const shelf = render(model);
    for (const [minutes, index, earned] of [
      [600, 43, true],
      [3000, 44, true],
      [10800, 45, false]
    ]) {
      const item = byTestId(shelf, `keepsake-series-imprint-${minutes}`);
      assert.ok(item, `slot ${minutes}`);
      assert.equal(item.dataset.earned, earned ? 'true' : 'false');
      assert.equal(item.dataset.artifactIndex, String(index));
      const img = byTestId(shelf, `keepsake-series-imprint-${minutes}-art`);
      assert.equal(img.src, KEEPSAKE_ARTIFACT_CATALOG[index - 1].src);
      assert.equal(img.style.filter, 'none');
      const state = byTestId(shelf, `keepsake-series-imprint-${minutes}-state`).textContent;
      assert.equal(state, earned ? slice.en.KEEPSAKE_SERIES_EARNED : slice.en.KEEPSAKE_SERIES_IN_PROGRESS);
    }
    const boundary = buildKeepsakeArtifactSeriesDisplay({ lifetimeMinutes: 599 });
    assert.equal(boundary.imprintSlots[0].earned, false);
    assert.equal(buildKeepsakeArtifactSeriesDisplay({ lifetimeMinutes: 600 }).imprintSlots[0].earned, true);
    assert.equal(buildKeepsakeArtifactSeriesDisplay({ lifetimeMinutes: 10799 }).imprintSlots[2].earned, false);
    assert.equal(buildKeepsakeArtifactSeriesDisplay({ lifetimeMinutes: 10800 }).imprintSlots[2].earned, true);
  });

  it('shows a calm pre-ceiling state with the next Keepsake preview', () => {
    const model = buildKeepsakeArtifactSeriesDisplay(
      { practiceDayCount: 10, lifetimeMinutes: 0 },
      { tipMode: 'paid' }
    );
    assert.equal(model.practice.count, 0);
    assert.equal(model.practice.beforeCeiling, true);
    assert.equal(model.practice.next.index, 1);
    assert.equal(model.tea.count, 0);
    assert.equal(model.tea.beforeCeiling, true);
    assert.equal(model.tea.next.index, 22);
    const shelf = render(model);
    assert.equal(byTestId(shelf, 'keepsake-series-practice-grid').dataset.beforeCeiling, 'true');
    assert.equal(byTestId(shelf, 'keepsake-series-practice-next').dataset.preview, 'true');
    assert.equal(byTestId(shelf, 'keepsake-series-tea-next').dataset.artifactIndex, '22');
    assert.ok(byTestId(shelf, 'keepsake-series-practice-continues'));
    // At the ceiling exactly, still nothing earned past it.
    const atCeiling = buildKeepsakeArtifactSeriesDisplay({ practiceDayCount: 42 }, { tipMode: 'free' });
    assert.equal(atCeiling.practice.count, 0);
    assert.equal(atCeiling.tea.count, 6);
  });

  it('renders earned Sanctuary 01–21 and Tea/Free 22–42 keepsakes past the old ceilings', () => {
    // score = 42 + 6 → 2 sanctuary continuation keepsakes; paid tea ceiling 18 → more.
    const paid = buildKeepsakeArtifactSeriesDisplay(
      { practiceDayCount: 48, lifetimeMinutes: 0 },
      { tipMode: 'paid' }
    );
    assert.equal(paid.practice.count, 2);
    assert.deepEqual(paid.practice.earned.map((a) => a.index), [1, 2]);
    assert.equal(paid.practice.next.index, 3);
    assert.equal(paid.tea.count, 10);
    assert.equal(paid.tea.earned[0].index, 22);

    const free = buildKeepsakeArtifactSeriesDisplay(
      { practiceDayCount: 30, lifetimeMinutes: 0 },
      { tipMode: 'free' }
    );
    assert.equal(free.tea.count, 2);
    assert.deepEqual(free.tea.earned.map((a) => a.index), [22, 23]);
    assert.equal(free.practice.count, 0);

    const shelf = render(paid);
    for (const idx of [1, 2]) {
      const id = KEEPSAKE_ARTIFACT_CATALOG[idx - 1].id;
      const item = byTestId(shelf, `keepsake-series-practice-${id}`);
      assert.ok(item);
      assert.equal(item.dataset.earned, 'true');
    }
    const teaFirst = byTestId(shelf, `keepsake-series-tea-${KEEPSAKE_ARTIFACT_CATALOG[21].id}`);
    assert.ok(teaFirst);
    assert.equal(byTestId(shelf, 'keepsake-series-tea-grid').dataset.count, '10');

    const exhausted = buildKeepsakeArtifactSeriesDisplay({ practiceDayCount: 500 }, { tipMode: 'paid' });
    assert.equal(exhausted.practice.exhausted, true);
    assert.equal(exhausted.practice.next, null);
    const done = render(exhausted);
    assert.ok(byTestId(done, 'keepsake-series-practice-all'));
    assert.equal(byTestId(done, 'keepsake-series-practice-next'), null);
  });

  it('never darkens earned, in-progress or preview artwork', () => {
    const shelf = render(
      buildKeepsakeArtifactSeriesDisplay({ practiceDayCount: 48, lifetimeMinutes: 700 }, { tipMode: 'paid' })
    );
    const imgs = allByTag(shelf, 'img');
    assert.ok(imgs.length >= 5);
    for (const img of imgs) {
      assert.equal(img.style.filter, 'none');
      assert.match(img.src, /^\/ui\/support\/keepsake-artifacts\/keepsake-artifact-\d\d-/);
    }
    assert.doesNotMatch(shelfSrc, /brightness\(|saturate\(|grayscale\(|sepia\(/);
    assert.match(shelfSrc, /filter: none/);
  });

  it('EN / ZH / JA copy renders and EN has no religious words', () => {
    const model = buildKeepsakeArtifactSeriesDisplay({ practiceDayCount: 45, lifetimeMinutes: 100 }, { tipMode: 'free' });
    for (const locale of ['en', 'zh', 'ja']) {
      const shelf = render(model, locale);
      const texts = walk(shelf).map((n) => n.textContent).filter(Boolean);
      assert.ok(texts.includes(slice[locale].KEEPSAKE_SERIES_SECTION_TITLE), locale);
      for (const text of texts) assert.doesNotMatch(text, /^KEEPSAKE_SERIES_/, `${locale}: ${text}`);
    }
    for (const v of Object.values(slice.en)) {
      assert.match(v, /Keepsakes?/);
      assert.doesNotMatch(v, /\b(zen|buddh\w*|sacred|spiritual|temple|pray\w*|meditat\w*|sanctuary|dharma|karma|sutra|monk)\b/i);
      assert.doesNotMatch(v, /\bbadges?\b/i);
    }
    for (const v of Object.values(slice.zh)) assert.match(v, /同行珍藏|成长珍藏/);
    for (const v of Object.values(slice.ja)) assert.match(v, /記念の品/);
    assert.deepEqual(Object.keys(slice.en).sort(), Object.keys(slice.zh).sort());
    assert.deepEqual(Object.keys(slice.en).sort(), Object.keys(slice.ja).sort());
  });

  it('lays milestone cards out as full-width rows with artwork beside the text (T40)', () => {
    const shelf = render(buildKeepsakeArtifactSeriesDisplay({ lifetimeMinutes: 700 }));
    const imprintGrid = byTestId(shelf, 'keepsake-series-imprint-grid');
    assert.ok(imprintGrid);
    assert.match(imprintGrid.className, /\bkeepsake-artifact-series-shelf__grid\b/);
    assert.match(imprintGrid.className, /\bkeepsake-artifact-series-shelf__grid--milestones\b/);
    assert.equal(
      walk(imprintGrid).filter((n) => /\bkeepsake-artifact-series-shelf__item\b/.test(n.className)).length,
      3
    );
    // Continuation tracks keep the compact wrapping layout.
    for (const id of ['keepsake-series-practice-grid', 'keepsake-series-tea-grid']) {
      assert.doesNotMatch(byTestId(shelf, id).className, /grid--milestones/);
    }

    const rule = shelfSrc.match(
      /\.keepsake-artifact-series-shelf__grid--milestones \{([^}]*)\}/
    );
    assert.ok(rule, 'milestone grid rule');
    assert.match(rule[1], /display:\s*grid/);
    // One full-width column: the old 104px flex basis no longer applies.
    assert.match(rule[1], /grid-template-columns:\s*minmax\(0,\s*1fr\)/);

    const cardRule = shelfSrc.match(
      /\.keepsake-artifact-series-shelf__grid--milestones \.keepsake-artifact-series-shelf__item \{([^}]*)\}/
    );
    assert.ok(cardRule, 'milestone card rule');
    assert.match(cardRule[1], /display:\s*grid/);
    assert.match(cardRule[1], /grid-template-columns:\s*auto minmax\(0,\s*1fr\)/);
    assert.match(cardRule[1], /width:\s*100%/);
    assert.match(cardRule[1], /min-width:\s*0/);
    assert.match(cardRule[1], /max-width:\s*100%/);
    assert.match(cardRule[1], /box-sizing:\s*border-box/);

    const artRule = shelfSrc.match(
      /\.keepsake-artifact-series-shelf__grid--milestones \.keepsake-artifact-series-shelf__art \{([^}]*)\}/
    );
    assert.ok(artRule, 'milestone artwork rule');
    assert.match(artRule[1], /grid-row:\s*1 \/ span \d+/);
  });

  it('balances titles and keeps captions in even lines without overflow (T40)', () => {
    const nameRule = shelfSrc.match(/\.keepsake-artifact-series-shelf__name \{([^}]*)\}/);
    assert.ok(nameRule);
    assert.match(nameRule[1], /text-wrap:\s*balance/);
    assert.match(nameRule[1], /line-height:\s*1\.[3-9]/);
    assert.match(nameRule[1], /overflow-wrap:\s*break-word/);

    const captionRule = shelfSrc.match(
      /\.keepsake-artifact-series-shelf__state,\s*\.keepsake-artifact-series-shelf__note \{([^}]*)\}/
    );
    assert.ok(captionRule);
    assert.match(captionRule[1], /text-wrap:\s*pretty/);
    assert.match(captionRule[1], /line-height:\s*1\.[4-9]/);
    assert.match(captionRule[1], /overflow-wrap:\s*break-word/);

    const shelfRule = shelfSrc.match(/\.keepsake-artifact-series-shelf \{([^}]*)\}/);
    assert.ok(shelfRule);
    assert.match(shelfRule[1], /box-sizing:\s*border-box/);
    assert.match(shelfRule[1], /max-width:\s*100%/);
    const itemRule = shelfSrc.match(/\n    \.keepsake-artifact-series-shelf__item \{([^}]*)\}/);
    assert.ok(itemRule);
    assert.match(itemRule[1], /min-width:\s*0/);
    assert.match(itemRule[1], /max-width:\s*100%/);
    assert.match(itemRule[1], /box-sizing:\s*border-box/);
    assert.doesNotMatch(shelfSrc, /white-space:\s*nowrap/);
    assert.doesNotMatch(shelfSrc, /margin[a-z-]*:\s*-/);

    // EN / JA milestone titles and captions still render as plain text.
    for (const locale of ['en', 'ja']) {
      const shelf = render(buildKeepsakeArtifactSeriesDisplay({ lifetimeMinutes: 700 }), locale);
      const grid = byTestId(shelf, 'keepsake-series-imprint-grid');
      const texts = walk(grid).map((n) => n.textContent).filter(Boolean);
      assert.ok(texts.includes(slice[locale].KEEPSAKE_SERIES_IMPRINT_SLOT_NOTE), locale);
      assert.ok(texts.length >= 3 * 4, locale);
    }
  });

  it('keeps milestone artwork in full colour after the layout polish (T40)', () => {
    const shelf = render(buildKeepsakeArtifactSeriesDisplay({ lifetimeMinutes: 3000 }));
    for (const minutes of [600, 3000, 10800]) {
      const img = byTestId(shelf, `keepsake-series-imprint-${minutes}-art`);
      assert.equal(img.style.filter, 'none');
    }
    assert.match(shelfSrc, /\.keepsake-artifact-series-shelf__art \{[^}]*filter: none;[^}]*opacity: 1;/);
    assert.doesNotMatch(shelfSrc, /opacity:\s*0?\.\d/);
  });

  it('reads storage without writing any key', () => {
    const storage = memoryStorage({ 'focus-tiger.tip-jar.v1': JSON.stringify({ tipped: true }) });
    const model = resolveKeepsakeArtifactSeriesDisplay(storage);
    assert.equal(model.tipMode, 'paid');
    assert.equal(resolveKeepsakeArtifactSeriesDisplay(memoryStorage()).tipMode, 'free');
    const doc = makeDocument();
    const list = doc.createElement('ul');
    appendKeepsakeArtifactSeriesShelf(list, storage);
    assert.equal(list.children.length, 1);
    assert.deepEqual(storage.writes, []);
    assert.doesNotMatch(shelfSrc, /setItem|removeItem|localStorage\.clear/);
  });
});
