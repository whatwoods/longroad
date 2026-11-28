// 每 30 米采样中心线，四个双线性角点到最近样本的距离均小于 60 米。
export function corridorDistances(roads, tileKeys) {
  const distances = new Map();
  for (const key of tileKeys) {
    const [x, y] = key.split(',').map(Number);
    distances.set(x + 1024 * y, new Uint16Array(128 * 128).fill(65535));
  }
  for (const edge of roads.edges) {
    for (const s of edge.segs) {
      const steps = Math.ceil(s.len / 30);
      for (let k = 0; k <= steps; k++) {
        const x = (s.x + (s.dx * k) / steps) / 30,
          y = (s.y + (s.dy * k) / steps) / 30;
        for (let j = Math.floor(y) - 8; j <= y + 8; j++) {
          for (let i = Math.floor(x) - 8; i <= x + 8; i++) {
            const tile = distances.get((i >> 7) + 1024 * (j >> 7));
            if (!tile) continue;
            const index = (j % 128) * 128 + (i % 128);
            const d = Math.round(((i - x) ** 2 + (j - y) ** 2) * 100);
            if (d < tile[index]) tile[index] = d;
          }
        }
      }
    }
  }
  return distances;
}

export function compactResidual(original, distanceSquared) {
  const distance = Math.sqrt(distanceSquared) * 3;
  const t = Math.min(1, Math.max(0, (distance - 90) / 144));
  const level = distance < 120 ? 1 : 4;
  return 128 + level * Math.round(((original - 128) * (1 - t * t * (3 - 2 * t))) / level);
}
