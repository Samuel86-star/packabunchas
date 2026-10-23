import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const out=process.env.LINKED_OUT??'/tmp/linked-local-controls',browser=await chromium.launch({headless:true}),errors=[],checks=[];
await fs.mkdir(out,{recursive:true});
try{
 for(const [width,height]of [[320,480],[375,548],[390,844],[469,737]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true}),page=await context.newPage(),cdp=await context.newCDPSession(page);
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto((process.env.GAME_BASE_URL??'http://127.0.0.1:8767')+'/demo/?sample=linked40');await page.waitForFunction(()=>window.render_game_to_text);
  await page.waitForFunction(async()=>(await import('/demo/linked-materials.js')).materialsReady());
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const click=async id=>{await page.locator('#control-'+id).tap();await page.waitForTimeout(40);};
  const screen=async p=>{const v=(await read()).viewport,b=await page.locator('canvas').boundingBox();return {x:b.x+v.offsetX+p.x*v.scale,y:b.y+v.offsetY+p.y*v.scale,id:1};};
  const crewPoint=p=>({x:p.view.x+(p.cells[0][0]+.5)*p.view.u,y:p.view.y+(p.cells[0][1]+.5)*p.view.u});
  const select=async p=>{const pos=await screen(crewPoint(p));await page.touchscreen.tap(pos.x,pos.y);await page.waitForTimeout(40);};
  for(const id of [37,40]){
   await click('sample-route');await click('level-'+id);
   const initial=await read(),ordinary=initial.pieces.filter(p=>!p.locked&&!p.heavy&&!p.placed);
   for(const p of ordinary){
    await select(p);assert(!(await page.locator('#control-rotate').isDisabled()));
    for(let n=1;n<=4;n++){
     const nearby=await page.locator('#control-rotate-nearby').count();
     assert.equal(nearby,1,'selected ordinary crew always have a local rotation key');
     const before=await read(),key=before.buttons.find(b=>b.id==='rotate-nearby'),scale=before.viewport.scale;
     for(const q of before.pieces.filter(q=>!q.locked&&!q.placed))assert(key.y+15/scale>=q.view.y+q.view.h+3.99/scale,'visible key clears every crew body');
     await click('rotate-nearby');const state=await read(),now=state.pieces.find(q=>q.id===p.id);
     assert.equal(now.rotation,(p.rotation+n)%4,'local tap rotates the selected partner exactly once');
     assert.equal(now.tray.u,p.tray.u);assert.equal(state.selected,p.id);
    }
   }
   const heavy=initial.pieces.find(p=>p.heavy&&!p.placed);
   if(heavy){await select(heavy);assert.equal(await page.locator('#control-rotate-nearby').count(),0);assert(await page.locator('#control-rotate').isDisabled());}
   const p=ordinary[0];await select(p);const nearbyBefore=await page.locator('#control-rotate-nearby').count();
   await page.screenshot({path:`${out}/${width}-${height}-L${id}-selected.png`});
   const start=await screen(crewPoint(p)),b=initial.level.geometry,target=await screen({x:b.x+b.w/2,y:b.y+b.h/2});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[target]});await page.waitForTimeout(40);
   assert.equal(await page.locator('#control-rotate-nearby').count(),0,'drag never crosses a live local rotation target');
   await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await page.waitForTimeout(40);
   assert.equal((await read()).pieces.find(q=>q.id===p.id).placed,null);assert.equal(await page.locator('#control-rotate-nearby').count(),nearbyBefore);
   const rotation=(await read()).pieces.find(q=>q.id===p.id).rotation;await click('rotate');
   assert.equal((await read()).pieces.find(q=>q.id===p.id).rotation,(rotation+1)%4,'bottom rotate remains available');
   await click('undo');assert.equal((await read()).pieces.find(q=>q.id===p.id).rotation,rotation);
   await click('hint');assert.equal((await read()).hint.status,'ready');
   await page.screenshot({path:`${out}/${width}-${height}-L${id}-hint.png`});
   checks.push({width,height,id,passed:['local rotation follows selection','four taps preserve size and complete one revolution','heavy has no local key','drag/cancel hides and restores local key','bottom rotate/undo/hint remain usable']});
  }
  await context.close();
 }
 assert.deepEqual(errors,[]);await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:true,checks,errors},null,2));console.log(JSON.stringify({passed:true,scenarios:checks.length,errors}));
}finally{await browser.close();}
