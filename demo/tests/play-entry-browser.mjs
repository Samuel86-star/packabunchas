// Real RAF, isolated progress: route handoff and automatic timed-level start.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt} from '../core.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
const base=process.env.GAME_URL??'http://127.0.0.1:8769',out=process.env.ENTRY_OUTPUT??'/tmp/play-entry';
await fs.mkdir(out,{recursive:true});const browser=await chromium.launch(),reports=[];
try{for(const native of [true,false])for(const [width,height]of [[320,568],[390,844],[416,737],...(!native?[[800,900]]:[])]){
 const mouse=!native&&width>=416,tag=`${native?'native':'web'}-${width}`,context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,reducedMotion:'no-preference'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 const save=freshSave(catalog);save.current=newAttempt(catalog.levels[16]);for(let i=1;i<17;i++)save.cleared[i]=true;
 await page.addInitScript(({key,save})=>{
  localStorage.setItem(key,JSON.stringify(save));window.entryFrames=[];window.sampleEntry=false;window.entryWrites=[];let paints=0,inFrame=false;
  const setItem=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,value){if(k===key){const save=JSON.parse(value);entryWrites.push({inFrame,started:save.current?.challenge?.started,elapsed:save.current?.challenge?.elapsedMs});}return setItem.call(this,k,value);};
  const clear=CanvasRenderingContext2D.prototype.clearRect,raf=requestAnimationFrame;
  CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.id==='canvas')paints++;return clear.apply(this,args);};
  window.requestAnimationFrame=fn=>raf(t=>{const at=performance.now(),before=paints;inFrame=true;try{fn(t);}finally{inFrame=false;}const cost=performance.now()-at;
   if(sampleEntry&&paints!==before&&window.render_game_to_text){const s=JSON.parse(render_game_to_text());entryFrames.push({at,cost,mode:s.mode,fade:s.pageTransition?.elapsed??null,remaining:s.challenge?.remaining,started:s.challenge?.started,departure:s.routeDeparture?.elapsed??null,levelId:s.level.id});}
  });
 },{key:native?'packabunchas.rescue.wechat.v1':SAVE_KEY,save});
 await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/?preview=entry-ready-20261029'));
 await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');
 const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
 async function tap(id){await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id&&!b.disabled),id);const p=await page.evaluate(id=>{const s=JSON.parse(render_game_to_text()),b=s.buttons.find(b=>b.id===id&&!b.disabled),v=typeof wechatViewport==='function'?wechatViewport():s.viewport;if(!b)throw Error('Missing '+id);const rect=document.querySelector('canvas').getBoundingClientRect();return{x:rect.x+v.offsetX+(b.x+b.w/2)*v.scale,y:rect.y+v.offsetY+(b.y+b.h/2)*v.scale};},id);if(mouse)await page.mouse.click(p.x,p.y);else await page.touchscreen.tap(p.x,p.y);await page.waitForTimeout(50);}
 await tap('home-route');await page.waitForTimeout(1200);
 // Sample a fixed central strip, outside the navigation. Entry must replace
 // route pixels with the cabin; a state change alone does not prove presentation.
 const pixels=()=>page.evaluate(()=>{const c=document.querySelector('canvas');return [...c.getContext('2d').getImageData(Math.round(c.width*.3),Math.round(c.height*.3),Math.round(c.width*.4),Math.round(c.height*.3)).data];});
 const routePixels=await pixels();
 await page.evaluate(()=>{sampleEntry=true;entryFrames=[];});await tap('level-17');
 await page.waitForFunction(()=>{const s=JSON.parse(render_game_to_text());return s.mode==='play'&&s.level.id===17&&!s.routeDeparture&&!s.pageTransition&&s.challenge.started;},null,{timeout:3000});
 await page.waitForTimeout(2100);await page.evaluate(()=>sampleEntry=false);
 const s=await read(),frames=await page.evaluate(()=>entryFrames),d=frames.slice(1).map((f,i)=>f.at-frames[i].at).sort((a,b)=>a-b);
 const fps=(frames.length-1)*1000/(frames.at(-1).at-frames[0].at),p95=d[Math.floor(d.length*.95)],max=d.at(-1);
 const writes=await page.evaluate(()=>entryWrites);assert(writes.some(w=>w.started&&w.elapsed>=1000),'the running challenge actually persists');assert(writes.every(w=>!w.inFrame),'storage must run outside RAF, including the route handoff and first challenge frame');
 assert(s.challenge.remaining<148500&&s.challenge.remaining>146500);assert.equal(s.selected,null);assert(!s.pieces.some(p=>p.placed));
 assert(frames.some(f=>f.mode==='chapter'&&f.departure!==null),'current destination runs its focus before entering');assert(frames.some(f=>f.fade!==null));assert(frames.filter(f=>f.mode==='play'&&f.fade!==null).every(f=>f.remaining===150000&&!f.started),'entry fade must not spend allowance');
 assert(fps>=55,`${tag} fps ${fps}`);assert(p95<27,`${tag} p95 ${p95}`);
 const playPixels=await pixels();let changed=0;for(let i=0;i<playPixels.length;i+=4)if(Math.abs(playPixels[i]-routePixels[i])+Math.abs(playPixels[i+1]-routePixels[i+1])+Math.abs(playPixels[i+2]-routePixels[i+2])>45)changed++;
 assert(changed/(playPixels.length/4)>.35,'the visible cabin replaces the route, not just its controls');
 await page.screenshot({path:`${out}/${tag}-auto-timer.png`});
 const topControls=(await read()).buttons.filter(b=>['menu','rules','back'].includes(b.id));
 assert.deepEqual(topControls.map(b=>b.id),['menu','rules','back']);
 await tap('rules');const helpRemaining=(await read()).challenge.remaining;
 assert.equal((await read()).modal,'rules');await page.waitForTimeout(300);
 assert.equal((await read()).challenge.remaining,helpRemaining);await tap('modal-close');
 await tap('menu');assert(!(await read()).buttons.some(b=>['modal-home','modal-chapter','modal-rules'].includes(b.id)));
 const remaining=(await read()).challenge.remaining;await page.waitForTimeout(1100);assert.equal((await read()).challenge.remaining,remaining);
 await tap('modal-dismiss');await page.waitForTimeout(1100);assert((await read()).challenge.remaining<remaining-1000);
 await tap('menu');await tap('modal-restart-confirm');await tap('modal-restart');await page.waitForTimeout(1100);const retry=(await read()).challenge;assert(retry.started&&retry.remaining<149000&&retry.remaining>147500);
 // Return through visible controls, then activate the same destination by keyboard
 // on the web. Reopening an already-started challenge must also finish the
 // route focus and restore its remaining allowance.
 await tap('back');
 await page.waitForFunction(()=>{const s=JSON.parse(render_game_to_text());return s.mode==='chapter'&&!s.pageTransition;});
 if(!native)await page.locator('#control-level-17').press('Enter');else await tap('level-17');
 await page.waitForFunction(()=>{const s=JSON.parse(render_game_to_text());return s.mode==='play'&&s.level.id===17&&!s.routeDeparture&&!s.pageTransition;},null,{timeout:3000});
 assert(await page.evaluate(()=>entryWrites.every(w=>!w.inFrame)),'retry and reentry also save outside RAF');
 assert.deepEqual(errors,[]);reports.push({tag,fps:+fps.toFixed(1),p95:+p95.toFixed(1),maxGap:+max.toFixed(1),firstPlayCost:frames.find(f=>f.mode==='play').cost,input:mouse?'mouse':'touch',replacedRoutePixels:true,autoStart:true,pauseResume:true,retry:true,routeReentry:true,storageOutsideRAF:true,keyboardReentry:!native,errors});await context.close();
}await fs.writeFile(out+'/report.json',JSON.stringify(reports,null,2));console.log(JSON.stringify(reports));}finally{await browser.close();}
