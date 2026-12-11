/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it, beforeEach } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  applyWhereCardScrollTop,
  captureWhereCardScrollPreservingUserHold,
  heldWhereCardScrollTop,
  noteWhereCardUserScroll,
  resetWhereCardScrollHoldForTests
} from './homeV2WhereScrollHold.js';

describe('homeV2WhereScrollHold', () => {
  beforeEach(() => {
    resetWhereCardScrollHoldForTests();
  });

  it('user scroll to 0 overwrites a previous offset so restore can return to the intro', () => {
    noteWhereCardUserScroll(412);
    noteWhereCardUserScroll(0);
    const host = { scrollTop: 80 };
    applyWhereCardScrollTop(host);
    assert.equal(heldWhereCardScrollTop(), 0);
    assert.equal(host.scrollTop, 0);
  });

  it('layout capture at 0 does not clobber a user offset (bottom must stay)', () => {
    noteWhereCardUserScroll(412);
    captureWhereCardScrollPreservingUserHold({ scrollTop: 0 });
    const host = { scrollTop: 0 };
    applyWhereCardScrollTop(host);
    assert.equal(heldWhereCardScrollTop(), 412);
    assert.equal(host.scrollTop, 412);
  });

  it('keeps a mid or bottom offset from capture or user scroll', () => {
    const host = { scrollTop: 0 };
    captureWhereCardScrollPreservingUserHold({ scrollTop: 180 });
    applyWhereCardScrollTop(host);
    assert.equal(host.scrollTop, 180);
    noteWhereCardUserScroll(640);
    applyWhereCardScrollTop(host);
    assert.equal(host.scrollTop, 640);
  });

  it('Where capture/restore never ignore user scrollTop 0', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const detailSrc = readFileSync(join(here, 'GrowthJourneyDetailUI.js'), 'utf8');
    const phase2Src = readFileSync(join(here, 'homeLayoutV2Phase2.js'), 'utf8');
    const lotusSrc = readFileSync(join(here, 'LotusPondChrome.js'), 'utf8');

    assert.match(detailSrc, /noteWhereCardUserScroll/);
    assert.match(detailSrc, /captureWhereCardScrollPreservingUserHold/);
    assert.match(detailSrc, /applyWhereCardScrollTop/);
    assert.doesNotMatch(detailSrc, /if \(top > 0\) \{\s*this\._v2WhereScrollTopMemory/);

    assert.match(phase2Src, /captureWhereCardScrollPreservingUserHold/);
    assert.match(phase2Src, /applyWhereCardScrollTop/);
    assert.doesNotMatch(phase2Src, /if \(top > 0\) heldHomeV2WhereScrollTop/);
    assert.match(phase2Src, /if \(saved <= 0\) return/);

    assert.match(lotusSrc, /heldWhereCardScrollTop/);
    assert.match(lotusSrc, /applyWhereCardScrollTop/);
    assert.doesNotMatch(lotusSrc, /savedScrollTop <= 0\) return/);
  });
});
