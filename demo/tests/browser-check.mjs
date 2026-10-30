import {returnHome} from './browser-navigation.mjs';
// Browser checks use real pointer events; the reference solutions only choose the moves.
// Run with an installed Playwright and a local static server (see demo/README.md).
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {LEVELS} from '../levels.js';
import {SAVE_KEY} from '../storage.js';
const url=process.env.DEMO_URL??'http://127.0.0.1:8765/demo/';
const out=process.env.DEMO_ARTIFACTS??'/tmp/packabunchas-demo/e2e';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
const click=id=>page.locator('#control-'+id).click();
async function at(x,y){const b=await page.locator('canvas').boundingBox();return {x:b.x+x*b.width/390,y:b.y+y*b.height/844};}
async function pick(id){await page.locator('#control-rotate').waitFor({state:'visible'});const s=await read(),p=s.pieces.find(p=>p.id===id),[cx,cy]=p.cells[0],pt=await at(p.view.x+(cx+.5)*p.view.u,p.view.y+(cy+.5)*p.view.u);await page.mouse.click(pt.x,pt.y);}
async function place(id,pose,{release=true}={}){
  await pick(id);let s=await read();while(s.pieces.find(p=>p.id===id).rotation!==pose.r){await click('rotate');s=await read();}
  const p=s.pieces.find(p=>p.id===id),[cx,cy]=p.cells[0],b=s.level.geometry;
  const start=await at(p.view.x+(cx+.5)*p.view.u,p.view.y+(cy+.5)*p.view.u),end=await at(b.x+(pose.x+cx+.5)*b.u,b.y+(pose.y+cy+.5)*b.u);
  await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:8});if(release)await page.mouse.up();
}
try{
  await page.goto(url);await page.waitForFunction(()=>!!window.render_game_to_text);await click('home-continue');
  assert.equal((await read()).level.id,1);assert.equal((await read()).progress.unlocked,1);
  // A natural first move: grab the face, aim at the middle of the empty row.
  // The anchor lies half a cell to the right; rounding alone incorrectly rejects it.
  const opening=await read(),first=opening.pieces[0],board=opening.level.geometry;
  const face=await at(first.view.x+first.view.u/2,first.view.y+first.view.u/2);
  const rowCenter=await at(board.x+board.w/2,board.y+board.u/2);
  await page.mouse.move(face.x,face.y);await page.mouse.down();await page.mouse.move(rowCenter.x,rowCenter.y,{steps:8});
  assert.equal((await read()).preview.valid,true,'centered first-row drop must snap into the ship');
  await page.mouse.up();assert.deepEqual((await read()).pieces[0].placed,{x:0,y:0,r:0});
  await page.screenshot({path:path.join(out,'01-centered-drop.png')});await click('undo');
  for(const [width,height] of [[320,568],[768,1024],[390,844]]){
    await page.setViewportSize({width,height});
    for(const anchorX of [-.55,.6]){
      const start=await at(first.view.x+first.view.u/2,first.view.y+first.view.u/2);
      const end=await at(board.x+(anchorX+.5)*board.u,board.y+board.u/2);
      await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y);await page.mouse.up();
      assert.deepEqual((await read()).pieces[0].placed,{x:0,y:0,r:0},`edge drop at ${width}×${height}`);await click('undo');
    }
  }
  // Suppress only the final move delivery, mimicking a coalesced event at release.
  // Without a snap, use release coordinates. A visible snap is a promise:
  // only a delivered drag move can withdraw it, never the release event alone.
  for(const finishInside of [true,false]){
    const outside=await at(340,210);
    await page.mouse.move(face.x,face.y);await page.mouse.down();
    const intermediate=finishInside?outside:rowCenter,last=finishInside?rowCenter:outside;
    await page.mouse.move(intermediate.x,intermediate.y);
    await page.evaluate(()=>document.querySelector('canvas').addEventListener('pointermove',e=>e.stopImmediatePropagation(),{capture:true,once:true}));
    await page.mouse.move(last.x,last.y);await page.mouse.up();
    assert.deepEqual((await read()).pieces[0].placed,{x:0,y:0,r:0},'release honors the visible snap or resolves an unsnapped landing');
    await click('undo');
  }
  // Rotate and undo use real buttons. Invalid movement cannot mutate the snapshot.
  await pick('A');for(let i=0;i<4;i++)await click('rotate');assert.equal((await read()).pieces[0].rotation,0);
  for(let i=0;i<4;i++)await click('undo');assert.equal((await read()).undoCount,0);
  await place('A',LEVELS[0].solution.A);assert.deepEqual((await read()).pieces[0].placed,LEVELS[0].solution.A);
  await place('B',LEVELS[0].solution.A);assert.equal((await read()).pieces[1].placed,null);assert.equal((await read()).undoCount,1);
  await page.screenshot({path:path.join(out,'01-invalid.png')});
  await place('A',{x:0,y:1,r:0},{release:false});await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await page.mouse.up();assert.deepEqual((await read()).pieces[0].placed,LEVELS[0].solution.A);
  await page.reload();assert.equal((await read()).mode,'home');await click('home-continue');assert.deepEqual((await read()).pieces[0].placed,LEVELS[0].solution.A);await click('undo');assert.equal((await read()).pieces[0].placed,null);
  await click('hint');await click('modal-use-hint');assert((await read()).assisted);assert((await read()).hintUsed);
  await page.screenshot({path:path.join(out,'02-hint.png')});await page.reload();await click('home-continue');assert((await read()).assisted);assert((await read()).hintUsed);assert((await read()).hint);
  await click('menu');await click('modal-restart-confirm');await click('modal-restart');assert(!(await read()).assisted);assert((await read()).hintUsed);
  await click('hint');assert.equal((await read()).modal,'hint-used');await click('modal-dismiss');
  const completed=[];
  for(const l of LEVELS){
    assert.equal((await read()).level.id,l.id);
    for(const p of l.pieces){
      if(l.id===8&&p.id==='D'){
        await page.screenshot({path:path.join(out,'08-playing.png')});
        await place(p.id,l.solution[p.id],{release:false});assert((await read()).preview.valid);await page.screenshot({path:path.join(out,'08-preview.png')});await page.mouse.up();
      }else await place(p.id,l.solution[p.id]);
    }
    assert((await read()).progress.cleared.includes(l.id));await page.evaluate(()=>window.advanceTime(3000));
    assert(!(await read()).buttons.some(b=>b.id==='next'));completed.push(l.id);
    if([3,4,6,8,9,12,16].includes(l.id))await page.screenshot({path:path.join(out,`${String(l.id).padStart(2,'0')}-reward.png`)});
    if(l.id===12){
      assert.equal((await read()).mode,'postcard');await page.screenshot({path:path.join(out,'postcard.png')});
      await page.reload();assert.equal((await read()).mode,'postcard','first chapter postcard survives reload');
      assert.equal((await read()).journey.friends.length,3);await click('journey-next');await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode==='chapter');await click('level-13');assert.equal((await read()).level.id,13);
    }else if(l.id===18)assert.equal((await read()).mode,'chapter');
    else{assert.equal((await read()).mode,'play');assert.equal((await read()).level.id,l.id+1);}
    if(l.id===4){await page.reload();await click('home-continue');assert.equal((await read()).level.id,5);assert.equal((await read()).progress.cleared.length,4);}
  }
  assert.equal((await read()).progress.cleared.length,LEVELS.length);assert.equal((await read()).progress.independent.length,LEVELS.length);
  await page.reload();assert.equal((await read()).mode,'home');assert.equal((await read()).progress.cleared.length,LEVELS.length);
  await click('home-continue');assert.equal((await read()).mode,'chapter');await page.screenshot({path:path.join(out,'18-chapter.png')});
  await click('chapter-1');await click('postcard');assert.equal((await read()).mode,'postcard');await click('scene-back');
  await click('level-8');assert.equal((await read()).level.id,8);assert.equal((await read()).mode,'play');
  // Use help on a replay; independently completed historical records must not downgrade.
  await click('hint');await click('modal-use-hint');for(const p of LEVELS[7].pieces)await place(p.id,LEVELS[7].solution[p.id]);await page.evaluate(()=>window.advanceTime(1500));assert.equal((await read()).progress.independent.length,LEVELS.length);
  const viewports=[];
  for(const [width,height] of [[320,568],[390,844],[768,1024],[1440,1000]]){
    await page.setViewportSize({width,height});const bounds=await page.locator('canvas').boundingBox();assert(bounds.x>=-.1&&bounds.y>=-.1&&bounds.x+bounds.width<=width+.1&&bounds.y+bounds.height<=height+.1);viewports.push({width,height,canvas:bounds});
  }
  // Keyboard: choose a piece through its native button, then use the documented keys.
  await click('menu');await returnHome(page);await click('home-route');await click('level-1');await place('A',{x:0,y:0,r:1});await page.screenshot({path:path.join(out,'rotated-placement.png')});await place('B',{x:1,y:0,r:1});await page.evaluate(()=>window.advanceTime(2500));assert.equal((await read()).mode,'play');assert.equal((await read()).level.id,2);
  await click('menu');await returnHome(page);await click('home-route');await click('level-1');await page.locator('#control-piece-A').focus();await page.keyboard.press('Enter');await page.keyboard.press('Enter');assert((await read()).pieces[0].placed);await page.keyboard.press('z');assert.equal((await read()).pieces[0].placed,null);
  const paint=await page.evaluate(()=>{const samples=[];for(let i=0;i<80;i++){const start=performance.now();window.advanceTime(16.67);samples.push(performance.now()-start);}samples.sort((a,b)=>a-b);return {meanMs:samples.reduce((a,b)=>a+b,0)/samples.length,p95Ms:samples[Math.floor(samples.length*.95)]};});
  // Separate touch context; real browser touch events exercise finger lift and capture.
  const tc=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),tp=await tc.newPage();await tp.goto(url);await tp.waitForFunction(()=>!!window.render_game_to_text());await tp.locator('#control-home-continue').click();const cdp=await tc.newCDPSession(tp);
  const ts=await tp.evaluate(()=>JSON.parse(window.render_game_to_text())),pa=ts.pieces[0],b=ts.level.geometry,start={x:pa.view.x+pa.view.u/2,y:pa.view.y+pa.view.u/2},end={x:b.x+b.w/2,y:b.y+b.u/2};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...start,id:1}]});
  for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x+(end.x-start.x)*i/8,y:start.y+(end.y-start.y)*i/8,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.deepEqual((await tp.evaluate(()=>JSON.parse(window.render_game_to_text()))).pieces[0].placed,LEVELS[0].solution.A);await tp.screenshot({path:path.join(out,'touch.png')});await tc.close();
  const failed=await browser.newContext({viewport:{width:390,height:844}}),fp=await failed.newPage();await fp.addInitScript(()=>{Storage.prototype.setItem=function(){throw new DOMException('Quota exceeded','QuotaExceededError');};});await fp.goto(url);await fp.waitForFunction(()=>!!window.render_game_to_text());await fp.locator('#control-home-continue').click();await fp.locator('#control-piece-A').focus();await fp.keyboard.press('Enter');await fp.keyboard.press('Enter');assert((await fp.evaluate(()=>JSON.parse(window.render_game_to_text()))).saveWarning.includes('保存暂不可用'));await failed.close();
  const corrupt=await browser.newContext(),cp=await corrupt.newPage();await cp.addInitScript(key=>localStorage.setItem(key,'invalid-json'),SAVE_KEY);await cp.goto(url);await cp.waitForFunction(()=>!!window.render_game_to_text());await cp.locator('#control-home-continue').click();await cp.locator('#control-piece-A').focus();await cp.keyboard.press('Enter');await cp.keyboard.press('Enter');assert.equal(await cp.evaluate(key=>localStorage.getItem(key),SAVE_KEY),'invalid-json');await corrupt.close();
  assert.deepEqual(errors,[]);
  const report={passed:true,completedByActualMouse:completed,centeredDrop:true,edgeSnapAtMultipleSizes:true,releaseCoordinates:true,touchPlacement:true,invalidRollback:true,undo:true,interruptRollback:true,reloadResume:true,freeHintPersistence:true,restartNoRefill:true,monotonicIndependent:true,completionReload:true,keyboard:true,quotaWarning:true,corruptSavePreserved:true,viewports,renderCost:paint,errors};
  await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(e){await page.screenshot({path:path.join(out,'failure.png')});console.error('State at failure:',await read());throw e;}finally{await browser.close();}
