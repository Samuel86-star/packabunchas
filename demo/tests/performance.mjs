import {waitForResources} from './resource-ready.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const out='/tmp/packabunchas-demo/performance';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
try{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true,isMobile:true});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.addInitScript(()=>{window.paintCount=0;const clear=CanvasRenderingContext2D.prototype.clearRect;CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.id==='canvas')window.paintCount++;return clear.apply(this,args);};});
 await page.goto((process.env.GAME_URL??'http://127.0.0.1:8769')+'/demo/');await page.waitForFunction(()=>!!window.render_game_to_text);await page.locator('#control-home-continue').click();await waitForResources(page,{flush:false});await page.waitForTimeout(150);
 const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
 assert.equal((await read()).ambient.active,true);
 const before=await page.evaluate(()=>window.paintCount);await page.waitForTimeout(1000);const idlePaints=await page.evaluate(n=>window.paintCount-n,before);
 const s=await read(),p=s.pieces[0],b=s.level.geometry;
 await page.mouse.move(p.view.x+p.view.u/2,p.view.y+p.view.u/2);await page.mouse.down();await page.waitForTimeout(40);
 const burst=await page.evaluate(({x,y})=>{const start=window.paintCount;for(let i=0;i<40;i++)window.dispatchEvent(new PointerEvent('pointermove',{pointerId:1,buttons:1,clientX:x+i*.02,clientY:y,bubbles:true}));return window.paintCount-start;},{x:b.x+b.u/2,y:b.y+b.u/2});
 await page.waitForTimeout(40);assert((await read()).preview.valid);
 await waitForResources(page,{flush:false});await page.screenshot({path:out+'/drag.png'});
 await page.mouse.up();assert.deepEqual((await read()).pieces[0].placed,{x:0,y:0,r:0});
 await page.waitForTimeout(1400);assert.equal((await read()).landing,null);
 const settled=await page.evaluate(()=>window.paintCount);await page.waitForTimeout(500);const settledPaints=await page.evaluate(n=>window.paintCount-n,settled);
 await waitForResources(page,{flush:false});await page.screenshot({path:out+'/settled.png'});
 const pixels=await page.locator('canvas').evaluate(c=>c.width*c.height);
 if(!process.env.BASELINE){
  // Normal ambient motion continues, but a modal and reduced motion suspend it.
  assert(idlePaints>0,'normal play keeps ambient motion');assert(settledPaints>0,'settled play keeps ambient motion');
  await page.locator('#control-menu').click();await waitForResources(page,{flush:false});await page.waitForTimeout(450);
  assert.equal((await read()).ambient.active,false);
  const modalPaints=await page.evaluate(()=>window.paintCount);await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>window.paintCount),modalPaints,'modal suspends drawing');
  await page.locator('#control-modal-motion').click();await waitForResources(page,{flush:false});await page.locator('#control-modal-dismiss').click();await waitForResources(page,{flush:false});await page.waitForTimeout(450);
  assert.equal((await read()).ambient.reduced,true);assert.equal((await read()).ambient.active,false);
  const reducedPaints=await page.evaluate(()=>window.paintCount);await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>window.paintCount),reducedPaints,'reduced motion stops idle drawing');
  await page.locator('#control-undo').click();await waitForResources(page,{flush:false});await page.waitForTimeout(450);
  assert((await read()).notice);const beforeNotice=await page.evaluate(()=>window.paintCount);
  await page.waitForTimeout(500);assert.equal(await page.evaluate(n=>window.paintCount-n,beforeNotice),0,'static notices do not animate');
  await page.waitForTimeout(2300);assert.equal((await read()).notice,null,'notice expiry must wake the renderer');
  await page.locator('#control-menu').click();await waitForResources(page,{flush:false});await page.locator('#control-modal-motion').click();await waitForResources(page,{flush:false});await page.locator('#control-modal-dismiss').click();await waitForResources(page,{flush:false});await page.waitForTimeout(100);
  assert.equal((await read()).ambient.active,true,'normal motion resumes before visibility check');
  await page.mouse.move(p.view.x+p.view.u/2,p.view.y+p.view.u/2);await page.mouse.down();await page.mouse.move(b.x+b.u/2,b.y+b.u/2);
  // Simulate the visibility contract without depending on a headless OS tab switch.
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal((await read()).drag,null);assert.equal((await read()).ambient.active,false);const hidden=await page.evaluate(()=>window.paintCount);await page.waitForTimeout(100);
  assert.equal(await page.evaluate(n=>window.paintCount-n,hidden),0,'background tab must stop drawing');
  await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});await page.waitForTimeout(40);
  assert.equal((await read()).ambient.active,true);assert(await page.evaluate(n=>window.paintCount>n,hidden));await page.mouse.up();assert.equal((await read()).pieces[0].placed,null);
 }
 const report={idlePaintsPerSecond:idlePaints,synchronousPaintsFor40Moves:burst,settledAdditionalPaints:settledPaints,canvasPixelsAtDPR3:pixels,noticeAndVisibility:!process.env.BASELINE,errors};
 await fs.writeFile(out+(process.env.BASELINE?'/before.json':'/after.json'),JSON.stringify(report,null,2));console.log(report);
 if(!process.env.BASELINE){assert.equal(burst,0);assert(pixels<=390*844*4);assert.deepEqual(errors,[]);}
}finally{await browser.close();}
