import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {TRANSFER_CAMPAIGN as catalog} from '../transfer-campaign.js';
import {freshSave} from '../storage.js';
import {newAttempt,orient} from '../core.js';
const out=process.env.TRANSFER_OUT??'/tmp/transfer-web',base=process.env.GAME_BASE_URL??'http://127.0.0.1:8767';
const browser=await chromium.launch({headless:true}),checks=[],errors=[];await fs.mkdir(out,{recursive:true});
try{
 for(const [width,height]of [[320,480],[390,844]])for(const level of catalog.levels){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2}),page=await context.newPage(),cdp=await context.newCDPSession(page),save=freshSave(catalog);save.current=newAttempt(level);save.sound=false;
  await page.addInitScript(({key,save})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(save));},{key:catalog.saveKey,save});
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(base+'/demo/?sample=transfer60');await page.waitForFunction(()=>window.render_game_to_text&&Object.values(JSON.parse(render_game_to_text()).art).every(v=>v==='ready'));
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const screen=async p=>{const v=(await read()).viewport,b=await page.locator('canvas').boundingBox();return {x:b.x+v.offsetX+p.x*v.scale,y:b.y+v.offsetY+p.y*v.scale};};
  const press=async id=>{const b=(await read()).buttons.find(b=>b.id===id);assert(b&&!b.disabled,`L${level.id} ${id}`);const p=await screen({x:b.x+b.w/2,y:b.y+b.h/2});await page.touchscreen.tap(p.x,p.y);await page.waitForTimeout(30);await page.evaluate(()=>advanceTime(0));};
  assert.equal((await read()).level.id,level.id);assert.equal((await read()).heldCabin,level.initialHeldCabin);
  await page.waitForTimeout(120);await page.screenshot({path:`${out}/${width}-L${level.id}-start.png`});let count=0;
  while((await read()).mode==='play'&&count<40){
   await press('hint');const s=await read(),h=s.hint;assert.equal(h?.status,'ready');
   if(count===0){await page.reload();await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).hint?.status==='ready'&&JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='hint'));assert.deepEqual((await read()).hint,h);}
   if(h.button){await press(h.button);await page.evaluate(()=>advanceTime(600));}
   else{
    const p=s.pieces.find(p=>p.id===h.id),[cx,cy]=p.cells[0],b=s.level.geometry,from=await screen({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u});
    const [tx,ty]=h.type==='place'?orient(level.pieces.find(p=>p.id===h.id).cells,h.pose.r)[0]:[0,0];
    const to=await screen(h.type==='place'?{x:b.x+(h.pose.x+tx+.5)*b.u,y:b.y+(h.pose.y+ty+.5)*b.u}:{x:p.tray.x+p.tray.w/2,y:p.tray.y+p.tray.h/2});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...from,id:1}]});await page.waitForTimeout(30);
    for(let k=1;k<=5;k++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*k/5,y:from.y+(to.y-from.y)*k/5,id:1}]});await page.waitForTimeout(30);}
    if(h.type==='place')assert.deepEqual((await read()).preview?.pose,h.pose);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(30);await page.evaluate(()=>advanceTime(0));assert.deepEqual((await read()).pieces.find(p=>p.id===h.id).placed,h.type==='place'?h.pose:null);
   }count++;
  }
  assert.equal((await read()).mode,'launch');await page.evaluate(()=>advanceTime(600));await page.screenshot({path:`${out}/${width}-L${level.id}-full.png`});checks.push({width,height,id:level.id,steps:count});console.log('passed',width,level.id,count);await context.close();
 }
 assert.deepEqual(errors,[]);
}finally{await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:checks.length===20&&!errors.length,checks,errors},null,2));await browser.close();}
