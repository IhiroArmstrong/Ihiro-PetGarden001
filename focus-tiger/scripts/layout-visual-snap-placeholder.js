#!/usr/bin/env node
/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Placeholder for `npm run test:e2e:layout-vis-snap`.
 * Scheme phase (before 2026-12-08): echo only — never invoke Playwright,
 * never write *-snapshots* PNGs.
 *
 * SSOT: docs/LAYOUT_VISUAL_REGRESSION.md
 */
const enabled = process.env.FT_LAYOUT_VIS_SNAP === '1';
const surface = process.env.FT_LAYOUT_VIS_SURFACE || 'all';
const update = process.env.FT_LAYOUT_VIS_UPDATE === '1';

const lines = [
  'layout-visual-snap: scheme placeholder (no Playwright, no PNG).',
  'SSOT: focus-tiger/docs/LAYOUT_VISUAL_REGRESSION.md',
  `FT_LAYOUT_VIS_SNAP=${enabled ? '1' : '(unset — default skip; this script still exits 0)'}`,
  `surface=${surface} update_snapshots=${update ? '1' : '0'}`,
  'Do not --update-snapshots on macOS. Ubuntu Actions is the only baseline authority.',
  'Stage A: not in test:pr-smoke / pre-push. Stage B needs a separate PO call.'
];

console.log(lines.join('\n'));
process.exit(0);
