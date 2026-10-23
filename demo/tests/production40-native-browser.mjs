import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {newAttempt} from '../core.js';
const out=process.env.PRODUCTION40_OUT??'/tmp/production40-ui',browser=await chromium.launch({headless:true}),errors=[],checks=[];
await fs.mkdir(out,{recursive:true});
try{
for(const [width,height]of [[320,480],[320,568],[375,667],[390,844],[430,932]]){
 const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:2}),page=await context.newPage();
 await context.addInitScript(()=>{const s=sessionStorage.getItem('case-save');if(s)localStorage.setItem('packabunchas.rescue.wechat.v1',s);});
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto(`${process.env.GAME_BASE_URL??'http://127.0.0.1:8766'}/spikes/wechat-minigame/tests/browser-harness.html`);
 for(const level of catalog.levels.filter(l=>!process.env.LEVEL_IDS||process.env.LEVEL_IDS.split(',').map(Number).includes(l.id))){
  const cleared=Object.fromEntries(catalog.levels.filter(l=>l.id<level.id).map(l=>[l.id,true]));
  const save={schema:1,cleared,independent:cleared,hintUsed:{},current:newAttempt(level),pendingResult:null,sound:false,reducedMotion:true};
  await page.evaluate(save=>sessionStorage.setItem('case-save',JSON.stringify(save)),save);await page.reload();
  await page.waitForFunction(()=>window.render_game_to_text&&Object.values(JSON.parse(render_game_to_text()).art).every(v=>v==='ready')&&nativeMaterialsReady());
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text())),vp=await page.evaluate(()=>wechatViewport());
  const press=async id=>{const b=(await read()).buttons.find(b=>b.id===id);assert(b,id);await page.touchscreen.tap(vp.offsetX+(b.x+b.w/2)*vp.scale,vp.offsetY+(b.y+b.h/2)*vp.scale);await page.evaluate(()=>advanceTime(0));};
  await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='home-continue'));await press('home-continue');let s=await read();assert.equal(s.level.id,level.id);assert.equal(s.mode,'play');
  const b=s.level.geometry,t=s.tray.interior;
  assert(b.u*vp.scale>=29,`${width}x${height} L${level.id} cells ${b.u*vp.scale}`);
  for(const p of s.pieces.filter(p=>!p.locked&&!p.placed)){
   assert(p.view.x>=t.x-.01&&p.view.x+p.view.w<=t.x+t.w+.01,`${level.id} crew x`);
   assert(p.view.y>=t.y-.01&&p.view.y+p.view.h<=t.y+t.h+.01,`${level.id} crew y`);
   assert(p.view.u*vp.scale>=16,`${level.id} crew too small ${p.view.u*vp.scale}`);
   assert(Math.abs(p.view.y+p.view.h/2-(t.y+t.h/2))<.01,'vertical centre');
  }
  for(const id of ['undo','rotate','hint']){const key=s.buttons.find(b=>b.id===id);assert(key);assert(key.h*vp.scale>=43.9);assert(vp.offsetY+(key.y+key.h)*vp.scale<=height-vp.insetBottom+.1);assert(key.y>=t.y+t.h);}
  if(width===390||level.id>=41||[1,6,7,26,30,31,33,37,39,40].includes(level.id))await page.screenshot({path:`${out}/${width}x${height}-L${level.id}.png`});
  await press('hint');s=await read();if(level.cabin)assert.equal(s.hint?.status,'ready');else{assert.equal(s.modal,'hint');await press('modal-use-hint');s=await read();assert.equal(s.hint?.status,'ready');}
  if(level.id>=41||[6,7,26,30,31,33,37,39,40].includes(level.id))await page.screenshot({path:`${out}/${width}x${height}-L${level.id}-hint.png`});
  checks.push({width,height,level:level.id,boardCell:b.u*vp.scale,crewCell:Math.min(...s.pieces.filter(p=>!p.locked).map(p=>p.tray.u*vp.scale)),hint:s.hint?.type});
 }
 await context.close();console.log('checked',width,height);
}
assert.deepEqual(errors,[]);await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:true,checks,errors},null,2));console.log(JSON.stringify({passed:true,cases:checks.length,errors}));
}finally{await browser.close();await fs.writeFile(`${out}/partial.json`,JSON.stringify({checks,errors},null,2));}
