/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Founder's Note (EN verbatim + JA) and the click-to-listen ambient preview
// on the marketing pages.

import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  PREVIEW_TRACKS,
  copyForLang,
  mountAmbientPreview,
  nextPreviewState
} from './ambient-preview.js';

const dir = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(dir, f), 'utf8');
const en = read('index.html');
const ja = read('ja.html');
const js = read('ambient-preview.js');

function section(page, id) {
  const start = page.indexOf('id="' + id + '"');
  assert.notEqual(start, -1, 'missing #' + id);
  const open = page.lastIndexOf('<section', start);
  const end = page.indexOf('</section>', start);
  return page.slice(open, end);
}

const squash = (s) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const APPROVED_EN = [
  'Why I built Samatia',
  'Most days on a Mac are loud. Tabs stay open, notifications pile up, and even the apps meant to help you focus or unwind often add more noise — streak counters that make you feel guilty, loud subscriptions, and cloud servers reading your most private thoughts.',
  'I built Samatia to be the opposite: a quiet desk companion that respects your attention and your privacy. When you sit down, a small tiger named Yin sits beside you for a few minutes at your own pace. When you pause and step back, the menus quietly fade away so your screen becomes a calm space again, not a cockpit of buttons.',
  'What you write to Yin stays on your Mac. The local AI companion runs directly on Apple Silicon without sending your conversations to a remote server, and your practice records stay yours — exportable anytime, with zero-knowledge encrypted backup when you want it.',
  "You can start for free and try the on-device companion three times before deciding anything. If Samatia earns a quiet place on your Mac, there's a single $99.99 Sanctuary Lifetime option — no subscription fatigue, no tricks.",
  'Thank you for spending a few quiet minutes here.',
  '— Armstrong, creator of Samatia'
];

describe("marketing-site Founder's Note", () => {
  it('carries the approved English note verbatim, right after pricing (EN)', () => {
    const note = squash(section(en, 'founders-note'));
    for (const p of APPROVED_EN) assert.ok(note.includes(p), 'missing: ' + p.slice(0, 40));
    const pricingEnd = en.indexOf('</section>', en.indexOf('id="pricing"'));
    assert.ok(en.indexOf('id="founders-note"') > pricingEnd);
    assert.ok(en.indexOf('id="founders-note"') < en.indexOf('id="growth-journey"'));
  });

  it('carries a Japanese note with the same signature, after pricing (JA)', () => {
    const note = squash(section(ja, 'founders-note'));
    assert.ok(note.includes('Samatia をつくった理由'));
    assert.ok(note.includes('$99.99 の Sanctuary Lifetime（生涯版）'));
    assert.ok(note.includes('ゼロ知識の暗号化バックアップ'));
    assert.ok(note.includes('3 回まで'));
    assert.ok(note.includes('— Armstrong, creator of Samatia'));
    assert.doesNotMatch(note, /Most days on a Mac|Why I built Samatia/);
    const pricingEnd = ja.indexOf('</section>', ja.indexOf('id="pricing"'));
    assert.ok(ja.indexOf('id="founders-note"') > pricingEnd);
  });
});

describe('marketing-site ambient preview markup', () => {
  for (const [label, page] of [
    ['EN', en],
    ['JA', ja]
  ]) {
    it('offers three click-to-listen tracks with no autoplay (' + label + ')', () => {
      const block = section(page, 'ambient-preview');
      assert.equal((block.match(/data-ambient-track=/g) || []).length, 3);
      assert.equal((block.match(/aria-pressed="false"/g) || []).length, 3);
      assert.equal((block.match(/<button type="button"/g) || []).length, 3);
      assert.match(block, /role="status"/);
      assert.doesNotMatch(page, /autoplay/i);
      assert.doesNotMatch(block, /<audio/i);
      for (const track of PREVIEW_TRACKS) assert.ok(block.includes(track.src), track.src);
      assert.match(block, /1230V001/);
      assert.match(block, /Samatia/);
      assert.doesNotMatch(block, /Kevin MacLeod|Jesse Gallagher|Aakash Gandhi|Reed Mathis|YouTube Audio Library/i);
      assert.doesNotMatch(block, /preview-mer-ka-ba|preview-dreamland|preview-meditation-impromptu/i);
      assert.ok(page.indexOf('id="ambient-preview"') > page.indexOf('id="founders-note"'));
      const mod = page.indexOf('<script type="module" src="./ambient-preview.js"></script>');
      const analytics = page.indexOf('<script defer src="./analytics.js"></script>');
      assert.ok(mod > 0 && analytics > mod, 'preview script loads before analytics');
    });
  }

  it('keeps the English preview copy free of religious wording', () => {
    const block = squash(section(en, 'ambient-preview') + section(en, 'founders-note'));
    assert.doesNotMatch(block, /\b(zen|buddh\w*|temple|sacred|spiritual|divine|holy|sutra|mantra)\b/i);
  });

  it('ships three lightweight preview clips totalling at most 1.2 MB', () => {
    let total = 0;
    for (const track of PREVIEW_TRACKS) {
      const size = statSync(join(dir, track.src.replace('./', ''))).size;
      assert.ok(size >= 150 * 1024 && size <= 350 * 1024, track.src + ' size ' + size);
      total += size;
    }
    assert.ok(total <= 1.2 * 1024 * 1024, 'total ' + total);
  });

  it('never calls play on load and never surfaces raw errors', () => {
    assert.doesNotMatch(js, /\.play\(\)[^\n]*\/\/ on load/);
    const boot = js.slice(js.indexOf("typeof document !== 'undefined'"));
    assert.doesNotMatch(boot, /\.play\(/);
    assert.doesNotMatch(js, /err(or)?\.message/);
  });
});

describe('ambient preview state', () => {
  it('starts, pauses the active track, and switches with mutual exclusion', () => {
    let s = { activeId: null, playing: false };
    let r = nextPreviewState(s, 'morning-stillness');
    assert.equal(r.action, 'play');
    r = nextPreviewState(r.state, 'morning-stillness');
    assert.equal(r.action, 'pause');
    assert.deepEqual(r.state, { activeId: 'morning-stillness', playing: false });
    r = nextPreviewState(r.state, 'morning-stillness');
    assert.equal(r.action, 'play');
    r = nextPreviewState(r.state, 'extended-exhale-flute');
    assert.equal(r.action, 'switch');
    assert.deepEqual(r.state, { activeId: 'extended-exhale-flute', playing: true });
  });

  it('picks calm localized copy', () => {
    assert.match(copyForLang('ja').error, /再生できませんでした/);
    assert.match(copyForLang('en').error, /could not be played/);
    assert.equal(copyForLang('').error, copyForLang('en').error);
  });
});

// Minimal DOM double so the controller can run under node --test.
function makeDom(lang) {
  const listeners = {};
  function el(attrs) {
    const node = {
      attrs: { ...attrs },
      handlers: {},
      textContent: attrs.text || '',
      getAttribute(k) {
        return k in this.attrs ? this.attrs[k] : null;
      },
      setAttribute(k, v) {
        this.attrs[k] = String(v);
      },
      removeAttribute(k) {
        delete this.attrs[k];
      },
      addEventListener(type, fn) {
        this.handlers[type] = fn;
      },
      click() {
        this.handlers.click();
      }
    };
    return node;
  }
  const buttons = PREVIEW_TRACKS.map((t) =>
    el({ 'data-ambient-track': t.id, 'data-src': t.src, 'data-track-name': t.id, 'aria-pressed': 'false' })
  );
  const status = el({});
  const root = {
    ownerDocument: { documentElement: { lang } },
    attrs: {},
    setAttribute(k, v) {
      this.attrs[k] = v;
    },
    querySelectorAll: () => buttons,
    querySelector: () => status
  };
  const audios = {};
  let playImpl = () => Promise.resolve();
  const createAudio = (src) => {
    const a = {
      src,
      paused: true,
      currentTime: 0,
      playCalls: 0,
      handlers: {},
      addEventListener(type, fn) {
        this.handlers[type] = fn;
      },
      play() {
        this.playCalls += 1;
        this.paused = false;
        return playImpl();
      },
      pause() {
        this.paused = true;
      }
    };
    audios[src] = a;
    return a;
  };
  return {
    root,
    buttons,
    status,
    audios,
    createAudio,
    listeners,
    setPlay: (fn) => {
      playImpl = fn;
    },
    button: (id) => buttons.find((b) => b.getAttribute('data-ambient-track') === id),
    audio: (id) => audios[PREVIEW_TRACKS.find((t) => t.id === id).src]
  };
}

describe('ambient preview controller', () => {
  it('creates no audio and plays nothing on mount', () => {
    const dom = makeDom('en');
    mountAmbientPreview(dom.root, { createAudio: dom.createAudio });
    assert.deepEqual(dom.audios, {});
    for (const b of dom.buttons) assert.equal(b.getAttribute('aria-pressed'), 'false');
    assert.equal(dom.root.attrs['data-ambient-ready'], 'true');
  });

  it('plays on click, pauses on second click, and switches exclusively', () => {
    const dom = makeDom('en');
    mountAmbientPreview(dom.root, { createAudio: dom.createAudio });
    dom.button('morning-stillness').click();
    assert.equal(dom.button('morning-stillness').getAttribute('aria-pressed'), 'true');
    assert.match(dom.button('morning-stillness').getAttribute('aria-label'), /^Pause preview/);
    assert.equal(dom.audio('morning-stillness').playCalls, 1);

    dom.button('extended-exhale-flute').click();
    assert.equal(dom.button('morning-stillness').getAttribute('aria-pressed'), 'false');
    assert.equal(dom.button('extended-exhale-flute').getAttribute('aria-pressed'), 'true');
    assert.equal(dom.audio('morning-stillness').paused, true);
    assert.equal(dom.audio('morning-stillness').currentTime, 0);

    dom.button('extended-exhale-flute').click();
    assert.equal(dom.button('extended-exhale-flute').getAttribute('aria-pressed'), 'false');
    assert.equal(dom.audio('extended-exhale-flute').paused, true);
    assert.match(dom.status.textContent, /^Paused/);
  });

  it('shows a calm English line when play() rejects', async () => {
    const dom = makeDom('en');
    dom.setPlay(() => Promise.reject(new Error('NotSupportedError: raw')));
    mountAmbientPreview(dom.root, { createAudio: dom.createAudio });
    dom.button('morning-stillness').click();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(dom.status.textContent, copyForLang('en').error);
    assert.doesNotMatch(dom.status.textContent, /NotSupportedError/);
    assert.equal(dom.button('morning-stillness').getAttribute('aria-pressed'), 'false');
  });

  it('shows a calm Japanese line on an audio error event', () => {
    const dom = makeDom('ja');
    mountAmbientPreview(dom.root, { createAudio: dom.createAudio });
    dom.button('extended-exhale-flute').click();
    dom.audio('extended-exhale-flute').handlers.error();
    assert.equal(dom.status.textContent, copyForLang('ja').error);
    assert.equal(dom.button('extended-exhale-flute').getAttribute('aria-pressed'), 'false');
  });

  it('returns to idle when a preview ends', () => {
    const dom = makeDom('en');
    mountAmbientPreview(dom.root, { createAudio: dom.createAudio });
    dom.button('morning-clarity').click();
    dom.audio('morning-clarity').currentTime = 12;
    dom.audio('morning-clarity').handlers.ended();
    assert.equal(dom.button('morning-clarity').getAttribute('aria-pressed'), 'false');
    assert.equal(dom.audio('morning-clarity').currentTime, 0);
  });
});
