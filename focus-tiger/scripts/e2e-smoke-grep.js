/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * SSOT for the `--grep` subset used by `npm run test:e2e:smoke` (and pre-push
 * `e2e:changed` runs that must stay aligned with CI pr-smoke).
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * @returns {string}
 */
export function readE2eSmokeGrepFromPackage() {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const script = String(pkg.scripts?.['test:e2e:smoke'] || '');
  const m = script.match(/--grep\s+"([^"]+)"/);
  if (!m) {
    throw new Error('Could not parse --grep from package.json test:e2e:smoke');
  }
  return m[1];
}