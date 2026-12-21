/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ConfideToYinUI } from './ConfideToYinUI.js';
if (typeof globalThis.HTMLElement === 'undefined') {
  globalThis.HTMLElement = class {};
}
if (typeof globalThis.customElements === 'undefined') {
  globalThis.customElements = { get: () => undefined, define() {} };
}
const { OnboardingHintsUI } = await import('./OnboardingHintsUI.js');
import { resolveConfideReply } from '../core/confide/confideReplyFlow.js';
import { CONFIDE_ROUTE } from '../core/confide/confideRoutes.js';

function makeDomHarness() {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevSetTimeout = globalThis.setTimeout;
  const prevCustomEvent = globalThis.CustomEvent;

  const winListeners = new Map();
  const docListeners = new Map();
  const byId = new Map();
  const styles = new Map();

  const makeEl = (tag) => {
    const classes = new Set();
    const listeners = new Map();
    const attrs = new Map();
    let _id = '';
    let focusCount = 0;
    const node = {
      tagName: tag.toUpperCase(),
      get id() {
        return _id;
      },
      set id(v) {
        _id = String(v);
        if (_id) byId.set(_id, node);
      },
      className: '',
      hidden: false,
      disabled: false,
      checked: false,
      value: '',
      textContent: '',
      style: {},
      dataset: {},
      children: [],
      get focusCount() {
        return focusCount;
      },
      classList: {
        add(...names) {
          for (const n of names) classes.add(n);
          node.className = Array.from(classes).join(' ');
        },
        remove(...names) {
          for (const n of names) classes.delete(n);
          node.className = Array.from(classes).join(' ');
        },
        contains(name) {
          return classes.has(name);
        },
        toggle(name, force) {
          if (force === true) classes.add(name);
          else if (force === false) classes.delete(name);
          else if (classes.has(name)) classes.delete(name);
          else classes.add(name);
          node.className = Array.from(classes).join(' ');
        }
      },
      append(...nodes) {
        for (const n of nodes) this.children.push(n);
      },
      replaceChildren(...nodes) {
        this.children = [...nodes];
      },
      appendChild(child) {
        this.children.push(child);
        return child;
      },
      contains(target) {
        if (target === node) return true;
        return this.children.some((c) => typeof c?.contains === 'function' && c.contains(target));
      },
      closest() {
        return null;
      },
      querySelector() {
        return null;
      },
      querySelectorAll() {
        return [];
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        return attrs.get(k) ?? null;
      },
      removeAttribute(k) {
        attrs.delete(k);
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener() {},
      click() {
        for (const fn of listeners.get('click') || []) {
          fn({
            target: node,
            currentTarget: node,
            preventDefault() {},
            stopPropagation() {}
          });
        }
      },
      focus() {
        focusCount += 1;
      },
      scrollIntoView() {},
      getBoundingClientRect() {
        return { top: 0, left: 0, right: 360, bottom: 600, width: 360, height: 600 };
      },
      remove() {}
    };
    return node;
  };

  const mountRoot = makeEl('div');
  const body = makeEl('body');

  class MockCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  }

  globalThis.CustomEvent = MockCustomEvent;
  globalThis.requestAnimationFrame = (fn) => {
    fn();
    return 1;
  };
  globalThis.setTimeout = () => 1;
  globalThis.window = {
    innerWidth: 1440,
    innerHeight: 900,
    setTimeout: () => 1,
    clearTimeout() {},
    requestAnimationFrame: (fn) => {
      fn();
      return 1;
    },
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = winListeners.get(type) || [];
      winListeners.set(
        type,
        list.filter((f) => f !== fn)
      );
    },
    dispatchEvent(event) {
      for (const fn of winListeners.get(event.type) || []) fn(event);
      return true;
    }
  };
  globalThis.document = {
    head: {
      appendChild(node) {
        styles.set(node.id, node);
      }
    },
    body,
    getElementById: (id) => styles.get(id) || byId.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => {
      if (tag === 'style') {
        const s = { id: '', textContent: '', tagName: 'STYLE' };
        return s;
      }
      return makeEl(tag);
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    removeEventListener() {}
  };

  return {
    mountRoot,
    styles,
    restore() {
      globalThis.document = prevDoc;
      globalThis.window = prevWin;
      globalThis.requestAnimationFrame = prevRaf;
      globalThis.setTimeout = prevSetTimeout;
      globalThis.CustomEvent = prevCustomEvent;
    }
  };
}

describe('TD-03 Cluster I · Thought Drop overflow, Privacy Back, and JA copy', () => {
  it('P2-1: Thought Drop card uses flex-column layout with fixed header/footer, scrollable body, and v2 max-height override', () => {
    const { mountRoot, styles, restore } = makeDomHarness();
    try {
      const ui = new ConfideToYinUI(mountRoot);
      assert.equal(ui.root.children.length, 3, 'root has header (titleEl), scrollable bodyEl, and footer (actions)');
      assert.equal(ui.root.children[0], ui.titleEl);
      assert.equal(ui.root.children[1], ui.bodyEl);
      assert.equal(ui.root.children[2], ui.actions);
      assert.equal(ui.bodyEl.className, 'confide-to-yin__body');
      assert.ok(ui.bodyEl.children.includes(ui.innerMirrorWrap), 'Inner Mirror ("Look at this week") lives in scrollable body');
      assert.ok(ui.bodyEl.children.includes(ui.replyEl), 'Reply block lives in scrollable body');

      const styleNode = Array.from(styles.values()).find((s) =>
        s.textContent.includes('.confide-to-yin {')
      );
      assert.ok(styleNode, 'injects Thought Drop style tag');
      const css = styleNode.textContent;
      assert.match(
        css,
        /\.confide-to-yin\s*\{[\s\S]*display:\s*flex;[\s\S]*flex-direction:\s*column;[\s\S]*overflow:\s*hidden;/
      );
      assert.match(css, /\.confide-to-yin\[hidden\]\s*\{\s*display:\s*none\s*!important;/);
      assert.match(
        css,
        /body\.ft-home-layout-v2\s+#confide-to-yin-card\.confide-to-yin\s*\{[\s\S]*max-height:\s*calc\(100dvh - max\(96px, env\(safe-area-inset-bottom, 0px\) \+ 72px\) - 56px\)\s*!important;[\s\S]*overflow:\s*hidden\s*!important;/
      );
      assert.match(css, /\.confide-to-yin__title\s*\{[\s\S]*flex:\s*0 0 auto;/);
      assert.match(
        css,
        /\.confide-to-yin__body\s*\{[\s\S]*flex:\s*1 1 auto;[\s\S]*min-height:\s*0;[\s\S]*overflow-y:\s*auto;/
      );
      assert.match(css, /\.confide-to-yin__actions\s*\{[\s\S]*flex:\s*0 0 auto;/);
    } finally {
      restore();
    }
  });

  it('P2-2: Consent -> Read the Privacy Notice -> Back returns to Thought Drop consent without closing it or opening What Samatia is', () => {
    const { mountRoot, restore } = makeDomHarness();
    try {
      let purposeOpenCalls = 0;
      const confide = new ConfideToYinUI(mountRoot);
      const hints = new OnboardingHintsUI(mountRoot, {
        onPurposeOpen: () => {
          purposeOpenCalls += 1;
          confide.close();
        }
      });

      confide.open({ fromHomeV2RightRail: true });
      assert.equal(confide.isOpen(), true);
      confide.consentItem1.input.checked = true;
      confide.consentItem2.input.checked = true;

      // Click "Read the Privacy Notice" from Thought Drop consent screen
      confide.consentTermsLink.click();

      assert.equal(hints.isPrivacySheetOpen(), true, 'Privacy sheet opens');
      assert.equal(purposeOpenCalls, 0, 'does not trigger onPurposeOpen which would close Thought Drop');
      assert.equal(confide.isOpen(), true, 'Thought Drop stays open underneath');
      assert.equal(confide.consentItem1.input.checked, true, 'checkbox 1 preserved');
      assert.equal(confide.consentItem2.input.checked, true, 'checkbox 2 preserved');

      // Click "Back" in Privacy sheet
      hints._privacyBackEl.click();

      assert.equal(hints.isPrivacySheetOpen(), false, 'Privacy sheet closes');
      assert.equal(hints.isPurposeCardOpen(), false, 'What Samatia is (purpose card) does NOT pop open');
      assert.equal(confide.isOpen(), true, 'Thought Drop remains open');
      assert.equal(confide.consentItem1.input.checked, true, 'checkbox 1 still preserved after Back');
      assert.equal(confide.consentItem2.input.checked, true, 'checkbox 2 still preserved after Back');
      assert.equal(confide.consentTermsLink.focusCount, 1, 'focus returns to Read the Privacy Notice link');

      // Re-open Privacy sheet and dismiss via backdrop click
      confide.consentTermsLink.click();
      assert.equal(hints.isPrivacySheetOpen(), true);
      hints._dismissPrivacyAndPurpose();
      assert.equal(hints.isPrivacySheetOpen(), false);
      assert.equal(hints.isPurposeCardOpen(), false, 'backdrop dismiss also does not open purpose card');
      assert.equal(confide.isOpen(), true, 'Thought Drop stays open after backdrop dismiss');
    } finally {
      restore();
    }
  });

  it('Issue 3: non-crisis Japanese input fixes 傾聴の会話 typo and does not append crisis helpline', () => {
    const enHit = resolveConfideReply({ text: '今日は疲れた', localDate: '2026-12-18' });
    assert.ok(enHit);
    assert.notEqual(enHit.route, CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN);
    // zh UI still shows the T36 notice; its copy keeps 傾聴 and no crisis helpline.
    const hit = resolveConfideReply({
      text: '今日は疲れた',
      localDate: '2026-12-18',
      locale: 'zh'
    });
    assert.ok(hit);
    assert.equal(hit.route, CONFIDE_ROUTE.LANGUAGE_NOT_YET_OPEN);
    assert.match(hit.line.zh, /这个界面暂时还不提供这类对话生成/);
    assert.match(hit.line.zh, /英文或日语界面/);
    assert.doesNotMatch(hit.line.zh, /まだ開いていません|英語だけ開いています|not yet open|还没有开放|只开放英语/);
    assert.doesNotMatch(hit.line.en, /まだ開いていません|英語だけ開いています|not yet open|还没有开放|只开放英语/);
    assert.doesNotMatch(hit.line.en, /傾きの会話/);
    assert.doesNotMatch(hit.line.en, /crisis helpline/i);
    assert.doesNotMatch(hit.line.zh, /求助热线/);
    assert.doesNotMatch(hit.line.ja, /相談窓口/);
  });
});
