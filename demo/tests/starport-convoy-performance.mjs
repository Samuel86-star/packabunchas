import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {LEVELS} from '../starport-convoy/levels.js';
import {initialTracks,applyStroke} from '../starport-convoy/model.js';
const base=process.env.CONVOY_URL||'http://127.0.0.1:8777/demo/validation/starport-convoy-web/';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
 const client=await page.context().newCDPSession(page);
 await client.send('Network.enable');await client.send('Network.setCacheDisabled',{cacheDisabled:true});
 await client.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1.5*1024*1024/8,uploadThroughput:750*1024/8});
 await client.send('Emulation.setCPUThrottlingRate',{rate:4});
 await page.addInitScript(()=>{window.longTasks=[];new PerformanceObserver(list=>window.longTasks.push(...list.getEntries().map(e=>e.duration))).observe({type:'longtask',buffered:true});});
 await page.goto(base+'?test=performance');await page.waitForFunction(()=>window.render_game_to_text && document.getElementById('boot-status').hidden);await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(400);
 const loading=await page.evaluate(()=>({readyMs:performance.now(),transferredBytes:performance.getEntriesByType('resource').reduce((n,e)=>n+e.transferSize,0),longTasks:window.longTasks}));
 // Isolated test fixture; the production save key is never accessed.
 const level=LEVELS[23];let tracks=initialTracks(level);for(const path of level.solution)tracks=applyStroke(level,tracks,path).tracks;
 await page.addInitScript(({tracks})=>localStorage.setItem('packabunchas-starport-convoy:1:test:performance',JSON.stringify({version:1,current:24,completed:[],boards:{24:{tracks,history:[]}}})),{tracks});
 await client.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 await page.goto(base+'?test=performance&level=24');await page.waitForFunction(()=>window.render_game_to_text && document.getElementById('boot-status').hidden);await page.waitForTimeout(350);await page.locator('#run').click();
 const rendering=await page.evaluate(()=>new Promise(resolve=>{const samples=[];let last=performance.now();function frame(now){samples.push(now-last);last=now;if(samples.length<240)requestAnimationFrame(frame);else{samples.sort((a,b)=>a-b);resolve({frames:samples.length,p95FrameMs:samples[Math.floor(samples.length*.95)],worstFrameMs:samples.at(-1)});}}requestAnimationFrame(frame);}));
 await page.evaluate(()=>advanceTime(60000));assert.equal(await page.evaluate(()=>JSON.parse(render_game_to_text()).mode),'success');
 console.log(JSON.stringify({environment:'Headless Chromium, 390x844 at DPR2; 4x CPU throttle; cold load 1.5 Mbps + 150 ms latency; not a physical mobile measurement',loading,rendering},null,2));
}finally{await browser.close();}
