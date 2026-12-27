/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Guard for the 59 approved porcelain assets added to Yin's Collections
// (Armstrong 2026-12-27). Assets only: this test does not assert UI wiring.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, '../../public/ui/collection-objects');

const ORIGINAL_25 = [
  'blue-white-dragon-handle-gui.png',
  'blue-white-scholar-jar.png',
  'blue-white-taotie-ding.png',
  'bronze-gilt-hunting-stem-bowl.png',
  'bronze-gilt-pear-vase.png',
  'celadon-beast-foot-pan.png',
  'celadon-cong-vessel.png',
  'celadon-dragon-handle-he.png',
  'celadon-flared-gu.png',
  'celadon-garlic-mouth-vase.png',
  'cizhou-brown-taotie-ding.png',
  'ge-crackle-beast-gui.png',
  'ge-crackle-jue.png',
  'ge-crackle-lion-basin.png',
  'ge-crackle-three-peak-censer.png',
  'ge-crackle-tripod-ding.png',
  'gold-dragon-ewer.png',
  'jun-glaze-saddled-horse.png',
  'jun-splashed-dagger-axe.png',
  'silver-gilt-beast-box.png',
  'silver-gilt-bird-zun.png',
  'silver-gilt-boshan-mountain-censer.png',
  'silver-gilt-openwork-lotus-censer.png',
  'tixi-style-dragon-handle-gui.png',
  'tixi-style-taotie-gui.png'
];

const NEW_59 = [
'blue-white-0926-2671.png',
  'blue-white-0926-6724.png',
  'blue-white-0927-2889.png',
  'blue-white-0927-3071.png',
  'blue-white-0927-9513.png',
  'blue-white-underglaze-red-0927-2120.png',
  'blue-white-underglaze-red-0927-2174.png',
  'blue-white-underglaze-red-0927-4129.png',
  'blue-white-underglaze-red-0927-5674.png',
  'celadon-0926-1686.png',
  'celadon-0926-1944.png',
  'celadon-0926-1945.png',
  'celadon-0926-2292.png',
  'celadon-0926-2443.png',
  'celadon-0926-4099.png',
  'celadon-0926-4427.png',
  'celadon-0926-4758.png',
  'celadon-0926-9625.png',
  'celadon-0927-1356.png',
  'celadon-0927-1919.png',
  'celadon-0927-1937.png',
  'celadon-0927-2366.png',
  'celadon-0927-3188.png',
  'celadon-0927-3323.png',
  'celadon-0927-3778.png',
  'celadon-0927-4356.png',
  'celadon-0927-5008.png',
  'celadon-0927-6727.png',
  'celadon-0927-7617.png',
  'celadon-0927-8773.png',
  'jun-kiln-flambe-0927-3257.png',
  'jun-kiln-flambe-0927-6316.png',
  'langyao-red-0926-1096.png',
  'langyao-red-0926-6637.png',
  'langyao-red-0926-7431.png',
  'qingbai-porcelain-0926-3864.png',
  'red-glaze-0927-2110.png',
  'red-glaze-0927-6943.png',
  'red-glaze-0927-8019.png',
  'red-glaze-0927-9999.png',
  'tixi-carved-porcelain-0926-3752.png',
  'tixi-carved-porcelain-0926-5686.png',
  'tixi-carved-porcelain-0926-7542.png',
  'tixi-carved-porcelain-0926-9391.png',
  'tixi-carved-porcelain-0927-2307.png',
  'tixi-carved-porcelain-0927-3683.png',
  'tixi-carved-porcelain-0927-4567.png',
  'tixi-carved-porcelain-0927-5011.png',
  'tixi-carved-porcelain-0927-5344.png',
  'tixi-carved-porcelain-0927-8725.png',
  'white-porcelain-0926-1915.png',
  'white-porcelain-0926-8682.png',
  'white-porcelain-0927-7544.png',
  'white-porcelain-0927-9095.png',
  'wucai-polychrome-0927-1129.png',
  'wucai-polychrome-0927-1961.png',
  'wucai-polychrome-0927-6327.png',
  'wucai-polychrome-0927-8017.png',
  'wucai-polychrome-0927-8389.png',
];

// Source images whose base was cropped flat; excluded from intake.
const REJECTED_IDS = ['1463', '4408', '4896', '7298', '8163', '8323', '8485'];

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function pngFiles() {
  return readdirSync(DIR).filter((f) => f.toLowerCase().endsWith('.png')).sort();
}

test('collection-objects keeps the original 25 and adds the 59 approved porcelain PNGs (84 total)', () => {
  assert.equal(ORIGINAL_25.length, 25);
  assert.equal(NEW_59.length, 59);
  assert.equal(new Set(NEW_59).size, 59);
  for (const f of NEW_59) assert.ok(!ORIGINAL_25.includes(f), 'name collision: ' + f);
  const present = pngFiles();
  for (const f of [...ORIGINAL_25, ...NEW_59]) {
    assert.ok(present.includes(f), 'missing ' + f);
  }
  assert.equal(present.length, 84, 'expected 84 PNGs, got ' + present.length);
});

test('each of the 59 new porcelain PNGs is a valid RGBA PNG with longest side <= 1024', () => {
  for (const f of NEW_59) {
    const b = readFileSync(path.join(DIR, f));
    assert.ok(b.subarray(0, 8).equals(PNG_SIGNATURE), f + ': bad PNG signature');
    assert.equal(b.subarray(12, 16).toString('latin1'), 'IHDR', f + ': missing IHDR');
    const w = b.readUInt32BE(16);
    const h = b.readUInt32BE(20);
    const colorType = b[25];
    assert.equal(colorType, 6, f + ': color type ' + colorType + ' is not RGBA');
    assert.ok(w > 0 && h > 0 && Math.max(w, h) <= 1024, f + ': ' + w + 'x' + h + ' exceeds 1024');
  }
});

test('none of the 7 rejected source IDs are present in collection-objects', () => {
  const present = readdirSync(DIR);
  for (const id of REJECTED_IDS) {
    const hit = present.filter((f) => new RegExp('-' + id + '\\.png$').test(f));
    assert.deepEqual(hit, [], 'rejected id ' + id + ' present: ' + hit.join(', '));
  }
});
