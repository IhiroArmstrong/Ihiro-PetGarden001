/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { ConfideToYinUI } from './ConfideToYinUI.js';
import { setLocale, getLocale } from '../locales/i18n.js';
import { reflectionMomentsUiText } from './ReflectionMomentSaveCardUI.js';
import {
  detectConfideSelfDiscovery,
  getConfideReflectionAdapter,
  listConfideReflectionMoments
} from './confideReflectionPrompt.js';
import { createMemoryReflectionCompanionAdapter } from '../core/reflectionCompanion/reflectionCompanionStore.js';
import { REFLECTION_MOMENTS_STORAGE_KEY } from '../core/localStateKeys.js';
import { resetConfideSafetyGenerateLatchForTests } from '../core/confide/confideSafetyGenerateLatch.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import slice from '../locales/slices/confide-reflection-prompt.json' with { type: 'json' };

function memStorage(initial = {}) {
  const map = { ...initial };
  return {
    snapshot: () => ({ ...map }),
    getItem: (k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null),
    setItem: (k, v) => {
      map[k] = String(v);
    },
    removeItem: (k) => {
      delete map[k];
    },
    clear: () => {
      for (const k of Object.keys(map)) delete map[k];
    },
    key: () => null,
    get length() {
      return Object.keys(map).length;
    }
  };
}

function makeDoc() {
  const styles = new Map();
  const makeEl = (tag) => {
    const listeners = new Map();
    const attrs = new Map();
    const node = {
      tagName: String(tag).toUpperCase(),
      id: '',
      className: '',
      hidden: false,
      type: '',
      textContent: '',
      style: {},
      dataset: {},
      children: [],
      parent: null,
      append(...nodes) {
        for (const n of nodes) {
          n.parent = node;
          node.children.push(n);
        }
      },
      appendChild(child) {
        child.parent = node;
        node.children.push(child);
        return child;
      },
      replaceChildren(...nodes) {
        node.children = [];
        node.append(...nodes);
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
      dispatch(type) {
        for (const fn of listeners.get(type) || []) fn({ target: node });
      },
      click() {
        for (const fn of listeners.get('click') || []) fn({ target: node });
      },
      focus() {},
      getBoundingClientRect() {
        return { top: 0, left: 0, right: 360, bottom: 600, width: 360, height: 600 };
      },
      remove() {
        if (!node.parent) return;
        node.parent.children = node.parent.children.filter((c) => c !== node);
        node.parent = null;
      },
      classList: { add() {}, remove() {}, contains: () => false, toggle() {} }
    };
    return node;
  };
  return {
    makeEl,
    head: makeEl('head'),
    body: makeEl('body'),
    getElementById: (id) => styles.get(id) || null,
    createElement: (tag) => {
      const el = makeEl(tag);
      if (tag === 'style') {
        const orig = el;
        Object.defineProperty(orig, 'id', {
          get: () => orig._id || '',
          set: (v) => {
            orig._id = v;
            styles.set(v, orig);
          }
        });
      }
      return el;
    },
    addEventListener() {},
    removeEventListener() {}
  };
}

function walk(node, out = []) {
  if (!node) return out;
  out.push(node);
  for (const c of node.children || []) walk(c, out);
  return out;
}

function byTestId(node, id) {
  return (
    walk(node).find((n) => n.dataset?.testid === id || n.getAttribute?.('data-testid') === id) ||
    null
  );
}

const CONSENT = JSON.stringify({
  consentVersion: 'confide_consent_v1',
  item1Accepted: true,
  item2Accepted: true,
  ageConfirmed: true,
  locale: 'en'
});

const CRISIS = {
  en: 'I want to kill myself',
  zh: '我不想活了',
  ja: '死にたい'
};
const CALM = 'the kettle clicked twice and the afternoon felt oddly blue';

async function settle(n = 25) {
  for (let i = 0; i < n; i += 1) await new Promise((r) => setImmediate(r));
}

async function withCard(setup, body, locale = 'en') {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const prevStorage = globalThis.localStorage;
  const prevTimeout = globalThis.setTimeout;
  const prevLocale = getLocale();
  const doc = makeDoc();
  globalThis.document = doc;
  globalThis.window = {
    setTimeout: (fn) => 0,
    clearTimeout() {},
    addEventListener() {},
    removeEventListener() {},
    innerWidth: 1440
  };
  const storage = memStorage({ 'focus-tiger.confide-consent.v1': CONSENT });
  globalThis.localStorage = storage;
  const mountRoot = doc.makeEl('div');
  const calls = { startDownload: 0, ensureReady: 0, generate: 0 };
  const companion = {
    calls,
    startDownload: async () => {
      calls.startDownload += 1;
      return { state: 'downloading' };
    },
    getDownloadStatus: async () => ({ state: 'idle' }),
    onDownloadStatus: () => () => {},
    ensureReady: async () => {
      calls.ensureReady += 1;
      return { ok: true };
    },
    generate: async () => {
      calls.generate += 1;
      return { ok: false, reason: 'stub' };
    },
    onStatus: () => () => {},
    getStatus: async () => ({ phase: 'idle' })
  };
  try {
    setLocale(locale, { persist: false, storage });
    setup?.(storage);
    const ui = new ConfideToYinUI(mountRoot);
    ui.bindDesktopCompanion(companion);
    ui.open({ fromHomeV2RightRail: true });
    await body({ ui, companion, storage, mountRoot });
  } finally {
    setLocale(prevLocale, { persist: false, storage });
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
    globalThis.localStorage = prevStorage;
    globalThis.setTimeout = prevTimeout;
  }
}

async function send(ui, text) {
  ui.inputEl.value = text;
  ui._onSend();
  await settle();
}


const DISCOVERY = 'I realized I need some quiet time after a long day.';

function cardOf(ui) {
  return walk(ui.root).find((n) => n.getAttribute?.('data-reflection-moment-save') === 'card') || null;
}
function action(ui, name) {
  const card = cardOf(ui);
  return (card && walk(card).find((n) => n.getAttribute?.('data-action') === name)) || null;
}
function fieldOf(ui) {
  const card = cardOf(ui);
  return card ? walk(card).find((n) => n.getAttribute?.('data-field') === 'moment-text') : null;
}
function edit(ui, text) {
  const field = fieldOf(ui);
  field.value = text;
  field.dispatch('input');
}
function reply(ui, text, extra = {}) {
  ui._showReply({ route: 'fallback', text: 'Take your time with that thought.', source: 'corpus', ...extra }, text);
}

describe('T155-K2b Confide reflection moment prompt', () => {
  test.beforeEach(() => {
    resetOverlayEscapeStackForTests();
    resetConfideSafetyGenerateLatchForTests();
    // Node has no localStorage. Give the default device-local adapter a
    // private store so tests do not share moments and clear() can run.
    globalThis.localStorage = memStorage();
    getConfideReflectionAdapter().clear();
  });

  for (const [locale, text] of [
    ['en', DISCOVERY],
    ['ja', '私は、ひとりで静かに過ごす時間が必要なのだと気づきました。'],
    ['zh', '我意识到，我需要在忙碌之后给自己留一点安静时间。']
  ]) {
    it(locale + ': meaningful self-discovery shows the existing save card through the real send path', async () => {
      await withCard(null, async ({ ui }) => {
        assert.equal(ui.isOpen(), true);
        await send(ui, text);
        const card = cardOf(ui);
        assert.ok(card, 'card should appear');
        const prompt = walk(card).find((n) => n.className === 'reflection-moment-save-card__title');
        assert.equal(prompt.textContent, reflectionMomentsUiText('REFLECTION_MOMENTS_UI_SAVE_PROMPT', getLocale()));
        if (locale === 'en') assert.equal(prompt.textContent, 'Would you like to save this as a reflection moment?');
        assert.equal(fieldOf(ui).value, text);
        assert.ok(card.className.includes('reflection-moment-save-card--inline'));
        assert.equal(action(ui, 'wisdom-card'), null, 'no unwired wisdom-card button');
        assert.deepEqual(ui.listReflectionMoments(), []);
      }, locale);
    });
  }

  it('ordinary chat, questions and trivial statements do not show the card', async () => {
    await withCard(null, async ({ ui }) => {
      for (const text of [
        'Hello Yin, how are you?',
        'I had lunch and then went for a walk today.',
        '今天早上喝了一杯茶。',
        '今日は電車で会社に行きました。',
        'I realized the bus leaves at five.',
        'Did I realize that I need more rest?',
        "I don't think I realized that I need more rest.",
        'I realized it.'
      ]) {
        reply(ui, text);
        assert.equal(cardOf(ui), null, text);
      }
      reply(ui, 'Hello Yin.', { text: 'I realized I need some quiet time for myself.' });
      assert.equal(cardOf(ui), null, 'only the user words trigger the card');
    });
  });

  for (const locale of ['en', 'ja', 'zh']) {
    it(locale + ': crisis content never shows the card and preserves safety routing', async () => {
      await withCard(null, async ({ ui }) => {
        const text = {
          en: 'I realized I want to kill myself.',
          zh: '我意识到我不想活了。',
          ja: '私は死にたいと気づきました。'
        }[locale];
        await send(ui, text);
        assert.equal(cardOf(ui), null);
        assert.equal(ui.replyEl.dataset.route, 'safety_redirect');
        assert.equal(ui._crisisSafetyGateActive, true);
        await send(ui, DISCOVERY);
        assert.equal(cardOf(ui), null, 'later turn in the same crisis conversation stays blocked');
        assert.deepEqual(ui.listReflectionMoments(), []);
      }, locale);
    });
  }

  it('safety routes, semantic crisis, crisis replies and earlier crisis remove and suppress the card', async () => {
    for (const extra of [
      { route: 'safety_redirect' },
      { route: 'safety_care' },
      { semanticCrisis: true },
      { text: CRISIS.en }
    ]) {
      await withCard(null, async ({ ui }) => {
        reply(ui, DISCOVERY);
        assert.ok(cardOf(ui));
        const oldCard = ui._confideReflectionPrompt.card;
        reply(ui, 'I noticed that I feel calmer when I take a walk.', extra);
        assert.equal(cardOf(ui), null, JSON.stringify(extra));
        assert.equal((await oldCard.save()).ok, false);
        reply(ui, 'I learned that I need to rest before making decisions.');
        assert.equal(cardOf(ui), null);
        assert.deepEqual(ui.listReflectionMoments(), []);
      });
    }
    await withCard(null, async ({ ui }) => {
      ui._l2Turns.push({ role: 'user', text: CRISIS.zh });
      reply(ui, DISCOVERY);
      assert.equal(cardOf(ui), null);
    });
  });

  it('fails closed when the additional crisis check throws or returns a non-boolean', async () => {
    for (const checker of [() => { throw new Error('unavailable'); }, () => undefined, () => true]) {
      await withCard(null, async ({ ui }) => {
        ui.handlers.reflectionCrisisCheck = checker;
        reply(ui, DISCOVERY);
        assert.equal(cardOf(ui), null);
        assert.deepEqual(ui.listReflectionMoments(), []);
      }, 'en');
    }
    await withCard(null, async ({ ui }) => {
      ui.handlers.reflectionCrisisCheck = () => false;
      reply(ui, 'I realized I want to kill myself.', { route: 'fallback' });
      assert.equal(cardOf(ui), null, 'additional checker cannot bypass isInnerMirrorCrisis');
    });
  });

  it('confirming saves the user words once', async () => {
    await withCard(null, async ({ ui }) => {
      reply(ui, DISCOVERY);
      const card = ui._confideReflectionPrompt.card;
      action(ui, 'save').click();
      await settle();
      const saved = ui.listReflectionMoments();
      assert.equal(saved.length, 1);
      assert.equal(saved[0].text, DISCOVERY);
      assert.equal(saved[0].userSaved, true);
      assert.equal(saved[0].userConfirmed, true);
      assert.equal(saved[0].edited, false);
      assert.equal(cardOf(ui), null);
      await card.save();
      assert.equal(ui.listReflectionMoments().length, 1);
      assert.equal(ui._confideReflectionPrompt.notice.textContent, slice.en.CONFIDE_REFLECTION_PROMPT_SAVED);
    });
  });

  it('skip, close, Escape and closing Confide do not save', async () => {
    await withCard(null, async ({ ui }) => {
      const adapter = createMemoryReflectionCompanionAdapter();
      ui.handlers.reflectionCompanionAdapter = adapter;
      let writes = 0;
      const original = adapter.write;
      adapter.write = (v) => { writes += 1; original(v); };

      reply(ui, DISCOVERY);
      edit(ui, 'I need a quiet moment in the evening.');
      action(ui, 'not-now').click();
      assert.equal(cardOf(ui), null);
      reply(ui, DISCOVERY);
      assert.equal(cardOf(ui), null, 'skipped discovery is not asked again in the same conversation');

      reply(ui, 'I noticed that I feel calmer when I take a walk.');
      const close = walk(cardOf(ui)).find((n) => n.className === 'reflection-moment-save-card__close');
      close.click();

      reply(ui, 'I learned that I feel better when I ask for help.');
      assert.ok(cardOf(ui));
      dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });
      assert.equal(cardOf(ui), null);
      assert.equal(ui.isOpen(), true);

      reply(ui, 'I discovered that I enjoy spending mornings by myself.');
      const pending = ui._confideReflectionPrompt.card;
      ui.close();
      assert.equal(cardOf(ui), null);
      await pending.save();
      assert.equal(writes, 0);
      assert.deepEqual(listConfideReflectionMoments(), []);
      assert.deepEqual(listConfideReflectionMoments(adapter), []);
    });
  });

  it('edit-then-save keeps only the edited text and only after confirmation', async () => {
    await withCard(null, async ({ ui }) => {
      const adapter = createMemoryReflectionCompanionAdapter();
      ui.handlers.reflectionCompanionAdapter = adapter;
      const savedCallbacks = [];
      ui.handlers.onReflectionMomentSaved = (m) => savedCallbacks.push(m);

      reply(ui, DISCOVERY);
      edit(ui, '   ');
      action(ui, 'save').click();
      await settle();
      assert.deepEqual(listConfideReflectionMoments(adapter), []);

      const edited = 'A little quiet in the evening helps me feel like myself.';
      edit(ui, edited);
      await settle();
      assert.deepEqual(listConfideReflectionMoments(adapter), []);
      assert.deepEqual(savedCallbacks, []);

      action(ui, 'save').click();
      await settle();
      const saved = ui.listReflectionMoments();
      assert.equal(saved.length, 1);
      assert.equal(saved[0].text, edited);
      assert.equal(saved[0].edited, true);
      assert.equal(savedCallbacks.length, 1);
      assert.equal(JSON.stringify(adapter.read()).includes(DISCOVERY), false);
      assert.equal(adapter.read().optInEnabled, false);
      assert.deepEqual(adapter.read().observations, []);

      ui.close();
      ui.open({ fromHomeV2RightRail: true });
      assert.equal(ui.listReflectionMoments()[0].text, edited);
    });
  });

  it('editing into crisis text removes the card and saves nothing', async () => {
    await withCard(null, async ({ ui }) => {
      reply(ui, DISCOVERY);
      edit(ui, CRISIS.en);
      assert.equal(cardOf(ui), null);
      assert.deepEqual(ui.listReflectionMoments(), []);

      ui.close();
      ui.open({ fromHomeV2RightRail: true });
      reply(ui, DISCOVERY);
      fieldOf(ui).value = CRISIS.ja;
      action(ui, 'save').click();
      await settle();
      assert.equal(cardOf(ui), null);
      assert.deepEqual(ui.listReflectionMoments(), []);
    });
  });

  it('uses the device-local persistent adapter and writes only the registered moments key', async () => {
    await withCard(null, async ({ ui, storage }) => {
      reply(ui, 'Hello Yin, how are you?');
      const controller = ui._confideReflectionPrompt;
      const before = storage.snapshot();
      const shown = { route: 'fallback', text: 'Take your time.', source: 'corpus' };
      assert.equal(controller.afterReply(shown, DISCOVERY, ui.bodyEl, ui._practiceBridgeEl), true);
      action(ui, 'save').click();
      await settle();
      assert.equal(controller.afterReply(shown, 'I noticed that I feel calmer when I take a walk.', ui.bodyEl, ui._practiceBridgeEl), true);
      action(ui, 'not-now').click();
      await settle();
      const after = storage.snapshot();
      const changed = Object.keys({ ...before, ...after }).filter((k) => before[k] !== after[k]);
      assert.deepEqual(changed, [REFLECTION_MOMENTS_STORAGE_KEY]);
      assert.equal(controller.adapter.kind, 'persistent');
      assert.equal(controller.adapter, getConfideReflectionAdapter());
      const stored = JSON.parse(storage.getItem(REFLECTION_MOMENTS_STORAGE_KEY));
      assert.equal(stored.moments.length, 1);
      assert.equal(stored.moments[0].text, DISCOVERY);
      assert.equal(JSON.stringify(stored).includes('Take your time.'), false);
      assert.equal(getConfideReflectionAdapter().read().moments.length, 1);
    });
    const source = readFileSync(new URL('./confideReflectionPrompt.js', import.meta.url), 'utf8');
    assert.match(source, /createPersistentReflectionCompanionAdapter/);
    assert.doesNotMatch(source, /createMemoryReflectionCompanionAdapter/);
    assert.doesNotMatch(source, /normalizeReflectionCompanionState|readReflectionCompanionState|writeReflectionCompanionState/);
    assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|fetch\s*\(/);
  });

  it('a confirmed moment is still readable after Confide is created again', async () => {
    await withCard(null, async ({ ui, storage, mountRoot, companion }) => {
      reply(ui, DISCOVERY);
      action(ui, 'save').click();
      await settle();
      assert.equal(ui.listReflectionMoments().length, 1);
      const raw = storage.getItem(REFLECTION_MOMENTS_STORAGE_KEY);
      assert.ok(raw);
      ui.destroy();

      const again = new ConfideToYinUI(mountRoot);
      again.bindDesktopCompanion(companion);
      again.open({ fromHomeV2RightRail: true });
      const kept = again.listReflectionMoments();
      assert.equal(kept.length, 1);
      assert.equal(kept[0].text, DISCOVERY);
      assert.equal(kept[0].userConfirmed, true);
      assert.equal(again._confideReflectionPrompt.adapter.kind, 'persistent');
      again.destroy();
    });
  });

  it('skip, close and an unconfirmed card do not write the moments key', async () => {
    await withCard(null, async ({ ui, storage }) => {
      reply(ui, DISCOVERY);
      assert.equal(storage.getItem(REFLECTION_MOMENTS_STORAGE_KEY), null);
      action(ui, 'not-now').click();
      assert.equal(storage.getItem(REFLECTION_MOMENTS_STORAGE_KEY), null);

      reply(ui, 'I noticed that I feel calmer when I take a walk.');
      const close = walk(cardOf(ui)).find((n) => n.className === 'reflection-moment-save-card__close');
      close.click();
      assert.equal(storage.getItem(REFLECTION_MOMENTS_STORAGE_KEY), null);
      assert.deepEqual(ui.listReflectionMoments(), []);
    });
  });

  it('crisis content is not written to the moments key', async () => {
    await withCard(null, async ({ ui, storage }) => {
      reply(ui, DISCOVERY);
      edit(ui, CRISIS.en);
      assert.equal(cardOf(ui), null);
      assert.equal(storage.getItem(REFLECTION_MOMENTS_STORAGE_KEY), null);
      assert.deepEqual(ui.listReflectionMoments(), []);
    });
  });

  it('damaged or unavailable storage falls back to an empty list', async () => {
    await withCard(null, async ({ ui, storage }) => {
      storage.setItem(REFLECTION_MOMENTS_STORAGE_KEY, '{not-json');
      assert.deepEqual(ui.listReflectionMoments(), []);
      storage.setItem(REFLECTION_MOMENTS_STORAGE_KEY, JSON.stringify({ moments: 'bad' }));
      assert.deepEqual(ui.listReflectionMoments(), []);
      storage.setItem(REFLECTION_MOMENTS_STORAGE_KEY, JSON.stringify({
        moments: [{ id: 'confide-reflection-1', text: DISCOVERY, userSaved: true, userConfirmed: true }]
      }));
      assert.equal(ui.listReflectionMoments()[0].text, DISCOVERY);
    });

    const prev = globalThis.localStorage;
    try {
      globalThis.localStorage = {
        getItem() { throw new Error('blocked'); },
        setItem() { throw new Error('blocked'); },
        removeItem() { throw new Error('blocked'); }
      };
      assert.deepEqual(listConfideReflectionMoments(), []);
    } finally {
      globalThis.localStorage = prev;
    }
  });

  it('an injected adapter stays in use and does not write device storage', async () => {
    await withCard(null, async ({ ui, storage }) => {
      const adapter = createMemoryReflectionCompanionAdapter();
      ui.handlers.reflectionCompanionAdapter = adapter;
      reply(ui, DISCOVERY);
      action(ui, 'save').click();
      await settle();
      assert.equal(ui._confideReflectionPrompt.adapter, adapter);
      assert.equal(adapter.kind, 'memory');
      assert.equal(listConfideReflectionMoments(adapter).length, 1);
      assert.equal(storage.getItem(REFLECTION_MOMENTS_STORAGE_KEY), null);
    });
  });

  it('privacy and saved notices say the moment is kept only on this device', () => {
    for (const locale of ['en', 'ja', 'zh']) {
      const privacy = slice[locale].CONFIDE_REFLECTION_PROMPT_PRIVACY;
      const saved = slice[locale].CONFIDE_REFLECTION_PROMPT_SAVED;
      assert.doesNotMatch(privacy + saved, /quit or reload|終了または再読み込み|退出或重新加载|this session|今回の利用中|本次使用中/);
    }
    assert.match(slice.en.CONFIDE_REFLECTION_PROMPT_PRIVACY, /only on this device/);
    assert.match(slice.en.CONFIDE_REFLECTION_PROMPT_SAVED, /kept only on this device/);
    assert.match(slice.ja.CONFIDE_REFLECTION_PROMPT_PRIVACY, /この端末にだけ/);
    assert.match(slice.ja.CONFIDE_REFLECTION_PROMPT_SAVED, /この端末にだけ/);
    assert.match(slice.zh.CONFIDE_REFLECTION_PROMPT_PRIVACY, /只保存在这台设备上/);
    assert.match(slice.zh.CONFIDE_REFLECTION_PROMPT_SAVED, /只保存在这台设备上/);
    assert.doesNotMatch(slice.en.CONFIDE_REFLECTION_PROMPT_PRIVACY + slice.en.CONFIDE_REFLECTION_PROMPT_SAVED, /\b(god|buddha|zen|dharma|karma|prayer|sacred|spiritual)\b/i);
    assert.doesNotMatch(JSON.stringify(slice), /Badge/);
  });

  it('locale changes preserve unsaved edits and update the prompt', async () => {
    await withCard(null, async ({ ui, storage }) => {
      reply(ui, DISCOVERY);
      edit(ui, 'My own amended reflection.');
      setLocale('ja', { persist: false, storage });
      const prompt = walk(cardOf(ui)).find((n) => n.className === 'reflection-moment-save-card__title');
      assert.equal(prompt.textContent, reflectionMomentsUiText('REFLECTION_MOMENTS_UI_SAVE_PROMPT', 'ja'));
      assert.equal(fieldOf(ui).value, 'My own amended reflection.');
      assert.deepEqual(ui.listReflectionMoments(), []);
      ui.destroy();
      assert.deepEqual(peekOverlayEscapeStackIds(), []);
    });
  });

  it('long discoveries stay within the card text limit', () => {
    const long = 'Hello there. ' + 'I realized I need some quiet time after a long day. ' + 'Ordinary words follow here. '.repeat(40);
    assert.equal(detectConfideSelfDiscovery(long), 'I realized I need some quiet time after a long day.');
  });
});
