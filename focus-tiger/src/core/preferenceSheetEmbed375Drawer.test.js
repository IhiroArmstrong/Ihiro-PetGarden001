/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { preferenceSheetEmbedCss } from './preferenceSheetEmbed.js';

const here = dirname(fileURLToPath(import.meta.url));

describe('375 Sit options drawer: reminder subpage + sticky header', () => {
  it('embedded panels out-specify the narrow stage fixed-position rules', () => {
    const css = preferenceSheetEmbedCss();
    const narrow = readFileSync(join(here, '../ui/NarrowIdleShell.js'), 'utf8');
    // Stage rules that pull reminder / wrap-up panels out of flow.
    assert.match(
      narrow,
      /ft-narrow-stage-reminder \.reminder-pref__panel \{\s*position: fixed !important/
    );
    assert.match(
      narrow,
      /ft-narrow-stage-work-end \.work-end-pref__panel \{\s*position: fixed !important/
    );
    const override =
      /body\.ft-narrow-shell\.ft-narrow-park\.ft-pref-sheet-embed \.ft-narrow-sheet \[data-pref-sheet-embed="1"\]\[data-pref-sheet-embed="1"\][^{]*\{([^}]*)\}/.exec(
        css
      );
    assert.ok(override, 'embed override selector present');
    assert.match(override[1], /position: relative !important/);
    assert.match(override[1], /width: 100% !important/);
    assert.match(override[1], /transform: none !important/);
    // 4 classes + 1 element-less + 2 attributes = (0, 6, 0) > stage (0, 5, 0).
    const sel = override[0].split('{')[0];
    const classes = (sel.match(/\.[\w-]+/g) || []).length;
    const attrs = (sel.match(/\[/g) || []).length;
    assert.ok(classes + attrs >= 6, `specificity ${classes + attrs} must beat 5`);
  });

  it('subpage hides the main drawer quiet-week strip and Messages entry', () => {
    const css = preferenceSheetEmbedCss();
    assert.match(
      css,
      /body\.ft-pref-sheet-embed \.ft-narrow-sheet > \.ft-narrow-sheet__heatmap,[\s\S]*?ft-narrow-notifications-entry-slot \{\s*display: none !important/
    );
    assert.match(
      css,
      /body\.ft-pref-sheet-embed \.ft-narrow-sheet > \.ft-pref-sheet-page \{[^}]*min-height: min\(60vh, 420px\)/
    );
  });

  it('narrow drawer title bar (title, back, close) is sticky with an opaque background', () => {
    const narrow = readFileSync(join(here, '../ui/NarrowIdleShell.js'), 'utf8');
    const headStart = narrow.indexOf('.ft-narrow-sheet__head {');
    const head = [null, narrow.slice(headStart, narrow.indexOf('.ft-narrow-sheet__title {', headStart))];
    assert.ok(head);
    assert.match(head[1], /position: sticky/);
    assert.match(head[1], /top: -8px/);
    assert.match(head[1], /background: rgba\(255, 252, 245, 0\.97\)/);
    assert.match(head[1], /z-index: \$\{Z\.SCENE\}/);
  });
});
