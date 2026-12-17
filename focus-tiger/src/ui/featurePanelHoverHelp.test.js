/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FEATURE_PANEL_HOVER_HELP_BTN_CLASS,
  FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS,
  mountFeaturePanelHoverHelp
} from './featurePanelHoverHelp.js';
import {
  FOCUS_CIRCLE_PANEL_HELP_ARTICLE_ID,
  mountFocusCirclePanelHoverHelp,
  registerFocusCirclePanelHoverHelpOpen
} from './focusCirclePanelHoverHelp.js';
import {
  QUIET_TOGETHER_PANEL_HELP_ARTICLE_ID,
  mountQuietTogetherPanelHoverHelp,
  registerQuietTogetherPanelHoverHelpOpen
} from './quietTogetherPanelHoverHelp.js';
import {
  HONESTY_CHECK_IN_PANEL_HELP_ARTICLE_ID,
  mountHonestyCheckInPanelHoverHelp,
  registerHonestyCheckInPanelHoverHelpOpen
} from './honestyCheckInPanelHoverHelp.js';
import {
  CO_PRACTICE_CONTRACT_PANEL_HELP_ARTICLE_ID,
  mountCoPracticeContractPanelHoverHelp,
  registerCoPracticeContractPanelHoverHelpOpen
} from './coPracticeContractPanelHoverHelp.js';
import {
  EMAIL_JOURNEY_RESTORE_PANEL_HELP_ARTICLE_ID,
  mountEmailJourneyRestorePanelHoverHelp,
  registerEmailJourneyRestorePanelHoverHelpOpen
} from './emailJourneyRestorePanelHoverHelp.js';
import {
  CUSTOM_RITUALS_LIBRARY_PANEL_HELP_ARTICLE_ID,
  mountCustomRitualsLibraryPanelHoverHelp,
  registerCustomRitualsLibraryPanelHoverHelpOpen
} from './customRitualsLibraryPanelHoverHelp.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'featurePanelHoverHelp.js'), 'utf8');

/**
 * Minimal DOM so remount can exercise closest / classList.contains.
 * @returns {{ document: Document, host: HTMLElement, title: HTMLElement }}
 */
function makeTodayCardDom() {
  const byId = new Map();

  function matches(node, sel) {
    if (sel.startsWith('.')) {
      return String(node.className || '')
        .split(/\s+/)
        .includes(sel.slice(1));
    }
    const testId = sel.match(/^\[data-testid=([^\]]+)\]$/);
    if (testId) return node.dataset?.testid === testId[1];
    return false;
  }

  function walkAll(root, sel, acc) {
    for (const child of root.children || []) {
      if (matches(child, sel)) acc.push(child);
      walkAll(child, sel, acc);
    }
    return acc;
  }

  function createElement(tag) {
    /** @type {any} */
    const node = {
      tagName: String(tag).toUpperCase(),
      className: '',
      type: '',
      textContent: '',
      dataset: {},
      children: [],
      parentElement: null,
      classList: {
        add(token) {
          const next = new Set(
            String(node.className || '')
              .split(/\s+/)
              .filter(Boolean)
          );
          next.add(token);
          node.className = [...next].join(' ');
        },
        contains(token) {
          return String(node.className || '')
            .split(/\s+/)
            .includes(token);
        }
      },
      setAttribute(name, value) {
        if (name === 'aria-hidden') node.ariaHidden = value;
        if (name === 'aria-label') node.ariaLabel = value;
      },
      _listeners: {},
      addEventListener(type, fn) {
        if (!node._listeners[type]) node._listeners[type] = [];
        node._listeners[type].push(fn);
      },
      click() {
        for (const fn of node._listeners.click || []) fn({ preventDefault() {}, stopPropagation() {} });
      },
      appendChild(child) {
        if (child.parentElement?.removeChild) child.parentElement.removeChild(child);
        child.parentElement = node;
        node.children.push(child);
        return child;
      },
      insertBefore(child, ref) {
        if (child.parentElement?.removeChild) child.parentElement.removeChild(child);
        child.parentElement = node;
        const idx = node.children.indexOf(ref);
        if (idx >= 0) node.children.splice(idx, 0, child);
        else node.children.push(child);
        return child;
      },
      removeChild(child) {
        const idx = node.children.indexOf(child);
        if (idx >= 0) node.children.splice(idx, 1);
        child.parentElement = null;
        return child;
      },
      remove() {
        node.parentElement?.removeChild?.(node);
      },
      contains(other) {
        if (other === node) return true;
        return node.children.some((c) => c.contains?.(other));
      },
      closest(sel) {
        let cur = node;
        while (cur) {
          if (matches(cur, sel)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      querySelector(sel) {
        return walkAll(node, sel, [])[0] ?? null;
      },
      querySelectorAll(sel) {
        return walkAll(node, sel, []);
      }
    };
    Object.defineProperty(node, 'firstChild', {
      get() {
        return node.children[0] ?? null;
      }
    });
    Object.defineProperty(node, 'id', {
      get() {
        return node._id || '';
      },
      set(value) {
        if (node._id) byId.delete(node._id);
        node._id = value;
        if (value) byId.set(value, node);
      }
    });
    node._id = '';
    return node;
  }

  const head = createElement('head');
  const document = {
    head,
    createElement,
    getElementById(id) {
      return byId.get(id) ?? null;
    }
  };

  const host = createElement('section');
  host.id = 'ft-home-v2-skeleton-left-today';
  host.className = 'ft-home-v2-design-card';
  const title = createElement('h2');
  title.className = 'ft-home-v2-design-card__title';
  title.textContent = 'Today';
  const body = createElement('div');
  body.className = 'ft-home-v2-design-card__body';
  host.appendChild(title);
  host.appendChild(body);
  return { document, host, title };
}

test('panel hover help hides with opacity, not display none', () => {
  assert.match(src, /opacity: 0/);
  assert.match(src, /pointer-events: none/);
  assert.doesNotMatch(src, /display:\s*none/);
  assert.match(src, /:hover.*opacity: 1/s);
  assert.match(src, /:focus-visible[\s\S]*opacity: 1/);
});

test('panel hover help does not reveal from host :focus-within', () => {
  assert.doesNotMatch(
    src,
    /FEATURE_PANEL_HOVER_HELP_HOST_CLASS\}:focus-within/
  );
  assert.match(
    src,
    /FEATURE_PANEL_HOVER_HELP_HOST_CLASS\}:hover \.\$\{FEATURE_PANEL_HOVER_HELP_BTN_CLASS\}/
  );
  assert.match(
    src,
    /FEATURE_PANEL_HOVER_HELP_BTN_CLASS\}:focus-visible/
  );
});

test('panel hover help uses a distinct class from onboarding-hint-help', () => {
  assert.match(src, /ft-feature-panel-hover-help/);
  assert.doesNotMatch(src, /className = 'onboarding-hint-help/);
});

function makeOverlayPanelDom({ hostId, titleId, titleClass }) {
  const { document, host, title } = makeTodayCardDom();
  host.id = hostId;
  host.className = 'overlay-panel';
  title.id = titleId;
  title.className = titleClass;
  return { document, host, title };
}

test('remounting with custom titleEl keeps a single title row and question mark', () => {
  const previous = globalThis.document;
  const { document, host, title } = makeOverlayPanelDom({
    hostId: 'yin-coin-panel',
    titleId: 'yin-coin-panel-title',
    titleClass: 'yin-coin-panel__title'
  });
  globalThis.document = document;
  try {
    const opts = {
      host,
      titleEl: title,
      articleId: 'KB-FUNC-0018',
      onOpenArticle() {},
      testId: 'panel-hover-help-yin-collections',
      doc: document
    };
    for (let i = 0; i < 8; i += 1) {
      mountFeaturePanelHoverHelp(opts);
    }
    const rows = host.querySelectorAll(`.${FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS}`);
    const buttons = host.querySelectorAll(
      '[data-testid=panel-hover-help-yin-collections]'
    );
    assert.equal(rows.length, 1);
    assert.equal(buttons.length, 1);
    assert.equal(title.parentElement, rows[0]);
  } finally {
    globalThis.document = previous;
  }
});

test('remounting with custom titleSelector keeps a single title row and question mark', () => {
  const previous = globalThis.document;
  const { document, host, title } = makeOverlayPanelDom({
    hostId: 'practice-marks-panel',
    titleId: 'practice-marks-panel-title',
    titleClass: 'practice-marks-panel__title'
  });
  globalThis.document = document;
  try {
    const opts = {
      host,
      titleSelector: '.practice-marks-panel__title',
      articleId: 'HELP-BADGE-NOT-COIN',
      onOpenArticle() {},
      testId: 'panel-hover-help-practice-marks',
      doc: document
    };
    for (let i = 0; i < 8; i += 1) {
      mountFeaturePanelHoverHelp(opts);
    }
    const rows = host.querySelectorAll(`.${FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS}`);
    const buttons = host.querySelectorAll(
      '[data-testid=panel-hover-help-practice-marks]'
    );
    assert.equal(rows.length, 1);
    assert.equal(buttons.length, 1);
    assert.equal(title.parentElement, rows[0]);
  } finally {
    globalThis.document = previous;
  }
});

test('corner placement remount keeps a single question mark', () => {
  const previous = globalThis.document;
  const { document, host } = makeTodayCardDom();
  host.id = 'ft-home-v2-skeleton-left-calm';
  globalThis.document = document;
  try {
    const opts = {
      host,
      articleId: 'KB-FUNC-0053',
      onOpenArticle() {},
      placement: 'corner',
      cornerClearStreak: true,
      testId: 'panel-hover-help-calm-card',
      doc: document
    };
    for (let i = 0; i < 8; i += 1) {
      mountFeaturePanelHoverHelp(opts);
    }
    const buttons = host.querySelectorAll(
      '[data-testid=panel-hover-help-calm-card]'
    );
    assert.equal(buttons.length, 1);
    assert.match(src, /FEATURE_PANEL_HOVER_HELP_CORNER_HOST_CLASS/);
    assert.match(src, /cornerClearStreak/);
  } finally {
    globalThis.document = previous;
  }
});

test('quiet together panel hover help remounts to a single question mark', () => {
  const previous = globalThis.document;
  const { document, host, title } = makeOverlayPanelDom({
    hostId: 'quiet-together-panel',
    titleId: 'quiet-together-panel-title',
    titleClass: 'quiet-together-panel__title'
  });
  globalThis.document = document;
  const opened = [];
  registerQuietTogetherPanelHoverHelpOpen((id) => opened.push(id));
  const panel = { root: host, titleEl: title };
  try {
    for (let i = 0; i < 8; i += 1) {
      mountQuietTogetherPanelHoverHelp(panel, document);
    }
    const rows = host.querySelectorAll(`.${FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS}`);
    const buttons = host.querySelectorAll(
      '[data-testid=panel-hover-help-quiet-together-panel]'
    );
    assert.equal(rows.length, 1);
    assert.equal(buttons.length, 1);
    assert.equal(buttons[0].dataset.articleId, QUIET_TOGETHER_PANEL_HELP_ARTICLE_ID);
  } finally {
    registerQuietTogetherPanelHoverHelpOpen(null);
    globalThis.document = previous;
  }
});

test('focus circle panel hover help remounts to a single question mark', () => {
  const previous = globalThis.document;
  const { document, host, title } = makeOverlayPanelDom({
    hostId: 'focus-circle-panel',
    titleId: 'focus-circle-panel-title',
    titleClass: 'focus-circle-panel__title'
  });
  globalThis.document = document;
  registerFocusCirclePanelHoverHelpOpen(() => {});
  const panel = { root: host, titleEl: title };
  try {
    for (let i = 0; i < 8; i += 1) {
      mountFocusCirclePanelHoverHelp(panel, document);
    }
    const rows = host.querySelectorAll(`.${FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS}`);
    const buttons = host.querySelectorAll(
      '[data-testid=panel-hover-help-focus-circle-panel]'
    );
    assert.equal(rows.length, 1);
    assert.equal(buttons.length, 1);
    assert.equal(buttons[0].dataset.articleId, FOCUS_CIRCLE_PANEL_HELP_ARTICLE_ID);
  } finally {
    registerFocusCirclePanelHoverHelpOpen(null);
    globalThis.document = previous;
  }
});

test('quiet together panel hover help invokes registered open handler', () => {
  const previous = globalThis.document;
  const { document, host, title } = makeOverlayPanelDom({
    hostId: 'quiet-together-panel',
    titleId: 'quiet-together-panel-title',
    titleClass: 'quiet-together-panel__title'
  });
  globalThis.document = document;
  const opened = [];
  registerQuietTogetherPanelHoverHelpOpen((id) => opened.push(id));
  try {
    mountQuietTogetherPanelHoverHelp({ root: host, titleEl: title }, document);
    const btn = host.querySelector(
      '[data-testid=panel-hover-help-quiet-together-panel]'
    );
    assert.ok(btn);
    btn.click?.();
    assert.deepEqual(opened, [QUIET_TOGETHER_PANEL_HELP_ARTICLE_ID]);
  } finally {
    registerQuietTogetherPanelHoverHelpOpen(null);
    globalThis.document = previous;
  }
});

test('homeLayoutV2LeftWire closes quiet together and focus circle before help', () => {
  const wireSrc = readFileSync(join(here, 'homeLayoutV2LeftWire.js'), 'utf8');
  assert.match(wireSrc, /registerQuietTogetherPanelHoverHelpOpen/);
  assert.match(wireSrc, /__quietTogetherPanel\?\.closePanel/);
  assert.match(wireSrc, /registerFocusCirclePanelHoverHelpOpen/);
  assert.match(wireSrc, /__focusCirclePanel\?\.closePanel/);
  assert.match(wireSrc, /wireNotAlonePanelHoverHelpRemounts/);
  assert.match(wireSrc, /registerHonestyCheckInPanelHoverHelpOpen/);
  assert.match(wireSrc, /__honestyCheckInUI\?\.hide/);
  assert.match(wireSrc, /registerCoPracticeContractPanelHoverHelpOpen/);
  assert.match(wireSrc, /__wideIdleMoreMenu\?\.closeMenu/);
  assert.match(wireSrc, /__narrowIdleShell\?\.closeSheet/);
  assert.match(wireSrc, /__coPracticeContractPanel\?\.closePanel/);
  assert.match(wireSrc, /wireHonestyAndCoPracticePanelHoverHelpRemounts/);
  assert.match(wireSrc, /registerEmailJourneyRestorePanelHoverHelpOpen/);
  assert.match(wireSrc, /__emailJourneyRestorePanel\?\.closePanel/);
  assert.match(wireSrc, /registerCustomRitualsLibraryPanelHoverHelpOpen/);
  assert.match(wireSrc, /deckCustomRitualsLibraryPanelUI/);
  assert.match(wireSrc, /wireAccountAndMyPracticesPanelHoverHelpRemounts/);
});

test('honesty check-in hover help mounts only on duration phase', () => {
  const previous = globalThis.document;
  const { document, host } = makeOverlayPanelDom({
    hostId: 'honesty-check-in',
    titleId: 'honesty-title',
    titleClass: 'honesty-check-in__title'
  });
  globalThis.document = document;
  registerHonestyCheckInPanelHoverHelpOpen(() => {});
  const ui = { root: host, phase: 'breath' };
  try {
    assert.equal(mountHonestyCheckInPanelHoverHelp(ui, document), null);
    ui.phase = 'duration';
    mountHonestyCheckInPanelHoverHelp(ui, document);
    mountHonestyCheckInPanelHoverHelp(ui, document);
    const buttons = host.querySelectorAll(
      '[data-testid=panel-hover-help-honesty-check-in]'
    );
    assert.equal(buttons.length, 1);
    assert.equal(buttons[0].dataset.articleId, HONESTY_CHECK_IN_PANEL_HELP_ARTICLE_ID);
  } finally {
    registerHonestyCheckInPanelHoverHelpOpen(null);
    globalThis.document = previous;
  }
});

test('honesty check-in hover help invokes registered open handler', () => {
  const previous = globalThis.document;
  const { document, host, title } = makeOverlayPanelDom({
    hostId: 'honesty-check-in',
    titleId: 'honesty-title',
    titleClass: 'honesty-check-in__title'
  });
  globalThis.document = document;
  const opened = [];
  registerHonestyCheckInPanelHoverHelpOpen((id) => opened.push(id));
  try {
    mountHonestyCheckInPanelHoverHelp(
      { root: host, phase: 'duration', titleEl: title },
      document
    );
    const btn = host.querySelector(
      '[data-testid=panel-hover-help-honesty-check-in]'
    );
    assert.ok(btn);
    btn.click?.();
    assert.deepEqual(opened, [HONESTY_CHECK_IN_PANEL_HELP_ARTICLE_ID]);
  } finally {
    registerHonestyCheckInPanelHoverHelpOpen(null);
    globalThis.document = previous;
  }
});

test('co-practice contract panel corner hover help remounts once', () => {
  const previous = globalThis.document;
  const { document, host } = makeOverlayPanelDom({
    hostId: 'co-practice-contract-panel',
    titleId: 'co-practice-contract-panel-title',
    titleClass: 'co-practice-contract-panel__title'
  });
  globalThis.document = document;
  registerCoPracticeContractPanelHoverHelpOpen(() => {});
  const panel = { root: host };
  try {
    for (let i = 0; i < 8; i += 1) {
      mountCoPracticeContractPanelHoverHelp(panel, document);
    }
    const buttons = host.querySelectorAll(
      '[data-testid=panel-hover-help-co-practice-contract-panel]'
    );
    assert.equal(buttons.length, 1);
    assert.equal(
      buttons[0].dataset.articleId,
      CO_PRACTICE_CONTRACT_PANEL_HELP_ARTICLE_ID
    );
  } finally {
    registerCoPracticeContractPanelHoverHelpOpen(null);
    globalThis.document = previous;
  }
});

test('co-practice contract hover help invokes registered open handler', () => {
  const previous = globalThis.document;
  const { document, host } = makeOverlayPanelDom({
    hostId: 'co-practice-contract-panel',
    titleId: 'co-practice-contract-panel-title',
    titleClass: 'co-practice-contract-panel__title'
  });
  globalThis.document = document;
  const opened = [];
  registerCoPracticeContractPanelHoverHelpOpen((id) => opened.push(id));
  try {
    mountCoPracticeContractPanelHoverHelp({ root: host }, document);
    const btn = host.querySelector(
      '[data-testid=panel-hover-help-co-practice-contract-panel]'
    );
    assert.ok(btn);
    btn.click?.();
    assert.deepEqual(opened, [CO_PRACTICE_CONTRACT_PANEL_HELP_ARTICLE_ID]);
  } finally {
    registerCoPracticeContractPanelHoverHelpOpen(null);
    globalThis.document = previous;
  }
});

test('email journey restore panel title hover help remounts once', () => {
  const previous = globalThis.document;
  const { document, host, title } = makeOverlayPanelDom({
    hostId: 'email-journey-restore-panel',
    titleId: 'email-journey-restore-panel-title',
    titleClass: 'email-journey-restore-panel__title'
  });
  globalThis.document = document;
  registerEmailJourneyRestorePanelHoverHelpOpen(() => {});
  try {
    for (let i = 0; i < 8; i += 1) {
      mountEmailJourneyRestorePanelHoverHelp({ root: host }, document);
    }
    const rows = host.querySelectorAll(`.${FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS}`);
    const buttons = host.querySelectorAll(
      '[data-testid=panel-hover-help-email-journey-restore-panel]'
    );
    assert.equal(rows.length, 1);
    assert.equal(buttons.length, 1);
    assert.equal(
      buttons[0].dataset.articleId,
      EMAIL_JOURNEY_RESTORE_PANEL_HELP_ARTICLE_ID
    );
    assert.equal(title.parentElement, rows[0]);
  } finally {
    registerEmailJourneyRestorePanelHoverHelpOpen(null);
    globalThis.document = previous;
  }
});

test('email journey restore hover help invokes registered open handler', () => {
  const previous = globalThis.document;
  const { document, host } = makeOverlayPanelDom({
    hostId: 'email-journey-restore-panel',
    titleId: 'email-journey-restore-panel-title',
    titleClass: 'email-journey-restore-panel__title'
  });
  globalThis.document = document;
  const opened = [];
  registerEmailJourneyRestorePanelHoverHelpOpen((id) => opened.push(id));
  try {
    mountEmailJourneyRestorePanelHoverHelp({ root: host }, document);
    const btn = host.querySelector(
      '[data-testid=panel-hover-help-email-journey-restore-panel]'
    );
    assert.ok(btn);
    btn.click?.();
    assert.deepEqual(opened, [EMAIL_JOURNEY_RESTORE_PANEL_HELP_ARTICLE_ID]);
  } finally {
    registerEmailJourneyRestorePanelHoverHelpOpen(null);
    globalThis.document = previous;
  }
});

test('custom rituals library panel title hover help remounts once', () => {
  const previous = globalThis.document;
  const { document, host, title } = makeOverlayPanelDom({
    hostId: 'custom-rituals-library-panel',
    titleId: 'custom-rituals-library-panel-title',
    titleClass: 'custom-rituals-library-panel__title'
  });
  globalThis.document = document;
  registerCustomRitualsLibraryPanelHoverHelpOpen(() => {});
  try {
    for (let i = 0; i < 8; i += 1) {
      mountCustomRitualsLibraryPanelHoverHelp({ root: host }, document);
    }
    const rows = host.querySelectorAll(`.${FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS}`);
    const buttons = host.querySelectorAll(
      '[data-testid=panel-hover-help-custom-rituals-library-panel]'
    );
    assert.equal(rows.length, 1);
    assert.equal(buttons.length, 1);
    assert.equal(
      buttons[0].dataset.articleId,
      CUSTOM_RITUALS_LIBRARY_PANEL_HELP_ARTICLE_ID
    );
    assert.equal(title.parentElement, rows[0]);
  } finally {
    registerCustomRitualsLibraryPanelHoverHelpOpen(null);
    globalThis.document = previous;
  }
});

test('custom rituals library hover help invokes registered open handler', () => {
  const previous = globalThis.document;
  const { document, host } = makeOverlayPanelDom({
    hostId: 'custom-rituals-library-panel',
    titleId: 'custom-rituals-library-panel-title',
    titleClass: 'custom-rituals-library-panel__title'
  });
  globalThis.document = document;
  const opened = [];
  registerCustomRitualsLibraryPanelHoverHelpOpen((id) => opened.push(id));
  try {
    mountCustomRitualsLibraryPanelHoverHelp({ root: host }, document);
    const btn = host.querySelector(
      '[data-testid=panel-hover-help-custom-rituals-library-panel]'
    );
    assert.ok(btn);
    btn.click?.();
    assert.deepEqual(opened, [CUSTOM_RITUALS_LIBRARY_PANEL_HELP_ARTICLE_ID]);
  } finally {
    registerCustomRitualsLibraryPanelHoverHelpOpen(null);
    globalThis.document = previous;
  }
});

test('remounting panel hover help does not nest title rows or extra question marks', () => {
  const previous = globalThis.document;
  const { document, host, title } = makeTodayCardDom();
  globalThis.document = document;
  try {
    const opts = {
      host,
      articleId: 'KB-FUNC-0052',
      onOpenArticle() {},
      testId: 'panel-hover-help-home-v2-today',
      ariaLabel: 'Open help about the Today card',
      doc: document
    };
    for (let i = 0; i < 8; i += 1) {
      mountFeaturePanelHoverHelp(opts);
    }
    const rows = host.querySelectorAll(`.${FEATURE_PANEL_HOVER_HELP_TITLE_ROW_CLASS}`);
    const buttons = host.querySelectorAll('[data-testid=panel-hover-help-home-v2-today]');
    const classButtons = host.querySelectorAll(`.${FEATURE_PANEL_HOVER_HELP_BTN_CLASS}`);
    assert.equal(rows.length, 1);
    assert.equal(buttons.length, 1);
    assert.equal(classButtons.length, 1);
    assert.equal(title.parentElement, rows[0]);
    assert.equal(buttons[0].parentElement, rows[0]);
  } finally {
    globalThis.document = previous;
  }
});
test('touch (hover: none) keeps panel title-bar ? visible and tappable', () => {
  const block = src.match(/@media \(hover: none\) \{([\s\S]*?)\n    \}/);
  assert.ok(block, 'expected an @media (hover: none) rule');
  assert.match(block[1], /FEATURE_PANEL_HOVER_HELP_BTN_CLASS\} \{/);
  assert.match(block[1], /opacity: 1/);
  assert.match(block[1], /pointer-events: auto/);
  // The touch rule comes after the default hidden rule.
  assert.ok(src.indexOf('pointer-events: none') < src.indexOf('@media (hover: none)'));
});

test('desktop (hover) keeps default hidden ? revealed by host hover or ? focus-visible', () => {
  const before = src.slice(0, src.indexOf('@media (hover: none)'));
  assert.match(before, /opacity: 0/);
  assert.match(before, /pointer-events: none/);
  assert.match(
    before,
    /FEATURE_PANEL_HOVER_HELP_HOST_CLASS\}:hover \.\$\{FEATURE_PANEL_HOVER_HELP_BTN_CLASS\}/
  );
  assert.match(before, /FEATURE_PANEL_HOVER_HELP_BTN_CLASS\}:focus-visible/);
  // No unconditional always-visible rule outside the touch media query.
  const outside = src.replace(/@media \(hover: none\) \{[\s\S]*?\n    \}/, '');
  const visibleDecls = outside.match(/opacity: 1/g) || [];
  assert.equal(visibleDecls.length, 1);
});
