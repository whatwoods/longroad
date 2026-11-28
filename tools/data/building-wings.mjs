// 把有凹角的 OSM 轮廓沿主墙切成相邻矩形，院落保留为空地。
export function buildingWings(ring, angle, holes = [], limit = 7) {
  const cx = ring[0][0],
    cy = ring[0][1],
    c = Math.cos(angle),
    s = Math.sin(angle);
  const rotate = ([x, y]) => [(x - cx) * c + (y - cy) * s, -(x - cx) * s + (y - cy) * c];
  const points = ring.map(rotate),
    rings = [points, ...holes.map((hole) => hole.map(rotate))];
  const us = points.map((p) => p[0]),
    vs = points.map((p) => p[1]);
  const left = Math.min(...us),
    low = Math.min(...vs),
    w = Math.max(...us) - left,
    d = Math.max(...vs) - low;
  const ringArea = (ring) =>
    Math.abs(ring.slice(1).reduce((a, p, i) => a + ring[i][0] * p[1] - ring[i][1] * p[0], 0)) * 0.5;
  const area = ringArea(points) - rings.slice(1).reduce((a, hole) => a + ringArea(hole), 0);
  if (w * d < 125 || w * d > 9500 || area / (w * d) > 0.81 || area / (w * d) < 0.38) return;
  const n = Math.max(3, Math.min(12, Math.round(w / 4))),
    m = Math.max(3, Math.min(12, Math.round(d / 4)));
  const du = w / n,
    dv = d / m,
    rects = [];
  for (let j = 0; j < m; j++) {
    const v = low + (j + 0.5) * dv,
      cuts = [];
    for (const boundary of rings)
      for (let k = 1; k < boundary.length; k++) {
        const a = boundary[k - 1],
          b = boundary[k];
        if (a[1] > v !== b[1] > v) cuts.push(a[0] + ((v - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
    cuts.sort((a, b) => a - b);
    for (let k = 1; k < cuts.length; k += 2) {
      const a = Math.max(0, Math.round((cuts[k - 1] - left) / du)),
        b = Math.min(n, Math.round((cuts[k] - left) / du));
      if (b <= a) continue;
      const prev = rects.find((r) => r[0] === a && r[1] === b && r[3] === j);
      if (prev) prev[3]++;
      else rects.push([a, b, j, j + 1]);
    }
  }
  if (rects.length < 2 || rects.length > limit) return;
  return rects.map(([a, b, i, j]) => {
    const u = ((a + b) / 2 - n / 2) * du,
      v = ((i + j) / 2 - m / 2) * dv;
    return [
      Math.round(u * c - v * s),
      Math.round(u * s + v * c),
      Math.round((b - a) * du),
      Math.round((j - i) * dv),
    ];
  });
}
