/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T127-K2 thin DOM / instance wiring for the daily light-surprise scenes.
 * Loaded from coldStartSixtySecondStarterBootstrap.js (index.html untouched).
 *
 * Keeps the scene UI files small: the Daily Quiet Line listen button, the
 * breathing lead-in, collection reveals and the monthly review are attached
 * from here instead of growing FocusCoinsPanelUI.js / main.js.
 *
 * - Daily Quiet Line card: adds a "Listen to Yin" toggle; opening never speaks.
 *   Closing the card stops the reading.
 * - Breathing micro-ritual: wraps MicroRitualUI.prototype.startBreath for the
 *   first-two-beats lead-in; leave / hide / complete / dispose stop it.
 * - Collections: wraps window.__practiceImprintCard.open (auto reveal only) and
 *   window.__focusCoins.redeem (collection SKUs); closing the imprint card stops.
 * - Monthly review: observes the monthly panel hidden state; once per open,
 *   collapsing / closing Thought Drop stops.
 */

import { onLocaleChange } from '../locales/i18n.js';
import { MicroRitualUI } from './MicroRitualUI.js';
import { subscribeSystemTtsLifecycle } from '../core/systemTtsBridge.js';
import {
  consumeSixtySecondStarterVoicePending,
  createYinDailySceneVoice,
  isNodeHiddenInTree,
  tYinK2Copy
} from '../core/yinDailySceneSpeech.js';

export const YIN_K2_ZEN_LISTEN_TESTID = 'daily-zen-quote-yin-listen';
const ZEN_CARD_ID = 'daily-zen-quote-card';
const ZEN_STYLE_ID = 'yin-k2-daily-quote-listen-styles';
const MONTHLY_PANEL_TESTID = 'inner-mirror-monthly-panel';
const IMPRINT_CARD_ID = 'practice-imprint-card';

let sharedVoice = null;
export function getSharedYinDailySceneVoice() {
  if (!sharedVoice) sharedVoice = createYinDailySceneVoice();
  return sharedVoice;
}

function injectZenStyles(doc) {
  if (!doc?.head) return null;
  const existingStyle = doc.getElementById?.(ZEN_STYLE_ID);
  if (existingStyle) return existingStyle;
  const style = doc.createElement('style');
  style.id = ZEN_STYLE_ID;
  style.textContent =
    '.daily-zen-quote-card__btn--yin-listen{margin-right:auto;font-weight:500;}';
  doc.head.appendChild(style);
  return style;
}

function isVisible(el) {
  if (!el) return false;
  if (el.isConnected === false) return false;
  return !isNodeHiddenInTree(el);
}

/**
 * @param {{ document?: Document, voice?: ReturnType<typeof createYinDailySceneVoice>, window?: Window }} [opts]
 */
export function installYinDailySceneVoiceWiring(opts = {}) {
  const doc = opts.document ?? globalThis.document;
  const win = opts.window ?? globalThis.window;
  if (!doc || typeof doc.getElementById !== 'function') return null;
  const voice = opts.voice ?? getSharedYinDailySceneVoice();
  const cleanups = [];

  // ---------- Daily Quiet Line: click-to-listen ----------
  /** @type {HTMLButtonElement | null} */
  let zenBtn = null;
  /** @type {WeakSet<object>} */
  const ownNodes = new WeakSet();
  const isOwnNode = (node) => {
    let cur = node;
    while (cur) {
      if (typeof cur === 'object' && ownNodes.has(cur)) return true;
      cur = cur.parentNode ?? cur.parentElement ?? null;
    }
    return false;
  };
  // Ignore only our own rendering. Removal of our button still needs a sync so
  // that it can be recreated; mixed batches still contain external changes.
  const isOwnMutation = (record) => {
    if (!record) return false;
    if (isOwnNode(record.target)) return true;
    if (record.type !== 'childList') return false;
    const added = Array.from(record.addedNodes ?? []);
    const removed = Array.from(record.removedNodes ?? []);
    return (
      added.length > 0 &&
      removed.length === 0 &&
      added.every((node) => typeof node === 'object' && node !== null && ownNodes.has(node))
    );
  };
  const onlyOwnMutations = (records) => {
    if (!records || typeof records.length !== 'number' || records.length === 0) return false;
    return Array.from(records).every(isOwnMutation);
  };
  const refreshZenBtn = () => {
    if (!zenBtn) return;
    const reading = voice.isDailyQuoteReading();
    const text = tYinK2Copy(reading ? 'YIN_K2_ZEN_STOP' : 'YIN_K2_ZEN_LISTEN');
    if (zenBtn.textContent !== text) zenBtn.textContent = text;
    const setAttr = (name, value) => {
      if (typeof zenBtn.getAttribute !== 'function' || zenBtn.getAttribute(name) !== value) {
        zenBtn.setAttribute(name, value);
      }
    };
    setAttr(
      'aria-label',
      tYinK2Copy(reading ? 'YIN_K2_ZEN_STOP_ARIA' : 'YIN_K2_ZEN_LISTEN_ARIA')
    );
    setAttr('aria-pressed', reading ? 'true' : 'false');
  };
  const ensureZenButton = () => {
    const card = doc.getElementById(ZEN_CARD_ID);
    if (!card) return null;
    const existing = card.querySelector?.(`[data-testid="${YIN_K2_ZEN_LISTEN_TESTID}"]`);
    if (existing) {
      zenBtn = existing;
      ownNodes.add(existing);
      return card;
    }
    const actions = card.querySelector?.('.daily-zen-quote-card__actions');
    if (!actions) return card;
    const style = injectZenStyles(doc);
    if (style) ownNodes.add(style);
    const btn = doc.createElement('button');
    ownNodes.add(btn);
    btn.type = 'button';
    btn.className = 'daily-zen-quote-card__btn daily-zen-quote-card__btn--ghost daily-zen-quote-card__btn--yin-listen';
    btn.dataset.testid = YIN_K2_ZEN_LISTEN_TESTID;
    btn.addEventListener('click', (event) => {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      const quote = card.querySelector?.('[data-testid="daily-zen-quote-text"]');
      voice.toggleDailyQuote(quote?.textContent || '');
      refreshZenBtn();
    });
    if (typeof actions.insertBefore === 'function') {
      actions.insertBefore(btn, actions.firstChild ?? null);
    } else {
      actions.appendChild?.(btn);
    }
    zenBtn = btn;
    refreshZenBtn();
    return card;
  };

  let zenWasOpen = false;
  const syncZen = () => {
    const card = ensureZenButton();
    const open = Boolean(card && card.classList?.contains('is-visible') && !card.hidden);
    if (zenWasOpen && !open) voice.stop('zen');
    zenWasOpen = open;
    refreshZenBtn();
  };

  // ---------- Monthly review: once per open ----------
  const monthlyOpenState = new WeakMap();
  let monthlySpokenThisOpen = new WeakMap();
  const syncMonthly = () => {
    const panels = doc.querySelectorAll?.(`[data-testid="${MONTHLY_PANEL_TESTID}"]`) ?? [];
    for (const panel of panels) {
      const open = isVisible(panel);
      const was = monthlyOpenState.get(panel) === true;
      monthlyOpenState.set(panel, open);
      if (open && !was) {
        if (!monthlySpokenThisOpen.get(panel)) {
          monthlySpokenThisOpen.set(panel, true);
          voice.speakMonthlyReviewOpened();
        }
      } else if (!open && was) {
        monthlySpokenThisOpen.set(panel, false);
        voice.stop('monthly');
      }
    }
  };

  // ---------- Collection: imprint card close stops ----------
  let imprintWasOpen = false;
  const syncImprint = () => {
    const card = doc.getElementById(IMPRINT_CARD_ID);
    const open = Boolean(card && isVisible(card));
    if (imprintWasOpen && !open) voice.stop('collection');
    imprintWasOpen = open;
  };

  let syncing = false;
  let syncPending = false;
  const syncAll = () => {
    if (syncing) {
      syncPending = true;
      return;
    }
    syncing = true;
    try {
      // Allow one follow-up pass for a synchronous external change, then stop.
      for (let pass = 0; pass < 2; pass += 1) {
        syncPending = false;
        syncZen();
        syncMonthly();
        syncImprint();
        if (!syncPending) break;
      }
    } catch {
      /* never break the app */
    } finally {
      syncing = false;
      syncPending = false;
    }
  };

  const Observer = opts.MutationObserver ?? globalThis.MutationObserver;
  let observer = null;
  if (typeof Observer === 'function' && doc.body) {
    observer = new Observer((records) => {
      if (onlyOwnMutations(records)) return;
      syncAll();
    });
    observer.observe(doc.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['hidden', 'class', 'aria-expanded']
    });
    cleanups.push(() => observer.disconnect());
  }
  syncAll();

  try {
    // Reading finished on its own: return the toggle label to "Listen to Yin".
    const offLife = subscribeSystemTtsLifecycle((event) => {
      if (event && event.type !== 'speaking') refreshZenBtn();
    });
    if (typeof offLife === 'function') cleanups.push(offLife);
  } catch {
    /* ignore */
  }

  try {
    const off = onLocaleChange(() => {
      voice.stop();
      refreshZenBtn();
    });
    if (typeof off === 'function') cleanups.push(off);
  } catch {
    /* ignore */
  }

  // ---------- Breathing micro-ritual + starter ----------
  const proto = opts.microRitualPrototype ?? MicroRitualUI?.prototype;
  if (proto && !proto.__yinK2BreathVoiceHooked) {
    const wrapStop = (name) => {
      const orig = proto[name];
      if (typeof orig !== 'function') return;
      proto[name] = function (...args) {
        try {
          voice.stop('breath');
          voice.stop('starter');
        } catch {
          /* ignore */
        }
        return orig.apply(this, args);
      };
    };
    const origStart = proto.startBreath;
    if (typeof origStart === 'function') {
      proto.startBreath = function (...args) {
        const result = origStart.apply(this, args);
        try {
          if (this.phase === 'breath') {
            if (consumeSixtySecondStarterVoicePending()) voice.speakStarterWelcome();
            else voice.startBreathLeadIn();
          }
        } catch {
          /* ignore */
        }
        return result;
      };
    }
    wrapStop('leave');
    wrapStop('hide');
    wrapStop('dispose');
    const origComplete = proto._fireComplete;
    if (typeof origComplete === 'function') {
      proto._fireComplete = function (...args) {
        try {
          voice.stop('breath');
          voice.stop('starter');
        } catch {
          /* ignore */
        }
        return origComplete.apply(this, args);
      };
    }
    proto.__yinK2BreathVoiceHooked = true;
  }

  // ---------- Collections: imprint auto-reveal + coin collection redeem ----------
  const wrapped = new WeakSet();
  const wrapInstances = () => {
    const card = win?.__practiceImprintCard;
    if (card && typeof card.open === 'function' && !wrapped.has(card)) {
      wrapped.add(card);
      const origOpen = card.open;
      card.open = function (openOpts = {}) {
        const result = origOpen.call(this, openOpts);
        try {
          if (openOpts?.mode === 'auto' && this.isOpen?.() === true) {
            const id = this.root?.dataset?.catalogId || openOpts?.catalogId;
            if (id) voice.speakCollectionAcquired(`imprint:${id}`);
          }
        } catch {
          /* ignore */
        }
        return result;
      };
      const origClose = card.close;
      if (typeof origClose === 'function') {
        card.close = function (...args) {
          try {
            voice.stop('collection');
          } catch {
            /* ignore */
          }
          return origClose.apply(this, args);
        };
      }
    }
    const coins = win?.__focusCoins;
    if (coins && typeof coins.redeem === 'function' && !wrapped.has(coins)) {
      wrapped.add(coins);
      const origRedeem = coins.redeem;
      coins.redeem = function (skuId, ...rest) {
        const result = origRedeem.call(this, skuId, ...rest);
        try {
          if (result?.ok === true && String(skuId || '').startsWith('collection.')) {
            voice.speakCollectionAcquired(`sku:${skuId}`);
          }
        } catch {
          /* ignore */
        }
        return result;
      };
    }
  };
  wrapInstances();
  // main.js assigns these handles during boot; poll briefly until both exist.
  let tries = 0;
  const poll = () => {
    wrapInstances();
    tries += 1;
    if (tries < 40 && !(win?.__practiceImprintCard && win?.__focusCoins)) {
      setTimeout(poll, 250);
    }
  };
  if (win && !(win.__practiceImprintCard && win.__focusCoins)) setTimeout(poll, 250);

  // Coin panel close stops a collection line.
  let panelWasOpen = false;
  const panelPoll = () => {
    try {
      const open = win?.__yinCoinPanel?.isOpen?.() === true;
      if (panelWasOpen && !open) voice.stop('collection');
      panelWasOpen = open;
    } catch {
      /* ignore */
    }
  };
  let panelObserver = null;
  if (typeof Observer === 'function' && doc.body) {
    panelObserver = new Observer((records) => {
      if (onlyOwnMutations(records)) return;
      panelPoll();
    });
    panelObserver.observe(doc.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    cleanups.push(() => panelObserver.disconnect());
  }

  return {
    voice,
    sync: syncAll,
    zenButton: () => zenBtn,
    destroy() {
      for (const fn of cleanups) {
        try {
          fn();
        } catch {
          /* ignore */
        }
      }
      voice.stop();
    }
  };
}
