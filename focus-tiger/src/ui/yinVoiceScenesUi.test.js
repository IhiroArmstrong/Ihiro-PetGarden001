/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createYinVoiceReplayControls } from './yinVoiceReplayControls.js';
import { ContemplativeInquiryUI } from './ContemplativeInquiryUI.js';
import { CONTEMPLATIVE_INQUIRY_SIT_MS } from '../core/contemplativeInquiryMemory.js';

function createMemStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    }
  };
}

function createFakeElement(tag = 'div') {
  const listeners = new Map();
  const children = [];
  const attrs = new Map();
  const classes = new Set();
  const el = {
    tagName: tag.toUpperCase(),
    id: '',
    className: '',
    textContent: '',
    hidden: false,
    dataset: {},
    style: { setProperty() {}, removeProperty() {} },
    children,
    classList: {
      add: (...names) => names.forEach((n) => classes.add(n)),
      remove: (...names) => names.forEach((n) => classes.delete(n)),
      toggle: (name, force) => {
        const on = force === undefined ? !classes.has(name) : Boolean(force);
        if (on) classes.add(name);
        else classes.delete(name);
      },
      contains: (name) => classes.has(name)
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
    },
    getAttribute(k) {
      return attrs.has(k) ? attrs.get(k) : null;
    },
    append(...nodes) {
      for (const n of nodes) {
        if (n && typeof n === 'object') {
          n.parentElement = el;
          children.push(n);
        }
      }
    },
    appendChild(node) {
      if (node && typeof node === 'object') {
        node.parentElement = el;
        children.push(node);
      }
      return node;
    },
    replaceChildren(...nodes) {
      children.length = 0;
      el.append(...nodes);
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type) || [];
      listeners.set(type, list.filter((item) => item !== fn));
    },
    click() {
      const ev = { preventDefault() {}, stopPropagation() {} };
      for (const fn of listeners.get('click') || []) fn(ev);
    },
    querySelector(selector) {
      const m = selector.match(/^\[data-testid="([^"]+)"\]$/);
      if (!m) return null;
      const target = m[1];
      const walk = (node) => {
        if (node.dataset?.testid === target) return node;
        for (const ch of node.children || []) {
          const hit = walk(ch);
          if (hit) return hit;
        }
        return null;
      };
      return walk(el);
    },
    getBoundingClientRect() {
      return { top: 0, left: 0, width: 100, height: 100 };
    },
    remove() {}
  };
  return el;
}

function installFakeDom() {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const head = createFakeElement('head');
  const body = createFakeElement('body');
  const byId = new Map();
  const fakeDoc = {
    head,
    body,
    createElement(tag) {
      return createFakeElement(tag);
    },
    getElementById(id) {
      return byId.get(id) || null;
    },
    addEventListener() {},
    removeEventListener() {}
  };
  const origHeadAppend = head.appendChild;
  head.appendChild = (node) => {
    if (node?.id) byId.set(node.id, node);
    return origHeadAppend(node);
  };
  globalThis.document = fakeDoc;
  globalThis.window = {
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    addEventListener() {},
    removeEventListener() {}
  };
  return {
    restore() {
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
      if (prevWin === undefined) delete globalThis.window;
      else globalThis.window = prevWin;
    }
  };
}

describe('T127-K1 UI: Sit with a Question & Replay/Stop controls', () => {
  it('Sit with a Question speaks intro + question once, another question only reads new question, and stops on sit/close', () => {
    const env = installFakeDom();
    try {
      const storage = createMemStorage({
        'focus-tiger.contemplative-inquiry-ex1.v1': JSON.stringify({
          firewallSeen: true,
          visitCount: 1,
          menuVisible: true,
          lastQuestionId: 'before-parents',
          satQuestionIds: []
        })
      });
      const events = [];
      const fakeSpeech = {
        startSequence(lines) {
          events.push({ kind: 'sequence', lines });
          return true;
        },
        start(line) {
          events.push({ kind: 'single', line });
          return true;
        },
        stop() {
          events.push({ kind: 'stop' });
        },
        destroy() {
          events.push({ kind: 'destroy' });
        }
      };

      const mount = createFakeElement('div');
      const ui = new ContemplativeInquiryUI(mount, {
        storage,
        yinSceneSpeech: fakeSpeech
      });
      assert.equal(ui._sitMs, CONTEMPLATIVE_INQUIRY_SIT_MS);

      ui.open();
      assert.equal(events.length, 1);
      assert.equal(events[0].kind, 'sequence');
      assert.equal(events[0].lines.length, 2);

      const anotherBtn = ui.root.querySelector('[data-testid="contemplative-inquiry-another"]');
      assert.ok(anotherBtn);
      anotherBtn.click();
      assert.equal(events.length, 2);
      assert.equal(events[1].kind, 'single');

      const stopBtn = ui.root.querySelector('[data-testid="contemplative-inquiry-voice-stop"]');
      assert.ok(stopBtn);
      stopBtn.click();
      assert.equal(events[events.length - 1].kind, 'stop');

      const replayBtn = ui.root.querySelector('[data-testid="contemplative-inquiry-voice-replay"]');
      assert.ok(replayBtn);
      replayBtn.click();
      assert.equal(events[events.length - 1].kind, 'single');

      ui.close();
      assert.equal(events[events.length - 1].kind, 'stop');
      ui.destroy();
    } finally {
      env.restore();
    }
  });

  it('wires Replay / Stop controls cleanly in ConfideToYinUI and TigerReflectionMoment', () => {
    const env = installFakeDom();
    try {
      let replays = 0;
      let stops = 0;
      const controls = createYinVoiceReplayControls({
        testIdPrefix: 'confide-reply-voice',
        onReplay: () => {
          replays += 1;
        },
        onStop: () => {
          stops += 1;
        },
        getText: (k) => k
      });
      assert.equal(controls.el.hidden, true);
      controls.setVisible(true);
      assert.equal(controls.el.hidden, false);
      controls.replayBtn.click();
      controls.stopBtn.click();
      assert.equal(replays, 1);
      assert.equal(stops, 1);
    } finally {
      env.restore();
    }

    const confideSrc = readFileSync(new URL('./ConfideToYinUI.js', import.meta.url), 'utf8');
    assert.match(confideSrc, /_replyVoiceControls/);
    assert.match(confideSrc, /_replayConfideReply/);
    assert.match(confideSrc, /_stopConfideTts/);

    const reflSrc = readFileSync(new URL('./TigerReflectionMoment.js', import.meta.url), 'utf8');
    assert.match(reflSrc, /_observationVoiceControls/);
    assert.match(reflSrc, /_replayReflectionCompanionObservation/);
    assert.match(reflSrc, /_stopYinSpeech/);
  });
});
