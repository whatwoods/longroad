import { createHash } from 'node:crypto';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { serialize, deserialize } from 'node:v8';
import { extract } from './osm.mjs';
import { raw } from './download.mjs';

export async function cachedOSM() {
  const hash = createHash('sha256');
  for (const file of [
    raw + '/iceland.osm.pbf',
    new URL('osm.mjs', import.meta.url),
    new URL('sites.mjs', import.meta.url),
    new URL('../../src/world/projection.js', import.meta.url),
    new URL('../../src/world/line-codec.js', import.meta.url),
  ])
    hash.update(await readFile(file));
  const file = raw + '/' + hash.digest('hex') + '.osm-cache';
  try {
    return deserialize(await readFile(file));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  const result = await extract();
  const temp = file + '.' + process.pid;
  await writeFile(temp, serialize(result));
  await rename(temp, file);
  return result;
}
