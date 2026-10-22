import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {SAMPLE_LEVELS,SAMPLE_CATALOG} from '../sample-levels.js';
import {solve,wishSatisfied} from '../core.js';
import {SAVE_KEY} from '../storage.js';
import {enumerateLayouts} from './sample-helpers.mjs';

const base=process.env.SAMPLE_URL??'http://127.0.0.1:8766/demo/?sample=v2';
const out=process.env.SAMPLE_OUT??'/tmp/packabunchas-v2-browser';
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
    assert.equal((await f.read()).buttons.filter(b=>b.id.startsWith('level-')).length,6);
    await f.page.screenshot({path:`${out}/${tag}-route.png`});
    await f.click('level-1');
    for(const l of SAMPLE_LEVELS){
      assert.equal((await f.read()).level.id,l.id);
      const solution=solve(l,{},150000,{wish:!!l.wish}).solution;
      if(l.wish){
        await f.page.screenshot({path:`${out}/${tag}-level-${l.id}.png`});
        await f.click('menu');await f.click('modal-rules');await f.page.screenshot({path:`${out}/${tag}-rules-${l.id}.png`});
        await f.click('modal-close');
      }
      for(const p of l.pieces){
        await f.place(p.id,solution[p.id]);
        if((await f.read()).wish?.met&&(await f.read()).mode==='play')await f.page.screenshot({path:`${out}/${tag}-wish-${l.id}.png`});
      }
      assert.equal((await f.read()).mode,'launch');
      if(l.wish)assert((await f.read()).wishBadges[l.id]);
      await f.page.screenshot({path:`${out}/${tag}-launch-${l.id}.png`});
      await f.page.evaluate(()=>advanceTime(1800));
    }
    assert.equal((await f.read()).mode,'chapter');assert.equal((await f.read()).progress.cleared.length,6);
    assert.equal(Object.keys((await f.read()).wishBadges).length,3);
    await f.page.screenshot({path:`${out}/${tag}-finished.png`});
    await f.page.reload();await f.page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.length>0);
    assert.equal(Object.keys((await f.read()).wishBadges).length,3);
    assert.equal(await f.page.evaluate(key=>localStorage.getItem(key),SAVE_KEY),'release-save-sentinel');
    checks.push(`${tag}: all six real-input completions, wishes, rules, automatic transitions, final reload and release-save isolation`);
    await f.context.close();
  }
  const f=await fixture(390,844,true),l=SAMPLE_LEVELS[2];await f.click('level-3');
  const ordinary=enumerateLayouts(l).find(s=>!wishSatisfied(l,s));
  for(const p of l.pieces)await f.place(p.id,ordinary[p.id]);
  assert.equal((await f.read()).mode,'launch');assert(!(await f.read()).wishBadges[3]);
  await f.page.evaluate(()=>advanceTime(1800));assert.equal((await f.read()).level.id,4);
  await f.click('sample-route');await f.click('level-3');await f.click('hint');
  await f.page.screenshot({path:`${out}/hint-offer.png`});await f.click('modal-use-hint');
  const h=(await f.read()).hint;assert.equal(h.type,'place');await f.place(h.id,h.pose);
  await f.click('undo');assert(!(await f.read()).pieces.find(p=>p.id===h.id).placed);
  const target=solve(l,{},150000,{wish:true}).solution;await f.place(l.wish.piece,target[l.wish.piece]);assert((await f.read()).wish.met);
  await f.click('menu');await f.click('modal-feedback');assert.equal((await f.read()).feedback,false);
  await f.click('modal-dismiss');const before=(await f.read()).pieces.map(p=>p.placed);
  await f.page.reload();await f.page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.length>0);
  await f.click('level-3');assert.deepEqual((await f.read()).pieces.map(p=>p.placed),before);assert((await f.read()).wish.met);
  assert.equal((await f.read()).feedback,false);assert((await f.read()).hintUsed);
  await f.click('menu');await f.click('modal-restart-confirm');await f.click('modal-restart');
  assert(!(await f.read()).wish.met);assert((await f.read()).hintUsed);assert((await f.read()).pieces.every(p=>!p.placed));
  checks.push('optional wish can be missed without blocking; hint, undo, settings, reload and restart preserve contracts');
  await f.context.close();
  assert.deepEqual(errors,[]);
  await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:true,checks,errors},null,2));console.log(JSON.stringify({passed:true,checks,errors},null,2));
}finally{await browser.close();}
