(async () => {
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  while (!window.__g) await frame();
  __g.auto(false);
  const sites = [
    ['skogafoss', 63.523144, -19.538434, 105.46, 'chase', 0, 0, 7000],
    ['vik_approach', 63.42232, -19.01435, 137.5, 'overview', 460, 302, 16000],
    ['vik_overview', 63.416, -18.981, 270, 'overview', 600, 288, 7000],
    ['akureyri', 65.68, -18.09, 18, 'overview', 120, 22, 9500],
    ['highland', 64.71, -18.42, 330, 'chase', 0, 0, 9000],
  ];
  const records = [];
  for (const [key, lat, lon, heading, mode, height, bearing, extent] of sites) {
    __g.teleport(lat, lon, heading);
    __g.view(mode, height, bearing);
    const start = performance.now();
    do {
      await frame();
      if (performance.now() - start > 20000) throw Error('场景加载超时 ' + key);
    } while (__g.stats().teleportReadyMs === null);
    await frame();
    await __g.shot('m0_' + key);
    records.push({ key, ...__g.stats() });
    __g.view('surface', extent);
    await frame();
    await frame();
    await __g.shot('m0_' + key + '_surface');
  }
  return records;
})();
