// Force clock expiry only during a real hint tap, using isolated browser saves.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt} from '../core.js';
const base=process.env.GAME_URL??'http://127.0.0.1:8769',out=process.env.HINT_OUTPUT??'/tmp/packabunchas-hint-deadline';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[];
try{
 for(const native of [false,true])for(const id of [1,31]){
  const width=native?320:390,height=native?568:844,tag=`${native?'native':'web'}-${width}-L${id}`;
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  try{
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   const save=freshSave(catalog);save.sound=false;save.music=false;save.reducedMotion=true;
   for(let n=1;n<id;n++)save.cleared[n]=true;save.current=newAttempt(catalog.levels[id-1]);
   const key=native?'packabunchas.rescue.wechat.v1':SAVE_KEY;
   await page.addInitScript(({key,save})=>{
    localStorage.setItem(key,JSON.stringify(save));const now=Date.now;let tick=0;
    Date.now=()=>window.expireHintSearch?now()+500*(++tick):now();
   },{key,save});
   await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/'));
   await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');
   const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
   const tap=async id=>{
    await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id&&!b.disabled),id);
    if(!native)await page.locator('#control-'+id).click();
    else{const p=await page.evaluate(id=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id&&!b.disabled),v=wechatViewport();if(!b)throw Error('Missing '+id);return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.touchscreen.tap(p.x,p.y);}
   };
   await tap('home-continue');await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode==='play');
   const before=await page.evaluate(key=>localStorage.getItem(key),key),pieces=(await state()).pieces.map(p=>p.placed);
   await page.evaluate(()=>expireHintSearch=true);await tap('hint');await page.evaluate(()=>expireHintSearch=false);
   const failed=await state();assert.equal(failed.hint,null);assert.equal(failed.hintUsed,false);assert.equal(failed.assisted,false);assert.equal(failed.modal,null);assert.match(failed.notice,/暂/);assert.deepEqual(failed.pieces.map(p=>p.placed),pieces);
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),before);
   await page.screenshot({path:`${out}/${tag}-timeout.png`});
   await tap('hint');if(id===1){assert.equal((await state()).modal,'hint');await tap('modal-use-hint');}
   assert.equal((await state()).hint?.status,'ready');assert.equal((await state()).hintUsed,true);
   await page.screenshot({path:`${out}/${tag}-retry.png`});assert.deepEqual(errors,[]);results.push({tag,timeoutPreservesSave:true,retry:true,errors});
  }finally{await context.close();}
 }
 console.log(JSON.stringify(results));
}finally{await browser.close();}
