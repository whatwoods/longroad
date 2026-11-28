import { writeFile } from 'node:fs/promises';
import { scan } from './osm.mjs';
import { Roads } from '../../src/world/roads.js';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { project } from '../../src/world/projection.js';

const target = path.resolve(process.argv[2] || 'src/generated');
const { default: graph } = await import(pathToFileURL(path.join(target, 'roads.js')));

const roads = new Roads();
for (const _ of roads.build(graph)) {
}
const ways = [],
  nodes = new Map();
await scan((o) => {
  if (o.type !== 'way' || !o.tags.highway) return;
  const t = o.tags,
    dir =
      t.oneway === '-1'
        ? -1
        : /^(yes|true|1)$/.test(t.oneway) || (!t.oneway && t.junction === 'roundabout')
          ? 1
          : 0;
  if (!dir) return;
  ways.push([o.refs, dir, t.junction === 'roundabout']);
  for (const id of o.refs) nodes.set(id, null);
});
await scan((o) => {
  if (o.type === 'node' && nodes.has(o.id)) nodes.set(o.id, project(o.lat, o.lon));
});
const votes = new Float64Array(roads.edges.length);
const circle = new Float64Array(votes.length);
for (const [refs, dir, roundabout] of ways)
  for (let i = 1; i < refs.length; i++) {
    const a = nodes.get(refs[i - 1]),
      b = nodes.get(refs[i]);
    if (!a || !b) continue;
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      n = Math.hypot(dx, dy);
    const hit = roads.nearest((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 2.6);
    if (!hit || !n) continue;
    const s = hit.s,
      dot = (dx * s.dx + dy * s.dy) / (n * s.len);
    if (Math.abs(dot) > 0.88) {
      votes[s.edge.id] += n * dir * Math.sign(dot);
      if (roundabout) circle[s.edge.id] += n;
    }
  }
const packed = Buffer.alloc(Math.ceil(roads.edges.length / 4));
for (const e of roads.edges)
  if (e && Math.abs(votes[e.id]) > e.length * 0.45)
    packed[e.id >> 2] |= (votes[e.id] > 0 ? 1 : 2) << ((e.id % 4) * 2);
await writeFile(
  path.join(target, 'directions.json'),
  JSON.stringify({
    signed: packed.toString('base64'),
    round: roads.edges.filter((e) => e && circle[e.id] > e.length * 0.45).map((e) => e.id),
  }) + '\n',
);
console.log(packed.length);
