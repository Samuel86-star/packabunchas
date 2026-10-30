import {freshSave} from '../storage.js';
import {newAttempt} from '../core.js';
import {CAMPAIGN} from '../levels.js';
// Deterministic, isolated saves. Captures document the current launch and route,
// not audio timing (covered by victory-browser.mjs with real playback clocks).
export async function captureVictoryGuide(browser,base,output){
 const records=[];
 for(const [width,height] of [[390,844],[320,568]]){
  const save=freshSave(CAMPAIGN),level=CAMPAIGN.levels[0];save.sound=false;save.music=false;save.reducedMotion=false;
  save.current=newAttempt(level);save.current.placements={A:level.solution.A};save.current.rotations.B=0;
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.addInitScript(save=>{localStorage.setItem('packabunchas.rescue.wechat.v1',JSON.stringify(save));window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};},save);
   await page.goto(base+'/spikes/wechat-minigame/tests/browser-harness.html');
   await page.waitForFunction(()=>{if(!window.render_game_to_text)return false;advanceTime(0);return JSON.parse(render_game_to_text()).resources.phase==='ready';},null,{polling:100});
   const coords=await page.evaluate(()=>{const s=JSON.parse(render_game_to_text()),v=wechatViewport(),b=s.buttons.find(b=>b.id==='home-continue');return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};});
   await page.mouse.click(coords.x,coords.y);await page.evaluate(()=>advanceTime(0));
   const drag=await page.evaluate(pose=>{const s=JSON.parse(render_game_to_text()),v=wechatViewport(),p=s.pieces.find(p=>p.id==='B'),b=s.level.geometry,at=(x,y)=>({x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale});return{from:at(p.view.x+p.view.u/2,p.view.y+p.view.u/2),to:at(b.x+(pose.x+.5)*b.u,b.y+(pose.y+.5)*b.u+Math.min(24,b.u*.25))};},level.solution.B);
   await page.mouse.move(drag.from.x,drag.from.y);await page.mouse.down();await page.mouse.move(drag.to.x,drag.to.y,{steps:6});await page.mouse.up();
   for(const [name,delta,mode,title,fadeAdvance=0] of [['victory-launch',1200,'launch','通关 · 合舱点火'],['victory-handoff',50,'chapter','通关 · 起飞结束柔和衔接',80],['victory-route',420,'chapter','通关 · 奖励后返回航线']]){
    // Paint the final ascent frame before the handoff, as a real RAF does.
    // Jumping directly from 1.2s would capture a stale, still-visible ship.
    if(name==='victory-handoff')await page.evaluate(()=>advanceTime(1150));
    await page.evaluate(ms=>advanceTime(ms),delta);if(fadeAdvance)await page.evaluate(ms=>advanceTime(ms),fadeAdvance);const s=await page.evaluate(()=>JSON.parse(render_game_to_text()));if(s.mode!==mode)throw Error(name+': '+s.mode);
    const file=`${width}-${name}.png`;await page.screenshot({path:output+'/'+file});records.push({file,title,width,height,scenario:'隔离存档：真实拖放完成第1关，播放2.4秒起飞流程',mode});
   }
   if(errors.length)throw Error(errors.join('\n'));
  }finally{await context.close();}
 }
 return records;
}
