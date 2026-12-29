---
ledger: T147-K2a Personal Growth Portfolio · 高清 PNG 导出与沙箱离线 PDF 生成模块（纯新增）
kind: progress
status: 跟进中
updated: 2026-12-29
---

# T147-K2a · Growth Portfolio HD PNG exporter + sandboxed offline PDF exporter

- **Branch**: `feat/t147-k2a-growth-portfolio-png-pdf-exporters`
- **Base**: `origin/develop` (`dbaa3861d0b80110fb3033fae556b3297ebf1288`)
- **Date**: 2026-12-29
- **Scope**: 100% additive. No existing file is modified. Not wired into any UI or `desktop/main.js` yet (entry mounting, IPC and pack allowlist belong to T147-K2b).

## Summary

1. **HD PNG exporter** — `focus-tiger/src/core/growthPortfolio/growthPortfolioPngExport.js`
   - `sanitizePortfolioItemsForExport`: fail-closed crisis filter. Runs `isInnerMirrorCrisis` on every text field (`title`, `body`, `summary`, `note`, `quote`, `subtitle`, `categoryLabel`, `category`, `dateLabel`, `text`). Items already flagged as crisis, or any item when the checker throws / is missing, are excluded. Hidden / unselected items are skipped. Score / rank / streak fields are never copied.
   - `renderGrowthPortfolioPngCanvas`: 1600 px wide HD canvas, minimum height 1200 px, grows with content. Warm rice-paper `#f8f3ea` with a soft glow and subtle grain, fine double inner border, editorial header (default "My Year of Becoming", optional subtitle and range label), restrained entries (date · category, title, wrapped body incl. CJK), one small vermilion `samatia` seal. Visual tokens are mirrored from the quiet-room postcard; there is no `src/core` → `src/ui` import.
   - Footer `Made with Samatia · twinsology.com` is drawn only when `includeFooter === true`.
   - `buildGrowthPortfolioPngFilename` → `samatia-growth-portfolio-<range>-<YYYY-MM-DD>.png`.
   - `downloadGrowthPortfolioPng` / `copyGrowthPortfolioPng` reuse `src/core/socialShare/canvasPngExport.js`.
   - `buildGrowthPortfolioSharePayload` returns `{ title, subtitle, text, filename, defaultIncludeFooter: false, renderCanvas, renderInstagramCanvas }` for `SocialShareSheetUI.js` (X / LinkedIn / Reddit / Threads / Instagram 4:5 via `composeInstagram4x5Canvas`).
   - When no safe item remains, every entry point returns `{ ok: false, reason: 'no-safe-items' }` without rendering.

2. **Sandboxed offline PDF** — `focus-tiger/desktop/portfolioPdf/`
   - `portfolioPdfHtml.js`: accepts structured text only; same fail-closed crisis filter; escapes `& < > " '`; removes tag-like fragments and neutralises `http(s):`, `javascript:`, `data:`, `file:`, `focus-tiger:`, `samatia:` and similar schemes, `url(` and `@import`. Emits no script, link, image or external resource, and includes `default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; script-src 'none'; connect-src 'none'; font-src 'none'; frame-src 'none';`. Rice-paper A4 print CSS with `break-inside: avoid` per entry and a CSS vermilion seal; footer default off.
   - `portfolioPdfExporter.js`: `exportGrowthPortfolioPdf(payload, deps)` with injectable `BrowserWindow`, `dialog`, `fs`, `crisisChecker`. Builds HTML first and returns `no-safe-items` before any dialog or window. Save dialog defaults to `samatia-growth-portfolio-*.pdf` with a PDF filter; cancel returns `{ ok: false, canceled: true }`. Hidden window with `sandbox`, `contextIsolation`, no `nodeIntegration`, `webSecurity`, `javascript: false`; loads a `data:text/html` URL; blocks navigation / redirects / new windows; `printToPDF` A4 with backgrounds; writes the file; always destroys the window in `finally`.
   - ESM, verified on Node v24.24.0 and Node v20.20.2.

## Verification

- `node --test src/core/growthPortfolio/growthPortfolioPngExport.test.js desktop/portfolioPdf/portfolioPdf.test.js`: 27/27 pass on Node 24 and Node 20.
- Repository gates via `check:bundle-prepush`, `bundle:pack` (smoke) and isolated `bundle:verify`.
