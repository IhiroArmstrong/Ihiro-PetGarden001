/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Test-only loader: node-llama-cpp is not installed on the shared box, so map it
// to an in-memory stub whose behaviour is driven by globalThis.__ftFakeLlama.
const STUB_URL = 'ft-fake:node-llama-cpp';

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'node-llama-cpp') return { url: STUB_URL, shortCircuit: true };
  return nextResolve(specifier, context);
}

export async function load(url, context, nextLoad) {
  if (url === STUB_URL) {
    return {
      format: 'module',
      shortCircuit: true,
      source: 'export async function getLlama() { return globalThis.__ftFakeLlama; }\n'
    };
  }
  return nextLoad(url, context);
}
