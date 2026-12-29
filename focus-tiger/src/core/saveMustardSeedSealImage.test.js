/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  mustardSeedSealExportFilename,
  mustardSeedSealPoemLinesForExport,
  renderMustardSeedSealCanvas,
  saveMustardSeedSealImage
} from './saveMustardSeedSealImage.js';

describe('saveMustardSeedSealImage', () => {
  it('mustardSeedSealExportFilename sanitizes case id', () => {
    assert.equal(
      mustardSeedSealExportFilename('mustard-seed-sumeru'),
      'samatia-mustard-seed-mustard-seed-sumeru.png'
    );
  });

  it('mustardSeedSealPoemLinesForExport uses zh primary for zh locale', () => {
    const lines = mustardSeedSealPoemLinesForExport(
      'mustard-seed-sumeru',
      'zh'
    );
    assert.match(lines.primaryLines[0], /大鵬/);
    assert.match(lines.secondaryLines[0], /roc/i);
  });

  it('mustardSeedSealPoemLinesForExport uses en primary for en locale', () => {
    const lines = mustardSeedSealPoemLinesForExport(
      'mustard-seed-sumeru',
      'en'
    );
    assert.match(lines.primaryLines[0], /roc/i);
    assert.match(lines.secondaryLines[0], /大鵬/);
  });

  it('renderMustardSeedSealCanvas returns sized canvas', () => {
    const canvas = renderMustardSeedSealCanvas({
      title: 'Mustard Seed',
      primaryLines: ['Line one'],
      secondaryLines: ['副句'],
      attribution: '樂五齋詩稿',
      footer: 'Walking the Yin Way. · Focus Tiger',
      createElement: (tag) => {
        if (tag !== 'canvas') throw new Error('expected canvas');
        return {
          width: 0,
          height: 0,
          getContext: () => ({
            fillStyle: '',
            fillRect: () => {},
            fillText: () => {},
            drawImage: () => {},
            strokeRect: () => {},
            measureText: (text) => ({ width: String(text).length * 8 }),
            textAlign: '',
            font: '',
            lineWidth: 0,
            strokeStyle: ''
          })
        };
      }
    });
    assert.equal(canvas.width, 1080);
    assert.equal(canvas.height, 1350);
  });

  it('saveMustardSeedSealImage downloads png for known case', async () => {
    const clicks = [];
    const result = await saveMustardSeedSealImage({
      caseId: 'mustard-seed-sumeru',
      locale: 'en',
      badgeImage: { width: 100, height: 100, naturalWidth: 100, naturalHeight: 100 },
      createElement: (tag) => {
        if (tag === 'canvas') {
          return {
            width: 0,
            height: 0,
            getContext: () => ({
              fillStyle: '',
              fillRect: () => {},
              fillText: () => {},
              drawImage: () => {},
              strokeRect: () => {},
              measureText: (text) => ({ width: String(text).length * 8 }),
              textAlign: '',
              font: '',
              lineWidth: 0,
              strokeStyle: ''
            }),
            toBlob: (cb) => cb(new Blob(['x'], { type: 'image/png' }))
          };
        }
        if (tag === 'a') {
          return { click: () => clicks.push(1), href: '', download: '', rel: '' };
        }
        throw new Error(`unexpected tag ${tag}`);
      },
      createObjectURL: () => 'blob:test',
      revokeObjectURL: () => {}
    });
    assert.equal(result.ok, true);
    assert.equal(clicks.length, 1);
    assert.match(result.filename, /mustard-seed-sumeru\.png$/);
  });

  it('saveMustardSeedSealImage fails closed on unknown case', async () => {
    const result = await saveMustardSeedSealImage({ caseId: 'nope' });
    assert.equal(result.ok, false);
    assert.equal(result.filename, '');
  });
});

// #30 K1: Contemplative Archive seals (ca-01-…) can be saved as PNG.
it('resolveSealExportCase finds mustard-seed and ca-01 archive seals', async () => {
  const { resolveSealExportCase } = await import('./saveMustardSeedSealImage.js');
  assert.equal(resolveSealExportCase('mustard-seed-sumeru').archiveEntry, null);
  const ca = resolveSealExportCase('ca-01-old-pond');
  assert.equal(ca.archiveEntry.id, 'ca-01-old-pond');
  assert.equal(ca.verse.id, 'ca-01-old-pond');
  assert.equal(resolveSealExportCase('nope'), null);
});

it('saveMustardSeedSealImage downloads png for ca-01 contemplative archive seal', async () => {
  const clicks = [];
  const loaded = [];
  const result = await saveMustardSeedSealImage({
    caseId: 'ca-01-old-pond',
    locale: 'en',
    loadImage: async (src) => {
      loaded.push(src);
      return { width: 100, height: 100, naturalWidth: 100, naturalHeight: 100 };
    },
    createElement: (tag) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => ({
            fillStyle: '',
            fillRect: () => {},
            fillText: () => {},
            drawImage: () => {},
            strokeRect: () => {},
            measureText: (text) => ({ width: String(text).length * 8 }),
            textAlign: '',
            font: '',
            lineWidth: 0,
            strokeStyle: ''
          }),
          toBlob: (cb) => cb(new Blob(['x'], { type: 'image/png' }))
        };
      }
      if (tag === 'a') {
        return { click: () => clicks.push(1), href: '', download: '', rel: '' };
      }
      throw new Error('unexpected tag ' + tag);
    },
    createObjectURL: () => 'blob:test',
    revokeObjectURL: () => {}
  });
  assert.equal(result.ok, true);
  assert.equal(result.caseId, 'ca-01-old-pond');
  assert.equal(clicks.length, 1);
  assert.match(result.filename, /ca-01-old-pond\.png$/);
  assert.equal(loaded.length, 1);
  const lines = mustardSeedSealPoemLinesForExport('ca-01-old-pond', 'en');
  assert.match(lines.primaryLines.join(' '), /OLD POND/);
});

// Repo-wide legacy slogan cleanup: the default seal footer must not fall back
// to the retired "Walking the Yin Way." line when no footer is passed.
it('renderMustardSeedSealCanvas default footer uses the current localized seal', () => {
  const expected = {
    en: 'Quiet moments worth keeping. · Samatia',
    ja: '心に残したい、静かなひととき。 · Samatia',
    zh: '留住值得珍藏的安静时光。 · Samatia'
  };
  const legacy = /walking the yin way|yin way|寅の道|寅之道|體驗寅/i;
  for (const [locale, seal] of Object.entries(expected)) {
    /** @type {string[]} */
    const texts = [];
    renderMustardSeedSealCanvas({
      title: 'Mustard Seed',
      primaryLines: ['Line one'],
      secondaryLines: [],
      attribution: '',
      locale,
      createElement: (tag) => {
        if (tag !== 'canvas') throw new Error('expected canvas');
        return {
          width: 0,
          height: 0,
          getContext: () => ({
            fillStyle: '',
            fillRect: () => {},
            fillText: (text) => texts.push(String(text)),
            drawImage: () => {},
            strokeRect: () => {},
            measureText: (text) => ({ width: String(text).length * 8 }),
            textAlign: '',
            font: '',
            lineWidth: 0,
            strokeStyle: ''
          })
        };
      }
    });
    assert.ok(texts.includes(seal), locale + ': ' + JSON.stringify(texts));
    assert.equal(texts.some((text) => legacy.test(text)), false, locale);
  }
});

it('renderMustardSeedSealCanvas keeps an explicitly passed footer', () => {
  /** @type {string[]} */
  const texts = [];
  renderMustardSeedSealCanvas({
    title: 'Mustard Seed',
    primaryLines: ['Line one'],
    secondaryLines: [],
    attribution: '',
    footer: 'Custom footer · Samatia',
    locale: 'ja',
    createElement: (tag) => {
      if (tag !== 'canvas') throw new Error('expected canvas');
      return {
        width: 0,
        height: 0,
        getContext: () => ({
          fillStyle: '',
          fillRect: () => {},
          fillText: (text) => texts.push(String(text)),
          drawImage: () => {},
          strokeRect: () => {},
          measureText: (text) => ({ width: String(text).length * 8 }),
          textAlign: '',
          font: '',
          lineWidth: 0,
          strokeStyle: ''
        })
      };
    }
  });
  assert.ok(texts.includes('Custom footer · Samatia'));
});
