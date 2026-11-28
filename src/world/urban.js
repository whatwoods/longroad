import { project } from './projection.js';

export const towns = [
  ['Keflavík', 64.0, -22.55],
  ['Reykjavík', 64.14, -21.915],
  ['Hafnarfjörður', 64.068, -21.944],
  ['Selfoss', 63.937, -21.001],
  ['Hveragerði', 63.995, -21.185],
  ['Hella', 63.836, -20.398],
  ['Hvolsvöllur', 63.751, -20.225],
  ['Vík', 63.419, -19.006],
  ['Höfn', 64.253, -15.208],
  ['Borgarnes', 64.539, -21.916],
  ['Grundarfjörður', 64.924, -23.261],
  ['Stykkishólmur', 65.075, -22.73],
  ['Egilsstaðir', 65.264, -14.401],
  ['Akureyri', 65.68, -18.09],
  ['Húsavík', 66.044, -17.338],
  ['Reykjahlíð', 65.642, -16.91],
  ['Blönduós', 65.66, -20.28],
  ['Laugarvatn', 64.217, -20.733],
  ['Flúðir', 64.133, -20.323],
  ['Reyðarfjörður', 65.033, -14.217],
  ['Kirkjubæjarklaustur', 63.793, -18.05],
];

const centers = towns.map(([name, lat, lon]) => [
  ...project(lat, lon),
  name === 'Reykjavík' ? 3250 : name === 'Akureyri' ? 1950 : 900,
]);
export function townStreet(x, y, attr) {
  return (
    !attr[2] &&
    !attr[4] &&
    !attr[5] &&
    attr[3] <= 3 &&
    centers.some(([cx, cy, r]) => Math.abs(x - cx) < r && Math.hypot(x - cx, y - cy) < r)
  );
}
