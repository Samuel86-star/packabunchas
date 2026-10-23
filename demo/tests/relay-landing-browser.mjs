import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {RELAY_CAMPAIGN as preview} from '../relay-campaign.js';
import {PRODUCTION_CAMPAIGN as production} from '../production-campaign.js';
import {newAttempt} from '../core.js';
import {nextLinkedHint,applyLinkedStep} from '../linked-hint.js';
import {freshSave} from '../storage.js';
const base=process.env.GAME_BASE_URL??'http://127.0.0.1:8767',out=process.env.LANDING_OUT??'/tmp/relay-landing',browser=await chromium.launch({headless:true}),errors=[],checks=[];
await fs.mkdir(out,{recursive:true});
try{
 for(const native of [false,true])for(const [width,height]of [[320,480],[390,844]])for(const [id,n,text]of [[48,3,'✓ 已换到右舱'],[50,2,'✓ 第1位重型已登船'],[50,4,'✓ 两位重型已登船']]){
  const catalog=native?production:preview,level=catalog.levels.find(l=>l.id===id),save=freshSave(catalog);save.current=newAttempt(level);save.sound=false;
  if(native)for(let k=1;k<id;k++)save.cleared[k]=true;
  for(let i=0;i<n;i++)assert(applyLinkedStep(level,save.current,nextLinkedHint(level,save.current)));
  const key=native?'packabunchas.rescue.wechat.v1':catalog.saveKey,tag=`${native?'native':'web'}-${width}-L${id}-${n}`;
  const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true}),page=await context.newPage(),cdp=await context.newCDPSession(page);
  await page.addInitScript(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key,save});
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/?sample=relay50'));
  await page.waitForFunction(()=>window.render_game_to_text&&Object.values(JSON.parse(render_game_to_text()).art).every(s=>s==='ready'));
  if(native)await page.waitForFunction(()=>nativeMaterialsReady()&&JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='home-continue'));
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const screen=async p=>{const v=native?await page.evaluate(()=>wechatViewport()):(await read()).viewport,b=await page.locator('canvas').boundingBox();return {x:b.x+v.offsetX+p.x*v.scale,y:b.y+v.offsetY+p.y*v.scale};};
  const press=async id=>{const b=(await read()).buttons.find(b=>b.id===id);assert(b,id);const p=await screen({x:b.x+b.w/2,y:b.y+b.h/2});await page.touchscreen.tap(p.x,p.y);await page.evaluate(()=>advanceTime(0));};
  if(native)await press('home-continue');await press('hint');
  const state=await read(),h=state.hint,p=state.pieces.find(p=>p.id===h.id),[cx,cy]=p.cells[0],b=state.level.geometry;
  const from=await screen({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u}),to=await screen({x:b.x+(h.pose.x+.5)*b.u,y:b.y+(h.pose.y+.5)*b.u});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...from,id:1}]});
  for(let k=1;k<=6;k++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*k/6,y:from.y+(to.y-from.y)*k/6,id:1}]});
  assert.deepEqual((await read()).preview.pose,h.pose);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.evaluate(()=>advanceTime(80));
  assert.equal((await read()).landing.milestone.text,text);assert.equal((await read()).hint,null);await page.screenshot({path:`${out}/${tag}-landed.png`});
  await press('hint');assert.equal((await read()).hint.status,'ready');await page.screenshot({path:`${out}/${tag}-next-hint.png`});
  await press('undo');assert.equal((await read()).landing,null);assert.deepEqual((await read()).pieces.map(p=>p.placed),state.pieces.map(p=>p.placed));
  checks.push({native,width,height,id,n,text});
  if(!native&&id===48&&width===320){
   const audio=await page.evaluate(async()=>{
    const {playLinkedSound}=await import('./linked-sound.js'),result=[];
    for(const [kind,milestone]of [['crew-seat',{kind:'boarding',count:1}],['crew-seat',{kind:'boarding',count:2}],['crew-seat',{kind:'transfer',count:2}],['full',null]]){
     const audio=new OfflineAudioContext(1,48000,48000);playLinkedSound(audio,kind,{linkedLevel:6,milestone});const data=(await audio.startRendering()).getChannelData(0);
     let peak=0,energy=0,last=0;for(let i=0;i<data.length;i++){peak=Math.max(peak,Math.abs(data[i]));energy+=data[i]**2;if(Math.abs(data[i])>.001)last=i/48000;}
     result.push({kind,milestone,peak,rms:Math.sqrt(energy/data.length),last});
    }return result;
   });assert(audio.every(a=>a.peak>.01&&a.peak<1));assert(audio.slice(0,3).every(a=>a.last<.23&&a.rms<audio[3].rms));await fs.writeFile(`${out}/audio.json`,JSON.stringify(audio,null,2));
  }
  await context.close();
 }
 assert.deepEqual(errors,[]);await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:true,checks,errors},null,2));console.log(JSON.stringify({passed:true,cases:checks.length,errors}));
}finally{await browser.close();}
