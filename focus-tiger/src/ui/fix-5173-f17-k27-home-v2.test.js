/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));

describe('fix/5173-f17-k27-home-v2', () => {
  const skeletonSrc = readFileSync(
    join(here, 'homeLayoutV2DesignFreezeSkeleton.js'),
    'utf8'
  );
  const tigerSrc = readFileSync(join(here, 'TigerReflectionMoment.js'), 'utf8');
  const detailSrc = readFileSync(join(here, 'GrowthJourneyDetailUI.js'), 'utf8');

  it('F-17: skeleton hides idle CTAs while #tiger-reflection-moment is mounted', () => {
    assert.match(
      skeletonSrc,
      /:has\(#tiger-reflection-moment\)[\s\S]*#ft-wide-home-ctas/
    );
    assert.match(
      skeletonSrc,
      /:has\(#tiger-reflection-moment\)[\s\S]*#ft-home-idle-greeting/
    );
    assert.match(
      skeletonSrc,
      /:has\(#tiger-reflection-moment\)[\s\S]*#ft-home-begin-practice/
    );
    assert.match(
      skeletonSrc,
      /:has\(#tiger-reflection-moment\)[\s\S]*display:\s*none\s*!important/
    );
  });

  it('F-17: TigerReflectionMoment docks lower/compact on homepage v2', () => {
    assert.match(tigerSrc, /ft-home-layout-v2/);
    assert.match(tigerSrc, /min\(36vh, calc\(100dvh - 300px\)\)/);
    assert.match(tigerSrc, /dataset\.homeV2Dock = 'lower'/);
    assert.match(tigerSrc, /min\(72vh, calc\(100dvh - 140px\)\)/);
  });

  it('F-17: narrow v2 reflection card is not squeezed by the 176px side inset', () => {
    assert.match(tigerSrc, /narrowV2[\s\S]*max-width: 479px/);
    assert.match(tigerSrc, /width:min\(460px,calc\(100vw - 32px\)\)/);
    assert.match(tigerSrc, /width:min\(460px,calc\(100vw - 176px\)\)/);
    assert.match(tigerSrc, /min\(52vh, calc\(100dvh - 330px\)\)/);
    assert.match(tigerSrc, /max\(96px, calc\(88px \+ env\(safe-area-inset-bottom, 0px\)\)\)/);
    assert.match(tigerSrc, /_liftOverlayForNarrowV2/);
    assert.match(tigerSrc, /_restoreOverlayAfterNarrowV2\(\)/);
  });

  it('K-27: v2 Where hides track-hint and strengthens section hierarchy', () => {
    assert.match(
      skeletonSrc,
      /growth-journey-detail__track-hint[\s\S]*display:\s*none\s*!important/
    );
    assert.match(
      skeletonSrc,
      /growth-journey-detail__next\[hidden\][\s\S]*display:\s*none\s*!important/
    );
    assert.match(
      skeletonSrc,
      /growth-journey-detail__goals[\s\S]*growth-journey-detail__notebook[\s\S]*growth-journey-detail__paper[\s\S]*border-top/
    );
    assert.match(skeletonSrc, /growth-journey-detail__paper-title/);
  });

  it('K-27: embedded Where dedupes nextEl against top copy and titles practice paper', () => {
    assert.match(detailSrc, /_v2WhereScrollHost && !this\.nextEl\.hidden/);
    assert.match(detailSrc, /ft-home-v2-where-copy/);
    assert.match(detailSrc, /practice-paper-section-title/);
    assert.match(detailSrc, /PRACTICE_PAPER_TITLE/);
    assert.match(detailSrc, /growth-journey-detail__paper-title/);
  });
});
