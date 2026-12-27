/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  L0_DEFAULT_MODEL_KEY,
  L0_MODEL_DISPLAY_METADATA
} from '../core/localModelDisplayMetadata.js';

/**
 * Standalone trilingual (EN / ZH / JA) copy for LocalModelDownloadStatusBanner.
 * Kept self-contained so it mounts without touching localeSliceModules.js.
 * Idle size text uses `{size}`, filled from L0 profile `expectedBytes`.
 */

export const LOCAL_MODEL_DOWNLOAD_COPY = Object.freeze({
  en: Object.freeze({
    states: Object.freeze({
      idle: Object.freeze({
        title: 'Local companion model is ready to download',
        body: 'About {size} will be stored on this Mac so Yin can respond offline.'
      }),
      checking_disk: Object.freeze({
        title: 'Checking available disk space…',
        body: 'Making sure this Mac has comfortable room before starting the download.'
      }),
      downloading: Object.freeze({
        title: 'Downloading local companion model',
        body: 'You can pause anytime and resume later without losing progress.'
      }),
      paused: Object.freeze({
        title: 'Model download paused',
        body: 'Your progress is saved on this Mac. Resume whenever you are ready.'
      }),
      verifying: Object.freeze({
        title: 'Verifying downloaded model…',
        body: 'Almost ready — checking file integrity before first use.'
      }),
      ready: Object.freeze({
        title: 'Local companion model is ready',
        body: 'Offline local responses are ready on this Mac.'
      }),
      insufficient_space: Object.freeze({
        title: 'Not enough free disk space right now',
        body: 'Please free up at least {required} on this Mac (currently {available} available), then try again.'
      }),
      error: Object.freeze({
        title: 'Could not finish the model download',
        body: 'Your downloaded progress is kept when possible. Check your connection and try again.'
      })
    }),
    fallbackNote:
      'Focus, reflection, and calm fixed responses remain available right now.',
    actions: Object.freeze({
      start: 'Download model',
      pause: 'Pause',
      resume: 'Resume',
      retry: 'Try again'
    }),
    unknownSpace: 'limited space'
  }),
  zh: Object.freeze({
    states: Object.freeze({
      idle: Object.freeze({
        title: '本地陪伴模型尚未下载',
        body: '约需 {size} 本机空间，下载后阿寅即可在本机离线生成回应。'
      }),
      checking_disk: Object.freeze({
        title: '正在检查本机可用空间…',
        body: '下载前先确认磁盘空间充裕，避免中途写满。'
      }),
      downloading: Object.freeze({
        title: '正在下载本地陪伴模型',
        body: '可随时暂停，下次会从已下载位置断点续传。'
      }),
      paused: Object.freeze({
        title: '模型下载已暂停',
        body: '已下载进度已安全保留在本机，随时可以继续。'
      }),
      verifying: Object.freeze({
        title: '正在校验模型文件…',
        body: '即将完成，正在确认文件完整性。'
      }),
      ready: Object.freeze({
        title: '本地陪伴模型已就绪',
        body: '离线本地回应已可在本机使用。'
      }),
      insufficient_space: Object.freeze({
        title: '当前磁盘可用空间不足',
        body: '请先为本机腾出至少 {required} 空间（当前约余 {available}），然后再重试。'
      }),
      error: Object.freeze({
        title: '模型下载暂时中断',
        body: '已下载的进度会尽量保留，请检查网络后重试。'
      })
    }),
    fallbackNote: '下载完成前，专注、回顾与固定温和回应均可正常使用，不受影响。',
    actions: Object.freeze({
      start: '开始下载',
      pause: '暂停',
      resume: '继续下载',
      retry: '重试'
    }),
    unknownSpace: '空间紧张'
  }),
  ja: Object.freeze({
    states: Object.freeze({
      idle: Object.freeze({
        title: 'ローカルモデルの準備ができます',
        body: '約 {size} をこの Mac に保存すると、オフラインでも応答できるようになります。'
      }),
      checking_disk: Object.freeze({
        title: '空き容量を確認しています…',
        body: 'ダウンロードを始める前に、この Mac の空き容量を確かめています。'
      }),
      downloading: Object.freeze({
        title: 'ローカルモデルをダウンロード中',
        body: 'いつでも一時停止でき、続きから再開できます。'
      }),
      paused: Object.freeze({
        title: 'ダウンロードを一時停止しました',
        body: 'ここまでの進み具合はこの Mac に保存されています。準備ができたら再開できます。'
      }),
      verifying: Object.freeze({
        title: 'モデルファイルを確認しています…',
        body: 'まもなく完了します。ファイルの整合性を確かめています。'
      }),
      ready: Object.freeze({
        title: 'ローカルモデルの準備ができました',
        body: 'この Mac でオフライン応答をご利用いただけます。'
      }),
      insufficient_space: Object.freeze({
        title: 'ディスクの空き容量が足りません',
        body: 'この Mac に {required} 以上の空き容量（現在 {available}）を確保してから、もう一度お試しください。'
      }),
      error: Object.freeze({
        title: 'ダウンロードを完了できませんでした',
        body: '保存済みの途中経過は可能な限り保持されます。通信状況をご確認のうえ再試行してください。'
      })
    }),
    fallbackNote: 'ダウンロード中でも、集中・振り返り・通常の応答はそのまま使えます。',
    actions: Object.freeze({
      start: 'ダウンロード',
      pause: '一時停止',
      resume: '再開',
      retry: '再試行'
    }),
    unknownSpace: '空き少なめ'
  })
});

/**
 * @param {string | null | undefined} locale
 * @returns {'en' | 'zh' | 'ja'}
 */
export function normalizeLocalModelLocale(locale) {
  const raw = String(locale || 'en').trim().toLowerCase();
  if (raw.startsWith('zh')) return 'zh';
  if (raw.startsWith('ja')) return 'ja';
  return 'en';
}

/**
 * Default on-device model metadata for first-pack copy.
 * Reads the active default L0 profile so size text follows configuration.
 *
 * @param {{ expectedBytes?: number } | null | undefined} [modelMeta]
 * @returns {{ expectedBytes?: number }}
 */
export function resolveLocalModelCopyMetadata(modelMeta) {
  if (modelMeta && typeof modelMeta === 'object') {
    const bytes = Number(modelMeta.expectedBytes);
    if (Number.isFinite(bytes) && bytes > 0) return modelMeta;
  }
  return L0_MODEL_DISPLAY_METADATA[L0_DEFAULT_MODEL_KEY];
}

/**
 * Human-readable size label from model metadata (`expectedBytes`).
 *
 * @param {{ expectedBytes?: number } | null | undefined} [modelMeta]
 * @returns {string}
 */
export function localModelDownloadSizeLabel(modelMeta) {
  const meta = resolveLocalModelCopyMetadata(modelMeta);
  return formatDownloadBytes(meta?.expectedBytes);
}

/**
 * @param {string} text
 * @param {string} sizeLabel
 * @returns {string}
 */
function fillModelSize(text, sizeLabel) {
  return String(text).split('{size}').join(sizeLabel);
}

/**
 * @param {string | null | undefined} locale
 * @param {{ expectedBytes?: number } | null | undefined} [modelMeta]
 */
export function resolveLocalModelDownloadCopy(locale, modelMeta) {
  const base = LOCAL_MODEL_DOWNLOAD_COPY[normalizeLocalModelLocale(locale)];
  const sizeLabel = localModelDownloadSizeLabel(modelMeta);
  const idle = base.states.idle;
  return {
    ...base,
    states: {
      ...base.states,
      idle: {
        ...idle,
        body: fillModelSize(idle.body, sizeLabel)
      }
    }
  };
}

/**
 * Human-readable decimal byte formatter (GB / MB / KB / B).
 *
 * @param {number | null | undefined} bytes
 * @returns {string}
 */
export function formatDownloadBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} GB`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} MB`;
  if (n >= 1_000) return `${Math.round(n / 1_000)} KB`;
  return `${Math.floor(n)} B`;
}
