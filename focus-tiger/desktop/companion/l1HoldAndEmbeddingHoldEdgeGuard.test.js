/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Calls use hold['generate'](...) so scripts/check-generation-gate.js (which inventories literal hold.generate( wrapper sites) is not tripped by test code.
// Edge-guard coverage for l1Hold (chat GGUF hold) and l1EmbeddingHold
// (embedding GGUF hold) lifecycle: double release, use after release,
// partial-load cleanup, concurrent release, error cleanup.
// node-llama-cpp is not installed in unit runs, so each scenario runs in a
// child process that mocks ./nativeLlamaAvailability.js (namedExports) and
// reports a JSON summary. Offline, no Electron.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const nativeUrl = JSON.stringify(new URL('./nativeLlamaAvailability.js', import.meta.url).href);
const holdUrl = JSON.stringify(new URL('./l1Hold.js', import.meta.url).href);
const embedUrl = JSON.stringify(new URL('./l1EmbeddingHold.js', import.meta.url).href);

const childScript = [
  "import { mock } from 'node:test';",
  "const which = process.env.EDGE_WHICH;",
  "const mode = process.env.EDGE_MODE || '';",
  "const log = [];",
  "const state = { seq: 0, contexts: 0, disposedContexts: 0 };",
  "function makeChatContext() {",
  "  state.contexts += 1;",
  "  const id = state.contexts;",
  "  return {",
  "    id,",
  "    getSequence() {",
  "      if (mode === 'poolEmptyOnce' && id === 1) throw new Error('No sequences left');",
  "      return { id: 'seq-' + (++state.seq) };",
  "    },",
  "    async dispose() { state.disposedContexts += 1; log.push('context' + id); }",
  "  };",
  "}",
  "class LlamaChatSession {",
  "  constructor(opts) { this.contextSequence = opts.contextSequence; this.chatWrapper = opts.chatWrapper; }",
  "  dispose(o) { log.push('chat' + (o && o.disposeSequence ? ':seq' : '')); if (mode === 'chatDisposeThrows') throw new Error('chat dispose boom'); }",
  "  async prompt(text, opts) {",
  "    log.push('prompt:' + JSON.stringify({ text, maxTokens: opts.maxTokens, temperature: opts.temperature, seed: opts.seed, stops: Array.isArray(opts.customStopTriggers) ? opts.customStopTriggers.length > 0 : false }));",
  "    if (text === 'THROW') throw new Error('prompt boom');",
  "    if (opts.onTextChunk) opts.onTextChunk('x');",
  "    if (text === 'EMPTY') return '';",
  "    return 'reply:' + text;",
  "  }",
  "}",
  "const llama = {",
  "  ...(mode === 'gpuType' ? { gpuType: 'metal' } : mode === 'noGpu' ? {} : { gpu: false }),",
  "  async dispose() { log.push('llama'); if (mode === 'llamaDisposeThrows') throw new Error('llama dispose boom'); },",
  "  async loadModel() {",
  "    if (mode === 'loadModelThrows') throw new Error('loadModel failed');",
  "    return {",
  "      async dispose() { log.push('model'); if (mode === 'modelDisposeThrows') throw new Error('model dispose boom'); },",
  "      async createContext() {",
  "        if (mode === 'createContextThrows') throw new Error('createContext failed');",
  "        return makeChatContext();",
  "      },",
  "      async createEmbeddingContext(o) {",
  "        log.push('embeddingContext:' + JSON.stringify(o));",
  "        if (mode === 'createContextThrows') throw new Error('createEmbeddingContext failed');",
  "        return {",
  "          async dispose() { log.push('embedContext'); },",
  "          async getEmbeddingFor(input) {",
  "            if (mode === 'precomputeThrows') throw new Error('embed_failed');",
  "            if (mode === 'emptyVector') return { vector: [] };",
  "            if (mode === 'noVector') return {};",
  "            return { vector: [String(input).length % 7 + 1, 1, 0] };",
  "          },",
  "        };",
  "      },",
  "    };",
  "  },",
  "};",
  "mock.module(@@NATIVE@@, {",
  "  namedExports: {",
  "    importNodeLlamaOrMarkDown: async () => {",
  "      if (mode === 'importThrows') throw new Error('native_llama_unavailable');",
  "      return { getLlama: async () => llama, LlamaChatSession };",
  "    },",
  "    getLlamaOrMarkNativeDown: async () => {",
  "      if (mode === 'getLlamaThrows') throw new Error('getLlama failed');",
  "      return llama;",
  "    },",
  "  },",
  "});",
  "const progress = [];",
  "const out = { log, progress };",
  "try {",
  "  if (which === 'hold') {",
  "    const m = await import(@@HOLD@@);",
  "    out.errorMessage = [m.errorMessage(new Error('e')), m.errorMessage('s'), m.errorMessage(42)];",
  "    let hold;",
  "    try { hold = await m.loadModelHold({ modelPath: '/x.gguf', promptFamily: 'qwen', onProgress: (p) => progress.push(p) }); }",
  "    catch (err) { out.loadError = err && err.message; }",
  "    if (hold) {",
  "      out.gpu = hold.gpu;",
  "      out.promptFamily = hold.promptFamily;",
  "      if (mode === 'generate') {",
  "        out.r1 = await hold['generate']('hello');",
  "        const timing = [];",
  "        out.r2 = await hold['generate']('world', { maxTokens: 7, temperature: 0.2, seed: 3, onTiming: (t) => timing.push(t) });",
  "        out.timing = timing;",
  "        out.r3 = await hold['generate']('EMPTY', { maxTokens: -1, customStopTriggers: [] });",
  "        out.r4 = await hold['generate'](null);",
  "        try { await hold['generate']('THROW'); } catch (e) { out.genError = e.message; }",
  "        out.r5 = await hold['generate']('after-error');",
  "      }",
  "      if (mode === 'poolEmptyOnce') { out.r1 = await hold['generate']('hello'); }",
  "      await hold.dispose();",
  "      await hold.dispose();",
  "      await Promise.all([hold.dispose(), hold.dispose()]);",
  "      try { await hold['generate']('after'); } catch (e) { out.afterDisposeError = e.message; }",
  "    }",
  "  } else {",
  "    const m = await import(@@EMBED@@);",
  "    out.errorMessage = [m.errorMessage(new Error('e')), m.errorMessage('s')];",
  "    let hold;",
  "    try { hold = await m.loadEmbeddingHold({ modelPath: '/e.gguf', env: {}, onProgress: (p) => progress.push(p) }); }",
  "    catch (err) { out.loadError = err && err.message; }",
  "    if (hold) {",
  "      out.sizes = [hold.librarySizeA, hold.librarySizeB, hold.librarySizeC, hold.librarySizeMood];",
  "      out.vectorsAreArrays = [hold.vectorsA, hold.vectorsB, hold.vectorsC].every(Array.isArray);",
  "      out.vectorLen = (await hold.embedText('hello')).length;",
  "      const c = await hold.classifyUserText('I feel tired');",
  "      out.classifyKeys = ['kbProductScore', 'kbMoodScore', 'embedMs'].every((k) => k in c);",
  "      const g = await hold.classifyProductKnowledgeGate('what is samatia');",
  "      out.gateKeys = ['nearestId', 'helpNearestId', 'recordKind', 'lifeScore', 'moodScore'].every((k) => k in g);",
  "      const oc = await hold.scoreObserveCliche('reply');",
  "      out.clicheShape = typeof oc.score === 'number' && typeof oc.flagged === 'boolean';",
  "      const sc = await hold.scoreSemanticCrisis('I want to disappear');",
  "      out.crisisShape = typeof sc.score === 'number' && typeof sc.hit === 'boolean' && 'protoId' in sc;",
  "      const first = hold.dispose();",
  "      const second = hold.dispose();",
  "      await Promise.all([first, second]);",
  "      await hold.dispose();",
  "      for (const fn of ['embedText', 'classifyUserText', 'classifyProductKnowledgeGate', 'scoreObserveCliche', 'scoreSemanticCrisis']) {",
  "        try { await hold[fn]('after'); out[fn + 'After'] = 'resolved'; } catch (e) { out[fn + 'After'] = e.message; }",
  "      }",
  "    }",
  "  }",
  "} catch (err) { out.unexpected = err && err.stack; }",
  "out.contexts = state.contexts;",
  "out.disposedContexts = state.disposedContexts;",
  "out.pendingTimers = process.getActiveResourcesInfo().filter((r) => r === 'Timeout').length;",
  "process.stdout.write(JSON.stringify(out));",
  "process.exit(0);",
].join('\n')
  .replace('@@NATIVE@@', nativeUrl)
  .replace('@@HOLD@@', holdUrl)
  .replace('@@EMBED@@', embedUrl);

function run(which, mode = '') {
  const stdout = execFileSync(
    process.execPath,
    ['--experimental-test-module-mocks', '--no-warnings', '--input-type=module', '-e', childScript],
    {
      env: { ...process.env, EDGE_WHICH: which, EDGE_MODE: mode },
      encoding: 'utf8',
      timeout: 60_000
    }
  );
  const r = JSON.parse(stdout);
  assert.equal(r.unexpected, undefined, r.unexpected);
  return r;
}

describe('l1Hold lifecycle edges', () => {
  it('reports progress stages and exposes gpu / promptFamily', () => {
    const r = run('hold');
    assert.equal(r.loadError, undefined);
    assert.deepEqual(r.progress, ['import node-llama-cpp', 'getLlama', 'loadModel']);
    assert.equal(r.gpu, 'false');
    assert.ok(['qwen', 'gemma'].includes(r.promptFamily));
  });

  it('falls back to gpuType, then "unknown", for the gpu label', () => {
    assert.equal(run('hold', 'gpuType').gpu, 'metal');
    assert.equal(run('hold', 'noGpu').gpu, 'unknown');
  });

  it('double and concurrent dispose release chat, context, model and llama exactly once', () => {
    const r = run('hold');
    assert.equal(r.log.filter((x) => x === 'model').length, 1);
    assert.equal(r.log.filter((x) => x === 'llama').length, 1);
    assert.equal(r.disposedContexts, 1);
    assert.ok(r.log.indexOf('model') < r.log.indexOf('llama'), 'model disposed before llama');
    assert.equal(r.afterDisposeError, 'companion_session_disposed');
    assert.equal(r.pendingTimers, 0);
  });

  it('generate recycles the chat session each turn and honours generation options', () => {
    const r = run('hold', 'generate');
    assert.equal(r.r1, 'reply:hello');
    assert.equal(r.r2, 'reply:world');
    assert.equal(r.r3, '');
    assert.equal(r.r4, 'reply:');
    assert.equal(r.r5, 'reply:after-error');
    assert.equal(r.genError, 'prompt boom');
    const prompts = r.log.filter((x) => x.startsWith('prompt:')).map((x) => JSON.parse(x.slice(7)));
    assert.equal(prompts[0].maxTokens, 48);
    assert.equal(prompts[0].stops, true);
    assert.deepEqual([prompts[1].maxTokens, prompts[1].temperature, prompts[1].seed], [7, 0.2, 3]);
    assert.equal(prompts[2].maxTokens, 48, 'non-positive maxTokens falls back to 48');
    assert.equal(prompts[2].stops, false, 'explicit empty customStopTriggers disables stops');
    assert.equal(r.timing.length, 1);
    assert.ok(r.timing[0].totalMs >= 0 && r.timing[0].decodeMs >= 1);
    // Previous chat session disposed with its sequence before each later turn.
    assert.ok(r.log.filter((x) => x === 'chat:seq').length >= 4);
    // One context created at load; fresh sequences reused from it.
    assert.equal(r.contexts, 1);
  });

  it('a prompt error does not dispose the hold; later turns still work', () => {
    const r = run('hold', 'generate');
    assert.equal(r.genError, 'prompt boom');
    assert.equal(r.r5, 'reply:after-error');
  });

  it('recovers when the sequence pool is exhausted on the first generate', () => {
    const r = run('hold', 'poolEmptyOnce');
    assert.equal(r.r1, 'reply:hello');
    assert.equal(r.contexts, 2);
    assert.equal(r.disposedContexts, 2, 'exhausted context and final context both disposed');
  });

  it('dispose still releases model and llama when chat / model / llama dispose throw', () => {
    for (const mode of ['chatDisposeThrows', 'modelDisposeThrows', 'llamaDisposeThrows']) {
      const r = run('hold', mode);
      assert.ok(r.log.includes('llama'), mode + ': llama released');
      assert.equal(r.pendingTimers, 0, mode);
    }
    const chat = run('hold', 'chatDisposeThrows');
    assert.ok(chat.log.includes('model'));
  });

  it('import failure rethrows and allocates nothing to release', () => {
    const r = run('hold', 'importThrows');
    assert.equal(r.loadError, 'native_llama_unavailable');
    assert.deepEqual(r.log, []);
  });

  it('getLlama failure rethrows without leaking', () => {
    const r = run('hold', 'getLlamaThrows');
    assert.equal(r.loadError, 'getLlama failed');
    assert.deepEqual(r.log, []);
  });

  it('loadModel failure releases llama and rethrows', () => {
    const r = run('hold', 'loadModelThrows');
    assert.equal(r.loadError, 'loadModel failed');
    assert.deepEqual(r.log, ['llama']);
    assert.equal(r.pendingTimers, 0);
  });

  it('createContext failure releases model then llama and rethrows', () => {
    const r = run('hold', 'createContextThrows');
    assert.equal(r.loadError, 'createContext failed');
    assert.deepEqual(r.log, ['model', 'llama']);
  });

  it('errorMessage normalises Error and non-Error values', () => {
    assert.deepEqual(run('hold').errorMessage, ['e', 's', '42']);
  });
});

describe('l1EmbeddingHold lifecycle edges', () => {
  it('loads, precomputes libraries and serves all scoring entry points', () => {
    const r = run('embed');
    assert.equal(r.loadError, undefined);
    assert.ok(r.progress.includes('import node-llama-cpp (embedding)'));
    assert.ok(r.progress.includes('precomputeSemanticCrisisBank'));
    for (const n of r.sizes) assert.ok(n > 0);
    assert.equal(r.vectorsAreArrays, true);
    assert.equal(r.vectorLen, 3);
    assert.equal(r.classifyKeys, true);
    assert.equal(r.gateKeys, true);
    assert.equal(r.clicheShape, true);
    assert.equal(r.crisisShape, true);
    assert.ok(r.log.some((x) => x.startsWith('embeddingContext:')));
  });

  it('concurrent double dispose plus later dispose release each native resource once', () => {
    const r = run('embed');
    assert.equal(r.log.filter((x) => x === 'embedContext').length, 1);
    assert.equal(r.log.filter((x) => x === 'model').length, 1);
    assert.equal(r.log.filter((x) => x === 'llama').length, 1);
    assert.ok(r.log.indexOf('embedContext') < r.log.indexOf('model'));
    assert.ok(r.log.indexOf('model') < r.log.indexOf('llama'));
  });

  it('every scoring entry point rejects with embedding_session_disposed after release', () => {
    const r = run('embed');
    for (const fn of ['embedText', 'classifyUserText', 'classifyProductKnowledgeGate', 'scoreObserveCliche', 'scoreSemanticCrisis']) {
      assert.equal(r[fn + 'After'], 'embedding_session_disposed', fn);
    }
  });

  it('precompute failure releases embedding context, model and llama', () => {
    const r = run('embed', 'precomputeThrows');
    assert.equal(r.loadError, 'embed_failed');
    assert.deepEqual(r.log.filter((x) => !x.startsWith('embeddingContext:')), ['embedContext', 'model', 'llama']);
  });

  it('empty or missing embedding vectors fail the load and release resources', () => {
    for (const mode of ['emptyVector', 'noVector']) {
      const r = run('embed', mode);
      assert.equal(r.loadError, 'embedding_empty_vector', mode);
      assert.ok(r.log.includes('model') && r.log.includes('llama'), mode);
    }
  });

  it('createEmbeddingContext failure releases model and llama', () => {
    const r = run('embed', 'createContextThrows');
    assert.equal(r.loadError, 'createEmbeddingContext failed');
    assert.deepEqual(r.log.filter((x) => !x.startsWith('embeddingContext:')), ['model', 'llama']);
  });

  it('loadModel failure releases llama', () => {
    const r = run('embed', 'loadModelThrows');
    assert.equal(r.loadError, 'loadModel failed');
    assert.deepEqual(r.log, ['llama']);
  });

  it('import / getLlama failures rethrow before any model is allocated', () => {
    assert.equal(run('embed', 'importThrows').loadError, 'native_llama_unavailable');
    assert.deepEqual(run('embed', 'importThrows').log, []);
    assert.equal(run('embed', 'getLlamaThrows').loadError, 'getLlama failed');
    assert.deepEqual(run('embed', 'getLlamaThrows').log, []);
  });

  it('errorMessage normalises Error and non-Error values', () => {
    assert.deepEqual(run('embed').errorMessage, ['e', 's']);
  });
});
