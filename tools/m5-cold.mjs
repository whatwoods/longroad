import { withBrowser } from './cdp.mjs';
const url = 'http://' + (process.env.LONGROAD_HOST || '127.0.0.1') + ':' + (process.env.LONGROAD_PORT || 5354) + '/dist/index.html';
for (const quality of process.argv.slice(2)) {
  await withBrowser(async ({ send, evaluate }) => {
    await send('Emulation.setDeviceMetricsOverride', {width:390,height:844,deviceScaleFactor:2,mobile:true});
    await send('Emulation.setCPUThrottlingRate', {rate:4});
    await send('Network.enable');
    await send('Network.setCacheDisabled', {cacheDisabled:true});
    await send('Page.navigate', {url:url+'?quality='+encodeURIComponent(quality)});
    const data = await evaluate(`(async()=>{
      while (!window.__g) await new Promise(r=>setTimeout(r,40));
      const s=__g.stats(), gl=document.querySelector('#world').getContext('webgl2');
      const info=gl.getExtension('WEBGL_debug_renderer_info');
      return {quality:s.quality, renderer:gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
        paint:performance.getEntriesByType('paint').map(p=>[p.name,p.startTime]), timings:s.timings};
    })()`, 120000);
    console.log(JSON.stringify(data));
  });
}
