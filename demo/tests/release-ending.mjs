import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt} from '../core.js';
const out='/tmp/xingji-release-ending';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[],errors=[];
try{
 for(const native of [false,true])for(const width of [320,428]){
  const height=width===320?568:926,context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true}),page=await context.newPage();
  const level=LEVELS[29],last=level.pieces.at(-1),save=freshSave(),key=native?'packabunchas.rescue.wechat.v1':SAVE_KEY;
  save.sound=false;for(let id=1;id<30;id++)save.cleared[id]=true;
  save.current=newAttempt(level);save.current.placements=structuredClone(level.solution);delete save.current.placements[last.id];
  for(const p of level.pieces)save.current.rotations[p.id]=0;
  await page.addInitScript(({save,key})=>{
   if(!sessionStorage.getItem('seeded')){localStorage.setItem(key,JSON.stringify(save));sessionStorage.setItem('seeded','yes');}
   window.drawnText=[];window.launchSamples=[];window.paintCount=0;
   const clear=CanvasRenderingContext2D.prototype.clearRect,fill=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.clearRect=function(...args){paintCount++;drawnText=[];const s=window.render_game_to_text&&JSON.parse(render_game_to_text());if(s?.mode==='launch')launchSamples.push(s.launchTime);return clear.apply(this,args);};
   CanvasRenderingContext2D.prototype.fillText=function(t,...args){drawnText.push(String(t));return fill.call(this,t,...args);};
  },{save,key});
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto('http://127.0.0.1:8765/'+(native?'spikes/wechat-minigame/tests/browser-harness.html':'demo/'));
  await page.waitForFunction(()=>window.render_game_to_text&&Object.values(JSON.parse(render_game_to_text()).art).every(s=>s==='ready'));
  const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const point=async(x,y)=>page.evaluate(({x,y,native})=>{if(native){const v=wechatViewport();return{x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale};}const c=document.querySelector('canvas').getBoundingClientRect();return{x:c.x+x*c.width/390,y:c.y+y*c.height/844};},{x,y,native});
  const tap=async id=>{const b=(await state()).buttons.find(b=>b.id===id);assert(b,id);const p=await point(b.x+b.w/2,b.y+b.h/2);await page.touchscreen.tap(p.x,p.y);await page.evaluate(()=>advanceTime(0));};
  await tap('home-continue');
  const s=await state(),p=s.pieces.find(p=>p.id===last.id),b=s.level.geometry,[cx,cy]=p.cells[0],pose=level.solution[last.id];
  const from=await point(p.view.x+(cx+.5)*p.view.u,p.view.y+(cy+.5)*p.view.u),to=await point(b.x+(pose.x+cx+.5)*b.u,b.y+(pose.y+cy+.5)*b.u+Math.min(24,b.u*.25));
  const cdp=await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...from}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,...to}]});
  await page.waitForFunction(()=>JSON.parse(render_game_to_text()).preview?.valid);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>{const s=JSON.parse(render_game_to_text());return s.mode==='postcard'&&!s.chapterTransition;});
  assert.equal((await state()).journey.postcardId,3);await tap('journey-next');
  await page.waitForFunction(()=>{const s=JSON.parse(render_game_to_text());return s.mode==='chapter'&&!s.chapterTransition&&drawnText.includes('本次旅程已完成');});
  const phases=await page.evaluate(()=>({closure:launchSamples.some(t=>t>=100&&t<560),ignition:launchSamples.some(t=>t>=560&&t<760),ascent:launchSamples.some(t=>t>=760&&t<1500)}));
  assert(Object.values(phases).every(Boolean),'all departure phases rendered naturally');
  assert(await page.evaluate(()=>drawnText.includes('已完成 6 / 6')&&drawnText.includes('30 / 30 关 · 满载而归')));
  await page.screenshot({path:`${out}/${native?'native':'web'}-${width}-complete.png`});
  const paints=await page.evaluate(()=>paintCount);await page.waitForTimeout(250);assert.equal(await page.evaluate(()=>paintCount),paints,'ending is idle');
  await tap('menu');await tap('modal-home');await tap('home-album');assert.deepEqual((await state()).buttons.filter(b=>b.id.startsWith('album-card-')).map(b=>b.id),['album-card-1','album-card-2','album-card-3']);
  await page.screenshot({path:`${out}/${native?'native':'web'}-${width}-album.png`});
  await tap('album-card-1');await tap('scene-back');await tap('album-return');assert.equal((await state()).mode,'home');
  await page.reload();await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='home-continue'));
  assert.equal((await state()).buttons.find(b=>b.id==='home-continue').label,'回看救援旅途');await tap('home-continue');
  await page.waitForFunction(()=>drawnText.includes('本次旅程已完成'));assert.equal((await state()).chapterTransition,null);
  await tap('level-30');assert.equal((await state()).mode,'play');assert((await state()).pieces.every(p=>!p.placed));
  assert.equal((await state()).progress.cleared.length,30);results.push({host:native?'wechat-browser-adapter':'web',width,height,phases,passed:true});await context.close();
 }
 assert.deepEqual(errors,[]);await fs.writeFile(out+'/report.json',JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results,errors}));
}finally{await browser.close();}
