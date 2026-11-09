import {waitForResources} from './resource-ready.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {freshSave,SAVE_KEY} from '../storage.js';
const out=process.env.COMPANION_OUTPUT??'/tmp/packabunchas-companion-cards';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[],errors=[];
try{
 for(const native of [false,true])for(const width of [320,428]){
  const height=width===320?568:926,context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true}),page=await context.newPage();
  const save=freshSave();save.sound=false;save.reducedMotion=false;const key=native?'packabunchas.rescue.wechat.v1':SAVE_KEY;
  await page.addInitScript(({save,key})=>{localStorage.setItem(key,JSON.stringify(save));window.paints=0;const clear=CanvasRenderingContext2D.prototype.clearRect;CanvasRenderingContext2D.prototype.clearRect=function(...args){window.paints++;return clear.apply(this,args);};},{save,key});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:8765/'+(native?'spikes/wechat-minigame/tests/browser-harness.html':'demo/'));
  await waitForResources(page);
  const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const point=async(x,y)=>page.evaluate(({x,y,native})=>{if(native){const v=wechatViewport();return {x:v.offsetX+x*v.scale,y:v.offsetY+y*v.logicalHeight/844*v.scale};}const b=document.querySelector('canvas').getBoundingClientRect();return {x:b.x+x*b.width/390,y:b.y+y*b.height/844};},{x,y,native});
  const tap=async id=>{await waitForResources(page);const p=await page.evaluate(({id,native})=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id);if(!b)throw Error('Missing '+id);if(native){const v=wechatViewport();return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};}const c=document.querySelector('canvas').getBoundingClientRect();return{x:c.x+(b.x+b.w/2)*c.width/390,y:c.y+(b.y+b.h/2)*c.height/844};},{id,native});await page.touchscreen.tap(p.x,p.y);await waitForResources(page);await page.waitForTimeout(35);};
  const idle=async()=>{await page.waitForFunction(()=>!JSON.parse(render_game_to_text()).friendTransition);await page.waitForTimeout(50);const n=await page.evaluate(()=>paints);await page.waitForTimeout(250);assert.equal(await page.evaluate(()=>paints),n);};
  await tap('home-friends');assert.equal((await state()).journey.selectedFriendLevel,4);
  const cdp=await context.newCDPSession(page);
  const swipe=async(x1,y1,x2,y2,cancel=false)=>{
   const a=await point(x1,y1),b=await point(x2,y2);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...a,id:1}]});
   for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x+(b.x-a.x)*i/5,y:a.y+(b.y-a.y)*i/5,id:1}]});
   await cdp.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});await page.waitForTimeout(35);
  };
  await swipe(240,310,235,440);assert.equal((await state()).journey.selectedFriendLevel,4);
  await swipe(240,310,215,310);assert.equal((await state()).journey.selectedFriendLevel,4);
  await swipe(270,310,90,310,true);assert.equal((await state()).journey.selectedFriendLevel,4);
  for(const target of [8,12,16]){await swipe(275,315,100,320);assert.equal((await state()).journey.selectedFriendLevel,target);await idle();}
  assert.equal((await state()).journey.chapterId,2);assert(!(await state()).buttons.some(b=>b.id==='memory-16'));
  assert.deepEqual((await state()).progress.cleared,[]);assert.deepEqual((await state()).journey.friends,[]);
  await waitForResources(page);await page.screenshot({path:`${out}/${native?'native':'web'}-${width}-future.png`});
  await swipe(275,315,100,320);assert.equal((await state()).journey.selectedFriendLevel,16);
  await swipe(100,315,275,320);assert.equal((await state()).journey.selectedFriendLevel,12);await idle();
  await tap('friend-prev');assert.equal((await state()).journey.selectedFriendLevel,8);await idle();
  if(!native){await page.locator('canvas').focus();await page.keyboard.press('ArrowLeft');assert.equal((await state()).journey.selectedFriendLevel,4);await idle();}
  await tap('menu');const selected=(await state()).journey.selectedFriendLevel;
  await swipe(270,310,90,310);assert.equal((await state()).journey.selectedFriendLevel,selected);
  if((await state()).modal)await tap('modal-dismiss');
  await tap('page-home');assert.equal((await state()).mode,'home');await tap('home-continue');assert.equal((await state()).level.id,1);
  const persisted=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);assert.deepEqual(persisted.cleared,{});assert.equal(persisted.pendingResult,null);
  results.push({host:native?'wechat-canvas-browser':'web',width,height,passed:true});await context.close();
 }
 assert.deepEqual(errors,[]);await fs.writeFile(out+'/report.json',JSON.stringify({results,errors},null,2));console.log({results,errors});
}finally{await browser.close();}
