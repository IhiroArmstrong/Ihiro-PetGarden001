/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const mockModuleHooks = {
  resolve(specifier, context, nextResolve) {
    if (specifier.endsWith('breath-halo.css?inline')) {
      return { url: 'mock://breath-halo-css', shortCircuit: true };
    }
    if (specifier === 'lit') {
      return { url: 'mock://lit-stub', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'mock://breath-halo-css') {
      return { format: 'module', shortCircuit: true, source: 'export default "";' };
    }
    if (url === 'mock://lit-stub') {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export class LitElement {
            constructor() {
              this.isConnected = false;
              this._attrs = new Map();
              this._events = [];
              this.style = { setProperty() {} };
            }
            connectedCallback() { this.isConnected = true; }
            disconnectedCallback() { this.isConnected = false; }
            setAttribute(k, v) { this._attrs.set(k, v); }
            removeAttribute(k) { this._attrs.delete(k); }
            requestUpdate() {}
            dispatchEvent(ev) { this._events.push(ev); return true; }
          }
          export const html = () => '';
          export const css = () => '';
          export const unsafeCSS = () => '';
          export const nothing = '';
        `
      };
    }
    return nextLoad(url, context);
  }
};

// Node 20 (CI) has no module.registerHooks; module.register runs the same
// resolve/load hooks from a data: URL loader and works on Node 20 and newer.
register(
  'data:text/javascript,' +
    encodeURIComponent(
      `export function ${mockModuleHooks.resolve.toString()}\nexport function ${mockModuleHooks.load.toString()}\n`
    ),
  import.meta.url
);

test('BreathPacerElement avoids duplicate engine start on initial render and does not restart while disconnected', async () => {
  const { BreathPacerElement } = await import('./breath-pacer.js');
  const el = new BreathPacerElement();

  el.connectedCallback();
  const initialEvents = el._events.filter((e) => e.type === 'breath-phase-change').length;
  assert.equal(initialEvents, 1);

  // Initial Lit updated() has previous value undefined for preset/cycles; must not restart engine
  el.updated(new Map([['preset', undefined], ['cycles', undefined]]));
  const afterInitialUpdate = el._events.filter((e) => e.type === 'breath-phase-change').length;
  assert.equal(afterInitialUpdate, 1);

  // Disconnect tears down engine
  el.disconnectedCallback();
  assert.equal(el._engine, null);

  // Changing preset while disconnected must not start a leaked interval timer
  el.preset = 'deep';
  el.updated(new Map([['preset', 'natural']]));
  assert.equal(el._engine, null);

  // Dismiss tears down engine + unsubscribes
  el.connectedCallback();
  el._onDismiss();
  assert.equal(el._engine, null);
  assert.equal(el._unsubEngine, null);
});
