import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const browser=await chromium.launch({headless:true}),checks=[],errors=[];
const out=process.env.LINKED_OUT??'/tmp/linked-small-touch';await fs.mkdir(out,{recursive:true});
const witness=JSON.parse(await fs.readFile(new URL('./linked-solutions.json',import.meta.url)))[5];
try{
 for(const [width,height]of [[320,480],[320,568],[375,548],[360,640]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true}),page=await context.newPage(),cdp=await context.newCDPSession(page),tag=`${width}-${height}`;
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(process.env.LINKED_URL??'http://127.0.0.1:8766/demo/?sample=linked');await page.waitForFunction(()=>window.render_game_to_text);
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const click=async id=>{await page.locator('#control-'+id).tap();await page.waitForTimeout(30);};
  const screen=async p=>{const b=await page.locator('canvas').boundingBox(),v=(await read()).viewport;return {x:b.x+v.offsetX+p.x*v.scale,y:b.y+v.offsetY+p.y*v.scale,id:1};};
  const touch=async(type,p)=>{await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[await screen(p)]:[]});await page.waitForTimeout(25);};
  const dragTo=async p=>touch('touchMove',p),end=async()=>touch('touchEnd');
  async function begin(id,cellIndex=0,f=.5){const s=await read(),p=s.pieces.find(p=>p.id===id),[x,y]=p.cells.at(cellIndex);const grab={x:x+f,y:y+f};await touch('touchStart',{x:p.view.x+grab.x*p.view.u,y:p.view.y+grab.y*p.view.u});assert.equal((await read()).selected,id);return grab;}
  const aim=async(pose,grab)=>{const b=(await read()).level.geometry;return {x:b.x+(pose.x+grab.x)*b.u,y:b.y+(pose.y+grab.y)*b.u};};
  const buttonPoint=async id=>{const b=(await read()).buttons.find(b=>b.id===id);return {x:b.x+b.w/2,y:b.y+b.h/2};};
  const turn=async i=>{await click(i?'turn-cabin-1':'turn-cabin');await page.evaluate(()=>advanceTime(600));};
  async function place(id,pose,cellIndex=0){
   let p=(await read()).pieces.find(p=>p.id===id),[x,y]=p.cells[0],sp=await screen({x:p.view.x+(x+.5)*p.view.u,y:p.view.y+(y+.5)*p.view.u});await page.touchscreen.tap(sp.x,sp.y);
   for(let n=0;n<4&&(await read()).pieces.find(p=>p.id===id).rotation!==pose.r;n++)await click('rotate');
   const grab=await begin(id,cellIndex);await dragTo(await aim(pose,grab));assert((await read()).preview?.valid,`${tag}: ${id} natural finger aim`);await end();assert.deepEqual((await read()).pieces.find(p=>p.id===id).placed,pose);
  }
  await click('sample-route');await click('level-5');
  // Use legal in-cabin poses underneath the lower half of each visible disc.
  // This tests the overlap itself, rather than the expanded invisible hit area.
  for(const [i,x]of [[0,.06],[1,5.94]]){
   await place('E',{x:i?5:0,y:0,r:0});
   const before=await read(),b=before.level.geometry,corner={x:b.x+x*b.u,y:b.y+.06*b.u};
   await touch('touchStart',corner);await end();await page.evaluate(()=>advanceTime(600));
   assert.notDeepEqual((await read()).cabin.turns,before.cabin.turns,`corner ${i}: lower disc tap rotates`);
   await click('undo');assert.deepEqual((await read()).cabin.turns,before.cabin.turns,'one tap creates exactly one turn');
   for(const cancel of ['touchCancel','resize']){
    await touch('touchStart',corner);
    if(cancel==='resize'){await page.setViewportSize({width,height:height+20});await page.waitForTimeout(50);await end();await page.setViewportSize({width,height});await page.waitForTimeout(50);}else await touch('touchCancel');
    assert.deepEqual((await read()).cabin.turns,before.cabin.turns,`corner ${i}: cancelled tap never rotates`);
   }
   await click('hold-'+i); // A disabled disc must also let the partner through.
   await touch('touchStart',corner);assert.equal((await read()).selected,'E');
   const tray=before.pieces.find(p=>p.id==='E').tray;
   await dragTo({x:tray.x+tray.w/2,y:tray.y+tray.h/2});await end();
   assert.equal((await read()).pieces.find(p=>p.id==='E').placed,null);
   assert.deepEqual((await read()).cabin.turns,before.cabin.turns);await click('hold-'+i);
   await place('E',{x:i?5:0,y:0,r:0});await touch('touchStart',corner);
   await dragTo({x:tray.x+tray.w/2,y:tray.y+tray.h/2});await end();
   assert.equal((await read()).pieces.find(p=>p.id==='E').placed,null);
   assert.deepEqual((await read()).cabin.turns,before.cabin.turns,'drag on enabled disc does not rotate');
  }
  await click('sample-route');await click('level-6');await page.waitForFunction(()=>Object.values(JSON.parse(render_game_to_text()).art).every(s=>s==='ready'));
  let s=await read();assert(s.level.geometry.u*s.viewport.scale>=26);const boxes=await page.locator('.game-control:not(.piece-control)').evaluateAll(ns=>ns.map(n=>({id:n.id,b:n.getBoundingClientRect().toJSON()})));
  for(const {id,b}of boxes){assert(b.height>=43.9,`${id}: touch height`);assert(b.top>=0&&b.bottom<=height+.1);}
  await page.screenshot({path:`${out}/${tag}-layout.png`});
  await turn(0);await turn(0);const initial=await read(),pose={x:1,y:1,r:0};
  // Near-corner grabs also work when a partner spans a cabin border.
  for(const [edge,pose,x]of [['left',{x:0,y:0,r:1},.88],['right',{x:4,y:0,r:0},6.88]]){
   await place('E',pose);const before=await read(),b=before.level.geometry;
   await touch('touchStart',{x:b.x+x*b.u,y:b.y+.12*b.u});assert.equal((await read()).selected,'E',`${edge} corner starts a partner grab`);
   const tray=before.pieces.find(p=>p.id==='E').tray;await dragTo({x:tray.x+tray.w/2,y:tray.y+tray.h/2});await end();
   s=await read();assert.equal(s.pieces.find(p=>p.id==='E').placed,null);assert.deepEqual(s.cabin.turns,initial.cabin.turns);assert.equal(s.heldCabin,null);
  }
  // Different occupied cells and near-edge grabs; do not compensate the finger lift.
  for(const [cell,f]of [[0,.2],[1,.5],[2,.85]]){
   const grab=await begin('D',cell,f);await dragTo(await buttonPoint('turn-cabin'));await dragTo(await buttonPoint('hold-1'));await dragTo(await aim(pose,grab));
   assert((await read()).preview?.valid);await end();s=await read();assert.deepEqual(s.pieces.find(p=>p.id==='D').placed,pose);assert.deepEqual(s.cabin.turns,initial.cabin.turns);assert.equal(s.heldCabin,null);
   await begin('D',-1);await dragTo(await buttonPoint('hold-0'));const tray=(await read()).pieces.find(p=>p.id==='D').tray;await dragTo({x:tray.x+tray.w/2,y:tray.y+tray.h/2});await end();assert.equal((await read()).pieces.find(p=>p.id==='D').placed,null);assert.deepEqual((await read()).cabin.turns,initial.cabin.turns);
  }
  // A control crossed or released over during a captured drag never rotates/locks.
  await begin('D');await dragTo(await buttonPoint('turn-cabin-1'));await end();assert.equal((await read()).pieces.find(p=>p.id==='D').placed,null);assert.deepEqual((await read()).cabin.turns,initial.cabin.turns);
  // Cancellation and a resize withdraw a green preview without committing.
  for(const cancel of ['touchCancel','resize']){
   const grab=await begin('D');await dragTo(await aim(pose,grab));assert((await read()).preview?.valid);
   if(cancel==='resize'){await page.setViewportSize({width,height:height+20});await page.waitForTimeout(50);await end();await page.setViewportSize({width,height});await page.waitForTimeout(50);}else await touch('touchCancel');
   assert.equal((await read()).pieces.find(p=>p.id==='D').placed,null);assert.equal((await read()).drag,null);
  }
  // Full relay with a real bottom/right-edge grab and 6px hand jitter at the tail.
  await place('D',pose,-1);await turn(1);await click('hold-0');await turn(1);
  const tail={x:5,y:1,r:3},grab=await begin('D',-1,.8),target=await aim(tail,grab);await dragTo(target);assert.deepEqual((await read()).preview?.pose,tail);
  const scale=(await read()).viewport.scale;await dragTo({x:target.x+6/scale,y:target.y+4/scale});assert((await read()).preview?.valid);assert.deepEqual((await read()).preview.pose,tail);
  await page.screenshot({path:`${out}/${tag}-tail-preview.png`});await end();assert.deepEqual((await read()).pieces.find(p=>p.id==='D').placed,tail);
  for(const id of ['C','E','G'])await place(id,witness.solution[id],-1);
  assert.equal((await read()).mode,'launch');await page.screenshot({path:`${out}/${tag}-full.png`});
  checks.push({width,height,cellPx:s.level.geometry.u*s.viewport.scale,passed:['minimum 44px controls','both lower corner discs: tap once, drag partner, cancel and resize','edge grabs without lift compensation','cross controls and return to tray','release over button','cancel and resize','tail placement with jitter','full level 6 touch completion']});await context.close();
 }
 assert.deepEqual(errors,[]);const report={passed:true,checks,errors};await fs.writeFile(`${out}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
