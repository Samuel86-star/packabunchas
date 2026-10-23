import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LINKED_CAMPAIGN} from '../linked-campaign.js';
import {RELAY_CAMPAIGN} from '../relay-campaign.js';
import {LINKED_CATALOG} from '../linked-level.js';
import {SAVE_KEY} from '../storage.js';
const relay=process.env.LINKED_CHAPTER==='5',catalog=relay?RELAY_CAMPAIGN:LINKED_CAMPAIGN,first=catalog.levels[0].id,last=catalog.levels.at(-1).id;
const base=process.env.GAME_BASE_URL??'http://127.0.0.1:8766';
const candidates=JSON.parse(await fs.readFile(new URL(`../../docs/secondary-development/levels-${first}-${last}/candidates.json`,import.meta.url))).candidates;
const out=process.env.LINKED_OUT??'/tmp/linked-campaign',browser=await chromium.launch({headless:true}),errors=[],checks=[];
await fs.mkdir(out,{recursive:true});
try{
 for(const [width,height,touch,useHints]of [[390,844,false,false],[320,480,true,false],[375,548,true,true],[360,640,true,true]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch}),page=await context.newPage(),cdp=touch?await context.newCDPSession(page):null,tag=`${width}-${height}`;
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(keys=>{for(const key of keys)if(!localStorage.getItem(key))localStorage.setItem(key,'untouched');},[SAVE_KEY,LINKED_CATALOG.saveKey]);
  await page.goto(`${base}/demo/?sample=${relay?'relay50':'linked40'}`);await page.waitForFunction(()=>window.render_game_to_text);
  await page.waitForFunction(()=>Object.values(JSON.parse(render_game_to_text()).art).every(s=>s==='ready'));
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const click=async id=>{await page.locator('#control-'+id)[touch?'tap':'click']();await page.waitForTimeout(35);};
  const screen=async p=>{const v=(await read()).viewport,b=await page.locator('canvas').boundingBox();return {x:b.x+v.offsetX+p.x*v.scale,y:b.y+v.offsetY+p.y*v.scale};};
  async function pieceTap(p){const [x,y]=p.cells[0],sp=await screen({x:p.view.x+(x+.5)*p.view.u,y:p.view.y+(y+.5)*p.view.u});await page[touch?'touchscreen':'mouse'][touch?'tap':'click'](sp.x,sp.y);await page.waitForTimeout(35);}
  async function dragStep(step){
   let s=await read(),p=s.pieces.find(p=>p.id===step.id);
   if(step.type==='place'&&!useHints&&p.rotation!==step.pose.r){
    assert(!p.heavy);await pieceTap(p);
    for(let i=0;i<4&&(await read()).pieces.find(p=>p.id===step.id).rotation!==step.pose.r;i++)await click('rotate');
    s=await read();p=s.pieces.find(p=>p.id===step.id);assert.equal(p.rotation,step.pose.r);
   }
   const [cx,cy]=p.cells.at(-1),grab={x:cx+.7,y:cy+.7},b=s.level.geometry;
   const from=await screen({x:p.view.x+grab.x*p.view.u,y:p.view.y+grab.y*p.view.u});
   const to=await screen(step.type==='remove'?{x:p.tray.x+p.tray.w/2,y:p.tray.y+p.tray.h/2}:useHints?{x:b.x+(step.pose.x+.5)*b.u,y:b.y+(step.pose.y+.5)*b.u}:{x:b.x+(step.pose.x+grab.x)*b.u,y:b.y+(step.pose.y+grab.y)*b.u});
   if(touch){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...from,id:1}]});for(let n=1;n<=8;n++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*n/8,y:from.y+(to.y-from.y)*n/8,id:1}]});await page.waitForTimeout(40);}
   else{await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:8});await page.waitForTimeout(40);}
   if(step.type==='place'){const s=await read();assert.equal(s.preview?.valid,true,`${tag} L${s.level.id} ${step.id} natural target`);assert.deepEqual(s.preview.pose,step.pose);}
   if(step.id==='D'&&s.level.id>=39&&step.pose?.x===5)await page.screenshot({path:`${out}/${tag}-L${s.level.id}-transfer.png`});
   if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.mouse.up();await page.waitForTimeout(35);
   assert.deepEqual((await read()).pieces.find(p=>p.id===step.id).placed,step.type==='remove'?null:step.pose);
  }
  assert.equal((await read()).level.id,first);
  for(const candidate of candidates){
   const id=candidate.id;assert.equal((await read()).level.id,id,'automatic sequential entry');
   await page.evaluate(()=>advanceTime(700));
   if(relay||[31,33,34,37,38,39,40].includes(id))await page.screenshot({path:`${out}/${tag}-L${id}-initial.png`});
   const boxes=await page.locator('.game-control:not(.piece-control)').evaluateAll(ns=>ns.map(n=>({id:n.id,b:n.getBoundingClientRect().toJSON()})));
   for(const {id,b}of boxes){assert(b.height>=43.9,id+' touch height');assert(b.top>=-.1&&b.bottom<=height+.1,id+' fits viewport');}
   if(!useHints&&[34,38,46,50].includes(id)){
    const before=await read();await click('turn-cabin');const after=await read();assert.deepEqual(after.pieces,before.pieces);assert.match(after.notice,/跨在舱边/);await page.screenshot({path:`${out}/${tag}-L${id}-blocked.png`});
   }
   let n=0;
   while((await read()).mode==='play'&&n<40){
    let step=candidate.referenceSteps[n];
    if(useHints){await click('hint');step=(await read()).hint;assert.equal(step.status,'ready');}
    if(n===0||step.type==='hold'){
     const before=await read();await page.reload();await page.waitForFunction(()=>window.render_game_to_text);const after=await read();assert.equal(after.level.id,id);assert.deepEqual(after.pieces,before.pieces);assert.deepEqual(after.hint,before.hint);assert.equal(after.heldCabin,before.heldCabin);
    }
    if(step.type==='place'||step.type==='remove')await dragStep(step);
    else{await click(step.button??(step.type==='hold'?'hold-'+step.index:step.index?'turn-cabin-1':'turn-cabin'));await page.evaluate(()=>advanceTime(600));}
    n++;
   }
   assert.equal((await read()).mode,'launch');assert.equal((await read()).assisted,useHints);
   if(id>=39)await page.screenshot({path:`${out}/${tag}-L${id}-full.png`});
   checks.push({width,height,id,useHints,actions:n});
   await page.evaluate(()=>advanceTime(2000));
  }
  assert.equal((await read()).mode,'chapter');assert.equal((await read()).progress.cleared.length,10);
  await page.screenshot({path:`${out}/${tag}-route.png`});
  const cards=await page.locator('[id^="control-level-"]').evaluateAll(ns=>ns.map(n=>n.getBoundingClientRect().toJSON()));assert.equal(cards.length,10);
  for(const b of cards){assert(b.height>=44);assert(b.top>=0&&b.bottom<=height);}
  await click('level-'+last);assert.equal((await read()).level.id,last);await click('sample-route');await click('level-'+first);assert.equal((await read()).level.id,first);
  for(const k of [SAVE_KEY,LINKED_CATALOG.saveKey])assert.equal(await page.evaluate(k=>localStorage.getItem(k),k),'untouched');
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),catalog.saveKey);assert.equal(Object.keys(saved.cleared).length,10);
  await context.close();
 }
 assert.deepEqual(errors,[]);await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:true,checks,errors},null,2));console.log(JSON.stringify({passed:true,sessions:4,levels:checks.length,errors}));
}finally{await browser.close();}
