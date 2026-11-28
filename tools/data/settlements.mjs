import { writeFile } from 'node:fs/promises';
import { scan } from './osm.mjs';
import { blocks } from './places.mjs';
import { buildingWings } from './building-wings.mjs';
import { encodeLine } from '../../src/world/line-codec.js';
import { project } from '../../src/world/projection.js';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { towns } from '../../src/world/itineraries.js';

const target = path.resolve(process.argv[2] || 'src/generated');
const { default: original } = await import(pathToFileURL(path.join(target, 'places.js')));

const settlements = towns.map(([, lat, lon]) => project(lat, lon));
const coords = new Map(),
  ways = [],
  farms = [];
await scan((o) => {
  if (o.type === 'node' && o.tags?.place === 'farm') farms.push(project(o.lat, o.lon).map(Math.round));
  if (o.type !== 'way' || !o.tags.building || o.tags.building === 'no') return;
  ways.push(o.refs);
  for (const ref of o.refs) coords.set(ref, null);
});
await scan((o) => {
  if (o.type === 'node' && coords.has(o.id)) coords.set(o.id, project(o.lat, o.lon).map(Math.round));
});
const outlines = [],
  wings = {};
const centers = [
  [64.142, -21.932],
  [63.418, -19.005],
].map((ll) => project(...ll));
for (const refs of ways) {
  const p = coords.get(refs[0]);
  if (!p || !settlements.some(([x, y]) => Math.abs(x - p[0]) < 1900 && Math.abs(y - p[1]) < 1900)) continue;
  const ring = refs.map((r) => coords.get(r));
  if (!ring.every(Boolean)) continue;
  const encoded = encodeLine(ring);
  outlines.push(encoded);
  if (!centers.some(([x, y]) => Math.hypot(p[0] - x, p[1] - y) < 780)) continue;
  const box = Object.entries(blocks([encoded], []).cells)[0];
  if (!box) continue;
  const [key, [dx, dy, , , a]] = box,
    parts = buildingWings(ring, (a * Math.PI) / 128);
  if (parts) (wings[key] ??= []).push([dx, dy, parts]);
}
const extra = {};
for (const [k, points] of Object.entries(blocks(outlines, []).cells)) {
  const present = original.cells[k] || [];
  const more = [];
  for (let i = 0; i < points.length; i += 5) {
    const x = points[i],
      y = points[i + 1];
    let exists = false;
    for (let j = 0; j < present.length; j += 5)
      if (Math.abs(present[j] - x) + Math.abs(present[j + 1] - y) < 9) {
        exists = true;
        break;
      }
    if (!exists) more.push(x, y, ...points.slice(i + 2, i + 5));
  }
  if (more.length) extra[k] = Buffer.from(more).toString('base64');
}
await writeFile(
  path.join(target, 'settlements.js'),
  'export default ' + JSON.stringify({ cells: extra, farms, wings }) + ';\n',
);
console.log(Object.keys(extra).length, farms.length);
