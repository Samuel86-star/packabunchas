import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LINKED_LEVEL,LINKED_LEVELS,LINKED_CATALOG} from '../linked-level.js';
import {solve} from '../core.js';
import {SAVE_KEY} from '../storage.js';

const base=process.env.LINKED_URL??'http://127.0.0.1:8766/demo/?sample=linked';
const out=process.env.LINKED_OUT??'/tmp/packabunchas-linked-guide';
await fs.mkdir(out,{recursive:true});
const witnesses=JSON.parse(await fs.readFile(new URL('./linked-solutions.json',import.meta.url),'utf8'));
const browser=await chromium.launch({headless:true}),checks=[],errors=[];
async function fixture(width,height,touch=false){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:touch,hasTouch:touch});
  const page=await context.newPage(),cdp=touch?await context.newCDPSession(page):null;
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(key=>localStorage.setItem(key,'release-save-sentinel'),SAVE_KEY);
  await page.goto(base);await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.length>0);
  await page.waitForFunction(()=>Object.values(JSON.parse(render_game_to_text()).art).every(s=>s==='ready'));
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const click=async id=>{const el=page.locator('#control-'+id);if(touch)await el.tap();else await el.click();await page.waitForTimeout(30);};
  const screen=async p=>{const b=await page.locator('canvas').boundingBox();const v=(await read()).viewport;return {x:b.x+v.offsetX+p.x*v.scale,y:b.y+v.offsetY+p.y*v.scale};};
  async function tap(p){const v=await screen(p);if(touch)await page.touchscreen.tap(v.x,v.y);else await page.mouse.click(v.x,v.y);await page.waitForTimeout(25);}
  async function drag(from,to){
    const a=await screen(from),b=await screen(to);
    if(touch){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...a,id:1}]});
      for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x+(b.x-a.x)*i/8,y:a.y+(b.y-a.y)*i/8,id:1}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else{await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:8});await page.mouse.up();}
    await page.waitForTimeout(30);
  }
  async function place(id,pose){
    let state=await read(),p=state.pieces.find(p=>p.id===id),[cx,cy]=p.cells[0];
    await tap({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u});
    for(let i=0;i<4&&(await read()).pieces.find(p=>p.id===id).rotation!==pose.r;i++)await click('rotate');
    state=await read();p=state.pieces.find(p=>p.id===id);[cx,cy]=p.cells[0];const b=state.level.geometry;
    await drag({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u},{x:b.x+(pose.x+cx+.5)*b.u,y:b.y+(pose.y+cy+.5)*b.u+(touch?Math.min(24,b.u*.25):0)});
    assert.deepEqual((await read()).pieces.find(p=>p.id===id).placed,pose,`placed ${id}`);
  }
  return {page,context,read,click,place,drag,tap};
}
try{
 for(const [width,height,touch] of [[390,844,false],[375,667,true],[320,568,true],[320,480,true]]){
  const f=await fixture(width,height,touch),tag=`${width}-${height}-${touch?'touch':'mouse'}`;
  assert.equal((await f.read()).guide.stage,'intro');
  for(const [id,label]of [['undo','撤销'],['rotate','旋转'],['hint','提示']])assert.equal(await f.page.locator('#control-'+id).getAttribute('aria-label'),label);
  await f.page.screenshot({path:`${out}/${tag}-1-intro.png`});
  await f.click('turn-cabin');await f.page.evaluate(()=>advanceTime(600));await f.click('undo');assert.equal((await f.read()).guide,null);
  await f.page.reload();await f.page.waitForFunction(()=>window.render_game_to_text);assert.equal((await f.read()).guide,null);
  await f.page.screenshot({path:`${out}/${tag}-1-quiet.png`});
  await f.click('hint');assert((await f.read()).notice);await f.page.screenshot({path:`${out}/${tag}-1-hint.png`});await f.page.evaluate(()=>advanceTime(6100));assert.equal((await f.read()).notice,null);
  await f.click('sample-route');await f.click('level-2');
  let state=await f.read();assert.equal(state.modal,null);assert.equal(state.guide.stage,'load');
  await f.page.screenshot({path:`${out}/${tag}-2-load.png`});
  const inspectControls=async()=>{
   const sizes=await f.page.locator('.game-control:not(.piece-control)').evaluateAll(nodes=>nodes.filter(n=>!n.classList.contains('modal-backdrop')).map(n=>({id:n.id,box:n.getBoundingClientRect().toJSON()})));
   for(const {id,box:b}of sizes){assert(b.height>=43.9,`${tag}: ${id} touch height`);assert(b.y>=0&&b.bottom<=height+.1,`${tag}: ${id} visible`);}
   const canvas=await f.page.locator('canvas').boundingBox();assert(canvas.height<=height+.1,'canvas must not inflate the grid container');
   const state=await f.read();for(const b of state.buttons){const el=await f.page.locator('#control-'+b.id).boundingBox();assert(Math.abs(el.y-(canvas.y+state.viewport.offsetY+b.y*state.viewport.scale))<1);}
  };
  await inspectControls();
  // Use only the target exposed by the on-board cue, never open the rules.
  await f.place(state.guide.piece,state.guide.pose);assert.equal((await f.read()).guide.stage,'turn');
  assert(await f.page.locator('#control-rotate').isDisabled());
  await f.page.screenshot({path:`${out}/${tag}-2-turn.png`});
  await f.click((await f.read()).guide.button);await f.page.evaluate(()=>advanceTime(600));
  assert.equal((await f.read()).guide.stage,'done');await f.page.screenshot({path:`${out}/${tag}-2-done.png`});
  await f.click('undo');assert.equal((await f.read()).guide.stage,'done');
  await f.click('menu');await f.click('modal-restart-confirm');await f.click('modal-restart');assert.equal((await f.read()).guide.stage,'done');
  await f.click('sample-route');await f.click('level-5');assert.equal((await f.read()).guide.stage,'hold');
  await inspectControls();assert.equal(await f.page.locator('#control-restart').count(),0);
  for(const [i,side]of ['左舱','右舱'].entries())assert.equal(await f.page.locator('#control-hold-'+i).getAttribute('aria-label'),'锁定'+side);
  await f.page.screenshot({path:`${out}/${tag}-5-hold.png`});
  for(const held of [0,1]){
   await f.click('hold-'+held);state=await f.read();assert.equal(state.guide.stage,held===0?'solo':'done');
   assert.equal(await f.page.locator('#control-hold-'+held).getAttribute('aria-label'),'解锁'+(held?'右舱':'左舱'));
   assert.equal(await f.page.locator('#control-hold-'+(1-held)).getAttribute('aria-label'),'锁定'+(held?'左舱':'右舱'));
   const before=state.pieces.filter(p=>p.locked).map(p=>p.placed);
   await f.page.screenshot({path:`${out}/${tag}-5-solo-${held}.png`});
   await f.click(held===0?'turn-cabin-1':'turn-cabin');await f.page.evaluate(()=>advanceTime(600));
   state=await f.read();assert.equal(state.guide.stage,'done');assert.deepEqual(state.pieces.filter(p=>p.locked)[held].placed,before[held]);
   assert.equal(state.modal,null);await f.page.screenshot({path:`${out}/${tag}-5-done-${held}.png`});
   await f.click('hold-'+held);await f.page.evaluate(()=>advanceTime(1200));
   state=await f.read();assert.equal(state.heldCabin,null);assert.equal(state.guide.text,undefined);assert(!state.buttons.some(b=>b.label==='已锁定'));
   await f.page.screenshot({path:`${out}/${tag}-5-unlocked-${held}.png`});
   await f.click('undo');
   await f.page.reload();await f.page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.length>0);assert.equal((await f.read()).guide.stage,'done');
   await f.click('undo');assert.equal((await f.read()).guide.stage,'done');
   await f.click('hold-'+held);assert.equal((await f.read()).guide.stage,'done');
  }
  await f.page.setViewportSize({width:390,height:844});await f.page.waitForTimeout(60);
  await f.page.setViewportSize({width,height});await f.page.waitForTimeout(60);await inspectControls();
  checks.push(`${tag}: 44px cabin-mounted controls, three-button toolbar, DOM/canvas alignment, resize, quiet header and on-demand hint; level 2 load/turn and level 5 either-side hold/solo turn using in-place cues, no rules opened; once-only teaching stays dismissed after undo/restart/reload`);
  await f.context.close();
 }
 assert.deepEqual(errors,[]);await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:true,checks,errors},null,2));console.log(JSON.stringify({passed:true,checks,errors}));
}finally{await browser.close();}
