import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {withBrowser} from './cdp.mjs';

const url = new URL('/dist/index.html?quality=high',
  'http://' + (process.env.LONGROAD_HOST || '127.0.0.1') + ':' + (process.env.LONGROAD_PORT || 5354));
await withBrowser(async ({send, evaluate, errors}) => {
  const frame = 'new Promise(requestAnimationFrame)';
  async function park(at, camera) {
    await evaluate(`(async()=>{
      __g.teleport(...${JSON.stringify(at)});
      while(__g.stats().teleportReadyMs==null) await ${frame};
      __g.view(...${JSON.stringify(camera)});
      await ${frame}; await ${frame};
    })()`);
  }
  await send('Page.enable');
  await send('Page.navigate', { url: url.href });
  await evaluate(`(async()=>{
    while(!window.__g) await ${frame};
    __g.game.progress.intro=5;
    __g.game.progress.discoveries.push('reynisfjara','reynisdrangar');
    __g.setWeather('cloudy'); __g.setTime(14);
  })()`);
  if (!process.argv.includes('--measure')) {
    for (const [name,width,height,at,camera] of [
      ['landscape',844,390,[63.40255,-19.0452,142],['photo',5.2,142,8.3,-12]],
      ['portrait',390,844,[63.40255,-19.0452,142],['photo',5.2,142,8.3,-12]],
      ['side',844,390,[63.40238,-19.0451,112],['photo',1.55,120,-2,1,-10]],
    ]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
      await park(at,camera);
      const {data}=await send('Page.captureScreenshot',{format:'jpeg',quality:96});
      await writeFile('shots/m5b_'+name+'.jpg',Buffer.from(data,'base64'));
      console.log(name,await evaluate('({altitude:__g.stats().altitude,speed:__g.stats().speedKmh})'));
    }
    assert.deepEqual(errors, []);
    return;
  }
  await send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
  await park([63.40399,-19.04457,155],['photo',4.8,155,9,-10]);
  const result=await evaluate(`(async()=>{
    const gl=document.querySelector('#world').getContext('webgl2');
    const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    if (!/Apple M3/i.test(gpu)||!/Metal/i.test(gpu)) throw Error(gpu);
    const frames=[];
    let last=await ${frame};
    for (let i=0;i<5400;i++) {
      const now=await ${frame};
      frames.push(now-last); last=now;
    }
    frames.sort((a,b)=>a-b);
    return {gpu,quality:__g.stats().quality,viewport:[innerWidth,innerHeight],frames:frames.length,
      median:(frames[2699]+frames[2700])/2,p95:frames[5129],max:frames[5399]};
  })()`,160000);
  await writeFile('data-raw/m5b-parking.json',JSON.stringify(result,null,2));
  assert.deepEqual(errors, []);
  assert.ok(result.quality==='high' && result.median<=16.7+1e-6 && result.max<=20+1e-6,JSON.stringify(result));
});
