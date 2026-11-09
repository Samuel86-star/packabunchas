import {runtimeCaptureDirectory} from './runtime-capture-output.mjs';
import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {phaseOneCatalog} from '../phase-one/catalog.js';
import {loadGame} from '../phase-one/games.js';
import {OPENING_IDS,OPENING_SAVE_KEY} from '../phase-one/opening.js';
import {freshSlice} from '../phase-one/journey-storage.js';

const base=process.env.OPENING_URL??'http://127.0.0.1:8779/demo/phase-one/opening.html';
const output=process.env.OPENING_SCREEN_DIR?pathToFileURL(resolve(process.env.OPENING_SCREEN_DIR)+'/'):await runtimeCaptureDirectory('phase-one-opening');
await mkdir(output,{recursive:true});
const sourceFiles=['slice.js','slice-view.js','slice-input.js','opening.js','games.js','journey.js','journey-storage.js','jigsaw-levels.js','bridge-levels.js','signal-levels.js','signal.js','signal-hint.js','rules-help.js','slice.css','index.html','opening.html'];
const sourceHashes=async()=>Object.fromEntries(await Promise.all(sourceFiles.map(async name=>[name,createHash('sha256').update(await readFile(new URL('../phase-one/'+name,import.meta.url))).digest('hex')])));
const verifiedSources=await sourceHashes();
const fixtures=JSON.parse(await readFile(new URL('./fixtures/levels-31-40.json',import.meta.url),'utf8'));
const entries=phaseOneCatalog.entries.slice(0,16),errors=[],reports=[],networkErrors=[],requested=new Set();
const requiredPrefix=process.env.SLICE_REQUIRE_PREFIX;
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
page.on('pageerror',error=>errors.push(error.message));
if(requiredPrefix){
 page.on('request',request=>{const url=request.url();requested.add(url.split('?')[0]);if(!url.startsWith(requiredPrefix))networkErrors.push(`Outside package: ${url}`);});
 page.on('response',response=>{if(response.status()>=400)networkErrors.push(`HTTP ${response.status()}: ${response.url()}`);});
}
const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
const settled=()=>page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).ready&&!JSON.parse(render_game_to_text()).hidden);
async function open(name,practice){const url=new URL(base);url.searchParams.set('test',name);if(practice)url.searchParams.set('practice',practice);await page.goto(url.href);await settled();}
async function click(selector){await page.locator(selector).click();await settled();}
async function screenPoint(p){
 await page.evaluate(p=>{const canvas=document.querySelector('canvas'),area=document.getElementById('content'),cr=canvas.getBoundingClientRect(),ar=area.getBoundingClientRect(),y=cr.top+p.y*cr.height/JSON.parse(render_game_to_text()).diagram.height;
 if(y<ar.top+8)area.scrollTop-=ar.top+8-y;if(y>ar.bottom-8)area.scrollTop+=y-(ar.bottom-8);
 },p);
 const s=await state(),r=s.canvasRect;return {x:r.x+p.x*r.width/s.diagram.width,y:r.y+p.y*r.height/s.diagram.height};
}
async function tap(p){const q=await screenPoint(p);await page.mouse.click(q.x,q.y);await settled();}
const center=h=>({x:h.cx??h.x+h.w/2,y:h.cy??h.y+h.h/2});
async function findPiece(id){
 const initial=await state();
 if(initial.kind==='jigsaw')while((await state()).state.page>0)await click('#page-prev');
 if(initial.kind==='packing')while((await state()).diagram.page.page>0)await click('#packing-prev');
 for(let i=0;i<20;i++){
  const s=await state(),hit=s.diagram.hits.find(h=>h.type==='piece'&&h.id===id&&!h.placed)??s.diagram.hits.find(h=>h.type==='piece'&&h.id===id);if(hit)return hit;
  if(s.kind==='packing'){const next=page.locator('#packing-next');if(await next.count()&&!await next.isDisabled())await click('#packing-next');else await click('#packing-prev');}
  else if(s.kind==='jigsaw'){if(!await page.locator('#page-next').isDisabled())await click('#page-next');else await click('#page-prev');}
  else if(s.kind==='signal')await click('#hand-page');else break;
 }
 assert.fail(`No visible piece ${id}: ${JSON.stringify((await state()).diagram)}`);
}
async function piece(id){await tap(center(await findPiece(id)));assert.equal((await state()).selected,id,`selected ${id}`);}
async function drag(from,to,cancel){
 // Scroll both points into view before calculating either screen coordinate.
 await screenPoint(from);await screenPoint(to);const a=await screenPoint(from),b=await screenPoint(to);
 await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:8});
 if(cancel)await page.locator('canvas').dispatchEvent(cancel,{pointerId:1});
 await page.mouse.up();await settled();
}
async function cell(x,y){const s=await state(),g=s.diagram.grid;await tap({x:g.x+(x-(g.camera?.x??0)+.5)*g.u,y:g.y+(y-(g.camera?.y??0)+.5)*g.u});}
async function shot(name,{bottom=false}={}){await page.locator('#content').evaluate((e,bottom)=>e.scrollTop=bottom?e.scrollHeight:0,bottom);await page.screenshot({path:new URL(name,output).pathname});}
async function enter(id){await click(`[data-level="${id}"]`);assert.equal((await state()).current,id);}
async function acknowledge(){assert.equal((await state()).view,'result');await click('#acknowledge');assert.equal((await state()).view,'route');}
async function stroke(path,cancel){
 const g=(await state()).diagram.grid,at=([x,y])=>({x:g.x+(x+.5)*g.u,y:g.y+(y+.5)*g.u});
 const a=await screenPoint(at(path[0]));await page.mouse.move(a.x,a.y);await page.mouse.down();
 for(const p of path.slice(1)){const q=await screenPoint(at(p));await page.mouse.move(q.x,q.y,{steps:2});}
 if(cancel)await page.locator('canvas').dispatchEvent(cancel,{pointerId:1});await page.mouse.up();await settled();
}
async function signalTarget(x,y){
 for(let i=0;i<30;i++){const g=(await state()).diagram.grid,c=g.camera;
 if(x<c.x)await click('#pan-left');else if(x>=c.x+g.cols)await click('#pan-right');else if(y<c.y)await click('#pan-up');else if(y>=c.y+g.rows)await click('#pan-down');else return;
 }assert.fail('Signal target did not become visible');
}
async function signalGestures(width){
 const before=await state(),g=before.diagram.grid;
 const card=before.diagram.hits.find(hit=>hit.type==='piece'&&hit.placed&&hit.id==='A');
 assert(card);
 const edge=await screenPoint({x:card.x+card.w-2,y:card.y+g.u/2});
 const blank=await screenPoint({x:g.x+8.5*g.u,y:card.y+g.u/2});
 const drop=await screenPoint({x:card.x+card.w-2+2*g.u,y:card.y+g.u/2});
 const hint=page.locator('#signal-hint-card');
 await click('#signal-hint');
 assert(await hint.isVisible());
 assert.deepEqual((await state()).diagram.grid,g);
 assert(await page.locator('#tools').evaluate(tools=>new Set([...tools.children].map(button=>button.offsetTop)).size<=2));

 const touch=await page.context().newCDPSession(page);
 const send=(type,p)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{...p,id:1}]:[]});
 await send('touchStart',blank);await send('touchMove',edge);
 assert.equal((await state()).gesture.mode,'pan');
 assert.notDeepEqual((await state()).diagram.grid.camera,g.camera);
 assert.deepEqual((await state()).state,before.state);
 await send('touchMove',blank);await send('touchEnd');
 assert(await hint.isVisible());
 assert.deepEqual((await state()).state,before.state);

 await send('touchStart',edge);await send('touchMove',drop);
 const holding=await state(),preview=holding.diagram.preview;
 assert.equal(holding.gesture.mode,'card');
 assert.deepEqual(preview,{id:'A',x:2,y:0,r:0,valid:true});
 assert.deepEqual(holding.state,before.state);
 await page.screenshot({path:new URL(`${width}-signal-geometry-preview.png`,output).pathname});
 await send('touchEnd');await settled();
 assert.deepEqual((await state()).state.poses.A,{x:preview.x,y:preview.y,r:preview.r});
 assert(await hint.isVisible());
 await click('#undo');assert.deepEqual((await state()).state,before.state);

 await send('touchStart',blank);await send('touchEnd');
 await touch.detach();
 assert(await hint.isHidden());
 assert.deepEqual((await state()).state,before.state);
}
async function openSignalFixture(name,actions){
 const key=`${OPENING_SAVE_KEY}:test:${name}`;
 const game=await loadGame('signal:01'),data=freshSlice(OPENING_IDS);
 let session=game.createSession();
 for(const action of actions)session=game.applyAction(session,action).session;
 data.current=game.id;data.view='play';
 for(const id of OPENING_IDS.slice(0,OPENING_IDS.indexOf(game.id)))data.cleared[id]=true;
 data.sessions[game.id]=game.encode(session);
 await page.evaluate(({key,data})=>localStorage.setItem(key,JSON.stringify(data)),{key,data});
 await open(name);
 return session;
}
async function signalConcreteHint(width,height){
 await page.setViewportSize({width,height});
 const session=await openSignalFixture(`signal-hint-${width}`,[
  {type:'place',id:'H',x:-2,y:-1},{type:'place',id:'E',x:0,y:12},{type:'pan',dx:-2,dy:12},
 ]);
 const hint=page.locator('#signal-hint-card'),more=page.locator('#signal-hint-more');
 await click('#signal-hint');await click('#signal-hint-more');
 await page.waitForFunction(()=>document.querySelector('#signal-hint-more').textContent==='下一步免费');
 assert.equal((await state()).assisted,false);
 await click('#signal-hint-more');
 assert.match(await hint.textContent(),/具体一步 3\/3.*把 F 卡拖到标出的位置/);
 assert.deepEqual((await state()).state,session.state);
 assert.equal((await state()).assisted,true);
 await shot(`${width}-signal-concrete-hint.png`);

 await page.reload();await settled();
 assert(await hint.isHidden());
 await click('#signal-hint');await click('#signal-hint-more');
 assert.equal(await more.textContent(),'回看指引');
 await click('#signal-hint-more');
 const g=(await state()).diagram.grid;
 await drag(center(await findPiece('F')),{x:g.x+3*g.u,y:g.y+4.5*g.u});
 assert.deepEqual((await state()).state.poses.F,{x:0,y:15,r:0});
 assert.match(await hint.textContent(),/这一步已接好，可以译读/);
 await click('#read');
 assert.equal((await state()).view,'result');
 assert.equal((await state()).pendingResult.independent,false);
}
async function failSignalSave(){
 await page.evaluate(()=>{
  const key=JSON.parse(render_game_to_text()).saveKey;
  const write=Storage.prototype.setItem;
  Storage.prototype.setItem=function(name,value){
   if(name===key&&window.failSignalSave)throw Error('injected write failure');
   return write.call(this,name,value);
  };
  window.failSignalSave=true;
 });
}
async function signalSaveRecovery(width,height){
 await page.setViewportSize({width,height});
 await openSignalFixture(`signal-exit-${width}`,[]);
 await click('#hand-page');
 assert.equal((await state()).diagram.page.page,1);
 await failSignalSave();
 await click('#exit');
 assert.equal((await state()).view,'play');
 assert.equal(await page.locator('#notice').textContent(),'排布还没保存。');
 await shot(`${width}-signal-exit-failed.png`);
 await click('#save-recovery');
 await page.evaluate(()=>{window.failSignalSave=false;});
 await click('#pan-down');
 const before=await state();
 await page.reload();await settled();
 assert.deepEqual((await state()).state,before.state);
 assert.equal((await state()).diagram.page.page,1);
 await failSignalSave();
 await click('#settings');await click('#restart');await click('#restart-confirm');
 assert.equal(await page.locator('#notice').textContent(),'新初局还没保存。');
 assert.equal((await state()).diagram.page.page,0);
 await click('#save-recovery');
 assert.deepEqual((await state()).state,before.state);
 assert.equal((await state()).diagram.page.page,1);

 const {level}=await loadGame('signal:01');
 await openSignalFixture(`signal-result-${width}`,level.witness.slice(0,-1));
 await failSignalSave();
 await click('#read');
 const result=(await state()).pendingResult;
 assert.equal((await state()).view,'result');
 assert.equal(await page.locator('#notice').textContent(),'星讯已译读，成果待保存。');
 assert.doesNotMatch(await page.locator('#result-detail').textContent(),/已记入旅途/);
 assert(await page.locator('#acknowledge').isDisabled());
 await shot(`${width}-signal-result-failed.png`);
 await page.evaluate(()=>{window.failSignalSave=false;});
 await click('#retry-save');
 assert.deepEqual((await state()).pendingResult,result);
 await page.evaluate(()=>{window.failSignalSave=true;});
 await click('#acknowledge');
 assert.equal(await page.locator('#notice').textContent(),'返航还没保存。');
 assert.deepEqual((await state()).pendingResult,result);
 await page.evaluate(()=>{window.failSignalSave=false;});
 await click('#retry-save');
 assert.equal((await state()).view,'route');
 assert.equal((await state()).pendingResult,null);
}
async function solve(id){
 const game=await loadGame(id),l=game.level;
 if(game.kind==='packing'){
  const steps=fixtures.candidates.find(item=>item.id===l.id)?.referenceSteps??Object.entries(l.solution).map(([id,pose])=>({type:'place',id,pose}));
  for(const step of steps){
   if(step.type==='turn'){await click(`#cabin-preview-${step.index}`);await click('#cabin-turn');continue;}
   await piece(step.id);
   if(step.type==='remove'){await click('#return-piece');continue;}
   for(let i=0;(await state()).state.rotations[step.id]!==step.pose.r&&i<4;i++)await click('#rotate');
   assert.equal((await state()).state.rotations[step.id],step.pose.r);
   const g=(await state()).diagram.grid;await drag(center(await findPiece(step.id)),{x:g.x+(step.pose.x+.5)*g.u,y:g.y+(step.pose.y+.5)*g.u});
   assert.deepEqual((await state()).state.placements[step.id],step.pose,`${id} ${step.id} placement`);
  }
 }else if(game.kind==='jigsaw'){
  while((await state()).view==='play'){
   const s=await state(),p=l.pieces.find(p=>!s.state.pieces[p.id].placed);assert(p);
   await piece(p.id);for(let i=0;(await state()).state.pieces[p.id].turn!==0&&i<4;i++)await click('#rotate');
   const target=(await state()).diagram.cells.find(c=>c.row===p.row&&c.col===p.col);await tap({x:target.cx,y:target.cy});assert((await state()).state.pieces[p.id].placed);
  }
 }else if(game.kind==='convoy'){for(const path of l.solution)await stroke(path);await click('#run');}
 else for(const action of l.witness){
  if(['trial','read'].includes(action.type)){await click(`#${action.type}`);continue;}
  await piece(action.id);
  if(action.type==='rotate')await click('#rotate');
  else if(action.type==='return')await click('#return-piece');
  else if(game.kind==='signal'){await signalTarget(action.x,action.y);await cell(action.x,action.y);}
  else{const p=(await state()).diagram.cells.find(p=>p.anchor&&p.x===action.x&&p.y===action.y);assert(p);await tap({x:p.cx,y:p.cy});}
 }
 assert.equal((await state()).view,'result',`Completed ${id}`);
}
async function geometry(label){
 const s=await state();assert(s.diagram.hits.every(h=>h.x>=0&&h.y>=0&&h.x+h.w<=s.diagram.width+.1&&h.y+h.h<=s.diagram.height+.1),`${label} hit outside canvas`);
 const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,exit:document.getElementById('exit').getBoundingClientRect().toJSON(),buttons:[...document.querySelectorAll('button:not(:disabled)')].filter(b=>b.checkVisibility()).map(b=>({id:b.id,...b.getBoundingClientRect().toJSON()}))}));
 assert.equal(layout.overflow,false,`${label} page overflow`);assert(layout.exit.bottom<=page.viewportSize().height,`${label} exit`);assert(layout.buttons.every(b=>b.width>=44&&b.height>=44),`${label} touch target ${JSON.stringify(layout.buttons)}`);
}
try{
 await open('opening-browser');
 // Sentinel is a separate old-entry key, never a main-progression state injection.
 const oldKey='packabunchas.phase-one.slice.v1',oldBytes=await page.evaluate(k=>localStorage.getItem(k),oldKey);
 await page.evaluate(k=>localStorage.setItem(k,'old-five-station-sentinel'),oldKey);
 await shot('390-route.png');assert.equal(await page.locator('[data-level]').count(),16);
 for(let index=0;index<entries.length;index++){
  const entry=entries[index];console.log(`Opening ${index+1}/16 ${entry.id}`);
  for(const later of entries.slice(index+1))assert(await page.locator(`[data-level="${later.id}"]`).isDisabled(),`Premature unlock ${later.id}`);
  await enter(entry.id);await geometry(entry.id);await shot(`390-${entry.id.replace(':','-')}.png`);
  if(index===0){
   await piece('A');const g=(await state()).diagram.grid,before=(await state()).state;
   await drag(center(await findPiece('A')),{x:g.x+g.u/2,y:g.y+g.u/2},'lostpointercapture');assert.deepEqual((await state()).state,before);assert.equal((await state()).gesture,null);
   await cell(0,0);const placed=(await state()).state;await click('#exit');await page.reload();await settled();await enter(entry.id);assert.deepEqual((await state()).state,placed);await click('#undo');
  }
  if(entry.id==='packing:31'){
   const before=(await state()).state,locked=(await state()).diagram.hits.find(h=>h.type==='fixed-piece');assert(locked,'Fixed identity hit');
   await drag(center(locked),{x:10,y:10});assert.deepEqual((await state()).state,before);assert.equal((await state()).selected,null);
   await click('#cabin-preview-0');assert.deepEqual((await state()).state,before);assert((await state()).diagram.preview);await shot('390-packing-preview.png');await click('#help');assert.equal((await state()).ui.cabinPreview,null);assert.deepEqual((await state()).state,before);await click('#panel-close');
   await click('#cabin-preview-0');await click('#cabin-cancel');assert.deepEqual((await state()).state,before);
   await click('#cabin-preview-0');await click('#cabin-turn');assert.notDeepEqual((await state()).state,before);await click('#undo');assert.deepEqual({...((await state()).state),moves:before.moves},before);
  }
  if(entry.id==='packing:33'){await piece('D');const before=(await state()).state;assert(await page.locator('#rotate').isDisabled());await page.locator('canvas').press('r');assert.deepEqual((await state()).state,before);}
  if(entry.kind==='convoy'){
   const before=(await state()).state.tracks;await stroke((await loadGame(entry.id)).level.solution[0],'pointercancel');assert.deepEqual((await state()).state.tracks,before);await click('#run');assert.equal((await state()).view,'play');assert.notEqual((await state()).state.report.status,'success');await click('#undo');
  }
  if(entry.id==='bridge:01'){
   const before=(await state()).state,hit=(await state()).diagram.hits.findLast(h=>h.type==='piece'&&h.placed&&h.id==='A');assert(hit);await tap(center(hit));assert.notEqual((await state()).state.turns.A,before.turns.A);await click('#undo');assert.deepEqual((await state()).state,before);
  }
  if(entry.id==='bridge:02'){
   const before=await state();await drag({x:35,y:35},{x:100,y:35},'pointercancel');assert.equal((await state()).ui.bridgeYaw,before.ui.bridgeYaw);assert.deepEqual((await state()).state,before.state);await drag({x:35,y:35},{x:100,y:35});const after=await state();assert.notEqual(after.ui.bridgeYaw,before.ui.bridgeYaw);assert.deepEqual(after.state,before.state);assert.equal(after.historyLength,before.historyLength);assert.equal(after.moves,before.moves);
  }
  if(entry.id==='signal:02'){
   const before=(await state()).state;const g=(await state()).diagram.grid;await drag({x:g.x+8*g.u,y:g.y+4*g.u},{x:g.x+6*g.u,y:g.y+3*g.u},'pointercancel');assert.deepEqual((await state()).state,before);await drag({x:g.x+8*g.u,y:g.y+4*g.u},{x:g.x+6*g.u,y:g.y+3*g.u});const after=(await state()).state;assert.notDeepEqual(after.camera,before.camera);assert.deepEqual(after.poses,before.poses);assert.deepEqual(after.turns,before.turns);
  }
  if(entry.id==='signal:01')await signalGestures(390);
  await solve(entry.id);await shot(`390-${entry.id.replace(':','-')}-result.png`);
  if(index===0){const pending=(await state()).pendingResult;await page.reload();await settled();assert.equal((await state()).view,'result');assert.deepEqual((await state()).pendingResult,pending);}
  await acknowledge();assert.equal(Object.keys((await state()).cleared).length,index+1);
 }
 const completed=(await state()).cleared;await page.reload();await settled();assert.deepEqual((await state()).cleared,completed);await shot('390-route-complete.png');
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),oldKey),'old-five-station-sentinel');await page.evaluate(({key,bytes})=>bytes===null?localStorage.removeItem(key):localStorage.setItem(key,bytes),{key:oldKey,bytes:oldBytes});
 reports.push({name:'16-real-input-sequential-unlocks-result-resume-old-save-isolation',passed:true});
 reports.push({name:'preview-cancel-undo-fixed-heavy-lostcapture-trial-camera-signal-side-rotation',passed:true});
 for(const [width,height] of [[320,568],[390,844],[430,932]]){
  await page.setViewportSize({width,height});
  for(const id of ['packing:34','convoy:02','bridge:02','signal:02']){await enter(id);await geometry(`${width} ${id}`);await shot(`${width}-${id.replace(':','-')}-layout.png`);if(width===320&&id==='signal:02')await signalGestures(width);await click('#exit');}
  for(const id of ['jigsaw:07','jigsaw:21','bridge:04']){
   await open(`practice-${width}-${id.replace(':','-')}`,id);if((await state()).view==='route')await enter(id);await geometry(`${width} practice ${id}`);await shot(`${width}-practice-${id.replace(':','-')}.png`);
   if(width===320&&id.startsWith('jigsaw'))await shot(`${width}-practice-${id.replace(':','-')}-tray.png`,{bottom:true});
   if(id.startsWith('jigsaw')){const before=(await state()).state;assert((await state()).diagram.page.pageCount>1);await click('#page-next');assert.notEqual((await state()).state.page,before.page);await click('#page-prev');assert.deepEqual((await state()).state,before);}
   if(width===390){await solve(id);await acknowledge();}
  }
  await open('opening-browser');
 }
 reports.push({name:'320x568-390x844-430x932-larger-boards-and-real-jigsaw-pagination',passed:true});
 reports.push({name:'signal-card-edge-blank-pan-return-hint-and-displayed-grid-commit',passed:true});
 for(const id of ['jigsaw:03','jigsaw:04','bridge:03','signal:03','signal:04']){await open(`practice-${id.replace(':','-')}`,id);if((await state()).view==='route')await enter(id);await solve(id);await acknowledge();}
 reports.push({name:'additional-first-chapter-candidate-practice-real-input',passed:true});
 await signalConcreteHint(320,568);
 await signalConcreteHint(390,844);
 reports.push({name:'signal-concrete-hint-alternate-route-claim-reload-and-apply',passed:true});
 await signalSaveRecovery(320,568);
 await signalSaveRecovery(390,844);
 reports.push({name:'signal-exit-reset-result-and-return-save-recovery-with-persisted-tray-page',passed:true});
 assert.deepEqual(errors,[]);assert.deepEqual(networkErrors,[]);assert.deepEqual(await sourceHashes(),verifiedSources,'Runtime sources changed during browser verification');
 const verification={source:'Current browser development entry, isolated test/practice localStorage; main 16 progression uses real mouse/button inputs. No native-device or final-art approval claim.',viewports:['320x568','390x844','430x932'],sourceHashScope:'Repository runtime files; packaged byte equivalence requires the separate package checks.',sourceHashes:verifiedSources,...(requiredPrefix?{deployment:'standalone package under URL subdirectory',requestedFiles:requested.size,networkErrors}:{}),reports,pageErrors:errors};
 await writeFile(new URL('verification.json',output),JSON.stringify(verification,null,2)+'\n');console.log(JSON.stringify(verification,null,2));
}catch(error){await writeFile(new URL('failure-state.json',output),JSON.stringify(await state(),null,2));await page.screenshot({path:new URL('failure.png',output).pathname});throw error;}
finally{await browser.close();}
