import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {withBrowser} from './cdp.mjs';
import {unproject} from '../src/world/projection.js';
import events from '../src/generated/events.js';

const origin = 'http://' + (process.env.LONGROAD_HOST || '127.0.0.1') + ':' + (process.env.LONGROAD_PORT || 5354);
const url = origin + '/dist/index.html?quality=low';
const result = {};
await withBrowser(async({send,evaluate}) => {
  await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`(() => {
    delete Element.prototype.replaceChildren; delete Array.prototype.flat; delete Promise.prototype.finally;
    Object.defineProperty(window,'indexedDB',{get:()=>undefined});
    Object.defineProperty(navigator,'vibrate',{value:undefined});
    window.notes=[];window.mix=[];window.levels={};window.sliders=[];const frequencies=new WeakSet();
    const waterParams=new WeakMap(),connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(node,...args){
      if(this instanceof BiquadFilterNode && node instanceof GainNode && [780,2800].includes(this.frequency.value))
        waterParams.set(node.gain,this.frequency.value);
      return connect.call(this,node,...args);
    };
    const make=AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator=function(){const osc=make.call(this);frequencies.add(osc.frequency);return osc;};
    const set=AudioParam.prototype.setValueAtTime, target=AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setValueAtTime=function(value,time){if(frequencies.has(this))notes.push(value);return set.call(this,value,time);};
    AudioParam.prototype.setTargetAtTime=function(value,time,constant){if(waterParams.has(this))levels[waterParams.get(this)]=value;
      if(constant===.05 && [0,.156,.27].some(x=>Math.abs(x-value)<1e-7))sliders.push(value);
      if(constant===.18 || constant===1.2 || constant===.05 && Math.abs(value-.156)<.00001)mix.push(value);return target.call(this,value,time,constant);};
  })()`});
  const wait=expr => evaluate('(async()=>{const start=performance.now();while(!('+expr+')){if(performance.now()-start>90000)throw Error('+JSON.stringify(expr)+');await new Promise(r=>setTimeout(r,50));}})()',110000);
  await send('Page.navigate',{url});
  await wait('window.__g');
  await evaluate('document.querySelector("#pause-button").click();[...document.querySelectorAll(".tiles button")].find(b=>b.textContent.trim()==="手记").click();document.querySelector("#journal [aria-label=返回]").click();__g.ui("drive")');
  result.missingApis = await evaluate('({idb:typeof indexedDB,vibrate:typeof navigator.vibrate,ui:__g.stats().ui})');
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:135,y:150,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:135,y:150,button:'left',clickCount:1});
  await wait('mix.some(v=>Math.abs(v-.198)<.00001)');
  await evaluate(`__g.ui('settings');window.sliders=[];
    for (const [key,value] of [['volume',.26],['music',.75],['volume',0],['music',.55],['volume',.65]]) {
      const el=document.querySelector('#setting-'+key);el.value=value;el.dispatchEvent(new Event('input'));
    }
    __g.ui('drive');__g.game.progress.intro=5;`);
  result.sliders=await evaluate('sliders');
  assert.ok(result.sliders.some(v=>Math.abs(v-.156)<1e-6) && result.sliders.includes(.27) && result.sliders.includes(0));
  await evaluate('__g.game.progress.discoveries.push("reynisfjara","reynisdrangar","skogafoss")');
  result.ambience={};
  for (const [site,at] of [
    ['shore',[63.40248,-19.04509]], ['falls',[63.5321,-19.5114]], ['inland',[64.2600,-21.1000]]
  ]) {
    await evaluate('__g.teleport(...'+JSON.stringify(at)+',90)');
    await wait('__g.stats().teleportReadyMs!==null');
    await evaluate('new Promise(r=>setTimeout(r,800))');
    result.ambience[site]=await evaluate('({surf:levels[780],water:levels[2800]})');
  }
  console.log('环境声增益',result.ambience);
  assert.ok(result.ambience.shore.surf>result.ambience.inland.surf && result.ambience.falls.water>result.ambience.inland.water);
  await evaluate('__g.game.progress.intro=5;window.notes.length=0;__g.event("circuit-03");__g.auto(true)');
  await wait('__g.game.race.phase==="running"');
  await evaluate('__g.measureRate(75)');
  await wait('__g.game.race.phase==="result"');
  result.race = await evaluate('({rank:__g.game.race.rank,medal:__g.game.race.medal,notes:notes.filter(v=>[440,880,660,825,740,554,523,659,1047,831,988].includes(v)),normal:mix.find(v=>Math.abs(v-.198)<.00001),ducked:mix.find(v=>Math.abs(v-.198*.501187)<.00001),restored:mix.lastIndexOf(.198)>mix.indexOf(.198*.501187)})');
  assert.equal(result.race.notes.filter(v=>v===440).length,3);
  for (const hz of [880,660,825,740,554,523,1047,831]) assert.ok(result.race.notes.includes(hz), '缺少音符 '+hz);
  assert.ok(result.race.restored && result.race.ducked);
  await evaluate('__g.measureRate(1);__g.auto(false);__g.game.leave();__g.game.progress.owned.push("C");__g.teleport(...'+JSON.stringify(unproject(...events.camps[0].start))+',85)');
  await wait('__g.stats().teleportReadyMs!==null && __g.game.actions.camp()');
  await evaluate('(async()=>{await __g.game.actions.equip("C");__g.game.actions.fit("color",6);__g.game.actions.fit("stripe",2);})()');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'w',code:'KeyW'});
  await wait('__g.stats().speedKmh>13');
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'w',code:'KeyW'});
  const snapshot='(()=>{const p=__g.game.progress,s=__g.stats();return {car:s.car,xp:p.xp,money:p.money,finish:p.finishes["circuit-03"],setup:p.setup.C,lat:s.lat,lon:s.lon}})()';
  // 在游戏的 pagehide 存档之后冻结现场，避免把两次 CDP 调用之间新获得的成就计作丢档。
  await evaluate('window.addEventListener("pagehide",()=>sessionStorage.setItem("m5-unload",localStorage.getItem("iceland.ring.m1")),{once:true})');
  const driving=await evaluate(snapshot);
  await send('Page.reload',{ignoreCache:true});
  await wait('window.__g && __g.stats().car==="C"');
  const before=await evaluate(`(()=>{const s=JSON.parse(sessionStorage.getItem("m5-unload")),p=s.progress;
    return {car:s.car,xp:p.xp,money:p.money,finish:p.finishes["circuit-03"],setup:p.setup.C,lat:s.at[0],lon:s.at[1]};})()`);
  const after=await evaluate(snapshot);
  assert.equal(driving.car,before.car);
  const distance=Math.hypot((before.lat-after.lat)*111200,(before.lon-after.lon)*111200*Math.cos(before.lat*Math.PI/180));
  result.reload={before,after,distance};
  assert.ok(before.xp>0 && before.finish?.medal===3 && before.setup.color===6 && before.setup.stripe===2 && distance<3);
  for (const k of ['car','xp','money','setup','finish']) assert.deepEqual(before[k],after[k]);
  await fs.writeFile('data-raw/m5-runtime.json',JSON.stringify(result,null,2));
});
