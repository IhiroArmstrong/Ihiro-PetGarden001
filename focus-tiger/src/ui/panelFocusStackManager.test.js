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
