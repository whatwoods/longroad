import fs from 'node:fs/promises';
import { withBrowser } from './cdp.mjs';
import { project, unproject, convergence } from '../src/world/projection.js';

const sites = JSON.parse(await fs.readFile('docs/data/landmarks.json'));
const only = process.argv[2]?.split(',');
process.env.M2B_AUDIT = '1';
for (const [type, width, height] of [
  ['portrait', 390, 844],
  ['landscape', 844, 390],
]) {
  await withBrowser(async ({ send, evaluate }) => {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    await send('Page.navigate', {
      url: 'http://127.0.0.1:5351/dist/index.html?quality=high&event=road-01&auto',
    });
    const wait = (expr) =>
      evaluate(
        `(async()=>{const start=performance.now();while(!(${expr})){if(performance.now()-start>115000)throw Error(${JSON.stringify(expr)});await new Promise(requestAnimationFrame)}})()`,
        120000,
      );
    const ready = () =>
      wait('window.__g && __g.stats().teleportReadyMs!==null && document.querySelector("#loading").hidden');
    async function photo(name) {
      await evaluate('new Promise(requestAnimationFrame)');
      const { data } = await send('Page.captureScreenshot', {
        format: 'jpeg',
        quality: 92,
        fromSurface: true,
      });
      await fs.writeFile(`shots/m3b_${type}_${name}.jpg`, Buffer.from(data, 'base64'));
      console.log(type, name, await evaluate('__g.game.race?.elapsed'));
    }
    async function moment(expr, rate) {
      await evaluate('__g.measureRate(' + rate + ')');
      await wait('((' + expr + ') && (__g.measureRate(1), true))');
    }
    await ready();
    if (!only || only.includes('race')) {
      await wait('!document.querySelector("#count").hidden');
      await photo('grid');
      await moment('__g.game.race.elapsed>2.5', 1);
      await photo('pack');
      await moment('__g.game.race.elapsed>8 && __g.game.race.rank===4', 10);
      await photo('pass');
      await moment('__g.game.race.checks[__g.game.race.next]-__g.game.race.course.progress<65', 12);
      await photo('gate');
      await evaluate("__g.event('circuit-04');__g.auto(true)");
      await ready();
      await moment(`(()=>{const r=__g.game.race;if(r.elapsed<8)return false;
        const pack=r.ai.filter(d=>d.meters-r.auto.meters>6 && d.meters-r.auto.meters<32);
        return pack.some(a=>pack.some(b=>a!==b && Math.abs(a.meters-b.meters)<3.1 && Math.abs(a.lane-b.lane)>2.1));})()`,3);
      await photo('street_pack');
    }
    for (const [id, opening, peak, rate] of [
      [
        'plane',
        'r.elapsed>1',
        'r.elapsed>12 && r.rival-r.course.progress>33 && r.rival-r.course.progress<39',
        6,
      ],
      [
        'lava',
        'r.elapsed>2',
        'r.barrier>=3 && r.closures[r.barrier]-r.course.progress<39 && r.closures[r.barrier]-r.course.progress>30',
        10,
      ],
      [
        'horses',
        'r.elapsed>1',
        'r.course.progress>r.course.length*.945 && r.rival-r.course.progress<26 && r.rival-r.course.progress>10',
        38,
      ],
      ['sunset', 'r.elapsed>2', 'r.course.progress>r.course.length*.93', 45],
      ['storm', 'r.elapsed>1', 'r.course.progress>r.course.length*.89', 40],
      ['aurora', 'r.elapsed>.15', 'r.brightness>.96 && r.elapsed>24', 12],
    ]) {
      if (only && !only.includes(id)) continue;
      await evaluate(`__g.event('${id}');__g.auto(true);__g.measureRate(1)`);
      await ready();
      const predicate = (e) => `(()=>{const r=__g.game.race;return r.phase==='running' && (${e})})()`;
      await moment(predicate(opening), 2);
      await photo(id + '_opening');
      if (id === 'lava') {
        await moment(predicate('r.barrier>=3 && r.closures[r.barrier]-r.course.progress<111'),15);
        await send('Input.dispatchKeyEvent',{type:'keyDown',code:'KeyS',key:'s'});
        await evaluate('__g.auto(false)');
        await wait('__g.vehicle().speed<1 || __g.game.race.phase==="result"');
        await send('Input.dispatchKeyEvent',{type:'keyUp',code:'KeyS',key:'s'});
        await moment(predicate('r.lavaFill>.97'),1);
      } else {
        await moment(predicate(peak), rate);
      }
      await photo(id + '_peak');
    }
    if (!only || only.some((s) => ['spring', 'relic'].includes(s))) {
      await evaluate('__g.game.leave();__g.auto(false);__g.measureRate(1)');
      for (const [name, id, distance, bearing] of [
        ['relic', 'relic-selatangar', width < height ? 11 : 7.2, 352],
        ['spring', 'kualaug', width < height ? 12.7 : 8.0, 55],
      ]) {
        if (only && !only.includes(name)) continue;
        const s = sites.find((s) => s.id === id),
          [x, y] = project(s.lat, s.lon);
        const a = (bearing * Math.PI) / 180;
        const [lat, lon] = unproject(x - distance * Math.sin(a), y - distance * Math.cos(a));
        await evaluate(
          `__g.game.progress.discoveries=__g.game.progress.discoveries.filter(v=>v!=='${id}');__g.teleport(${lat},${lon},${bearing + convergence(lon)})`,
        );
        await ready();
        await wait(`__g.game.progress.discoveries.includes('${id}')`);
        await evaluate(
          `__g.view('photo',${name === 'spring' ? 2.9 : 2.15},${bearing + convergence(lon)},0,${name === 'spring' ? -15 : -7})`,
        );
        await photo(name);
      }
    }
  });
}
