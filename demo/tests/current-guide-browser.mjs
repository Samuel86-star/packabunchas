// Refresh the single current documentation gallery from the actual built game.
// All saves are isolated browser fixtures; no player profile is opened.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave} from '../storage.js';
import {newAttempt} from '../core.js';
import {captureVictoryGuide} from './victory-guide-browser.mjs';
import {captureLoadingGuide} from './loading-guide-browser.mjs';
import {captureSaveGuide} from './save-guide-browser.mjs';
import {captureSeatPrototypes} from './seat-prototypes-browser.mjs';
import {renderGuide} from './current-guide-page.mjs';
import {renderSystemSheets} from './current-guide-sheets.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const output=path.join(root,'docs/game-design'),staging=await fs.mkdtemp(path.join(os.tmpdir(),'packabunchas-current-'));
const base=process.env.GAME_URL??'http://127.0.0.1:8767';
const titles={home:'首页','home-living':'首页 · 轻浮、暖光与扫光','play-idle-single':'单舱 · 思考时的暖光与眨眼','play-idle-dual':'双舱 · 思考时的暖光与眨眼','friends-unmet':'伙伴手记 · 尚未相遇','home-chapter':'首页 · 完成12关，继续13关','home-progress':'首页 · 旅途中','home-complete':'首页 · 全部通关', 'route-hierarchy':'航线 · 当前17关与未来关卡','route-status':'航线 · 已通关、出发与未解锁','route-spacing':'航线 · 15与16关岛屿间距','route-focus':'航线 · 出发镜头推进','route-fresh':'航线 · 初次出发','route-progress':'航线 · 旅途中','route-locked':'航线 · 章节未解锁','route-ring':'航线 · 星环终点','route-1':'薄荷星航线','route-5':'双子星航线','route-6':'晨光星航线','play-4':'基础拼装','hint-4':'基础提示确认','settings-route':'航线设置','settings-home':'首页设置','settings-play':'局内设置','rules':'玩法说明','restart':'重开确认','play-48':'双重型换舱','hint-48':'换舱下一步提示','hint-52':'固定侧切换提示','album-1':'相册 · 前三站','album-2':'相册 · 后三站','friends':'伙伴手记','friends-16':'回声桥桥手记','arrival':'桥桥归队回忆','album-empty':'相册 · 前三站尚未收集','album-empty-2':'相册 · 后三站尚未收集','album-partial':'相册 · 部分收集','postcard-partial':'薄荷星 · 已收一块','postcard-empty':'薄荷星 · 尚未收集','postcard-celebration':'首次收齐明信片','travel':'跨星飞行','challenge-time':'倒计时挑战','challenge-auto':'第17关 · 无操作自动倒计时','challenge-rules':'限时挑战 · 自动计时说明','challenge-moves':'限步挑战','challenge-failed':'挑战失败与重试'};
for(const f of catalog.friends)if(f.level!==4)titles['friends-'+f.level]=f.name+'手记';
for(const ch of catalog.chapters)titles['postcard-'+ch.id]=ch.name+' · 完整明信片';
const records=[],errors=[];
function record(name,width,height,scenario,mode){records.push({file:`${width}-${name}.png`,title:titles[name],width,height,scenario,mode});}
try{
  execFileSync(process.execPath,['spikes/wechat-minigame/build.mjs'],{cwd:root,stdio:'inherit'});
  process.env.ART_OUTPUT=staging;
  await import('./art-consistency-browser.mjs');
  const inventory=JSON.parse(await fs.readFile(path.join(staging,'report.json'),'utf8'));
  if(inventory.errors.length)throw new Error(inventory.errors.join('\n'));
  for(const scene of inventory.report){
    if(scene.name==='home')continue;
    if(!titles[scene.name])throw new Error('Missing screenshot caption: '+scene.name);
    record(scene.name,scene.width,scene.height,'全部关卡完成的隔离存档；关卡画面为重玩',scene.mode);
  }
  const browser=await chromium.launch();
  try{
    for(const [width,height] of [[390,844],[320,568]]){
      for(const earned of [0,3,5,6,10,12,16,22,26,47,60]){

        const save=freshSave(catalog);save.sound=false;save.reducedMotion=![3,12,22,47].includes(earned);
        for(let n=1;n<=earned;n++)save.cleared[n]=true;
        save.current=earned===0||earned===60?null:newAttempt(catalog.levels[earned===12?11:earned]);
        if(earned===12){save.current.placements=structuredClone(catalog.levels[11].solution);for(const [id,pose]of Object.entries(save.current.placements))save.current.rotations[id]=pose.r;save.pendingResult={levelId:12,first:true,independent:true};}
        const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,isMobile:true}),page=await context.newPage();
        page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
        await page.addInitScript(save=>{localStorage.setItem('packabunchas.rescue.wechat.v1',JSON.stringify(save));window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};},save);
        await page.goto(base+'/spikes/wechat-minigame/tests/browser-harness.html');
        await page.waitForFunction(()=>{if(!window.render_game_to_text)return false;advanceTime(0);return nativeMaterialsReady()&&Object.values(JSON.parse(render_game_to_text()).art).every(v=>v==='ready');},null,{polling:100});
        const tap=async id=>{const p=await page.evaluate(id=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id&&!b.disabled);if(!b)throw Error('Missing '+id);const v=wechatViewport();return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.touchscreen.tap(p.x,p.y);await page.evaluate(()=>advanceTime(0));};
        const shot=async(name,mode)=>{await page.evaluate(()=>{if(JSON.parse(render_game_to_text()).pageTransition)advanceTime(500);});const s=await page.evaluate(()=>JSON.parse(render_game_to_text()));if(s.mode!==mode)throw Error(`${name}: expected ${mode}, got ${s.mode}`);await page.screenshot({path:path.join(staging,`${width}-${name}.png`)});record(name,width,height,`隔离存档：完成 ${earned} 关`,mode);};
        if([0,5,16,26].includes(earned)){
          await tap('home-route');
          if(earned===26)while(await page.evaluate(()=>JSON.parse(render_game_to_text()).route.offset>0))await tap('route-up');
          await shot(earned===0?'route-fresh':earned===5?'route-progress':earned===16?'route-hierarchy':'route-ring','chapter');
          if(earned===16){
            await tap('route-down');await shot('route-spacing','chapter');await tap('route-up');
            const center=await page.evaluate(()=>{const s=JSON.parse(render_game_to_text()),v=wechatViewport();return{x:v.offsetX+195*v.scale,y:v.offsetY+(s.route.top+s.route.bottom)/2*v.scale};});
            await page.mouse.move(center.x,center.y);await page.mouse.down();await page.mouse.move(center.x,center.y-95,{steps:8});await page.mouse.up();await page.evaluate(()=>advanceTime(0));
            await shot('route-status','chapter');
            await tap('level-17');await page.evaluate(()=>advanceTime(550));await page.evaluate(()=>advanceTime(180));await page.evaluate(()=>advanceTime(2000));await shot('challenge-auto','play');await tap('back');await tap('page-home');
          }
          if(earned===0){await tap('chapter-2');await tap('chapter-3');await tap('chapter-4');await shot('route-locked','chapter');}
          if(earned===5){
            await tap('menu');await shot('settings-route','chapter');await tap('modal-motion');await tap('modal-dismiss');
            await page.evaluate(()=>advanceTime(1200));await tap('level-6');await page.evaluate(()=>advanceTime(275));
            await shot('route-focus','chapter');await page.evaluate(()=>advanceTime(275));
            await tap('back');await tap('menu');await tap('modal-motion');await tap('modal-dismiss');
          }
          if(earned!==16)await tap('page-home');
        }
        if(earned===6)await shot('home-progress','home');
        if(earned===22){await page.evaluate(()=>advanceTime(750));await shot('home-living','home');}
        else if([3,47].includes(earned)){await tap('home-continue');await page.evaluate(()=>advanceTime(4810));await shot(earned===3?'play-idle-single':'play-idle-dual','play');}
        else if(earned===16||earned===26){/* Route-only fixture; collection states are captured separately. */}
        else if(earned===60){await shot('home-complete','home');}
        else if(earned===12){await shot('postcard-celebration','postcard');await tap('journey-next');await page.evaluate(()=>advanceTime(600));await shot('travel','travel');await page.evaluate(()=>advanceTime(10000));await tap('page-home');await shot('home-chapter','home');}
        else if(earned===6||earned===10){
          await tap('home-continue');await shot(earned===6?'challenge-time':'challenge-moves','play');
          if(earned===6){
            await tap('rules');await shot('challenge-rules','play');await tap('modal-close');
            await page.evaluate(()=>{advanceTime(60000);advanceTime(60000);});
            if(await page.evaluate(()=>JSON.parse(render_game_to_text()).modal)!=='challenge-failed')throw Error('Timer failure was not shown');
            await shot('challenge-failed','play');
          }
        }else{
          if(earned===0){await shot('home','home');await tap('home-friends');await shot('friends-unmet','friends');await tap('page-home');}
          await tap('home-album');
          if(earned===0){await shot('album-empty','album');await tap('album-next');await shot('album-empty-2','album');await tap('album-prev');}
          if(earned===5)await shot('album-partial','album');
          await tap('album-card-1');
          await shot(earned===0?'postcard-empty':'postcard-partial','postcard');
        }
        await context.close();
      }
    }
    records.push(...await captureVictoryGuide(browser,base,staging));
    records.push(...await captureLoadingGuide(browser,base,staging));
    records.push(...await captureSaveGuide(browser,base,staging));
    records.push(...await captureSeatPrototypes(browser,base,staging));
  }finally{await browser.close();}
  if(errors.length)throw new Error(errors.join('\n'));
  for(const item of records){const bytes=await fs.readFile(path.join(staging,item.file));item.sha256=createHash('sha256').update(bytes).digest('hex');}
  const capturedAt=new Date().toISOString(),manifest={capturedAt,host:'built-wechat-canvas-in-chromium',deviceRun:false,levels:catalog.levels.length,chapters:catalog.chapters.length,friends:catalog.friends.length,errors,images:records};
  // Render sheets in staging too; a rendering failure must not publish partial new captures.
  await renderSystemSheets(manifest,{output:staging,imagesDirectory:staging});
  // Publish only after every capture and sheet succeeds. Stable filenames replace the prior set.
  const images=path.join(output,'screenshots');await fs.mkdir(images,{recursive:true});
  for(const item of records)await fs.copyFile(path.join(staging,item.file),path.join(images,item.file));
  const active=new Set(records.map(r=>r.file));for(const file of await fs.readdir(images))if(file.endsWith('.png')&&!active.has(file))await fs.unlink(path.join(images,file));
  await fs.cp(path.join(staging,'screens'),path.join(output,'screens'),{recursive:true});
  await fs.copyFile(path.join(staging,'screen-coverage.json'),path.join(output,'screen-coverage.json'));
  await fs.writeFile(path.join(output,'screenshots.json'),JSON.stringify(manifest,null,2)+'\n');
  await fs.writeFile(path.join(output,'index.html'),renderGuide(manifest));
  console.log(JSON.stringify({output,images:records.length,capturedAt,errors}));
}finally{await fs.rm(staging,{recursive:true,force:true});}
