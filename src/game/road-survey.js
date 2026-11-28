// 每格约 70 米，两端各一半。只有实际跨过格子的驾驶轨迹才计入探索。
export class RoadSurvey {
  constructor(roads, collections, progress) {
    this.roads = roads;
    this.collections = collections;
    this.progress = progress;
    this.offset = new Uint32Array(roads.edges.length + 1);
    this.total = 0;
    this.covered = 0;
    this.previous = null;
    for (const e of roads.edges) {
      this.offset[e.id + 1] = this.offset[e.id] + Math.max(1, Math.ceil(e.referenceLength / 70));
      this.total += e.referenceLength;
    }
    this.bits = new Uint8Array(Math.ceil(this.offset[roads.edges.length] / 8));
    if (progress.coverage) {
      const raw = atob(progress.coverage);
      if (raw.length !== this.bits.length) throw Error('存档道路里程与路网不符');
      for (let i = 0; i < raw.length; i++) this.bits[i] = raw.charCodeAt(i);
    }
    if (progress.legacyVisited) {
      const old = atob(progress.legacyVisited);
      for (const e of roads.edges)
        if (old.charCodeAt(e.id >> 3) & (1 << (e.id & 7))) {
          for (let b = this.offset[e.id]; b < this.offset[e.id + 1]; b++) this.bits[b >> 3] |= 1 << (b & 7);
        }
      delete progress.legacyVisited;
    }
    this.byEdge = new Map();
    this.meters = new Map();
    for (const road of collections) {
      for (const id of road.edges) this.byEdge.set(id, road);
    }
    for (const e of roads.edges) {
      const a = this.offset[e.id],
        b = this.offset[e.id + 1];
      let n = 0;
      for (let bit = a; bit < b; bit++) n += (this.bits[bit >> 3] >> (bit & 7)) & 1;
      this.add(e, (n * e.referenceLength) / (b - a));
    }
  }
  add(edge, meters) {
    this.covered += meters;
    const road = this.byEdge.get(edge.id);
    if (road) this.meters.set(road.id, (this.meters.get(road.id) || 0) + meters);
  }
  visit(hit, speed, dt) {
    if (!hit || speed < 0.4) {
      this.previous = null;
      return;
    }
    const { s, t } = hit,
      e = s.edge,
      pos = s.along + t * s.len;
    const old = this.previous;
    this.previous = { e, pos };
    if (!old) return;
    if (old.e === e) {
      if (Math.abs(pos - old.pos) < speed * dt + 8) this.mark(e, old.pos, pos);
    } else {
      const shared = [old.e.a, old.e.b].find((n) => n === e.a || n === e.b);
      if (shared === undefined) return;
      const exit = old.e.a === shared ? 0 : old.e.length,
        entry = e.a === shared ? 0 : e.length;
      if (Math.abs(old.pos - exit) + Math.abs(pos - entry) <= speed * dt + 8) {
        this.mark(old.e, old.pos, exit);
        this.mark(e, entry, pos);
      }
    }
  }
  mark(e, from, to) {
    const start = this.offset[e.id],
      count = this.offset[e.id + 1] - start,
      span = e.length / count;
    const low = Math.max(0, Math.ceil(Math.min(from, to) / span - 0.5));
    const high = Math.min(count - 1, Math.floor(Math.max(from, to) / span - 0.5));
    for (let i = low; i <= high; i++) {
      const b = start + i,
        mask = 1 << (b & 7);
      if (this.bits[b >> 3] & mask) continue;
      this.bits[b >> 3] |= mask;
      this.add(e, e.referenceLength / count);
      const road = this.byEdge.get(e.id);
      if (road && this.meters.get(road.id) >= road.length - 1 && !this.progress.roads.includes(road.id)) {
        this.progress.roads.push(road.id);
        this.onComplete?.(road);
      }
    }
  }
  driven(edge, at) {
    const a = this.offset[edge.id],
      n = this.offset[edge.id + 1] - a;
    const bit = a + Math.max(0, Math.min(n - 1, Math.floor((at / edge.length) * n)));
    return !!(this.bits[bit >> 3] & (1 << (bit & 7)));
  }
  paint(ctx, e) {
    for (const s of e.segs) {
      const start = this.offset[e.id],
        n = this.offset[e.id + 1] - start,
        span = e.length / n;
      for (let at = s.along; at < s.along + s.len - 0.001; ) {
        const end = Math.min(s.along + s.len, (Math.floor(at / span + 0.0000001) + 1) * span);
        if (this.driven(e, (at + end) * 0.5)) {
          const a = (at - s.along) / s.len,
            b = (end - s.along) / s.len;
          ctx.moveTo(s.x + s.dx * a, -s.y - s.dy * a);
          ctx.lineTo(s.x + s.dx * b, -s.y - s.dy * b);
        }
        at = end;
      }
    }
  }
  serialize() {
    let raw = '';
    for (let i = 0; i < this.bits.length; i += 8192)
      raw += String.fromCharCode(...this.bits.subarray(i, i + 8192));
    return btoa(raw);
  }
}
