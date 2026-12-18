/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-R regression: card PNG export + custom ritual HUD boundaries.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  loadMustardSeedBadgeImage,
  saveMustardSeedSealImage
} from './saveMustardSeedSealImage.js';
import {
  loadDailyCardStill,
  paintJourneyDailyCard,
  saveJourneyDailyCard
} from './journeyDailyCard.js';
import {
  collectionPieceCardLines,
  loadCollectionPieceImage,
  saveCollectionPieceCard
} from './collectionPieceCard.js';
import {
  loadArtChosenPieceImage,
  saveArtChosenPieceCard
} from './artChosenPieceCard.js';
import { CustomRitualPlaybackHud } from './customRitual/customRitualPlaybackHud.js';

class ThrowingImage {
  set src(_v) {
    throw new Error('bad src');
  }
}
class HangingImage {
  set src(_v) {}
}

function within(promise, ms = 1500) {
  return Promise.race([
    promise.then(
      (v) => ({ settled: true, v }),
      (e) => ({ settled: true, rejected: e?.message || String(e) })
    ),
    new Promise((r) => setTimeout(() => r({ settled: false }), ms))
  ]);
}

function makeCanvas({ ctxNull = false } = {}) {
  const texts = [];
  const ctx = {
    fillStyle: '',
    font: '',
    fillRect() {},
    fillText(t) {
      texts.push(String(t));
    },
    measureText(t) {
      return { width: String(t).length * 8 };
    },
    drawImage() {},
    strokeRect() {}
  };
  const canvas = {
    width: 0,
    height: 0,
    texts,
    getContext: () => {
      if (ctxNull) return null;
      ctx.canvas = canvas;
      return ctx;
    }
  };
  return canvas;
}

describe('card image loaders', () => {
  it('resolve null instead of rejecting when image construction throws', async () => {
    const prev = globalThis.Image;
    globalThis.Image = ThrowingImage;
    try {
      assert.equal(await loadDailyCardStill('/x.png'), null);
    } finally {
      if (prev === undefined) delete globalThis.Image;
      else globalThis.Image = prev;
    }
    assert.equal(await loadCollectionPieceImage('/x.png', { Image: ThrowingImage }), null);
    assert.equal(await loadArtChosenPieceImage('/x.png', { Image: ThrowingImage }), null);
    assert.equal(await loadMustardSeedBadgeImage('/x.png', { Image: ThrowingImage }), null);
  });

  it('do not hang forever when the image never fires load or error', async () => {
    const prev = globalThis.Image;
    globalThis.Image = HangingImage;
    try {
      const results = await Promise.all([
        within(loadDailyCardStill('/x.png'), 12000),
        within(loadCollectionPieceImage('/x.png', { Image: HangingImage }), 12000),
        within(loadArtChosenPieceImage('/x.png', { Image: HangingImage }), 12000),
        within(loadMustardSeedBadgeImage('/x.png', { Image: HangingImage }), 12000)
      ]);
      for (const r of results) {
        assert.equal(r.settled, true, 'image loader stayed pending');
        assert.equal(r.v, null);
      }
    } finally {
      if (prev === undefined) delete globalThis.Image;
      else globalThis.Image = prev;
    }
  });
});

describe('card save failures settle as failure instead of rejecting', () => {
  it('journey daily card returns false when download rejects', async () => {
    const ok = await saveJourneyDailyCard({
      dateKey: '2026-10-01',
      minutes: 10,
      quote: 'q',
      createCanvas: () => makeCanvas(),
      download: async () => {
        throw new Error('SecurityError tainted');
      }
    });
    assert.equal(ok, false);
  });

  it('journey daily card tolerates missing opts', async () => {
    assert.equal(await saveJourneyDailyCard(undefined), false);
  });

  it('collection piece card returns false when download rejects', async () => {
    const ok = await saveCollectionPieceCard({
      owned: true,
      skuId: 'sku-1',
      createCanvas: () => makeCanvas(),
      download: async () => {
        throw new Error('SecurityError tainted');
      }
    });
    assert.equal(ok, false);
  });

  it('art chosen piece card returns false when download rejects', async () => {
    const ok = await saveArtChosenPieceCard({
      owned: true,
      sheetId: 'sheet-1',
      createCanvas: () => makeCanvas(),
      download: async () => {
        throw new Error('SecurityError tainted');
      }
    });
    assert.equal(ok, false);
  });

  it('mustard seed seal returns ok:false when 2d context is unavailable', async () => {
    const result = await saveMustardSeedSealImage({
      caseId: 'mustard-seed-sumeru',
      badgeImage: { width: 10, height: 10 },
      createElement: () => makeCanvas({ ctxNull: true })
    });
    assert.equal(result.ok, false);
  });

  it('mustard seed seal returns ok:false when download rejects', async () => {
    const canvas = makeCanvas();
    canvas.toBlob = () => {
      throw new Error('SecurityError tainted');
    };
    const result = await saveMustardSeedSealImage({
      caseId: 'mustard-seed-sumeru',
      badgeImage: { width: 10, height: 10 },
      createElement: () => canvas
    });
    assert.equal(result.ok, false);
  });
});

describe('non-finite minutes do not leak onto cards', () => {
  it('journey daily card paints 0 min for Infinity minutes', () => {
    const canvas = makeCanvas();
    paintJourneyDailyCard(canvas.getContext('2d'), {
      dateKey: '2026-10-01',
      minutes: Infinity,
      quote: ''
    });
    assert.equal(canvas.texts.includes('Infinity min'), false);
  });

  it('collection piece lines use 0 for Infinity lifetime minutes', () => {
    const lines = collectionPieceCardLines({ lifetimeMinutes: Infinity, t: (k) => k });
    assert.equal(lines.minutes, 0);
  });
});

class El {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.dataset = {};
    this.style = {};
    this.listeners = {};
    this.hidden = false;
    this.textContent = '';
    this.parent = null;
    this.id = '';
  }
  append(...c) {
    c.forEach((x) => {
      x.parent = this;
      this.children.push(x);
    });
  }
  appendChild(c) {
    c.parent = this;
    this.children.push(c);
    return c;
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this);
    this.parent = null;
  }
  addEventListener(t, f) {
    (this.listeners[t] ||= []).push(f);
  }
  click() {
    (this.listeners.click || []).forEach((f) => f());
  }
}

describe('custom ritual playback HUD boundaries', () => {
  const prevDoc = globalThis.document;
  it('setup document', () => {
    globalThis.document = { createElement: (t) => new El(t) };
  });

  it('show(null) / show(undefined) do not throw', () => {
    const hud = new CustomRitualPlaybackHud(new El('div'), {});
    assert.doesNotThrow(() => hud.show(null));
    assert.doesNotThrow(() => hud.show(undefined));
    hud.dispose();
  });

  it('a throwing button handler does not escape the click listener', () => {
    const hud = new CustomRitualPlaybackHud(new El('div'), {
      onLeave: () => {
        throw new Error('leave boom');
      },
      onContinuePrompt: () => {
        throw new Error('continue boom');
      }
    });
    hud.show({ kind: 'prompt', promptText: 'p' });
    assert.doesNotThrow(() => hud.leaveBtn.click());
    assert.doesNotThrow(() => hud.continueBtn.click());
    hud.dispose();
  });

  it('show after dispose does not remount the HUD', () => {
    const container = new El('div');
    const hud = new CustomRitualPlaybackHud(container, {});
    hud.dispose();
    hud.show({ kind: 'silence', remainingSec: 3 });
    assert.equal(hud.isOpen(), false);
    assert.equal(container.children.length, 0);
  });

  it('restore document', () => {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  });
});
