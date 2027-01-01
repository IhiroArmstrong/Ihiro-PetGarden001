/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PANEL_STACK_BASE,
  PANEL_STACK_CEILING,
  initPanelFocusStackManager,
  isExcludedFromPanelStack,
  findPairedBackdrop,
  isTrackablePanel
} from './panelFocusStackManager.js';
import { Z } from './zIndexLayers.js';

function createFakeDom() {
  const listeners = new Map();
  const bodyChildren = [];
  const doc = {
    body: {
      nodeType: 1,
      children: bodyChildren,
      querySelectorAll(sel) {
        return bodyChildren.filter((el) => el.matches(sel));
      },
      appendChild(el) {
        el.parentElement = doc.body;
        el.isConnected = true;
        bodyChildren.push(el);
        return el;
      }
    },
    addEventListener(type, fn, capture) {
      const key = type + ':' + Boolean(capture);
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key).add(fn);
    },
    removeEventListener(type, fn, capture) {
      const key = type + ':' + Boolean(capture);
      listeners.get(key)?.delete(fn);
    },
    dispatchPointerDown(target) {
      const set = listeners.get('pointerdown:true');
      if (!set) return;
      for (const fn of [...set]) fn({ target });
    },
    listenerCount(type, capture) {
      return listeners.get(type + ':' + Boolean(capture))?.size ?? 0;
    }
  };

  function makeEl({ id = '', className = '', role = '', attrs = {}, hidden = true } = {}) {
    const attrMap = new Map(Object.entries(attrs));
    if (role) attrMap.set('role', role);
    const classSet = new Set(className.split(/\s+/).filter(Boolean));
    const el = {
      nodeType: 1,
      id,
      className,
      hidden,
      isConnected: false,
      parentElement: null,
      style: { zIndex: '', display: '', visibility: '' },
      classList: {
        contains: (c) => classSet.has(c),
        add: (c) => classSet.add(c),
        remove: (c) => classSet.delete(c)
      },
      getAttribute: (k) => attrMap.get(k) ?? null,
      setAttribute: (k, v) => attrMap.set(k, String(v)),
      matches(selectorList) {
        const parts = selectorList.split(',').map((s) => s.trim()).filter(Boolean);
        return parts.some((sel) => {
          if (sel.startsWith('#')) return el.id === sel.slice(1);
          if (sel.startsWith('.')) return classSet.has(sel.slice(1));
          const m = sel.match(/^\[([a-z0-9_-]+)=["']([^"']+)["']\]$/i);
          if (m) return el.getAttribute(m[1]) === m[2];
          if (sel === '[id$="-backdrop"]') return el.id.endsWith('-backdrop');
          if (sel === '[class$="-pref__panel"]') return [...classSet].some((c) => c.endsWith('-pref__panel'));
          return false;
        });
      },
      closest(selectorList) {
        let cur = el;
        while (cur && cur.nodeType === 1) {
          if (typeof cur.matches === 'function' && cur.matches(selectorList)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      querySelectorAll() {
        return [];
      }
    };
    return el;
  }

  return { doc, makeEl };
}

describe('SC-07 panelFocusStackManager', () => {
  it('keeps the panel stack band strictly below toasts, Voice OS bar, and loading', () => {
    assert.equal(PANEL_STACK_BASE, Z.GLASS_CARD);
    assert.equal(PANEL_STACK_CEILING, Z.NAV_FAN);
    assert.ok(PANEL_STACK_CEILING < Z.TOAST);
    assert.ok(PANEL_STACK_CEILING < Z.VOICE_UNDO);
    assert.ok(PANEL_STACK_CEILING < Z.LOADING);
  });

  it('places newly opened panel B above panel A, then brings A back on top when clicked', () => {
    const { doc, makeEl } = createFakeDom();
    const backup = makeEl({ id: 'local-practice-data-panel', role: 'dialog', hidden: true });
    const quietTogether = makeEl({ id: 'quiet-together-panel', role: 'dialog', hidden: true });
    const childBtn = makeEl({ id: 'backup-inner-btn', hidden: false });
    childBtn.parentElement = backup;
    childBtn.isConnected = true;

    doc.body.appendChild(backup);
    doc.body.appendChild(quietTogether);

    const mgr = initPanelFocusStackManager({ doc, root: doc.body });

    // Open A (Backup & restore)
    backup.hidden = false;
    const zA1 = mgr.bringToFront(backup);
    // Open B (Quiet together)
    quietTogether.hidden = false;
    const zB1 = mgr.bringToFront(quietTogether);
    assert.ok(zB1 > zA1, 'newly opened Quiet together must sit above Backup & restore');
    assert.deepEqual(mgr.getStackOrder(), [backup, quietTogether]);

    // Click inside A -> A moves back above B
    doc.dispatchPointerDown(childBtn);
    const zA2 = Number.parseInt(backup.style.zIndex, 10);
    const zB2 = Number.parseInt(quietTogether.style.zIndex, 10);
    assert.ok(zA2 > zB2, 'clicking Backup & restore must bring it above Quiet together');
    assert.deepEqual(mgr.getStackOrder(), [quietTogether, backup]);

    mgr.destroy();
    assert.equal(doc.listenerCount('pointerdown', true), 0);
  });

  it('re-normalizes stack z-index so it never exceeds ceilingZ even after many clicks', () => {
    const { doc, makeEl } = createFakeDom();
    const a = makeEl({ id: 'help-center', role: 'dialog', hidden: false });
    const b = makeEl({ id: 'focus-circle-panel', role: 'dialog', hidden: false });
    doc.body.appendChild(a);
    doc.body.appendChild(b);

    const mgr = initPanelFocusStackManager({
      doc,
      root: doc.body,
      baseZ: Z.GLASS_CARD,
      ceilingZ: Z.GLASS_CARD + 2
    });

    for (let i = 0; i < 20; i++) {
      const target = i % 2 === 0 ? a : b;
      const z = mgr.bringToFront(target);
      assert.ok(z <= Z.GLASS_CARD + 2, 'z-index must stay <= ceilingZ');
      assert.ok(z >= Z.GLASS_CARD, 'z-index must stay >= baseZ');
    }
    const zA = Number.parseInt(a.style.zIndex, 10);
    const zB = Number.parseInt(b.style.zIndex, 10);
    assert.ok(zB > zA, 'most recently brought panel remains strictly on top after renormalization');
    mgr.destroy();
  });

  it('excludes topbar, Voice OS bar, toasts, backdrops, and confirm dialogs', () => {
    const { makeEl } = createFakeDom();
    const voiceBar = makeEl({ id: 'global-voice-os-bar', role: 'dialog', hidden: false });
    const toast = makeEl({ id: 'mindful-acknowledge-toast', role: 'status', hidden: false });
    const topbar = makeEl({ id: 'ft-home-v2-topbar', hidden: false });
    const backdrop = makeEl({ id: 'help-center-backdrop', hidden: false });
    const confirmDlg = makeEl({ id: 'custom-confirm', role: 'dialog', attrs: { 'data-confirm-dialog': 'true' }, hidden: false });
    const helpCenter = makeEl({ id: 'help-center', role: 'dialog', hidden: false });

    for (const el of [voiceBar, toast, topbar, backdrop, confirmDlg]) {
      assert.equal(isExcludedFromPanelStack(el), true);
      assert.equal(isTrackablePanel(el), false);
    }
    assert.equal(isTrackablePanel(helpCenter), true);
  });
});

/**
 * Richer fake DOM: ownerDocument + getElementById + parent.children, so the
 * manager can pair a modal with its sibling backdrop.
 */
function createPairedDom() {
  const base = createFakeDom();
  const { doc, makeEl } = base;
  const byId = new Map();
  doc.body.children = doc.body.children ?? [];
  const children = [];
  doc.body.children = children;
  const origAppend = doc.body.appendChild;
  doc.body.appendChild = (el) => {
    origAppend(el);
    if (!children.includes(el)) children.push(el);
    if (el.id) byId.set(el.id, el);
    el.ownerDocument = doc;
    return el;
  };
  doc.getElementById = (id) => byId.get(id) ?? null;
  doc.defaultView = null;
  return { doc, makeEl };
}

describe('SC-07 modal + backdrop contract (PR #2988 CI fix)', () => {
  it('never demotes the Support modal below #yin-support-backdrop (dim 25, modal 26)', () => {
    const { doc, makeEl } = createPairedDom();
    const backdrop = makeEl({ id: 'yin-support-backdrop', className: 'yin-support-backdrop', hidden: true });
    backdrop.style.zIndex = String(Z.SUPPORT_DIM);
    const modal = makeEl({ id: 'yin-support-modal', className: 'yin-support-modal', role: 'dialog', hidden: true });
    modal.style.zIndex = String(Z.SUPPORT_MODAL);
    doc.body.appendChild(backdrop);
    doc.body.appendChild(modal);

    const mgr = initPanelFocusStackManager({ doc, root: doc.body });
    assert.equal(findPairedBackdrop(modal), backdrop);

    backdrop.hidden = false;
    modal.hidden = false;
    const z = mgr.bringToFront(modal);
    const backdropZ = Number.parseInt(backdrop.style.zIndex, 10);
    assert.ok(z > backdropZ, 'Support modal (' + z + ') must stay above its backdrop (' + backdropZ + ')');
    assert.ok(z >= Z.SUPPORT_MODAL, 'Support modal keeps at least its authored z-index');
    assert.equal(backdrop.style.zIndex, String(Z.SUPPORT_DIM), 'backdrop is never promoted');
    assert.equal(isTrackablePanel(backdrop), false);

    // Clicking a CTA inside the modal keeps it above the dim.
    const cta = makeEl({ id: 'yin-support-pro-cta', hidden: false });
    cta.parentElement = modal;
    doc.dispatchPointerDown(cta);
    assert.ok(Number.parseInt(modal.style.zIndex, 10) > backdropZ);
    mgr.destroy();
  });

  it('keeps other high-dim modal pairs (Journey log 31/32, feedback 25/26) above their own backdrops', () => {
    const { doc, makeEl } = createPairedDom();
    const jlBackdrop = makeEl({ id: 'journey-log-backdrop', hidden: true });
    jlBackdrop.style.zIndex = String(Z.JOURNEY_LOG_DIM);
    const journey = makeEl({ id: 'journey-log', role: 'dialog', hidden: true });
    journey.style.zIndex = String(Z.NARROW_STAGE);
    const fbBackdrop = makeEl({ id: 'in-app-feedback-backdrop', hidden: true });
    fbBackdrop.style.zIndex = String(Z.SUPPORT_DIM);
    const feedback = makeEl({ id: 'in-app-feedback', role: 'dialog', hidden: true });
    feedback.style.zIndex = String(Z.SUPPORT_MODAL);
    for (const el of [jlBackdrop, journey, fbBackdrop, feedback]) doc.body.appendChild(el);

    const mgr = initPanelFocusStackManager({ doc, root: doc.body });
    journey.hidden = false;
    mgr.bringToFront(journey);
    assert.ok(Number.parseInt(journey.style.zIndex, 10) > Z.JOURNEY_LOG_DIM);

    feedback.hidden = false;
    mgr.bringToFront(feedback);
    const zJ = Number.parseInt(journey.style.zIndex, 10);
    const zF = Number.parseInt(feedback.style.zIndex, 10);
    assert.ok(zJ > Z.JOURNEY_LOG_DIM, 'Journey log stays above its dim');
    assert.ok(zF > Z.SUPPORT_DIM, 'Feedback stays above its dim');
    assert.ok(zF > zJ, 'latest opened feedback sits above Journey log');
    assert.ok(zF <= PANEL_STACK_CEILING);
    mgr.destroy();
  });

  it('latest opened / clicked floating panel still comes to front above sibling panels, including modal pairs', () => {
    const { doc, makeEl } = createPairedDom();
    const backdrop = makeEl({ id: 'yin-support-backdrop', hidden: true });
    backdrop.style.zIndex = String(Z.SUPPORT_DIM);
    const modal = makeEl({ id: 'yin-support-modal', role: 'dialog', hidden: true });
    modal.style.zIndex = String(Z.SUPPORT_MODAL);
    const help = makeEl({ id: 'help-center', role: 'dialog', hidden: true });
    for (const el of [backdrop, modal, help]) doc.body.appendChild(el);

    const mgr = initPanelFocusStackManager({ doc, root: doc.body });
    modal.hidden = false;
    mgr.bringToFront(modal);
    help.hidden = false;
    mgr.bringToFront(help);
    assert.ok(
      Number.parseInt(help.style.zIndex, 10) > Number.parseInt(modal.style.zIndex, 10),
      'later opened Help Center sits above the Support modal'
    );
    mgr.bringToFront(modal);
    assert.ok(
      Number.parseInt(modal.style.zIndex, 10) > Number.parseInt(help.style.zIndex, 10),
      're-focused Support modal returns above Help Center'
    );
    assert.ok(Number.parseInt(modal.style.zIndex, 10) > Z.SUPPORT_DIM);
    assert.deepEqual(mgr.getStackOrder(), [help, modal]);
    mgr.destroy();
  });

  it('observer ignores its own z-index writes and does not self-loop', async () => {
    const OriginalMO = globalThis.MutationObserver;
    /** @type {any[]} */
    const instances = [];
    globalThis.MutationObserver = class {
      constructor(cb) {
        this.cb = cb;
        this.options = null;
        instances.push(this);
      }
      observe(_target, options) {
        this.options = options;
      }
      disconnect() {}
    };
    try {
      const { doc, makeEl } = createPairedDom();
      const a = makeEl({ id: 'help-center', role: 'dialog', hidden: true });
      doc.body.appendChild(a);
      const mgr = initPanelFocusStackManager({ doc, root: doc.body });
      assert.equal(instances.length, 1);
      assert.equal(instances[0].options.attributeOldValue, true);

      a.hidden = false;
      let deliveries = 0;
      const deliver = (records) => {
        deliveries += 1;
        instances[0].cb(records);
      };
      deliver([{ type: 'attributes', attributeName: 'hidden', target: a, oldValue: '' }]);
      const z1 = a.style.zIndex;
      assert.ok(Number.parseInt(z1, 10) >= PANEL_STACK_BASE);

      // Echo of our own z-index write: must be ignored, no further writes.
      let writes = 0;
      const style = a.style;
      let current = style.zIndex;
      Object.defineProperty(style, 'zIndex', {
        get: () => current,
        set: (v) => {
          writes += 1;
          current = v;
        },
        configurable: true
      });
      a.getAttribute = (k) => (k === 'style' ? 'z-index: ' + current + ';' : null);
      for (let i = 0; i < 5; i++) {
        deliver([{ type: 'attributes', attributeName: 'style', target: a, oldValue: '' }]);
      }
      assert.equal(writes, 0, 'own z-index echo must not rewrite style');
      assert.equal(deliveries, 6);
      mgr.destroy();
    } finally {
      globalThis.MutationObserver = OriginalMO;
    }
  });
});
