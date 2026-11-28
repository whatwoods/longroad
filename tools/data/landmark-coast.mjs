import { readFile, writeFile } from 'node:fs/promises';
import { scan } from './osm.mjs';
import { project, convergence } from '../../src/world/projection.js';

const areas = [
  [63.4, -19.06, 8500],
  [64.04, -16.18, 2900],
  [64.766, -23.62, 1500],
  [65.072, -14.018, 1100],
  [66.0455, -17.3444, 1000],
  [64.1504, -21.9328, 850],
].map(([lat, lon, r]) => [...project(lat, lon), r]);
const ways = [],
  nodes = new Map();
await scan((o) => {
  if (o.type !== 'way' || o.tags.natural !== 'coastline') return;
  ways.push(o.refs);
  for (const id of o.refs) nodes.set(id, null);
});
await scan((o) => {
  if (o.type === 'node' && nodes.has(o.id)) nodes.set(o.id, project(o.lat, o.lon));
});
const lines = [];
for (const refs of ways) {
  let line = [];
  for (const id of refs) {
    const p = nodes.get(id);
    if (p && areas.some(([x, y, r]) => Math.abs(x - p[0]) < r && Math.abs(y - p[1]) < r)) line.push(p);
    else {
      if (line.length > 1) lines.push(line);
      line = [];
    }
  }
  if (line.length > 1) lines.push(line);
}
await writeFile('data-raw/m2b-coast.json', JSON.stringify(lines));
console.log(lines.length);
const records = JSON.parse(await readFile('docs/data/landmarks.json', 'utf8'));
const shores = {};
for (const site of records.filter((s) => ['vikurfjara', 'diamond-beach', 'reynisfjara'].includes(s.id))) {
  const [cx, cy] = project(site.lat, site.lon);
  const heading = Math.PI - ((site.facing_deg - convergence(site.lon)) * Math.PI) / 180;
  const cs = Math.cos(heading),
    sn = Math.sin(heading);
  const local = ([x, y]) => [(x - cx) * cs + (y - cy) * sn, (x - cx) * sn - (y - cy) * cs];
  const spans = lines.flatMap((line) => {
    const p = line.map(local);
    return p
      .slice(1)
      .map((b, i) => [p[i], b])
      .filter(
        ([a, b]) =>
          Math.min(Math.abs(a[0]), Math.abs(b[0])) < 1300 && Math.min(Math.abs(a[1]), Math.abs(b[1])) < 400,
      );
  });
  const profile = [];
  for (let x = -810; x <= 810; x += 30) {
    let nearest;
    for (const [a, b] of spans) {
      const t = (x - a[0]) / (b[0] - a[0]);
      if (t < 0 || t > 1 || !Number.isFinite(t)) continue;
      const z = a[1] + (b[1] - a[1]) * t;
      if (nearest === undefined || Math.abs(z) < Math.abs(nearest)) nearest = z;
    }
    profile.push(nearest === undefined ? null : Math.round(nearest));
  }
  shores[site.id] = profile;
}
await writeFile('src/generated/surf.json', JSON.stringify(shores) + '\n');
