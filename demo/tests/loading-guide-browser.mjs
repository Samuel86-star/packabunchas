// Capture the real loading gate with an intercepted image request, not painted test UI.
import path from 'node:path';
import {freshSave} from '../storage.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
export async function captureLoadingGuide(browser,base,output){
 const records=[];
 for(const [width,height]of [[390,844],[320,568]]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  try{
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   let blocked=true,pending;
   await page.route('**/journal-assets/assets/journal/home-ui.png',route=>{if(blocked)pending=route;else return route.continue();});
   const save=freshSave(catalog);save.sound=false;save.reducedMotion=true;
   await page.addInitScript(save=>{localStorage.setItem('packabunchas.rescue.wechat.v1',JSON.stringify(save));window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};},save);
   await page.goto(base+'/spikes/wechat-minigame/tests/browser-harness.html',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>{if(!window.render_game_to_text)return false;advanceTime(0);const s=JSON.parse(render_game_to_text());return s.resources.phase==='loading'&&s.resources.ready===s.resources.total-1;},null,{polling:100});
   const capture=async(name,title)=>{await page.evaluate(()=>advanceTime(0));const file=`${width}-${name}.png`;await page.screenshot({path:path.join(output,file)});records.push({file,title,width,height,scenario:'隔离存档；拦截一个必需图片请求验证真实加载与失败状态',mode:name});};
   await capture('loading','资源加载 · 准备旅途');
   await pending.abort();await page.waitForFunction(()=>{advanceTime(0);return JSON.parse(render_game_to_text()).resources.phase==='failed';},null,{polling:100});
   await capture('loading-failed','资源加载失败 · 重试');
   blocked=false;
   const target=await page.evaluate(()=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id==='retry-art'),v=wechatViewport();return {x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};});
   await page.touchscreen.tap(target.x,target.y);
   await page.waitForFunction(()=>{advanceTime(0);return JSON.parse(render_game_to_text()).resources.phase==='ready';},null,{polling:100});
   const state=await page.evaluate(()=>JSON.parse(render_game_to_text()));if(state.mode!=='home'||state.progress.cleared.length||errors.length)throw Error('Loading recovery mismatch '+errors.join(';'));
  }finally{await context.close();}
 }
 return records;
}
