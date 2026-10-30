// Inspect current native-adapter frames with an isolated save and deterministic clock.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave} from '../storage.js';
import {newAttempt} from '../core.js';
const base=process.env.GAME_URL??'http://127.0.0.1:8769',out=process.env.SKY_OUTPUT??'/tmp/packabunchas-sky';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[];
try{
 for(const [width,height,id]of [[320,568,4],[390,844,48]]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const save=freshSave(catalog);save.sound=false;save.reducedMotion=false;save.current=newAttempt(catalog.levels[id-1]);for(let n=1;n<id;n++)save.cleared[n]=true;
  await page.addInitScript(save=>{localStorage.setItem('packabunchas.rescue.wechat.v1',JSON.stringify(save));window.__testNativeRAF=requestAnimationFrame.bind(window);window.__testNativeCancelRAF=cancelAnimationFrame.bind(window);window.__testRunRAF=false;window.requestAnimationFrame=fn=>window.__testRunRAF?window.__testNativeRAF(fn):1;window.cancelAnimationFrame=id=>{if(window.__testRunRAF)window.__testNativeCancelRAF(id);};},save);
  await page.goto(base+'/spikes/wechat-minigame/tests/browser-harness.html');
  await page.waitForFunction(()=>{if(!window.render_game_to_text)return false;advanceTime(0);return nativeMaterialsReady()&&Object.values(JSON.parse(render_game_to_text()).art).every(v=>v==='ready');},null,{polling:100});
  const tap=async id=>{const p=await page.evaluate(id=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id);if(!b)throw Error('Missing '+id);const v=wechatViewport();return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.mouse.click(p.x,p.y);await page.evaluate(()=>advanceTime(0));};
  await tap('home-continue');await page.evaluate(()=>advanceTime(2000));
  const before=await page.screenshot({path:`${out}/${width}-sky-before.png`});
  await page.evaluate(()=>advanceTime(1100));
  const meteor=await page.screenshot({path:`${out}/${width}-sky-meteor.png`});assert(!before.equals(meteor),'active sky should visibly change');
  await tap('menu');await tap('modal-motion');await tap('modal-dismiss');
  const still=await page.screenshot({path:`${out}/${width}-sky-reduced.png`});await page.evaluate(()=>advanceTime(17000));
  assert(still.equals(await page.screenshot()),'reduced motion leaves the entire idle frame unchanged');
  assert.equal(JSON.parse(await page.evaluate(()=>localStorage.getItem('packabunchas.rescue.wechat.v1'))).reducedMotion,true);
  // Restore the browser clock to prove idle sky refreshes without input.
  await page.evaluate(()=>{window.__testRunRAF=true;});
  await tap('menu');await tap('modal-motion');await tap('modal-dismiss');
  const automatic=await page.screenshot();await page.waitForTimeout(450);
  assert(!automatic.equals(await page.screenshot()),'idle sky refreshes without manual advance or input');
  await context.close();
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,views:['320x568 single cabin','390x844 dual cabin'],meteor:true,reducedMotion:true,errors}));
}finally{await browser.close();}
