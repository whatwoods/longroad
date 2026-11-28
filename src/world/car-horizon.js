import * as T from 'three';

// 从车窗高度沿水平面取真实山脊的仰角，车漆在相应反射方向能看到山体轮廓。
export function carHorizon(geo) {
  const count = 128,
    data = new Uint8Array(count),
    tex = new T.DataTexture(data, count, 1, T.RedFormat);
  tex.wrapS = T.RepeatWrapping;
  tex.minFilter = tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  let cx,
    cy,
    first = 0;
  function update(x, y, h) {
    const a = Math.floor(x / 96),
      b = Math.floor(y / 96);
    if (a !== cx || b !== cy) {
      cx = a;
      cy = b;
      first = 0;
    }
    const end = Math.min(count, first + 12);
    for (let i = first; i < end; i++) {
      const az = ((i + 0.5) * 2 * Math.PI) / count - Math.PI,
        dx = Math.cos(az),
        dy = -Math.sin(az);
      let slope = 0;
      for (let d = 160; d < 32000; d *= 1.6)
        slope = Math.max(slope, (geo.coarseHeight(x + d * dx, y + d * dy) - h - 1.4) / d);
      data[i] = Math.min(255, Math.round(Math.atan(slope) * 255));
    }
    if (first < end) tex.needsUpdate = true;
    first = end;
  }
  return { tex, update };
}
