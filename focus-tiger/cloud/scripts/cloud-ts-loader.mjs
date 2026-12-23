/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Node 20 fallback loader for cloud unit tests (registered only when the
 * runtime lacks --experimental-strip-types, i.e. Node < 22.6).
 * - resolve: append ".ts" to extensionless relative specifiers (bundler resolution).
 * - load: strip TypeScript syntax from .ts files via Vite's transformWithOxc,
 *   which focus-tiger already installs with `npm ci` (no extra dependency).
 */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

let transformWithOxc;

export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (err) {
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      !/\.[a-z0-9]+$/i.test(specifier) &&
      context.parentURL
    ) {
      for (const ext of ['.ts', '/index.ts']) {
        const cand = new URL(specifier + ext, context.parentURL);
        if (existsSync(fileURLToPath(cand))) {
          return nextResolve(specifier + ext, context);
        }
      }
    }
    throw err;
  }
}

export async function load(url, context, nextLoad) {
  if (url.startsWith('file:') && url.split('?')[0].endsWith('.ts')) {
    if (!transformWithOxc) {
      try {
        ({ transformWithOxc } = await import('vite'));
      } catch (err) {
        throw new Error(
          '[run-cloud-unit-tests] Node ' + process.version +
            ' cannot strip TypeScript and `vite` (focus-tiger devDependency) is not resolvable. ' +
            'Run `npm ci` in focus-tiger/, or use Node >= 22.6. Cause: ' + (err && err.message)
        );
      }
    }
    const filename = fileURLToPath(url);
    const source = await readFile(filename, 'utf8');
    const result = await transformWithOxc(source, filename, {});
    if (result.errors && result.errors.length > 0) {
      throw new Error('[run-cloud-unit-tests] transform failed for ' + filename + ': ' + JSON.stringify(result.errors));
    }
    return { format: 'module', source: result.code, shortCircuit: true };
  }
  return nextLoad(url, context);
}
