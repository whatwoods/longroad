// 诊断路线起步的长帧：路线开始后录 4 秒 CPU 采样，按函数汇总自耗时最多的前 25 项。
// 用法：LONGROAD_PORT=5354 node tools/diag-profile.mjs [路线名]
import { withBrowser } from './cdp.mjs';
const url = 'http://127.0.0.1:' + (process.env.LONGROAD_PORT || '5354');
const name = process.argv[2] || 'airport-vik';
await withBrowser(async ({ send, evaluate }) => {
  await send('Emulation.setDeviceMetricsOverride', { width: 720, height: 405, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: url + '/dist/index.html?quality=精致' });
  await evaluate('(async()=>{while(!window.__g||__g.stats().teleportReadyMs===null)await new Promise(r=>setTimeout(r,50));})()', 60000);
  await send('Profiler.enable');
  await send('Profiler.setSamplingInterval', { interval: 200 });
  await send('Profiler.start');
  await evaluate('__g.measureRate(96);window.__run=__g.route(' + JSON.stringify(name) + ');1');
  await evaluate('new Promise(r=>setTimeout(r,4000))', 10000);
  const { profile } = await send('Profiler.stop');
  await evaluate('__g.auto(false)');
  const byId = new Map(profile.nodes.map(n => [n.id, n]));
  const self = new Map();
  const dt = profile.timeDeltas;
  profile.samples.forEach((id, i) => {
    const n = byId.get(id), f = n.callFrame;
    const key = (f.functionName || '(anon)') + ' ' + f.url.split('/').pop() + ':' + f.lineNumber;
    self.set(key, (self.get(key) || 0) + (dt[i] || 0) / 1000);
  });
  // 找最长的一段连续忙碌（非 idle），列出这段里的调用栈热点
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const label = id => { const f = byId.get(id).callFrame; return (f.functionName || '(anon)') + ':' + f.lineNumber; };
  let best = [0, 0, 0], start = 0, acc = 0;
  profile.samples.forEach((id, i) => {
    const idle = byId.get(id).callFrame.functionName === '(idle)';
    if (idle) { if (acc > best[0]) best = [acc, start, i]; acc = 0; start = i + 1; }
    else acc += (dt[i] || 0) / 1000;
  });
  const stacks = new Map();
  for (let i = best[1]; i < best[2]; i++) {
    let id = profile.samples[i], chain = [];
    while (id && chain.length < 40) { chain.unshift(label(id)); id = parent.get(id); }
    const key = chain.slice(-6).join(' > ');
    stacks.set(key, (stacks.get(key) || 0) + (dt[i] || 0) / 1000);
  }
  console.log('longest busy ms', best[0].toFixed(1));
  console.log([...stacks].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => v.toFixed(1) + '  ' + k).join('\n'));
  console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => v.toFixed(1) + ' ms  ' + k).join('\n'));
});
