// Real production DOM controls; independent browser storage per case. No answer
// fixture or solver prewarm is injected. Node creates legal rule-state edits only.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {PACKING_CAMPAIGN as catalog} from '../packing-campaign.js';
import {PACKING_SAVE_KEY,PACKING_RULES_VERSION} from '../packing-storage.js';
import {freshSave} from '../storage.js';
import {newAttempt,move,rotate,turnCabin,holdCabin,snapshot} from '../core.js';
import {disturb} from './packing-hint-performance.mjs';
const focus=[40,44,47,50,53,54,56,57,59,60],cpuRate=Number(process.env.PACKING_CPU_RATE??4),out=process.env.PACKING_HINT_BROWSER_OUT??'/tmp/packing-hint-browser',base=process.env.GAME_BASE_URL??'http://127.0.0.1:8779';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true}),cases=[],errors=[];
function saveFor(id,disturbed,reducedMotion){const level=catalog.levels[id-1],save=freshSave(catalog);save.current=newAttempt(level);if(disturbed)disturb(level,save.current);save.cleared=Object.fromEntries(catalog.levels.filter(l=>l.id<id).map(l=>[l.id,true]));save.sound=false;save.music=false;save.reducedMotion=reducedMotion;save.packing={rulesVersion:PACKING_RULES_VERSION,sourceNamespace:'packing',pages:{},teachingSeen:Object.fromEntries(catalog.levels.map(l=>[l.id,true])),slowIndependent:{}};return save;}
async function open(id,disturbed,width=390,height=844,reducedMotion=true){
 const save=saveFor(id,disturbed,reducedMotion),context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
 await page.addInitScript(({key,save})=>{
  localStorage.setItem(key,JSON.stringify(save));
  window.hintProbe={active:false,longTasks:[],timerTurns:[],beats:[],supported:PerformanceObserver.supportedEntryTypes.includes('longtask')};
  if(hintProbe.supported)new PerformanceObserver(list=>{for(const e of list.getEntries())hintProbe.longTasks.push({start:e.startTime,ms:e.duration});}).observe({type:'longtask',buffered:true});
  // Promise continuations queued by resolving a yield timer run before this
  // measurement microtask. Includes other timer work, so this is an upper-bound
  // host task diagnostic, not exclusive solver CPU accounting.
  const timeout=window.setTimeout.bind(window);window.setTimeout=(fn,ms,...args)=>timeout(()=>{const start=performance.now();if(typeof fn==='function')fn(...args);else Function(String(fn))();queueMicrotask(()=>{if(hintProbe.active)hintProbe.timerTurns.push(performance.now()-start);});},ms);
  setInterval(()=>{if(hintProbe.active)hintProbe.beats.push(performance.now());},1);
 },{key:PACKING_SAVE_KEY,save});
 const cd=await context.newCDPSession(page);await cd.send('Emulation.setCPUThrottlingRate',{rate:cpuRate});
 await page.goto(base+'/demo/');await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');
 await page.locator('#control-home-continue').click();await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode==='play'&&JSON.parse(render_game_to_text()).resources.phase==='ready');
 assert.equal((await page.evaluate(()=>JSON.parse(render_game_to_text()))).ambient.reduced,reducedMotion,'runtime motion preference matches scenario');
 return {page,context,save};
}
const state=page=>page.evaluate(()=>JSON.parse(render_game_to_text()));
async function request(page,cancel=null,delayMs=0){
 await page.locator('#control-hint').click();assert.equal((await state(page)).assisted,false);
 await page.locator('#control-hint-next').click();assert.equal((await state(page)).packing.guidance.layer,'relation');
 await page.evaluate(({cancel,delayMs})=>{
  const probe=window.hintProbe;probe.active=true;probe.start=performance.now();probe.beats=[probe.start];probe.timerTurns=[];probe.result=null;
  document.querySelector('#control-hint-next').click();probe.requestAmbient=JSON.parse(render_game_to_text()).ambient;
  if(cancel){const interrupt=()=>{probe.loadingAtCancel=!!JSON.parse(render_game_to_text()).packing.guidance?.loading;const button=document.querySelector('#control-'+cancel);if(!button)throw Error('missing cancel control '+cancel);button.click();probe.cancelledAt=performance.now();};if(delayMs)setTimeout(interrupt,delayMs);else interrupt();}
  const watch=()=>{const s=JSON.parse(render_game_to_text());if(!s.packing.guidance?.loading){probe.end=performance.now();probe.result={target:s.packing.guidance?.target??null,assisted:s.assisted,notice:s.notice,guidance:s.packing.guidance,modal:s.modal,revision:s.packing.revision,ambient:s.ambient};probe.active=false;}else setTimeout(watch,1);};setTimeout(watch,0);
 },{cancel,delayMs});
 await page.waitForFunction(()=>window.hintProbe.result!==null);await page.waitForTimeout(60);
 return page.evaluate(()=>{const p=window.hintProbe,gaps=p.beats.slice(1).map((v,i)=>v-p.beats[i]);gaps.push(p.end-p.beats.at(-1));return {requestAmbient:p.requestAmbient,wallMs:p.end-p.start,maxTimerTurnMs:Math.max(0,...p.timerTurns),maxHeartbeatGapMs:Math.max(0,...gaps),heartbeats:p.beats.length-1,loadingAtCancel:p.loadingAtCancel,loadingCancelledAfterMs:p.cancelledAt-p.start,longTaskSupported:p.supported,longTasks:p.longTasks.filter(t=>t.start<p.end&&t.start+t.ms>p.start),...p.result};});
}
function validateTarget(id,a,target){const level=catalog.levels[id-1],copy=structuredClone(a);const ok=target.type==='placement'?move(level,copy,target.id,target.pose):target.type==='rotate'?rotate(level,copy,target.id):target.type==='return'?move(level,copy,target.id,null):target.type==='cabin'?turnCabin(level,copy,target.index):target.type==='lock'?holdCabin(level,copy,target.index):false;assert(ok,`P${id} returned target is executable`);}
try{
 for(const disturbed of [false,true])for(const id of focus){
  const {page,context,save}=await open(id,disturbed);try{const before=await state(page),result=await request(page);if(result.target)validateTarget(id,save.current,result.target);const after=await state(page);assert.deepEqual(after.pieces.map(p=>[p.id,p.placed,p.rotation]),before.pieces.map(p=>[p.id,p.placed,p.rotation]),'request changes no board pieces');assert.equal(after.undoCount,before.undoCount);cases.push({id,scenario:disturbed?'disturbed':'initial',reducedMotion:true,width:390,height:844,...result});if(id===59)await page.screenshot({path:`${out}/390-p59-${disturbed?'disturbed':'initial'}.png`});}finally{await context.close();}
 }
 // DOM clicks in the same browser task test the cancellation boundary before
 // computation is resumed. These do not call internal controller APIs.
 for(const delayMs of [0,8])for(const cancel of ['hint-collapse','menu','undo']){const {page,context}=await open(59,true);try{const result=await request(page,cancel,delayMs);assert.equal(result.loadingAtCancel,true,'cancellation must interrupt a pending request');assert.equal(result.assisted,false);assert.equal(result.target,null);const later=await state(page);assert.equal(later.assisted,false);assert.equal(later.packing.guidance?.target??null,null);cases.push({id:59,scenario:'cancel-'+cancel+'-'+delayMs+'ms',reducedMotion:true,width:390,height:844,...result});}finally{await context.close();}}
 {const {page,context}=await open(59,false,320,568);try{const result=await request(page);cases.push({id:59,scenario:'small',reducedMotion:true,width:320,height:568,...result});await page.screenshot({path:out+'/320-p59.png'});}finally{await context.close();}}
 // Keep normal-animation cases separate: host longtasks here include painting,
 // so they cannot establish a solver regression without task attribution.
 for(const [id,width,height] of [...focus.map(id=>[id,390,844]),[59,320,568]]){const {page,context,save}=await open(id,false,width,height,false);try{const before=await state(page),result=await request(page);if(!result.target)console.error(JSON.stringify({failure:'normal-motion hint unavailable',id,width,...result}));if(result.target)validateTarget(id,save.current,result.target);const after=await state(page);assert.equal(result.requestAmbient.active,false,'hint computation suspends ambient rendering');assert.equal(result.requestAmbient.reduced,false,'hint computation never changes the motion preference');assert.equal(after.ambient.active,true,'ambient rendering resumes after hint settlement');assert.equal(after.ambient.reduced,false);assert.deepEqual(after.pieces.map(p=>[p.id,p.placed,p.rotation]),before.pieces.map(p=>[p.id,p.placed,p.rotation]));assert.equal(after.undoCount,before.undoCount);cases.push({id,scenario:'normal-motion',reducedMotion:false,width,height,...result});if(id===59)await page.screenshot({path:`${out}/${width}-p59-normal-motion.png`});}finally{await context.close();}}
 const requests=cases.filter(c=>!c.scenario.startsWith('cancel-'));
 const summarize=rows=>{const times=rows.map(c=>c.wallMs).sort((a,b)=>a-b);return {requests:rows.length,ready:rows.filter(c=>c.target).length,wallMs:{p95:times.length>=20?times[Math.floor((times.length-1)*.95)]:null,max:times.at(-1)},maxTimerTurnMs:Math.max(...rows.map(c=>c.maxTimerTurnMs)),maxHeartbeatGapMs:Math.max(...rows.map(c=>c.maxHeartbeatGapMs)),longTasks:rows.flatMap(c=>c.longTasks)};};
 const summary={requests:requests.length,ready:requests.filter(c=>c.target).length,cancellations:6,reducedMotion:summarize(requests.filter(c=>c.reducedMotion)),normalMotion:summarize(requests.filter(c=>!c.reducedMotion)),errors};
 const sourceHashes=Object.fromEntries(await Promise.all(['core.js','linked-hint.js','packing-guidance.js','controller.js'].map(async name=>[name,createHash('sha256').update(await fs.readFile(new URL('../'+name,import.meta.url))).digest('hex')])));
 await fs.writeFile(out+'/report.json',JSON.stringify({sourceHashes,host:`Headless Chromium ${cpuRate}x CPU; fresh browser context/module caches for each case; 390x844 and 320x568; reduced motion ON for 21 isolated hint requests and 6 cancellations, OFF for ten focus puzzles at 390x844 plus P59 at 320x568; not physical WeChat`,measurement:'wall from real third-layer DOM click until observable result, heartbeat timer gap, timer callback plus first microtask continuation; longtask is host browser diagnostic and not exclusive solver attribution',cases,summary},null,2));console.log(JSON.stringify(summary));
 assert.deepEqual(errors,[]);assert.equal(summary.ready,requests.length,'every requested state must produce an executable target');assert(summary.normalMotion.wallMs.max<2100,'normal-motion requests stay within the 2000 ms search wall budget plus 100 ms display observation allowance');assert(summary.reducedMotion.wallMs.p95<1000,'4x CPU reduced-motion request wall p95 < 1000 ms');assert.equal(summary.reducedMotion.longTasks.length,0,'no observed >= 50 ms host long task overlapping isolated hint request');
}finally{await browser.close();}
