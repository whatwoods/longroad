(async () => {
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  while (!window.__g) await frame();
  __g.auto(false);
  __g.view('chase');
  __g.teleport(63.523144, -19.538434, 105.46);
  while (__g.stats().teleportReadyMs === null) await frame();
  __g.resetMetrics();
  const start = performance.now(),
    startKm = __g.stats().km,
    trace = [],
    frames = [];
  let mark = startKm;
  __g.auto(true);
  __g.measureRate(24);
  try {
    for (;;) {
      await frame();
      const s = __g.stats();
      frames.push(s.frameMs);
      if (s.km - mark >= 1) {
        mark = s.km;
        trace.push([s.km - startKm, s.lat, s.lon, s.ref]);
      }
      if (s.lon >= -19.0145 && Math.abs(s.lat - 63.4223) < 0.005) {
        frames.sort((a, b) => a - b);
        return {
          wallMs: performance.now() - start,
          distanceKm: s.km - startKm,
          frames: frames.length,
          medianMs: frames[frames.length >> 1],
          p95Ms: frames[Math.floor(frames.length * 0.95)],
          maxMs: frames[frames.length - 1],
          over33: frames.filter((v) => v > 33).length,
          stats: s,
          trace,
        };
      }
      if (s.km - startKm > 39 || performance.now() - start > 240000)
        throw Error('未到达维克 ' + JSON.stringify(s));
    }
  } finally {
    __g.measureRate(1);
    __g.auto(false);
  }
})();
