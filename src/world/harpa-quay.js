import { convergence, project } from './projection.js';

// OSM 108335182 和 232223769，米制坐标与 Harpa 模型同向。广场南缘紧邻水池。
export const harpaWall = [
  [-59,-22], [-3,-43], [0,-35], [43,-39], [53,17], [49,18], [48,35],
  [3,44], [4,26], [-45,26], [-50,24], [-50,9],
];
export const harpaPlaza = [
  [-38,103], [-60,64], [-77,32], [-95,1], [-84,-4], [-63,29], [-45,26], [4,26],
  [3,44], [48,35], [49,18], [53,17], [61,65], [61,70], [53,72], [6,83], [6,88],
  [-25,95], [-32,99],
];
const [cx,cy] = project(64.1504,-21.9328);
const angle = Math.PI - (177-convergence(-21.9328))*Math.PI/180;
const cs = Math.cos(angle), sn = Math.sin(angle);

function inside(x, z, ring) {
  let hits = false;
  for (let i=0, j=ring.length-1; i<ring.length; j=i++) {
    const [a,b] = ring[i], [c,d] = ring[j];
    if ((b>z)!==(d>z) && x < a + (c-a)*(z-b)/(d-b)) hits = !hits;
  }
  return hits;
}
export function onHarpaQuay(x,y) {
  if (x<cx-122 || x>cx+122 || y<cy-122 || y>cy+122) return false;
  const dx=x-cx,dy=y-cy,u=dx*cs+dy*sn,v=dx*sn-dy*cs;
  return inside(u,v,harpaPlaza) || inside(u,v,harpaWall);
}
