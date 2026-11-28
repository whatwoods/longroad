import fs from 'node:fs/promises';
import { withBrowser } from './cdp.mjs';
import content from '../src/generated/events.js';

const output = process.env.M3_DRIVE_OUTPUT || 'data-raw/m3-world-check.json';
const resume = process.argv.includes('--resume');
const rows = resume ? JSON.parse(await fs.readFile(output, 'utf8')) : [];
const ids = process.argv.slice(2).filter((id) => id !== '--resume');
const selected = content.events.filter(
  (e) => (!ids.length || ids.includes(e.id)) && !rows.some((r) => r.id === e.id && r.phase === 'result'),
);

await withBrowser(async ({ send, evaluate }) => {
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 320,
    height: 180,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await send('Page.navigate', {
    url: (process.env.M3_RUN_PAGE || 'http://127.0.0.1:' + (process.env.LONGROAD_PORT || '5351') + '/dist/index.html') + '?quality=high&event=road-01&auto',
  });
  await evaluate('(async()=>{while(!window.__g)await new Promise(r=>setTimeout(r,30))})()');
  if (await evaluate('__g.stats().quality') !== 'high') throw Error('赛事精致档未生效');
  for (const event of selected) {
    const row = await evaluate(
      `(async()=>{
      __g.auto(true);__g.event(${JSON.stringify(event.id)});__g.measureRate(120);
      while(__g.stats().teleportReadyMs==null)await new Promise(requestAnimationFrame);
      const r=__g.game.race,start=r.course.progress,programs=window.__linkedProgramCount?.() ?? __g.stats().programs;
      let peak=0,last=start,stopped=0,maxFrame=0,minFrame=1e5,frames=0;
      while(r.phase!=='result' && stopped<25 && r.elapsed<r.limit*2+.1){
        const t=r.elapsed;
        await new Promise(requestAnimationFrame);
        const s=__g.stats();peak=Math.max(peak,s.heapBytes);frames++;
        maxFrame=Math.max(maxFrame,s.frameMs);minFrame=Math.min(minFrame,s.frameMs);
        if(r.course.progress<last+.1&&r.phase==='running')stopped+=r.elapsed-t;else stopped=0;
        last=r.course.progress;
      }
      const out={id:r.event.id,phase:r.phase,win:r.success,rank:r.rank,time:r.elapsed,meters:r.course.progress,length:r.course.length,
        next:r.next,gates:r.checks.length,stopped,blocked:r.auto.blocked,peak,programDelta:(window.__linkedProgramCount?.() ?? __g.stats().programs)-programs,frames,maxFrame,minFrame};
      __g.game.leave();return out;
    })()`,
      600000,
    );
    rows.push(row);
    console.log(row.id, row.phase, row.win, row.rank, Math.round(row.meters), row.blocked);
    await fs.writeFile(output, JSON.stringify(rows, null, 2));
  }
});
if (rows.some((r) => r.phase !== 'result' || r.programDelta || r.peak > 200000000)) process.exitCode = 1;
