import { singleLane } from './directions.js';
import { aheadOnRoute, follow } from './navigation.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angle = (v) => Math.atan2(Math.sin(v), Math.cos(v));
export function pilot(car, route) {
  const offset = follow(route, car.x, car.y);
  const current = route.parts[route.index],
    next = route.parts[route.index + 1];
  if (
    next &&
    current.s === next.s &&
    current.dir !== next.dir &&
    current.start + current.len - route.progress < 7
  ) {
    route.index++;
    route.progress = next.start;
    route.turn = true;
  }
  if (route.turn) {
    const p = route.parts[route.index],
      aim = Math.atan2(p.s.dx * p.dir, p.s.dy * p.dir);
    if (Math.abs(angle(aim - car.heading)) > 0.38)
      return {
        pilot: true,
        steer: 1,
        gas: clamp((3.2 - car.speed) / 2, 0, 1),
        brake: clamp((car.speed - 3.2) / 3, 0, 1),
      };
    route.turn = false;
  }
  const speed = Math.abs(car.speed),
    look = clamp(3 + speed * 0.52, 3, 20);
  const [x, y, ux, uy] = aheadOnRoute(route, look);
  const lane = singleLane(current.s.edge)
    ? 0
    : Math.min(2, Math.max(0, current.s.half - 1.25)) * (current.s.edge.attr[4] ? 0 : 0.94);
  const err = angle(Math.atan2(x + uy * lane - car.x, y - ux * lane - car.y) - car.heading);
  const dir = Math.atan2(ux, uy),
    bend = Math.abs(angle(dir - car.heading));
  const seg = route.parts[route.index].s;
  let target = Math.min(seg.edge.attr[2] ? 19 : 31, Math.sqrt((4.0 * look) / Math.max(0.04, bend)));
  const far = aheadOnRoute(route, look + 26);
  target = Math.min(
    target,
    Math.sqrt(80 / Math.max(0.04, Math.abs(angle(Math.atan2(far[2], far[3]) - dir)))) + 3,
  );
  if (offset > 4 || Math.abs(err) > 1) target = Math.min(target, 4);
  return {
    pilot: true,
    steer: clamp(
      Math.atan2(5.5 * Math.sin(err), look) / 0.53 + (Math.abs(err) > 2 ? Math.sign(err) : 0),
      -1,
      1,
    ),
    gas: clamp((target - car.speed) / 2, 0, 1),
    brake: clamp((car.speed - target) / 3, 0, 1),
  };
}
