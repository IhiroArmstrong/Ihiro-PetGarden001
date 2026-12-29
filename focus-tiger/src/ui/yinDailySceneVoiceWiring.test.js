/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { installYinDailySceneVoiceWiring } from './yinDailySceneVoiceWiring.js';
import { tYinK2Copy } from '../core/yinDailySceneSpeech.js';
import { getLocale, setLocale } from '../locales/i18n.js';

// Deliberately stricter than the production observer filters: every DOM write,
// including writes of an unchanged value, is delivered back to each observer.
function createFeedbackDom() {
  const observers = [];
  const writes = [];
  let loopDetected = false;
  const hardLimit = 20;

  class FeedbackObserver {
    constructor(callback) {
      this.callback = callback;
      this.records = [];
      this.root = null;
      this.calls = 0;
      observers.push(this);
    }
    observe(root) {
      this.root = root;
    }
    takeRecords() {
      const out = this.records;
      this.records = [];
      return out;
    }
    disconnect() {
      this.root = null;
      this.records = [];
    }
    deliver() {
      if (!this.root || this.records.length === 0) return false;
      const records = this.takeRecords();
      this.calls += 1;
      this.callback(records, this);
      return true;
    }
  }

  const contains = (root, node) => {
    let cur = node;
    while (cur) {
      if (cur === root) return true;
      cur = cur.parentNode;
    }
    return false;
  };

  const record = (target, type, extra = {}) => {
    const mutation = {
      type,
      target,
      attributeName: null,
      addedNodes: [],
      removedNodes: [],
      ...extra
    };
    writes.push(mutation);
    for (const observer of observers) {
      if (observer.root && contains(observer.root, target)) {
        observer.records.push(mutation);
      }
    }
  };

  function createElement(tag) {
    const attrs = new Map();
    let text = '';
    const el = {
      tagName: tag.toUpperCase(),
      id: '',
      children: [],
      parentNode: null,
      listeners: new Map(),
      get hidden() {
        return attrs.has('hidden');
      },
      set hidden(value) {
        if (value) el.setAttribute('hidden', '');
        else el.removeAttribute('hidden');
      },
      get className() {
        return attrs.get('class') ?? '';
      },
      set className(value) {
        el.setAttribute('class', value);
      },
      get type() {
        return attrs.get('type') ?? '';
      },
      set type(value) {
        el.setAttribute('type', value);
      },
      get textContent() {
        return text + el.children.map((child) => child.textContent).join('');
      },
      set textContent(value) {
        for (const child of el.children) child.parentNode = null;
        el.children.length = 0;
        text = value == null ? '' : String(value);
        record(el, 'childList');
      },
      get innerHTML() {
        return el.textContent;
      },
      set innerHTML(value) {
        el.textContent = value;
      },
      setAttribute(name, value) {
        attrs.set(name, String(value));
        record(el, 'attributes', { attributeName: name });
      },
      removeAttribute(name) {
        attrs.delete(name);
        record(el, 'attributes', { attributeName: name });
      },
      getAttribute(name) {
        return attrs.has(name) ? attrs.get(name) : null;
      },
      insertBefore(node, ref = null) {
        if (node.parentNode) node.remove();
        const index = ref ? el.children.indexOf(ref) : -1;
        if (index >= 0) el.children.splice(index, 0, node);
        else el.children.push(node);
        node.parentNode = el;
        record(el, 'childList', { addedNodes: [node] });
        return node;
      },
      appendChild(node) {
        return el.insertBefore(node, null);
      },
      replaceChildren(...nodes) {
        for (const child of [...el.children]) child.remove();
        for (const node of nodes) el.appendChild(node);
      },
      remove() {
        const parent = el.parentNode;
        if (!parent) return;
        parent.children.splice(parent.children.indexOf(el), 1);
        el.parentNode = null;
        record(parent, 'childList', { removedNodes: [el] });
      },
      get firstChild() {
        return el.children[0] ?? null;
      },
      get isConnected() {
        return contains(body, el) || contains(head, el);
      },
      matches(selector) {
        if (selector.startsWith('.')) return el.classList.contains(selector.slice(1));
        const m = selector.match(/^\[data-testid="([^"]+)"\]$/);
        if (m) return el.getAttribute('data-testid') === m[1];
        throw new Error('Unsupported selector: ' + selector);
      },
      querySelectorAll(selector) {
        const out = [];
        const walk = (node) => {
          for (const child of node.children) {
            if (child.matches(selector)) out.push(child);
            walk(child);
          }
        };
        walk(el);
        return out;
      },
      querySelector(selector) {
        return el.querySelectorAll(selector)[0] ?? null;
      },
      addEventListener(type, fn) {
        if (!el.listeners.has(type)) el.listeners.set(type, []);
        el.listeners.get(type).push(fn);
      },
      click() {
        for (const fn of el.listeners.get('click') ?? []) {
          fn({ preventDefault() {}, stopPropagation() {} });
        }
      }
    };
    el.dataset = new Proxy(
      {},
      {
        get(_target, key) {
          return el.getAttribute('data-' + String(key));
        },
        set(_target, key, value) {
          el.setAttribute('data-' + String(key), value);
          return true;
        }
      }
    );
    el.style = new Proxy(
      {},
      {
        set(target, key, value) {
          target[key] = value;
          record(el, 'attributes', { attributeName: 'style' });
          return true;
        }
      }
    );
    const setClasses = (values) => el.setAttribute('class', [...new Set(values)].join(' '));
    el.classList = {
      contains(name) {
        return el.className.split(/\s+/).filter(Boolean).includes(name);
      },
      add(name) {
        setClasses([...el.className.split(/\s+/).filter(Boolean), name]);
      },
      remove(name) {
        setClasses(el.className.split(/\s+/).filter((n) => n && n !== name));
      }
    };
    return el;
  }

  const head = createElement('head');
  const body = createElement('body');
  const findId = (node, id) => {
    if (node.id === id) return node;
    for (const child of node.children) {
      const hit = findId(child, id);
      if (hit) return hit;
    }
    return null;
  };
  const document = {
    head,
    body,
    createElement,
    getElementById(id) {
      return findId(head, id) ?? findId(body, id);
    },
    querySelectorAll(selector) {
      return body.querySelectorAll(selector);
    }
  };

  function addCard() {
    const card = createElement('div');
    card.id = 'daily-zen-quote-card';
    card.className = 'is-visible';
    const quote = createElement('p');
    quote.dataset.testid = 'daily-zen-quote-text';
    quote.textContent = 'One quiet breath.';
    const actions = createElement('div');
    actions.className = 'daily-zen-quote-card__actions';
    card.appendChild(quote);
    card.appendChild(actions);
    body.appendChild(card);
    return { card, actions };
  }

  function flush() {
    const before = observers.map((o) => o.calls);
    let deliveries = 0;
    while (observers.some((o) => o.root && o.records.length > 0)) {
      for (const observer of observers) {
        if (deliveries >= hardLimit) {
          loopDetected = true;
          observer.records = [];
          continue;
        }
        if (observer.deliver()) deliveries += 1;
      }
      if (loopDetected) {
        for (const observer of observers) observer.records = [];
        break;
      }
    }
    assert.equal(loopDetected, false, 'MutationObserver feedback must converge');
    return observers.map((o, i) => o.calls - before[i]);
  }

  return { document, FeedbackObserver, observers, writes, addCard, flush };
}

function withWiring(fn, { lateCard = false } = {}) {
  const previousLocale = getLocale();
  setLocale('en', { persist: false });
  const env = createFeedbackDom();
  let cards = lateCard ? null : env.addCard();
  let reading = false;
  const events = [];
  const voice = {
    isDailyQuoteReading: () => reading,
    toggleDailyQuote(text) {
      reading = !reading;
      events.push(['toggle', text]);
      return reading ? 'started' : 'stopped';
    },
    stop(scene) {
      events.push(['stop', scene]);
      if (!scene || scene === 'zen') reading = false;
    },
    speakMonthlyReviewOpened() {
      events.push(['monthly']);
    }
  };
  const coinPanel = { open: false };
  const win = {
    __practiceImprintCard: {},
    __focusCoins: {},
    __yinCoinPanel: { isOpen: () => coinPanel.open }
  };
  const wiring = installYinDailySceneVoiceWiring({
    document: /** @type {any} */ (env.document),
    window: /** @type {any} */ (win),
    voice: /** @type {any} */ (voice),
    MutationObserver: env.FeedbackObserver,
    microRitualPrototype: {}
  });
  try {
    fn({
      env,
      wiring,
      voice,
      events,
      coinPanel,
      get cards() {
        return cards;
      },
      addCard() {
        cards = env.addCard();
        return cards;
      },
      finishReading() {
        reading = false;
      }
    });
  } finally {
    wiring?.destroy();
    setLocale(previousLocale, { persist: false });
  }
}

function assertButton(button, locale, reading) {
  assert.ok(button);
  assert.equal(
    button.textContent,
    tYinK2Copy(reading ? 'YIN_K2_ZEN_STOP' : 'YIN_K2_ZEN_LISTEN', locale)
  );
  assert.equal(
    button.getAttribute('aria-label'),
    tYinK2Copy(reading ? 'YIN_K2_ZEN_STOP_ARIA' : 'YIN_K2_ZEN_LISTEN_ARIA', locale)
  );
  assert.equal(button.getAttribute('aria-pressed'), reading ? 'true' : 'false');
}

describe('T127-K2 daily voice wiring MutationObserver feedback', () => {
  it('converges after insertion and does not rewrite an unchanged Listen to Yin button', () => {
    withWiring(({ env, wiring }) => {
      const initial = env.flush();
      assert.ok(initial.every((n) => n <= 2), JSON.stringify(initial));
      const button = wiring.zenButton();
      assertButton(button, 'en', false);

      for (let i = 0; i < 3; i += 1) {
        const marker = env.document.createElement('span');
        env.document.body.appendChild(marker);
        const before = env.writes.length;
        const counts = env.flush();
        assert.ok(counts[0] >= 1 && counts[0] <= 2, JSON.stringify(counts));
        assert.ok(counts.every((n) => n <= 2), JSON.stringify(counts));
        assert.equal(env.writes.length, before, 'unchanged sync must not write to the DOM');
        assert.equal(wiring.zenButton(), button);
      }

      // Direct synchronization is idempotent too.
      const before = env.writes.length;
      wiring.sync();
      wiring.sync();
      assert.equal(env.writes.length, before);
      assert.deepEqual(env.flush(), [0, 0]);
    });
  });

  it('attaches to a late card and recreates a removed button without duplicating it', () => {
    withWiring(
      ({ env, wiring, addCard }) => {
        assert.equal(wiring.zenButton(), null);
        const { card, actions } = addCard();
        const counts = env.flush();
        assert.ok(counts[0] >= 1 && counts.every((n) => n <= 2), JSON.stringify(counts));
        const first = wiring.zenButton();
        assertButton(first, 'en', false);

        first.remove();
        const recreated = env.flush();
        assert.ok(recreated.every((n) => n <= 2), JSON.stringify(recreated));
        const second = wiring.zenButton();
        assert.notEqual(second, first);
        assert.equal(second.parentNode, actions);
        assertButton(second, 'en', false);

        card.remove();
        addCard();
        env.flush();
        assert.equal(
          env.document.querySelectorAll('[data-testid="daily-zen-quote-yin-listen"]').length,
          1
        );
        assertButton(wiring.zenButton(), 'en', false);
      },
      { lateCard: true }
    );
  });

  it('updates listening state, locale and externally altered button content', () => {
    withWiring(({ env, wiring, events, finishReading, cards }) => {
      env.flush();
      const button = wiring.zenButton();

      button.click();
      assertButton(button, 'en', true);
      assert.deepEqual(events[0], ['toggle', 'One quiet breath.']);
      assert.ok(env.flush().every((n) => n <= 2));

      for (const locale of ['ja', 'en']) {
        setLocale(locale, { persist: false });
        assertButton(button, locale, false);
        assert.ok(env.flush().every((n) => n <= 2));
      }

      setLocale('ja', { persist: false });
      button.click();
      assertButton(button, 'ja', true);
      finishReading();
      env.document.body.setAttribute('class', 'changed');
      assert.ok(env.flush().every((n) => n <= 2));
      assertButton(button, 'ja', false);

      // Mixed batch: an external change alongside a change inside the button.
      button.textContent = 'outdated';
      button.setAttribute('aria-label', 'outdated');
      button.removeAttribute('aria-pressed');
      env.document.body.setAttribute('class', 'changed-again');
      assert.ok(env.flush().every((n) => n <= 2));
      assertButton(button, 'ja', false);

      button.click();
      assertButton(button, 'ja', true);
      cards.card.hidden = true;
      assert.ok(env.flush().every((n) => n <= 2));
      assert.ok(events.some((e) => e[0] === 'stop' && e[1] === 'zen'));
      assertButton(button, 'ja', false);
    });
  });

  it('still reacts to monthly, collection and coin panel visibility changes', () => {
    withWiring(({ env, events, coinPanel }) => {
      env.flush();
      const monthly = env.document.createElement('section');
      monthly.dataset.testid = 'inner-mirror-monthly-panel';
      monthly.hidden = true;
      const imprint = env.document.createElement('section');
      imprint.id = 'practice-imprint-card';
      imprint.hidden = true;
      env.document.body.appendChild(monthly);
      env.document.body.appendChild(imprint);
      env.flush();
      assert.equal(events.filter((e) => e[0] === 'monthly').length, 0);

      monthly.hidden = false;
      imprint.hidden = false;
      coinPanel.open = true;
      env.flush();
      assert.equal(events.filter((e) => e[0] === 'monthly').length, 1);

      monthly.hidden = true;
      imprint.hidden = true;
      env.document.body.setAttribute('aria-expanded', 'false');
      env.flush();
      assert.ok(events.some((e) => e[0] === 'stop' && e[1] === 'monthly'));
      assert.ok(events.some((e) => e[0] === 'stop' && e[1] === 'collection'));

      const stopsBefore = events.filter((e) => e[0] === 'stop' && e[1] === 'collection').length;
      coinPanel.open = false;
      env.document.body.setAttribute('class', 'coin-panel-closed');
      env.flush();
      assert.equal(
        events.filter((e) => e[0] === 'stop' && e[1] === 'collection').length,
        stopsBefore + 1
      );

      monthly.hidden = false;
      env.flush();
      assert.equal(events.filter((e) => e[0] === 'monthly').length, 2);
    });
  });
});
