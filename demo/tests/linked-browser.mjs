import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LINKED_LEVEL,LINKED_CATALOG} from '../linked-level.js';
import {solve} from '../core.js';
import {SAVE_KEY} from '../storage.js';

const base=process.env.LINKED_URL??'http://127.0.0.1:8766/demo/?sample=linked';
const out=process.env.LINKED_OUT??'/tmp/packabunchas-linked-browser';
await fs.mkdir(out,{recursive:true});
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
  const screen=async p=>{const b=await page.locator('canvas').boundingBox();return {x:b.x+p.x/390*b.width,y:b.y+p.y/844*b.height};};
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
  for(const [width,height,touch]of [[390,844,false],[320,568,true]]){
    const f=await fixture(width,height,touch),tag=`${width}-${touch?'touch':'mouse'}`;
    let state=await f.read();assert(state.linked);assert.equal(state.mode,'play');assert.equal(state.cabin.turns,0);
    await f.page.screenshot({path:`${out}/${tag}-before.png`});
    await f.click('sample-route');await f.page.screenshot({path:`${out}/${tag}-rules.png`});await f.click('modal-close');
    // Capture the actual intermediate render, before the button becomes available again.
    await f.click('turn-cabin');state=await f.read();assert.equal(state.cabin.turns,1);assert(state.cabinMotion);
    await f.page.evaluate(()=>advanceTime(230));
    await f.page.screenshot({path:`${out}/${tag}-turning.png`});
    await f.page.evaluate(()=>advanceTime(600));
    await f.page.screenshot({path:`${out}/${tag}-after.png`});
    await f.click('undo');assert.equal((await f.read()).cabin.turns,0);
    await f.click('turn-cabin');await f.page.evaluate(()=>advanceTime(600));
    // C crosses the border. Trying to turn must retain all poses and show why.
    await f.place('C',{x:0,y:0,r:0});state=await f.read();assert.deepEqual(state.cabin.blocked,['C']);
    const before=state.pieces.map(p=>p.placed);
    await f.click('turn-cabin');assert.deepEqual((await f.read()).pieces.map(p=>p.placed),before);
    assert((await f.read()).notice.includes('跨在舱边'));
    await f.page.screenshot({path:`${out}/${tag}-blocked.png`});
    await f.click('undo');assert.equal((await f.read()).pieces.find(p=>p.id==='C').placed,null);
    await f.page.reload();await f.page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.length>0);
    assert.equal((await f.read()).cabin.turns,1);
    state=await f.read();const fixed=Object.fromEntries(state.pieces.filter(p=>p.placed).map(p=>[p.id,p.placed]));
    const solution=solve(LINKED_LEVEL,fixed).solution;
    for(const p of LINKED_LEVEL.pieces.filter(p=>!p.locked))await f.place(p.id,solution[p.id]);
    assert.equal((await f.read()).mode,'launch');
    await f.page.screenshot({path:`${out}/${tag}-launch.png`});
    await f.page.evaluate(()=>advanceTime(1800));assert.equal((await f.read()).mode,'chapter');
    await f.page.screenshot({path:`${out}/${tag}-finished.png`});
    assert.equal(await f.page.evaluate(key=>localStorage.getItem(key),SAVE_KEY),'release-save-sentinel');
    await f.click('level-1');assert.equal((await f.read()).cabin.turns,0);
    await f.click('turn-cabin');await f.page.evaluate(()=>advanceTime(600));
    await f.click('restart');await f.click('modal-restart');assert.equal((await f.read()).cabin.turns,0);
    assert.equal((await f.read()).pieces.filter(p=>p.placed).length,2);
    checks.push(`${tag}: actual rotation animation, undo, border blocking, reload, drag/rotate all remaining crew, departure, replay, restart, release-save isolation`);
    await f.context.close();
  }
  assert.deepEqual(errors,[]);
  await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:true,checks,errors},null,2));console.log(JSON.stringify({passed:true,checks,errors},null,2));
}finally{await browser.close();}
