/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T147-K2a · Personal Growth Portfolio sandboxed offline PDF exporter.
 *
 * Injectable-dependency Electron main-process helper (not wired into
 * `main.js` in this knife). Builds static HTML first; if no safe item
 * remains it returns before any dialog or window. Otherwise it asks for a
 * save path, renders the HTML in a hidden, sandboxed, JS-disabled offscreen
 * BrowserWindow via a `data:` URL, prints to PDF, writes the file, and
 * ALWAYS destroys the window in `finally`.
 */

import fsPromises from 'node:fs/promises';
import { buildGrowthPortfolioPdfHtml } from './portfolioPdfHtml.js';

export const PORTFOLIO_PDF_WINDOW_OPTIONS = Object.freeze({
  show: false,
  webPreferences: Object.freeze({
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    webSecurity: true,
    javascript: false,
    allowRunningInsecureContent: false,
    webviewTag: false
  })
});

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function buildGrowthPortfolioPdfFilename({ range, now } = {}) {
  const slug =
    String(range || '')
      .trim()
      
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'portfolio';
  const d = now instanceof Date ? now : now !== undefined && now !== null ? new Date(now) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  return `samatia-growth-portfolio-${slug}-${safe.getFullYear()}-${pad2(safe.getMonth() + 1)}-${pad2(safe.getDate())}.pdf`;
}

export function portfolioHtmlToDataUrl(html) {
  return `data:text/html;charset=utf-8,${encodeURIComponent(String(html || ''))}`;
}

function isAllowedDocumentUrl(url) {
  const u = String(url || '');
  return u === '' || u === 'about:blank' || u.startsWith('data:text/html');
}

function hardenNavigation(win) {
  const wc = win?.webContents;
  if (!wc) return;
  try {
    wc.on?.('will-navigate', (event, url) => {
      if (!isAllowedDocumentUrl(url)) event?.preventDefault?.();
    });
    wc.on?.('will-redirect', (event, url) => {
      if (!isAllowedDocumentUrl(url)) event?.preventDefault?.();
    });
    wc.setWindowOpenHandler?.(() => ({ action: 'deny' }));
  } catch {
    /* hardening hooks unavailable on test doubles */
  }
}

function ensurePdfExtension(filePath) {
  const p = String(filePath || '');
  return /\.pdf$/i.test(p) ? p : `${p}.pdf`;
}

/**
 * @param {object} payload structured portfolio payload (see buildGrowthPortfolioPdfHtml)
 * @param {{
 *   BrowserWindow?: Function,
 *   dialog?: { showSaveDialog: Function },
 *   fs?: { writeFile: Function },
 *   crisisChecker?: Function,
 *   defaultFilename?: string,
 *   parentWindow?: object,
 *   now?: Date | string | number,
 *   range?: string
 * }} [deps]
 */
export async function exportGrowthPortfolioPdf(payload = {}, deps = {}) {
  const src = payload && typeof payload === 'object' ? payload : {};
  const crisisChecker =
    deps.crisisChecker !== undefined ? deps.crisisChecker : src.crisisChecker;

  const built = buildGrowthPortfolioPdfHtml({ ...src, crisisChecker });
  if (!built.ok) return { ok: false, reason: built.reason || 'no-safe-items' };

  const { BrowserWindow, dialog } = deps;
  const fs = deps.fs || fsPromises;
  if (!dialog || typeof dialog.showSaveDialog !== 'function') {
    return { ok: false, reason: 'dialog-unavailable' };
  }
  if (typeof BrowserWindow !== 'function') {
    return { ok: false, reason: 'browser-window-unavailable' };
  }

  const defaultFilename =
    deps.defaultFilename ||
    buildGrowthPortfolioPdfFilename({ range: deps.range ?? src.range, now: deps.now ?? src.now });

  let choice;
  try {
    const opts = {
      defaultPath: defaultFilename,
      filters: [{ name: 'PDF', extensions: ['pdf'] }]
    };
    choice = deps.parentWindow
      ? await dialog.showSaveDialog(deps.parentWindow, opts)
      : await dialog.showSaveDialog(opts);
  } catch (err) {
    return { ok: false, reason: 'dialog-failed', error: String(err?.message || err) };
  }
  if (!choice || choice.canceled || !choice.filePath) {
    return { ok: false, canceled: true };
  }
  const filePath = ensurePdfExtension(choice.filePath);

  let win = null;
  try {
    win = new BrowserWindow({
      show: false,
      webPreferences: { ...PORTFOLIO_PDF_WINDOW_OPTIONS.webPreferences }
    });
    hardenNavigation(win);
    await win.loadURL(portfolioHtmlToDataUrl(built.html));
    const buffer = await win.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      preferCSSPageSize: true
    });
    await fs.writeFile(filePath, buffer);
    return { ok: true, filePath, itemCount: built.items.length, footerIncluded: built.footerIncluded };
  } catch (err) {
    return { ok: false, reason: 'export-failed', error: String(err?.message || err) };
  } finally {
    try {
      if (win && !(typeof win.isDestroyed === 'function' && win.isDestroyed())) {
        win.destroy();
      }
    } catch {
      /* never throw from cleanup */
    }
  }
}
