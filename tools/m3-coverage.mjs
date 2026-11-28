import { foot } from '../src/world/roads.js';
export function ringCoverage(roads, points) {
  const ring = roads.edges.filter((e) => e.attr[0] === '1' && e.length),
    sources = new Map(),
    dist = new Float64Array(roads.links.length).fill(Infinity);
  for (const [x, y] of points) {
    // 同一平交口允许从每条经过触发圈的环线边抵达，保留两幅分离车道。
    const hits = new Map();
    for (const seg of roads.segments(x, y, 14)) {
      if (seg.edge.attr[0] !== '1') continue;
      const q = foot(seg, x, y);
      if (q.d < 14 && (!hits.has(seg.edge) || hits.get(seg.edge).d > q.d)) hits.set(seg.edge, q);
    }
    for (const [e, q] of hits) {
      if (!sources.has(e.id)) sources.set(e.id, []);
      sources.get(e.id).push(q.s.along + q.t * q.s.len);
    }
  }
  for (const e of ring)
    for (const at of sources.get(e.id) || []) {
      dist[e.a] = Math.min(dist[e.a], at);
      dist[e.b] = Math.min(dist[e.b], e.length - at);
    }
  let changed = true;
  while (changed) {
    changed = false;
    for (const e of ring) {
      if (dist[e.a] + e.length < dist[e.b]) {
        dist[e.b] = dist[e.a] + e.length;
        changed = true;
      }
      if (dist[e.b] + e.length < dist[e.a]) {
        dist[e.a] = dist[e.b] + e.length;
        changed = true;
      }
    }
  }
  const gaps = [];
  let uncovered = 0,
    all = 0,
    max = 0;
  for (const e of ring) {
    const stops = [-dist[e.a], ...(sources.get(e.id) || []).sort((a, b) => a - b), e.length + dist[e.b]];
    all += e.length;
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i - 1],
        b = stops[i],
        at = Number.isFinite(a + b) ? Math.max(0, Math.min(e.length, (a + b) / 2)) : e.length / 2;
      const far = Math.min(at - a, b - at);
      max = Math.max(max, far);
      const missing = Math.min(e.length, b - 4000) - Math.max(0, a + 4000);
      if (missing <= 0.001) continue;
      uncovered += missing;
      gaps.push({ edge: e.id, at, far, missing });
    }
  }
  return { all, uncovered, max, gaps };
}
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const [{ Roads }, { default: graph }, { default: data }, { project }, { readFile }] = await Promise.all([
    import('../src/world/roads.js'),
    import('../src/generated/roads.js'),
    import('../src/generated/events.js'),
    import('../src/world/projection.js'),
    import('node:fs/promises'),
  ]);
  const roads = new Roads();
  for (const _ of roads.build(graph)) {
  }
  const locations = JSON.parse(await readFile('docs/data/landmarks.json'));
  const points = [...data.events, ...data.challenges, ...data.camps, ...data.surveys]
    .map((o) => o.start)
    .concat(locations.map((s) => project(s.lat, s.lon)));
  const r = ringCoverage(roads, points);
  console.log(
    '环线长度',
    r.all,
    '米；覆盖率',
    (100 * (1 - r.uncovered / r.all)).toFixed(3) + '%；最远',
    r.max,
    '米；未覆盖路段',
    r.gaps.length,
  );
  if (r.gaps.length) {
    console.table(r.gaps);
    process.exitCode = 1;
  }
}
