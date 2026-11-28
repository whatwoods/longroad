(async () => {
  while (!(window.__g && __g.gpuFrames && __g.stats().km > 0.002)) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 2000));
  const t = await __g.gpuFrames(40);
  if (!t) return 'no timer';
  const s = t.slice(4).sort((a, b) => a - b);
  return { canvas: [document.querySelector('canvas').width, document.querySelector('canvas').height], med: s[s.length >> 1].toFixed(2), p95: s[Math.floor(s.length * 0.95)].toFixed(2) };
})()
