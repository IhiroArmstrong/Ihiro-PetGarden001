/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T124: promptFamily must follow the GGUF actually loaded (e.g. --model Qwen3-1.7B
// while the active profile default is Gemma4). Relates to #639.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

import { L0_PROMPT_FAMILY } from './l0Config.js';
import {
  resolveHoldPromptFamily,
  resolvePromptFamilyForModelPath
} from './l2PromptAdapter.js';
import { buildReflectionCompanionPrompt } from './l2Persona.js';
import { resolveRelevanceEvalModelPath } from '../scripts/audit-local-ai-relevance-pack.js';
import { runChitchatL2Generate } from '../scripts/l0-ja-chitchat-probe-shared.js';

describe('resolvePromptFamilyForModelPath', () => {
  it('returns qwen for Qwen3 GGUF paths regardless of case', () => {
    assert.equal(
      resolvePromptFamilyForModelPath(
        '/Users/a/Library/Application Support/Focus Tiger/companion-l0/Qwen3-1.7B-Q4_K_M.gguf'
      ),
      'qwen'
    );
    assert.equal(resolvePromptFamilyForModelPath('qwen3-1.7b-q4_k_m.gguf'), 'qwen');
    assert.equal(resolvePromptFamilyForModelPath('QWEN3-1.7B'), 'qwen');
    assert.equal(resolvePromptFamilyForModelPath('C:\\models\\Qwen3-1.7B-Q4_K_M.gguf'), 'qwen');
  });

  it('returns gemma for Gemma4 GGUF paths regardless of case', () => {
    assert.equal(
      resolvePromptFamilyForModelPath('/models/Gemma-4-E4B-it-UD-Q4_K_XL-unsloth.gguf'),
      'gemma'
    );
    assert.equal(resolvePromptFamilyForModelPath('gemma-4-e4b-it-q4_k_m.GGUF'), 'gemma');
  });

  it('prefers the basename over parent directory names', () => {
    assert.equal(resolvePromptFamilyForModelPath('/gemma-cache/Qwen3-1.7B-Q4_K_M.gguf'), 'qwen');
    assert.equal(resolvePromptFamilyForModelPath('/qwen-cache/Gemma-4-E4B.gguf'), 'gemma');
  });

  it('falls back for missing, empty, non-string or unrecognized paths', () => {
    for (const bad of [undefined, null, '', '   ', 42, {}, '/models/llama-3.gguf']) {
      assert.equal(resolvePromptFamilyForModelPath(bad), L0_PROMPT_FAMILY);
      assert.equal(resolvePromptFamilyForModelPath(bad, 'qwen'), 'qwen');
      assert.equal(resolvePromptFamilyForModelPath(bad, 'gemma'), 'gemma');
    }
  });
});

describe('resolveHoldPromptFamily', () => {
  it('lets an explicit valid promptFamily win, else infers from modelPath', () => {
    assert.equal(resolveHoldPromptFamily({ modelPath: '/m/Qwen3-1.7B-Q4_K_M.gguf' }), 'qwen');
    assert.equal(
      resolveHoldPromptFamily({ modelPath: '/m/Qwen3-1.7B-Q4_K_M.gguf', promptFamily: 'gemma' }),
      'gemma'
    );
    assert.equal(
      resolveHoldPromptFamily({ modelPath: '/m/unknown.gguf', promptFamily: 'bogus' }),
      L0_PROMPT_FAMILY
    );
    assert.equal(resolveHoldPromptFamily(null), L0_PROMPT_FAMILY);
  });
});

describe('buildReflectionCompanionPrompt promptFamily', () => {
  const answers = { duration: '25 minutes', note: 'settled after a while', mood: 'calm' };
  it('qwen family leads with /no_think, gemma family does not', () => {
    const qwen = buildReflectionCompanionPrompt({ answers, locale: 'en', promptFamily: 'qwen' });
    const gemma = buildReflectionCompanionPrompt({ answers, locale: 'en', promptFamily: 'gemma' });
    assert.ok(qwen.startsWith('/no_think'), qwen.slice(0, 40));
    assert.ok(!gemma.includes('/no_think'));
  });

  it('inferred family from a Qwen3 model path yields the /no_think lead', () => {
    const family = resolvePromptFamilyForModelPath('/m/Qwen3-1.7B-Q4_K_M.gguf', 'gemma');
    const prompt = buildReflectionCompanionPrompt({ answers, locale: 'ja', promptFamily: family });
    assert.ok(prompt.startsWith('/no_think'));
  });
});

describe('chitchat L2 prompt follows the loaded hold family', () => {
  it('uses hold.promptFamily when ctx does not set one', async () => {
    const prompts = [];
    const hold = {
      promptFamily: 'qwen',
      async generate(prompt) {
        prompts.push(prompt);
        return 'ok';
      }
    };
    await runChitchatL2Generate('hello', 'en', 'corpus', null, hold, {});
    assert.equal(prompts.length, 1);
    assert.ok(prompts[0].startsWith('/no_think'), prompts[0].slice(0, 40));
  });
});

describe('resolveRelevanceEvalModelPath', () => {
  const dir = '/models/companion-l0';
  it('explicit --model always wins', () => {
    assert.equal(
      resolveRelevanceEvalModelPath('/x/Qwen3-1.7B-Q4_K_M.gguf', {
        resolveDefault: () => '/other/default.gguf',
        exists: () => true
      }),
      '/x/Qwen3-1.7B-Q4_K_M.gguf'
    );
  });

  it('keeps the existing default when it resolves', () => {
    assert.equal(
      resolveRelevanceEvalModelPath(null, {
        resolveDefault: () => '/d/Gemma.gguf',
        exists: () => false
      }),
      '/d/Gemma.gguf'
    );
  });

  it('falls back to a present Qwen3 profile file when the default is missing', () => {
    const present = new Set([path.join(dir, 'Qwen3-1.7B-Q4_K_M.gguf')]);
    const got = resolveRelevanceEvalModelPath(null, {
      modelDir: dir,
      resolveDefault: () => null,
      exists: (p) => present.has(p)
    });
    assert.equal(got, path.join(dir, 'Qwen3-1.7B-Q4_K_M.gguf'));
    assert.equal(resolvePromptFamilyForModelPath(got), 'qwen');
  });

  it('returns null when nothing is present', () => {
    assert.equal(
      resolveRelevanceEvalModelPath(undefined, {
        modelDir: dir,
        resolveDefault: () => null,
        exists: () => false
      }),
      null
    );
  });
});

// l1Hold loads node-llama-cpp dynamically; drive it in a child that mocks the
// native module and records the promptFamily handed to openFreshChatSession
// (which is what picks the Gemma4 chat wrapper).
const holdChildScript = [
  "import { mock } from 'node:test';",
  'const calls = [];',
  'mock.module(' + JSON.stringify(new URL('./nativeLlamaAvailability.js', import.meta.url).href) + ', {',
  '  namedExports: {',
  '    importNodeLlamaOrMarkDown: async () => ({',
  '      getLlama: async () => ({}),',
  '      LlamaChatSession: class {}',
  '    }),',
  '    getLlamaOrMarkNativeDown: async () => ({',
  '      gpu: "stub",',
  '      async dispose() {},',
  '      async loadModel() {',
  '        return { async dispose() {}, async createContext() { return { getSequence() { return {}; }, async dispose() {} }; } };',
  '      }',
  '    })',
  '  }',
  '});',
  'mock.module(' + JSON.stringify(new URL('./l1ChatSequence.js', import.meta.url).href) + ', {',
  '  namedExports: {',
  '    disposeChatSession() {},',
  '    async disposeContextQuietly() {},',
  '    async openFreshChatSession(o) { calls.push(o.promptFamily); return { context: o.context, chat: { async prompt() { return "ok"; }, dispose() {} } }; }',
  '  }',
  '});',
  'const m = await import(' + JSON.stringify(new URL('./l1Hold.js', import.meta.url).href) + ');',
  'const opts = JSON.parse(process.env.HOLD_OPTS);',
  'const loadedHold = await m.loadModelHold(opts);',
  'await loadedHold.generate("hi");',
  'const promptFamily = loadedHold.promptFamily;',
  'await loadedHold.dispose();',
  'process.stdout.write(JSON.stringify({ calls, promptFamily }));',
  'process.exit(0);'
].join('\n');

function runHold(opts, env = {}) {
  const out = execFileSync(
    process.execPath,
    ['--experimental-test-module-mocks', '--no-warnings', '--input-type=module', '-e', holdChildScript],
    { env: { ...process.env, ...env, HOLD_OPTS: JSON.stringify(opts) }, encoding: 'utf8' }
  );
  return JSON.parse(out);
}

describe('l1Hold chat sequence promptFamily follows the loaded model', () => {
  it('Qwen3 model path resolves to qwen even if the profile default is gemma', () => {
    const r = runHold(
      { modelPath: '/models/Qwen3-1.7B-Q4_K_M.gguf' },
      { FT_COMPANION_L0_MODEL: 'gemma4-e4b' }
    );
    assert.equal(r.promptFamily, 'qwen');
    assert.deepEqual(r.calls, ['qwen']);
  });

  it('Gemma4 model path keeps gemma', () => {
    const r = runHold(
      { modelPath: '/models/Gemma-4-E4B-it-UD-Q4_K_XL-unsloth.gguf' },
      { FT_COMPANION_L0_MODEL: 'gemma4-e4b' }
    );
    assert.equal(r.promptFamily, 'gemma');
    assert.deepEqual(r.calls, ['gemma']);
  });

  it('explicit promptFamily overrides the inferred one', () => {
    const r = runHold({ modelPath: '/models/Qwen3-1.7B-Q4_K_M.gguf', promptFamily: 'gemma' });
    assert.equal(r.promptFamily, 'gemma');
    assert.deepEqual(r.calls, ['gemma']);
  });
});
