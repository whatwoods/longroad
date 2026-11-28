import { roundabouts } from './directions.js';

// 环岛上长车的尾部会扫过入口。只在整辆车退出后才把通行权交给下一辆。
export function roundaboutTraffic(roads) {
  const nodes = new Map(),
    owners = new Map();
  for (const id of roundabouts) {
    const first = roads.edges[id];
    if (nodes.has(first.a)) continue;
    const stack = [first.a];
    while (stack.length) {
      const n = stack.pop();
      if (nodes.has(n)) continue;
      nodes.set(n, id);
      for (const [edge, dir] of roads.links[n])
        if (roundabouts.has(edge.id)) stack.push(dir > 0 ? edge.b : edge.a);
    }
  }
  let playerLimit = Infinity;
  return {
    update(car, traffic) {
      const groups = new Map();
      playerLimit = Infinity;
      for (const v of [...traffic, car]) {
        if (v !== car) v.stopSpeed = Infinity;
        const hit = v === car ? car.hit : v;
        if (!hit) continue;
        const { s, t } = hit,
          e = s.edge;
        const dir =
          v === car ? Math.sign(s.dx * Math.sin(car.heading) + s.dy * Math.cos(car.heading)) : v.dir;
        const along = s.along + t * s.len,
          remaining = dir > 0 ? e.length - along : along;
        const entry = nodes.get(dir > 0 ? e.b : e.a),
          exit = nodes.get(dir > 0 ? e.a : e.b);
        const inside = roundabouts.has(e.id);
        const rear = owners.get(exit) === v && e.length - remaining < 12;
        const group = inside ? nodes.get(e.a) : rear ? exit : remaining < 46 ? entry : undefined;
        if (group === undefined) continue;
        if (!groups.has(group)) groups.set(group, []);
        groups.get(group).push({ v, remaining, approach: dir > 0 ? e.b : e.a, inside: inside || rear });
      }
      for (const key of owners.keys()) if (!groups.has(key)) owners.delete(key);
      for (const [id, queue] of groups) {
        let owner =
          queue.find((p) => p.inside) ||
          queue.find((p) => p.v === owners.get(id)) ||
          queue.reduce((a, b) => (a.remaining < b.remaining ? a : b));
        // 同一入口若有车辆并到队首，让前车先走，否则它会挡住后方持有通行权的车。
        if (!owner.inside) {
          for (const p of queue)
            if (p.approach === owner.approach && p.remaining < owner.remaining) owner = p;
        }
        owners.set(id, owner.v);
        for (const p of queue) {
          if (p.v === owner.v || p.inside) continue;
          const clearance = p.v === car ? 8 : 7 + p.v.length * 0.5;
          const limit = Math.max(0, (p.remaining - clearance) * 0.48);
          if (p.v === car) playerLimit = limit;
          else p.v.stopSpeed = limit;
        }
      }
    },
    limit() {
      return playerLimit;
    },
    clear() {
      owners.clear();
      playerLimit = Infinity;
    },
  };
}
