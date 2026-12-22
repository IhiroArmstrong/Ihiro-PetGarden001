/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  ensureGuidedMeditationCached,
  removeGuidedMeditationCacheEntry
} from './guidedMeditationDownload.js';

/** Only the catalog media host (src/core/guidedMeditationLessons.js) may be fetched. */
export const GUIDED_MEDITATION_DOWNLOAD_HOSTS = Object.freeze(['media.twinsology.com']);

/**
 * Renderer-supplied download URL must be https on an allowlisted host,
 * without embedded credentials or a non-default port.
 *
 * @param {unknown} rawUrl
 * @returns {boolean}
 */
export function isAllowedGuidedMeditationDownloadUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const url = new URL(rawUrl.trim());
    if (url.protocol !== 'https:') return false;
    if (url.username || url.password) return false;
    if (url.port && url.port !== '443') return false;
    return GUIDED_MEDITATION_DOWNLOAD_HOSTS.includes(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

const STABLE_DETAIL_RE = /^[a-z][a-z0-9_]{0,95}$/;

/**
 * Keep stable snake_case codes; replace raw exception text with `fallback`.
 * @param {unknown} err
 * @param {string} fallback
 * @returns {string}
 */
export function stableGuidedMeditationDetail(err, fallback) {
  const msg = err instanceof Error ? err.message : '';
  return STABLE_DETAIL_RE.test(msg) ? msg : fallback;
}

/**
 * @param {import('electron').IpcMain} ipcMain
 * @param {{ getUserDataDir: () => string }} deps
 */
export function registerGuidedMeditationIpc(ipcMain, deps) {
  ipcMain.handle('desktop:guided-meditation-fetch', async (event, payload) => {
    const lessonId = String(payload?.lessonId || '').trim();
    const kind = payload?.kind === 'audio' ? 'audio' : 'video';
    const url = String(payload?.url || '').trim();
    const objectHash = String(payload?.objectHash || '').trim();
    const expectedSha256 = String(payload?.expectedSha256 || '').trim();
    const expectedBytes = Number(payload?.expectedBytes);
    if (!lessonId || !url || !objectHash) {
      return { ok: false, detail: 'guided_meditation_fetch_invalid' };
    }
    if (!isAllowedGuidedMeditationDownloadUrl(url)) {
      return { ok: false, detail: 'guided_meditation_url_blocked' };
    }
    try {
      const result = await ensureGuidedMeditationCached({
        userDataDir: deps.getUserDataDir(),
        lessonId,
        kind,
        url,
        objectHash,
        expectedSha256,
        expectedBytes: Number.isFinite(expectedBytes) ? expectedBytes : undefined,
        onProgress: (info) => {
          // Progress is best-effort: a renderer that reloaded, closed or was
          // destroyed mid-download makes sender.send throw, and that throw
          // would otherwise abort the download itself.
          try {
            const sender = event?.sender;
            if (!sender || sender.isDestroyed?.()) return;
            sender.send('desktop:guided-meditation-progress', {
              lessonId,
              kind,
              received: info.received,
              total: info.total
            });
          } catch {
            /* ignore progress delivery failures */
          }
        }
      });
      return {
        ok: true,
        fileUrl: result.fileUrl,
        fromCache: result.fromCache
      };
    } catch (err) {
      return {
        ok: false,
        detail: stableGuidedMeditationDetail(err, 'guided_meditation_fetch_failed')
      };
    }
  });

  ipcMain.handle('desktop:guided-meditation-cache-remove', async (_event, payload) => {
    const lessonId = String(payload?.lessonId || '').trim();
    const objectHash = String(payload?.objectHash || '').trim();
    const kind = payload?.kind === 'audio' ? 'audio' : 'video';
    if (!lessonId || !objectHash) {
      return { ok: false, detail: 'guided_meditation_remove_invalid' };
    }
    try {
      removeGuidedMeditationCacheEntry(deps.getUserDataDir(), lessonId, objectHash, kind);
    } catch (err) {
      return {
        ok: false,
        detail: stableGuidedMeditationDetail(err, 'guided_meditation_remove_failed')
      };
    }
    return { ok: true };
  });
}
