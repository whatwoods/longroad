// 400 米格保留河道方向；沿有向河网把与冰缘相接的水流标为冰川径流。
export function riverFlow(areas, [west, south, east, north], cover) {
  const step = 400,
    width = Math.ceil((east - west) / step),
    height = Math.ceil((north - south) / step),
    coverWidth = (east - west) / 100;
  const field = new Uint8Array(width * height),
    glacial = new Uint8Array(field.length),
    downstream = new Map(),
    queue = [];
  function touchesIce(x, y) {
    const col = Math.round((x - west) / 100), row = Math.round((y - south) / 100);
    for (let j = Math.max(0, row - 4); j <= row + 4; j++)
      for (let i = Math.max(0, col - 4); i <= Math.min(coverWidth - 1, col + 4); i++)
        if (cover[j * coverWidth + i] === 2) return true;
    return false;
  }
  for (const [type, lines] of areas) {
    if (type !== 'river') continue;
    for (const line of lines) {
      let prev = -1;
      for (let i = 1; i < line.length; i++) {
        const [x, y] = line[i - 1], dx = line[i][0] - x, dy = line[i][1] - y;
        const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 160));
        const code = 1 + Math.round((Math.atan2(dy, dx) + Math.PI) * 126 / (2 * Math.PI));
        for (let j = 0; j <= n; j++) {
          const px = x + dx * j / n, py = y + dy * j / n;
          const col = Math.floor((px - west) / step), row = Math.floor((py - south) / step);
          if (col < 0 || row < 0 || col >= width || row >= height) continue;
          const k = row * width + col;
          field[k] = code;
          if (k === prev) continue;
          if (prev >= 0) {
            if (!downstream.has(prev)) downstream.set(prev, new Set());
            downstream.get(prev).add(k);
          }
          prev = k;
          if (!glacial[k] && touchesIce(px, py)) {
            glacial[k] = 1;
            queue.push(k);
          }
        }
      }
    }
  }
  for (let i = 0; i < queue.length; i++)
    for (const k of downstream.get(queue[i]) || []) {
      if (glacial[k]) continue;
      glacial[k] = 1;
      queue.push(k);
    }
  const bytes = [];
  let previous = -1;
  for (let i = 0; i < field.length; i++)
    if (field[i]) {
      let delta = i - previous;
      while (delta >= 128) {
        bytes.push((delta & 127) | 128);
        delta >>>= 7;
      }
      bytes.push(delta, field[i] | (glacial[i] << 7));
      previous = i;
    }
  return { width, height, step, cells: Buffer.from(bytes).toString('base64') };
}
