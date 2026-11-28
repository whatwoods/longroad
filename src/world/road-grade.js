function intervals(edge) {
  const spacing = edge.street || edge.village ? 16 : edge.attr[2] ? 20 : 32;
  return Math.ceil(edge.length / spacing);
}

function terrainAt(geo, segment, station) {
  const segments = segment.edge.segs;
  while (segment.i && station < segment.along) segment = segments[segment.i - 1];
  while (segment.i + 1 < segments.length && station > segment.along + segment.len)
    segment = segments[segment.i + 1];
  const t = Math.max(0, Math.min(1, (station - segment.along) / segment.len));
  return geo.base(segment.x + segment.dx * t, segment.y + segment.dy * t);
}

function deckEnds(geo, edge, pair) {
  const a = edge.segs[0], b = edge.segs[edge.segs.length - 1];
  pair.h0 = geo.base(a.x, a.y);
  pair.h1 = geo.base(b.x + b.dx, b.y + b.dy);
}

// 两条连续的道路在节点共用纵坡；三岔口的高程由各入口和路口面共同确定。
function endGrade(ground, edge, dir, height, grade) {
  const arms = ground.roads.links[dir > 0 ? edge.a : edge.b];
  if (arms.length !== 2) return grade;
  const [next, face] = arms[arms[0][0] === edge && arms[0][1] === dir ? 1 : 0];
  const a = dir > 0 ? edge.segs[0] : edge.segs[edge.segs.length - 1];
  const b = face > 0 ? next.segs[0] : next.segs[next.segs.length - 1];
  if ((a.dx * b.dx + a.dy * b.dy) * dir * face > -.38 * a.len * b.len) return grade;
  if (next.attr[4] || next.attr[5]) {
    const ends = {};
    deckEnds(ground.geo, next, ends);
    const rise = face * (ends.h1 - ends.h0) + (next.attr[4] ? Math.PI * 1.6 : 0);
    // 数米长的小桥也使用既有桥拱，不把它的陡切线延伸到数十米的引道上。
    const deckGrade = -dir * rise / next.length;
    return grade * deckGrade > 0 ? Math.sign(grade) * Math.min(2 * Math.abs(grade), Math.abs(deckGrade)) : 0;
  }
  const step = next.length / intervals(next);
  const other = -dir * (terrainAt(ground.geo, b, face > 0 ? step : next.length - step) - height) / step;
  // 在坡顶、坡底给两侧同一条水平切线；其余连接取两侧坡度的调和平均。
  return grade * other > 0 ? 2 * grade * other / (grade + other) : 0;
}

export function roadElevation(ground, s, t) {
  const edge = s.edge, geo = ground.geo;
  const span = edge.attr[4] || edge.attr[5];
  const count = span ? 1 : intervals(edge), step = edge.length / count;
  const station = Math.max(0, Math.min(edge.length, s.along + t * s.len));
  const k = Math.min(count - 1, Math.floor(station / step));
  const f = Math.max(0, Math.min(1, station / step - k));
  const pair = ground.profiles[(edge.id * 53 + k) & 1023];
  if (pair.key !== edge || pair.k !== k || pair.version !== geo.version) {
    pair.key = edge;
    pair.k = k;
    pair.version = geo.version;
    if (span) deckEnds(geo, edge, pair);
    else {
      // 等里程取样的三次 B 样条平顺栅格地形，平面弯道的分段不会重置竖曲线。
      const p = terrainAt(geo, s, k * step), q = terrainAt(geo, s, (k + 1) * step);
      const before = k ? terrainAt(geo, s, (k - 1) * step) : 2 * p - q;
      const after = k + 1 < count ? terrainAt(geo, s, (k + 2) * step) : 2 * q - p;
      const z0 = p + (before - 2 * p + q) / 6;
      const z1 = q + (p - 2 * q + after) / 6;
      const m0 = k ? (q - before) / 2 : step * endGrade(ground, edge, 1, p, (q - p) / step);
      const m1 = k + 1 < count ? (after - p) / 2 : step * endGrade(ground, edge, -1, q, (q - p) / step);
      pair.h0 = z0;
      pair.m = m0;
      pair.b = 3 * (z1 - z0) - 2 * m0 - m1;
      pair.c = m0 + m1 - 2 * (z1 - z0);
    }
  }
  if (span) return pair.h0 + (pair.h1 - pair.h0) * f + .12 + (edge.attr[4] ? 1.6 * Math.sin(Math.PI * f) : 0);
  return pair.h0 + f * (pair.m + f * (pair.b + f * pair.c)) + .12;
}
