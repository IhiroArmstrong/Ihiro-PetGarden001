/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guard for the long-lived L1/L2 child (desktop/companion/l1Child.js).
 * The child entry runs from a temp dir with stubbed download / hold modules, so no
 * GGUF, node-llama-cpp or network is needed. Covers malformed NDJSON commands
 * (invalid JSON, JSON null / arrays / primitives), unknown commands, ensure /
 * unload / quit lifecycle, generate after unload, and parent stdin close.
 */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const NL = String.fromCharCode(10);

let dir = '';

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'ft-l1child-edge-'));
  copyFileSync(join(here, 'l1Child.js'), join(dir, 'l1Child.js'));
  copyFileSync(join(here, 'nativeLlamaAvailability.js'), join(dir, 'nativeLlamaAvailability.js'));
  const files = {
    'l0EmbeddingConfig.js':
      "export const L0_EMBEDDING_MODEL_FILENAME='e.gguf';\nexport const L0_EMBEDDING_MODEL_MIN_BYTES=1;\nexport const L0_EMBEDDING_MODEL_URLS=['u'];\n",
    'l0Config.js':
      "export const L0_MODEL_FILENAME='m.gguf';\nexport const L0_MODEL_URLS=['u'];\nexport const L1_ENSURE_READY_TIMEOUT_MS=30000;\n",
    'l0Download.js':
      "export function isGgufCachedAt(){return true;}\nexport async function ensureGgufDownloaded(p){return {path:p,bytes:1,downloaded:false};}\n",
    'l0ModelDir.js':
      "export function resolveCompanionL0ModelDir(){return '/nonexistent-ft-l1child-edge';}\n",
    'l1Hold.js':
      "export function errorMessage(e){return e instanceof Error? e.message : String(e);}\n" +
      "export async function loadModelHold(){ return { dispose: async()=>{ if(process.env.FT_EDGE_DISPOSE_FAIL) throw new Error('dispose boom'); }, generate: async(prompt,opts)=>{ if(prompt==='THROW') throw new Error('gen boom'); opts?.onTiming?.({ttftMs:1,totalMs:2}); return 'echo:'+prompt; } }; }\n",
    'l1EmbeddingHold.js':
      "export function errorMessage(e){return e instanceof Error? e.message : String(e);}\n" +
      "export async function loadEmbeddingHold(){ return { dispose: async()=>{}, classifyUserText: async()=>({bucket:'A'}), classifyProductKnowledgeGate: async()=>({isProduct:true}), scoreObserveCliche: async()=>({score:0.1}), scoreSemanticCrisis: async()=>({score:0.1}) }; }\n",
    'l1LlamaWorkGate.js':
      "export function createLlamaWorkGate(){ return { run: async(_k,fn)=>fn() }; }\n"
  };
  for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), body);
});

after(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

/**
 * Spawn the stubbed child, send lines, then either send quit or close stdin.
 * Resolves with exit info and parsed NDJSON events. Kills the child on timeout.
 */
function runChild(lines, { closeStdin = false, env = {}, timeoutMs = 8000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [join(dir, 'l1Child.js')], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, ...env }
    });
    let out = '';
    let err = '';
    let timedOut = false;
    child.stdout.on('data', (d) => {
      out += d;
    });
    child.stderr.on('data', (d) => {
      err += d;
    });
    child.stdin.on('error', () => {});
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on('exit', (code, signal) => {
      clearTimeout(timer);
      const events = out
        .split(NL)
        .filter(Boolean)
        .map((l) => {
          try {
            return JSON.parse(l);
          } catch {
            return { event: 'unparsed', raw: l };
          }
        });
      resolve({ code, signal, timedOut, events, stderr: err });
    });
    setTimeout(() => {
      for (const l of lines) child.stdin.write(l + NL);
      if (closeStdin) child.stdin.end();
    }, 150);
  });
}

const names = (events) => events.map((e) => e.event);
const find = (events, pred) => events.filter(pred);

describe('l1Child edge: startup and lifecycle', () => {
  it('announces idle l1_child_ready on startup', async () => {
    const r = await runChild(['quit']);
    assert.equal(r.timedOut, false);
    assert.deepEqual(r.events[0], { event: 'status', phase: 'idle', message: 'l1_child_ready' });
  });

  it('ensure loads once and re-emits ready without reloading when already held', async () => {
    const r = await runChild(['ensure', 'ensure', 'quit']);
    assert.equal(r.code, 0);
    assert.equal(find(r.events, (e) => e.event === 'ready').length, 2);
    assert.equal(find(r.events, (e) => e.event === 'status' && e.message === 'cached').length, 1);
  });

  it('unload without a session still reports unloaded + idle', async () => {
    const r = await runChild(['unload', 'quit']);
    assert.equal(r.code, 0);
    assert.ok(names(r.events).includes('unloaded'));
  });

  it('quit unloads then exits 0', async () => {
    const r = await runChild(['ensure', 'quit']);
    assert.equal(r.code, 0);
    assert.equal(r.signal, null);
    const tail = names(r.events).slice(-3);
    assert.deepEqual(tail, ['status', 'unloaded', 'status']);
  });

  it('quit still exits 0 when dispose throws, reporting the unload message', async () => {
    const r = await runChild(['ensure', 'quit'], { env: { FT_EDGE_DISPOSE_FAIL: '1' } });
    assert.equal(r.code, 0);
    assert.ok(r.events.some((e) => e.phase === 'unloading' && e.message === 'dispose boom'));
    assert.ok(names(r.events).includes('unloaded'));
  });

  it('exits promptly when the parent closes stdin (no orphan child holding the model)', async () => {
    const r = await runChild(['ensure'], { closeStdin: true, timeoutMs: 5000 });
    assert.equal(r.timedOut, false, 'child stayed alive after stdin end');
    assert.equal(r.code, 0);
  });

  it('ignores blank lines and unknown commands without emitting errors', async () => {
    const r = await runChild(['', '   ', 'frobnicate', 'ENSURE', 'quit']);
    assert.equal(r.code, 0);
    assert.equal(names(r.events).includes('error'), false);
    assert.equal(names(r.events).includes('ready'), false);
  });
});

describe('l1Child edge: malformed command payloads', () => {
  it('invalid JSON yields the command-specific *_error with empty id, child stays usable', async () => {
    const r = await runChild([
      'ensure',
      'generate {bad',
      'classify-read-tool {bad',
      'semantic-shadow-classify {bad',
      'product-knowledge-gate {bad',
      'score-observe-cliche {bad',
      'semantic-crisis-score {bad',
      'classify-read-tool {bad',
      'generate {"id":"ok","prompt":"hi"}',
      'quit'
    ]);
    assert.equal(r.code, 0);
    const expect = [
      ['generate_error', 'invalid_generate_payload'],
      ['classify_error', 'invalid_classify_payload'],
      ['semantic_shadow_error', 'invalid_semantic_shadow_payload'],
      ['product_knowledge_gate_error', 'invalid_product_knowledge_gate_payload'],
      ['observe_cliche_error', 'invalid_observe_cliche_payload'],
      ['semantic_crisis_error', 'invalid_semantic_crisis_payload']
    ];
    for (const [event, message] of expect) {
      assert.ok(
        r.events.some((e) => e.event === event && e.message === message && e.id === ''),
        `missing ${event} ${message}`
      );
    }
    assert.ok(r.events.some((e) => e.event === 'generated' && e.id === 'ok' && e.text === 'echo:hi'));
  });

  it('commands split across stdin chunks are reassembled by newline', async () => {
    const r = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [join(dir, 'l1Child.js')], { stdio: ['pipe', 'pipe', 'pipe'] });
      let out = '';
      child.stdout.on('data', (d) => {
        out += d;
      });
      const timer = setTimeout(() => child.kill('SIGKILL'), 8000);
      child.on('error', reject);
      child.on('exit', (code) => {
        clearTimeout(timer);
        resolve({ code, events: out.split(NL).filter(Boolean).map((l) => JSON.parse(l)) });
      });
      setTimeout(() => {
        child.stdin.write('ens');
        setTimeout(() => child.stdin.write('ure' + NL + 'generate {"id":"sp","prompt":"x"}' + NL + 'qu'), 50);
        setTimeout(() => child.stdin.write('it' + NL), 100);
      }, 150);
    });
    assert.equal(r.code, 0);
    assert.ok(r.events.some((e) => e.event === 'ready'));
    assert.ok(r.events.some((e) => e.event === 'generated' && e.id === 'sp'));
  });

  it('generate THROW prompt reports generate_error with the request id and keeps serving', async () => {
    const r = await runChild([
      'ensure',
      'generate {"id":"t1","prompt":"THROW"}',
      'generate {"id":"t2","prompt":"ok"}',
      'quit'
    ]);
    assert.equal(r.code, 0);
    assert.ok(r.events.some((e) => e.event === 'generate_error' && e.id === 't1' && e.message === 'gen boom'));
    assert.ok(r.events.some((e) => e.event === 'generated' && e.id === 't2'));
  });

  it('generate after unload transparently re-ensures the model', async () => {
    const r = await runChild(['ensure', 'unload', 'generate {"id":"re","prompt":"again"}', 'quit']);
    assert.equal(r.code, 0);
    assert.ok(r.events.some((e) => e.event === 'generated' && e.id === 're' && e.text === 'echo:again'));
  });

  it('non-string id is normalized to empty string', async () => {
    const r = await runChild(['ensure', 'generate {"id":42,"prompt":"n"}', 'quit']);
    assert.ok(r.events.some((e) => e.event === 'generated' && e.id === ''));
  });

  it('shadow / gate / crisis commands reject empty text with empty_text', async () => {
    // No trailing quit: quit exits on the main chain and can cut off shadow-chain replies.
    const r = await runChild(
      [
        'ensure-embedding',
        'semantic-shadow-classify {"id":"a","text":"   "}',
        'product-knowledge-gate {"id":"b"}',
        'score-observe-cliche {"id":"c","text":""}',
        'semantic-crisis-score {"id":"d","text":null}'
      ],
      { closeStdin: true }
    );
    assert.equal(r.code, 0);
    for (const [event, id] of [
      ['semantic_shadow_error', 'a'],
      ['product_knowledge_gate_error', 'b'],
      ['observe_cliche_error', 'c'],
      ['semantic_crisis_error', 'd']
    ]) {
      assert.ok(
        r.events.some((e) => e.event === event && e.id === id && e.message === 'empty_text'),
        `missing empty_text for ${event}`
      );
    }
  });

  it('shadow classify before ensure-embedding reports embedding_not_ready instead of crashing', async () => {
    const r = await runChild(['semantic-shadow-classify {"id":"s","text":"hello"}', 'quit']);
    assert.equal(r.code, 0);
    assert.ok(
      r.events.some((e) => e.event === 'semantic_shadow_error' && e.id === 's' && e.message === 'embedding_not_ready')
    );
  });

  it('score-observe-cliche before embedding is ready is skipped, not an error', async () => {
    const r = await runChild(['score-observe-cliche {"id":"o","text":"hello"}', 'quit']);
    assert.equal(r.code, 0);
    assert.ok(
      r.events.some(
        (e) => e.event === 'observe_cliche_scored' && e.id === 'o' && e.skipped === true && e.reason === 'embedding_not_ready'
      )
    );
  });

  // Observation (not asserted as a requirement): a syntactically valid but non-object
  // payload such as `generate null` makes the child emit a generic {event:'error'}
  // with a JS TypeError message instead of generate_error. The parent runtime only
  // writes JSON.stringify(object) lines and maps generic 'error' to failing pending
  // waiters, so this is not reachable from product code. Recorded in the issue entry.
  it('JSON null payloads never crash the child process', async () => {
    const r = await runChild([
      'ensure',
      'generate null',
      'classify-read-tool null',
      'semantic-shadow-classify null',
      'product-knowledge-gate null',
      'semantic-crisis-score null',
      'generate 5',
      'generate "str"',
      'generate {"id":"after","prompt":"still"}',
      'quit'
    ]);
    assert.equal(r.timedOut, false);
    assert.equal(r.code, 0);
    assert.equal(r.events.some((e) => e.event === 'unparsed'), false);
    assert.ok(r.events.some((e) => e.event === 'generated' && e.id === 'after'));
  });
});
