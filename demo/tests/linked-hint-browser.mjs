import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LINKED_LEVELS,LINKED_CATALOG as catalog} from '../linked-level.js';
import {newAttempt,turnCabin,holdCabin,move} from '../core.js';
import {freshSave,SAVE_KEY} from '../storage.js';
const browser=await chromium.launch({headless:true}),errors=[],checks=[],out=process.env.LINKED_OUT??'/tmp/linked-real-hint';await fs.mkdir(out,{recursive:true});
try{
 for(const [width,height,touch]of [[390,844,false],[320,480,true]])for(const id of [1,2,3,4,5,6]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch}),page=await context.newPage(),cdp=touch?await context.newCDPSession(page):null,tag=`${width}-${height}-L${id}`;
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const save=freshSave(catalog);save.current=newAttempt(LINKED_LEVELS[id-1]);
  // Deliberately start the touch cases away from the author-provided solutions.
  if(touch&&id===5){holdCabin(LINKED_LEVELS[4],save.current,1);turnCabin(LINKED_LEVELS[4],save.current,0);}
  if(touch&&id===6){turnCabin(LINKED_LEVELS[5],save.current);turnCabin(LINKED_LEVELS[5],save.current);assert(move(LINKED_LEVELS[5],save.current,'E',{x:4,y:0,r:0}));}
  await page.addInitScript(({key,save,release})=>{if(!localStorage.getItem(key)){localStorage.setItem(key,JSON.stringify(save));localStorage.setItem(release,'untouched');}},{key:catalog.saveKey,save,release:SAVE_KEY});
  await page.goto('http://127.0.0.1:8766/demo/?sample=linked');await page.waitForFunction(()=>window.render_game_to_text);
  await page.waitForFunction(()=>Object.values(JSON.parse(render_game_to_text()).art).every(s=>s==='ready'));
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const click=async key=>{if(touch)await page.locator('#control-'+key).tap();else await page.locator('#control-'+key).click();await page.waitForTimeout(30);};
  const screen=async p=>{const v=(await read()).viewport,b=await page.locator('canvas').boundingBox();return {x:b.x+v.offsetX+p.x*v.scale,y:b.y+v.offsetY+p.y*v.scale};};
  async function drag(from,to){
   const a=await screen(from),b=await screen(to);
   if(touch){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...a,id:1}]});
    for(let n=1;n<=8;n++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x+(b.x-a.x)*n/8,y:a.y+(b.y-a.y)*n/8,id:1}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   }else{await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:8});await page.mouse.up();}
   await page.waitForTimeout(40);
  }
  assert.equal((await read()).level.id,id,'the fixture must actually load the requested level');
  const kinds=new Set(),states=new Set();let n=0;
  for(;n<35&&(await read()).mode==='play';n++){
   const before=await read(),signature=JSON.stringify([before.pieces,before.heldCabin,before.cabin.turns]);assert(!states.has(signature),'hints must make progress');states.add(signature);
   await click('hint');let s=await read(),h=s.hint;assert.equal(h.status,'ready');assert.deepEqual(s.pieces,before.pieces,'hint never auto-plays');
   if(!kinds.has(h.type)||h.id==='D')await page.screenshot({path:`${out}/${tag}-${n}-${h.type}.png`});kinds.add(h.type);
   if(n===0||h.type==='hold'||h.type==='place'&&s.pieces.find(p=>p.id===h.id).placed){
    await page.reload();await page.waitForFunction(()=>window.render_game_to_text);s=await read();assert.deepEqual(s.hint,h,'revealed hint survives reload');
   }
   if(h.type==='turn'||h.type==='hold'){
    assert(!(await page.locator('#control-'+h.button).isDisabled()));await click(h.button);await page.evaluate(()=>advanceTime(600));
   }else{
    const p=s.pieces.find(p=>p.id===h.id),[cx,cy]=p.cells[0],b=s.level.geometry;
    const from={x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u};
    const to=h.type==='place'?{x:b.x+(h.pose.x+.5)*b.u,y:b.y+(h.pose.y+.5)*b.u}:{x:p.tray.x+p.tray.w/2,y:p.tray.y+p.tray.h/2};
    await drag(from,to);
    assert.deepEqual((await read()).pieces.find(p=>p.id===h.id).placed,h.type==='place'?h.pose:null,'drag commits the promised target, including heavy transfer');
   }
   assert.equal((await read()).hint,null,'a real move clears stale guidance');
  }
  assert.equal((await read()).mode,'launch');assert(kinds.has('turn'));assert(kinds.has('place'));if(id>=5&&!touch)assert(kinds.has('hold'));await page.screenshot({path:`${out}/${tag}-complete.png`});
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY),'untouched');
  checks.push({width,height,id,steps:n,kinds:[...kinds],deviated:touch&&id>=5});await context.close();
 }
 assert.deepEqual(errors,[]);const report={passed:true,checks,errors};await fs.writeFile(`${out}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
