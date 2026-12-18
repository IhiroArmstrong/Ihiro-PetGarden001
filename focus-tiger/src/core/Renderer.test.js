/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

let rendererDisposed = 0;
let lastSetSize = null;

const mockModuleHooks = {
  resolve(specifier, context, nextResolve) {
    if (specifier === 'three') {
      return { url: 'mock://three-renderer-test', shortCircuit: true };
    }
    if (specifier === 'three/addons/environments/RoomEnvironment.js') {
      return { url: 'mock://room-env-test', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'mock://three-renderer-test') {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export const SRGBColorSpace = 'srgb';
          export const ACESFilmicToneMapping = 4;
          export class WebGLRenderer {
            constructor() { this.domElement = {}; this._disposed = false; }
            setPixelRatio() {}
            setSize(w, h) { globalThis.__lastSetSize = [w, h]; }
            dispose() { globalThis.__rendererDisposed = (globalThis.__rendererDisposed || 0) + 1; }
          }
          export class PerspectiveCamera {
            constructor(fov, aspect) {
              this.aspect = aspect;
              this.position = { set() {} };
            }
            lookAt() {}
            updateProjectionMatrix() {}
          }
          export class HemisphereLight {}
          export class AmbientLight {}
          export class DirectionalLight { constructor() { this.position = { set() {} }; } }
          export class PMREMGenerator {
            compileEquirectangularShader() {}
            fromScene() { throw new Error('webgl-lost'); }
            dispose() { globalThis.__pmremDisposed = (globalThis.__pmremDisposed || 0) + 1; }
          }
        `
      };
    }
    if (url === 'mock://room-env-test') {
      return {
        format: 'module',
        shortCircuit: true,
        source: `
          export class RoomEnvironment {
            dispose() { globalThis.__roomEnvDisposed = (globalThis.__roomEnvDisposed || 0) + 1; }
          }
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

test('createRenderer guards 0x0 viewport aspect, removes resize listener on dispose, and setupSceneEnvironment disposes on error', async () => {
  const listeners = new Map();
  const prevWindow = globalThis.window;
  globalThis.__rendererDisposed = 0;
  globalThis.__lastSetSize = null;
  globalThis.__pmremDisposed = 0;
  globalThis.__roomEnvDisposed = 0;
  globalThis.window = {
    devicePixelRatio: 2,
    addEventListener(type, fn) {
      listeners.set(type, (listeners.get(type) || 0) + 1);
      listeners.set(type + ':fn', fn);
    },
    removeEventListener(type, fn) {
      if (listeners.get(type + ':fn') === fn) {
        listeners.set(type, Math.max(0, (listeners.get(type) || 0) - 1));
      }
    }
  };

  try {
    const { createRenderer, setupSceneEnvironment } = await import('./Renderer.js');
    const container = { clientWidth: 0, clientHeight: 0, appendChild() {} };
    const result = createRenderer(container);

    assert.equal(Number.isFinite(result.camera.aspect), true);
    assert.ok(result.camera.aspect > 0);
    assert.equal(listeners.get('resize'), 1);

    // Resize to 0x0 should not poison aspect with NaN
    result.camera.aspect = 1.5;
    container.clientWidth = 0;
    container.clientHeight = 0;
    result.onResize();
    assert.equal(result.camera.aspect, 1.5);

    // dispose() removes resize listener and disposes renderer
    assert.equal(typeof result.dispose, 'function');
    result.dispose();
    assert.equal(listeners.get('resize'), 0);
    assert.equal(globalThis.__rendererDisposed, 1);

    // setupSceneEnvironment disposes temporary resources even when fromScene throws
    assert.throws(() => setupSceneEnvironment(result.renderer, {}), /webgl-lost/);
    assert.equal(globalThis.__pmremDisposed, 1);
    assert.equal(globalThis.__roomEnvDisposed, 1);
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    delete globalThis.__rendererDisposed;
    delete globalThis.__lastSetSize;
    delete globalThis.__pmremDisposed;
    delete globalThis.__roomEnvDisposed;
  }
});
