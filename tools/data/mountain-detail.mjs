// 覆盖整片坡面。椭圆边缘和山脚逐渐回到原有道路走廊高程。
const slopes = [
  [700850, 517380, 2600, 2100, 105], // Hallormsstaður 林道上方
  [498570, 325080, 2650, 1880, 66],  // Vík 与 Reynisfjall 北坡
  [716790, 479490, 3150, 2800, 68],  // Berufjörður 西南谷壁
];

export function mountainTiles(span) {
  const tiles = new Map();
  for (const slope of slopes) {
    const [cx, cy, rx, ry] = slope;
    for (let y = Math.floor((cy - ry) / span); y <= Math.floor((cy + ry) / span); y++)
      for (let x = Math.floor((cx - rx) / span); x <= Math.floor((cx + rx) / span); x++)
        tiles.set(x + ',' + y, slope);
  }
  return tiles;
}

function smooth(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}

export function mountainWeight(slope, x, y, height) {
  const [cx, cy, rx, ry, floor] = slope;
  const u = (x - cx) / rx, v = (y - cy) / ry;
  return smooth((1 - u * u - v * v) * 4) * smooth((height - floor) / 55);
}

export function mountainResidual(roadCode, sourceCode, weight) {
  const hill = Math.trunc((sourceCode - 128) * weight / 2) * 2;
  return Math.abs(hill) > Math.abs(roadCode - 128) ? 128 + hill : roadCode;
}
