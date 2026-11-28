import fs from 'node:fs';
import { crc32 } from 'node:zlib';
import { PNG } from 'pngjs';
import { tilesPerSide } from '../../src/world/grid.js';
import manifest from '../../src/generated/manifest.js';
const dir = new URL('../../public/data/', import.meta.url);
function read(name) {
  const file = fs.readFileSync(new URL(name, dir));
  if (file[24] !== 8 || ![0, 2].includes(file[25])) throw Error('不透明八位 PNG ' + name);
  for (let i = 8; i < file.length; i += 12 + file.readUInt32BE(i)) {
    if (!['IHDR', 'IDAT', 'IEND'].includes(file.toString('ascii', i + 4, i + 8)))
      throw Error('多余的 PNG 块 ' + name);
  }
  return PNG.sync.read(file);
}
for (const [i, [layer, , , w, h, crc]] of manifest.core.entries()) {
  const f = read(layer + '-' + i + '.png');
  if (w !== f.width || h !== f.height || crc32(f.data) !== crc) throw Error('基础像素损坏 ' + i);
}
let atlas;
for (let i = 0; i < manifest.detail.length; i += 2) {
  const slot = (i / 2) % tilesPerSide ** 2;
  if (!slot) atlas = read('detail-' + Math.floor(i / (2 * tilesPerSide ** 2)) + '.png');
  let crc = 0;
  for (let j = 0; j < 128; j++) {
    const k = ((Math.floor(slot / tilesPerSide) * 128 + j) * atlas.width + (slot % tilesPerSide) * 128) * 4;
    crc = crc32(atlas.data.subarray(k, k + 512), crc);
  }
  if (crc !== manifest.detail[i + 1]) throw Error('道路细节损坏 ' + manifest.detail[i]);
}
console.log('像素校验通过', manifest.core.length, '张基础图', manifest.detail.length / 2, '块道路细节');
