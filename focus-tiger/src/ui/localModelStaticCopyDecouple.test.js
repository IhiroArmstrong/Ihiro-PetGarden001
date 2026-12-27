/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  desktopCompanionModelDisplayMap,
  desktopCompanionModelLabel
} from '../core/desktopCompanionGate.js';
import {
  L0_DEFAULT_MODEL_KEY,
  L0_MODEL_DISPLAY_METADATA
} from '../core/localModelDisplayMetadata.js';
import { L0_MODEL_PROFILES } from '../../desktop/companion/l0ModelProfiles.js';
import {
  formatDownloadBytes,
  localModelDownloadSizeLabel,
  resolveLocalModelDownloadCopy
} from './localModelDownloadCopy.js';
import { resolveConfideFreeLocalAiTrialView } from './ConfideFreeLocalAiTrialNotice.js';

const here = dirname(fileURLToPath(import.meta.url));

const FUTURE_PROFILES = Object.freeze({
  'future-14b': Object.freeze({
    modelId: 'Future-14B-Q4_K_M',
    filename: 'Future-14B-Q4_K_M.gguf',
    expectedBytes: 9_140_000_000,
    displayCode: 'Model14B'
  }),
  'future-32b': Object.freeze({
    modelId: 'Future-32B-Q4_K_M',
    filename: 'Future-32B-Q4_K_M.gguf',
    expectedBytes: 19_320_000_000,
    displayCode: 'Model32B'
  }),
  'future-120b': Object.freeze({
    modelId: 'Future-120B-Q4_K_M',
    filename: 'Future-120B-Q4_K_M.gguf',
    expectedBytes: 68_120_000_000,
    displayCode: 'Model120B'
  })
});

describe('local AI static size and model-name decoupling', () => {
  it('keeps the first-pack Gemma default size and display labels', () => {
    const gemma = L0_MODEL_DISPLAY_METADATA[L0_DEFAULT_MODEL_KEY];
    assert.equal(L0_DEFAULT_MODEL_KEY, 'gemma4-e4b');
    assert.equal(gemma.expectedBytes, 4_215_695_776);
    assert.equal(formatDownloadBytes(gemma.expectedBytes), '4.22 GB');
    assert.equal(localModelDownloadSizeLabel(), '4.22 GB');

    assert.equal(
      resolveLocalModelDownloadCopy('en').states.idle.body,
      'About 4.22 GB will be stored on this Mac so Yin can respond offline.'
    );
    assert.equal(
      resolveLocalModelDownloadCopy('zh').states.idle.body,
      '约需 4.22 GB 本机空间，下载后阿寅即可在本机离线生成回应。'
    );
    assert.equal(
      resolveLocalModelDownloadCopy('ja').states.idle.body,
      '約 4.22 GB をこの Mac に保存すると、オフラインでも応答できるようになります。'
    );

    const offer = (locale) =>
      resolveConfideFreeLocalAiTrialView({
        paid: false,
        state: { used: 0, optedIn: false },
        locale
      }).hint;
    assert.equal(offer('en'), 'Only starts the one-time 4.22 GB download if you choose to.');
    assert.equal(offer('zh'), '只有你主动选择时，才会开始一次性的 4.22 GB 下载。');
    assert.equal(offer('ja'), 'ご自身で選んだときだけ、1回限りの4.22 GBのダウンロードが始まります。');

    assert.equal(
      desktopCompanionModelLabel({ modelId: 'Gemma-4-E4B-it-UD-Q4_K_XL' }),
      'Model4E4'
    );
    assert.equal(
      desktopCompanionModelLabel({ modelId: 'Gemma-4-E4B-it-Q4_K_M' }),
      'Model4E4'
    );
    assert.equal(desktopCompanionModelLabel({ modelId: 'Qwen3-1.7B-Q4_K_M' }), 'Model317');
    assert.equal(desktopCompanionModelLabel({ modelId: 'unknown-model-id' }), '');
  });

  it('follows injected 14B / 32B / 120B metadata instead of a fixed 4.22 GB', () => {
    const cases = [
      ['en', FUTURE_PROFILES['future-14b'], '9.14 GB', 'About 9.14 GB will be stored on this Mac so Yin can respond offline.'],
      ['zh', FUTURE_PROFILES['future-32b'], '19.32 GB', '约需 19.32 GB 本机空间，下载后阿寅即可在本机离线生成回应。'],
      ['ja', FUTURE_PROFILES['future-120b'], '68.12 GB', '約 68.12 GB をこの Mac に保存すると、オフラインでも応答できるようになります。']
    ];
    for (const [locale, meta, size, body] of cases) {
      assert.equal(localModelDownloadSizeLabel(meta), size);
      const copy = resolveLocalModelDownloadCopy(locale, meta);
      assert.equal(copy.states.idle.body, body);
      assert.equal(copy.states.idle.body.includes('4.22 GB'), false);
      assert.equal(copy.states.idle.body.includes('{size}'), false);
    }

    const hints = {
      en: 'Only starts the one-time 9.14 GB download if you choose to.',
      zh: '只有你主动选择时，才会开始一次性的 19.32 GB 下载。',
      ja: 'ご自身で選んだときだけ、1回限りの68.12 GBのダウンロードが始まります。'
    };
    const metas = {
      en: FUTURE_PROFILES['future-14b'],
      zh: FUTURE_PROFILES['future-32b'],
      ja: FUTURE_PROFILES['future-120b']
    };
    for (const locale of ['en', 'zh', 'ja']) {
      const hint = resolveConfideFreeLocalAiTrialView({
        paid: false,
        state: { used: 0, optedIn: false },
        locale,
        modelMeta: metas[locale]
      }).hint;
      assert.equal(hint, hints[locale]);
      assert.equal(hint.includes('4.22 GB'), false);
      assert.equal(hint.includes('{size}'), false);
    }

    const display = desktopCompanionModelDisplayMap(FUTURE_PROFILES);
    assert.equal(display['Future-14B-Q4_K_M'], 'Model14B');
    assert.equal(
      desktopCompanionModelLabel({ modelId: 'Future-32B-Q4_K_M' }, FUTURE_PROFILES),
      'Model32B'
    );
    assert.equal(
      desktopCompanionModelLabel({ modelId: 'Future-120B-Q4_K_M' }, FUTURE_PROFILES),
      'Model120B'
    );
    assert.equal(
      desktopCompanionModelLabel({ modelId: 'Gemma-4-E4B-it-UD-Q4_K_XL' }, FUTURE_PROFILES),
      ''
    );
  });

  it('keeps desktop L0 profiles aligned with the renderer metadata source', () => {
    for (const [key, meta] of Object.entries(L0_MODEL_DISPLAY_METADATA)) {
      const profile = L0_MODEL_PROFILES[key];
      assert.ok(profile, key);
      assert.equal(profile.modelId, meta.modelId);
      assert.equal(profile.filename, meta.filename);
      assert.equal(profile.expectedBytes, meta.expectedBytes);
      assert.equal(profile.displayCode, meta.displayCode);
    }
    assert.deepEqual(Object.keys(L0_MODEL_PROFILES).sort(), Object.keys(L0_MODEL_DISPLAY_METADATA).sort());
  });

  it('does not keep static model filenames or 4.22 GB in the three call sites', () => {
    const files = [
      join(here, '../core/desktopCompanionGate.js'),
      join(here, 'ConfideFreeLocalAiTrialNotice.js'),
      join(here, 'localModelDownloadCopy.js')
    ];
    for (const file of files) {
      const src = readFileSync(file, 'utf8');
      assert.equal(src.includes('4.22 GB'), false, file);
      assert.equal(src.includes('Gemma-4-E4B-it-UD-Q4_K_XL'), false, file);
      assert.equal(src.includes('Gemma-4-E4B-it-Q4_K_M'), false, file);
      assert.equal(src.includes('Qwen3-1.7B-Q4_K_M'), false, file);
    }
  });
});
