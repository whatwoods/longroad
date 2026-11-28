import fs from 'node:fs/promises';
import { withBrowser } from './cdp.mjs';
import { Roads } from '../src/world/roads.js';
import graph from '../src/generated/roads.js';
import { project, unproject, convergence } from '../src/world/projection.js';
const roads = new Roads();
for (const _ of roads.build(graph)) {}
function street(lat,lon){
  const [x,y]=project(lat,lon);
  let best, distance=Infinity;
  for(const edge of roads.edges){
    if(!edge.street || edge.attr[6]!=='residential')continue;
    for(const s of edge.segs){
      const px=s.x+s.dx*.5,py=s.y+s.dy*.5,d=Math.hypot(px-x,py-y);
      if(d>=distance || s.len<15)continue;
      distance=d;
      const ll=unproject(px,py);
      best=[...ll,Math.atan2(s.dx,s.dy)*180/Math.PI+convergence(ll[1])];
    }
  }
  return best;
}
const scenes=[
  ['reynisfjara',[63.40399,-19.04457,155]],
  ['vik_coast',[63.41277,-19.01101,234]],
  ['reynis_shore',[63.40248,-19.04509,223]],
  ['vik_town',street(63.4194,-19.0118)],
  ['selfoss',street(63.9362,-21.0018)],
  ['akureyri',street(65.6801,-18.0917)],
  ['dyrholaey',[63.4019,-19.1297,156]],
];
await withBrowser(async ({evaluate,send})=>{
  for(const [type,width,height] of [['landscape',844,390],['portrait',390,844]]){
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    await send('Page.navigate',{url:'http://' + (process.env.LONGROAD_HOST || '127.0.0.1') + ':'+(process.env.LONGROAD_PORT||5354)+'/dist/index.html?quality=high'});
    await evaluate('(async()=>{while(!window.__g)await new Promise(r=>setTimeout(r,60));__g.game.progress.intro=5;__g.game.progress.discoveries.push("reynisfjara","vikurfjara","dyrholaey","reynisdrangar");__g.setWeather("cloudy");__g.setTime(14);})()');
    for(const [name,at] of scenes){
      if(type==='portrait' && !['reynisfjara','vik_coast'].includes(name))continue;
      await evaluate('(async()=>{__g.teleport(...'+JSON.stringify(at)+');while(__g.stats().teleportReadyMs==null)await new Promise(r=>setTimeout(r,60));await new Promise(requestAnimationFrame);})()');
      await evaluate(name === 'reynisfjara' ? '__g.view("photo",4.8,155,9,-10)' : '__g.view("chase")');
      await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      const driving = ['vik_coast','vik_town','selfoss','akureyri'].includes(name);
      if (driving) {
        await send('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW'});
        await evaluate('(async()=>{const start=performance.now();while(__g.stats().speedKmh<12 && performance.now()-start<3500)await new Promise(requestAnimationFrame)})()');
      }
      const {data}=await send('Page.captureScreenshot',{format:'jpeg',quality:94});
      if (driving) await send('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW'});
      await fs.writeFile('shots/m5_'+type+'_'+name+'.jpg',Buffer.from(data,'base64'));
      console.log(name,at,await evaluate('({height:__g.stats().altitude,surface:__g.stats().surface,speed:__g.stats().speedKmh})'));
    }
  }
});
