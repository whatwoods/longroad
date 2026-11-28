// 每圈的外缘与上一级的内缘共用世界坐标。过渡带中的奇数顶点
// 是粗网格边或对角线的中点，粗细网格在切换覆盖范围之前已经重合。
export const terrainGridGLSL = `
float ringExtent(float s){
  if(s<64. || s>(ringHalf==12.?2048.:512.))return ringHalf;
  return ringHalf+(ringHalf==12.?4.:8.);
}
float gridRadius(vec2 v){return max(abs(v.x),abs(v.y));}
vec2 ringCenter(float stepSize){return floor(center/stepSize+.5)*stepSize;}
vec2 gridVertex(vec2 index,float stepSize){
  vec2 parent=ringCenter(2.*stepSize);
  float radius=ringExtent(stepSize)*stepSize;
  return clamp(ringCenter(stepSize)+index*stepSize,parent-radius,parent+radius);
}
float cellStep(vec2 p){
  float s=exp2(max(0.,ceil(log2(max(1.,gridRadius(p-center))/ringHalf))));
  if(s>1. && gridRadius(p-ringCenter(s))<=.5*ringExtent(s*.5)*s)return s*.5;
  if(gridRadius(p-ringCenter(2.*s))>ringExtent(s)*s)return 2.*s;
  return s;
}
float gridHeight(vec2 p,float s){
  float edge=gridRadius(p-center)/s;
  float halfExtent=ringExtent(s);
  float w=smoothstep(halfExtent-min(5.,halfExtent*.25),halfExtent-1.,edge);
  vec2 d=mod(p,2.*s)*vec2(1.,-1.);
  if(all(equal(d,vec2(0.))))w=0.;
  float h=0.;
  int first=w==1.?1:0, end=w==0.?1:3;
  for(int i=first;i<end;i++){
    vec2 at=i==0?p:i==1?p+d:p-d;
    h+=terrain(at)*(i==0?1.-w:.5*w);
  }
  return h;
}`;

// 这些层级覆盖行车最常见的山脊距离；道路近处仍使用相同的米格。
export function ringExtent(s, half) {
  if (s < 64 || s > (half === 12 ? 2048 : 512)) return half;
  return half + (half === 12 ? 4 : 8);
}

export function cellStep(x, y, cx, cy, half) {
  const extent = Math.max(1, Math.abs(x - cx), Math.abs(y - cy));
  const s = 2 ** Math.max(0, Math.ceil(Math.log2(extent / half)));
  const dx = Math.abs(x - Math.round(cx / s) * s), dy = Math.abs(y - Math.round(cy / s) * s);
  if (s > 1 && Math.max(dx,dy) <= ringExtent(s*.5,half) * s * .5) return s * .5;
  const parent = 2 * s;
  const px = Math.abs(x - Math.round(cx / parent) * parent), py = Math.abs(y - Math.round(cy / parent) * parent);
  return Math.max(px,py) > ringExtent(s,half) * s ? parent : s;
}

export function gridHeight(ground, x, y, cx, cy, s, ringHalf) {
  const half = ringExtent(s,ringHalf);
  const edge = Math.max(Math.abs(x-cx), Math.abs(y-cy)) / s;
  const band = Math.min(5,half*.25);
  const dx = Math.abs(x % (2*s)), dy = -Math.abs(y % (2*s));
  if (edge <= half-band || (!dx && !dy)) return ground.height(x,y);
  const parent = .5 * (ground.height(x+dx,y+dy) + ground.height(x-dx,y-dy));
  if (edge >= half-1) return parent;
  const w = (edge-half+band)/(band-1);
  const h = ground.height(x,y);
  return h + (parent-h)*w*w*(3-2*w);
}
