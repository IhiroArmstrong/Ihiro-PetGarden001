/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * L3 generate prompt prefixes per loaded GGUF family.
 * Qwen3 uses `/no_think`; Gemma4 uses the GGUF chat template (no Qwen token).
 */

import { L0_PROMPT_FAMILY } from './l0Config.js';

/**
 * @param {import('./l0ModelProfiles.js').L0PromptFamily} [family]
 * @returns {string}
 */
export function l3PromptLead(family = L0_PROMPT_FAMILY) {
  return family === 'qwen' ? '/no_think' : '';
}

/**
 * @param {string[]} parts
 * @param {import('./l0ModelProfiles.js').L0PromptFamily} [family]
 * @returns {string}
 */
export function joinL3PromptLines(parts, family = L0_PROMPT_FAMILY) {
  const lead = l3PromptLead(family);
  const rows = parts.filter(Boolean);
  if (!lead) return rows.join('\n');
  if (!rows.length) return lead;
  return `${lead}\n${rows.join('\n')}`;
}

/**
 * Infer the prompt family from the GGUF that is actually loaded.
 * `--model` / env overrides can point at a different family than the active
 * profile, so the loaded file name wins when it is recognizable. Basename is
 * checked first, then the whole path.
 *
 * @param {unknown} modelPath GGUF path or model name
 * @param {import('./l0ModelProfiles.js').L0PromptFamily} [fallback]
 * @returns {import('./l0ModelProfiles.js').L0PromptFamily}
 */
export function resolvePromptFamilyForModelPath(
  modelPath,
  fallback = L0_PROMPT_FAMILY
) {
  if (typeof modelPath !== 'string') return fallback;
  const normalized = modelPath.trim().toLowerCase();
  if (!normalized) return fallback;
  const base = normalized.split(/[\\/]/).pop() || normalized;
  for (const candidate of [base, normalized]) {
    const qwen = candidate.includes('qwen');
    const gemma = candidate.includes('gemma');
    if (qwen && !gemma) return 'qwen';
    if (gemma && !qwen) return 'gemma';
  }
  return fallback;
}

/**
 * Explicit valid promptFamily wins; otherwise infer from the loaded model path.
 *
 * @param {{ modelPath?: unknown, promptFamily?: unknown } | null | undefined} opts
 * @returns {import('./l0ModelProfiles.js').L0PromptFamily}
 */
export function resolveHoldPromptFamily(opts) {
  const explicit = opts && opts.promptFamily;
  if (explicit === 'qwen' || explicit === 'gemma') return explicit;
  return resolvePromptFamilyForModelPath(opts && opts.modelPath);
}
