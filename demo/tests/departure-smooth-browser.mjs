// Real-clock completion, including first-use audio and the next route interaction.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt} from '../core.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
const base=process.env.GAME_URL??'http://127.0.0.1:8769',out=process.env.DEPARTURE_OUTPUT??'/tmp/departure-smooth';
await fs.mkdir(out,{recursive:true});const browser=await chromium.launch(),reports=[];
try{for(const native of [false,true])for(const [id,width,height]of [[1,320,568],[3,390,844],[12,320,568],[17,390,844]]){
 const tag=`${native?'native':'web'}-${id}-${width}`,context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 const level=catalog.levels[id-1],last=level.pieces.at(-1),save=freshSave(catalog);for(let n=1;n<id;n++)save.cleared[n]=true;
 save.current=newAttempt(level);save.current.placements=structuredClone(level.solution);delete save.current.placements[last.id];for(const p of level.pieces)save.current.rotations[p.id]=level.solution[p.id].r;
 await page.addInitScript(({key,save})=>{
  localStorage.setItem(key,JSON.stringify(save));window.departureFrames=[];window.sampleDeparture=false;window.engines=[];let paints=0;
  const buffer=BaseAudioContext.prototype.createBuffer;BaseAudioContext.prototype.createBuffer=function(ch,n,rate){if(n/rate===2.9)engines.push(performance.now());return buffer.call(this,ch,n,rate);};
  const clear=CanvasRenderingContext2D.prototype.clearRect,raf=requestAnimationFrame;
  CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.id==='canvas')paints++;return clear.apply(this,args);};
  window.requestAnimationFrame=fn=>raf(t=>{const at=performance.now(),before=paints;fn(t);const cost=performance.now()-at;
   if(sampleDeparture&&paints!==before){const s=JSON.parse(render_game_to_text());departureFrames.push({at,cost,mode:s.mode,launch:s.launchTime,fade:s.pageTransition?.elapsed??null});}
  });
 },{key:native?'packabunchas.rescue.wechat.v1':SAVE_KEY,save});
 await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/?preview=departure-quick-20261029'));
 const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
 async function tap(id){await page.waitForFunction(id=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id&&!b.disabled),id);const p=await page.evaluate(id=>{const s=JSON.parse(render_game_to_text()),b=s.buttons.find(b=>b.id===id),v=typeof wechatViewport==='function'?wechatViewport():s.viewport;return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.touchscreen.tap(p.x,p.y);}
 await tap('home-continue');await page.waitForFunction(()=>engines.length===1);await page.waitForTimeout(300);
 const p=await page.evaluate(({id,pose})=>{const s=JSON.parse(render_game_to_text()),v=typeof wechatViewport==='function'?wechatViewport():s.viewport,p=s.pieces.find(p=>p.id===id),b=s.level.geometry,[x,y]=p.cells[0],at=(x,y)=>({x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale});return{from:at(p.view.x+(x+.5)*p.view.u,p.view.y+(y+.5)*p.view.u),to:at(b.x+(pose.x+x+.5)*b.u,b.y+(pose.y+y+.5)*b.u+Math.min(24,b.u*.25))};},{id:last.id,pose:level.solution[last.id]});
 const cdp=await context.newCDPSession(page),touch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{...p,radiusX:2,radiusY:2,force:1,id:1}]});
 await touch('touchStart',p.from);await touch('touchMove',p.to);await page.evaluate(()=>{departureFrames=[];sampleDeparture=true;});await touch('touchEnd',p.to);
 await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode==='launch');await page.waitForTimeout(5400);await page.evaluate(()=>sampleDeparture=false);
 const s=await read(),frames=await page.evaluate(()=>departureFrames),launch=frames.filter(f=>f.mode==='launch'),d=frames.slice(1).map((f,i)=>f.at-frames[i].at).sort((a,b)=>a-b);
 assert.equal(s.mode,id===12?'postcard':'chapter');assert(s.progress.cleared.includes(id));assert.equal(await page.evaluate(()=>engines.length),1,'engine cache survives completion');
 const handoff=frames.find(f=>f.at>launch[0].at&&f.mode!=='launch'),launchMs=handoff.at-launch[0].at;
 assert(launchMs>=2300&&launchMs<2550,`${tag}: departure took ${launchMs} ms`);
 assert(launch.length>130);assert(frames.some(f=>f.mode!=='launch'&&f.fade!==null),'completion fades into its next screen');
 const fps=(frames.length-1)*1000/(frames.at(-1).at-frames[0].at),p95=d[Math.floor(d.length*.95)];assert(fps>=55,`${tag}: ${fps}`);assert(p95<27,`${tag}: ${p95}`);
 await page.screenshot({path:`${out}/${tag}-after.png`});
 if(id===12){await tap('journey-next');await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode==='chapter');await page.waitForTimeout(900);}
 await tap('level-'+(id+1));await page.waitForFunction(()=>{const s=JSON.parse(render_game_to_text());return s.mode==='play'&&!s.pageTransition;});assert.equal((await read()).level.id,id+1);
 assert.deepEqual(errors,[]);reports.push({tag,fps:+fps.toFixed(1),p95:+p95.toFixed(1),maxGap:+d.at(-1).toFixed(1),maxDraw:+Math.max(...frames.map(f=>f.cost)).toFixed(1),launchFrames:launch.length,launchMs:Math.round(launchMs),warmedEngine:true,nextLevel:id+1,errors});await context.close();
}await fs.writeFile(out+'/report.json',JSON.stringify(reports,null,2));console.log(JSON.stringify(reports));}finally{await browser.close();}
