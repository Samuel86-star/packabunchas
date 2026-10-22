import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt} from '../core.js';
const out='/tmp/xingji-campaign30-browser';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[],errors=[];
try{
 for(const native of [false,true])for(const width of [320,428]){
  const height=width===320?568:926,context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true}),page=await context.newPage();
  const save=freshSave(),key=native?'packabunchas.rescue.wechat.v1':SAVE_KEY;save.sound=false;
  for(let id=1;id<=18;id++)save.cleared[id]=true;
  save.current=newAttempt(LEVELS[18]);
  await page.addInitScript(({save,key})=>{
   if(!sessionStorage.getItem('seeded')){localStorage.setItem(key,JSON.stringify(save));sessionStorage.setItem('seeded','yes');}
   window.launchSamples={};window.paintCount=0;
   const clear=CanvasRenderingContext2D.prototype.clearRect;
   CanvasRenderingContext2D.prototype.clearRect=function(...args){paintCount++;const s=window.render_game_to_text&&JSON.parse(render_game_to_text());if(s?.mode==='launch')(launchSamples[s.level.id]??=[]).push(s.launchTime);return clear.apply(this,args);};
  },{save,key});
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto('http://127.0.0.1:8765/'+(native?'spikes/wechat-minigame/tests/browser-harness.html':'demo/'));
  await page.waitForFunction(()=>window.render_game_to_text&&Object.values(JSON.parse(render_game_to_text()).art).every(s=>s==='ready'));
  const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const point=async(x,y)=>page.evaluate(({x,y,native})=>{if(native){const v=wechatViewport();return{x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale};}const c=document.querySelector('canvas').getBoundingClientRect();return{x:c.x+x*c.width/390,y:c.y+y*c.height/844};},{x,y,native});
  const tap=async id=>{const b=(await state()).buttons.find(b=>b.id===id);assert(b,id);const p=await point(b.x+b.w/2,b.y+b.h/2);await page.touchscreen.tap(p.x,p.y);await page.evaluate(()=>advanceTime(0));};
  const shot=async name=>page.screenshot({path:`${out}/${native?'native':'web'}-${width}-${name}.png`});
  await page.evaluate(()=>advanceTime(1200));await shot('home');await tap('home-continue');
  const cdp=await context.newCDPSession(page);
  for(const l of LEVELS.slice(18)){
   await page.waitForFunction(id=>{const s=JSON.parse(render_game_to_text());return s.mode==='play'&&s.level.id===id&&s.levelArrival===null&&s.buttons.some(b=>b.id==='rotate');},l.id);
   assert.equal((await state()).level.id,l.id);if([19,21,24,25,28,30].includes(l.id))await shot('level-'+l.id);
   for(const partner of l.pieces){
    let p=(await state()).pieces.find(p=>p.id===partner.id);let [cx,cy]=p.cells[0];
    let at=await point(p.view.x+(cx+.5)*p.view.u,p.view.y+(cy+.5)*p.view.u);await page.touchscreen.tap(at.x,at.y);await page.evaluate(()=>advanceTime(0));
    for(let n=0;n<4&&(await state()).pieces.find(p=>p.id===partner.id).rotation!==0;n++)await tap('rotate');
    p=(await state()).pieces.find(p=>p.id===partner.id);[cx,cy]=p.cells[0];const b=(await state()).level.geometry,pose=l.solution[partner.id];
    const from=await point(p.view.x+(cx+.5)*p.view.u,p.view.y+(cy+.5)*p.view.u),to=await point(b.x+(pose.x+cx+.5)*b.u,b.y+(pose.y+cy+.5)*b.u+Math.min(24,b.u*.25));
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...from}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,...to}]});
    await page.waitForFunction(()=>JSON.parse(render_game_to_text()).preview?.valid);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   }
   await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode!=='launch');
   const phases=await page.evaluate(id=>{const a=launchSamples[id]??[];return{closure:a.some(t=>t>=100&&t<560),ignition:a.some(t=>t>=560&&t<760),ascent:a.some(t=>t>=760&&t<1500)};},l.id);
   assert(Object.values(phases).every(Boolean),`${l.id} natural launch phases`);
   const actual=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);assert(actual.cleared[l.id]);assert.equal(Object.keys(actual.cleared).length,l.id);
   if([24,30].includes(l.id)){
    await page.waitForFunction(()=>{const s=JSON.parse(render_game_to_text());return s.mode==='postcard'&&s.buttons.some(b=>b.id==='journey-next');});
    await page.waitForTimeout(160);await shot('postcard-'+l.id);assert.equal((await state()).journey.postcardId,l.chapterId);
    await tap('journey-next');
    if(l.id===24){
     await page.waitForTimeout(900);await shot('travel');
     await page.waitForFunction(()=>{const s=JSON.parse(render_game_to_text());return s.mode==='chapter'&&s.journey.chapterId===3&&s.chapterTransition?.elapsed>1000;});
     await shot('ring-guide');await tap('level-25');
    }else assert.equal((await state()).mode,'chapter');
   }

   results.push({host:native?'wechat-browser-adapter':'web',width,height,level:l.id,phases,passed:true});
  }
  await page.waitForFunction(()=>{const s=JSON.parse(render_game_to_text());return s.mode==='chapter'&&!s.chapterTransition;});
  await shot('complete-route');const paints=await page.evaluate(()=>paintCount);await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>paintCount),paints,'completed journey is idle');
  await tap('menu');await tap('modal-home');await tap('home-album');await shot('album');
  for(const id of [1,2,3]){await tap('album-card-'+id);assert.equal((await state()).journey.postcardId,id);assert(!(await state()).postcardCelebration);await tap('scene-back');}
  await page.reload();await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='home-continue'));assert.equal((await state()).mode,'home');assert.equal((await state()).progress.cleared.length,30);
  await tap('home-continue');assert.equal((await state()).mode,'chapter');assert.equal((await state()).journey.chapterId,3);
  await context.close();
 }
 assert.deepEqual(errors,[]);await fs.writeFile(out+'/report.json',JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results,errors}));
}finally{await browser.close();}
