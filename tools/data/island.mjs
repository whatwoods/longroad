import { width, height, west, south } from './raster.mjs';
import { encodeLine } from '../../src/world/line-codec.js';

// 保留水面、海岸和冰川边界，滑动窗口只清理普通陆地类别。
export function clean(source) {
  const result = source.slice(),
    counts = new Int32Array(10),
    radius = 9;
  for (let y = radius; y < height - radius; y++) {
    counts.fill(0);
    for (let j = y - radius; j <= y + radius; j++)
      for (let i = 0; i < 2 * radius; i++) counts[source[j * width + i]]++;
    for (let x = radius; x < width - radius; x++) {
      for (let j = y - radius; j <= y + radius; j++) counts[source[j * width + x + radius]]++;
      const k = y * width + x,
        c = source[k];
      if (c >= 3 && c !== 4 && c !== 9) {
        let best = c;
        for (const a of [3, 5, 6, 7, 8]) if (counts[a] > counts[best]) best = a;
        result[k] = best;
      }
      for (let j = y - radius; j <= y + radius; j++) counts[source[j * width + x - radius]]--;
    }
  }
  return result;
}

export function coastline(areas, land) {
  const w = width / 2,
    h = height / 2,
    dist = new Uint8Array(w * h).fill(127);
  const paths = areas
    .filter(([type]) => type === 'coast')
    .flatMap((a) => a[1])
    .filter((p) => p.length > 1);
  for (const line of paths)
    for (let i = 1; i < line.length; i++) {
      const [x, y] = line[i - 1],
        dx = line[i][0] - x,
        dy = line[i][1] - y,
        length = dx * dx + dy * dy;
      for (
        let j = Math.max(0, Math.floor((y + Math.min(0, dy) - south) / 200) - 2);
        j <= Math.min(h - 1, Math.ceil((y + Math.max(0, dy) - south) / 200) + 2);
        j++
      )
        for (
          let k = Math.max(0, Math.floor((x + Math.min(0, dx) - west) / 200) - 2);
          k <= Math.min(w - 1, Math.ceil((x + Math.max(0, dx) - west) / 200) + 2);
          k++
        ) {
          const u = west + k * 200 - x,
            v = south + j * 200 - y,
            t = length ? Math.max(0, Math.min(1, (u * dx + v * dy) / length)) : 0;
          const idx = j * w + k;
          dist[idx] = Math.min(dist[idx], Math.round(Math.hypot(u - dx * t, v - dy * t) / 3));
        }
    }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      dist[j * w + i] = 128 + (land[j * 2 * width + i * 2] ? 1 : -1) * dist[j * w + i];
  const key = (p) => p.map(Math.round).join(','),
    starts = new Map(paths.map((p) => [key(p[0]), p]));
  let longest = [];
  while (starts.size) {
    const line = [],
      first = starts.values().next().value;
    let p = first;
    while (p && starts.delete(key(p[0]))) {
      for (const pt of p)
        if (!line.length || Math.hypot(pt[0] - line.at(-1)[0], pt[1] - line.at(-1)[1]) > 1300) line.push(pt);
      p = starts.get(key(p.at(-1)));
    }
    if (line.length > longest.length) longest = line;
  }
  return {
    dist,
    outline: encodeLine(
      longest.map(([x, y]) => [Math.round((x - west) / 800), Math.round((south + height * 100 - y) / 800)]),
    ),
  };
}
