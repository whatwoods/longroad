import { extract } from './osm.mjs';
import { Roads, foot } from '../../src/world/roads.js';
import graph from '../../src/generated/roads.js';
const roads = new Roads();
for (const step of roads.build(graph)) {
}
const ref = /^(1|36|35|365|41|43|54|574|92|939|862|85|F26|F208)$/;
const errors = [];
await extract((points, attr) => {
  if (!ref.test(attr[0])) return;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i],
      [a, b] = points[i - 1],
      [c, d] = points[i + 1];
    const l = Math.hypot(x - a, y - b),
      r = Math.hypot(c - x, d - y);
    if (l < 1 || r < 1) continue;
    const ux = (x - a) / l,
      uy = (y - b) / l,
      vx = (c - x) / r,
      vy = (d - y) / r;
    const bend = ux * vy - uy * vx;
    if (Math.abs(bend) < 0.035) continue;
    let best = null;
    for (const s of roads.nearby(x, y, 12)) {
      if (s.edge.attr[0] !== attr[0] || s.edge.attr[4] !== attr[4] || s.edge.attr[5] !== attr[5]) continue;
      const q = foot(s, x, y);
      if (!best || q.d < best.d) best = q;
    }
    if (!best) throw Error('原始折点附近没有同号路');
    const side = -Math.sign(bend),
      norm = Math.hypot(ux + vx, uy + vy);
    if (norm < 0.1) continue;
    const nx = -(uy + vy) / norm,
      ny = (ux + vx) / norm,
      w = best.s.half;
    const hit = foot(best.s, x + side * nx * w, y + side * ny * w);
    errors.push(Math.abs(hit.d - w));
  }
});
errors.sort((a, b) => a - b);
console.log(
  JSON.stringify({
    vertices: errors.length,
    p95: errors[Math.floor(errors.length * 0.95)],
    p99: errors[Math.floor(errors.length * 0.99)],
    max: errors[errors.length - 1],
  }),
);
