// Regression fixture reconstructed from the user's level-09 screenshot.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {newAttempt,complete,move} from '../core.js';
import {freshSave,SAVE_KEY} from '../storage.js';
const level=LEVELS[8],save=freshSave();
for(let i=1;i<9;i++)save.cleared[i]=true;
save.current=newAttempt(level);
for(const [id,pose] of Object.entries({A:{x:1,y:2,r:3},B:{x:1,y:0,r:2},D:{x:2,y:1,r:0}}))assert(move(level,save.current,id,pose));
save.current.rotations.C=0;
assert(complete(level,{...save.current.placements,C:{x:0,y:0,r:0}}));
const out='/tmp/packabunchas-demo/drag-feedback';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
const errors=[],results=[];
try{
  for(const scenario of ['normal','release-jitter','move-jitter','withdraw','cancel']){
    const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
    page.on('pageerror',e=>errors.push(String(e)));
    await page.addInitScript(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key:SAVE_KEY,save});
    await page.goto(process.env.DEMO_URL??'http://127.0.0.1:8765/demo/');
    await page.locator('#control-home-continue').click();
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
    const state=await read(),piece=state.pieces.find(p=>p.id==='C'),b=state.level.geometry;
    await page.mouse.move(piece.view.x+piece.view.u*.5,piece.view.y+piece.view.u*.5);await page.mouse.down();
    // Slight right/down offset matches the floating piece in the screenshot.
    const end={x:b.x+b.u*.5+(scenario==='normal'?5:b.u*.64),y:b.y+b.u*.5+13};
    await page.mouse.move(end.x,end.y,{steps:8});
    assert.equal((await read()).preview.valid,true);
    assert.deepEqual((await read()).preview.pose,{x:0,y:0,r:0});
    assert.deepEqual((await read()).drag.display,{x:b.x,y:b.y,r:0,snapped:true},'ordinary drag also visibly matches its committed outline');
    if(scenario==='normal')await page.screenshot({path:out+'/09-green-preview.png'});
    if(scenario==='release-jitter'){
      // The last tiny movement can be coalesced into the release event.
      await page.evaluate(()=>document.querySelector('canvas').addEventListener('pointermove',e=>e.stopImmediatePropagation(),{capture:true,once:true}));
      await page.mouse.move(end.x+7,end.y+2);
    }
    if(scenario==='move-jitter'){
      await page.mouse.move(end.x+7,end.y+2);assert.equal((await read()).preview.valid,true,'small jitter keeps the displayed slot');
      await page.mouse.move(end.x+10,end.y+3);assert.equal((await read()).preview.valid,true);
    }
    if(scenario==='withdraw')await page.mouse.move(end.x+40,end.y);
    if(scenario==='cancel')await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await page.mouse.up();
    const after=await read();
    const committed=!['withdraw','cancel'].includes(scenario);
    assert.equal(after.progress.cleared.includes(9),committed,scenario+': green preview commits unless withdrawn or cancelled');
    assert.equal(after.drag,null);assert.equal(after.preview,null);
    assert.equal(after.undoCount,committed?4:3,'release commits at most one move');
    if(scenario==='normal'){await page.evaluate(()=>window.advanceTime(2500));await page.screenshot({path:out+'/09-rescued.png'});}
    results.push(scenario);await context.close();
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,results,errors}));
}finally{await browser.close();}
