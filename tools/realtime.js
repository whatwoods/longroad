(async () => {
  while (!window.__g) await new Promise((resolve) => setTimeout(resolve, 100));
  const gl = document.querySelector('canvas').getContext('webgl2');
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?';
  const t = [];
  const kmAt = [];
  let last = performance.now();
  const end = last + 90000;
  await new Promise((r) => {
    const f = (n) => {
      const dt = n - last; last = n;
      t.push(dt);
      if (dt > 50) kmAt.push([+(__g.stats().routeKm ?? __g.stats().km ?? 0).toFixed?.(3), +dt.toFixed(0)]);
      if (n < end) requestAnimationFrame(f); else r();
    };
    requestAnimationFrame(f);
  });
  const s = [...t].sort((a, b) => a - b);
  const q = (p) => s[Math.floor(p * (s.length - 1))].toFixed(1);
  return { gpu, frames: t.length, median: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1), over33: t.filter((x) => x > 33).length, over50: t.filter((x) => x > 50).length, longFrames: kmAt.slice(0, 30), stats: __g.stats() };
})()
