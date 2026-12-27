/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Renderer-safe L0 model display metadata.
 * Product `src/` must not import `desktop/companion`, so the model id,
 * filename, byte size, and obscure display code live here. Desktop
 * `l0ModelProfiles.js` reads these fields instead of keeping a second copy.
 */

export const L0_DEFAULT_MODEL_KEY = 'gemma4-e4b';

/** @type {Readonly<Record<string, Readonly<{ key: string, modelId: string, filename: string, expectedBytes: number, displayCode: string }>>>} */
export const L0_MODEL_DISPLAY_METADATA = Object.freeze({
  'gemma4-e4b': Object.freeze({
    key: 'gemma4-e4b',
    modelId: 'Gemma-4-E4B-it-UD-Q4_K_XL',
    filename: 'Gemma-4-E4B-it-UD-Q4_K_XL-unsloth.gguf',
    /** unsloth/gemma-4-E4B-it-qat-GGUF · Hugging Face API 2026-09-17 */
    expectedBytes: 4_215_695_776,
    displayCode: 'Model4E4'
  }),
  'gemma4-e4b-jc': Object.freeze({
    key: 'gemma4-e4b-jc',
    modelId: 'Gemma-4-E4B-it-Q4_K_M',
    filename: 'Gemma-4-E4B-it-Q4_K_M.gguf',
    expectedBytes: 5_335_290_592,
    displayCode: 'Model4E4'
  }),
  'qwen3-1.7b': Object.freeze({
    key: 'qwen3-1.7b',
    modelId: 'Qwen3-1.7B-Q4_K_M',
    filename: 'Qwen3-1.7B-Q4_K_M.gguf',
    expectedBytes: 1_107_409_472,
    displayCode: 'Model317'
  })
});
