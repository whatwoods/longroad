import { execFileSync, spawn } from 'node:child_process';
import { readFile, writeFile, stat, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { withBrowser } from './cdp.mjs';
import { scenes, finalExtras, sceneForRound } from './m2a-scenes.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const phase = process.argv[2] || 'all';
const routeRate = Number(process.env.M2A_RATE || 96);
if (!Number.isInteger(routeRate) || routeRate < 1 || routeRate > 160) throw Error('路线倍率须在 1 到 160 之间');
if (!['all', 'r1', 'r2', 'final', 'measure'].includes(phase)) throw Error('未知检查阶段');
const label = 'm2a2';
const output = process.env.M2A_RESULT || 'data-raw/m2a2-check.json';
const hero = ['s1', 's3', 's4', 'r1', 'm2_lava', 'm2_blacksand'];
const selected = process.env.M2A_SCENES?.split(',');
const ordered = [...hero.map(k => scenes.find(s => s[0] === k)), ...scenes.filter(s => !hero.includes(s[0]))];
const url = 'http://' + (process.env.LONGROAD_HOST || '127.0.0.1') + ':' + (process.env.LONGROAD_PORT || '5351');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function online() {
  try {
    return (await fetch('http://127.0.0.1:' + (process.env.LONGROAD_PORT || '5351') + '/dist/index.html')).ok;
  } catch {
    return false;
  }
}
async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}
const result = {
  conditions: { width: 720, height: 405, dpr: 1, quality: 'high', sampleMs: 1000, routeRate },
  routes: [],
  samples: {},
  errors: [],
};
const measuring = phase === 'all' || phase === 'measure';
let server;

async function capture(stage, cdp) {
  const { evaluate, send } = cdp;
  for (const scene of [...ordered, ...(stage === 'final' ? finalExtras : [])]) {
    const [key, at, h, w, view, season] = sceneForRound(scene, stage);
    if (selected && !selected.includes(key)) continue;
    await evaluate(
      `(async()=>{__g.teleport(...${JSON.stringify(at)});__g.setSeason?.(${JSON.stringify(season || 'summer')});__g.setWeather?.(${JSON.stringify(w)});__g.setTime(${h});__g.view(...${JSON.stringify(view || ['chase'])});while(__g.stats().teleportReadyMs==null)await new Promise(r=>setTimeout(r,30))})()`,
      60000,
    );
    if (key === 'h1') {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyW', key: 'w' });
      await evaluate(
        '(async()=>{const start=__g.stats().km,t=performance.now();while(__g.stats().km-start<.002 && performance.now()-t<3500)await new Promise(r=>setTimeout(r,30))})()',
      );
    }
    const jpg = await evaluate("__g.shot('capture')");
    if (key === 'h1') await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyW', key: 'w' });
    await writeFile('shots/' + label + '_' + stage + '_' + key + '.jpg', Buffer.from(jpg.split(',')[1], 'base64'));
  }
  execFileSync('python3', ['tools/m2a-compare.py', stage, label, ...(selected || [])]);
}

async function page(cdp, stage, tier = '精致', mobile = false) {
  const { send, evaluate } = cdp;
  await send('Emulation.setDeviceMetricsOverride', {
    width: mobile ? 390 : 720,
    height: mobile ? 844 : 405,
    deviceScaleFactor: mobile ? 3 : 1,
    mobile: true,
  });
  const path = ['r1', 'r2'].includes(stage) ? '/data-raw/' + label + '-' + stage : '/dist';
  await send('Page.navigate', { url: url + path + '/index.html?quality=' + tier });
  await evaluate(
    '(async()=>{let t=performance.now();while(!window.__g || __g.stats().teleportReadyMs==null){if(performance.now()-t>45000)throw Error("场景就绪超时");await new Promise(r=>setTimeout(r,50))}})()',
  );
  if (tier === '精致') await evaluate('(async()=>{while(__g.stats().photoSize!==512)await new Promise(r=>setTimeout(r,30))})()', 30000);
}

// 传到浏览器执行，在路线经过的同一段时间里记录堆和实际链接次数。
async function sampleDrive(name, rate, normalFrames) {
  const samples = [];
  function sample() {
    const s = __g.stats();
    samples.push([Math.round(performance.now()), s.heapBytes, window.__m2Links, s.drawCalls, s.geometries, s.pendingTiles]);
  }
  sample();
  const timer = setInterval(sample, 1000);
  try {
    let route, frames;
    if (name === 'normal') {
      __g.measureRate(1);
      __g.auto(true);
      try {
        frames = await normalFrames();
      } finally {
        __g.auto(false);
      }
    } else {
      __g.measureRate(rate);
      route = await __g.route(name);
    }
    sample();
    return { route, frames, samples };
  } finally {
    clearInterval(timer);
  }
}

async function measure(cdp) {
  const { evaluate } = cdp;
  result.zip = (await stat('release/iceland-ring.zip')).size;
  result.textureBytes = await evaluate('__textureBudget()');
  result.cold = (await evaluate('__g.stats()')).timings;
  result.gpu = await evaluate(
    "(()=>{const gl=document.querySelector('#world').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)})()",
  );
  result.browser = await evaluate('navigator.userAgent');
  await evaluate("__g.setSeason('summer');__g.setTime(18);__g.setWeather('clear');__g.view('chase')");
  const normalRun = await readFile('tools/realtime.js', 'utf8');
  for (const name of ['normal', 'airport-vik', 'golden-circle', 'f35']) {
    if (name === 'f35') await evaluate('(async()=>{const s=__g.save();s.car="B";await __g.load(s)})()');
    if (name === 'normal') await evaluate('__g.teleport(63.523144,-19.538434,105.46)');
    await evaluate(
      '(async()=>{while(__g.stats().teleportReadyMs==null)await new Promise(r=>setTimeout(r,30))})()',
    );
    const run = await evaluate(
      `(${sampleDrive.toString()})(${JSON.stringify(name)}, ${routeRate}, () => ${normalRun.trim().replace(/;$/, '')})`,
      900000,
    );
    result.samples[name] = run.samples;
    if (run.frames) {
      const { stats, longFrames, ...frames } = run.frames;
      result.normalFrames = { ...frames, drawCalls: stats.drawCalls, triangles: stats.triangles };
      if (/Apple M3/i.test(result.gpu) && (Number(frames.median) > 16.7 || frames.over33))
        result.errors.push('精致档常速帧时超过目标');
    }
    if (run.route) result.routes.push(run.route);
    const peak = Math.max(...run.samples.map((s) => s[1]));
    if (run.samples.some((s) => !Number.isFinite(s[1]) || s[1] <= 0)) result.errors.push(name + ' 缺少堆采样');
    if (!Number.isInteger(run.samples[0][2]) || run.samples[0][2] < 1) result.errors.push(name + ' 缺少着色器链接计数');
    if (peak > 200000000) result.errors.push(name + ' 堆峰值 ' + peak);
    if (run.samples[0][2] !== run.samples.at(-1)[2]) result.errors.push(name + ' 行驶中链接着色器');
    if (run.route && !run.route.arrived) result.errors.push(name + ' 未抵达');
    console.log(name, peak / 1e6, run.route?.arrived);
    await writeFile(output, JSON.stringify(result, null, 2));
  }
  if (result.zip > 9.5 * 1048576 || result.cold.firstFrameMs > 6000) result.errors.push('体积或启动超出预算');
  result.weatherPrograms = await evaluate(
    `(async()=>{const before=__m2Links;__g.measureRate(1);for(const season of ['summer','autumn','winter']){__g.setSeason(season);__g.setTime(season==='winter'?0:16);for(const w of ['clear','cloudy','rain','fog','wind','sandstorm','snow']){__g.setWeather(w);await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame)}}return [before,__m2Links]})()`,
  );
  if (result.weatherPrograms[0] !== result.weatherPrograms[1]) result.errors.push('切天气或季节时链接着色器');
  for (const tier of ['精致', '流畅']) {
    await page(cdp, 'final', tier, true);
    const timing = await evaluate(
      '(async()=>{__g.setTime(17);__g.setWeather("clear");while(__g.stats().photoSize===32)await new Promise(r=>setTimeout(r,30));const t=await __g.gpuFrames(36);const c=document.querySelector("#world");return {textureBytes:__textureBudget(),pixels:[c.width,c.height],median:t?t.slice(4).sort((a,b)=>a-b)[16]:null}})()',
      90000,
    );
    (result.mobileGpu ||= {})[tier] = timing;
  }
  const high = result.mobileGpu['精致'].median,
    low = result.mobileGpu['流畅'].median;
  if (/Apple M3/i.test(result.gpu) && !(high > 0 && low > 0)) result.errors.push('M3 未返回两档的 GPU 计时');
  if (high && low && /Apple M3/i.test(result.gpu) && low >= high / 3)
    result.errors.push('流畅档 GPU 时间超过目标');
}

try {
  if (measuring && !process.argv.includes('--reuse-build')) execFileSync('pnpm', ['build'], { stdio: 'inherit' });
  if (!(await online())) {
    server = spawn('pnpm', ['dev', '--port', (process.env.LONGROAD_PORT || '5351'), '--strictPort'], { stdio: 'ignore' });
    for (let i = 0; i < 80 && !(await online()); i++) await wait(100);
    if (!(await online())) throw Error(url + ' 未就绪');
  }
  for (const stage of phase === 'all' ? ['r1', 'r2', 'final'] : phase === 'measure' ? [] : [phase]) {
    if (stage !== 'final' && !(await exists('data-raw/' + label + '-' + stage + '/index.html'))) {
      if (phase !== 'all') throw Error('缺少该轮冻结构建 data-raw/m2a2-' + stage);
      execFileSync('python3', ['tools/m2a-compare.py', stage, label]);
      continue;
    }
    await withBrowser(async (cdp) => {
      await page(cdp, stage);
      await capture(stage, cdp);
    });
  }
  if (measuring)
    await withBrowser(async (cdp) => {
      await cdp.send('Page.enable');
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
        source: (await readFile('tools/tex/gpu-budget.js','utf8')) + '\n' +
          'window.__m2Links=0;const proto=WebGL2RenderingContext.prototype,link=proto.linkProgram;proto.linkProgram=function(program){window.__m2Links++;return link.call(this,program)}',
      });
      await page(cdp, 'final');
      await measure(cdp);
    });
  if (measuring) {
    for (const stage of ['r1', 'r2', 'final'])
      for (const [key] of [...scenes, ...(stage === 'final' ? finalExtras : [])]) {
        await access('shots/' + label + '_' + stage + '_' + key + '.jpg');
        if (scenes.some(s => s[0] === key)) await access('shots/' + label + '_' + stage + '_' + key + '_cmp.jpg');
      }
  }
} catch (err) {
  result.errors.push(err.stack || err.message);
} finally {
  server?.kill();
}
if (measuring) await writeFile(output, JSON.stringify(result, null, 2));
if (result.errors.length) {
  console.error(result.errors.join('\n'));
  process.exitCode = 1;
}
