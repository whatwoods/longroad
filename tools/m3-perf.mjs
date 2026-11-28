import fs from 'node:fs/promises';
import { withBrowser } from './cdp.mjs';

process.env.M2B_AUDIT = '1';
async function sample() {
  const frame = [],
    physics = [];
  const gpuTimes = __g.gpuFrames(120);
  let peak = 0;
  for (let i = 0; i < 120; i++) {
    await new Promise(requestAnimationFrame);
    const s = __g.stats();
    peak = Math.max(peak, s.heapBytes);
    frame.push(s.frameMs);
    physics.push(s.timings.physicsMs);
  }
  function summary(a) {
    a.sort((x, y) => x - y);
    return {
      median: a[Math.floor(a.length / 2)],
      p95: a[Math.floor(a.length * 0.95)],
      max: a.at(-1),
      over33: a.filter((v) => v > 33).length,
    };
  }
  const times = await gpuTimes;
  return { peak, frames: summary(frame), physics: summary(physics), gpu: times?.length ? summary(times) : null };
}
await withBrowser(async ({ send, evaluate }) => {
  await send('Emulation.setDeviceMetricsOverride', {
    width: 720,
    height: 405,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await send('Page.navigate', {
    url: (process.env.M3_RUN_PAGE || 'http://127.0.0.1:' + (process.env.LONGROAD_PORT || '5351') + '/dist/index.html') + '?event=road-01&auto&quality=high',
  });
  const initial = await evaluate(
    `(async()=>{while(!window.__g||__g.game.race?.phase!=='running')await new Promise(requestAnimationFrame);return {...__g.stats(),linked:__linkedProgramCount()}})()`,
    120000,
  );
  const auto = await evaluate('(' + sample.toString() + ')()', 180000);
  await evaluate('__g.auto(false)');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w' });
  const manual = await evaluate('(' + sample.toString() + ')()', 180000);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w' });
  const end = await evaluate(
    '({programs:__g.stats().programs,linked:__linkedProgramCount(),samplers:Math.max(...__samplerReport().map(r=>r.total)),cars:1+__g.game.race.ai.length})',
  );
  const result = {
    renderer: await evaluate(`(() => {
      const gl = document.querySelector('#world').getContext('webgl2');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    })()`),
    quality: initial.quality,
    cold: initial.timings.firstFrameMs,
    peak: Math.max(auto.peak, manual.peak),
    programs: initial.programs,
    programDelta: end.linked - initial.linked,
    samplers: end.samplers,
    cars: end.cars,
    auto,
    manual,
  };
  if (result.quality !== 'high' || result.cars !== 7 || result.programDelta || result.samplers > 14)
    throw Error('精致七车采样条件错误');
  console.log(result);
  await fs.writeFile(process.env.M3_PERF_OUTPUT || 'data-raw/m3-perf.json', JSON.stringify(result, null, 2));
});
