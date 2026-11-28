import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { scan, simplify } from './osm.mjs';
import { west, south, east, north } from './raster.mjs';
import { pathToFileURL } from 'node:url';
import { Roads } from '../../src/world/roads.js';
import { project } from '../../src/world/projection.js';

const output = path.resolve(process.argv[2] || 'src/generated', 'woodland.js');
const step = 96;
const width = Math.ceil((east - west) / step),
  height = Math.ceil((north - south) / step);
const cells = new Uint8Array(width * height);
const ways = new Map(),
  relations = [],
  positions = new Map(),
  treeRows = [],
  trees = [];
const { default: graph } = await import(pathToFileURL(path.resolve(path.dirname(output), 'roads.js')));
const roads = new Roads();
for (const _ of roads.build(graph)) {
}
const roadCells = new Uint8Array(cells.length);
for (const edge of roads.edges)
  for (const s of edge.segs) {
    const steps = Math.max(1, Math.ceil(s.len / (step * 0.8)));
    for (let i = 0; i <= steps; i++) {
      const gx = Math.floor((s.x + (s.dx * i) / steps - west) / step),
        gy = Math.floor((s.y + (s.dy * i) / steps - south) / step);
      if (gx >= 2 && gy >= 2 && gx < width - 2 && gy < height - 2)
        for (let row = gy - 2; row <= gy + 2; row++)
          roadCells.fill(1, row * width + gx - 2, row * width + gx + 3);
    }
  }
function species(tags) {
  const name = tags.genus || tags.species || '';
  if (tags.leaf_type === 'needleleaved' || /Picea|Pinus|Abies/i.test(name)) return 2;
  if (/Betula|Salix/i.test(name)) return 1;
  return 0;
}
function habitat(tags) {
  if (tags.natural === 'wetland' && !['tidalflat', 'saltmarsh', 'reedbed:open_water'].includes(tags.wetland))
    return 4;
  if (tags.natural !== 'wood' && tags.landuse !== 'forest') return 0;
  if (tags.leaf_type === 'needleleaved' || /Picea|Pinus|Larix/i.test(tags.genus || '')) return 2;
  if (tags.leaf_type === 'broadleaved' || /Betula|Salix|Populus/i.test(tags.genus || '')) return 1;
  return 3;
}
await scan((o) => {
  if (!o.tags) return;
  if (o.type === 'node') {
    if (o.tags.natural === 'tree') {
      const [x, y] = project(o.lat, o.lon);
      if (roads.nearest(x, y, 200)) trees.push([x, y, species(o.tags)]);
    }
    return;
  }
  if (o.type === 'way' && o.tags.natural === 'tree_row')
    treeRows.push({ refs: o.refs, kind: species(o.tags) });
  const kind = habitat(o.tags);
  if (!kind) return;
  if (o.type === 'way') ways.set(o.id, { refs: o.refs, kind });
  else if (o.type === 'relation' && o.tags.type === 'multipolygon')
    relations.push({
      parts: o.members.filter(
        (m) => m.type === 'way' && (!m.role || m.role === 'outer' || m.role === 'inner'),
      ),
      kind,
    });
});
const missing = new Set(relations.flatMap((r) => r.parts.map((m) => m.id)).filter((id) => !ways.has(id)));
if (missing.size)
  await scan((o) => {
    if (o.type === 'way' && missing.has(o.id)) ways.set(o.id, { refs: o.refs, kind: 0 });
  });
for (const { refs } of ways.values()) for (const id of refs) positions.set(id, null);
for (const { refs } of treeRows) for (const id of refs) positions.set(id, null);
await scan((o) => {
  if (o.type === 'node' && positions.has(o.id)) positions.set(o.id, project(o.lat, o.lon));
});
// 奇偶扫描穿过所有内外环，保留林中的湖面与草地空隙。坐标以格心采样。
function paint(lines, kind) {
  const rows = new Map();
  for (const refs of lines) {
    let a = positions.get(refs[0]);
    for (let i = 1; i < refs.length; i++) {
      const b = positions.get(refs[i]);
      if (!a || !b) return;
      const lo = Math.max(0, Math.ceil((Math.min(a[1], b[1]) - south) / step - 0.5));
      const hi = Math.min(height, Math.ceil((Math.max(a[1], b[1]) - south) / step - 0.5));
      for (let y = lo; y < hi; y++) {
        let cuts = rows.get(y);
        if (!cuts) rows.set(y, (cuts = []));
        const x = a[0] + ((b[0] - a[0]) * (south + (y + 0.5) * step - a[1])) / (b[1] - a[1]);
        cuts.push(Math.max(0, Math.min(width, Math.ceil((x - west) / step - 0.5))));
      }
      a = b;
    }
  }
  for (const [y, cuts] of rows) {
    cuts.sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i += 2) cells.fill(kind, y * width + cuts[i - 1], y * width + cuts[i]);
  }
}
const partIds = new Set(relations.flatMap((r) => r.parts.map((m) => m.id)));
const areas = relations
  .map((r) => ({ lines: r.parts.map((m) => ways.get(m.id)?.refs), kind: r.kind }))
  .filter((r) => r.lines.every(Boolean));
for (const [id, w] of ways)
  if (w.kind && !partIds.has(id) && w.refs.length >= 4 && w.refs[0] === w.refs.at(-1))
    areas.push({ lines: [w.refs], kind: w.kind });
// 具体树种的分班可以覆盖较大的混交林用地；湿地里的实测林分优先。
const priority = [0, 2, 2, 1, 0];
areas.sort((a, b) => priority[a.kind] - priority[b.kind]);
for (const area of areas) paint(area.lines, area.kind);
for (let i = 0; i < cells.length; i++) if (cells[i] === 4 && !roadCells[i]) cells[i] = 0;
const stream = [];
function varint(target, n) {
  while (n >= 128) {
    target.push((n & 127) | 128);
    n = Math.floor(n / 128);
  }
  target.push(n);
}
// 空白页只存编号差值。分开压缩占用位和两位类型，稀疏地块不会为大块空地分配发行字节。
const occupancy = [],
  types = [],
  columns = Math.ceil(width / 8),
  rows = Math.ceil(height / 8);
let last = 0,
  count = 0,
  pageCount = 0;
for (let py = 0; py < rows; py++)
  for (let px = 0; px < columns; px++) {
    let masks = [];
    for (let y = 0; y < 8; y++) {
      let bits = 0;
      for (let x = 0; x < 8; x++) {
        const ax = px * 8 + x,
          ay = py * 8 + y,
          kind = ax < width && ay < height ? cells[ay * width + ax] : 0;
        if (!kind) continue;
        bits |= 1 << x;
        types[count >> 2] = (types[count >> 2] || 0) | ((kind - 1) << ((count & 3) * 2));
        count++;
      }
      masks.push(bits);
    }
    if (masks.some(Boolean)) {
      const id = py * columns + px;
      varint(stream, id - last);
      last = id;
      occupancy.push(...masks);
      pageCount++;
    }
  }
const packed = Buffer.concat([Buffer.from(stream), Buffer.from(occupancy), Buffer.from(types)]).toString(
  'base64',
);
const features = trees.map(([x, y, kind]) => ({ line: [[x, y]], kind }));
for (const row of treeRows) {
  const points = row.refs.map((id) => positions.get(id));
  if (points.some((p) => !p)) continue;
  if (!points.some(([x, y]) => roads.nearest(x, y, 120))) continue;
  const line = simplify(points, 3);
  if (line.length > 1) features.push({ line, kind: row.kind });
}
features.sort(
  (a, b) => Math.floor(a.line[0][1] / 1024) - Math.floor(b.line[0][1] / 1024) || a.line[0][0] - b.line[0][0],
);
const headers = [],
  deltaX = [],
  deltaY = [];
let px = 0,
  py = 0;
for (const { line, kind } of features) {
  varint(headers, (line.length - 1) * 3 + kind);
  for (const [x, y] of line) {
    const gx = Math.round((x - west) / 2),
      gy = Math.round((y - south) / 2);
    const dx = gx - px,
      dy = gy - py;
    varint(deltaX, dx >= 0 ? dx * 2 : -dx * 2 - 1);
    varint(deltaY, dy >= 0 ? dy * 2 : -dy * 2 - 1);
    px = gx;
    py = gy;
  }
}
const avenues = [headers, deltaX, deltaY].map((bytes) => Buffer.from(bytes).toString('base64'));
await writeFile(
  output,
  '// © OpenStreetMap contributors, ODbL 1.0\nexport default ' +
    JSON.stringify({ step, width, height, west, south, pageCount, packed, avenues }) +
    ';\n',
);
console.log({
  areas: areas.length,
  step,
  count,
  pageCount,
  packed: packed.length,
  features: features.length,
  avenues: avenues.reduce((n, bytes) => n + bytes.length, 0),
});
