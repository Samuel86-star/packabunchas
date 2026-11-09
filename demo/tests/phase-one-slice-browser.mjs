import {runtimeCaptureDirectory} from './runtime-capture-output.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
const base=process.env.SLICE_URL??'http://127.0.0.1:8779/demo/phase-one/';
const output=process.env.SLICE_SCREEN_DIR?pathToFileURL(resolve(process.env.SLICE_SCREEN_DIR)+'/'):await runtimeCaptureDirectory('phase-one-slice');await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true});
const errors=[],reports=[],networkErrors=[],requested=new Set();
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});page.on('pageerror',e=>errors.push(e.message));
// A packaged run must resolve every request inside its own deployment prefix.
// The deliberately aborted image below has no HTTP response and is tested by
// the retry scenario, not treated as a missing package file.
const requiredPrefix=process.env.SLICE_REQUIRE_PREFIX;
const deferredModules=['phase-one/jigsaw.js','starport-convoy/model.js','phase-one/bridge.js','phase-one/signal.js'];
function assertDeferredModules(unvisited){if(requiredPrefix)for(const path of unvisited)assert(![...requested].some(url=>url.endsWith('/'+path)),`Unvisited gameplay module loaded early: ${path}`);}
if(requiredPrefix){
 page.on('request',request=>{const url=request.url();requested.add(url.split('?')[0]);if(!url.startsWith(requiredPrefix))networkErrors.push(`Outside package: ${url}`);});
 page.on('response',response=>{if(response.status()>=400)networkErrors.push(`HTTP ${response.status()}: ${response.url()}`);});
}
const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
const settled=()=>page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).ready&&!JSON.parse(render_game_to_text()).hidden);
async function open(name){await page.goto(`${base}?test=${name}`);await settled();}
async function click(selector){await page.locator(selector).click();await settled();}
async function screenPoint(p){
 await page.evaluate(p=>{const canvas=document.querySelector('canvas'),area=document.getElementById('content'),cr=canvas.getBoundingClientRect(),ar=area.getBoundingClientRect(),y=cr.top+p.y*cr.height/JSON.parse(render_game_to_text()).diagram.height;
 if(y<ar.top+8)area.scrollTop-=ar.top+8-y;if(y>ar.bottom-8)area.scrollTop+=y-(ar.bottom-8);
 },p);
 const s=await state(),r=s.canvasRect;return {x:r.x+p.x*r.width/360,y:r.y+p.y*r.height/s.diagram.height};
}
async function tap(p){const q=await screenPoint(p);await page.mouse.click(q.x,q.y);await settled();}
async function piece(id){const s=await state(),h=s.diagram.hits.find(h=>h.type==='piece'&&h.id===id);assert(h,`piece ${id}`);await tap({x:h.cx??h.x+h.w/2,y:h.cy??h.y+h.h/2});}
async function dragPiece(id,target){const h=(await state()).diagram.hits.find(h=>h.type==='piece'&&h.id===id);const from=await screenPoint({x:h.cx??h.x+h.w/2,y:h.cy??h.y+h.h/2}),to=await screenPoint(target);await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:6});await page.mouse.up();await settled();}
async function cell(x,y){const s=await state(),g=s.diagram.grid;await tap({x:g.x+(x-(g.camera?.x??0)+.5)*g.u,y:g.y+(y-(g.camera?.y??0)+.5)*g.u});}
async function shot(name){await page.locator('#content').evaluate(e=>e.scrollTop=0);await page.screenshot({path:new URL(name,output).pathname});}
async function routeAfterResult(){assert.equal((await state()).view,'result');await click('#acknowledge');assert.equal((await state()).view,'route');}
async function stroke(path,cancel=false){const s=await state(),g=s.diagram.grid;const center=([x,y])=>({x:g.x+(x+.5)*g.u,y:g.y+(y+.5)*g.u});const start=await screenPoint(center(path[0]));await page.mouse.move(start.x,start.y);await page.mouse.down();for(const cell of path.slice(1)){const q=await screenPoint(center(cell));await page.mouse.move(q.x,q.y,{steps:1});}
 if(cancel)await page.locator('canvas').dispatchEvent('pointercancel',{pointerId:1});await page.mouse.up();await settled();}
try{
 await open('journey-browser');await shot('390-route.png');assert.equal(await page.locator('#stop-jigsaw').isDisabled(),true);
 const startup=await state();assert.deepEqual(startup.resources.ids,['sky','paper']);
 assertDeferredModules(deferredModules);
 await click('#stop-packing');await shot('390-packing.png');assert.deepEqual((await state()).resources.ids,['sky','paper','hull']);
 assertDeferredModules(deferredModules);
 await piece('A');await cell(0,0);const placed=(await state()).state.placements;
 await click('#exit');await page.reload();await settled();await click('#stop-packing');assert.deepEqual((await state()).state.placements,placed);
 await click('#undo');assert.deepEqual((await state()).state.placements,{});const target=(await state()).diagram.cells.find(p=>p.x===0&&p.y===0);await dragPiece('A',{x:target.cx,y:target.cy});await piece('B');await cell(0,1);await routeAfterResult();
 await click('#stop-jigsaw');await shot('390-jigsaw.png');assert.deepEqual((await state()).resources.ids,['sky','paper','picture']);
 assertDeferredModules(deferredModules.slice(1));
 await click('#reference');assert.equal((await state()).ui.reference,true);await click('#reference');
 await piece('r2c1');const before=structuredClone((await state()).state);const wrong=(await state()).diagram.cells.find(p=>p.row===0&&p.col===0);await tap({x:wrong.cx,y:wrong.cy});assert.deepEqual((await state()).state,before);
 for(const id of ['r2c1','r0c1','r1c1']){await piece(id);const row=Number(id[1]),col=Number(id[3]),p=(await state()).diagram.cells.find(p=>p.row===row&&p.col===col);if(id==='r2c1')await dragPiece(id,{x:p.cx,y:p.cy});else await tap({x:p.cx,y:p.cy});}
 await routeAfterResult();await click('#stop-convoy');await shot('390-convoy.png');
 assertDeferredModules(deferredModules.slice(2));
 const tracks=(await state()).state.tracks;await stroke([[1,2],[1,3]],true);assert.deepEqual((await state()).state.tracks,tracks);
 await stroke([[0,2],[1,2],[1,3],[4,3],[4,2]]);await shot('390-convoy-built.png');assert.equal((await state()).view,'play');await click('#run');await routeAfterResult();
 await click('#stop-bridge');await shot('390-bridge.png');await piece('B');const p=(await state()).diagram.cells.find(p=>p.anchor&&p.x===2&&p.y===1);await tap({x:p.cx,y:p.cy});assert.equal((await state()).view,'play');
 assertDeferredModules(deferredModules.slice(3));
 await click('#observe');await shot('390-bridge-lower.png');await click('#exit');await page.reload();await settled();await click('#stop-bridge');assert.deepEqual((await state()).state.poses.B,{x:2,y:1,z:0});await click('#trial');await routeAfterResult();
 await click('#stop-signal');await shot('390-signal.png');await piece('E');await click('#pan-down');await click('#pan-down');await cell(0,12);
 await piece('F');await click('#pan-down');await cell(0,15);await piece('G');await click('#pan-down');await cell(0,18);
 const signal=(await state()).state;assert.equal(Object.keys(signal.poses).length,7);await shot('390-signal-built.png');await click('#read');await shot('390-result.png');await routeAfterResult();
 assert.equal(Object.keys((await state()).cleared).length,5);await shot('390-route-complete.png');
 const saved=await state();await page.reload();await settled();assert.deepEqual((await state()).cleared,saved.cleared);assert.equal((await state()).resources.residentCount,2);
 reports.push({name:'five-kind-real-input-journey',passed:true});
 if(requiredPrefix)reports.push({name:'unvisited-gameplay-modules-deferred',passed:true});
 // Repeated page changes should return to the same live image set, not grow it.
 const routeBytes=(await state()).resources.decodedRGBABytes;
 for(let i=0;i<3;i++)for(const kind of ['packing','jigsaw','convoy','bridge','signal']){await click(`#stop-${kind}`);await click('#exit');assert.equal((await state()).resources.decodedRGBABytes,routeBytes);}
 reports.push({name:'15-page-roundtrips-bounded-owned-images',routeBytes,passed:true});
 // Read-only help and explicit restart are exercised against already completed
 // levels reached above through real input, so replay must retain the ledger.
 const completionLedger=(await state()).cleared;
 const durable=async()=>page.evaluate(()=>localStorage.getItem(JSON.parse(render_game_to_text()).saveKey));
 for(const kind of ['packing','jigsaw','convoy','bridge','signal']){
  await click(`#stop-${kind}`);const initial=(await state()).state;
  if(kind==='packing'){await piece('A');await cell(0,0);}
  if(kind==='jigsaw'){await piece('r2c1');await click('#rotate');}
  if(kind==='convoy')await stroke([[1,2],[1,3]]);
  if(kind==='bridge'){await piece('A');await click('#return-piece');}
  if(kind==='signal')await click('#pan-down');
  const changed=(await state()).state,bytes=await durable();assert.notDeepEqual(changed,initial);
  await click('#help');assert.equal((await state()).panel,'help');assert.equal((await state()).assisted,false);
  assert.equal(await durable(),bytes);assert.deepEqual((await state()).state,changed);
  await shot(`390-${kind}-help.png`);
  // Native modal focus remains inside and shortcuts cannot edit the board.
  await page.keyboard.press('r');await page.keyboard.press('z');
  for(let i=0;i<8;i++){await page.keyboard.press('Tab');assert(await page.evaluate(()=>document.getElementById('panel').contains(document.activeElement)));}
  assert.deepEqual((await state()).state,changed);await page.keyboard.press('Escape');assert.equal((await state()).panel,null);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'help');
  await click('#settings');await click('#restart');assert.equal(await page.evaluate(()=>document.activeElement.id),'panel-close');
  await page.keyboard.press('Enter');assert.equal((await state()).panel,null);assert.equal(await durable(),bytes);
  await click('#settings');await click('#restart');await shot(`390-${kind}-restart.png`);
  await page.keyboard.press('Escape');assert.deepEqual((await state()).state,changed);assert.equal(await durable(),bytes);
  await click('#settings');await click('#restart');
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));assert.equal((await state()).panel,null);
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await settled();assert.deepEqual((await state()).state,changed);
  await click('#settings');await click('#restart');await click('#restart-confirm');assert.equal((await state()).panel,null);
  assert.deepEqual((await state()).state,initial);assert.equal((await state()).selected,initial.selected??null);assert.equal((await state()).historyLength,0);
  assert.deepEqual((await state()).cleared,completionLedger);await click('#undo');assert.deepEqual((await state()).state,initial);
  await page.reload();await settled();assert.deepEqual((await state()).state,initial);assert.deepEqual((await state()).cleared,completionLedger);
  await click('#exit');
 }
 reports.push({name:'five-kind-help-readonly-focus-trap-restart-cancel-background-confirm-reload-ledger',passed:true});

 for(const width of [320,430]){
  await page.setViewportSize({width,height:width===320?568:932});await shot(`${width}-route.png`);
  for(const kind of ['packing','jigsaw','convoy','bridge','signal']){
   await click(`#stop-${kind}`);await shot(`${width}-${kind}.png`);
   const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,exit:document.getElementById('exit').getBoundingClientRect().toJSON(),buttons:[...document.querySelectorAll('button:not(:disabled)')].filter(b=>b.checkVisibility()).map(b=>({id:b.id,...b.getBoundingClientRect().toJSON()}))}));
   assert.equal(layout.overflow,false);assert(layout.exit.bottom<= (width===320?568:932));assert(layout.buttons.every(b=>b.width>=44&&b.height>=44),JSON.stringify(layout.buttons));
   await click('#help');await page.locator('#panel-close').scrollIntoViewIfNeeded();await shot(`${width}-${kind}-help.png`);
   const modal=await page.locator('#panel').evaluate(e=>({rect:e.getBoundingClientRect().toJSON(),overflow:e.scrollWidth>e.clientWidth}));
   assert.equal(modal.overflow,false);assert(modal.rect.left>=16&&modal.rect.right<=width-16);assert(modal.rect.top>=0&&modal.rect.bottom<=page.viewportSize().height);
   if(width===320&&kind==='signal'){
    await page.locator('#panel-body').focus();await page.keyboard.press('End');
    await page.waitForFunction(()=>{const e=document.getElementById('panel-body');return e.scrollTop>0&&Math.abs(e.scrollHeight-e.clientHeight-e.scrollTop)<2;});await shot('320-signal-help-bottom.png');
    const heading=await page.locator('#panel-title').boundingBox(),close=await page.locator('#panel-close').boundingBox();assert(heading.y>=0&&close.y+close.height<=568);
    await click('#panel-close');await click('#help');assert.equal(await page.locator('#panel-body').evaluate(e=>e.scrollTop),0);
   }
   await click('#panel-close');
   if(kind==='packing'){
    await click('#settings');await shot(`${width}-settings.png`);await click('#restart');await shot(`${width}-restart.png`);
    const confirm=await page.locator('#restart-confirm').boundingBox(),cancel=await page.locator('#panel-close').boundingBox();
    assert(confirm.y>=0&&cancel.y+cancel.height<=page.viewportSize().height);await click('#panel-close');
   }
   await click('#exit');
  }
 }
 reports.push({name:'320-568-and-430-932-layout',passed:true});
 // The first failed image must be retried, never make a pristine route enterable.
 await page.setViewportSize({width:390,height:844});let fail=true;
 await page.route('**/pk-cabin-single.png',route=>fail?route.abort():route.continue());
 await open('resource-failure');await page.locator('#stop-packing').click();await page.waitForFunction(()=>!document.getElementById('retry-load').hidden);assert.equal((await state()).ready,false);
 await shot('390-loading-failed.png');fail=false;await click('#retry-load');assert.equal((await state()).kind,'packing');await page.unroute('**/pk-cabin-single.png');
 // A background interruption cancels an uncommitted drag, releases owned images,
 // then reloads the same board on return. This is an injected browser event.
 const h=(await state()).diagram.hits.find(h=>h.id==='A'),q=await screenPoint({x:h.cx,y:h.cy});await page.mouse.move(q.x,q.y);await page.mouse.down();
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));assert.equal((await state()).gesture,null);assert.equal((await state()).resources.residentCount,0);await page.mouse.up();
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await settled();assert.deepEqual((await state()).state.placements,{});
 // Real touch delivery cancels a drag when a second contact joins; lifting
 // either finger must not commit the stale single-pointer drop.
 const touch=await page.context().newCDPSession(page),box=(await state()).diagram.hits.find(h=>h.id==='A'),start=await screenPoint({x:box.cx,y:box.cy});
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start.x,y:start.y,id:1}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start.x,y:start.y,id:1},{x:start.x+35,y:start.y,id:2}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x,y:start.y-80,id:1},{x:start.x+35,y:start.y-80,id:2}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert.equal((await state()).gesture,null);assert.deepEqual((await state()).state.placements,{});
 await touch.detach();reports.push({name:'resource-failure-retry-injected-background-and-real-touch-cancel',passed:true});
 // Corrupt/conflicting bytes survive an explicit save-copy; refresh uses the new
 // namespace and a completed pending result can still return to the route.
 await open('blocked-copy');const originalKey=(await state()).saveKey;
 await page.evaluate(k=>localStorage.setItem(k,'{broken'),originalKey);await page.reload();await settled();assert.equal((await state()).blocked,true);
 await click('#stop-packing');await click('#settings');assert(await page.locator('#restart').isDisabled());await click('#panel-close');await piece('A');await cell(0,0);await piece('B');await cell(0,1);
 assert.equal((await state()).view,'play');assert((await state()).pendingResult);assert(await page.locator('#settings').isDisabled());assert(await page.locator('#help').isDisabled());await click('#save-copy');assert.equal((await state()).view,'result');
 assert.equal(await page.evaluate(k=>localStorage.getItem(k),originalKey),'{broken');assert.notEqual((await state()).saveKey,originalKey);
 await page.reload();await settled();assert.equal((await state()).view,'result');await routeAfterResult();
 reports.push({name:'blocked-save-copy-preserves-original-and-pending-result',passed:true});
 assert.deepEqual(errors,[]);assert.deepEqual(networkErrors,[]);
 const verification={source:'current browser build; isolated localStorage; no native-device claim',...(requiredPrefix?{deployment:'standalone package under URL subdirectory',requestedFiles:requested.size,networkErrors}:{}),viewports:['390x844','320x568','430x932'],reports,pageErrors:errors};
 await writeFile(new URL('verification.json',output),JSON.stringify(verification,null,2)+'\n');
 console.log(JSON.stringify(verification,null,2));
}finally{await browser.close();}
