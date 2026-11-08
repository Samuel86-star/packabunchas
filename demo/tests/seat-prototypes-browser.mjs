import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave} from '../storage.js';
import {newAttempt} from '../core.js';

// Captures the actual built native Canvas, with development-only recipes loaded
// solely by the test host. Each browser context owns its disposable save.
export async function captureSeatPrototypes(browser,base,output,{hosts=['native'],input='touch',ids=[62,65,66]}={}){
 const records=[],errors=[],checks=[],fixtures=JSON.parse(await fs.readFile(new URL('./fixtures/seat-prototypes.json',import.meta.url),'utf8')).prototypes;await fs.mkdir(output,{recursive:true});
 for(const host of hosts)for(const [width,height]of [[390,844],[320,568]])for(const id of ids){
  const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,isMobile:true}),page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const seed=freshSave(catalog);seed.sound=false;seed.music=false;seed.reducedMotion=true;seed.current=newAttempt(catalog.levels[4]);for(let n=1;n<5;n++)seed.cleared[n]=true;
  const saveKey=host==='native'?'packabunchas.rescue.wechat.v1':'packabunchas.rescue.stage-a.v1',raw=JSON.stringify(seed);
  await page.addInitScript(({saveKey,raw})=>{localStorage.setItem(saveKey,raw);window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};},{saveKey,raw});
  await page.goto(base+(host==='native'?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/')+'?prototype='+id);
  await page.waitForFunction(()=>{if(!window.render_game_to_text)return false;advanceTime(0);const s=JSON.parse(render_game_to_text());return s.resources.phase==='ready'&&s.previewing&&Object.values(s.art).every(v=>v==='ready');},null,{polling:100});
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const physical=async p=>page.evaluate(({p,host})=>{const s=JSON.parse(render_game_to_text()),v=host==='native'?wechatViewport():s.viewport;const rect=document.querySelector('canvas').getBoundingClientRect();return{x:rect.x+v.offsetX+p.x*v.scale,y:rect.y+v.offsetY+p.y*v.scale};},{p,host});
  const tap=async button=>{const s=await read(),b=s.buttons.find(b=>b.id===button&&!b.disabled);assert(b,`L${id}: missing ${button}`);const p=await physical({x:b.x+b.w/2,y:b.y+b.h/2});if(input==='mouse')await page.mouse.click(p.x,p.y);else await page.touchscreen.tap(p.x,p.y);await page.evaluate(()=>advanceTime(600));};
  const shot=async(name,title)=>{await page.evaluate(()=>advanceTime(0));const s=await read(),file=`${width}-${name}.png`;await page.screenshot({path:path.join(output,host==='native'?file:`web-${file}`)});if(host==='native')records.push({file,title,width,height,scenario:`隔离开发原型 L${id}；正式目录仍60关；非微信实机`,mode:s.mode});};
  const dragHint=async (h,assisted=true)=>{
   if(!assisted&&h.type==='place'){
    const s=await read(),p=s.pieces.find(p=>p.id===h.id),[cx,cy]=p.cells[0],pt=await physical({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u});
    if(input==='mouse')await page.mouse.click(pt.x,pt.y);else await page.touchscreen.tap(pt.x,pt.y);await page.evaluate(()=>advanceTime(0));
    for(let n=0;n<4&&(await read()).pieces.find(p=>p.id===h.id).rotation!==h.pose.r;n++)await tap('rotate');
    assert.equal((await read()).pieces.find(p=>p.id===h.id).rotation,h.pose.r);
   }
   const s=await read(),p=s.pieces.find(p=>p.id===h.id),[cx,cy]=p.cells[0],b=s.level.geometry;
   const from=await physical({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u});
   const to=await physical(h.type==='remove'?{x:p.tray.x+p.tray.w/2,y:p.tray.y+p.tray.h/2}:{x:b.x+(h.pose.x+(assisted?0:cx)+.5)*b.u,y:b.y+(h.pose.y+(assisted?0:cy)+.75)*b.u});
   let cdp;
   if(input==='mouse'){
    await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:5});
   }else{
    cdp=await ctx.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...from,id:1}]});
    for(let step=1;step<=5;step++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*step/5,y:from.y+(to.y-from.y)*step/5,id:1}]});
   }
   if(h.type==='place')await page.waitForFunction(pose=>JSON.stringify(JSON.parse(render_game_to_text()).preview?.pose)===JSON.stringify(pose),h.pose,{polling:20,timeout:3000});
   if(input==='mouse')await page.mouse.up();else{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}
   await page.waitForFunction(()=>JSON.parse(render_game_to_text()).drag===null,null,{polling:20,timeout:3000});await page.evaluate(()=>advanceTime(0));
   if(h.type==='place')assert.deepEqual((await read()).pieces.find(p=>p.id===h.id).placed,h.pose);
   else assert.equal((await read()).pieces.find(p=>p.id===h.id).placed,null);
  };
  try{
   assert.equal((await read()).level.id,id);await shot(`prototype-${id}`,`开发原型 · 第${id}关`);
   await tap('rules');assert.equal((await read()).modal,'rules');await shot(`prototype-${id}-rules`,`开发原型 · 第${id}关说明`);await tap('modal-close');
   if(id===65){
    const before=await read(),choice=fixtures.find(f=>f.id===65).choices.seatFirst;
    await dragHint({type:'place',id:'D',pose:choice},false);
    assert((await read()).level.seatSatisfied);assert.deepEqual((await read()).cabin.blocked,['D']);
    await tap('turn-cabin');assert.deepEqual((await read()).cabin.turns,[0]);assert.match((await read()).notice,/跨在舱边/);
    await shot('prototype-65-blocked','开发原型 · 已就座但挡住转舱');
    await dragHint({type:'remove',id:'D'},false);assert((await read()).cabin.allowed);
    await tap('turn-cabin');assert.deepEqual((await read()).level.seatGoals,before.level.seatGoals);
    await dragHint({type:'place',id:'D',pose:choice},false);assert((await read()).level.seatSatisfied);
    await shot('prototype-65-seated','开发原型 · 让路转舱后回到原座');
    // Finish the detour with real input, then reset for the independent direct route.
    for(const step of fixtures.find(f=>f.id===65).reference.filter(s=>s.type==='place'&&s.id!=='D'))await dragHint(step,false);
    await page.evaluate(()=>advanceTime(10000));assert.equal((await read()).mode,'preview-complete');assert.equal((await read()).assisted,false);
    await tap('prototype-65');assert.deepEqual((await read()).pieces.map(p=>p.placed),before.pieces.map(p=>p.placed));
    const alternative=fixtures.find(f=>f.id===65).choices;
    await dragHint({type:'place',id:'D',pose:alternative.insideFirst},false);
    assert((await read()).level.seatSatisfied);assert((await read()).cabin.allowed);await tap('turn-cabin');
    for(const step of alternative.insideFinish)await dragHint(step,false);
    await page.evaluate(()=>advanceTime(10000));assert.equal((await read()).mode,'preview-complete');assert.equal((await read()).assisted,false);
    await tap('prototype-65');
   }
   // Independent reference replay uses real selection/rotation and touch drops,
   // without hint snapping or direct state writes.
   for(const step of fixtures.find(f=>f.id===id).reference){
    if(step.type==='turn')await tap('turn-cabin');else await dragHint(step,false);
   }
   assert.equal((await read()).assisted,false);await page.evaluate(()=>advanceTime(10000));assert.equal((await read()).mode,'preview-complete');
   await tap('prototype-'+id);
   const wrong=fixtures.find(f=>f.id===id).recovery.fullWrongSeat;
   for(const p of (await read()).pieces)if(p.placed&&!p.locked)await dragHint({type:'remove',id:p.id},false);
   for(let n=0;n<(wrong.cabinTurns?.[0]??0);n++)await tap('turn-cabin');
   for(const p of (await read()).pieces)if(!p.locked)await dragHint({type:'place',id:p.id,pose:wrong.placements[p.id]},false);
   assert.equal((await read()).mode,'play');assert.equal((await read()).level.seatSatisfied,false);await shot(`prototype-${id}-wrong-seat`,`开发原型 · 第${id}关满板错座`);
   await tap('hint');const recovery=(await read()).hint;assert.equal(recovery?.type,'remove');await dragHint(recovery);await tap('undo');assert.equal((await read()).mode,'play');assert.equal((await read()).level.seatSatisfied,false);
   await tap('menu');await tap('modal-restart-confirm');await tap('modal-restart');
   let steps=0;const seen=new Set();
   while((await read()).mode==='play'&&steps++<30){
    await tap('hint');const s=await read(),h=s.hint;assert.equal(h?.status,'ready');assert.equal(s.modal,null);
    const signature=JSON.stringify([s.cabin,s.pieces.map(p=>p.placed)]);assert(!seen.has(signature),'hint loop');seen.add(signature);
    if(steps===1)await shot(`prototype-${id}-hint`,`开发原型 · 第${id}关下一步`);
    if(h.type==='turn')await tap(h.button);else await dragHint(h);
   }
   await page.evaluate(()=>advanceTime(10000));assert.equal((await read()).mode,'preview-complete');await shot(`prototype-${id}-complete`,`开发原型 · 第${id}关试玩完成`);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),saveKey),raw,'prototype never persists into the existing save');
   await tap('prototype-62');assert.equal((await read()).level.id,62,'completion links only to another authored prototype');
   await tap('back');assert.equal((await read()).mode,'chapter');assert.equal((await read()).level.id,5);assert.equal(await page.evaluate(k=>localStorage.getItem(k),saveKey),raw);
   checks.push({host,input,width,height,id,hintSteps:steps,saveUnchanged:true});
  }finally{await ctx.close();}
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({seatPrototypeChecks:checks,errors}));return records;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===path.resolve(process.argv[1])){
 const browser=await chromium.launch();try{await captureSeatPrototypes(browser,process.env.GAME_URL??'http://127.0.0.1:18770',process.env.SEAT_OUTPUT??'/tmp/packabunchas-seat-browser',{hosts:['native','web']});await captureSeatPrototypes(browser,process.env.GAME_URL??'http://127.0.0.1:18770',process.env.SEAT_OUTPUT??'/tmp/packabunchas-seat-browser',{hosts:['web'],input:'mouse',ids:[65]});}finally{await browser.close();}
}
