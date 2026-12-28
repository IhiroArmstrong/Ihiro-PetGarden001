/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T143: in-app iPhone Companion Waitlist footer entry + marketing-site waitlist strip. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, describe, it } from 'node:test';
import {
  IPHONE_COMPANION_WAITLIST_KEY,
  IPHONE_COMPANION_WAITLIST_URL,
  createIphoneCompanionWaitlistFooter,
  openIphoneCompanionWaitlist
} from './iphoneCompanionWaitlistEntry.js';
import { setLocale, t } from '../locales/i18n.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const slice = JSON.parse(read('../locales/slices/t143-menubar-guide-and-ios-waitlist.json'));
const menuSource = read('./WideIdleMoreMenu.js');
const en = read('../../../marketing-site/index.html');
const ja = read('../../../marketing-site/ja.html');

class El {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.attributes = new Map();
    this.listeners = new Map();
    this.className = '';
    this.textContent = '';
    this.hidden = false;
    this.id = '';
  }
  setAttribute(n, v) {
    this.attributes.set(n, String(v));
  }
  getAttribute(n) {
    return this.attributes.has(n) ? this.attributes.get(n) : null;
  }
  appendChild(n) {
    this.children.push(n);
    return n;
  }
  addEventListener(type, fn) {
    this.listeners.set(type, [...(this.listeners.get(type) || []), fn]);
  }
  click() {
    let prevented = false;
    for (const fn of this.listeners.get('click') || []) fn({ preventDefault: () => (prevented = true) });
    return prevented;
  }
}

const fakeDoc = () => {
  const head = new El('head');
  return { head, body: new El('body'), createElement: (tag) => new El(tag), getElementById: () => null };
};

afterEach(() => {
  try {
    setLocale('en', { persist: false });
  } catch {
    /* ignore */
  }
});

describe('T143 in-app iPhone Companion Waitlist entry', () => {
  it('renders a subtle footer link pointing at the waitlist strip', () => {
    setLocale('en', { persist: false });
    const footer = createIphoneCompanionWaitlistFooter({ doc: fakeDoc(), t });
    assert.ok(footer);
    assert.equal(footer.element.getAttribute('data-testid'), 'iphone-companion-waitlist-entry');
    assert.equal(footer.element.getAttribute('data-proxy'), null);
    const link = footer.element.children[0];
    assert.equal(link.tagName, 'A');
    assert.equal(link.getAttribute('href'), 'https://twinsology.com/#iphone-companion-waitlist');
    assert.equal(link.getAttribute('target'), '_blank');
    assert.equal(link.getAttribute('rel'), 'noopener noreferrer');
    assert.equal(link.textContent, 'iPhone Companion Waitlist');
    assert.equal(IPHONE_COMPANION_WAITLIST_URL, 'https://twinsology.com/#iphone-companion-waitlist');
  });

  it('updates its label for JA and ZH', () => {
    const footer = createIphoneCompanionWaitlistFooter({ doc: fakeDoc(), t });
    const link = footer.element.children[0];
    setLocale('ja', { persist: false });
    footer.refresh();
    assert.equal(link.textContent, slice.ja[IPHONE_COMPANION_WAITLIST_KEY]);
    assert.equal(footer.element.getAttribute('lang'), 'ja');
    // The product UI ships EN / JA; ZH copy is kept in the slice for parity.
    assert.equal(slice.zh[IPHONE_COMPANION_WAITLIST_KEY], 'iPhone 随身伴侣预约');
  });

  it('opens the waitlist URL in a new tab with noopener on click', () => {
    const calls = [];
    const footer = createIphoneCompanionWaitlistFooter({
      doc: fakeDoc(),
      t,
      open: (...args) => calls.push(args)
    });
    const prevented = footer.element.children[0].click();
    assert.equal(prevented, true);
    assert.deepEqual(calls, [[IPHONE_COMPANION_WAITLIST_URL, '_blank', 'noopener,noreferrer']]);
  });

  it('prefers desktop openExternal when available and never throws without an opener', () => {
    const opened = [];
    assert.equal(
      openIphoneCompanionWaitlist({ desktopBridge: { openExternal: async (u) => opened.push(u) } }),
      true
    );
    assert.deepEqual(opened, [IPHONE_COMPANION_WAITLIST_URL]);
    assert.equal(openIphoneCompanionWaitlist({ url: 'javascript:alert(1)', open: () => {} }), false);
    const prev = globalThis.open;
    const prevBridge = globalThis.focusTigerDesktop;
    try {
      delete globalThis.open;
      delete globalThis.focusTigerDesktop;
      assert.equal(openIphoneCompanionWaitlist(), false);
    } finally {
      if (prev !== undefined) globalThis.open = prev;
      if (prevBridge !== undefined) globalThis.focusTigerDesktop = prevBridge;
    }
  });

  it('is mounted in the ⋯ menu outside the data-proxy list', () => {
    assert.match(menuSource, /createIphoneCompanionWaitlistFooter\(\{ doc: document, t \}\)/);
    assert.match(menuSource, /this\.menu\.appendChild\(this\._waitlistFooter\.element\)/);
    assert.doesNotMatch(menuSource, /waitlist[^\n]*data-proxy/);
  });

  it('ships EN / ZH / JA copy free of English religious wording', () => {
    for (const loc of ['en', 'zh', 'ja']) {
      assert.deepEqual(Object.keys(slice[loc]).sort(), Object.keys(slice.en).sort());
    }
    assert.doesNotMatch(Object.values(slice.en).join(' '), /\b(god|pray|prayer|sacred|divine|spirit|soul|zen|buddh|meditat|ritual)/i);
  });
});

describe('T143 marketing-site waitlist strip', () => {
  for (const [label, page] of [
    ['EN', en],
    ['JA', ja]
  ]) {
    it(`${label} page has #iphone-companion-waitlist before the footer with a mailto signup`, () => {
      const start = page.indexOf('<section id="iphone-companion-waitlist"');
      assert.ok(start > 0, 'missing waitlist section');
      const footer = page.indexOf('<footer class="colophon">');
      assert.ok(start < footer, 'waitlist strip should sit just above the footer');
      const block = page.slice(start, page.indexOf('</section>', start));
      assert.match(block, /href="mailto:hello@twinsology\.com\?subject=iPhone%20Companion%20Waitlist"/);
      assert.match(block, /class="cta-secondary"/);
      assert.doesNotMatch(block, /\b(god|pray|prayer|sacred|divine|spirit|soul|zen|buddh|meditat)/i);
    });
  }

  it('keeps the T137 hero positioning line and three pricing tiers intact', () => {
    assert.ok(en.includes('A personal space on your Mac for mental clarity and inner growth.'));
    assert.ok(ja.includes('心の静けさと内面の成長のための、Mac の中のパーソナルスペース。'));
    assert.match(en, /<p class="pricing-price">\$6\.99\/mo &middot; billed monthly<\/p>/);
    assert.match(en, /<p class="pricing-price">\$12\.99\/mo &middot; billed monthly<\/p>/);
    assert.match(en, /<p class="pricing-price">\$99\.99 &middot; one-time<\/p>/);
    assert.match(ja, /<p class="pricing-price">\$6\.99\/月 &middot; 月額<\/p>/);
    assert.match(ja, /<p class="pricing-price">\$12\.99\/月 &middot; 月額<\/p>/);
    assert.equal((en.match(/id="iphone-companion-waitlist"/g) || []).length, 1);
    assert.equal((ja.match(/id="iphone-companion-waitlist"/g) || []).length, 1);
  });
});
