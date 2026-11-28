import { project, unproject } from './projection.js';
import { snapRoad, trip } from './navigation.js';
import { foot } from './roads.js';

export const airport = [63.9971, -22.6237];
export const ford = [64.76521064, -19.38469908];
const routes = {
  'airport-vik': [
    [...airport, ''],
    [64.117, -21.801, '1'],
    [63.938, -21.004, '1'],
    [63.4197, -19.0035, '1'],
  ],
  'golden-circle': [
    [64.145, -21.68, '36'],
    [64.252, -21.124, '36'],
    [64.215, -20.812, '365'],
    [64.31, -20.302, '35'],
    [64.322, -20.128, '35'],
    [64.007, -20.542, '35'],
    [63.987, -20.976, '35'],
    [64.145, -21.68, '36'],
  ],
  f35: [
    [64.346, -20.089, '35'],
    [...ford, '35'],
    [65.171, -19.751, '35'],
  ],
};
export function waypoint(roads, [lat, lon, ref]) {
  const [x, y] = project(lat, lon);
  if (!ref) return snapRoad(roads, x, y);
  let best = null;
  for (const e of roads.edges)
    if (e.attr[0] === ref)
      for (const s of e.segs) {
        const q = foot(s, x, y);
        if (!best || q.d < best.d) best = q;
      }
  if (!best) throw Error('路号缺失 ' + ref);
  return best;
}
export function itinerary(roads, name) {
  if (!routes[name]) throw Error('未知路线 ' + name);
  return trip(
    roads,
    routes[name].map((p) => waypoint(roads, p)),
  );
}
export function region(x, y) {
  const [lat, lon] = unproject(x, y);
  if (lon < -21.4 && lat > 65.38) return 'Vestfirðir';
  if (lon < -21.5 && lat < 64.35) return 'Reykjanes';
  if (lon < -21.2 && lat > 64.55) return 'Snæfellsnes';
  if (lat > 65.35) return 'Norðurland';
  if (lon > -15.3) return 'Austfirðir';
  if (lat > 64.35 && lon < -17) return 'Hálendið';
  if (lon < -19.85 && lat > 64) return 'Gullni hringurinn';
  return lon > -17.8 ? 'Suðausturland' : 'Suðurland';
}
export { towns } from './urban.js';
