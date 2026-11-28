import fs from 'node:fs';
import assert from 'node:assert/strict';
import {withBrowser} from './cdp.mjs';
import {region} from '../src/world/itineraries.js';
import {project,unproject,convergence} from '../src/world/projection.js';
import {Roads} from '../src/world/roads.js';
import {waypoint} from '../src/world/itineraries.js';
import graph from '../src/generated/roads.js';
const roads = new Roads();
for (const _ of roads.build(graph)) {}
const legs = [
  [[63.9971,-22.6237,''],[64.10,-21.85]],
  [[63.4197,-19.0035,'1'],[63.62,-19.99]],
  [[65.68,-18.09,'1'],[65.64,-18.57]],
].map(([point,target])=>{
  const hit=waypoint(roads,point),[lat,lon]=unproject(hit.x,hit.y);
  const [x,y]=project(...target), dir=(x-hit.x)*hit.s.dx+(y-hit.y)*hit.s.dy>0?1:-1;
  return {at:[lat,lon,Math.atan2(dir*hit.s.dx,dir*hit.s.dy)*180/Math.PI+convergence(lon)],target};
});
const url='http://' + (process.env.LONGROAD_HOST || '127.0.0.1') + ':'+(process.env.LONGROAD_PORT||5354)+'/dist/index.html?quality=low';
await withBrowser(async({send,evaluate,sleep})=>{
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Page.navigate',{url});
  await evaluate('(async()=>{while(!window.__g)await new Promise(r=>setTimeout(r,50));__g.game.progress.intro=5;window.lost=0;document.querySelector("#world").addEventListener("webglcontextlost",()=>lost++);})()');
  async function leg(i){
    if(i)await evaluate('__g.teleport(...'+JSON.stringify(legs[i].at)+')');
    await evaluate('(async()=>{while(__g.stats().teleportReadyMs===null)await new Promise(r=>setTimeout(r,30));__g.navigate(...'+JSON.stringify(legs[i].target)+');__g.auto(true)})()');
  }
  await leg(0);
  const start=Date.now(), out=process.env.M5_ENDURANCE_OUTPUT || 'data-raw/m5-endurance.jsonl';
  fs.writeFileSync(out,'');
  for(let minute=0;minute<=30;minute++){
    await sleep(Math.max(0,start+minute*60000-Date.now()));
    const row=await evaluate('(()=>{const s=__g.stats();return {frames:s.frames,km:s.km,lat:s.lat,lon:s.lon,heap:s.heapBytes,draw:s.drawCalls,programs:s.programs,textures:s.textures,lost,remaining:s.routeRemainingKm,speed:s.speedKmh}})()');
    await send('HeapProfiler.collectGarbage');
    const {usedSize}=await send('Runtime.getHeapUsage');
    Object.assign(row,{minute,seconds:(Date.now()-start)/1000,region:region(...project(row.lat,row.lon)),retained:usedSize});
    fs.appendFileSync(out,JSON.stringify(row)+'\n');
    assert.equal(row.lost,0);
    if(minute===10 || minute===20) await leg(minute/10);
  }
});
