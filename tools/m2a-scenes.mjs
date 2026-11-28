import graph from '../src/generated/roads.js';
import { Roads } from '../src/world/roads.js';
import { waypoint } from '../src/world/itineraries.js';
import { project, unproject, convergence } from '../src/world/projection.js';
import places from '../src/generated/places.js';

const roads = new Roads();
for (const _ of roads.build(graph)) {
}
function road(lat, lon, ref, bearing) {
  const { x, y, s } = waypoint(roads, [lat, lon, ref]);
  let ll = unproject(x, y);
  let h = (Math.atan2(s.dx, s.dy) * 180) / Math.PI + convergence(ll[1]);
  if (Math.cos(((h - bearing) * Math.PI) / 180) < 0) h += 180;
  const dir =
    Math.cos(((h - convergence(ll[1])) * Math.PI) / 180) * s.dy +
      Math.sin(((h - convergence(ll[1])) * Math.PI) / 180) * s.dx >
    0
      ? 1
      : -1;
  ll = unproject(x + ((dir * s.dy) / s.len) * s.half * 0.46, y - ((dir * s.dx) / s.len) * s.half * 0.46);
  return [...ll, h];
}
const landmannalaugar = project(63.993, -19.06);
const closestFord = places.fords.reduce((a, b) => {
  const distance = (p) => Math.hypot(p[0] - landmannalaugar[0], p[1] - landmannalaugar[1]);
  return distance(a) < distance(b) ? a : b;
});
const south = road(63.5231, -19.5384, '1', 106);
const vik = road(63.4219, -19.0178, '1', 111);
const lava = road(63.992, -22.4, '41', 80);
const fjord = road(64.735492, -14.419874, '1', 328);
export const scenes = [
  ['s1', south, 21, 'clear'],
  ['s2', [63.5296, -19.5127, 223], 14, 'cloudy', ['photo', 1.23, 9, 4.8, -4]],
  ['s3', vik, 20.5, 'clear'],
  ['s4', [63.416, -18.981, 270], 21.5, 'clear', ['overview', 600, 288]],
  ['r1', lava, 15, 'cloudy'],
  ['r2', road(64.1401, -21.928, '', 340), 22, 'clear'],
  ['g1', road(64.247, -21.115, '36', 70), 15, 'clear'],
  ['g2', [64.3254, -20.1252, 62], 15, 'cloudy', ['photo', 4.3, 43, 11, -10]],
  ['e1', road(63.971, -17.107, '1', 55), 19.8, 'clear'],
  ['e2', [64.049, -16.181, 288], 23, 'clear', ['photo', 1.55, 321, 5.8, -3]],
  ['f1', fjord, 13, 'cloudy', ['photo', 3.6, 345, 6.7, -6]],
  ['n1', road(65.642, -16.81, '', 345), 16, 'cloudy'],
  ['n2', [65.8135, -16.383, 350], 13, 'cloudy', ['photo', 10, 335, 0, -13]],
  ['w1', [64.92538, -23.30963, 15], 22, 'clear', ['photo', 2, 15, 6, -4]],
  ['h1', road(...unproject(...closestFord), '', 305), 13, 'cloudy'],
  ['w2', road(65.655, -16.973, '1', 335), 0, 'clear', null, 'winter'],
  ['m2_autumn', lava, 16, 'clear', null, 'autumn'],
  ['m2_rain', south, 14, 'rain'],
  ['m2_sandstorm', road(63.505, -18.553, '1', 75), 15, 'sandstorm'],
  ['m2_fog', fjord, 12, 'fog', ['photo', 3.6, 345, 6.7, -6]],
  ['m2_lava', [63.98865, -22.38612, 80], 15, 'cloudy', ['photo', 0.84, 120, 0, -9]],
  ['m2_blacksand', [63.402632, -19.046997, 165], 14, 'cloudy', ['photo', 0.53, 183, 0, -9]],
];
for (const s of scenes) {
  if (!s[4]) s[4] = ['photo', 2.35, s[1][2] - 7.5, 5.65, -7.8];
}
const previousFjords = {
  r1: road(64.788582, -14.447308, '1', 110),
  r2: road(64.740449, -14.369076, '1', 146),
};

export function sceneForRound(scene, stage) {
  if (!previousFjords[stage] || !['f1','m2_fog'].includes(scene[0])) return scene;
  const at = previousFjords[stage];
  const view = stage === 'r1' ? ['photo',2.35,at[2]-7.5,5.65,-7.8] : ['photo',3.1,163,7.3,-7];
  return [scene[0],at,scene[2],scene[3],view,scene[5]];
}

export const variations = [
  ['noon', 12, 'clear'],
  ['sunset', 23, 'clear'],
  ['rain', 14, 'rain'],
  ['fog', 14, 'fog'],
  ['aurora', 0, 'clear', 'winter'],
].map(([key, h, w, s]) => ['vik_' + key, vik, h, w, ['photo', 2.35, vik[2] - 7.5, 5.65, -7.8], s]);


const tunnel = roads.edges.find((edge) => edge.attr[5] && edge.attr[0] === '1' && edge.length > 1200).segs[0];
const portal = unproject(tunnel.x - 18 * tunnel.dx / tunnel.len, tunnel.y - 18 * tunnel.dy / tunnel.len);
const bearing = Math.atan2(tunnel.dx, tunnel.dy) * 180 / Math.PI + convergence(portal[1]);
export const finalExtras = [...variations, ['tunnel', [...portal, bearing], 20.5, 'clear', ['chase']]];
