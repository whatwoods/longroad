import * as T from 'three';

// 四通道分别存连续多尺度噪声、熔岩块离裂缝的距离、细颗粒和局部湿度。
export function* surfaceField() {
  const size = 256,
    data = new Uint8Array(size * size * 4),
    seeds = new Float32Array(size * size);
  let seed = 17313;
  for (let i = 0; i < seeds.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    seeds[i] = seed / 4294967296;
    if ((i & 4095) === 4095) yield;
  }
  function noise(x, y, period) {
    const a = Math.floor(x),
      b = Math.floor(y);
    let u = x - a,
      v = y - b;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const get = (i, j) => seeds[(j & (period - 1)) * size + (i & (period - 1))];
    return (
      (get(a, b) * (1 - u) + get(a + 1, b) * u) * (1 - v) +
      (get(a, b + 1) * (1 - u) + get(a + 1, b + 1) * u) * v
    );
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = (x + y * size) * 4;
      let f = 0;
      for (let k = 0; k < 6; k++) {
        const n = 4 << k;
        f += noise((x * n) / size, (y * n) / size, n) * (0.47 * 0.545 ** k);
      }
      let d1 = 10,
        d2 = 10;
      const px = x / 16 + 0.17 * Math.sin((y * Math.PI) / 32),
        py = y / 16 + 0.15 * Math.sin((x * Math.PI) / 32);
      const a = Math.floor(px),
        b = Math.floor(py);
      for (let j = b - 1; j <= b + 1; j++)
        for (let i = a - 1; i <= a + 1; i++) {
          const key = (j & 15) * 16 + (i & 15);
          const dx = i + 0.12 + 0.76 * seeds[key] - px,
            dy = j + 0.12 + 0.76 * seeds[key + 316] - py;
          const d = dx * dx + dy * dy;
          if (d < d1) {
            d2 = d1;
            d1 = d;
          } else d2 = Math.min(d2, d);
        }
      data[p] = Math.min(255, Math.max(0, (f - 0.5) * 380 + 128));
      data[p + 1] = Math.min(255, Math.pow(Math.max(0, Math.sqrt(d2) - Math.sqrt(d1)), 0.58) * 287);
      data[p + 2] = seeds[p / 4] * 255;
      data[p + 3] = noise(x / 8 + 11, y / 8 - 5, 32) * 255;
    }
    yield;
  }
  const tex = new T.DataTexture(data, size, size, T.RGBAFormat);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

