import { decodeLine } from './line-codec.js';

// 两条同路相接时共用切线。交叉口和桥隧入口保留各自的来路方向。
export function* roadJoins(graph, nodes) {
  const degree = new Uint16Array(nodes.length);
  for (const [a, b] of graph.edges) {
    degree[a]++;
    degree[b]++;
  }
  const joins = new Array(nodes.length);
  function record(node, adjacent, attr) {
    if (degree[node] !== 2) return;
    const dx = adjacent[0] - nodes[node][0], dy = adjacent[1] - nodes[node][1];
    const distance = Math.hypot(dx, dy);
    if (!distance) return;
    const x = dx / distance, y = dy / distance;
    const previous = joins[node];
    if (!previous) {
      joins[node] = { x, y, attr };
      return;
    }
    const other = previous.attr;
    const sameRoad = attr === other || (attr[0] && attr[0] === other[0]) || (attr[1] && attr[1] === other[1]);
    const dot = previous.x * x + previous.y * y;
    if (!sameRoad || attr[2] !== other[2] || attr[3] !== other[3] ||
        attr[4] !== other[4] || attr[5] !== other[5] || dot > -.38) {
      joins[node] = null;
      return;
    }
    const tx = previous.x - x, ty = previous.y - y, length = Math.hypot(tx, ty);
    joins[node] = { x: tx / length, y: ty / length };
  }
  for (let i = 0; i < graph.edges.length; i++) {
    if (!(i % 128)) yield;
    const [a, b, k, line] = graph.edges[i];
    if (degree[a] !== 2 && degree[b] !== 2) continue;
    const points = decodeLine(line, ...nodes[a]);
    const first = points.find(p => p[0] !== nodes[a][0] || p[1] !== nodes[a][1]);
    let j = points.length - 1;
    while (j >= 0 && points[j][0] === nodes[b][0] && points[j][1] === nodes[b][1]) j--;
    record(a, first || nodes[b], graph.attrs[k]);
    record(b, points[j] || nodes[a], graph.attrs[k]);
  }
  return joins;
}

const midpoint = (a, b) => [(a[0] + b[0]) * .5, (a[1] + b[1]) * .5];

function subdivide(out, a, b, c, d) {
  const dx = d[0] - a[0], dy = d[1] - a[1];
  const offsetB = dx * (b[1] - a[1]) - dy * (b[0] - a[0]);
  const offsetC = dx * (c[1] - a[1]) - dy * (c[0] - a[0]);
  if (Math.max(Math.abs(offsetB), Math.abs(offsetC)) <= .23 * Math.hypot(dx, dy)) {
    out.push(d);
    return;
  }
  const ab = midpoint(a, b), bc = midpoint(b, c), cd = midpoint(c, d);
  const left = midpoint(ab, bc), right = midpoint(bc, cd), center = midpoint(left, right);
  subdivide(out, a, ab, left, center);
  subdivide(out, center, right, cd, d);
}

function direction(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
  return { x: dx / length, y: dy / length, length };
}

function handle(point, tangent, chord, sign, maxOffset) {
  // 缩短控制柄可限制中心线偏离原测量弦的距离，同时保留接点的切线方向。
  const tx = tangent ? tangent.x : chord.x, ty = tangent ? tangent.y : chord.y;
  const reverse = tx * chord.x + ty * chord.y < 0;
  const side = Math.abs(chord.x * ty - chord.y * tx);
  const handleLength = Math.min(chord.length / 3, maxOffset / Math.max(.0001, side));
  const distance = (reverse ? -sign : sign) * handleLength;
  return [point[0] + tx * distance, point[1] + ty * distance];
}

export function roadCurve(raw, start, end, half, gravel) {
  const points = raw.filter((p, i) => !i || p[0] !== raw[i - 1][0] || p[1] !== raw[i - 1][1]);
  if (points.length < 2) return points;
  const out = [points[0]];
  const maxOffset = Math.min(1.75, half * (gravel ? .34 : .5));
  let chord = direction(points[0], points[1]);
  let tangent = start?.attr ? null : start;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const next = i + 1 < points.length ? direction(b, points[i + 1]) : null;
    let endTangent = null;
    if (!next) endTangent = end?.attr ? null : end;
    else if (chord.x * next.x + chord.y * next.y > -.70) {
      // 对折返处保留原点；其余测量点使用两侧方向的角平分线。
      const x = chord.x + next.x, y = chord.y + next.y, length = Math.hypot(x, y);
      endTangent = { x: x / length, y: y / length };
    }
    const entry = tangent ? chord.x * tangent.y - chord.y * tangent.x : 0;
    const exit = endTangent ? chord.x * endTangent.y - chord.y * endTangent.x : 0;
    // 连续同向转弯时，两控制点在弦的同侧；让整条弦随路转向，孤立折点只影响端部。
    const smaller = Math.min(Math.abs(entry), Math.abs(exit));
    const sustained = entry * exit < 0 && smaller > .085 && smaller > .35 * Math.max(Math.abs(entry), Math.abs(exit));
    const limit = sustained ? Math.min(gravel ? 1 : 3.4, half * 1.1) : maxOffset * Math.min(1, 60 / chord.length);
    const first = handle(a, tangent, chord, 1, limit);
    const last = handle(b, endTangent, chord, -1, limit);
    subdivide(out, a, first, last, b);
    chord = next;
    tangent = endTangent;
  }
  return out;
}
