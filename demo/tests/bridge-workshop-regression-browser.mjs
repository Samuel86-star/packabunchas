import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true}),base=process.env.GAME_URL||'http://127.0.0.1:8777';
const errors=[];
try{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(base+'/demo/bridge-workshop/?test=1');await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).regions.length);
 const get=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
 const tap=async id=>{const r=(await get()).regions.find(r=>r.id===id);assert(r,id);await page.mouse.click(r.x+r.w/2,r.y+r.h/2);};
 const reset=async()=>{await tap('reset');await tap('reset-yes');};
 // Same-frame input observes live state; save serialization happens once at release.
 const saved=await page.evaluate(()=>{const c=document.querySelector('canvas'),q=JSON.parse(render_game_to_text()),r=q.regions.find(r=>r.id==='piece-A');let writes=0;const original=Storage.prototype.setItem;Storage.prototype.setItem=function(...args){writes++;return original.apply(this,args)};
  const send=(type,x,y)=>c.dispatchEvent(new PointerEvent(type,{pointerId:5,clientX:x,clientY:y,bubbles:true}));
  send('pointerdown',r.x+r.w/2,r.y+r.h/2);for(let i=0;i<4;i++)dispatchEvent(new KeyboardEvent('keydown',{key:'r'}));const held={writes,undo:JSON.parse(render_game_to_text()).undo};send('pointermove',5,5);send('pointerup',5,5);const released={writes,drag:JSON.parse(render_game_to_text()).drag};Storage.prototype.setItem=original;return {held,released};});
 assert.equal(saved.held.writes,0);assert.equal(saved.held.undo,4);assert.equal(saved.released.writes,1);assert.equal(saved.released.drag,null);
 // Hide while bounce is active: foreground input must never remain gated by it.
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});
 assert.equal((await get()).bounce,null);
 let r=(await get()).regions.find(r=>r.id==='piece-B');await page.mouse.move(r.x+r.w/2,r.y+r.h/2);await page.mouse.down();assert.equal((await get()).drag.id,'B');
 await page.evaluate(()=>dispatchEvent(new Event('blur')));assert.equal((await get()).drag,null);await page.mouse.up();
 await reset();
 // A partial second-finger gesture must not become a face tap when the first lifts.
 const partial=await page.evaluate(()=>{const c=document.querySelector('canvas'),q=JSON.parse(render_game_to_text()),r=q.regions.find(r=>r.id==='piece-B'),x=r.x+r.w/2,y=r.y+r.h/2;
  const send=(type,id,x,y)=>c.dispatchEvent(new PointerEvent(type,{pointerId:id,clientX:x,clientY:y,bubbles:true}));
  send('pointerdown',11,x,y);send('pointerdown',12,x+50,y);send('pointermove',12,x+58,y);advanceTime(0);send('pointerup',12,x+58,y);send('pointerup',11,x,y);return JSON.parse(render_game_to_text());});
 assert.equal(partial.undo,0);assert.deepEqual(partial.state.turns,{A:0,B:0,C:0});
 // A mixed-axis movement cannot be collapsed into a different rigid transform.
 const locked=await page.evaluate(()=>{const c=document.querySelector('canvas'),q=JSON.parse(render_game_to_text()),r=q.regions.find(r=>r.id==='piece-A');
  const send=(type,id,x,y)=>c.dispatchEvent(new PointerEvent(type,{pointerId:id,clientX:x,clientY:y,bubbles:true}));
  send('pointerdown',21,r.x+r.w/2,r.y+r.h/2);send('pointermove',21,100,250);send('pointerdown',22,160,250);
  send('pointermove',21,100,240);send('pointermove',22,160,240);advanceTime(0);const first=JSON.parse(render_game_to_text()).camera.spin;
  send('pointermove',21,130,240);send('pointermove',22,190,240);advanceTime(0);const second=JSON.parse(render_game_to_text()).camera.spin;
  send('pointerup',22,190,240);advanceTime(200);send('pointerdown',23,190,240);send('pointermove',21,160,240);send('pointermove',23,220,240);advanceTime(0);const third=JSON.parse(render_game_to_text());
  send('pointercancel',21,160,240);advanceTime(300);return {first,second,third};});
 assert.equal(locked.first.axis,'X');assert.deepEqual(locked.second,locked.first);assert.equal(locked.third.camera.spin.axis,'Y');assert.equal(locked.third.undo,1);
 await reset();
 // Both accessibility actions and the canvas share the same placement commands.
 await page.evaluate(()=>[...document.querySelectorAll('#accessible button')].find(b=>b.textContent==='放到上层').click());assert.equal((await get()).state.layer,1);
 await page.evaluate(()=>[...document.querySelectorAll('#accessible button')].find(b=>b.textContent==='放到下层').click());assert.equal((await get()).state.layer,0);
 // A hint starts its own animation from idle; no advanceTime or pointermove assists it.
 await tap('hint');await page.waitForFunction(()=>JSON.parse(render_game_to_text()).cut===2);assert.equal((await get()).hint.id,'A');
 await tap('hint');await tap('hint');await tap('hint');await tap('hint');
 assert.equal((await get()).hint.id,'C');assert.equal((await get()).state.layer,0);
 await page.waitForFunction(()=>JSON.parse(render_game_to_text()).cut===1);
 r=(await get()).regions.find(r=>r.id==='piece-C');await page.mouse.move(r.x+r.w/2,r.y+r.h/2);await page.mouse.down();assert.equal((await get()).gesture.z,1,'guided C follows its target height without changing observation semantics');
 const p=await page.evaluate(async()=>{const q=JSON.parse(render_game_to_text()),{project}=await import('./gestures.js'),h=q.hint;return project(q.gesture.grab.map((n,i)=>n+[h.cell.x,h.cell.y,h.cell.z][i]),q.grid,q.camera.view)});
 await page.mouse.move(p.x,p.y);assert((await get()).candidate.valid);await page.mouse.up();
 assert.equal((await get()).inspection.count,3);const before=(await get()).undo;await tap('hint');await tap('hint');assert.equal((await get()).undo,before);await tap('exit');await tap('enter');await page.reload();await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).regions.length);assert.equal((await get()).saveError,'');assert.equal((await get()).inspection.count,3);
 await reset();
 // Frame-budget benchmark: static hints do not enumerate the solution space.
 const hintMs=await page.evaluate(async()=>{const {create,hint}=await import('./model.js'),t=performance.now();for(let i=0;i<100;i++)hint(create());return performance.now()-t;});
 for(const [width,height]of [[390,844],[320,568],[320,500]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(50);const q=await get();
  assert.equal(q.viewport.height,height);for(const r of q.regions){assert(r.x>=0&&r.y>=0&&r.x+r.w<=width&&r.y+r.h<=height,`${width}x${height} ${r.id}`);}
  assert.deepEqual(q.textIssues,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight),false);
  assert(q.cachePixels.drawer<=q.drawer.w*q.drawer.h*9+4000,'drawer cache is its own size, not viewport size');
  // A real placement changes drawer width without changing grid or drawer height.
  await tap('hint');await page.waitForFunction(()=>JSON.parse(render_game_to_text()).cut===2);const initial=await get(),rack=initial.regions.find(r=>r.id==='piece-A');await page.mouse.move(rack.x+rack.w/2,rack.y+rack.h/2);await page.mouse.down();
  const destination=await page.evaluate(async()=>{const q=JSON.parse(render_game_to_text()),{project}=await import('./gestures.js');return project(q.gesture.grab.map((n,i)=>n+[q.hint.cell.x,q.hint.cell.y,q.hint.cell.z][i]),q.grid,q.camera.view)});
  await page.mouse.move(destination.x,destination.y);await page.mouse.up();const placed=await get();assert.deepEqual(placed.grid,initial.grid);assert.equal(placed.drawer.h,initial.drawer.h);assert(placed.drawer.w<initial.drawer.w);
  await reset();
  await page.screenshot({path:`/tmp/bridge-regression-${width}-${height}.png`});
 }
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>{document.querySelector('main').style.paddingTop='20px';document.querySelector('main').style.paddingBottom='34px';dispatchEvent(new Event('resize'));});
 assert.equal((await get()).viewport.height,790);assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight),false);
 await context.close();assert.deepEqual(errors,[]);console.log(`PASS workshop regressions: coalesced saves, interrupted bounce/hold, accessible layers, animated hint/manual upper placement, solved hint reload, drawer/viewport/safe area; 100 static hints ${hintMs.toFixed(2)}ms.`);
}finally{await browser.close();}
