import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PACKING_CAMPAIGN as catalog} from '../packing-campaign.js';
import {PACKING_SAVE_KEY,PACKING_RULES_VERSION} from '../packing-storage.js';
import {newAttempt} from '../core.js';
import {freshSave} from '../storage.js';
const cpuRate=Number(process.env.PACKING_CPU_RATE??4);
const browser=await chromium.launch({headless:true}),out=process.env.PACKING_PERFORMANCE_OUT??'/tmp/packing-performance';await fs.mkdir(out,{recursive:true});
try{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`)});
 const save=freshSave(catalog);save.current=newAttempt(catalog.levels[36]);save.cleared=Object.fromEntries(catalog.levels.slice(0,36).map(l=>[l.id,true]));save.sound=false;save.music=false;save.packing={rulesVersion:PACKING_RULES_VERSION,sourceNamespace:'packing',pages:{},teachingSeen:{37:true},slowIndependent:{}};
 await page.addInitScript(({key,save})=>{
  localStorage.setItem(key,JSON.stringify(save));window.packingPerf={paints:0,frames:[],images:[]};const clear=CanvasRenderingContext2D.prototype.clearRect;CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.id==='canvas')window.packingPerf.paints++;return clear.apply(this,args);};
  const raf=window.requestAnimationFrame;window.requestAnimationFrame=fn=>raf(time=>{const before=window.packingPerf.paints,start=performance.now();fn(time);if(window.packingPerf.paints>before)window.packingPerf.frames.push({time,cost:performance.now()-start});});
  const src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');Object.defineProperty(HTMLImageElement.prototype,'src',{...src,set(url){window.packingPerf.images.push(String(url));src.set.call(this,url);}});
 },{key:PACKING_SAVE_KEY,save});
 const client=await context.newCDPSession(page);await client.send('Emulation.setCPUThrottlingRate',{rate:cpuRate});
 await page.goto((process.env.GAME_BASE_URL??'http://127.0.0.1:8779')+'/demo/');
 const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
 const ready=()=>page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');
 await ready();await page.locator('#control-home-continue').click();await ready();await page.waitForTimeout(800);
 async function tap(id){const s=await state(),b=s.buttons.find(b=>b.id===id&&!b.disabled);assert(b,id);const v=s.viewport;await page.touchscreen.tap(v.offsetX+(b.x+b.w/2)*v.scale,v.offsetY+(b.y+b.h/2)*v.scale);await ready();await page.waitForTimeout(50);}
 const initial=await state();const resident=initial.resources.residentCount,rgba=initial.resources.decodedRGBABytes,imageRequests=await page.evaluate(()=>packingPerf.images.length);await page.evaluate(()=>packingPerf.frames=[]);
 for(let i=0;i<8;i++){await tap('turn-0');await page.waitForTimeout(620);assert.equal((await state()).cabinMotion,null);}
 assert.equal(await page.evaluate(()=>packingPerf.images.length),imageRequests,'turns never re-decode image assets');assert.equal((await state()).resources.residentCount,resident);assert.equal((await state()).resources.decodedRGBABytes,rgba);
 await page.waitForTimeout(400);const frames=await page.evaluate(()=>packingPerf.frames);assert(frames.length>100);const costs=frames.map(f=>f.cost).sort((a,b)=>a-b),intervals=frames.slice(1).map((f,i)=>f.time-frames[i].time).sort((a,b)=>a-b),q=(a,p)=>a[Math.floor((a.length-1)*p)];
 await tap('menu');await page.waitForTimeout(350);const modalCount=await page.evaluate(()=>packingPerf.paints);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>packingPerf.paints),modalCount,'modal stops painting');await tap('modal-motion');assert.equal((await state()).modal,'menu');await tap('modal-resume');await page.waitForTimeout(400);assert.equal((await state()).ambient.reduced,true);await page.waitForFunction(()=>!JSON.parse(render_game_to_text()).notice);const reducedCount=await page.evaluate(()=>packingPerf.paints);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>packingPerf.paints),reducedCount,'reduced motion stops idle painting');
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));const hiddenCount=await page.evaluate(()=>packingPerf.paints);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>packingPerf.paints),hiddenCount);assert.equal((await state()).resources.residentCount,0,'background releases resident image references');await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await ready();await page.waitForTimeout(150);assert.equal((await state()).resources.residentCount,resident);assert.equal((await state()).level.id,37);
 assert.deepEqual(errors,[]);const pixels=await page.locator('canvas').evaluate(c=>c.width*c.height);assert.equal(pixels,390*844*4);await page.screenshot({path:out+'/resumed.png'});
 const report={host:`headless Chromium, 390x844, requested DPR3 capped2, CPU throttle ${cpuRate}x; not a physical device`,frames:frames.length,frameCostMs:{p50:q(costs,.5),p95:q(costs,.95),max:costs.at(-1)},frameIntervalMs:{p50:q(intervals,.5),p95:q(intervals,.95),max:intervals.at(-1)},turns:8,assetRequestsDuringTurns:0,residentImages:resident,decodedRGBABytes:rgba,canvasPixels:pixels,modalStopped:true,reducedStopped:true,backgroundStoppedAndReleased:true,errors};await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
