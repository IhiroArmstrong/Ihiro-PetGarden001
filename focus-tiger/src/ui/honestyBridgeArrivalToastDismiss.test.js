/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Honesty bridge Yes -> Arrival: the center "Quiet time elsewhere counts, too."
// acknowledgement must be dismissed as soon as #arrival-practice mounts, and its
// auto-hide timer cancelled. Pure Node (node:test) with a tiny in-memory DOM.

import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import {
  MindfulAcknowledgeToast,
  MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE
} from './MindfulAcknowledgeToast.js';

const RECORDED = 'Quiet time elsewhere counts, too.';

function installDom() {
  const observers = [];
  class FakeMutationObserver {
    constructor(cb) {
      this.cb = cb;
      this.connected = false;
    }
    observe(target, opts) {
      this.target = target;
      this.opts = opts;
      this.connected = true;
      observers.push(this);
    }
    disconnect() {
      this.connected = false;
    }
  }
  const doc = {
    nodeType: 9,
    head: null,
    body: null,
    createElement(tag) {
      const el = {
        tagName: String(tag).toUpperCase(),
        nodeType: 1,
        ownerDocument: doc,
        children: [],
        parentNode: null,
        id: '',
        dataset: {},
        style: {},
        attrs: {},
        setAttribute(k, v) {
          this.attrs[k] = String(v);
        },
        appendChild(child) {
          child.parentNode = this;
          this.children.push(child);
          for (const o of observers) {
            if (o.connected) o.cb([{ addedNodes: [child] }]);
          }
          return child;
        },
        remove() {
          if (!this.parentNode) return;
          const i = this.parentNode.children.indexOf(this);
          if (i >= 0) this.parentNode.children.splice(i, 1);
          this.parentNode = null;
        },
        getBoundingClientRect() {
          return { top: 0, left: 0, width: 100, height: 40 };
        },
        querySelector(sel) {
          const id = sel.startsWith('#') ? sel.slice(1) : null;
          const walk = (n) => {
            for (const c of n.children) {
              if (id && c.id === id) return c;
              const hit = walk(c);
              if (hit) return hit;
            }
            return null;
          };
          return walk(this);
        }
      };
      return el;
    },
    getElementById() {
      return null;
    }
  };
  doc.body = doc.createElement('body');
  doc.documentElement = doc.createElement('html');
  globalThis.document = doc;
  globalThis.window = globalThis;
  globalThis.MutationObserver = FakeMutationObserver;
  globalThis.matchMedia = () => ({ matches: false });
  return { doc, observers };
}

function mountArrival(doc) {
  const overlay = doc.createElement('div');
  overlay.id = 'ui-overlay';
  doc.body.appendChild(overlay);
  const arrival = doc.createElement('div');
  arrival.id = 'arrival-practice';
  overlay.appendChild(arrival);
  return arrival;
}

describe('Honesty bridge Yes -> Arrival dismisses the recorded acknowledgement', () => {
  let env;
  beforeEach(() => {
    env = installDom();
    mock.timers.enable({ apis: ['setTimeout'] });
  });
  afterEach(() => {
    mock.timers.reset();
  });

  it('dismisses the visible center HONESTY_CHECKIN_RECORDED toast when #arrival-practice mounts and cancels its timer', () => {
    const container = env.doc.createElement('div');
    env.doc.body.appendChild(container);
    const toast = new MindfulAcknowledgeToast(container);
    toast.show(RECORDED, {
      placement: MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE,
      visibleMs: 4500
    });
    assert.equal(toast.element.style.opacity, '1');
    assert.notEqual(toast.hideTimer, null);

    mountArrival(env.doc);

    assert.equal(toast.element.style.opacity, '0');
    assert.equal(toast.hideTimer, null, 'auto-hide timer cancelled');
  });

  it('a cancelled timer does not hide a later toast early', () => {
    const container = env.doc.createElement('div');
    env.doc.body.appendChild(container);
    const toast = new MindfulAcknowledgeToast(container);
    toast.show(RECORDED, { placement: 'center', visibleMs: 4500 });
    mountArrival(env.doc);
    assert.equal(toast.hideTimer, null);
    mock.timers.tick(5000);
    toast.show('Later note', { placement: 'center', visibleMs: 4000 });
    mock.timers.tick(1000);
    assert.equal(toast.element.style.opacity, '1');
  });

  it('keeps the toast when Arrival is not entered (bridge dismissed or No)', () => {
    const container = env.doc.createElement('div');
    env.doc.body.appendChild(container);
    const toast = new MindfulAcknowledgeToast(container);
    toast.show(RECORDED, { placement: 'center', visibleMs: 4500 });
    const bridge = env.doc.createElement('div');
    bridge.id = 'honesty-bridge-cta';
    env.doc.body.appendChild(bridge);
    bridge.remove();
    mock.timers.tick(1000);
    assert.equal(toast.element.style.opacity, '1');
    mock.timers.tick(4000);
    assert.equal(toast.element.style.opacity, '0', 'normal auto-hide still runs');
  });

  it('does not touch a bottom toast when Arrival mounts', () => {
    const container = env.doc.createElement('div');
    env.doc.body.appendChild(container);
    const toast = new MindfulAcknowledgeToast(container);
    toast.show('Bottom note', { visibleMs: 4000 });
    mountArrival(env.doc);
    assert.equal(toast.element.style.opacity, '1');
    assert.notEqual(toast.hideTimer, null);
  });

  it('does not dismiss a center toast that is already hidden', () => {
    const container = env.doc.createElement('div');
    env.doc.body.appendChild(container);
    const toast = new MindfulAcknowledgeToast(container);
    toast.show(RECORDED, { placement: 'center', visibleMs: 1000 });
    mock.timers.tick(1000);
    assert.equal(toast.dismissCenterAcknowledgement(), false);
  });

  it('dispose disconnects the Arrival observer', () => {
    const container = env.doc.createElement('div');
    env.doc.body.appendChild(container);
    const toast = new MindfulAcknowledgeToast(container);
    assert.equal(env.observers.length, 1);
    toast.dispose();
    assert.equal(env.observers[0].connected, false);
  });
});
