// Level 10, red partner at the bottom-right, matching the reported screenshot.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {newAttempt,move} from '../core.js';
import {freshSave,SAVE_KEY} from '../storage.js';
const save=freshSave();for(let n=1;n<10;n++)save.cleared[n]=true;
save.current=newAttempt(LEVELS[9]);
move(LEVELS[9],save.current,'A',{x:0,y:0,r:0});move(LEVELS[9],save.current,'C',{x:0,y:1,r:0});save.current.rotations.D=0;
const browser=await chromium.launch({headless:true}),results=[];
const out='/tmp/packabunchas-demo/release';await fs.mkdir(out,{recursive:true});
try{
  for(const scenario of ['normal','release-coordinate-change','capture-lost-first','mouseup-fallback','released-move-fallback','withdraw','tray','cancel','blur']){
    const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
    await page.addInitScript(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key:SAVE_KEY,save});
    await page.goto('http://127.0.0.1:8765/demo/');await page.locator('#control-home-continue').click();
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
    const s=await read(),piece=s.pieces.find(p=>p.id==='D'),b=s.level.geometry,[cx,cy]=piece.cells[0];
    const start={x:piece.view.x+(cx+.5)*piece.view.u,y:piece.view.y+(cy+.5)*piece.view.u};
    const end={x:b.x+(2+cx+.5)*b.u,y:b.y+(2+cy+.5)*b.u};
    await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:8});
    assert.deepEqual((await read()).preview.pose,{x:2,y:2,r:0});assert((await read()).preview.valid);
    if(scenario==='release-coordinate-change'){
      await page.evaluate(()=>document.querySelector('canvas').addEventListener('pointermove',e=>e.stopImmediatePropagation(),{once:true,capture:true}));
      await page.mouse.move(end.x+55,end.y+30);
    }
    if(scenario==='capture-lost-first')await page.evaluate(()=>document.querySelector('canvas').releasePointerCapture(1));
    if(['mouseup-fallback','released-move-fallback'].includes(scenario))await page.evaluate(scenario=>{
      window.addEventListener('pointerup',e=>e.stopImmediatePropagation(),{once:true,capture:true});
      if(scenario==='released-move-fallback')window.addEventListener('mouseup',e=>e.stopImmediatePropagation(),{once:true,capture:true});
    },scenario);
    if(scenario==='withdraw')await page.mouse.move(25,210);
    if(scenario==='tray')await page.mouse.move(start.x,start.y);
    if(scenario==='cancel')await page.evaluate(()=>document.querySelector('canvas').dispatchEvent(new PointerEvent('pointercancel',{pointerId:1,bubbles:true})));
    if(scenario==='blur')await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await page.mouse.up();
    if(scenario==='released-move-fallback')await page.mouse.move(end.x+2,end.y+2);
    const after=await read(),commit=!['withdraw','tray','cancel','blur'].includes(scenario);
    assert.deepEqual(after.pieces.find(p=>p.id==='D').placed,commit?{x:2,y:2,r:0}:null,scenario);
    assert.equal(after.undoCount,commit?3:2,'exactly once: '+scenario);assert.equal(after.drag,null);
    if(scenario==='release-coordinate-change')await page.screenshot({path:out+'/committed.png'});
    if(commit){await page.locator('#control-undo').click();assert.equal((await read()).pieces.find(p=>p.id==='D').placed,null);}
    results.push(scenario);await context.close();
  }
  const report={passed:true,results};await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
