import {waitForResources} from './resource-ready.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {newAttempt} from '../core.js';
import {freshSave} from '../storage.js';
const out=new URL('file:///tmp/xingji-departure-browser/');await fs.mkdir(out,{recursive:true});
const save=freshSave();save.current=newAttempt(LEVELS[0]);save.current.placements={A:structuredClone(LEVELS[0].solution.A)};
const browser=await chromium.launch(),errors=[],results=[];
try{
  for(const scenario of ['frames','idle','skip','menu','reduced','reload']){
    const context=await browser.newContext({viewport:{width:428,height:926},...(scenario==='idle'?{recordVideo:{dir:new URL('video/',out).pathname,size:{width:428,height:926}}}:{})});
    const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
    await page.addInitScript(({save,scenario})=>{
      if(!localStorage.getItem('packabunchas.rescue.wechat.v1'))localStorage.setItem('packabunchas.rescue.wechat.v1',JSON.stringify({...save,reducedMotion:scenario==='reduced'}));
      window.paints=0;const clear=CanvasRenderingContext2D.prototype.clearRect;
      CanvasRenderingContext2D.prototype.clearRect=function(...args){window.paints++;return clear.apply(this,args);};
      if(scenario!=='idle'){let id=0;window.requestAnimationFrame=()=>++id;window.cancelAnimationFrame=()=>{};}
    },{save,scenario});
    await page.goto((process.env.GAME_URL??'http://127.0.0.1:8769')+'/spikes/wechat-minigame/tests/browser-harness.html');
    await page.waitForFunction(()=>!!window.render_game_to_text,null,{polling:30});
    await waitForResources(page);
    const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
    const click=async id=>{await waitForResources(page);const pt=await page.evaluate(id=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id),v=wechatViewport();return {x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.mouse.click(pt.x,pt.y);await waitForResources(page);await page.evaluate(()=>advanceTime(0));};
    await page.evaluate(()=>advanceTime(0));await click('home-continue');
    const coords=await page.evaluate(()=>{const s=JSON.parse(render_game_to_text()),p=s.pieces.find(p=>p.id==='B'),b=s.level.geometry,v=wechatViewport();const pt=(x,y)=>({x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale});return {from:pt(p.view.x+p.view.u/2,p.view.y+p.view.u/2),to:pt(b.x+b.u/2,b.y+b.u*1.5)};});
    await page.mouse.move(coords.from.x,coords.from.y);await page.mouse.down();await page.mouse.move(coords.to.x,coords.to.y,{steps:8});await page.mouse.up();await waitForResources(page);
    assert.equal((await read()).mode,'launch');assert.deepEqual((await read()).progress.cleared,[1]);
    await page.evaluate(()=>advanceTime(0));
    if(scenario==='frames'){
      let previous=0;
      for(const [name,at]of [['open',0],['closing',528],['closed',896],['ignition',1120],['ascent',1696],['gone',2304],['route',2445],['settled',2660]]){
        await page.evaluate(ms=>advanceTime(ms),at-previous);previous=at;
        await waitForResources(page);await page.screenshot({path:new URL(name+'.png',out).pathname});
        const s=await read();assert.equal(s.mode,at<2400?'launch':'chapter');assert(!s.buttons.some(b=>b.id==='next'));
      }
      assert.equal((await read()).levelArrival,null);assert.equal((await read()).level.id,2);
    }else if(scenario==='idle'){
      await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode==='chapter'&&JSON.parse(render_game_to_text()).levelArrival===null);
      await page.waitForTimeout(100);const n=await page.evaluate(()=>paints);await page.waitForTimeout(350);assert((await read()).ambient.active || await page.evaluate(()=>paints)===n);
    }else if(scenario==='skip'){
      await click('skip');assert.equal((await read()).mode,'chapter');assert.equal((await read()).level.id,2);
    }else if(scenario==='menu'){
      await page.evaluate(()=>advanceTime(400));await click('menu');const at=(await read()).launchTime;
      await page.evaluate(()=>advanceTime(3000));assert.equal((await read()).launchTime,at);
      await click('modal-dismiss');await page.evaluate(()=>advanceTime(2400));assert.equal((await read()).mode,'chapter');
    }else if(scenario==='reduced'){
      await page.evaluate(()=>advanceTime(2400));assert.equal((await read()).mode,'chapter');assert.equal((await read()).level.id,2);assert.equal((await read()).levelArrival,null);
    }else{
      await page.reload();await page.waitForFunction(()=>!!window.render_game_to_text,null,{polling:30});await page.evaluate(()=>advanceTime(0));
      if((await read()).mode==='home')await click('home-route');
      assert.equal((await read()).mode,'chapter');assert.equal((await read()).level.id,2);assert.equal((await read()).levelArrival,null);assert.deepEqual((await read()).progress.cleared,[1]);
    }
    results.push({scenario,passed:true});const video=page.video();await context.close();
    if(video)await fs.copyFile(await video.path(),new URL('departure.webm',out));
  }
  assert.deepEqual(errors,[]);await fs.writeFile(new URL('browser-report.json',out),JSON.stringify({passed:true,results,errors},null,2));console.log({passed:true,results,errors});
}finally{await browser.close();}
