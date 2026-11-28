import assert from 'node:assert/strict';
import fs from 'node:fs';
import {withBrowser} from './cdp.mjs';
import {unproject} from '../src/world/projection.js';
import events from '../src/generated/events.js';
const at=unproject(...events.camps[0].start);
const url='http://' + (process.env.LONGROAD_HOST || '127.0.0.1') + ':'+(process.env.LONGROAD_PORT||5354)+'/dist/index.html?quality=low';
await withBrowser(async({send,evaluate})=>{
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`(() => {
    const get=HTMLCanvasElement.prototype.getContext,seen=new WeakSet();
    window.glCounts={created:0,lost:0,worldLost:0,restored:0};
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      const gl=get.call(this,type,...args);
      if(gl && type==='webgl2' && !seen.has(gl)){
        seen.add(gl);glCounts.created++;
        this.addEventListener('webglcontextlost',()=>{glCounts.lost++;if(this.id==='world')glCounts.worldLost++});
        this.addEventListener('webglcontextrestored',()=>glCounts.restored++);
      }
      return gl;
    };
  })()`});
  const wait=expr=>evaluate('(async()=>{const t=performance.now();while(!('+expr+')){if(performance.now()-t>60000)throw Error('+JSON.stringify(expr)+');await new Promise(r=>setTimeout(r,30))}})()');
  await send('Page.navigate',{url});
  await wait('window.__g');
  await evaluate('__g.game.progress.intro=5;__g.game.progress.owned.push("C");__g.teleport(...'+JSON.stringify(at)+',90)');
  await wait('__g.stats().teleportReadyMs!==null && __g.game.actions.camp()');
  await evaluate('document.querySelector("#pause-button").click()');
  const heap=async()=>{
    await send('HeapProfiler.collectGarbage');
    return {heap:(await send('Runtime.getHeapUsage')).usedSize,counts:await evaluate('glCounts')};
  };
  const before=await heap();
  const click=sel=>evaluate('document.querySelector('+JSON.stringify(sel)+').click()');
  const tile=name=>evaluate('[...document.querySelectorAll(".tiles button")].find(b=>b.textContent.trim()==='+JSON.stringify(name)+').click()');
  for(let i=0;i<100;i++){
    await tile('车库');
    await click('#garage [aria-label="'+(i%2?'上一辆':'下一辆')+'"]');
    await click('#garage .btn.primary');
    await wait('__g.stats().car==="'+(i%2?'D':'C')+'" && !__g.game.busy');
    await click('#garage [aria-label="返回"]');
    await tile('地图');
    await wait('__g.stats().ui==="map"');
    await click('#map .back');
    await tile('手记');
    await click('#journal [aria-label="返回"]');
    await wait('glCounts.lost==='+String(i+1)+' && __g.stats().ui==="pause"');
    if((i+1)%10===0)console.log(i+1,await heap());
  }
  const after=await heap();
  const result={before,after,delta:after.heap-before.heap};
  fs.writeFileSync(process.env.M5_SHELL_OUTPUT || 'data-raw/m5-shell.json',JSON.stringify(result,null,2));
  assert.equal(after.counts.created-before.counts.created,100);
  assert.equal(after.counts.lost-before.counts.lost,100);
  assert.equal(after.counts.worldLost+after.counts.restored,0);
  assert.ok(result.delta<=10e6);
});
