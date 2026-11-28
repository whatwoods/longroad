import { readdir } from 'node:fs/promises';
import { fromFile } from 'geotiff';
import { raw } from './download.mjs';

// 栅格原点是采样点，行号向北增加；两个分辨率的原点重合。
export const west = 224000,
  south = 288000,
  east = 774400,
  north = 697600;
export const width = (east - west) / 100,
  height = (north - south) / 100;

export async function mosaic(folder, size, overview) {
  const tiles = new Map();
  for (const name of await readdir(raw + '/' + folder)) {
    if (!name.endsWith('.tif')) continue;
    const [lat, lon] = name.slice(0, -4).split('_').map(Number);
    const file = await fromFile(raw + '/' + folder + '/' + name);
    try {
      const base = await file.getImage(),
        level = await file.getImage(Math.min(overview, (await file.getImageCount()) - 1));
      const w = level.getWidth(),
        h = level.getHeight(),
        pixels = (await level.readRasters({ samples: [0] }))[0];
      const [x, y] = base.getOrigin(),
        [dx, dy] = base.getResolution();
      const point = base.getGeoKeys().GTRasterTypeGeoKey === 2;
      tiles.set(lat * 100 + lon, {
        w,
        h,
        pixels,
        left: x - (point ? dx / 2 : 0),
        top: y - (point ? dy / 2 : 0),
        sx: w / (base.getWidth() * dx),
        sy: h / (base.getHeight() * -dy),
      });
    } finally {
      await file.close();
    }
  }
  return (lat, lon) => {
    const t = tiles.get(Math.floor(lat / size) * size * 100 + Math.floor(lon / size) * size);
    if (!t) return 0;
    const x = Math.max(0, Math.min(t.w - 1, (lon - t.left) * t.sx - 0.5));
    const y = Math.max(0, Math.min(t.h - 1, (t.top - lat) * t.sy - 0.5));
    if (folder === 'cover') return t.pixels[Math.round(y) * t.w + Math.round(x)];
    const i = Math.floor(x),
      j = Math.floor(y),
      k = j * t.w + i;
    const ix = i + 1 < t.w ? 1 : 0,
      iy = j + 1 < t.h ? t.w : 0,
      u = x - i,
      v = y - j;
    return (
      (t.pixels[k] * (1 - u) + t.pixels[k + ix] * u) * (1 - v) +
      (t.pixels[k + iy] * (1 - u) + t.pixels[k + ix + iy] * u) * v
    );
  };
}

function fillRings(image, rings, color) {
  const rows = new Map();
  for (const line of rings)
    for (let i = 1; i < line.length; i++) {
      const [x, y] = line[i - 1],
        [xx, yy] = line[i];
      const lo = Math.max(0, Math.ceil((Math.min(y, yy) - south) / 100));
      const hi = Math.min(height, Math.ceil((Math.max(y, yy) - south) / 100));
      for (let j = lo; j < hi; j++) {
        const cross = x + ((xx - x) * (south + j * 100 - y)) / (yy - y);
        if (!rows.has(j)) rows.set(j, []);
        rows.get(j).push(Math.ceil((cross - west) / 100));
      }
    }
  for (const [row, hits] of rows) {
    hits.sort((a, b) => a - b);
    for (let i = 1; i < hits.length; i += 2)
      image.fill(color, row * width + Math.max(0, hits[i - 1]), row * width + Math.min(width, hits[i]));
  }
}

export function masks(areas) {
  const land = new Uint8Array(width * height),
    overlay = new Uint8Array(width * height);
  fillRings(
    land,
    areas.filter((a) => a[0] === 'coast').flatMap((a) => a[1]),
    1,
  );
  for (const type of [3, 4, 2, 1])
    for (const [c, rings] of areas) if (c === type) fillRings(overlay, rings, c);
  // 主要河道中心线至少占一个地表像元，实测河宽边界仍以水面多边形为准。
  for (const [c, lines] of areas)
    if (c === 'river')
      for (const line of lines) {
        for (let i = 1; i < line.length; i++) {
          const [ax, ay] = line[i - 1],
            dx = line[i][0] - ax,
            dy = line[i][1] - ay;
          const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 50));
          for (let j = 0; j <= steps; j++) {
            const x = Math.round((ax + (dx * j) / steps - west) / 100),
              y = Math.round((ay + (dy * j) / steps - south) / 100);
            if (x >= 0 && x < width && y >= 0 && y < height) overlay[y * width + x] = 1;
          }
        }
      }
  return { land, overlay };
}
