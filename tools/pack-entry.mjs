import { readFileSync, writeFileSync } from 'node:fs';
import { crc32 } from 'node:zlib';
import zopfli from '@gfx/zopfli';
import { Zip } from 'three/examples/jsm/libs/fflate.module.js';

const [destination, ...scripts] = process.argv.slice(2);
const chunks = [];
const archive = new Zip((error, chunk) => {
  if (error) throw error;
  chunks.push(chunk);
});
for (const file of scripts) {
  const bytes = readFileSync(file);
  const entry = {
    filename: file,
    compression: 8,
    mtime: new Date(2021, 0, 1),
    os: 3,
    attrs: 0o100644 << 16,
    size: bytes.length,
    crc: crc32(bytes),
  };
  archive.add(entry);
  entry.ondata(null, await zopfli.deflateAsync(bytes, { numiterations: 4 }), true);
}
archive.end();
writeFileSync(destination, Buffer.concat(chunks));
