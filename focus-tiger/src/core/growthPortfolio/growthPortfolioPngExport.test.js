/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  GROWTH_PORTFOLIO_FOOTER_TEXT,
  buildGrowthPortfolioPngFilename,
  buildGrowthPortfolioSharePayload,
  copyGrowthPortfolioPng,
  downloadGrowthPortfolioPng,
  renderGrowthPortfolioPngCanvas,
  sanitizePortfolioItemsForExport
} from './growthPortfolioPngExport.js';

function makeCanvasFactory() {
  const canvases = [];
  const createCanvas = () => {
    const texts = [];
    const canvas = {
      width: 0,
      height: 0,
      texts,
      getContext: () => ({
        fillRect() {},
        strokeRect() {},
        beginPath() {},
        roundRect() {},
        moveTo() {},
        lineTo() {},
        stroke() {},
        fill() {},
        save() {},
        restore() {},
        drawImage() {},
        createRadialGradient: () => ({ addColorStop() {} }),
        fillText(text) {
          texts.push(String(text));
        },
        measureText: (s) => ({ width: Array.from(String(s)).length * 14 })
      }),
      toBlob(cb) {
        cb(new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }));
      },
      toDataURL: () => 'data:image/png;base64,iVBORw0KGgo='
    };
    canvases.push(canvas);
    return canvas;
  };
  return { createCanvas, canvases };
}

const safeItems = [
  { title: 'Morning sit', body: 'Sat quietly before work and noticed my breath.', dateLabel: 'Dec 2', categoryLabel: 'Practice' },
  { title: 'Evening note', summary: 'Wrote down one thing I was grateful for.', dateLabel: 'Dec 5' }
];

describe('growthPortfolioPngExport · crisis filter (fail-closed)', () => {
  it('excludes crisis text in any scanned field', () => {
    const out = sanitizePortfolioItemsForExport([
      ...safeItems,
      { title: 'I want to kill myself', body: 'x' },
      { title: 'ok', body: 'thinking about suicide' },
      { title: 'ok2', note: 'suicide' },
      { title: 'flagged', body: 'calm', crisis: true }
    ]);
    assert.deepEqual(
      out.map((i) => i.title),
      ['Morning sit', 'Evening note']
    );
  });

  it('excludes everything when the checker throws or is missing', () => {
    const throwing = () => {
      throw new Error('boom');
    };
    assert.equal(sanitizePortfolioItemsForExport(safeItems, { crisisChecker: throwing }).length, 0);
    assert.equal(sanitizePortfolioItemsForExport(safeItems, { crisisChecker: null }).length, 0);
  });

  it('never copies score / rank / streak fields', () => {
    const [item] = sanitizePortfolioItemsForExport([{ title: 'A', body: 'B', score: 99, streak: 12, rank: 1 }]);
    assert.deepEqual(Object.keys(item).sort(), ['body', 'category', 'dateLabel', 'title']);
  });
});

describe('growthPortfolioPngExport · filename', () => {
  it('builds samatia-growth-portfolio-<range>-<YYYY-MM-DD>.png', () => {
    assert.equal(
      buildGrowthPortfolioPngFilename({ range: 'thisYear', now: new Date(2026, 11, 9) }),
      'samatia-growth-portfolio-thisYear-2026-12-09.png'
    );
    assert.equal(
      buildGrowthPortfolioPngFilename({ range: 'last 30 days', now: new Date(2026, 0, 3) }),
      'samatia-growth-portfolio-last-30-days-2026-01-03.png'
    );
    assert.match(buildGrowthPortfolioPngFilename(), /^samatia-growth-portfolio-portfolio-\d{4}-\d{2}-\d{2}\.png$/);
  });
});

describe('growthPortfolioPngExport · render', () => {
  it('renders HD rice-paper canvas with title, entries and seal; footer default off', () => {
    const { createCanvas } = makeCanvasFactory();
    const out = renderGrowthPortfolioPngCanvas({
      items: safeItems,
      rangeLabel: 'This year · 2026',
      createCanvas
    });
    assert.equal(out.ok, true);
    assert.equal(out.width, 1600);
    assert.ok(out.height >= 1200);
    assert.equal(out.footerDrawn, false);
    const texts = out.canvas.texts;
    assert.ok(texts.includes('My Year of Becoming'));
    assert.ok(texts.includes('This year · 2026'));
    assert.ok(texts.includes('Morning sit'));
    assert.ok(texts.some((t) => t.includes('grateful')));
    assert.ok(texts.includes('samatia'));
    assert.ok(!texts.includes(GROWTH_PORTFOLIO_FOOTER_TEXT));
  });

  it('draws the footer only when includeFooter === true', () => {
    const { createCanvas } = makeCanvasFactory();
    const out = renderGrowthPortfolioPngCanvas({ items: safeItems, includeFooter: true, createCanvas });
    assert.ok(out.canvas.texts.includes('Made with Samatia · twinsology.com'));
    const truthy = renderGrowthPortfolioPngCanvas({ items: safeItems, includeFooter: 'yes', createCanvas });
    assert.ok(!truthy.canvas.texts.includes('Made with Samatia · twinsology.com'));
  });

  it('grows the canvas for many entries so nothing is cut', () => {
    const { createCanvas } = makeCanvasFactory();
    const many = Array.from({ length: 14 }, (_, i) => ({
      title: `Entry ${i + 1}`,
      body: 'A longer reflection that wraps across more than one line on the canvas. '.repeat(3)
    }));
    const out = renderGrowthPortfolioPngCanvas({ items: many, createCanvas });
    assert.ok(out.height > 1200);
    assert.ok(out.canvas.texts.includes('Entry 14'));
  });

  it('returns no-safe-items without rendering when all items are crisis or empty', () => {
    const { createCanvas, canvases } = makeCanvasFactory();
    const out = renderGrowthPortfolioPngCanvas({ items: [{ title: 'suicide' }], createCanvas });
    assert.deepEqual(out, { ok: false, reason: 'no-safe-items' });
    assert.equal(canvases.length, 0);
    assert.deepEqual(renderGrowthPortfolioPngCanvas({ items: [], createCanvas }), {
      ok: false,
      reason: 'no-safe-items'
    });
  });

  it('does not import from src/ui (B1 architecture gate)', () => {
    const src = readFileSync(new URL('./growthPortfolioPngExport.js', import.meta.url), 'utf8');
    assert.doesNotMatch(src, /from\s+['"][^'"]*\/ui\//);
  });
});

describe('growthPortfolioPngExport · download / copy / share payload', () => {
  it('downloads as samatia-growth-portfolio-*.png', async () => {
    const { createCanvas } = makeCanvasFactory();
    const clicks = [];
    const deps = {
      createElement: () => {
        const a = { href: '', download: '', rel: '', click() { clicks.push(this.download); } };
        return a;
      },
      createObjectURL: () => 'blob:mock',
      revokeObjectURL: () => {}
    };
    const res = await downloadGrowthPortfolioPng({
      items: safeItems,
      range: 'thisSeason',
      now: new Date(2026, 11, 29),
      createCanvas,
      deps
    });
    assert.equal(res.ok, true);
    assert.equal(res.filename, 'samatia-growth-portfolio-thisSeason-2026-12-29.png');
    assert.deepEqual(clicks, ['samatia-growth-portfolio-thisSeason-2026-12-29.png']);
  });

  it('download refuses when no safe items remain', async () => {
    const { createCanvas } = makeCanvasFactory();
    const res = await downloadGrowthPortfolioPng({ items: [{ body: 'suicide' }], createCanvas });
    assert.deepEqual(res, { ok: false, reason: 'no-safe-items' });
  });

  it('copies the HD PNG to the clipboard', async () => {
    const { createCanvas } = makeCanvasFactory();
    const writes = [];
    class Item {
      constructor(data) {
        this.data = data;
      }
    }
    const res = await copyGrowthPortfolioPng({
      items: safeItems,
      createCanvas,
      deps: { clipboard: { write: async (items) => writes.push(items) }, ClipboardItem: Item }
    });
    assert.equal(res.ok, true);
    assert.equal(writes.length, 1);
    assert.ok(writes[0][0].data['image/png']);
  });

  it('builds a SocialShareSheetUI-ready payload with footer default off', () => {
    const { createCanvas } = makeCanvasFactory();
    const payload = buildGrowthPortfolioSharePayload({
      items: safeItems,
      range: 'last30Days',
      rangeLabel: 'Last 30 days',
      now: new Date(2026, 11, 29),
      createCanvas
    });
    assert.equal(payload.ok, true);
    assert.equal(payload.defaultIncludeFooter, false);
    assert.equal(payload.filename, 'samatia-growth-portfolio-last30Days-2026-12-29.png');
    assert.equal(payload.title, 'My Year of Becoming');
    const off = payload.renderCanvas({ includeFooter: false });
    assert.ok(!off.texts.includes(GROWTH_PORTFOLIO_FOOTER_TEXT));
    const on = payload.renderCanvas({ includeFooter: true });
    assert.ok(on.texts.includes(GROWTH_PORTFOLIO_FOOTER_TEXT));
    const ig = payload.renderInstagramCanvas({ includeFooter: false });
    assert.equal(ig.width, 1080);
    assert.equal(ig.height, 1350);
  });

  it('share payload refuses when no safe items remain', () => {
    const { createCanvas } = makeCanvasFactory();
    assert.deepEqual(buildGrowthPortfolioSharePayload({ items: [], createCanvas }), {
      ok: false,
      reason: 'no-safe-items'
    });
  });
});
