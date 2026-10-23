import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {RELAY_CAMPAIGN as preview} from '../relay-campaign.js';
import {PRODUCTION_CAMPAIGN as production} from '../production-campaign.js';
import {newAttempt} from '../core.js';
import {nextLinkedHint,applyLinkedStep} from '../linked-hint.js';
import {freshSave} from '../storage.js';
const out=process.env.RAPID_OUT??'/tmp/relay-rapid-browser',base=process.env.GAME_BASE_URL??'http://127.0.0.1:8767';
const browser=await chromium.launch({headless:true}),checks=[],errors=[];
const poses=s=>s.pieces.map(p=>({id:p.id,placed:p.placed,rotation:p.rotation}));
await fs.mkdir(out,{recursive:true});
try{
 for(const native of [false,true])for(const [width,height]of [[320,480],[390,844]])for(const [id,n,command]of [[48,1,'hint'],[48,1,'undo'],[50,2,'hint'],[50,2,'undo'],[50,4,'hint'],[50,4,'undo'],[42,1,'hint-undo']]){
  const catalog=native?production:preview,level=catalog.levels.find(l=>l.id===id),save=freshSave(catalog);save.current=newAttempt(level);save.sound=false;save.reducedMotion=false;
  for(let k=0;k<n;k++)assert(applyLinkedStep(level,save.current,nextLinkedHint(level,save.current)));
  if(native)for(let k=1;k<id;k++)save.cleared[k]=true;
  const expected=structuredClone(save.current),key=native?'packabunchas.rescue.wechat.v1':catalog.saveKey,tag=`${native?'native':'web'}-${width}-L${id}-${n}-${command}`;
  const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:2}),page=await context.newPage(),cdp=await context.newCDPSession(page);
  await page.addInitScript(({key,save})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(save));},{key,save});
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const ready=()=>page.waitForFunction(native=>window.render_game_to_text&&Object.values(JSON.parse(render_game_to_text()).art).every(v=>v==='ready')&&(!native||nativeMaterialsReady()&&JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='home-continue')),native);
  await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/?sample=relay50'));await ready();
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const screen=async p=>{const v=native?await page.evaluate(()=>wechatViewport()):(await read()).viewport,b=await page.locator('canvas').boundingBox();return {x:b.x+v.offsetX+p.x*v.scale,y:b.y+v.offsetY+p.y*v.scale};};
  const press=async id=>{const b=(await read()).buttons.find(b=>b.id===id);assert(b&&!b.disabled,`${tag} ${id}`);const p=await screen({x:b.x+b.w/2,y:b.y+b.h/2});await page.touchscreen.tap(p.x,p.y);await page.waitForTimeout(25);await page.evaluate(()=>advanceTime(0));};
  if(native)await press('home-continue');await press('hint');const before=await read(),step=before.hint,p=before.pieces.find(p=>p.id===step.id),[cx,cy]=p.cells[0],b=before.level.geometry;
  const from=await screen({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u}),to=await screen({x:b.x+(step.pose.x+.5)*b.u,y:b.y+(step.pose.y+.5)*b.u});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...from,id:1}]});
  for(let k=1;k<=4;k++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*k/4,y:from.y+(to.y-from.y)*k/4,id:1}]});await page.waitForTimeout(25);}
  assert.deepEqual((await read()).preview.pose,step.pose);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(25);await page.evaluate(()=>advanceTime(0));
  assert(applyLinkedStep(level,expected,step));const seated=await read();assert(seated.landing);let interruptedAt=null;
  if(command==='hint-undo'){
   await press('hint');assert.equal((await read()).selected,'E');await press('undo');assert.deepEqual(poses(await read()),poses(before));
  }else{
   const turn=nextLinkedHint(level,expected);assert.equal(turn.type,'turn');await press(turn.button);const moving=await read();assert(moving.cabinMotion);assert.equal(moving.landing,null);interruptedAt=moving.cabinMotion.elapsed;
   await press(command);assert.equal((await read()).cabinMotion,null);
   if(command==='hint'){assert(applyLinkedStep(level,expected,turn));assert.deepEqual((await read()).hint,nextLinkedHint(level,expected));assert.deepEqual(poses(await read()),poses(moving));}
   else assert.deepEqual(poses(await read()),poses(seated));
  }
  const after=await read();assert.equal(after.landing,null);assert.equal(after.resonance,null);
  if(command!=='hint'){assert.equal(after.hint,null);assert.equal(after.selected,null);}
  await page.screenshot({path:`${out}/${tag}.png`});
  await page.evaluate(()=>advanceTime(1200));assert.deepEqual(poses(await read()),poses(after));assert.deepEqual((await read()).hint,after.hint);assert.equal((await read()).resonance,null);
  await press('hint');const replanned=await read();assert.equal(replanned.hint.status,'ready');
  await page.reload();await ready();if(native)await press('home-continue');assert.deepEqual(poses(await read()),poses(replanned));assert.deepEqual((await read()).hint,replanned.hint);assert.equal((await read()).landing,null);
  checks.push({native,width,height,id,n,command,interruptedAt});await context.close();console.log('passed',tag);
 }
 assert.deepEqual(errors,[]);
}finally{await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:checks.length===28&&!errors.length,checks,errors},null,2));await browser.close();}
