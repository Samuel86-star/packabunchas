import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_CORE??'playwright');
import {openScenario} from './capture.mjs';

const output=path.resolve(process.env.STAR_CHART_SCREEN_DIR??'/tmp/star-chart-puzzle-runtime'),reports=[];
const center=r=>({x:r.x+r.w/2,y:r.y+r.h/2});
async function raw(h,points,cancel=false){await h.touchStart(points[0]);for(const point of points.slice(1))await h.touchMove(point);await h.touchEnd(cancel);}
async function run(browser,width,height,safeBottom){
 const name=`touch-${width}`;
 let h=await openScenario(browser,`${name}-j04`,{width,height,safeBottom,level:'J04'});
 try{
  await h.capture('j04-tray-caption');
  const menu=await h.hit('menu');assert.equal(menu.w,44);assert.equal(menu.h,44);
  await h.tapAt({x:menu.x+42,y:menu.y+42});assert.equal((await h.state()).session.state.overlay,'menu');await h.tap('continue');
  const tools=(await h.state()).painted.layout.toolbar.buttons,gap={x:tools[0].touch.x+tools[0].touch.w+4,y:tools[0].touch.y+22},before=(await h.state()).session;await h.tapAt(gap);assert.equal((await h.state()).session.sequence,before.sequence,'tool gap must not act');
  for(const corner of ['hint'])for(const [dx,dy]of [[1,1],[42,1],[1,42],[42,42]]){const r=await h.hit(corner);await h.tapAt({x:r.x+dx,y:r.y+dy});assert.equal((await h.state()).session.state.hint.layer,1);await h.tap('hint-hide');}
  await h.dragPiece('J04-r2c1',{fromOffset:{x:8,y:0}});assert.equal((await h.state()).session.view.count,7,'relative grab offset');await h.tap('undo');assert.equal((await h.state()).session.view.count,6);
  let r=await h.hit('piece-J04-r2c1'),from=center(r);await raw(h,[from,{x:from.x,y:from.y-15},{x:from.x+12,y:from.y-30}],true);assert.equal((await h.state()).session.view.count,6);await h.page.evaluate(()=>document.querySelector('canvas').dispatchEvent(new PointerEvent('pointerup',{pointerId:1,clientX:10,clientY:10,bubbles:true,cancelable:true})));assert.equal((await h.state()).session.view.count,6,'late release after cancel');
  await raw(h,[from,{x:from.x-90,y:from.y}]);assert.equal((await h.state()).session.state.page,2,'horizontal start only pages');assert.equal((await h.state()).session.state.drag,null);
  reports.push({width,scene:'J04 edges/gaps/relative grab/cancel/late release',passed:true});
 }finally{await h.close();}
 h=await openScenario(browser,`${name}-j21`,{width,height,safeBottom,level:'J21'});try{
  const before=await h.state(),from=center(await h.hit('piece-J21-r1c2'));
  await h.touchStart(from);await h.touchMove({x:from.x-85,y:from.y});
  await h.page.waitForFunction(x=>window.__jigsawPreview.state().painted.drawnPieces.some(piece=>piece.id==='J21-r1c2'&&piece.center?.x===x),from.x-85);
  const during=await h.state();
  assert.equal(during.session.state.page,1);assert.equal(during.session.state.drag,null);
  assert.deepEqual(during.painted.parts.pageDots,before.painted.parts.pageDots);
  assert.equal(during.painted.hits.some(hit=>hit.id==='piece-J21-r0c3'),false);
  await fs.mkdir(output,{recursive:true});await h.page.screenshot({path:path.join(output,`j21-swipe-mid-${width}.png`)});
  await h.touchEnd(true);assert.equal((await h.state()).ui.trayOffset,0);assert.equal((await h.state()).session.state.page,1);
  await raw(h,[from,{x:from.x-20,y:from.y}]);
  assert.equal((await h.state()).session.state.page,1);
  await h.page.waitForFunction(()=>window.__jigsawPreview.state().ui.trayOffset===0);
  await h.select('J21-r1c2');await h.tap('rotate');await raw(h,[from,{x:from.x-85,y:from.y}]);
  assert.equal((await h.state()).session.state.page,2);assert.equal((await h.state()).session.state.selected,null);assert.equal((await h.state()).session.state.turns['J21-r1c2'],2);
  await h.capture('j21-swipe-settled');
  for(let page=2;page<7;page++)await h.swipe(1);
  assert.deepEqual((await h.state()).session.view.pageIds,['J21-r3c1','J21-r3c2']);
  await h.swipe(1);assert.equal((await h.state()).session.state.page,7);await h.swipe(-1);assert.equal((await h.state()).session.state.page,6);
  reports.push({width,scene:'J21 finger tracking/cancel/read-only dots/settle/orientation/final/reverse',passed:true});
 }finally{await h.close();}
 h=await openScenario(browser,`${name}-j07`,{width,height,safeBottom,level:'J07'});try{await h.select('J07-r1c2');const preview=await h.dragPiece('J07-r1c2',{diagonal:true});assert.equal(preview.session.view.count,1);assert.equal(preview.session.view.dragPreview.tone,'neutral');assert.equal((await h.state()).session.state.turns['J07-r1c2'],3);await h.tap('rotate');await h.dragPiece('J07-r1c2');assert.equal((await h.state()).session.view.count,2);reports.push({width,scene:'J07 neutral wrong preview/rebound/rotate/place',passed:true});}finally{await h.close();}
 h=await openScenario(browser,`${name}-j01`,{width,height,safeBottom,level:'J01'});try{await h.tap('teaching-skip');await h.tap('hint');await h.tap('hint-next');await h.tap('hint-next');assert.equal((await h.state()).session.view.answerVisible,false);assert.equal((await h.state()).session.hintLedger.revealedKeys.length,0);await h.tap('hint-reveal');assert.equal((await h.state()).session.view.answerVisible,true);assert.deepEqual((await h.state()).session.view.answerSlot,{row:0,col:1});assert.equal((await h.state()).session.view.count,3);await h.dragPiece('J01-r0c1');await h.tap('hint');await h.tap('hint-next');await h.tap('hint-next');await h.page.evaluate(()=>window.__jigsawHost.control.gateResults.push(true));await h.tap('hint-reveal');await h.page.waitForTimeout(30);assert.equal((await h.state()).session.view.answerVisible,true,'injected share reward reveals second step');assert.equal((await h.state()).session.hintLedger.revealedKeys.length,2);reports.push({width,scene:'J01 teaching/three layers/active reveal/injected share',passed:true});}finally{await h.close();}
 h=await openScenario(browser,`${name}-resume`,{width,height,safeBottom,level:'J04'});try{
  await h.dragPiece('J04-r2c1');await h.page.evaluate(()=>{window.__staleAttempt=localStorage.getItem(window.__jigsawHost.prefix+'packabunchas.wechat.jigsaw-preview.v1.J04');});await h.tap('menu');await h.tap('restart');assert.equal((await h.state()).session.view.count,6);
  await h.page.evaluate(()=>{localStorage.setItem(window.__jigsawHost.prefix+'packabunchas.wechat.jigsaw-preview.v1.J04',window.__staleAttempt);});await h.reload();assert.equal((await h.state()).session.view.count,6,'late write must not replace confirmed restart');assert.equal((await h.state()).session.restartAvailable,true);
  await h.tap('undo');assert.equal((await h.state()).session.view.count,7);await h.reload();assert.equal((await h.state()).session.view.count,7);assert.equal((await h.state()).session.state.history.length,1);assert.equal((await h.state()).ui.drag,null);assert.equal((await h.state()).session.state.overlay,null);reports.push({width,scene:'J04 restart undo cold resume plus late write',passed:true});
 }finally{await h.close();}
 h=await openScenario(browser,`${name}-generic-completion`,{width,height,safeBottom,level:'J01'});try{
  await h.tap('teaching-skip');
  for(const id of ['J01-r1c1','J01-r2c1'])await h.dragPiece(id);
  await h.capture('j01-finish-last-piece');
  const preview=await h.dragPiece('J01-r0c1');assert.equal(preview.session.view.count,5);
  let current=await h.state();
  assert.equal(current.session.view.count,6);assert.equal(current.painted.parts.finishBeat,'seat');assert.equal(current.painted.parts.finishMarksApplied,false);
  await h.page.evaluate(()=>window.__jigsawPreview.advanceTime(435));current=await h.state();
  assert.equal(current.painted.parts.finishBeat,'illuminate');
  await h.capture('j01-finish-generic-wave');
  await h.page.evaluate(()=>window.__jigsawPreview.advanceTime(315));current=await h.state();
  assert.equal(current.painted.parts.finishBeat,'crescendo');assert.equal(current.painted.parts.finishMarksApplied,false);
  await h.capture('j01-finish-generic-peak');
  await h.page.evaluate(()=>window.__jigsawPreview.advanceTime(800));current=await h.state();
  assert.equal(current.session.state.phase,'complete');assert.equal(current.session.resultStatus,'confirmed');assert.equal(current.painted.parts.finishBeat,undefined);
  await h.capture('j01-finish-generic-receipt');
  reports.push({width,scene:'J01 generic completion without picture marks',passed:true});
 }finally{await h.close();}
 h=await openScenario(browser,`${name}-completion`,{width,height,safeBottom,level:'J04',noFlush:true});try{
  for(const id of ['J04-r2c1','J04-r3c1','J04-r2c0','J04-r3c2','J04-r2c2'])await h.dragPiece(id);
  const last='J04-r3c0';
  await h.select(last);
  const saved=(await h.state()).session;
  assert.equal(saved.saveStatus,'saved');
  assert.equal(saved.lastConfirmed.state.placed.length,11);
  await h.reopen();
  let current=await h.state();
  assert.equal(current.session.view.count,11);
  assert.deepEqual(current.session.view.pageIds,[last]);
  assert.deepEqual(current.session.lastConfirmed,saved.lastConfirmed);
  assert.equal(current.session.state.history.length,5);
  assert.equal(current.session.state.selected,last);
  assert.equal(current.session.recoveryRaw,null);
  await h.capture('j04-cold-11-of-12');

  await h.setWriteMode('pending');
  const preview=await h.dragPiece(last,{horizontalStart:true,previewId:'j04-last-piece-drag'});
  assert.equal(preview.session.state.drag?.id,last);
  assert.equal(preview.session.view.count,11);
  current=await h.state();
  assert.equal(current.session.view.count,12);
  assert.equal(current.painted.parts.finishBeat,'seat');
  await h.capture('j04-finish-seating');
  await h.page.evaluate(()=>window.__jigsawPreview.advanceTime(530));
  current=await h.state();
  assert.equal(current.painted.parts.finishBeat,'illuminate');
  assert.equal(current.painted.parts.finishMarksApplied,true);
  await h.capture('j04-finish-illuminated');
  await h.page.evaluate(()=>window.__jigsawPreview.advanceTime(640));
  assert.equal((await h.state()).painted.parts.finishBeat,'crescendo');
  await h.capture('j04-finish-peak');
  await h.page.evaluate(()=>window.__jigsawPreview.advanceTime(280));
  assert.equal((await h.state()).painted.parts.finishBeat,'hold');
  await h.page.evaluate(()=>window.__jigsawPreview.advanceTime(250));

  const rejected=await h.page.evaluate(()=>{
   const receipt=window.__jigsawHost.control.receipts.at(-1);
   return window.__jigsawPreview.receiveReceipt({...receipt,status:'confirmed',attemptId:receipt.attemptId+1});
  });
  assert.equal(rejected,false);
  assert.equal((await h.state()).session.resultStatus,'pending');
  await h.confirmLast();
  assert.equal((await h.state()).session.resultStatus,'confirmed');
  assert.equal((await h.state()).session.registeredCompletions.length,1);
  await h.capture('j04-finish-receipt');
  await h.confirmLast();
  assert.equal((await h.state()).session.registeredCompletions.length,1,'duplicate receipt must not register twice');

  const leave=await h.hit('leave');
  await h.touchStart(center(leave));
  assert.equal((await h.state()).ui.pressed,'leave');
  await h.touchEnd(true);
  assert.equal((await h.state()).view,'play','cancelled press must not exit');
  await h.tapAt({x:leave.x+leave.w+3,y:leave.y+leave.h-1});
  assert.equal((await h.state()).view,'play','adjacent blank must not exit');
  await h.tapAt({x:leave.x+leave.w-2,y:leave.y+leave.h-1});
  assert.equal((await h.state()).view,'route','bottom edge must exit');
  await h.tap('enter-J04');
  assert.equal((await h.state()).view,'play');
  await h.reopen();
  current=await h.state();
  assert.equal(current.session.view.count,12);
  assert.equal(current.session.resultStatus,'confirmed');
  assert.equal(current.session.registeredCompletions.length,1);
  assert.equal(current.painted.parts.finishBeat,undefined,'cold completed save must not replay the animation');
  reports.push({width,scene:'J04 confirmed 11/12 cold resume/last drop/animation/receipt/confirmed 12/12 cold resume',passed:true});
 }finally{await h.close();}
}
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});try{await run(browser,320,568,34);await run(browser,390,844,0);await fs.mkdir(output,{recursive:true});await fs.writeFile(path.join(output,'touch-regression.json'),JSON.stringify(reports,null,2));console.log(JSON.stringify(reports,null,2));}finally{await browser.close();}
