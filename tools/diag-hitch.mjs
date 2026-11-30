// 诊断长帧：跑一条 M1 路线，记下每个超过 33 ms 的帧发生时的位置、着色器程序数和贴图数。
// 用法：LONGROAD_PORT=5354 node tools/diag-hitch.mjs [路线名]
import { withBrowser } from './cdp.mjs';
const url = 'http://127.0.0.1:' + (process.env.LONGROAD_PORT || '5354');
const name = process.argv[2] || 'airport-vik';
await withBrowser(async ({ send, evaluate }) => {
  await send('Emulation.setDeviceMetricsOverride', { width: 720, height: 405, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: url + '/dist/index.html?quality=精致' });
  await evaluate('(async()=>{while(!window.__g||__g.stats().teleportReadyMs===null)await new Promise(r=>setTimeout(r,50));})()', 60000);
  await evaluate(`(()=>{window.__hitch=[];let last=performance.now();let prev=__g.stats();
    const tick=t=>{const d=t-last;last=t;const s=__g.stats();
      if(d>33)__hitch.push({ms:+d.toFixed(1),km:+s.km.toFixed(2),lat:+s.lat.toFixed(4),lon:+s.lon.toFixed(4),
        programs:[prev.programs,s.programs],textures:[prev.textures,s.textures],geometries:[prev.geometries,s.geometries],
        traffic:s.traffic.spawned,peak:s.generationPeakMs});
      prev=s;requestAnimationFrame(tick)};requestAnimationFrame(tick);})()`);
  // 长动画帧（LoAF）记下每段脚本的来源和耗时
  await evaluate(`(()=>{window.__loaf=[];new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.duration>45)__loaf.push({t:Math.round(e.startTime),ms:Math.round(e.duration),block:Math.round(e.blockingDuration),render:Math.round(e.renderStart?e.startTime+e.duration-e.renderStart:0),
    scripts:e.scripts.map(s=>({ms:Math.round(s.duration),fn:s.sourceFunctionName,inv:s.invoker,char:s.sourceCharPosition,forced:Math.round(s.forcedStyleAndLayoutDuration)}))})}).observe({type:'long-animation-frame'});})()`);
  await evaluate('__g.measureRate(96)');
  const r = await evaluate('__g.route(' + JSON.stringify(name) + ')', 600000);
  const h = await evaluate('__hitch');
  const loaf = await evaluate('__loaf');
  console.log(JSON.stringify({ arrived: r.arrived, reason: r.reason, maxMs: r.maxMs, over33: r.over33, hitches: h, loaf }, null, 1));
});
