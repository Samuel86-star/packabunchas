// Real native storage failures, with isolated records and the built Canvas UI.
import path from 'node:path';
import assert from 'node:assert/strict';
export async function captureSaveGuide(browser,base,output){
 const records=[];
 for(const [width,height]of [[390,844],[320,568]]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  try{
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>{
    localStorage.setItem('packabunchas.rescue.wechat.v1','{unreadable-guide');window.saveBackupFails=true;
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){if(key==='packabunchas.rescue.wechat.unreadable.v1'&&saveBackupFails)throw Error('test backup unavailable');return write.call(this,key,value);};
    window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};
   });
   await page.goto(base+'/spikes/wechat-minigame/tests/browser-harness.html');
   await page.waitForFunction(()=>{if(!window.render_game_to_text)return false;advanceTime(0);return JSON.parse(render_game_to_text()).resources.phase==='ready';},null,{polling:100});
   const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
   const tap=async id=>{const p=await page.evaluate(id=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id&&!b.disabled),v=wechatViewport();return {x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.touchscreen.tap(p.x,p.y);await page.evaluate(()=>advanceTime(0));};
   const capture=async(name,title)=>{const file=`${width}-${name}.png`;await page.screenshot({path:path.join(output,file)});records.push({file,title,width,height,scenario:'隔离损坏存档；仅备份写入失败，主存档保持原文',mode:(await state()).mode});};
   assert.match((await state()).saveWarning,/未另存/);
   await capture('home-save-protected','首页 · 原始记录保护');
   await tap('home-continue');assert.equal((await state()).mode,'play');assert.match((await state()).saveWarning,/保存暂不可用/);
   assert.equal(await page.evaluate(()=>localStorage.getItem('packabunchas.rescue.wechat.v1')),'{unreadable-guide');
   await capture('play-save-blocked','保存暂不可用 · 仍可游玩');
   await page.evaluate(()=>saveBackupFails=false);await tap('back');await tap('page-home');await tap('home-continue');
   assert.equal((await state()).saveWarning,'');
   assert.equal(await page.evaluate(()=>localStorage.getItem('packabunchas.rescue.wechat.unreadable.v1')),'{unreadable-guide');
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('packabunchas.rescue.wechat.v1')).current.levelId),1);
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
 return records;
}
