/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const ICON_PATH = join(dirname(fileURLToPath(import.meta.url)), 'icon.icns');

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Required OSType → expected pixel size (width, height). */
const REQUIRED_CHUNKS = new Map([
  ['icp4', [16, 16]],
  ['icp5', [32, 32]],
  ['icp6', [64, 64]],
  ['ic07', [128, 128]],
  ['ic08', [256, 256]],
  ['ic09', [512, 512]],
  ['ic10', [1024, 1024]],
  ['ic11', [32, 32]],
  ['ic12', [64, 64]],
  ['ic13', [256, 256]],
  ['ic14', [512, 512]]
]);

function readIcon() {
  return readFileSync(ICON_PATH);
}

/** Walk the icns container; returns [{ type, data }]. Throws on malformed layout. */
function parseIcns(buf) {
  assert.ok(buf.length >= 8, 'file shorter than icns header');
  assert.equal(buf.toString('ascii', 0, 4), 'icns', 'magic is not icns');
  assert.equal(buf.readUInt32BE(4), buf.length, 'header length != file byte length');
  const chunks = [];
  let offset = 8;
  while (offset < buf.length) {
    assert.ok(offset + 8 <= buf.length, 'truncated chunk header at ' + offset);
    const type = buf.toString('ascii', offset, offset + 4);
    const length = buf.readUInt32BE(offset + 4);
    assert.ok(length >= 8, 'chunk ' + type + ' length < 8');
    assert.ok(offset + length <= buf.length, 'chunk ' + type + ' overruns file');
    chunks.push({ type, data: buf.subarray(offset + 8, offset + length) });
    offset += length;
  }
  assert.equal(offset, buf.length, 'trailing or truncated bytes');
  return chunks;
}

function readPngInfo(png) {
  assert.ok(png.length >= 8 + 25, 'PNG too short');
  assert.ok(png.subarray(0, 8).equals(PNG_SIGNATURE), 'missing PNG signature');
  assert.equal(png.toString('ascii', 12, 16), 'IHDR', 'first PNG chunk is not IHDR');
  assert.equal(png.readUInt32BE(8), 13, 'IHDR length != 13');
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const tail = png.subarray(png.length - 12);
  assert.equal(tail.readUInt32BE(0), 0, 'IEND length != 0');
  assert.equal(tail.toString('ascii', 4, 8), 'IEND', 'PNG does not end with IEND');
  return { width, height };
}

describe('macOS app icon asset (desktop/build/icon.icns)', () => {
  it('exists and is non-empty', () => {
    assert.ok(existsSync(ICON_PATH), 'icon.icns missing');
    assert.ok(statSync(ICON_PATH).size > 8, 'icon.icns empty');
  });

  it('has icns magic and header length equal to file size', () => {
    const buf = readIcon();
    assert.equal(buf.toString('ascii', 0, 4), 'icns');
    assert.equal(buf.readUInt32BE(4), buf.length);
  });

  it('walks every chunk cleanly with no trailing bytes', () => {
    const chunks = parseIcns(readIcon());
    assert.ok(chunks.length >= REQUIRED_CHUNKS.size);
  });

  it('contains every required chunk as a valid PNG of the expected size', () => {
    const chunks = parseIcns(readIcon());
    const byType = new Map();
    for (const c of chunks) {
      assert.ok(!byType.has(c.type), 'duplicate chunk ' + c.type);
      byType.set(c.type, c.data);
    }
    for (const [type, [w, h]] of REQUIRED_CHUNKS) {
      const data = byType.get(type);
      assert.ok(data, 'missing chunk ' + type);
      const info = readPngInfo(data);
      assert.equal(info.width, w, type + ' width');
      assert.equal(info.height, h, type + ' height');
    }
  });

  it('ic10 is 1024x1024', () => {
    const ic10 = parseIcns(readIcon()).find((c) => c.type === 'ic10');
    assert.ok(ic10, 'ic10 missing');
    assert.deepEqual(readPngInfo(ic10.data), { width: 1024, height: 1024 });
  });
});
