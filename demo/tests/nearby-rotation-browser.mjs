import {waitForResources} from './resource-ready.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {newAttempt} from '../core.js';
import {freshSave,SAVE_KEY} from '../storage.js';
const out=process.env.ROTATION_OUT??'/tmp/nearby-rotation',base=process.env.GAME_BASE_URL??'http://127.0.0.1:8767';
const browser=await chromium.launch({headless:true}),checks=[],errors=[];await fs.mkdir(out,{recursive:true});
try{
 for(const native of [true,false])for(const [width,height]of native?[[320,480],[320,568],[375,667],[390,844],[428,926]]:[[320,480],[390,844]])for(const id of [19,23,28,52,60]){
  const level=catalog.levels[id-1],save=freshSave(catalog);save.current=newAttempt(level);save.sound=false;save.reducedMotion=false;for(let i=1;i<id;i++)save.cleared[i]=true;
  if(id===19){for(const key of ['A','B']){save.current.placements[key]=level.solution[key];save.current.rotations[key]=level.solution[key].r;}save.current.rotations.C=1;}
  if(id===23){save.current.placements.C=level.solution.C;save.current.rotations.C=level.solution.C.r;save.current.rotations.B=1;}
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2}),page=await context.newPage(),cdp=await context.newCDPSession(page),tag=`${native?'native':'web'}-${width}x${height}-L${id}`;
  await page.addInitScript(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key:native?'packabunchas.rescue.wechat.v1':catalog.saveKey??SAVE_KEY,save});
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/'));
  await page.waitForFunction(native=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready'&&JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='home-continue'),native);
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const vp=native?await page.evaluate(()=>wechatViewport()):(await read()).viewport,box=await page.locator('canvas').boundingBox();
  const screen=p=>({x:box.x+vp.offsetX+p.x*vp.scale,y:box.y+vp.offsetY+p.y*vp.scale});
  const press=async id=>{await waitForResources(page);const b=(await read()).buttons.find(b=>b.id===id);assert(b&&!b.disabled,tag+' '+id);const p=screen({x:b.x+b.w/2,y:b.y+b.h/2});await page.touchscreen.tap(p.x,p.y);await waitForResources(page);await page.waitForTimeout(30);await page.evaluate(()=>advanceTime(0));};
  const touch=async(type,p)=>{await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{...screen(p),id:1}]:[]});await page.waitForTimeout(30);await page.evaluate(()=>advanceTime(0));};
  await press('home-continue');const initial=await read();assert.equal(initial.level.id,id,tag+' loads requested level');
  const tool=initial.buttons.find(b=>b.id==='hint');
  assert(Math.abs((vp.logicalHeight-tool.y-tool.h)*vp.scale-12)<.01,tag+' uses footer space and retains safe margin');
  assert(screen({x:tool.x,y:tool.y+tool.h}).y<=height-(vp.insetBottom??0)-11.99,tag+' clears device gesture zone');
  let taps=0;
  for(const p of initial.pieces.filter(p=>!p.placed&&!p.locked&&!p.heavy)){
   const [x,y]=p.cells[0],start={x:p.view.x+(x+.5)*p.view.u,y:p.view.y+(y+.5)*p.view.u};await touch('touchStart',start);await touch('touchEnd',start);
   const key=(await read()).buttons.find(b=>b.id==='rotate-nearby');assert(key,tag+' selected key');
   if(width===428)assert((tool.y-key.y-key.h)*vp.scale>=24,tag+' local key clears the toolbar on a roomy deck');
   for(let n=1;n<=4;n++){
    await press('rotate-nearby');taps++;const state=await read(),q=state.pieces.find(q=>q.id===p.id);
    assert.equal(state.selected,p.id);assert.equal(q.rotation,(p.rotation+n)%4);assert.deepEqual(state.buttons.find(b=>b.id==='rotate-nearby'),key);assert.equal(q.view.u,p.view.u);
    if(width===320&&height===480&&[19,28].includes(id)||width===428&&n===4)await page.screenshot({path:`${out}/${tag}-${p.id}-r${n}.png`});
   }
   const q=(await read()).pieces.find(q=>q.id===p.id),[cx,cy]=[...q.cells].sort((a,b)=>b[1]-a[1])[0],end={x:q.view.x+(cx+.5)*q.view.u,y:q.view.y+(cy+.95)*q.view.u};
   await touch('touchStart',end);await touch('touchEnd',end);assert.equal((await read()).pieces.find(q=>q.id===p.id).rotation,q.rotation);
   await touch('touchStart',end);await touch('touchMove',{x:end.x,y:end.y-40});assert.equal((await read()).drag?.id,p.id);assert(!(await read()).buttons.some(b=>b.id==='rotate-nearby'));await touch('touchCancel');assert.equal((await read()).selected,p.id);assert.deepEqual((await read()).buttons.find(b=>b.id==='rotate-nearby'),key);
   // Cancelling a key press also leaves the orientation unchanged.
   await touch('touchStart',{x:key.x+key.w/2,y:key.y+key.h/2});await touch('touchCancel');assert.equal((await read()).pieces.find(q=>q.id===p.id).rotation,q.rotation);
  }
  const heavy=(await read()).pieces.find(p=>p.heavy&&!p.placed);if(heavy){const [x,y]=heavy.cells[0],p={x:heavy.view.x+(x+.5)*heavy.view.u,y:heavy.view.y+(y+.5)*heavy.view.u};await touch('touchStart',p);await touch('touchEnd',p);assert(!(await read()).buttons.some(b=>b.id==='rotate-nearby'));}
  checks.push({native,width,height,id,taps});console.log('passed',tag,taps);await context.close();
 }
 assert.deepEqual(errors,[]);
}finally{await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:checks.length===35&&!errors.length,checks,errors},null,2));await browser.close();}
