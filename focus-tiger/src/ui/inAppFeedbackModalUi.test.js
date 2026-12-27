/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// #28b in-app feedback & request form.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, beforeEach } from 'node:test';
import { makeDom, installDom } from './coldStartLegacyBackupDom.helper.mjs';
import { HelpCenterUI } from './HelpCenterUI.js';
import { IN_APP_FEEDBACK_HELP_ENTRY_TESTID } from './inAppFeedbackHelpEntry.js';
import {
  InAppFeedbackModalUI,
  IN_APP_FEEDBACK_PATH,
  IN_APP_FEEDBACK_SUPPORT_EMAIL,
  IN_APP_FEEDBACK_MAX_MESSAGE,
  buildFeedbackPayload,
  validateFeedbackMessage,
  isFeedbackReplyEmailAcceptable
} from './InAppFeedbackModalUI.js';
import { setLocale } from '../locales/i18n.js';
import {
  dispatchOverlayEscape,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import { getCloudApiBaseUrl, CLOUD_JSON_DEFAULT_TIMEOUT_MS } from '../core/cloudApiClient.js';

const here = dirname(fileURLToPath(import.meta.url));
const slice = JSON.parse(
  readFileSync(join(here, '../locales/slices/in-app-feedback-form.json'), 'utf8')
);
const modalSrc = readFileSync(join(here, 'InAppFeedbackModalUI.js'), 'utf8');

let doc;
beforeEach(() => {
  doc = makeDom();
  doc.addEventListener = () => {};
  doc.removeEventListener = () => {};
  installDom(doc);
  resetOverlayEscapeStackForTests();
  setLocale('en', { persist: false });
});

function byId(root, id) {
  for (const c of root?.children ?? []) {
    if (c?.dataset?.testid === id) return c;
    const nested = byId(c, id);
    if (nested) return nested;
  }
  return null;
}

function input(el, value) {
  el.value = value;
  el.dispatch('input');
}

function setupModal(postJson, extra = {}) {
  const calls = [];
  const modal = new InAppFeedbackModalUI(doc.body, {
    postJson: async (path, init) => {
      calls.push({ path, init });
      if (postJson) return postJson(path, init);
      return { ok: true };
    },
    ...extra
  });
  return { modal, calls };
}

test('Help Center index shows a calm Send feedback entry that opens the form', () => {
  const ui = new HelpCenterUI(doc.body, {});
  const entry = byId(ui.root, IN_APP_FEEDBACK_HELP_ENTRY_TESTID);
  assert.ok(entry, 'entry button exists');
  assert.equal(entry.hidden, true, 'hidden while Help Center is closed');
  ui.open();
  assert.equal(entry.hidden, false);
  assert.equal(entry.textContent, slice.en.IN_APP_FEEDBACK_ENTRY);
  entry.click();
  const modal = ui._inAppFeedbackEntry.getModal();
  assert.ok(modal.isFeedbackOpen());
  assert.equal(modal.root.hidden, false);
  assert.equal(modal.root.getAttribute('role'), 'dialog');
  assert.equal(modal.root.getAttribute('aria-modal'), 'true');
  assert.equal(ui.isOpen(), true, 'Help Center stays open underneath');
});

test('entry hides inside a Help Center article and returns on the index', () => {
  const ui = new HelpCenterUI(doc.body, {});
  ui.open();
  const entry = byId(ui.root, IN_APP_FEEDBACK_HELP_ENTRY_TESTID);
  const topic = ui.indexEl.querySelector('button.help-center__topic');
  assert.ok(topic);
  topic.click();
  assert.equal(entry.hidden, true);
  ui.backBtn.click();
  assert.equal(entry.hidden, false);
  ui.close();
  assert.equal(entry.hidden, true);
});

test('Esc closes only the feedback form, then the Help Center; Close button works', () => {
  const ui = new HelpCenterUI(doc.body, {});
  ui.open();
  byId(ui.root, IN_APP_FEEDBACK_HELP_ENTRY_TESTID).click();
  const modal = ui._inAppFeedbackEntry.getModal();
  dispatchOverlayEscape({ key: 'Escape' });
  assert.equal(modal.isFeedbackOpen(), false);
  assert.equal(modal.root.hidden, true);
  assert.equal(ui.isOpen(), true);
  ui._inAppFeedbackEntry.open();
  assert.equal(modal.closeBtn.getAttribute('aria-label'), slice.en.IN_APP_FEEDBACK_CLOSE);
  modal.closeBtn.click();
  assert.equal(modal.isFeedbackOpen(), false);
});

test('category pills: default idea, selecting bug / question / other', () => {
  const { modal } = setupModal();
  modal.open();
  assert.equal(modal.getCategory(), 'idea');
  assert.equal(modal.categoryBtns.idea.getAttribute('aria-checked'), 'true');
  for (const cat of ['bug', 'question', 'other', 'idea']) {
    modal.categoryBtns[cat].click();
    assert.equal(modal.getCategory(), cat);
    assert.equal(modal.categoryBtns[cat].dataset.selected, '1');
    for (const other of ['bug', 'idea', 'question', 'other']) {
      if (other !== cat) assert.equal(modal.categoryBtns[other].getAttribute('aria-checked'), 'false');
    }
  }
});

test('message counter 0 / 2000, empty disables submit, >2000 shows gentle hint', async () => {
  const { modal, calls } = setupModal();
  modal.open();
  assert.equal(modal.counterEl.textContent, '0 / 2000');
  assert.equal(modal.submitBtn.disabled, true);
  input(modal.messageEl, '   ');
  assert.equal(modal.submitBtn.disabled, true);
  assert.equal(modal.messageHintEl.hidden, false);
  assert.equal(modal.messageHintEl.textContent, slice.en.IN_APP_FEEDBACK_MESSAGE_EMPTY);
  input(modal.messageEl, 'The timer sound stopped.');
  assert.equal(modal.counterEl.textContent, '24 / 2000');
  assert.equal(modal.submitBtn.disabled, false);
  assert.equal(modal.messageHintEl.hidden, true);
  input(modal.messageEl, 'a'.repeat(IN_APP_FEEDBACK_MAX_MESSAGE + 1));
  assert.equal(modal.counterEl.textContent, '2001 / 2000');
  assert.equal(modal.submitBtn.disabled, true);
  assert.equal(modal.messageHintEl.textContent, slice.en.IN_APP_FEEDBACK_MESSAGE_TOO_LONG);
  assert.equal(await modal.submit(), false);
  assert.equal(calls.length, 0);
  assert.equal(validateFeedbackMessage('a'.repeat(2000)), null);
});

test('optional reply email: blank ok, invalid format blocks gently, never required', () => {
  const { modal } = setupModal();
  modal.open();
  input(modal.messageEl, 'Hello');
  assert.equal(modal.submitBtn.disabled, false);
  assert.equal(modal.emailEl.getAttribute('placeholder'), 'Optional — if you’d like a reply');
  input(modal.emailEl, 'not-an-email@');
  assert.equal(modal.submitBtn.disabled, true);
  assert.equal(modal.emailHintEl.hidden, false);
  assert.equal(modal.emailHintEl.textContent, slice.en.IN_APP_FEEDBACK_EMAIL_INVALID);
  input(modal.emailEl, 'reader@example.com');
  assert.equal(modal.submitBtn.disabled, false);
  input(modal.emailEl, '');
  assert.equal(modal.submitBtn.disabled, false);
  assert.equal(isFeedbackReplyEmailAcceptable('  '), true);
  assert.equal(isFeedbackReplyEmailAcceptable('a@b'), false);
});

test('POST /api/feedback payload shape via shared cloud client, success receipt', async () => {
  const { modal, calls } = setupModal();
  modal.open();
  modal.categoryBtns.bug.click();
  input(modal.messageEl, '  The bell did not ring.  ');
  input(modal.emailEl, ' reader@example.com ');
  assert.equal(await modal.submit(), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, IN_APP_FEEDBACK_PATH);
  assert.equal(calls[0].path, '/api/feedback');
  assert.equal(calls[0].init.method, 'POST');
  const body = JSON.parse(calls[0].init.body);
  assert.deepEqual(Object.keys(body).sort(), ['appVersion', 'category', 'locale', 'message', 'platform', 'replyEmail']);
  assert.equal(body.category, 'bug');
  assert.equal(body.message, 'The bell did not ring.');
  assert.equal(body.replyEmail, 'reader@example.com');
  assert.equal(body.locale, 'en');
  assert.equal(typeof body.appVersion, 'string');
  assert.ok(['electron', 'web'].includes(body.platform));
  assert.equal(modal.successEl.hidden, false);
  assert.equal(modal.formEl.hidden, true);
  assert.equal(modal.successTitleEl.textContent, slice.en.IN_APP_FEEDBACK_SUCCESS_TITLE);
  modal.sendAnotherBtn.click();
  assert.equal(modal.formEl.hidden, false);
  assert.equal(modal.messageEl.value, '');
  assert.equal(modal.getCategory(), 'idea');
  assert.match(modalSrc, /import \{ postCloudJson \} from '\.\.\/core\/cloudApiClient\.js'/);
  assert.equal(typeof getCloudApiBaseUrl, 'function');
  assert.equal(CLOUD_JSON_DEFAULT_TIMEOUT_MS, 12000);
});

test('blank reply email is sent as an empty string', async () => {
  const { modal, calls } = setupModal();
  modal.open();
  input(modal.messageEl, 'Idea: a softer bell');
  await modal.submit();
  assert.equal(JSON.parse(calls[0].init.body).replyEmail, '');
  const built = buildFeedbackPayload({ category: 'weird', message: ' x ', replyEmail: undefined }, { appVersion: '', locale: 'ja', platform: 'electron' });
  assert.deepEqual(built, { category: 'idea', message: 'x', replyEmail: '', appVersion: '', locale: 'ja', platform: 'electron' });
});

test('duplicate submit while sending is ignored', async () => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const { modal, calls } = setupModal(() => gate);
  modal.open();
  input(modal.messageEl, 'Slow network');
  const first = modal.submit();
  assert.equal(modal.submitBtn.disabled, true);
  assert.equal(modal.submitBtn.textContent, slice.en.IN_APP_FEEDBACK_SENDING);
  assert.equal(await modal.submit(), false);
  release({ ok: true });
  assert.equal(await first, true);
  assert.equal(calls.length, 1);
});

for (const [label, failure] of [
  ['offline', () => { throw Object.assign(new Error('cloud_network_error'), { cause: 'Failed to fetch' }); }],
  ['500', () => { throw Object.assign(new Error('cloud_http_error'), { status: 500 }); }],
  ['timeout', () => { throw Object.assign(new Error('timeout'), { status: 408 }); }]
]) {
  test(`${label} failure shows gentle fallback + copy hello@twinsology.com, no raw error`, async () => {
    const copied = [];
    const { modal } = setupModal(failure, {
      copyText: async (text) => { copied.push(text); return true; }
    });
    modal.open();
    input(modal.messageEl, 'Please keep my words');
    assert.equal(await modal.submit(), false);
    assert.equal(modal.failEl.hidden, false);
    assert.equal(modal.successEl.hidden, true);
    assert.equal(modal.messageEl.value, 'Please keep my words');
    const shown = modal.failEl.textContent;
    assert.ok(shown.includes(slice.en.IN_APP_FEEDBACK_FAIL));
    assert.ok(shown.includes(IN_APP_FEEDBACK_SUPPORT_EMAIL));
    assert.doesNotMatch(shown, /cloud_|HTTP|500|408|Failed to fetch|timeout|Error|stack/i);
    assert.equal(modal.submitBtn.disabled, false, 'can retry');
    assert.equal(await modal.copySupportEmail(), true);
    assert.deepEqual(copied, ['hello@twinsology.com']);
    assert.equal(modal.copyStatusEl.textContent, slice.en.IN_APP_FEEDBACK_COPIED);
    assert.doesNotMatch(modalSrc, /mailto:/);
  });
}

test('clipboard blocked shows a calm manual-copy hint', async () => {
  const { modal } = setupModal(() => { throw new Error('cloud_network_error'); }, {
    copyText: async () => { throw new Error('NotAllowedError'); }
  });
  modal.open();
  input(modal.messageEl, 'Hi');
  await modal.submit();
  assert.equal(await modal.copySupportEmail(), false);
  assert.equal(modal.copyStatusEl.textContent, slice.en.IN_APP_FEEDBACK_COPY_FAILED);
});

test('EN / ZH / JA copy present, keys aligned, EN has no religious words', () => {
  const keys = Object.keys(slice.en).sort();
  assert.deepEqual(Object.keys(slice.zh).sort(), keys);
  assert.deepEqual(Object.keys(slice.ja).sort(), keys);
  for (const k of keys) {
    assert.ok(slice.en[k].trim() && slice.zh[k].trim() && slice.ja[k].trim(), k);
    if (k !== 'IN_APP_FEEDBACK_COUNTER') assert.match(slice.ja[k], /[\u3040-\u30ff\u3400-\u9fff]/u, 'ja script ' + k);
  }
  const religious = /\b(zen|buddh\w*|temple|monk|dharma|sutra|prayer|sacred|spiritual|god|karma|nirvana|sangha|mantra|meditat\w*)\b/i;
  for (const k of keys) assert.doesNotMatch(slice.en[k], religious, k);
  const ui = new HelpCenterUI(doc.body, {});
  ui.open();
  const entry = byId(ui.root, IN_APP_FEEDBACK_HELP_ENTRY_TESTID);
  // zh stays a draft locale in the runtime registry; its copy is checked in the slice above.
  assert.equal(slice.zh.IN_APP_FEEDBACK_ENTRY, '发送反馈');
  setLocale('ja', { persist: false });
  assert.equal(entry.textContent, slice.ja.IN_APP_FEEDBACK_ENTRY);
  entry.click();
  const modal = ui._inAppFeedbackEntry.getModal();
  assert.equal(modal.titleEl.textContent, slice.ja.IN_APP_FEEDBACK_TITLE);
  assert.equal(modal.emailEl.getAttribute('placeholder'), slice.ja.IN_APP_FEEDBACK_EMAIL_PLACEHOLDER);
});

test('panel uses frosted glass tokens and shared notice classes, no harsh red', () => {
  assert.match(modalSrc, /createGlassCard\(/);
  assert.match(modalSrc, /GLASS_BLUR_CSS/);
  assert.match(modalSrc, /samatia-notice-box samatia-notice-error/);
  assert.doesNotMatch(modalSrc, /#ff0000|#f00\b|#dc2626|#ef4444|color:\s*red/i);
  assert.match(modalSrc, /Z\.SUPPORT_MODAL/);
  assert.match(modalSrc, /Z\.SUPPORT_DIM/);
});

// #2755 T29 P2-1: stale failure notice / offline fallback / "Copied" after close + reopen or locale switch.

async function failAndCopy(modal) {
  input(modal.messageEl, 'Draft that should stay');
  assert.equal(await modal.submit(), false);
  assert.equal(await modal.copySupportEmail(), true);
  assert.equal(modal.failEl.hidden, false);
  assert.equal(modal.copyStatusEl.textContent, slice.en.IN_APP_FEEDBACK_COPIED);
}

function assertStatusCleared(modal, locale) {
  assert.equal(modal.failEl.hidden, true, 'failure notice / offline fallback cleared');
  assert.equal(modal.copyStatusEl.textContent, '', 'copy status cleared');
  assert.equal(modal.copyStatusEl.dataset.state, undefined);
  assert.equal(modal.copyBtn.textContent, slice[locale].IN_APP_FEEDBACK_COPY_EMAIL);
  assert.equal(modal._copyResetTimer, null, 'pending copy timer cleared');
}

test('#2755 P2-1: failure + Copied, close, reopen clears error, fallback and Copied; draft kept', async () => {
  const { modal } = setupModal(() => { throw new Error('cloud_network_error'); }, {
    copyText: async () => true
  });
  modal.open();
  await failAndCopy(modal);
  modal._copyResetTimer = setTimeout(() => {}, 60000);
  modal.close();
  modal.open();
  assert.equal(modal.isFeedbackOpen(), true);
  assertStatusCleared(modal, 'en');
  assert.equal(modal.messageEl.value, 'Draft that should stay', 'draft preserved as before');
  assert.equal(modal.submitBtn.disabled, false);
  // A new failed attempt still shows the fallback normally.
  assert.equal(await modal.submit(), false);
  assert.equal(modal.failEl.hidden, false);
});

test('#2755 P2-1: failure + Copied, switch to JA while open clears English Copied and fallback', async () => {
  const { modal } = setupModal(() => { throw new Error('cloud_network_error'); }, {
    copyText: async () => true
  });
  modal.open();
  await failAndCopy(modal);
  setLocale('ja', { persist: false });
  assertStatusCleared(modal, 'ja');
  assert.notEqual(modal.copyStatusEl.textContent, slice.en.IN_APP_FEEDBACK_COPIED);
  assert.equal(modal.titleEl.textContent, slice.ja.IN_APP_FEEDBACK_TITLE);
  assert.equal(modal.failTextEl.textContent, slice.ja.IN_APP_FEEDBACK_FAIL);
  assert.equal(await modal.copySupportEmail(), true);
  assert.equal(modal.copyStatusEl.textContent, slice.ja.IN_APP_FEEDBACK_COPIED);
});

test('#2755 P2-1: failure + Copied in EN, close, switch to JA, reopen shows no English Copied', async () => {
  const { modal } = setupModal(() => { throw new Error('cloud_network_error'); }, {
    copyText: async () => true
  });
  modal.open();
  await failAndCopy(modal);
  modal.close();
  setLocale('ja', { persist: false });
  modal.open();
  assertStatusCleared(modal, 'ja');
  assert.doesNotMatch(modal.root.textContent ?? '', /Copied/);
  assert.equal(modal.messageEl.value, 'Draft that should stay');
  assert.equal(await modal.submit(), false);
  assert.equal(modal.failEl.hidden, false);
  assert.equal(await modal.copySupportEmail(), true);
  assert.equal(modal.copyStatusEl.textContent, slice.ja.IN_APP_FEEDBACK_COPIED);
});

test('#2755 P2-1: copy finishing after reopen does not restore a stale Copied', async () => {
  let release;
  const { modal } = setupModal(() => { throw new Error('cloud_network_error'); }, {
    copyText: () => new Promise((r) => { release = r; })
  });
  modal.open();
  input(modal.messageEl, 'Hi');
  await modal.submit();
  const pending = modal.copySupportEmail();
  modal.close();
  modal.open();
  release(true);
  await pending;
  assertStatusCleared(modal, 'en');
});

// Testie T32 P2-1: submit failure + copy status both expanded clipped the bottom Send button.

function cssRule(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const start = modalSrc.search(new RegExp(escaped + '\\s*\\{'));
  assert.ok(start >= 0, 'rule ' + selector + ' exists');
  const open = modalSrc.indexOf('{', start);
  // Rules embed interpolations, so skip balanced braces inside them.
  let depth = 0;
  for (let i = open; i < modalSrc.length; i += 1) {
    const ch = modalSrc[i];
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return modalSrc.slice(open + 1, i);
    }
  }
  assert.fail('rule ' + selector + ' is not closed');
  return '';
}

test('T32 P2-1: failure notice + copy status both expanded keep Send outside the scroll body', async () => {
  const { modal } = setupModal(() => { throw new Error('cloud_network_error'); }, {
    copyText: async () => { throw new Error('NotAllowedError'); }
  });
  modal.open();
  input(modal.messageEl, 'T32 feedback clip test');
  assert.equal(await modal.submit(), false);
  assert.equal(await modal.copySupportEmail(), false);

  // Both notices are expanded at the same time.
  assert.equal(modal.failEl.hidden, false);
  assert.equal(modal.copyStatusEl.textContent, slice.en.IN_APP_FEEDBACK_COPY_FAILED);

  // Notices live inside the scrollable body; Send and the header close button do not.
  assert.equal(modal.failEl.parentNode, modal.bodyEl);
  assert.equal(modal.bodyEl.parentNode, modal.formEl);
  assert.equal(modal.actionsEl.parentNode, modal.formEl);
  assert.equal(modal.submitBtn.parentNode, modal.actionsEl);
  assert.equal(modal.bodyEl.contains(modal.actionsEl), false);
  assert.equal(modal.bodyEl.contains(modal.submitBtn), false);
  assert.equal(modal.header.contains(modal.closeBtn), true);
  assert.equal(modal.formEl.contains(modal.header), false);
  assert.deepEqual([...modal.formEl.children], [modal.bodyEl, modal.actionsEl], 'Send row follows the scroll body');
  assert.deepEqual([...modal.root.children], [modal.header, modal.formEl, modal.successEl]);

  // Still usable: retry enabled, close button present, draft kept.
  assert.equal(modal.submitBtn.disabled, false);
  assert.equal(modal.submitBtn.hidden, false);
  assert.equal(modal.closeBtn.hidden, false);
  assert.equal(modal.messageEl.value, 'T32 feedback clip test');
});

test('T32 P2-1: modal is a capped flex column; body scrolls, header and Send row do not shrink', () => {
  const card = cssRule('#in-app-feedback');
  assert.match(card, /display:\s*flex/);
  assert.match(card, /flex-direction:\s*column/);
  assert.match(card, /max-height:\s*min\(86vh,\s*720px\)/);
  assert.match(card, /overflow:\s*hidden/);
  assert.match(card, /box-sizing:\s*border-box/);
  // Frosted glass stays.
  assert.match(modalSrc, /GLASS_BLUR_CSS/);
  assert.match(modalSrc, /background: \$\{GLASS_FILL\}/);

  const form = cssRule('.in-app-feedback__form');
  assert.match(form, /flex:\s*1 1 auto/);
  assert.match(form, /min-height:\s*0/);

  const body = cssRule('.in-app-feedback__body');
  assert.match(body, /overflow-y:\s*auto/);
  assert.match(body, /min-height:\s*0/);
  assert.match(body, /flex:\s*1 1 auto/);

  assert.match(cssRule('.in-app-feedback__header'), /flex:\s*0 0 auto/);
  assert.match(cssRule('.in-app-feedback__actions'), /flex:\s*0 0 auto/);

  // Hidden states still win over the flex display.
  assert.match(modalSrc, /#in-app-feedback\[hidden\]\s*\{\s*display:\s*none/);
  assert.match(modalSrc, /\.in-app-feedback__form\[hidden\],\s*\.in-app-feedback__success\[hidden\]\s*\{\s*display:\s*none/);
});

test('T32 P2-1: a successful copy after failure keeps the notice in the scroll body and Send pinned', async () => {
  const { modal } = setupModal(() => { throw new Error('cloud_network_error'); }, {
    copyText: async () => true
  });
  modal.open();
  await failAndCopy(modal);
  assert.equal(modal.failEl.hidden, false);
  assert.equal(modal.copyStatusEl.dataset.state, 'copied');
  assert.equal(modal.bodyEl.contains(modal.failEl), true);
  assert.equal(modal.bodyEl.contains(modal.submitBtn), false);
  // Reopen still clears the status (T29 P2-1 behaviour unchanged).
  modal.close();
  modal.open();
  assertStatusCleared(modal, 'en');
});
