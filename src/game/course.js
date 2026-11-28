export function buildCourse(roads, event) {
  const parts = [],
    segments = new Map();
  let length = 0;
  function add(s, a, b) {
    const len = Math.abs(b - a) * s.len;
    if (len < 0.001) return;
    const p = { s, a, b, len, dir: Math.sign(b - a), start: length };
    length += len;
    parts.push(p);
    segments.set(s, p);
  }
  if (event.points) {
    event.points.slice(1).forEach(([x, y], i) => {
      const [ax, ay] = event.points[i],
        dx = x - ax,
        dy = y - ay;
      add(
        { x: ax, y: ay, dx, dy, len: Math.hypot(dx, dy), half: 8, edge: { id: -1, attr: ['', '', 1] } },
        0,
        1,
      );
    });
  } else
    for (let lap = 0; lap < (event.laps || 1); lap++) {
      for (const [id, start, end] of event.edges) {
        const e = roads.edges[id];
        if (!e.length) continue;
        const scale = e.length / e.referenceLength;
        const a = Math.max(0, Math.min(e.length, start * scale)),
          b = Math.max(0, Math.min(e.length, end * scale));
        const dir = end > start ? 1 : -1;
        for (let i = dir > 0 ? 0 : e.segs.length - 1; i >= 0 && i < e.segs.length; i += dir) {
          const s = e.segs[i],
            lo = Math.max(0, (Math.min(a, b) - s.along) / s.len),
            hi = Math.min(1, (Math.max(a, b) - s.along) / s.len);
          if (hi > lo) add(s, dir > 0 ? lo : hi, dir > 0 ? hi : lo);
        }
      }
    }
  return { parts, segments, length, lapLength: event.laps ? length / event.laps : 0, progress: 0, index: 0, race: true };
}
export function coursePoint(course, meters, out = {}) {
  const at = Math.max(0, Math.min(course.length, meters));
  let lo = 0,
    hi = course.parts.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (course.parts[m].start <= at) lo = m;
    else hi = m - 1;
  }
  const p = course.parts[lo],
    s = p.s,
    t = p.a + (p.dir * (at - p.start)) / s.len;
  out.x = s.x + s.dx * t;
  out.y = s.y + s.dy * t;
  out.ux = (p.dir * s.dx) / s.len;
  out.uy = (p.dir * s.dy) / s.len;
  out.index = lo;
  out.half = s.half;
  return out;
}
