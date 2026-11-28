import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {withBrowser} from './cdp.mjs';

await withBrowser(async({send,evaluate}) => {
  const probe = await evaluate(`(() => {
    const gl=document.createElement('canvas').getContext('webgl2');
    if (!gl) return 'WebGL 2 不可用';
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const name=gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  })()`);
  assert.ok(/Apple M3/i.test(probe) && /Metal/i.test(probe), '需要本机 Apple M3 Metal，当前为 '+probe);
  await send('Emulation.setDeviceMetricsOverride',{width:720,height:405,deviceScaleFactor:1,mobile:true});
  await send('Page.navigate',{url:'http://127.0.0.1:'+(process.env.LONGROAD_PORT || 5354)+'/dist/index.html?event=road-01&auto&quality=high'});
  const result=await evaluate(`(async()=>{
    const frame=()=>new Promise(requestAnimationFrame);
    while (!window.__g || __g.game.race?.phase!=='running') await frame();
    const cars=__g.game.race.ai.length+1, quality=__g.stats().quality;
    const samples=[];
    let last=await frame();
    for (let i=0;i<5401;i++) {
      const now=await frame();samples.push(now-last);last=now;
    }
    samples.sort((a,b)=>a-b);
    return {cars,quality,frames:samples.length,median:samples[2700],p95:samples[5130],max:samples[5400],over33:samples.filter(n=>n>33).length};
  })()`,250000);
  assert.equal(result.cars,7);
  assert.equal(result.quality,'high');
  result.renderer=probe;
  await fs.writeFile('data-raw/m5-road01.json',JSON.stringify(result,null,2));
  assert.ok(Math.round(result.median*10)/10<=16.7 && result.over33===0,JSON.stringify(result));
});
