// 诊断自动驾驶撞车：跑一条 M1 路线，每次碰撞记下位置、车速和附近车流。
// 用法：LONGROAD_PORT=5354 node tools/diag-collide.mjs [路线名]
import { withBrowser } from './cdp.mjs';
const url = 'http://127.0.0.1:' + (process.env.LONGROAD_PORT || '5354');
const name = process.argv[2] || 'airport-vik';
await withBrowser(async ({ send, evaluate }) => {
  await send('Emulation.setDeviceMetricsOverride', { width: 720, height: 405, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: url + '/dist/index.html?quality=精致' });
  await evaluate('(async()=>{while(!window.__g||__g.stats().teleportReadyMs===null)await new Promise(r=>setTimeout(r,50));})()', 60000);
  await evaluate(`(()=>{window.__hits=[];window.__hist=[];let n=0;const tick=()=>{const s=__g.stats();const t0=__g.traffic().sort((a,b)=>Math.hypot(...a.offset)-Math.hypot(...b.offset))[0];__hist.push([Math.round(s.speedKmh),t0&&t0.id,t0&&t0.offset.map(x=>+x.toFixed(1)),t0&&+t0.speed.toFixed(1),t0&&+(t0.shift||0).toFixed(2),t0&&Math.round(t0.bearing*57.3)]);if(__hist.length>40)__hist.shift();
    if(s.traffic.collisions>n){n=s.traffic.collisions;const c=__g.vehicle();
      __hits.push({km:+s.km.toFixed(2),lat:+s.lat.toFixed(5),lon:+s.lon.toFixed(5),kmh:Math.round(s.speedKmh),ref:s.ref,
        hd:Math.round(s.heading),edge:__g.vehicle().hit?.s.edge.id,near:__g.traffic().slice(0,3).map(v=>({id:v.id,type:v.type,edge:v.edge,brg:Math.round(v.bearing*57.3),limit:v.limit,off:v.offset.map(x=>+x.toFixed(1)),speed:+v.speed.toFixed(1),target:+(v.target??-1).toFixed(1),dir:v.dir})),hist:__hist.slice()});}
    requestAnimationFrame(tick)};requestAnimationFrame(tick);})()`);
  await evaluate('__g.measureRate(96)');
  const r = await evaluate('__g.route(' + JSON.stringify(name) + ')', 600000);
  console.log(JSON.stringify({ arrived: r.arrived, collisions: r.traffic, hits: await evaluate('__hits') }, null, 1));
});
