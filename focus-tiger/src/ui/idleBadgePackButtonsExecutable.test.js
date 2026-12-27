/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 3 — idleBadgePackButtons (minimal DOM stubs, no jsdom).
import assert from 'node:assert/strict';
import { test, afterEach } from 'node:test';
import { downloadIdleBadgePng, fillIdleBadgePackRow } from './idleBadgePackButtons.js';
import { TIP_KINDNESS_BADGE_CATALOG, tipKindnessBadgeSrc } from '../core/tipKindnessBadges.js';
import { SANCTUARY_BADGE_CATALOG, sanctuaryBadgeSrc } from '../core/sanctuaryBadges.js';
import { t, setLocale } from '../locales/i18n.js';

const prevDoc = Object.getOwnPropertyDescriptor(globalThis, 'document');
afterEach(() => {
  if (prevDoc) Object.defineProperty(globalThis, 'document', prevDoc);
  else delete globalThis.document;
  setLocale('en', { persist: false });
});

function makeEl(tag) {
  const attrs = new Map();
  return {
    tagName: tag.toUpperCase(),
    children: [],
    dataset: {},
    style: {},
    listeners: {},
    appendChild(c) { this.children.push(c); return c; },
    setAttribute(n, v) { attrs.set(n, String(v)); },
    getAttribute(n) { return attrs.has(n) ? attrs.get(n) : null; },
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
    click() { this.clicked = (this.clicked || 0) + 1; for (const fn of this.listeners.click || []) fn({}); },
    remove() { this.removed = true; if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this); }
  };
}

function installDoc() {
  const created = [];
  const body = { children: [], appendChild(n) { n.parent = body; body.children.push(n); return n; } };
  const doc = { body, created, createElement(tag) { const el = makeEl(tag); created.push(el); return el; } };
  globalThis.document = doc;
  return doc;
}

function makeRow() {
  return {
    children: ['stale'],
    replaceChildren() { this.children = []; this.replaced = (this.replaced || 0) + 1; },
    appendChild(c) { this.children.push(c); return c; }
  };
}

test('downloadIdleBadgePng builds a hidden anchor for tip / sanctuary / practice kinds', () => {
  const doc = installDoc();
  const tipFile = TIP_KINDNESS_BADGE_CATALOG[0].file;
  downloadIdleBadgePng(tipFile, 'tip');
  const a1 = doc.created[0];
  assert.equal(a1.tagName, 'A');
  assert.equal(a1.href, tipKindnessBadgeSrc(tipFile));
  assert.equal(a1.download, tipFile);
  assert.equal(a1.rel, 'noopener');
  assert.equal(a1.style.display, 'none');
  assert.equal(a1.clicked, 1);
  assert.equal(a1.removed, true);
  assert.equal(doc.body.children.length, 0);

  const sancFile = SANCTUARY_BADGE_CATALOG[0].file;
  downloadIdleBadgePng(sancFile, 'sanctuary');
  assert.equal(doc.created[1].href, sanctuaryBadgeSrc(sancFile));
  assert.notEqual(sanctuaryBadgeSrc(sancFile), tipKindnessBadgeSrc(sancFile));

  downloadIdleBadgePng(tipFile, 'practice');
  assert.equal(doc.created[2].href, tipKindnessBadgeSrc(tipFile));
});

test('fillIdleBadgePackRow renders tip badges, skips unknown ids, wires download click', () => {
  const doc = installDoc();
  const row = makeRow();
  const ids = [TIP_KINDNESS_BADGE_CATALOG[1].id, 'no-such-badge', TIP_KINDNESS_BADGE_CATALOG[0].id];
  let seen = null;
  const rendered = fillIdleBadgePackRow(row, { kind: 'tip', ids }, { onButtons: (m) => { seen = m; } });
  assert.equal(row.replaced, 1);
  assert.deepEqual(rendered, [ids[0], ids[2]]);
  assert.equal(row.children.length, 2);
  assert.ok(seen instanceof Map);
  assert.deepEqual([...seen.keys()], rendered);
  const btn = row.children[0];
  assert.equal(btn.tagName, 'BUTTON');
  assert.equal(btn.type, 'button');
  assert.equal(btn.className, 'yin-tip-kindness-badges__btn');
  assert.equal(btn.dataset.badgeId, ids[0]);
  assert.equal(btn.dataset.testid, 'yin-tip-badge-' + ids[0]);
  assert.equal(btn.title, 'Download this kindness keepsake');
  assert.equal(btn.getAttribute('aria-label'), 'Download this kindness keepsake');
  const img = btn.children[0];
  assert.equal(img.className, 'yin-tip-kindness-badges__img');
  assert.equal(img.src, tipKindnessBadgeSrc(TIP_KINDNESS_BADGE_CATALOG[1].file));
  assert.equal(img.alt, '');
  assert.equal(img.decoding, 'async');
  assert.equal(img.draggable, false);

  const before = doc.created.length;
  btn.click();
  const anchor = doc.created[before];
  assert.equal(anchor.download, TIP_KINDNESS_BADGE_CATALOG[1].file);
  assert.equal(anchor.href, tipKindnessBadgeSrc(TIP_KINDNESS_BADGE_CATALOG[1].file));
});

test('fillIdleBadgePackRow renders sanctuary badges with custom classes and ja labels', () => {
  installDoc();
  setLocale('ja', { persist: false });
  const row = makeRow();
  const id = SANCTUARY_BADGE_CATALOG[2].id;
  const rendered = fillIdleBadgePackRow(
    row,
    { kind: 'sanctuary', ids: [id, TIP_KINDNESS_BADGE_CATALOG[0].id] },
    { btnClass: 'custom-btn', imgClass: 'custom-img' }
  );
  // tip id is not in sanctuary catalog -> skipped
  assert.deepEqual(rendered, [id]);
  const btn = row.children[0];
  assert.equal(btn.className, 'custom-btn');
  assert.equal(btn.title, t('SANCTUARY_BADGES_DOWNLOAD_ONE'));
  assert.equal(btn.title, 'このサンクチュアリの記念の品をダウンロード');
  assert.equal(btn.children[0].className, 'custom-img');
  assert.equal(btn.children[0].src, sanctuaryBadgeSrc(SANCTUARY_BADGE_CATALOG[2].file));
});

test('fillIdleBadgePackRow with practice kind uses tip catalog and tip download copy', () => {
  const doc = installDoc();
  setLocale('ja', { persist: false });
  const row = makeRow();
  const id = TIP_KINDNESS_BADGE_CATALOG[0].id;
  const rendered = fillIdleBadgePackRow(row, { kind: 'practice', ids: [id] });
  assert.deepEqual(rendered, [id]);
  const btn = row.children[0];
  assert.equal(btn.title, 'この親切の記念の品をダウンロード');
  btn.click();
  const anchor = doc.created.find((e) => e.tagName === 'A');
  assert.equal(anchor.href, tipKindnessBadgeSrc(TIP_KINDNESS_BADGE_CATALOG[0].file));
});

test('fillIdleBadgePackRow with empty ids clears the row and returns []', () => {
  installDoc();
  const row = makeRow();
  assert.deepEqual(fillIdleBadgePackRow(row, { kind: 'tip', ids: [] }), []);
  assert.deepEqual(row.children, []);
});
