import fs from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Writable } from 'node:stream';
import parser from 'osm-pbf-parser';
import { project } from '../../src/world/projection.js';
import { encodeLine } from '../../src/world/line-codec.js';
import { raw } from './download.mjs';

import { sites } from './sites.mjs';

export async function scan(visit) {
  await pipeline(
    fs.createReadStream(raw + '/iceland.osm.pbf'),
    parser(),
    new Writable({
      objectMode: true,
      write(batch, _, done) {
        try {
          for (const obj of batch) visit(obj);
          done();
        } catch (error) {
          done(error);
        }
      },
    }),
  );
}

function category(t) {
  if (t.natural === 'coastline') return 'coast';
  if (t.waterway === 'river') return 'river';
  if (t.landuse === 'quarry' || t.landuse === 'lava') return 3;
  if (t.landuse === 'sand') return 4;
  if (t.natural === 'glacier') return 2;
  if (['beach', 'sand', 'shingle'].includes(t.natural) || t.surface === 'sand') return 4;
  if (
    ['bare_rock', 'lava', 'scree', 'volcanic_lava_field'].includes(t.natural) ||
    t.geological === 'lava_field'
  )
    return 3;
  if (t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir') return 1;
  return null;
}

export function simplify(points, tolerance) {
  const keep = new Uint8Array(points.length);
  const stack = [[0, points.length - 1]];
  keep[0] = keep[points.length - 1] = 1;
  while (stack.length) {
    const [a, b] = stack.pop(),
      [x, y] = points[a];
    const dx = points[b][0] - x,
      dy = points[b][1] - y,
      len = dx * dx + dy * dy;
    let far = -1,
      max = tolerance * tolerance;
    for (let i = a + 1; i < b; i++) {
      const u = points[i][0] - x,
        v = points[i][1] - y;
      const t = len ? Math.max(0, Math.min(1, (u * dx + v * dy) / len)) : 0;
      const d = (u - t * dx) ** 2 + (v - t * dy) ** 2;
      if (d > max) {
        max = d;
        far = i;
      }
    }
    if (far >= 0) {
      keep[far] = 1;
      stack.push([a, far], [far, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

export async function extract(inspectRoad) {
  const relations = [],
    member = new Set(),
    ringWays = new Set();
  await scan((o) => {
    if (o.type !== 'relation') return;
    const t = o.tags,
      c = category(t);
    if (t.type === 'route' && t.route === 'road' && t.ref === '1') {
      for (const m of o.members) if (m.type === 'way') ringWays.add(m.id);
    }
    if (c === null || t.type !== 'multipolygon') return;
    const ids = o.members.filter((m) => m.type === 'way').map((m) => m.id);
    for (const id of ids) member.add(id);
    relations.push([c, ids]);
  });
  const ways = new Map(),
    coords = new Map(),
    uses = new Map();
  const local = new Set(),
    buildings = [],
    fords = [];
  const regions = sites.map(([, lat, lon, r]) => [
    lat,
    lon,
    r / 111200,
    r / (111200 * Math.cos((lat * Math.PI) / 180)),
  ]);
  await scan((o) => {
    if (o.type !== 'node') return;
    if (regions.some(([lat, lon, dy, dx]) => Math.abs(o.lat - lat) < dy && Math.abs(o.lon - lon) < dx))
      local.add(o.id);
    if (o.tags?.ford === 'yes' || o.tags?.highway === 'ford')
      fords.push(project(o.lat, o.lon).map(Math.round));
  });
  await scan((o) => {
    if (o.type !== 'way') return;
    const t = o.tags;
    const inRegion = o.refs.some((id) => local.has(id));
    const building = inRegion && !!t.building && t.building !== 'no';
    const road =
      (inRegion &&
        /^(residential|unclassified|living_street|service|track)$/.test(t.highway) &&
        t.access !== 'private') ||
      /^(motorway|trunk|primary|secondary|tertiary)_link$/.test(t.highway) ||
      /^(motorway|trunk|primary|secondary|tertiary)$/.test(t.highway) ||
      (t.highway === 'track' && /\bF\s*\d/i.test(t.ref || '')) ||
      (t.highway && (ringWays.has(o.id) || t.ref === '1'));
    const c = category(t);
    if (!road && !building && c === null && !member.has(o.id)) return;
    ways.set(o.id, { ids: o.refs, tags: t, road, building, c });
    for (const id of o.refs) {
      coords.set(id, null);
      if (road) uses.set(id, (uses.get(id) || 0) + 1);
    }
  });
  await scan((o) => {
    if (o.type === 'node' && coords.has(o.id)) coords.set(o.id, project(o.lat, o.lon));
  });
  const nodes = [],
    nodeIndex = new Map(),
    attrs = [],
    attrIndex = new Map(),
    edges = [],
    ring = [],
    areas = [];
  let length = 0;
  function vertex(id) {
    if (!nodeIndex.has(id)) {
      nodeIndex.set(id, nodes.length);
      nodes.push(coords.get(id).map(Math.round));
    }
    return nodeIndex.get(id);
  }
  function outline(id, tolerance = 7) {
    const way = ways.get(id);
    if (!way) return [];
    return simplify(way.ids.map((i) => coords.get(i)).filter(Boolean), tolerance);
  }
  for (const [id, { ids, tags: t, road, building, c }] of ways) {
    if (building && ids.length > 3) {
      const ring = outline(id, 0.8);
      if (ring.length >= 4) buildings.push(encodeLine(ring.map((p) => p.map(Math.round))));
    }
    if (c === 'coast' || c === 'river' || (c !== null && !member.has(id) && ids[0] === ids.at(-1)))
      areas.push([c, [outline(id)]]);
    if (!road || ids.some((i) => !coords.get(i))) continue;
    const gravel =
      /unpaved|gravel|dirt|ground|sand|compacted|earth/.test(t.surface || '') ||
      (!t.surface && /^(F|track)/.test((t.ref || '') + t.highway));
    const ref = t.ref || (ringWays.has(id) ? '1' : '');
    const attr = [
      ref,
      t.name || '',
      +gravel,
      parseInt(t.lanes) || (t.highway === 'track' ? 1 : 2),
      +(!!t.bridge && t.bridge !== 'no'),
      +(!!t.tunnel && t.tunnel !== 'no'),
    ];
    const key = JSON.stringify(attr);
    if (!attrIndex.has(key)) {
      attrIndex.set(key, attrs.length);
      attrs.push(attr);
    }
    let start = 0;
    for (let end = 1; end < ids.length; end++) {
      if (end !== ids.length - 1 && uses.get(ids[end]) === 1) continue;
      const original = ids.slice(start, end + 1).map((i) => coords.get(i));
      if (inspectRoad) inspectRoad(original, attr);
      const points = simplify(original, 1.78).map((p) => p.map(Math.round));
      edges.push([
        vertex(ids[start]),
        vertex(ids[end]),
        attrIndex.get(key),
        encodeLine(points.slice(1, -1), ...points[0]),
        t.highway,
      ]);
      if (/(^|[; ])1($|[; ])/.test(ref)) {
        ring.push(points);
        for (let j = 1; j < points.length; j++)
          length += Math.hypot(points[j][0] - points[j - 1][0], points[j][1] - points[j - 1][1]);
      }
      start = end;
    }
  }
  for (const [c, ids] of relations) areas.push([c, ids.map(outline).filter((p) => p.length >= 2)]);
  console.log('OSM', nodes.length, '节点', edges.length, '边', length / 1000, 'km');
  return { graph: { nodes: encodeLine(nodes), attrs, edges }, ring, length, areas, buildings, fords };
}
