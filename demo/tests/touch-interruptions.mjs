import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const browser=await chromium.launch({headless:true}),results=[],errors=[];
try{
  for(const scenario of ['two-fingers','cancel','capture-loss','foreign-capture-loss','resize','blur']){
    const context=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,isMobile:true}),page=await context.newPage();
    page.on('pageerror',e=>errors.push(String(e)));
    await page.goto(process.env.DEMO_URL??'http://127.0.0.1:8765/demo/');await page.waitForFunction(()=>!!window.render_game_to_text);await page.locator('#control-home-continue').click();await page.waitForFunction(()=>Object.values(JSON.parse(window.render_game_to_text()).art).every(s=>s==='ready'));
    const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
    await page.evaluate(()=>window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')window.testTouchId=e.pointerId;},true));
    const cdp=await context.newCDPSession(page);
    async function begin(){
      const s=await read(),p=s.pieces[0],b=s.level.geometry,rect=await page.locator('canvas').boundingBox();
      const at=(x,y)=>({x:rect.x+x*rect.width/390,y:rect.y+y*rect.height/844,id:1});
      const start=at(p.view.x+p.view.u*.2,p.view.y+p.view.u*.2),end=at(b.x+b.u*.2,b.y+b.u*.2);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[end]});
      assert((await read()).preview?.valid);return end;
    }
    const end=await begin();
    if(scenario==='two-fingers')await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[end,{x:end.x+20,y:end.y+20,id:2}]});
    if(scenario==='cancel')await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    if(scenario==='capture-loss'){
      await page.evaluate(()=>document.querySelector('canvas').releasePointerCapture(window.testTouchId));
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...end,x:end.x+1}]});
    }
    if(scenario==='foreign-capture-loss')await page.evaluate(()=>document.querySelector('canvas').dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:999,bubbles:true})));
    if(scenario==='resize')await page.setViewportSize({width:360,height:740});
    if(scenario==='blur')await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    if(scenario!=='cancel')await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const after=await read();assert.equal(after.drag,null);
    if(scenario==='foreign-capture-loss'){
      assert.deepEqual(after.pieces[0].placed,{x:0,y:0,r:0});await page.locator('#control-undo').click();
    }else{assert.equal(after.pieces[0].placed,null);assert.equal(after.undoCount,0);}
    // Every interruption must leave the next normal gesture usable.
    await begin();await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.deepEqual((await read()).pieces[0].placed,{x:0,y:0,r:0});results.push(scenario);await context.close();
  }
  assert.deepEqual(errors,[]);
  const report={passed:true,results,errors},out='/tmp/packabunchas-demo/touch-interruptions';
  await fs.mkdir(out,{recursive:true});await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
}finally{await browser.close();}
