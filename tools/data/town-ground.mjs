import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { project } from '../../src/world/projection.js';
import { scan } from './osm.mjs';

// 细化建成区中有明确 OSM 标注的公共用地与小路。空值交回原有地类和卫星颜色。
const step = 3;
const towns = [
  [64.141, -21.927, 384, 384],
  [63.4176, -19.006, 448, 256],
  [65.6817, -18.09, 256, 256],
  [63.936, -21.001, 256, 256],
  [64.0017, -22.552, 256, 256],
].map(([lat, lon, w, h]) => {
  const [cx, cy] = project(lat, lon);
  return {
    x: Math.round(cx / step - w / 2) * step,
    y: Math.round(cy / step - h / 2) * step,
    w,
    h,
    lat,
    lon,
    area: new Uint8Array(w * h),
  };
});
const greens = new Set(['grass', 'meadow', 'village_green', 'recreation_ground', 'cemetery', 'allotments']);
const paved = new Set([
  'asphalt',
  'concrete',
  'concrete:plates',
  'paving_stones',
  'sett',
  'cobblestone',
  'paved',
]);
function classify(tags, closed) {
  const hard = paved.has(tags.surface);
  if (
    closed &&
    (greens.has(tags.landuse) ||
      tags.natural === 'wood' ||
      tags.surface === 'grass' ||
      ['park', 'garden'].includes(tags.leisure) ||
      (tags.leisure === 'pitch' && !hard))
  )
    return 1;
  if (tags.tunnel || (tags.layer && Number(tags.layer) !== 0) || tags.building) return 0;
  if (closed && (tags.amenity === 'parking' || tags.landuse === 'construction')) return 2;
  if (closed && (tags.area === 'yes' || tags.place === 'square') && (tags.highway || hard)) return 3;
  return ['footway', 'cycleway', 'pedestrian', 'path'].includes(tags.highway) &&
    (hard || tags.highway !== 'path')
    ? 4
    : 0;
}
const coords = new Map(),
  features = [];
await scan((o) => {
  if (o.type === 'node') {
    if (towns.some((r) => Math.abs(r.lat - o.lat) < 0.013 && Math.abs(r.lon - o.lon) < 0.029))
      coords.set(o.id, project(o.lat, o.lon));
  } else if (o.type === 'way' && o.tags && o.refs.some((i) => coords.has(i))) {
    const closed = o.refs[0] === o.refs.at(-1);
    const kind = classify(o.tags, closed);
    if (!kind || o.refs.some((i) => !coords.has(i))) return;
    const points = o.refs.map((i) => coords.get(i));
    const width = Number.parseFloat(o.tags.width);
    features.push({ kind, points, width: Number.isFinite(width) ? Math.min(7, Math.max(1, width)) : 2.5 });
  }
});
function paintArea(tile, points, value) {
  const ymin = Math.max(0, Math.ceil(Math.min(...points.map((p) => p[1]))));
  const ymax = Math.min(tile.h - 1, Math.floor(Math.max(...points.map((p) => p[1]))));
  for (let y = ymin; y <= ymax; y++) {
    const cuts = [];
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1],
        [bx, by] = points[i];
      if (ay > y !== by > y) cuts.push(ax + ((bx - ax) * (y - ay)) / (by - ay));
    }
    cuts.sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const a = Math.max(0, Math.ceil(cuts[i])),
        b = Math.min(tile.w, Math.ceil(cuts[i + 1]));
      if (a < b) tile.area.fill(value, y * tile.w + a, y * tile.w + b);
    }
  }
}
function paintLine(tile, points, width) {
  const radius = Math.max(0.58, width / (2 * step));
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1],
      [bx, by] = points[i],
      dx = bx - ax,
      dy = by - ay;
    const len = Math.max(0.00001, dx * dx + dy * dy);
    const left = Math.max(0, Math.ceil(Math.min(ax, bx) - radius)),
      right = Math.min(tile.w - 1, Math.floor(Math.max(ax, bx) + radius));
    const low = Math.max(0, Math.ceil(Math.min(ay, by) - radius)),
      high = Math.min(tile.h - 1, Math.floor(Math.max(ay, by) + radius));
    for (let y = low; y <= high; y++)
      for (let x = left; x <= right; x++) {
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len));
        if ((x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2 <= radius * radius)
          tile.area[x + y * tile.w] = 3;
      }
  }
}
features.sort((a, b) => a.kind - b.kind);
for (const tile of towns) {
  for (const { kind, points, width } of features) {
    if (
      !points.some(
        ([x, y]) =>
          x >= tile.x - 200 &&
          x < tile.x + tile.w * step + 200 &&
          y >= tile.y - 200 &&
          y < tile.y + tile.h * step + 200,
      )
    )
      continue;
    const local = points.map(([x, y]) => [(x - tile.x) / step, (y - tile.y) / step]);
    if (kind === 4) paintLine(tile, local, width);
    else paintArea(tile, local, kind);
  }
}
const raw = [];
for (const { area } of towns)
  for (let i = 0; i < area.length; i += 4)
    raw.push(area[i] | (area[i + 1] << 2) | (area[i + 2] << 4) | (area[i + 3] << 6));
const stream = [];
for (let i = 0; i < raw.length;) {
  const start = i++;
  while (i < raw.length && raw[i] === raw[start] && i - start < 128) i++;
  if (i - start >= 3) {
    stream.push(127 + i - start, raw[start]);
    continue;
  }
  while (i < raw.length && i - start < 128 && !(raw[i] === raw[i + 1] && raw[i] === raw[i + 2])) i++;
  stream.push(i - start - 1, ...raw.slice(start, i));
}
const data = {
  step,
  areas: towns.map(({ x, y, w, h }) => [x, y, w, h]),
  cells: Buffer.from(stream).toString('base64'),
};
await writeFile(
  path.resolve(process.argv[2] || 'src/generated', 'landuse.js'),
  '// © OpenStreetMap contributors, ODbL 1.0\nexport default ' + JSON.stringify(data) + ';\n',
);
console.log(
  towns.map((t) => [t.lat, (t.area.reduce((n, v) => n + (v > 0), 0) / t.area.length).toFixed(2)]),
  stream.length,
);
