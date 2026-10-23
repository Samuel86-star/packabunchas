import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LINKED_LEVELS,LINKED_CATALOG as catalog} from '../linked-level.js';
import {newAttempt,turnCabin,move} from '../core.js';
import {nextLinkedHint,applyLinkedStep} from '../linked-hint.js';
import {freshSave} from '../storage.js';
const browser=await chromium.launch({headless:true}),errors=[],checks=[],out=process.env.LINKED_OUT??'/tmp/linked-hint-touch';
await fs.mkdir(out,{recursive:true});
try{
 for(const [width,height]of [[320,480],[375,548],[390,844]])for(const [id,steps,kind]of [[5,1,'hold'],[5,2,'turn'],[5,4,'load'],[6,6,'transfer'],[6,0,'remove']]){
  const level=LINKED_LEVELS[id-1],save=freshSave(catalog);save.current=newAttempt(level);
  if(kind==='remove'){
   turnCabin(level,save.current);turnCabin(level,save.current);assert(move(level,save.current,'E',{x:4,y:0,r:0}));
   for(let n=0;n<8&&nextLinkedHint(level,save.current).type!=='remove';n++)assert(applyLinkedStep(level,save.current,nextLinkedHint(level,save.current)));
   assert.equal(nextLinkedHint(level,save.current).type,'remove');
  }else for(let n=0;n<steps;n++)assert(applyLinkedStep(level,save.current,nextLinkedHint(level,save.current)));
  // Guidance must remain legible without animation or celebration effects.
  save.feedback=false;save.reducedMotion=true;
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true}),page=await context.newPage(),cdp=await context.newCDPSession(page),tag=`${width}-${height}-L${id}-${kind}`;
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(({key,save})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(save));},{key:catalog.saveKey,save});
  await page.goto(`${process.env.GAME_BASE_URL??'http://127.0.0.1:8766'}/demo/?sample=linked`);await page.waitForFunction(()=>window.render_game_to_text);
  await page.waitForFunction(()=>Object.values(JSON.parse(render_game_to_text()).art).every(s=>s==='ready'));
  await page.evaluate(async()=>{
   const {linkedUI}=await import('./linked-ui.js');
   for(const key of ['note','hints']){
    const original=linkedUI[key];linkedUI[key]=(api,ui,v)=>{window['painted_'+key]=[];original({...api,text:(...args)=>{window['painted_'+key].push(args);api.text(...args);}},ui,v);};
   }
  });
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const painted=()=>page.evaluate(()=>({note:window.painted_note.map(a=>a[0]),hints:window.painted_hints.map(a=>a[0])}));
  const screen=async p=>{const v=(await read()).viewport,b=await page.locator('canvas').boundingBox();return {x:b.x+v.offsetX+p.x*v.scale,y:b.y+v.offsetY+p.y*v.scale};};
  const touch=async(type,p)=>{await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{...await screen(p),id:1}]:[]});await page.waitForTimeout(30);};
  const start=async p=>{const [x,y]=p.cells[0];await touch('touchStart',{x:p.view.x+(x+.5)*p.view.u,y:p.view.y+(y+.5)*p.view.u});};
  assert.equal((await read()).level.id,id);await page.locator('#control-hint').tap();
  const before=await read(),h=before.hint;
  await page.screenshot({path:`${out}/${tag}-hint.png`});
  if(h.button){
   await page.locator('#control-'+h.button).tap();await page.evaluate(()=>advanceTime(600));assert.equal((await read()).hint,null);
  }else{
   const p=before.pieces.find(p=>p.id===h.id),b=before.level.geometry;
   // Wrong companion never earns a release cue; cancelling preserves the hint.
   const wrong=before.pieces.find(p=>!p.locked&&p.id!==h.id&&!p.placed);
   await start(wrong);await touch('touchMove',{x:wrong.view.x+wrong.view.w/2+12,y:wrong.view.y+wrong.view.h/2-12});
   assert.equal((await painted()).note[0],'这一步要拖动①伙伴');await touch('touchCancel');assert.deepEqual((await read()).hint,h);
   await start(p);await touch('touchMove',{x:b.x+b.w/2,y:b.y+b.h+30});
   assert(!(await painted()).note[0].includes('已对齐'));assert((await painted()).hints.includes('②'),'destination stays marked even when the compact layout omits the long label');
   await page.screenshot({path:`${out}/${tag}-aim.png`});
   const to=h.type==='place'?{x:b.x+(h.pose.x+.5)*b.u,y:b.y+(h.pose.y+.5)*b.u}:{x:p.tray.x+p.tray.w/2,y:p.tray.y+p.tray.h/2};
   await touch('touchMove',to);
   if(h.type==='place'){assert.deepEqual((await read()).preview.pose,h.pose);assert.equal((await painted()).note[0],'✓ 已对齐，松手放下');}
   const finger=await screen(to);
   await page.evaluate(({x,y})=>{const el=document.createElement('div');el.id='test-finger';el.style.cssText=`position:fixed;pointer-events:none;z-index:9999;left:${x-28}px;top:${y-22}px;width:56px;height:76px;border-radius:28px;background:#404b50e8;border:1px solid #c7d3d4;color:white;font:10px sans-serif;text-align:center;padding-top:30px;box-sizing:border-box`;el.textContent='模拟手指';document.body.append(el);},finger);
   // While dragging, the status temporarily replaces the title, rather than
   // staying in the lower instruction lane underneath the player's finger.
   const noteY=await page.evaluate(()=>window.painted_hints.at(-1)[2]),note=await screen({x:195,y:noteY});
   assert(finger.y-22>note.y+8,'release status clears the simulated finger');
   assert(Math.abs(noteY*(await read()).viewport.scale-49)<.01);
   await page.screenshot({path:`${out}/${tag}-finger.png`});await page.locator('#test-finger').evaluate(el=>el.remove());
   await touch('touchCancel');assert.deepEqual((await read()).hint,h);assert((await painted()).hints.includes('①'));
   await start(p);await touch('touchMove',to);await touch('touchEnd');
   assert.deepEqual((await read()).pieces.find(p=>p.id===h.id).placed,h.type==='place'?h.pose:null);assert.equal((await read()).hint,null);
  }
  checks.push({width,height,id,kind,passed:true});await context.close();
 }
 assert.deepEqual(errors,[]);const report={passed:true,checks,errors,occlusion:'56×76 CSS px simulated finger; not a physical-device usability trial'};
 await fs.writeFile(`${out}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
