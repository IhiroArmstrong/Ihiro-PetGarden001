/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Minimal fake DOM harness (no jsdom) for the embeddable Quiet Reflection card. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, it } from 'node:test';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import {
  QUIET_REFLECTION_ROOT_CLASS,
  createQuietReflectionCardUI,
  quietReflectionCardCss
} from './QuietReflectionCardUI.js';
import { QUIET_REFLECTION_STORAGE_KEY, readQuietReflectionWeek } from '../core/quietReflection/quietReflectionStore.js';
import { setLocale, t } from '../locales/i18n.js';

class FakeElement {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.dataset = {};
    this.style = {};
    this.listeners = new Map();
    this.className = '';
    this._text = '';
    this.hidden = false;
    this.value = '';
    this.type = '';
    this.id = '';
  }
  get textContent() {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this.children.forEach((c) => (c.parentNode = null));
    this.children = [];
    this._text = v == null ? '' : String(v);
  }
  setAttribute(k, v) {
    this.attributes.set(k, String(v));
    if (k === 'id') this.id = String(v);
  }
  getAttribute(k) {
    return this.attributes.has(k) ? this.attributes.get(k) : null;
  }
  removeAttribute(k) {
    this.attributes.delete(k);
    if (k === 'hidden') this.hidden = false;
  }
  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  removeChild(child) {
    this.children = this.children.filter((c) => c !== child);
    child.parentNode = null;
    return child;
  }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  click() {
    for (const fn of this.listeners.get('click') || []) fn({ type: 'click', target: this });
  }
  matches(sel) {
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    const attr = /^\[([\w-]+)="([^"]*)"\]$/.exec(sel);
    if (attr) return this.getAttribute(attr[1]) === attr[2];
    const attrOnly = /^\[([\w-]+)\]$/.exec(sel);
    if (attrOnly) return this.attributes.has(attrOnly[1]);
    return false;
  }
  querySelectorAll(sel) {
    const out = [];
    const walk = (n) => {
      for (const c of n.children) {
        if (c.matches(sel)) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] || null;
  }
}

function fakeDocument() {
  const doc = {
    createElement: (tag) => new FakeElement(doc, tag),
    getElementById: (id) => doc.head.children.find((c) => c.id === id) || null
  };
  doc.head = new FakeElement(doc, 'head');
  doc.body = new FakeElement(doc, 'body');
  doc.documentElement = new FakeElement(doc, 'html');
  return doc;
}

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

const NOW = new Date(2026, 11, 30, 10, 0, 0);
const slice = JSON.parse(
  readFileSync(new URL('../locales/slices/quiet-reflection.json', import.meta.url), 'utf8')
);
const source = readFileSync(new URL('./QuietReflectionCardUI.js', import.meta.url), 'utf8');

function mount(storage, extra = {}) {
  const document = fakeDocument();
  const ui = createQuietReflectionCardUI({ document, storage, now: () => NOW, ...extra });
  return { document, ui, root: ui.root };
}

const one = (root, sel) => root.querySelector(sel);

beforeEach(() => {
  setLocale('en');
});

describe('QuietReflectionCardUI', () => {
  it('renders the four gentle questions, collapsed by default, with a11y semantics', () => {
    const { root } = mount(memoryStorage());
    assert.ok(root.className.includes(QUIET_REFLECTION_ROOT_CLASS));
    assert.equal(root.querySelectorAll('[data-question]').length, 4);
    const toggle = one(root, '.quiet-reflection-card__toggle');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(one(root, '.quiet-reflection-card__panel').hidden, true);
    assert.equal(root.getAttribute('aria-label'), t('QUIET_REFLECTION_CARD_LABEL'));
    assert.ok(toggle.getAttribute('aria-label'));
    toggle.click();
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(one(root, '.quiet-reflection-card__panel').hidden, false);
    const chips = root.querySelectorAll('.quiet-reflection-card__chip');
    assert.equal(chips.length, 6);
    for (const chip of chips) assert.equal(chip.getAttribute('aria-pressed'), 'false');
  });

  it('shows a warm empty state without blame when nothing is recorded', () => {
    const { root } = mount(memoryStorage(), { expanded: true });
    const q1 = one(root, '.quiet-reflection-card__q-body');
    assert.equal(q1.getAttribute('data-quiet-count'), '0');
    assert.equal(q1.textContent, t('QUIET_REFLECTION_Q1_EMPTY'));
    const empty = root.querySelectorAll('.quiet-reflection-card__q-body')[1];
    assert.equal(empty.hidden, false);
    assert.equal(one(root, '.quiet-reflection-card__practices').hidden, true);
  });

  it('shows this week real quiet count and practices', () => {
    const storage = memoryStorage({
      'focus-tiger.journey-log.v1': JSON.stringify({
        entries: [
          { at: new Date(2026, 11, 29, 8).toISOString(), minutes: 5, arrive: false, reflect: false },
          { at: new Date(2026, 11, 30, 8).toISOString(), minutes: 5, arrive: false, reflect: false }
        ]
      })
    });
    const { root } = mount(storage, { expanded: true });
    const q1 = one(root, '.quiet-reflection-card__q-body');
    assert.equal(q1.getAttribute('data-quiet-count'), '2');
    assert.match(q1.textContent, /2/);
    const items = root.querySelectorAll('.quiet-reflection-card__practice');
    assert.equal(items.length, 1);
    assert.equal(items[0].getAttribute('data-practice-kind'), 'quiet-sit');
  });

  it('lets awareness chips be multi-selected or left unselected, with no score', () => {
    const storage = memoryStorage();
    const { root, ui } = mount(storage, { expanded: true });
    const chips = root.querySelectorAll('.quiet-reflection-card__chip');
    chips[0].click();
    chips[3].click();
    assert.equal(chips[0].getAttribute('aria-pressed'), 'true');
    assert.equal(chips[3].getAttribute('aria-pressed'), 'true');
    chips[0].click();
    assert.equal(chips[0].getAttribute('aria-pressed'), 'false');
    assert.deepEqual(ui.getPickedChips(), [chips[3].getAttribute('data-chip')]);
    assert.doesNotMatch(source, /score\s*[:=]\s*\d/i);
  });

  it('saves a line, chips and the note, calls onSave and collapses', () => {
    const storage = memoryStorage();
    let saved = null;
    const { root } = mount(storage, { expanded: true, onSave: (r) => (saved = r) });
    const inputs = root.querySelectorAll('.quiet-reflection-card__input');
    const note = inputs.find((i) => i.getAttribute('data-field') === 'note-to-next-week');
    const line = inputs.find((i) => i.getAttribute('data-field') === 'reflection');
    note.value = 'Take it slowly.';
    line.value = 'A quiet week.';
    root.querySelectorAll('.quiet-reflection-card__chip')[1].click();
    one(root, '[data-action="save"]').click();
    assert.ok(saved && saved.ok);
    const rec = readQuietReflectionWeek(storage, { now: NOW });
    assert.equal(rec.noteToNextWeek, 'Take it slowly.');
    assert.equal(rec.reflection, 'A quiet week.');
    assert.equal(rec.chips.length, 1);
    assert.equal(one(root, '.quiet-reflection-card__toggle').getAttribute('aria-expanded'), 'false');
    assert.equal(note.getAttribute('maxlength'), '120');
  });

  it('ends without writing anything, keeps earlier words and calls back', () => {
    const storage = memoryStorage();
    let ended = null;
    const { root } = mount(storage, { expanded: true, onEndWithoutWriting: (r) => (ended = r) });
    const note = root
      .querySelectorAll('.quiet-reflection-card__input')
      .find((i) => i.getAttribute('data-field') === 'note-to-next-week');
    note.value = 'Saved earlier';
    one(root, '[data-action="save"]').click();
    one(root, '.quiet-reflection-card__toggle').click();
    note.value = 'draft that should not be saved';
    one(root, '[data-action="end-without-writing"]').click();
    assert.ok(ended && ended.ok);
    assert.equal(readQuietReflectionWeek(storage, { now: NOW }).noteToNextWeek, 'Saved earlier');
    assert.equal(one(root, '.quiet-reflection-card__panel').hidden, true);
  });

  it('survives corrupt saved JSON', () => {
    const storage = memoryStorage({ [QUIET_REFLECTION_STORAGE_KEY]: '{bad' });
    const { root } = mount(storage, { expanded: true });
    assert.equal(one(root, '.quiet-reflection-card__q-body').getAttribute('data-quiet-count'), '0');
  });

  it('uses shared ochre-gold primary and warm cream secondary tokens, in normal flow', () => {
    const css = quietReflectionCardCss();
    assert.ok(css.includes(PRIMARY_BTN_BG));
    assert.ok(css.includes(PRIMARY_BTN_BG_HOVER));
    assert.ok(css.includes(PRIMARY_BTN_TEXT));
    assert.ok(css.includes(SECONDARY_BTN_BG));
    assert.ok(css.includes(SECONDARY_BTN_TEXT));
    assert.doesNotMatch(css, /position:\s*fixed/);
    assert.doesNotMatch(css, /#c47a4e|#8f4a2c/i);
    assert.match(source, /from '\.\/buttonStyles\.js'/);
  });

  it('respects prefers-reduced-motion and keeps Japanese line breaking natural', () => {
    const css = quietReflectionCardCss();
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(css, /:lang\(ja\)/);
    assert.match(css, /word-break: auto-phrase/);
    assert.match(css, /overflow-wrap: anywhere/);
    assert.match(css, /line-break: strict/);
  });

  it('ships complete EN / ZH / JA copy and renders Japanese labels', () => {
    const keys = Object.keys(slice.en);
    for (const loc of ['zh', 'ja']) {
      for (const k of keys) assert.ok(slice[loc][k], `${loc} missing ${k}`);
    }
    setLocale('ja');
    const { root } = mount(memoryStorage(), { expanded: true });
    assert.equal(root.getAttribute('lang'), 'ja');
    assert.equal(one(root, '.quiet-reflection-card__title').textContent, slice.ja.QUIET_REFLECTION_TITLE);
    assert.equal(one(root, '[data-action="save"]').textContent, slice.ja.QUIET_REFLECTION_SAVE);
  });
});


describe('QuietReflectionCardUI · T136-K2 expanded view', () => {
  const k2 = JSON.parse(
    readFileSync(new URL('../locales/slices/t136-k2-quiet-reflection-ai.json', import.meta.url), 'utf8')
  );
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  const line = (root) =>
    root.querySelectorAll('.quiet-reflection-card__input').find((i) => i.getAttribute('data-field') === 'reflection');

  it('renders the 30-day comparison quietly when history is thin', () => {
    const { root } = mount(memoryStorage(), { expanded: true });
    const box = one(root, '[data-quiet-reflection-compare="box"]');
    assert.ok(box);
    assert.equal(box.getAttribute('data-compare-kind'), 'not-enough');
    assert.equal(box.textContent, t('QUIET_REFLECTION_K2_COMPARE_NOT_ENOUGH'));
    assert.equal(root.querySelectorAll('[data-question]').length, 4);
    assert.ok(one(root, '[data-quiet-reflection-section="thirty-day-compare"]'));
  });

  it('shows earlier and recent themes side by side without scores', () => {
    const mk = (daysAgo, themes, i) => ({
      id: `ui-${i}`,
      at: new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - daysAgo, 12).toISOString(),
      text: 'a quiet note',
      themes,
      themeStatus: 'active'
    });
    const storage = memoryStorage({
      'focus-tiger.inner-mirror.v1': JSON.stringify({
        entries: [mk(40, ['rush'], 1), mk(45, ['rush'], 2), mk(50, ['tired'], 3), mk(3, ['pause'], 4), mk(8, ['pause'], 5), mk(12, ['tired'], 6)],
        themeMarks: {},
        changeMoments: []
      })
    });
    const { root } = mount(storage, { expanded: true });
    const box = one(root, '[data-quiet-reflection-compare="box"]');
    assert.equal(box.getAttribute('data-compare-kind'), 'compare');
    assert.ok(one(root, '[data-compare-side="earlier"]'));
    assert.ok(one(root, '[data-compare-side="recent"]'));
    assert.doesNotMatch(box.textContent, /%|better|worse|improved|grade/i);
  });

  it('does not call local AI on open, typing or expanding; only the explicit click does', async () => {
    let calls = 0;
    const { root } = mount(memoryStorage(), {
      polishWithLocalAi: async () => {
        calls += 1;
        return { ok: true, text: 'A gentler line.' };
      }
    });
    one(root, '.quiet-reflection-card__toggle').click();
    line(root).value = 'busy week';
    await flush();
    assert.equal(calls, 0);
    one(root, '[data-action="polish"]').click();
    await flush();
    assert.equal(calls, 1);
    const draft = one(root, '[data-quiet-reflection-draft="box"]');
    assert.equal(draft.hidden, false);
    const draftInput = root.querySelectorAll('.quiet-reflection-card__input').find((i) => i.getAttribute('data-field') === 'polish-draft');
    assert.equal(draftInput.value, 'A gentler line.');
  });

  it('cancel discards the draft without writing; confirm saves and share toggle defaults off', async () => {
    const storage = memoryStorage();
    const { root } = mount(storage, {
      expanded: true,
      polishWithLocalAi: async () => ({ ok: true, text: 'A gentler line.' })
    });
    line(root).value = 'busy week';
    one(root, '[data-action="polish"]').click();
    await flush();
    const share = one(root, '[data-field="share-with-companion"]');
    assert.equal(share.checked, false);
    one(root, '[data-action="polish-cancel"]').click();
    assert.equal(one(root, '[data-quiet-reflection-draft="box"]').hidden, true);
    assert.equal(storage.getItem(QUIET_REFLECTION_STORAGE_KEY), null);

    one(root, '[data-action="polish"]').click();
    await flush();
    one(root, '[data-action="polish-confirm"]').click();
    const rec = readQuietReflectionWeek(storage, { now: NOW });
    assert.equal(rec.reflection, 'A gentler line.');
    assert.equal(line(root).value, 'A gentler line.');
    const saved = JSON.parse(storage.getItem(QUIET_REFLECTION_STORAGE_KEY));
    assert.equal(saved.companionShare.shareWithCompanion, false);
  });

  it('shows a gentle notice when local AI is unavailable, with no error text', async () => {
    const { root } = mount(memoryStorage(), {
      expanded: true,
      polishWithLocalAi: async () => {
        throw new Error('boom stack');
      }
    });
    line(root).value = 'busy week';
    one(root, '[data-action="polish"]').click();
    await flush();
    const statusText = root.querySelectorAll('.quiet-reflection-card__polish-status')[0].textContent;
    assert.equal(statusText, t('QUIET_REFLECTION_K2_POLISH_UNAVAILABLE'));
    assert.doesNotMatch(statusText, /boom|stack|Error/);
    assert.equal(one(root, '[data-quiet-reflection-draft="box"]').hidden, true);
  });

  it('ships complete EN / ZH / JA copy for the K2 slice and keeps shared button tokens', () => {
    const keys = Object.keys(k2.en);
    for (const loc of ['zh', 'ja']) for (const k of keys) assert.ok(k2[loc][k], `${loc} missing ${k}`);
    assert.equal(k2.zh.QUIET_REFLECTION_K2_POLISH_BUTTON, '请阿寅帮我整理这句话');
    assert.match(k2.ja.QUIET_REFLECTION_K2_POLISH_BUTTON, /寅/);
    const css = quietReflectionCardCss();
    assert.ok(css.includes(PRIMARY_BTN_BG));
    assert.ok(css.includes(SECONDARY_BTN_BG));
    assert.match(css, /word-break: auto-phrase/);
  });
});
