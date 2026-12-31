/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T165-K2 · Quiet Practice Notes board mounted inside The Quiet Circle panel. */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
    this.value = '';
    this.hidden = false;
    this.disabled = false;
  }
  get id() {
    return this.attributes.get('id') || '';
  }
  set id(v) {
    this.attributes.set('id', String(v));
  }
  get textContent() {
    if (this.children.length === 0) return this._text;
    return this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this.children.forEach((c) => (c.parentNode = null));
    this.children = [];
    this._text = String(v ?? '');
  }
  setAttribute(n, v) {
    this.attributes.set(n, String(v));
  }
  getAttribute(n) {
    return this.attributes.has(n) ? this.attributes.get(n) : null;
  }
  appendChild(n) {
    if (n.parentNode) n.remove();
    n.parentNode = this;
    this.children.push(n);
    return n;
  }
  append(...ns) {
    ns.forEach((n) => this.appendChild(n));
  }
  remove() {
    if (!this.parentNode) return;
    const i = this.parentNode.children.indexOf(this);
    if (i >= 0) this.parentNode.children.splice(i, 1);
    this.parentNode = null;
  }
  replaceChildren(...ns) {
    this.children.forEach((c) => (c.parentNode = null));
    this.children = [];
    this._text = '';
    ns.forEach((n) => this.appendChild(n));
  }
  addEventListener(type, fn) {
    const l = this.listeners.get(type) || [];
    l.push(fn);
    this.listeners.set(type, l);
  }
  removeEventListener(type, fn) {
    this.listeners.set(type, (this.listeners.get(type) || []).filter((f) => f !== fn));
  }
  dispatchEvent(ev) {
    for (const f of [...(this.listeners.get(ev.type) || [])]) f.call(this, ev);
    return true;
  }
  click() {
    this.dispatchEvent({ type: 'click' });
  }
  *descendants() {
    for (const c of this.children) {
      yield c;
      yield* c.descendants();
    }
  }
  querySelectorAll(sel) {
    const m = /^\[data-testid="([^"]+)"\]$/.exec(sel);
    if (m) return [...this.descendants()].filter((n) => n.dataset.testid === m[1]);
    return [];
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] ?? null;
  }
}

class FakeDocument extends FakeElement {
  constructor() {
    super(null, '#document');
    this.head = new FakeElement(this, 'head');
    this.documentElement = new FakeElement(this, 'html');
  }
  createElement(tag) {
    return new FakeElement(this, tag);
  }
  getElementById(id) {
    return [this.head, this.documentElement, ...this.head.descendants()].find((n) => n.id === id) ?? null;
  }
}

function installDom() {
  const doc = new FakeDocument();
  globalThis.document = doc;
  return doc;
}

const tick = () => new Promise((r) => setTimeout(r, 0));
const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

const CIRCLE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const MEMBER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const membership = () => ({ circleId: CIRCLE, memberId: MEMBER, code: 'ABCDEF' });

function serverError(code, status = 400) {
  const err = new Error('http');
  err.status = status;
  err.body = { error: code, detail: 'calm' };
  return err;
}

async function mount(opts = {}) {
  const doc = installDom();
  const mod = await import('./FocusCirclePracticeNotesUI.js');
  const root = doc.createElement('div');
  const ui = mod.mountFocusCirclePracticeNotes(root, {
    isCloudConfigured: () => true,
    isOffline: () => false,
    readMembership: membership,
    locale: 'en',
    ...opts
  });
  await tick();
  await tick();
  return { doc, root, ui, mod };
}

const q = (root, id) => root.querySelector(`[data-testid="${id}"]`);
const all = (root, id) => root.querySelectorAll(`[data-testid="${id}"]`);

test('mounted inside FocusCirclePanelUI without touching main.js', () => {
  const panel = read('./FocusCirclePanelUI.js');
  assert.match(panel, /mountFocusCirclePracticeNotes/);
  assert.match(panel, /this\._practiceNotes = mountFocusCirclePracticeNotes\(this\.overviewMount\)/);
  assert.match(panel, /this\._practiceNotes\?\.destroy\(\)/);
  assert.match(panel, /this\._practiceNotes\?\.refreshTexts\(\)/);
  const theme = read('../styles/washi-wood-theme.css');
  assert.match(theme, /@import url\('\.\/t165-quiet-practice-notes\.css'\)/);
});

test('lists notes newest first and renders text safely via textContent', async () => {
  const calls = [];
  const { root } = await mount({
    postJson: async (path, init) => {
      calls.push({ path, body: JSON.parse(init.body) });
      return {
        ok: true,
        notes: [
          { id: 'n1', text: '<img src=x onerror=alert(1)> older', createdAt: 1000, authorLabel: 'Aki', isMine: false },
          { id: 'n2', text: 'newer line', createdAt: 2000, authorLabel: null, isMine: true }
        ]
      };
    }
  });
  assert.equal(calls[0].path, '/api/focus-circle');
  assert.equal(calls[0].body.action, 'practice_notes_list');
  assert.equal(calls[0].body.circleId, CIRCLE);
  const items = all(root, 'quiet-practice-notes-item');
  assert.equal(items.length, 2);
  assert.equal(items[0].dataset.noteId, 'n2');
  const texts = all(root, 'quiet-practice-notes-text');
  assert.equal(texts[1].textContent, '<img src=x onerror=alert(1)> older');
  assert.equal(texts[1].children.length, 0, 'note text must not create child elements');
  assert.equal(q(root, 'quiet-practice-notes-title').textContent, 'Quiet Practice Notes');
});

test('posts a note within 160 chars and clears the input', async () => {
  const actions = [];
  let notes = [];
  const { root } = await mount({
    postJson: async (_p, init) => {
      const body = JSON.parse(init.body);
      actions.push(body);
      if (body.action === 'practice_notes_post') {
        notes = [{ id: 'p1', text: body.text.trim(), createdAt: 5, authorLabel: null, isMine: true }];
      }
      return { ok: true, notes };
    }
  });
  const input = q(root, 'quiet-practice-notes-input');
  input.value = '  A calm ten minutes.  ';
  input.dispatchEvent({ type: 'input' });
  assert.equal(q(root, 'quiet-practice-notes-count').textContent, '23 / 160');
  q(root, 'quiet-practice-notes-leave').click();
  await tick();
  await tick();
  const post = actions.find((a) => a.action === 'practice_notes_post');
  assert.ok(post);
  assert.equal(all(root, 'quiet-practice-notes-item').length, 1);
  assert.equal(input.value, '');
  assert.equal(q(root, 'quiet-practice-notes-status').textContent, 'Your note is here with the circle.');
});

test('rejects >160 chars locally without calling the server', async () => {
  const actions = [];
  const { root } = await mount({
    postJson: async (_p, init) => {
      actions.push(JSON.parse(init.body).action);
      return { ok: true, notes: [] };
    }
  });
  q(root, 'quiet-practice-notes-input').value = 'あ'.repeat(161);
  q(root, 'quiet-practice-notes-leave').click();
  await tick();
  assert.ok(!actions.includes('practice_notes_post'));
  assert.equal(q(root, 'quiet-practice-notes-status').textContent, 'Please keep your note within 160 characters.');
});

test('withdraw appears only on own notes and asks for inline confirmation', async () => {
  const actions = [];
  let notes = [
    { id: 'mine', text: 'mine', createdAt: 2, isMine: true },
    { id: 'other', text: 'other', createdAt: 1, isMine: false }
  ];
  const { root } = await mount({
    postJson: async (_p, init) => {
      const body = JSON.parse(init.body);
      actions.push(body);
      if (body.action === 'practice_notes_delete') notes = notes.filter((n) => n.id !== body.noteId);
      return { ok: true, notes };
    }
  });
  const withdraws = all(root, 'quiet-practice-notes-withdraw');
  assert.equal(withdraws.length, 1);
  const items = all(root, 'quiet-practice-notes-item');
  assert.equal(items[1].querySelectorAll('[data-testid="quiet-practice-notes-withdraw"]').length, 0);
  withdraws[0].click();
  assert.ok(q(root, 'quiet-practice-notes-confirm'));
  q(root, 'quiet-practice-notes-withdraw-yes').click();
  await tick();
  await tick();
  const del = actions.find((a) => a.action === 'practice_notes_delete');
  assert.equal(del.noteId, 'mine');
  assert.equal(all(root, 'quiet-practice-notes-item').length, 1);
  assert.equal(q(root, 'quiet-practice-notes-status').textContent, 'Your note has been withdrawn.');
});

test('gentle messages for cooldown, daily limit, safety and crisis filters', async () => {
  for (const [code, expected] of [
    ['note_cooldown', /wait a moment/],
    ['note_daily_limit', /tomorrow/],
    ['note_gentle_filter', /kind line/],
    ['note_crisis_support', /reach out to someone you trust/]
  ]) {
    const { root } = await mount({
      postJson: async (_p, init) => {
        if (JSON.parse(init.body).action === 'practice_notes_post') throw serverError(code, 429);
        return { ok: true, notes: [] };
      }
    });
    q(root, 'quiet-practice-notes-input').value = 'hello';
    q(root, 'quiet-practice-notes-leave').click();
    await tick();
    await tick();
    const status = q(root, 'quiet-practice-notes-status').textContent;
    assert.match(status, expected, code);
    assert.doesNotMatch(status, /http|429|error|stack/i);
  }
});

test('solo and offline fallbacks are calm and never throw', async () => {
  let called = 0;
  const solo = await mount({
    readMembership: () => null,
    postJson: async () => {
      called += 1;
      return { ok: true, notes: [] };
    }
  });
  assert.equal(called, 0);
  assert.equal(q(solo.root, 'quiet-practice-notes').dataset.mode, 'solo');
  assert.equal(q(solo.root, 'quiet-practice-notes-fallback').hidden, false);
  assert.match(q(solo.root, 'quiet-practice-notes-fallback').textContent, /join or start a circle/);
  assert.equal(q(solo.root, 'quiet-practice-notes-compose').hidden, true);

  const offline = await mount({
    isOffline: () => true,
    postJson: async () => {
      throw new Error('network down');
    }
  });
  assert.equal(q(offline.root, 'quiet-practice-notes').dataset.mode, 'offline');
  assert.match(q(offline.root, 'quiet-practice-notes-fallback').textContent, /back online/);

  const failing = await mount({
    postJson: async () => {
      throw new Error('ECONNRESET stack trace');
    }
  });
  assert.equal(q(failing.root, 'quiet-practice-notes').dataset.mode, 'offline');
  assert.doesNotMatch(failing.root.textContent, /ECONNRESET/);

  const unconfigured = await mount({ isCloudConfigured: () => false });
  assert.equal(q(unconfigured.root, 'quiet-practice-notes').dataset.mode, 'offline');
});

test('setLocale switches EN/JA/ZH and destroy tears down', async () => {
  const { root, ui } = await mount({ postJson: async () => ({ ok: true, notes: [] }) });
  ui.setLocale('ja');
  assert.equal(q(root, 'quiet-practice-notes-title').textContent, '静かな練習ノート');
  ui.setLocale('zh-CN');
  assert.equal(q(root, 'quiet-practice-notes-title').textContent, '静心练习手记');
  ui.setLocale('en');
  assert.equal(q(root, 'quiet-practice-notes-title').textContent, 'Quiet Practice Notes');
  ui.destroy();
  assert.equal(root.children.length, 0);
  await ui.refresh();
});

test('no likes/replies/comments/rankings UI; washi tokens, button palette, no raw z-index, no JA anywhere wrap', async () => {
  const { root } = await mount({
    postJson: async () => ({
      ok: true,
      notes: [{ id: 'm', text: 'mine', createdAt: 1, isMine: true }]
    })
  });
  const labels = [...root.descendants()]
    .filter((n) => n.tagName === 'BUTTON')
    .map((n) => n.textContent.toLowerCase());
  for (const word of ['like', 'reply', 'comment', 'rank', 'react']) {
    assert.ok(!labels.some((l) => l.includes(word)), word);
  }
  const src = read('./FocusCirclePracticeNotesUI.js');
  assert.doesNotMatch(src, /innerHTML/);
  assert.doesNotMatch(src, /\bisVisible\s*\(/);
  const css = read('../styles/t165-quiet-practice-notes.css');
  for (const token of [
    '--washi-surface',
    '--washi-fiber-image',
    '--wood-frame-border',
    '--shoji-divider',
    '--washi-shadow-card',
    '--washi-ink',
    '--washi-ink-muted'
  ]) {
    assert.ok(css.includes(token), token);
  }
  assert.match(css, /linear-gradient\(180deg, rgb\(165, 130, 46\) 0%, rgb\(142, 110, 33\) 100%\)/);
  assert.match(css, /color: #fffaf2/);
  assert.match(css, /background: rgba\(255, 252, 245, 0\.78\)/);
  assert.doesNotMatch(css, /z-index/);
  assert.doesNotMatch(css, /overflow-wrap:\s*anywhere/);
  const slice = JSON.parse(read('../locales/slices/t165-quiet-practice-notes.json'));
  const keys = Object.keys(slice.en).sort();
  assert.deepEqual(Object.keys(slice.ja).sort(), keys);
  assert.deepEqual(Object.keys(slice.zh).sort(), keys);
  for (const v of Object.values(slice.en)) {
    assert.doesNotMatch(v, /\b(zen|sacred|spiritual|divine|holy|karma|sangha|prayer)\b/i);
  }
});
