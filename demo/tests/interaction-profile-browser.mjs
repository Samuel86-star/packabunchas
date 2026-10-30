// Same isolated input sequence before/after. No per-frame state serialization.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt} from '../core.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
const out=process.env.PROFILE_OUTPUT??'/tmp/interaction-profile',base=process.env.GAME_URL??'http://127.0.0.1:8769',verify=!!process.env.VERIFY_PERFORMANCE;
await fs.mkdir(out,{recursive:true});const browser=await chromium.launch(),results=[];
try{for(const native of [false,true])for(const scene of ['play','chapter']){
 const tag=`${native?'native':'web'}-${scene}`;if(process.env.PROFILE_TAG&&process.env.PROFILE_TAG!==tag)continue;const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const save=freshSave(catalog);save.music=save.sound=false;for(let id=1;id<48;id++)save.cleared[id]=true;save.current=newAttempt(catalog.levels[47]);
 await page.addInitScript(({save,key})=>{
  localStorage.setItem(key,JSON.stringify(save));window.audit={active:false,reads:0,frames:[],costs:[],latency:[],textures:0,rafs:[]};let pending=0,painted=false;
  const rect=Element.prototype.getBoundingClientRect,raf=requestAnimationFrame,clear=CanvasRenderingContext2D.prototype.clearRect,grad=CanvasRenderingContext2D.prototype.createLinearGradient;
  Element.prototype.getBoundingClientRect=function(...a){if(audit.active)audit.reads++;return rect.apply(this,a);};
  CanvasRenderingContext2D.prototype.createLinearGradient=function(...a){if(audit.active)audit.textures++;return grad.apply(this,a);};
  CanvasRenderingContext2D.prototype.clearRect=function(...a){if(audit.active&&this.canvas.id==='canvas'){painted=true;audit.frames.push(performance.now());}return clear.apply(this,a);};
  addEventListener('pointermove',()=>{if(audit.active&&!pending)pending=performance.now();},{capture:true});
  window.requestAnimationFrame=fn=>raf(t=>{const begin=performance.now();painted=false;fn(t);if(audit.active)audit.rafs.push({t,begin,painted});if(audit.active&&painted){audit.costs.push(performance.now()-begin);if(pending){audit.latency.push(performance.now()-pending);pending=0;}}});
 },{save,key:native?'packabunchas.rescue.wechat.v1':SAVE_KEY});
 const cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');
 await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/?preview=interaction-profile'));
 await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');
 async function tap(id){await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id),id);const p=await page.evaluate(id=>{const s=JSON.parse(render_game_to_text()),b=s.buttons.find(b=>b.id===id),v=typeof wechatViewport==='function'?wechatViewport():s.viewport;return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.touchscreen.tap(p.x,p.y);}
 await tap(scene==='play'?'home-continue':'home-route');await page.waitForTimeout(1500);
 const p=await page.evaluate(scene=>{const s=JSON.parse(render_game_to_text()),v=typeof wechatViewport==='function'?wechatViewport():s.viewport,p=s.pieces.find(p=>!p.locked&&!p.placed);return scene==='play'?{x:v.offsetX+(p.view.x+(p.cells[0][0]+.5)*p.view.u)*v.scale,y:v.offsetY+(p.view.y+(p.cells[0][1]+.5)*p.view.u)*v.scale}:{x:v.offsetX+195*v.scale,y:v.offsetY+(s.route.top+s.route.bottom)/2*v.scale};},scene);
 const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,radiusX:2,radiusY:2,force:1,id:1}]});
 await touch('touchStart',p.x,p.y);await touch('touchMove',p.x+8,p.y-12);await page.waitForTimeout(200);
 const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
 const before=await metrics();await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:1000});await cdp.send('Profiler.start');
 await page.evaluate(()=>audit.active=true);
 for(let n=0;n<100;n++){await touch('touchMove',p.x+(scene==='play'?12*Math.sin(n/16):0),p.y-12-40*Math.sin(n/16));await page.waitForTimeout(16);}
 await page.evaluate(()=>audit.active=false);const after=await metrics(),{profile}=await cdp.send('Profiler.stop'),a=await page.evaluate(()=>audit);
 await touch('touchEnd',p.x,p.y);await page.waitForTimeout(400);await page.screenshot({path:out+'/'+tag+'.png'});
 const percentile=(values,p)=>[...values].sort((a,b)=>a-b)[Math.floor((values.length-1)*p)];
 const frameDeltas=a.frames.slice(1).map((t,i)=>t-a.frames[i]);
 const freq=new Map();for(const id of profile.samples??[])freq.set(id,(freq.get(id)??0)+1);
 const hot=profile.nodes.map(n=>({name:n.callFrame.functionName||'(anonymous)',url:n.callFrame.url,line:n.callFrame.lineNumber+1,samples:freq.get(n.id)??0})).sort((a,b)=>b.samples-a.samples).slice(0,18);
 const result={tag,layoutReads:a.reads,layouts:after.LayoutCount-before.LayoutCount,styleRecalcs:after.RecalcStyleCount-before.RecalcStyleCount,gradientsPerFrame:a.textures/a.frames.length,fps:(a.frames.length-1)*1000/(a.frames.at(-1)-a.frames[0]),frameP95:percentile(frameDeltas,.95),drawP95:percentile(a.costs,.95),inputToDrawP95:percentile(a.latency,.95),inputToDrawMax:Math.max(...a.latency),hot,errors};
 console.log(JSON.stringify({...result,hot:undefined}));
 await fs.writeFile(out+'/'+tag+'-frames.json',JSON.stringify(a));
 await fs.writeFile(out+'/'+tag+'-report.json',JSON.stringify(result,null,2));
 if(verify){assert.equal(a.reads,0,tag+' no layout reads during interaction');assert.equal(result.layouts,0,tag+' no layout pass during pan/drag');assert(result.frameP95<27,tag+' frame p95 '+result.frameP95);assert.deepEqual(errors,[]);}
 if(!native){
  // Resize/centering and released/cancelled pans must refresh semantic targets.
  for(const size of [{width:320,height:568},{width:800,height:900}]){
   await page.setViewportSize(size);await page.waitForTimeout(250);
   const mismatch=await page.evaluate(()=>{
    const s=JSON.parse(render_game_to_text()),v=s.viewport,c=document.querySelector('canvas').getBoundingClientRect();
    return s.buttons.flatMap(b=>{
     const node=document.getElementById('control-'+b.id),r=node?.getBoundingClientRect();
     return !r||Math.abs(r.x-(c.x+v.offsetX+b.x*v.scale))>1||Math.abs(r.y-(c.y+v.offsetY+b.y*v.scale))>1||Math.abs(r.width-b.w*v.scale)>1?[b.id]:[];
    });
   });assert.deepEqual(mismatch,[],tag+' resized DOM hit targets match Canvas');
   const point=await page.evaluate(scene=>{
    const s=JSON.parse(render_game_to_text()),v=s.viewport,c=document.querySelector('canvas').getBoundingClientRect(),p=s.pieces.find(p=>!p.locked&&!p.placed);
    const x=scene==='play'?p.view.x+(p.cells[0][0]+.5)*p.view.u:195,y=scene==='play'?p.view.y+(p.cells[0][1]+.5)*p.view.u:(s.route.top+s.route.bottom)/2;
    return {x:c.x+v.offsetX+x*v.scale,y:c.y+v.offsetY+y*v.scale,id:p.id,offset:s.route?.offset};
   },scene);
   await touch('touchStart',point.x,point.y);await touch('touchMove',point.x+8,point.y-18);await page.waitForTimeout(80);
   const state=await page.evaluate(()=>JSON.parse(render_game_to_text()));
   if(scene==='play')assert.equal(state.drag?.id,point.id,'cached viewport maps drag after resize');
   else assert.notEqual(state.route.offset,point.offset,'cached viewport maps pan after resize');
   await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await page.waitForTimeout(100);
  }
 }
 results.push(result);await fs.writeFile(out+'/'+tag+'.cpuprofile',JSON.stringify(profile));await context.close();
}await fs.writeFile(out+'/report.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results.map(({hot,...r})=>r)));}finally{await browser.close();}
