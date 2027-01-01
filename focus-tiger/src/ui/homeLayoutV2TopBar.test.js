/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { t } from '../locales/i18n.js';
import {
  setHomeLayoutV2TopBarHandlers,
  syncHomeLayoutV2TopBar
} from './homeLayoutV2TopBar.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'homeLayoutV2TopBar.js'), 'utf8');

describe('home layout v2 top bar source', () => {
  it('starts collapsed and does not remember the expand state', () => {
    assert.match(src, /if \(created\) expanded = false/);
    assert.doesNotMatch(src, /setItem|getItem/);
    assert.doesNotMatch(src, /HOME_V2_TOPBAR_EXPANDED_STORAGE_KEY/);
  });

  it('keeps a 32px compact chip height and does not park the expand group in document flow', () => {
    assert.match(src, /HOME_V2_TOPBAR_CHIP_HEIGHT_PX = 32/);
    assert.match(src, /min-height: \$\{HOME_V2_TOPBAR_CHIP_HEIGHT_PX\}px/);
    assert.match(src, /\.ft-home-v2-topbar__tools \{[\s\S]*position: absolute/);
    assert.match(src, /right: max\(12px, env\(safe-area-inset-right, 0px\)\)/);
  });

  it('orders the expand group then the resident group from Brief §1.3', () => {
    const expand = src.indexOf(
      'appendNodes(expandGroup, compassBtn, favBtn, langBtn, supportSlot, notifSlot)'
    );
    const resident = src.indexOf(
      'appendNodes(persistGroup, hintHelpBtn, voiceOsBtn, searchBtn, signInBtn, soundBtn, settingsBtn, menuSlot)'
    );
    const tools = src.indexOf(
      'appendNodes(tools, expandGroup, toggle, persistGroup)'
    );
    assert.ok(expand > 0 && resident > expand && tools > resident);
  });

  it('lifts ui-overlay above v2 side columns while Messages is open', () => {
    assert.match(src, /ft-home-v2-inbox-open/);
    assert.match(src, /#ui-overlay/);
    assert.match(src, /Z\.PANEL/);
  });

  it('hides duplicate Sign in from wide menu when v2 is on', () => {
    assert.match(src, /ft-wide-more__sign-in-pin/);
    assert.match(src, /idle-account-email-restore/);
  });

  it('routes Sign in through the wide menu account proxy', () => {
    assert.match(src, /const wide = wideStores\(\)/);
    assert.match(src, /wide\.proxyMenuItem\('account'\)/);
    assert.doesNotMatch(src, /getHomeLayoutV2Phase2IdleStores\(\)\?\.proxyMenuItem/);
  });

  it('opens the menu Sound path and the preferences catalog, with a gear icon', () => {
    assert.match(src, /wideStores\(\)\?\.proxyMenuItem\?\.\('sound'\)/);
    assert.match(src, /openPreferencesCatalog/);
    assert.match(src, /ft-home-v2-topbar-support/);
    assert.doesNotMatch(src, /supportSlot\.appendChild\(fab\)/);
    assert.match(src, /class="ft-home-v2-topbar__gear"/);
    assert.doesNotMatch(src, /ambient-soundscape__fab'\)/);
    assert.doesNotMatch(src, /appendChild\(soundBtn\)/);
  });

  it('repaints Sign in on same-tab practice account changes', () => {
    assert.match(src, /PRACTICE_ACCOUNT_CHANGED_EVENT/);
    assert.match(src, /focus-tiger:practice-account-changed/);
    assert.match(src, /export function notifyPracticeAccountChanged/);
    assert.match(
      src,
      /addEventListener\?\.\(PRACTICE_ACCOUNT_CHANGED_EVENT,/
    );
  });

    it('shows the unread dot on the toggle only while collapsed', () => {
    assert.match(
      src,
      /:not\(\.ft-home-v2-topbar-expanded\) \.ft-home-v2-topbar__toggle\.is-unread::after/
    );
    assert.match(src, /#ft-home-v2-topbar-notif-slot \.ft-in-app-notifications-dot/);
  });
});

function matches(node, sel) {
  if (sel.startsWith('[data-testid="') && sel.endsWith('"]')) {
    return node.dataset.testid === sel.slice('[data-testid="'.length, -2);
  }
  if (sel.startsWith('.')) {
    return node.className.split(/\s+/).includes(sel.slice(1));
  }
  if (sel === '[role="dialog"]') return node.attributes.role === 'dialog';
  return false;
}

function walk(node, sel, acc) {
  if (matches(node, sel)) acc.push(node);
  for (const child of node.children) walk(child, sel, acc);
}

function makeElement(tag) {
  const node = {
    tagName: tag,
    id: '',
    className: '',
    hidden: false,
    textContent: '',
    innerHTML: '',
    dataset: {},
    children: [],
    parentElement: null,
    attributes: {},
    listeners: {}
  };
  const classSet = () => new Set(node.className.split(/\s+/).filter(Boolean));
  const writeClass = (set) => {
    node.className = [...set].join(' ');
  };
  node.classList = {
    add(name) {
      const set = classSet();
      set.add(name);
      writeClass(set);
    },
    remove(name) {
      const set = classSet();
      set.delete(name);
      writeClass(set);
    },
    toggle(name, force) {
      const has = classSet().has(name);
      const on = force === undefined ? !has : Boolean(force);
      if (on) node.classList.add(name);
      else node.classList.remove(name);
      return on;
    },
    contains(name) {
      return classSet().has(name);
    }
  };
  node.setAttribute = (key, value) => {
    node.attributes[key] = String(value);
  };
  node.getAttribute = (key) =>
    Object.prototype.hasOwnProperty.call(node.attributes, key)
      ? node.attributes[key]
      : null;
  node.append = (...kids) => {
    for (const kid of kids) {
      kid.parentElement = node;
      node.children.push(kid);
    }
  };
  node.appendChild = (kid) => {
    node.append(kid);
    return kid;
  };
  node.addEventListener = (type, fn) => {
    (node.listeners[type] ||= []).push(fn);
  };
  node.remove = () => {
    const parent = node.parentElement;
    if (!parent) return;
    parent.children = parent.children.filter((child) => child !== node);
    node.parentElement = null;
  };
  node.querySelector = (sel) => {
    const acc = [];
    for (const child of node.children) walk(child, sel, acc);
    return acc[0] ?? null;
  };
  node.querySelectorAll = (sel) => {
    const acc = [];
    for (const child of node.children) walk(child, sel, acc);
    return acc;
  };
  return node;
}

describe('home layout v2 top bar behavior', () => {
  it('collapses by default, keeps keyboard and account, and routes existing entries', () => {
    const store = new Map([
      ['focus-tiger.home-v2-topbar-expanded.v1', '1']
    ]);
    globalThis.localStorage = {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value))
    };
    const byId = new Map();
    const body = makeElement('body');
    const head = makeElement('head');
    const keyListeners = [];
    const document = {
      body,
      head,
      createElement: (tag) => makeElement(tag),
      getElementById(id) {
        return byId.get(id) ?? null;
      },
      addEventListener(type, fn) {
        if (type === 'keydown') keyListeners.push(fn);
      },
      querySelector(sel) {
        return body.querySelector(sel);
      },
      querySelectorAll(sel) {
        return body.querySelectorAll(sel);
      }
    };
    const realGet = document.getElementById.bind(document);
    document.getElementById = (id) => {
      const acc = [];
      walk(body, '', acc);
      walk(head, '', acc);
      for (const node of [body, head, ...collect(body), ...collect(head)]) {
        if (node.id === id) return node;
      }
      return realGet(id);
    };
    globalThis.document = document;

    const notif = makeElement('button');
    notif.id = 'ft-in-app-notifications-btn';
    const dot = makeElement('span');
    dot.className = 'ft-in-app-notifications-dot';
    notif.append(dot);
    body.append(notif);

    const calls = { favorites: 0, sound: 0, settings: 0, signIn: 0, language: 0 };
    setHomeLayoutV2TopBarHandlers({
      onFavorites: () => {
        calls.favorites += 1;
      },
      onSound: () => {
        calls.sound += 1;
      },
      onSettings: () => {
        calls.settings += 1;
      },
      onSignIn: () => {
        calls.signIn += 1;
      },
      onLanguage: () => {
        calls.language += 1;
      }
    });

    syncHomeLayoutV2TopBar(true);
    const bar = document.getElementById('ft-home-v2-skeleton-topbar');
    const group = bar.querySelector('[data-testid="ft-home-v2-topbar-expand-group"]');
    const toggle = bar.querySelector('[data-testid="ft-home-v2-topbar-toggle"]');
    assert.equal(group.hidden, true);
    assert.equal(toggle.textContent, '‹');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(body.classList.contains('ft-home-v2-topbar-expanded'), false);
    assert.equal(toggle.classList.contains('is-unread'), true);
    assert.equal(store.get('focus-tiger.home-v2-topbar-expanded.v1'), '1');

    const expandIds = group.children.map((child) => child.dataset.testid);
    assert.deepEqual(expandIds, [
      'ft-home-v2-topbar-help-center',
      'ft-home-v2-topbar-favorites',
      'ft-home-v2-topbar-language',
      'ft-home-v2-topbar-support-slot',
      'ft-home-v2-topbar-notif-slot'
    ]);
    const persist = bar.querySelector('[data-testid="ft-home-v2-topbar-persist-group"]');
    assert.deepEqual(
      persist.children.map((child) => child.dataset.testid),
      [
        'ft-home-v2-topbar-hint-help',
        'ft-home-v2-topbar-voice-os',
        'ft-home-v2-topbar-search',
        'ft-home-v2-topbar-sign-in',
        'ft-home-v2-topbar-sound',
        'ft-home-v2-topbar-settings',
        'ft-home-v2-topbar-menu-slot'
      ]
    );

    const signIn = bar.querySelector('[data-testid="ft-home-v2-topbar-sign-in"]');
    const sound = bar.querySelector('[data-testid="ft-home-v2-topbar-sound"]');
    const settings = bar.querySelector('[data-testid="ft-home-v2-topbar-settings"]');
    const favorites = bar.querySelector('[data-testid="ft-home-v2-topbar-favorites"]');
    const language = bar.querySelector('[data-testid="ft-home-v2-topbar-language"]');
    const hintHelp = bar.querySelector('[data-testid="ft-home-v2-topbar-hint-help"]');
    const helpCenter = bar.querySelector('[data-testid="ft-home-v2-topbar-help-center"]');
    assert.equal(signIn.getAttribute('aria-label'), t('HOME_V2_TOPBAR_SIGN_IN'));
    assert.equal(sound.getAttribute('aria-label'), t('SOUND_MENU_LABEL'));
    assert.equal(settings.getAttribute('aria-label'), t('HOME_V2_TOPBAR_SETTINGS'));
    assert.equal(favorites.getAttribute('aria-label'), t('MENU_GROUP_MY_FAVORITES'));
    assert.equal(language.getAttribute('aria-label'), t('HOME_V2_TOPBAR_LANGUAGE'));
    assert.equal(hintHelp.getAttribute('aria-label'), t('HINT_HELP_ARIA'));
    assert.equal(helpCenter.getAttribute('aria-label'), t('HELP_CENTER_BESIDE_ARIA'));
    const voiceOs = bar.querySelector('[data-testid="ft-home-v2-topbar-voice-os"]');
    assert.equal(voiceOs.getAttribute('aria-label'), t('VOICE_OS_TOPBAR_BTN_ARIA'));
    assert.equal(toggle.getAttribute('aria-label'), t('HOME_V2_TOPBAR_EXPAND'));
    assert.match(settings.innerHTML, /ft-home-v2-topbar__gear/);
    assert.match(
      language.querySelector('.ft-home-v2-topbar__globe-wrap').innerHTML,
      /ft-home-v2-topbar__globe/
    );

    for (const fn of toggle.listeners.click) fn({});
    assert.equal(group.hidden, false);
    assert.equal(toggle.textContent, '›');
    assert.equal(body.classList.contains('ft-home-v2-topbar-expanded'), true);
    assert.equal(notif.parentElement.id, 'ft-home-v2-topbar-notif-slot');

    for (const fn of keyListeners) fn({ key: 'Escape', preventDefault() {} });
    assert.equal(group.hidden, true);
    assert.equal(toggle.textContent, '‹');

    for (const fn of favorites.listeners.click) fn({});
    for (const fn of sound.listeners.click) fn({});
    for (const fn of settings.listeners.click) fn({});
    for (const fn of signIn.listeners.click) fn({});
    for (const fn of language.listeners.click) fn({});
    assert.deepEqual(calls, {
      favorites: 1,
      sound: 1,
      settings: 1,
      signIn: 1,
      language: 1
    });

    store.set(
      'focus-tiger.practice-backup.v1',
      JSON.stringify({
        enabled: true,
        email: 'sam@gmail.com',
        deviceToken: 'tok',
        consentedAt: '2026-01-01T00:00:00.000Z'
      })
    );
    syncHomeLayoutV2TopBar(true);
    const signedIn = bar.querySelector('[data-testid="ft-home-v2-topbar-sign-in"]');
    assert.equal(signedIn.getAttribute('aria-label'), 's•••@gmail.com');
    assert.equal(signedIn.querySelector('.ft-home-v2-topbar__avatar').textContent, 'S');
    assert.equal(group.hidden, true);
  });
});

function collect(node, acc = []) {
  for (const child of node.children) {
    acc.push(child);
    collect(child, acc);
  }
  return acc;
}


describe('SC-09 top bar always-visible Search icon button', () => {
  it('mounts ft-home-v2-topbar-search in default-visible persistGroup with tooltip and focuses Voice OS input on click', () => {
    const prevDoc = globalThis.document;
    const prevWin = globalThis.window;
    const prevStorage = globalThis.localStorage;
    const byId = new Map();
    const body = makeElement('body');
    const head = makeElement('head');
    body.classList.add('ft-home-layout-v2');
    const doc = {
      body,
      head,
      createElement: (tag) => makeElement(tag),
      getElementById(id) {
        if (byId.has(id)) return byId.get(id);
        const walkId = (n) => {
          if (n.id === id) return n;
          for (const c of n.children || []) {
            const hit = walkId(c);
            if (hit) return hit;
          }
          return null;
        };
        return walkId(body) || walkId(head);
      },
      querySelector: (sel) => body.querySelector(sel),
      querySelectorAll: (sel) => body.querySelectorAll(sel),
      addEventListener() {},
      removeEventListener() {}
    };
    const origAppend = body.append;
    body.append = (...kids) => {
      origAppend(...kids);
      for (const k of kids) if (k?.id) byId.set(k.id, k);
    };
    const origAppendChild = body.appendChild;
    body.appendChild = (kid) => {
      if (kid?.id) byId.set(kid.id, kid);
      return origAppendChild(kid);
    };
    const win = {
      innerWidth: 1440,
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() { return true; },
      matchMedia: () => ({ matches: false })
    };
    globalThis.document = doc;
    globalThis.window = win;
    globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
    try {
      syncHomeLayoutV2TopBar(false);
      syncHomeLayoutV2TopBar(true);
      const bar = doc.getElementById('ft-home-v2-skeleton-topbar');
      const persist = bar.querySelector('[data-testid="ft-home-v2-topbar-persist-group"]');
      const searchBtn = persist.querySelector('[data-testid="ft-home-v2-topbar-search"]');
      assert.ok(searchBtn, 'search button must be in default-visible persistGroup');
      assert.ok(searchBtn.getAttribute('aria-label'), 'search button must have localized aria-label');
      assert.equal(searchBtn.getAttribute('data-tooltip'), t('VOICE_OS_TOPBAR_SEARCH_HINT'));
      const voiceSlice = JSON.parse(readFileSync(new URL('../locales/slices/t162-k2-voice-os-bar.json', import.meta.url), 'utf8'));
      for (const loc of ['en', 'ja', 'zh']) {
        assert.match(voiceSlice[loc].VOICE_OS_TOPBAR_SEARCH_HINT, /⌘K/, loc);
        assert.ok(voiceSlice[loc].VOICE_OS_TOPBAR_SEARCH_ARIA.length > 0, loc);
      }
      for (const fn of searchBtn.listeners.click || []) fn();
      const voiceBar = doc.querySelector('.ft-voice-os-bar');
      assert.ok(voiceBar, 'clicking search button mounts GlobalVoiceOsBarUI');
      assert.equal(voiceBar.hidden, false, 'clicking search button opens Voice OS bar');
      const input = voiceBar.querySelector('[data-testid="ft-voice-os-input"]');
      assert.ok(input, 'Voice OS input exists');
      let focused = 0;
      input.focus = () => { focused += 1; };
      for (const fn of searchBtn.listeners.click || []) fn();
      assert.equal(voiceBar.hidden, false, 'clicking search button again keeps bar open');
      assert.ok(focused >= 1, 'clicking search button focuses the text input');
    } finally {
      syncHomeLayoutV2TopBar(false);
      globalThis.document = prevDoc;
      globalThis.window = prevWin;
      globalThis.localStorage = prevStorage;
    }
  });
});
