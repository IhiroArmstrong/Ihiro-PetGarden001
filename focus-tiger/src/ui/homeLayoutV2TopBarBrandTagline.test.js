/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Homepage top bar brand tagline beside "Samatia":
 * subtle single-line copy, hidden below 1100px, repainted on locale switch,
 * and living inside the top bar so it fades with it (T120 idle recede).
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, it } from 'node:test';
import { getLocale, setLocale, t } from '../locales/i18n.js';
import { mergeLocalePack } from '../locales/mergeLocaleSlices.js';
import slice from '../locales/slices/home-topbar-brand-tagline.json' with { type: 'json' };
import { syncHomeLayoutV2TopBar } from './homeLayoutV2TopBar.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'homeLayoutV2TopBar.js'), 'utf8');
const localesDir = join(here, '..', 'locales');

const EXPECTED = {
  en: 'Calm Mind. Clear Thinking. Better Creation.',
  ja: '静かな心。澄んだ思考。よりよい創造。',
  zh: '心静。思明。更好的创造。'
};

function matches(node, sel) {
  if (sel.startsWith('[data-testid="') && sel.endsWith('"]')) {
    return node.dataset.testid === sel.slice('[data-testid="'.length, -2);
  }
  if (sel.startsWith('.')) {
    return node.className.split(/\s+/).includes(sel.slice(1));
  }
  return false;
}

function walk(node, sel, acc) {
  if (matches(node, sel)) acc.push(node);
  for (const child of node.children) walk(child, sel, acc);
  return acc;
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
  node.querySelector = (sel) => walk(node, sel, [])[0] ?? null;
  node.querySelectorAll = (sel) => walk(node, sel, []);
  return node;
}

function collect(node, acc = []) {
  for (const child of node.children) {
    acc.push(child);
    collect(child, acc);
  }
  return acc;
}

function installDom() {
  const body = makeElement('body');
  const head = makeElement('head');
  const document = {
    body,
    head,
    createElement: (tag) => makeElement(tag),
    getElementById(id) {
      for (const node of [body, head, ...collect(body), ...collect(head)]) {
        if (node.id === id) return node;
      }
      return null;
    },
    addEventListener() {},
    querySelector: (sel) => body.querySelector(sel),
    querySelectorAll: (sel) => body.querySelectorAll(sel)
  };
  globalThis.document = document;
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => {}
  };
  return document;
}

const originalLocale = getLocale();

afterEach(() => {
  setLocale(originalLocale, { persist: false });
  syncHomeLayoutV2TopBar(false);
  delete globalThis.document;
});

describe('home top bar brand tagline copy', () => {
  it('ships the approved EN / JA / ZH copy in its own slice', () => {
    for (const locale of ['en', 'ja', 'zh']) {
      assert.equal(slice[locale].HOME_TOPBAR_BRAND_TAGLINE, EXPECTED[locale], locale);
    }
  });

  it('resolves the approved copy from the merged locale pack', () => {
    const bases = {
      en: JSON.parse(readFileSync(join(localesDir, 'en.json'), 'utf8')),
      zh: JSON.parse(readFileSync(join(localesDir, 'zh.json'), 'utf8')),
      ja: JSON.parse(readFileSync(join(localesDir, 'ja.json'), 'utf8'))
    };
    const { dictionaries, errors } = mergeLocalePack(bases, [
      { filename: 'home-topbar-brand-tagline.json', data: slice }
    ]);
    assert.equal(errors.length, 0, errors.join('; '));
    for (const locale of ['en', 'ja', 'zh']) {
      assert.equal(dictionaries[locale].HOME_TOPBAR_BRAND_TAGLINE, EXPECTED[locale], locale);
    }
  });
});

describe('home top bar brand tagline rendering', () => {
  it('renders a divider and the tagline as siblings right after the Samatia wordmark', () => {
    setLocale('en', { persist: false });
    const document = installDom();
    syncHomeLayoutV2TopBar(true);
    const bar = document.getElementById('ft-home-v2-skeleton-topbar');
    const brand = bar.querySelector('.ft-home-v2-topbar__brand');
    const classes = brand.children.map((child) => child.className);
    assert.deepEqual(classes, [
      'ft-home-v2-topbar__logo',
      'ft-home-v2-topbar__wordmark',
      'ft-home-v2-topbar__brand-divider',
      'ft-home-v2-topbar__brand-tagline'
    ]);
    const word = brand.querySelector('.ft-home-v2-topbar__wordmark');
    assert.equal(word.textContent, t('APP_TITLE'));
    assert.doesNotMatch(word.textContent, /quiet space/);
    const divider = brand.querySelector('.ft-home-v2-topbar__brand-divider');
    assert.equal(divider.getAttribute('aria-hidden'), 'true');
    const tagline = brand.querySelector('.ft-home-v2-topbar__brand-tagline');
    assert.equal(tagline.textContent, EXPECTED.en);
    // Lives inside the top bar header, so the T120 recede on the header fades it too.
    assert.equal(tagline.parentElement.parentElement, bar);
    assert.equal(bar.tagName, 'header');
  });

  it('repaints the tagline when the locale switches', () => {
    setLocale('en', { persist: false });
    const document = installDom();
    syncHomeLayoutV2TopBar(true);
    const bar = document.getElementById('ft-home-v2-skeleton-topbar');
    const tagline = bar.querySelector('.ft-home-v2-topbar__brand-tagline');
    const word = bar.querySelector('.ft-home-v2-topbar__wordmark');
    assert.equal(tagline.textContent, EXPECTED.en);
    // zh stays a draft locale (not switchable in the shipped UI); its copy is
    // checked against the merged pack above.
    for (const locale of ['ja', 'en', 'ja', 'en']) {
      setLocale(locale, { persist: false });
      assert.equal(tagline.textContent, EXPECTED[locale], locale);
      assert.equal(word.textContent, t('APP_TITLE'), locale);
    }
  });
});

describe('home top bar brand tagline styles', () => {
  const block = (selector) => {
    const start = src.indexOf(selector + ' {');
    assert.ok(start >= 0, selector);
    return src.slice(start, src.indexOf('}', start));
  };

  it('uses subtle 12.5px regular muted ink, no box, and never wraps', () => {
    const tagline = block('body.ft-home-layout-v2 .ft-home-v2-topbar__brand-tagline');
    assert.match(tagline, /font-size: 12\.5px;/);
    assert.match(tagline, /font-weight: 400;/);
    assert.match(tagline, /color: rgba\(44, 31, 20, 0\.56\);/);
    assert.match(tagline, /white-space: nowrap;/);
    assert.match(tagline, /line-height: 1\.2;/);
    assert.match(tagline, /background: none;/);
    assert.match(tagline, /border: 0;/);
    assert.doesNotMatch(tagline, /font-weight: [5-9]\d\d/);
    const divider = block('body.ft-home-layout-v2 .ft-home-v2-topbar__brand-divider');
    assert.match(divider, /width: 1px;/);
    assert.match(divider, /background: rgba\(44, 31, 20, 0\.18\);/);
    assert.match(divider, /flex-shrink: 0;/);
  });

  it('hides the divider and tagline below 1100px', () => {
    const media = src.indexOf('@media (max-width: 1099px)');
    assert.ok(media >= 0);
    const body = src.slice(media, src.indexOf('}\n    }', media));
    assert.match(body, /\.ft-home-v2-topbar__brand-divider,/);
    assert.match(body, /\.ft-home-v2-topbar__brand-tagline \{\s*display: none;/);
  });

  it('does not add its own fade logic; the tagline inherits the top bar recede', () => {
    assert.doesNotMatch(src, /brand-tagline[^\n]*opacity/);
    const recede = readFileSync(join(here, '..', 'styles', 'home-idle-recede.css'), 'utf8');
    assert.match(recede, /ft-home-idle-receded #ft-home-v2-skeleton-topbar/);
  });
});
