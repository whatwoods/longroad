// 诊断长帧：路线开始后录 4 秒 Chrome 追踪，列出渲染主线程上最长的事件（含原生的解码、上传、编译）。
// 用法：LONGROAD_PORT=5354 node tools/diag-trace.mjs [路线名]
import { withBrowser } from './cdp.mjs';
const url = 'http://127.0.0.1:' + (process.env.LONGROAD_PORT || '5354');
const name = process.argv[2] || 'airport-vik';
await withBrowser(async ({ send, evaluate, on }) => {
  await send('Emulation.setDeviceMetricsOverride', { width: 720, height: 405, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: url + '/dist/index.html?quality=精致' });
  await evaluate('(async()=>{while(!window.__g||__g.stats().teleportReadyMs===null)await new Promise(r=>setTimeout(r,50));})()', 60000);
  const events = [];
  const done = new Promise(resolve => on('Tracing.tracingComplete', resolve));
  on('Tracing.dataCollected', ({ value }) => events.push(...value));
  await send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8', 'gpu', 'blink', 'cc', 'toplevel'] } });
  await evaluate('__g.measureRate(96);window.__run=__g.route(' + JSON.stringify(name) + ');1');
  await evaluate('new Promise(r=>setTimeout(r,4000))', 10000);
  await send('Tracing.end');
  await done;
  await evaluate('__g.auto(false)');
  const main = events.find(e => e.name === 'thread_name' && e.args?.name === 'CrRendererMain');
  const long = events.filter(e => e.ph === 'X' && e.dur > 15000 && (!main || (e.pid === main.pid && e.tid === main.tid)));
  long.sort((a, b) => b.dur - a.dur);
  // 最长那帧里的子事件
  const top = long.find(e => e.name === 'FunctionCall');
  if (top) {
    const inside = events.filter(e => e.ph === 'X' && e.pid === top.pid && e.tid === top.tid && e.ts > top.ts && e.ts + e.dur <= top.ts + top.dur && e.dur > 2000);
    inside.sort((a, b) => b.dur - a.dur);
    console.log('--- inside longest frame', (top.dur / 1000).toFixed(1), 'ms');
    for (const e of inside.slice(0, 25)) console.log('  ', (e.dur / 1000).toFixed(1), 'ms', e.name, JSON.stringify(e.args?.data || e.args || {}).slice(0, 140));
  }
  for (const e of long.slice(0, 30)) console.log((e.dur / 1000).toFixed(1), 'ms', e.cat, e.name, JSON.stringify(e.args?.data || e.args || {}).slice(0, 160));
});
