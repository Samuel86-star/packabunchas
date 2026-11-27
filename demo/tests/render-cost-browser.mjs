// Real RAF, isolated saves. CPU/Canvas API timings are not device energy or GPU measurements.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt} from '../core.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
const base=process.env.GAME_URL??'http://127.0.0.1:8769',out=process.env.PROFILE_OUTPUT??'/tmp/render-cost';
const duration=Number(process.env.SAMPLE_MS??12000);
assert(duration>=1000);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[];
try{for(const native of [false,true]){
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,reducedMotion:'no-preference'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const save=freshSave(catalog);save.music=save.sound=false;
 for(let id=1;id<48;id++)save.cleared[id]=true;save.current=newAttempt(catalog.levels[47]);
 await page.addInitScript(({save,key})=>{
  localStorage.setItem(key,JSON.stringify(save));
  window.costAudit={active:false,frames:[],drawMs:[],linear:0,radial:0,gradientMs:0,geometryCalls:0,geometryMs:0,contentCalls:0,contentMs:0};
  const stringify=JSON.stringify,raf=requestAnimationFrame,proto=CanvasRenderingContext2D.prototype,clear=proto.clearRect;
  let painted=false;
  JSON.stringify=function(value,...rest){
   if(!costAudit.active)return stringify.call(this,value,...rest);
   const kind=Array.isArray(value)&&Array.isArray(value[0])&&value[1]?.logicalHeight?'geometry':Array.isArray(value)&&value[0]?.id&&value[0]?.action&&!('x' in value[0])?'content':null;
   if(!kind)return stringify.call(this,value,...rest);
   const start=performance.now(),result=stringify.call(this,value,...rest);
   costAudit[kind+'Ms']+=performance.now()-start;costAudit[kind+'Calls']++;return result;
  };
  for(const [name,key]of [['createLinearGradient','linear'],['createRadialGradient','radial']]){
   const original=proto[name];proto[name]=function(...args){
    if(!costAudit.active)return original.apply(this,args);
    const start=performance.now(),result=original.apply(this,args);
    costAudit[key]++;costAudit.gradientMs+=performance.now()-start;return result;
   };
  }
  proto.clearRect=function(...args){if(costAudit.active&&this.canvas.id==='canvas'){painted=true;costAudit.frames.push(performance.now());}return clear.apply(this,args);};
  window.requestAnimationFrame=fn=>raf(t=>{painted=false;const start=performance.now();fn(t);if(costAudit.active&&painted)costAudit.drawMs.push(performance.now()-start);});
 },{save,key:native?'packabunchas.rescue.wechat.v1':SAVE_KEY});
 const cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');
 await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/'));
 await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');
 async function tap(id){
  await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id&&!b.disabled),id);
  const p=await page.evaluate(id=>{const s=JSON.parse(render_game_to_text()),b=s.buttons.find(b=>b.id===id),v=typeof wechatViewport==='function'?wechatViewport():s.viewport;return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);
  await page.mouse.click(p.x,p.y);await page.waitForTimeout(200);
 }
 const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
 async function sample(scene,phase,ms){
  await page.waitForTimeout(1100);
  const state=await page.evaluate(()=>JSON.parse(render_game_to_text()));
  assert.equal(state.mode,scene);assert.equal(state.ambient.active,phase==='normal');
  const before=await metrics();
  await page.evaluate(()=>{for(const key of Object.keys(costAudit))costAudit[key]=Array.isArray(costAudit[key])?[]:0;costAudit.active=true;});
  await page.waitForTimeout(ms);
  const audit=await page.evaluate(()=>{costAudit.active=false;return costAudit;}),after=await metrics();
  const sorted=audit.drawMs.toSorted((a,b)=>a-b),intervals=audit.frames.slice(1).map((t,i)=>t-audit.frames[i]).sort((a,b)=>a-b);
  const result={host:native?'wechat-browser-adapter':'web',scene,phase,sampleMs:ms,frames:audit.frames.length,
   fps:audit.frames.length>1?(audit.frames.length-1)*1000/(audit.frames.at(-1)-audit.frames[0]):0,
   frameP95:intervals[Math.floor((intervals.length-1)*.95)]??0,drawP95:sorted[Math.floor((sorted.length-1)*.95)]??0,
   mainThreadMsPerSecond:(after.TaskDuration-before.TaskDuration)*1e6/ms,
   linear:audit.linear,radial:audit.radial,gradientMs:audit.gradientMs,
   geometryCalls:audit.geometryCalls,geometryMs:audit.geometryMs,contentCalls:audit.contentCalls,contentMs:audit.contentMs};
  if(phase==='normal')assert(audit.frames.length>1);else assert.equal(audit.frames.length,0,scene+' '+phase+' stops idle painting');
  if(!native&&phase==='normal')assert.equal(audit.geometryCalls,audit.frames.length,'instrumentation sees each control sync');
  assert.deepEqual(errors,[]);results.push(result);console.log(JSON.stringify(result));
  await fs.writeFile(out+'/report.json',JSON.stringify({browser:browser.version(),viewport:'390x844 DPR2',duration,results,errors},null,2));
 }
 for(const scene of ['home','chapter','friends','album','postcard','play']){
  if(scene==='chapter')await tap('home-route');
  if(scene==='friends'){await tap('page-home');await tap('home-friends');}
  if(scene==='album'){await tap('page-home');await tap('home-album');}
  if(scene==='postcard')await tap('album-card-1');
  if(scene==='play'){await tap('page-home');await tap('home-continue');}
  await sample(scene,'normal',duration);
  await tap('menu');await sample(scene,'modal',1000);
  await tap('modal-motion');await tap(scene==='play'?'modal-resume':'modal-dismiss');await sample(scene,'reduced',1000);
  await tap('menu');await tap('modal-motion');await tap(scene==='play'?'modal-resume':'modal-dismiss');
 }
 await context.close();
}}finally{await browser.close();}
