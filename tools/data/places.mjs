import { decodeLine } from '../../src/world/line-codec.js';

// 用最长外墙确定朝向。碰撞与绘制使用同一组投影半轴。
export function buildingBox(p) {
  let longest = 0,
    angle = 0;
  for (let i = 1; i < p.length; i++) {
    const dx = p[i][0] - p[i - 1][0],
      dy = p[i][1] - p[i - 1][1],
      d = dx * dx + dy * dy;
    if (d > longest) {
      longest = d;
      angle = Math.atan2(dy, dx);
    }
  }
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const us = p.map(([x, y]) => x * c + y * s),
    vs = p.map(([x, y]) => -x * s + y * c);
  const u = Math.min(...us),
    v = Math.min(...vs),
    w = Math.max(...us) - u,
    h = Math.max(...vs) - v;
  if (w < 3 || h < 3 || w > 250 || h > 250) return;
  const x = Math.round((u + w / 2) * c - (v + h / 2) * s),
    y = Math.round((u + w / 2) * s + (v + h / 2) * c);
  const tx = Math.floor(x / 256),
    ty = Math.floor(y / 256),
    key = tx + ty * 8192;
  return [key, x - tx * 256, y - ty * 256, Math.round(w), Math.round(h), Math.round((angle * 128) / Math.PI)];
}

export function blocks(buildings, fords) {
  const cells = {};
  for (const encoded of buildings) {
    const box = buildingBox(decodeLine(encoded));
    if (box) (cells[box[0]] ||= []).push(...box.slice(1));
  }
  return { cells, fords };
}
