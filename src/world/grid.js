export const tilesPerSide = 4;
// 一块道路高程瓦片宽 3840 m，换入瓦片之前先把最远一圈的残差渐隐。
export const detailInner = 3000, detailOuter = 3750;
// 基础 DEM 的实测范围为 −7.97 至 2061 m，每米 30 级将舍入误差限制在 1.7 cm 内。
export const heightScale = 30;
export const heightBias = 32;
export function bilinear(read, x, y) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j;
  return (
    ((1 - u) * read(i, j) + u * read(i + 1, j)) * (1 - v) +
    ((1 - u) * read(i, j + 1) + u * read(i + 1, j + 1)) * v
  );
}

// 零残差用 128。大断崖使用较宽的量化级，保留较平缓地带的米级变化。
export function residual(code) {
  const k = code - 128,
    v = Math.abs(k);
  return Math.sign(k) * (v <= 64 ? v : 64 + (v - 64) * (1 + (v - 64) / 12));
}

export const baseHeightGLSL = `
float baseHeight(vec2 p){
  ivec2 hi=textureSize(baseMap,0)-1,a=clamp(ivec2(floor(p)),ivec2(0),hi);
  vec2 f=fract(p);
  vec2 south=vec2(texelFetch(baseMap,a,0).r,texelFetch(baseMap,min(hi,a+ivec2(1,0)),0).r);
  vec2 north=vec2(texelFetch(baseMap,min(hi,a+ivec2(0,1)),0).r,texelFetch(baseMap,min(hi,a+1),0).r);
  return mix(mix(south.x,south.y,f.x),mix(north.x,north.y,f.x),f.y)/${heightScale}.0-${heightBias}.0;
}
`;
