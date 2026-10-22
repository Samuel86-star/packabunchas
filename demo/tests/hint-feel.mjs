import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {newAttempt,orient} from '../core.js';
import {freshSave,SAVE_KEY} from '../storage.js';
const out='/tmp/packabunchas-demo/hint-feel';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true}),errors=[],results=[];
try{
  for(const scenario of ['already-oriented','hint-rotation','withdraw','other-piece','stale-hint','touch-hint','reduced-motion']){
    const save=freshSave();for(let n=1;n<10;n++)save.cleared[n]=true;
    save.current=newAttempt(LEVELS[9]);if(scenario!=='hint-rotation')save.current.rotations.A=0;
    save.reducedMotion=scenario==='reduced-motion';
    const touch=scenario==='touch-hint',context=await browser.newContext({viewport:{width:390,height:844},hasTouch:touch,isMobile:touch}),page=await context.newPage();
    page.on('pageerror',e=>errors.push(String(e)));
    await page.addInitScript(({key,save})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(save));},{key:SAVE_KEY,save});
    await page.goto(process.env.DEMO_URL??'http://127.0.0.1:8765/demo/');await page.locator('#control-home-continue').click();
    await page.locator('#control-hint').click();await page.locator('#control-modal-use-hint').click();
    if(scenario==='stale-hint'){
      await page.locator('#control-piece-B').focus();await page.keyboard.press('Enter');await page.keyboard.press('Enter');
    }
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
    const s=await read(),id=scenario==='other-piece'?'B':s.hint.id,piece=s.pieces.find(p=>p.id===id),b=s.level.geometry;
    const cells=orient(LEVELS[9].pieces.find(p=>p.id===s.hint.id).cells,s.hint.pose.r),cw=Math.max(...cells.map(c=>c[0]))+1,ch=Math.max(...cells.map(c=>c[1]))+1;
    const [cx,cy]=piece.cells[0],start={x:piece.view.x+(cx+.5)*piece.view.u,y:piece.view.y+(cy+.5)*piece.view.u};
    // Aim at the middle of the displayed L-shaped hint, not a precise anchor cell.
    const end={x:b.x+(s.hint.pose.x+cw/2)*b.u,y:b.y+(s.hint.pose.y+ch/2)*b.u};
    const cdp=touch?await context.newCDPSession(page):null;
    if(touch){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...start,id:1}]});
      for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x+(end.x-start.x)*i/8,y:start.y+(end.y-start.y)*i/8,id:1}]});
    }else{await page.mouse.move(start.x,start.y);await page.mouse.down();await page.mouse.move(end.x,end.y,{steps:8});}
    if(['other-piece','stale-hint'].includes(scenario)){
      assert.notEqual((await read()).preview?.hint,true);await page.mouse.up();assert.equal((await read()).pieces.find(p=>p.id==='A').placed,null);
      if(scenario==='stale-hint')assert.deepEqual((await read()).pieces.find(p=>p.id==='B').placed,{x:0,y:0,r:0});
    }else{
      assert.equal((await read()).preview?.valid,true,'dragging to the visible hint should be accepted');
      assert.deepEqual((await read()).preview.pose,s.hint.pose);
      assert.deepEqual((await read()).drag.display,{x:b.x+s.hint.pose.x*b.u,y:b.y+s.hint.pose.y*b.u,r:s.hint.pose.r,snapped:true});
      if(scenario==='already-oriented')await page.screenshot({path:out+'/hint-magnetic.png'});
      if(scenario==='withdraw')await page.mouse.move(start.x,start.y);
      if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.mouse.up();
      const after=await read();
      assert.deepEqual(after.pieces.find(p=>p.id===id).placed,scenario==='withdraw'?null:s.hint.pose);
      assert.equal(after.hintUsed,true);assert.equal(after.assisted,true);
      if(scenario!=='withdraw'){
        assert(after.landing,'successful placement has explicit feedback');
        if(scenario==='already-oriented')await page.screenshot({path:out+'/hint-landed.png'});
        await page.evaluate(()=>window.advanceTime(1500));assert.equal((await read()).landing,null);
        await page.reload();await page.locator('#control-home-continue').click();assert.deepEqual((await read()).pieces.find(p=>p.id===id).placed,s.hint.pose);
        await page.locator('#control-undo').click();assert.equal((await read()).pieces.find(p=>p.id===id).placed,null);assert.equal((await read()).hintUsed,true);
      }
    }
    results.push(scenario);await context.close();
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,results,errors}));
}finally{await browser.close();}
