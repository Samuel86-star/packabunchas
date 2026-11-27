import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PACKING_CAMPAIGN as catalog} from '../packing-campaign.js';
import {newAttempt,move,rotate,cabinTurnStatus,turnCabin} from '../core.js';
import {SAVE_KEY,freshSave} from '../storage.js';
import {PACKING_SAVE_KEY} from '../packing-storage.js';
const browser=await chromium.launch({headless:true}),out=process.env.PACKING_OUT??'/tmp/packing-interaction',checks=[],errors=[];
await fs.mkdir(out,{recursive:true});
try{
for(const [width,height] of [[390,844],[320,568],[430,932]]){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true});const page=await context.newPage();
 page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`)});
 await context.addInitScript(({key})=>{const write=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===key&&window.failPackingSave)throw Error('injected storage failure');return write.call(this,k,v);};},{key:PACKING_SAVE_KEY});
 await page.goto(`${process.env.GAME_BASE_URL??'http://127.0.0.1:8779'}/demo/`);
 const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
 async function ready(){await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');await page.waitForTimeout(60);}
 async function flush(ms=0){await page.evaluate(ms=>window.advanceTime(ms),ms);await ready();}
 async function seed(id,attempt=newAttempt(catalog.levels[id-1])){const save=freshSave(catalog);save.current=attempt;save.cleared=Object.fromEntries(catalog.levels.filter(l=>l.id<id).map(l=>[l.id,true]));save.sound=false;save.music=false;save.reducedMotion=true;await page.evaluate(({save,old,key})=>{localStorage.removeItem(key);localStorage.setItem(old,JSON.stringify(save));},{save,old:SAVE_KEY,key:PACKING_SAVE_KEY});await page.reload();await ready();await click('home-continue');await ready();assert.equal((await state()).level.id,id);}
 const point=(p,s)=>({x:s.viewport.offsetX+p.x*s.viewport.scale,y:s.viewport.offsetY+p.y*s.viewport.scale});
 async function button(id){const s=await state(),b=s.buttons.find(b=>b.id===id);assert(b,`button ${id}`);return {b,p:point({x:b.x+b.w/2,y:b.y+b.h/2},s)};}
 async function click(id){const {b,p}=await button(id);assert(!b.disabled,`enabled ${id}`);await page.touchscreen.tap(p.x,p.y);await flush();}
 async function piecePoint(id){const s=await state(),p=s.pieces.find(p=>p.id===id);assert(p?.visible);return point({x:p.view.x+(p.cells[0][0]+.5)*p.view.u,y:p.view.y+(p.cells[0][1]+.5)*p.view.u},s);}
 async function select(id){const p=await piecePoint(id);await page.mouse.click(p.x,p.y);await flush();assert.equal((await state()).selected,id);}
 async function drag(id,target,{touch=false}={}){
  const s=await state(),p=s.pieces.find(p=>p.id===id),from=await piecePoint(id),b=s.level.geometry;
  const to=target==='tray'?point({x:s.tray.bounds.x+s.tray.bounds.w/2,y:s.tray.bounds.y+s.tray.bounds.h*.5},s):target==='outside'?{x:width-2,y:75}:point({x:b.x+(target.x+p.cells[0][0]+.5)*b.u,y:b.y+(target.y+p.cells[0][1]+.5+(touch?.25:0))*b.u},s);
  if(touch){const client=await context.newCDPSession(page);const send=(type,x,y)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:31}]});await send('touchStart',from.x,from.y);for(let i=1;i<=8;i++)await send('touchMove',from.x+(to.x-from.x)*i/8,from.y+(to.y-from.y)*i/8);await send('touchEnd',to.x,to.y);await client.detach();}
  else {await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:8});await page.mouse.up();}
  await flush();
 }
 const shot=name=>page.screenshot({path:`${out}/${width}-${name}.png`});
 await seed(4);await shot('opening');await select('A');await shot('selected');const s0=await state();await drag('A','outside');assert.equal((await state()).undoCount,s0.undoCount);assert.equal((await state()).pieces.find(p=>p.id==='A').placed,null);
 // Ask the actual rule solver only to supply a legal drag fixture; UI commits it.
 const {requestPackingStep}=await import('../packing-guidance.js');const hint=await requestPackingStep(catalog.levels[3],newAttempt(catalog.levels[3]),{now:()=>0});assert.equal(hint.status,'ready');const id=hint.step.id;
 if(hint.step.type==='place'){await drag(id,hint.step.pose,{touch:true});assert((await state()).pieces.find(p=>p.id===id).placed);await drag(id,'tray');assert.equal((await state()).pieces.find(p=>p.id===id).placed,null);await click('undo');assert((await state()).pieces.find(p=>p.id===id).placed);}
 await seed(4);await select('A');const r=(await state()).pieces.find(p=>p.id==='A').rotation;await click('rotate-near');assert.equal((await state()).pieces.find(p=>p.id==='A').rotation,(r+1)%4);await click('rotate');assert.equal((await state()).pieces.find(p=>p.id==='A').rotation,(r+2)%4);await click('undo');
 await click('hint');assert.equal((await state()).packing.guidance.layer,'observe');assert.equal((await state()).assisted,false);await click('hint-next');assert.equal((await state()).packing.guidance.layer,'relation');await shot('hint-relation');await click('hint-next');await page.waitForTimeout(100);await flush();assert((await state()).packing.guidance.target);assert.equal((await state()).assisted,true);await shot('hint-step');await click('hint-collapse');const folded=await state();assert(folded.packing.guidance.target);await click('rotate');assert.equal((await state()).packing.guidance,null);await click('undo');assert.equal((await state()).packing.guidance,null);
 await click('menu');await shot('menu');assert.deepEqual((await state()).buttons.map(b=>b.id),['modal-music','modal-sound','modal-motion','modal-rules','modal-restart-confirm','modal-resume']);const soundBefore=(await state()).audio.sfx;await click('modal-sound');assert.equal((await state()).audio.sfx,!soundBefore);assert.equal((await state()).modal,'menu');await click('modal-sound');await click('modal-restart-confirm');assert.equal((await state()).modal,'restart-confirm');await click('modal-0');assert.equal((await state()).modal,'menu');await click('modal-rules');assert.equal((await state()).packing.guidance.kind,'tutorial');await click('teaching-collapse');
 await seed(35);const slots=(await state()).pieces.filter(p=>!p.locked).map(p=>[p.id,p.originalPage,p.originalSlot]);await click('page-next');assert.equal((await state()).packing.page,1);await shot('page2');await click('back');assert.equal((await state()).mode,'home');await click('home-continue');assert.equal((await state()).packing.page,1);assert.deepEqual((await state()).pieces.filter(p=>!p.locked).map(p=>[p.id,p.originalPage,p.originalSlot]),slots);
 // Construct a real cross-cabin blocker through normal UI, then clear it.
 await seed(36);await drag('D',{x:1,y:2});assert((await state()).pieces.find(p=>p.id==='D').placed);let blocked=await button('turn-0');assert(!blocked.b.disabled);const blockedHistory=(await state()).undoCount;
 await page.mouse.move(blocked.p.x,blocked.p.y);await page.mouse.down();await flush();assert((await state()).packing.cabinPreview.blocked.includes('D'));assert((await state()).packing.cabinPreview.rejection.boundaries.length);await shot('cabin-blocked');await page.mouse.up();await flush();assert.equal((await state()).undoCount,blockedHistory);await drag('D','tray');assert(!(await button('turn-0')).b.disabled);
 // Browser touch cancellation and a second finger withdraw an uncommitted preview.
 {const cd=await context.newCDPSession(page),p=(await button('turn-0')).p,n=(await state()).undoCount;
  await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...p,id:21}]});await flush();assert((await state()).packing.cabinPreview);
  await cd.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await flush();assert.equal((await state()).packing.cabinPreview,null);assert.equal((await state()).undoCount,n);
  await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...p,id:21}]});await flush();await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...p,id:21},{x:width-5,y:height/2,id:22}]});await flush();assert.equal((await state()).packing.cabinPreview,null);await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await flush();assert.equal((await state()).undoCount,n);await cd.detach();
 }
 for(const levelId of [35,36,37,39,51]){
  await seed(levelId);let before=await state();assert.equal(before.buttons.some(b=>b.id.startsWith('hold-')),[37,39,51].includes(levelId));
  if(levelId===51)assert.equal(before.heldCabin,0);
  const turnId=before.buttons.find(b=>b.id.startsWith('turn-')&&!b.disabled)?.id;assert(turnId);const {p}=await button(turnId);
  await page.mouse.move(p.x,p.y);await page.mouse.down();await flush();assert((await state()).packing.cabinPreview);assert.equal((await state()).undoCount,before.undoCount);await shot(`p${levelId}-preview`);await page.mouse.up();await flush();assert.equal((await state()).undoCount,before.undoCount+1);assert.equal((await state()).packing.cabinPreview,null);
  before=await state();const b2=await button(turnId);await page.mouse.move(b2.p.x,b2.p.y);await page.mouse.down();await flush();await page.mouse.move(1,1);await page.mouse.move(b2.p.x,b2.p.y);await page.mouse.up();await flush();assert.equal((await state()).undoCount,before.undoCount,'move-out permanently cancels');
  await page.mouse.move(b2.p.x,b2.p.y);await page.mouse.down();await flush();await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await page.mouse.up();await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await flush();assert.equal((await state()).undoCount,before.undoCount,'blur cancels');
  if(levelId===37){await click('hold-0');assert.equal((await state()).heldCabin,0);await shot('locked');await click('hold-0');assert.equal((await state()).heldCabin,null);}
  if(levelId===39){await click('menu');await click('modal-rules');await shot('p39-guidance');}
 }
 // Failure injection changes storage availability only; actual pointer moves still solve P01.
 await seed(1);await page.evaluate(()=>{window.failPackingSave=true;});await drag('A',{x:0,y:0});assert((await state()).saveWarning);await drag('B',{x:0,y:0});assert((await state()).notice);assert((await state()).saveWarning);await shot('save-error');await drag('B',{x:0,y:1});let pending=await state();assert.equal(pending.mode,'play');assert.equal(pending.packing.savingCompletion,true);assert(!pending.progress.cleared.includes(1));await shot('save-pending');await page.evaluate(()=>{window.failPackingSave=false;});await click('retry-save');assert.equal((await state()).mode,'launch');assert((await state()).progress.cleared.includes(1));await shot('complete');await click('skip');assert.equal((await state()).mode,'chapter');const done=await state();await page.evaluate(()=>{window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('focus'));});await flush();assert.deepEqual((await state()).progress,done.progress);const raw=await page.evaluate(key=>localStorage.getItem(key),PACKING_SAVE_KEY);assert.equal(JSON.parse(raw).current.levelId,2);
 checks.push({width,height,drag:true,touch:true,rotation:true,hints:true,menu:true,slots:true,cabins:[35,36,37,39,51],saveGate:true});await context.close();
}
assert.deepEqual(errors,[]);await fs.writeFile(`${out}/report.json`,JSON.stringify({checks,errors},null,2));console.log(JSON.stringify({passed:true,checks}));
}finally{await browser.close();}
