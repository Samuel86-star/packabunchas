import {waitForResources} from './resource-ready.mjs';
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
import {captureLoadingGuide} from './loading-guide-browser.mjs';
import {GUIDE_SYSTEMS,RUNTIME_GUIDE_SYSTEMS,guideImagePath} from './current-guide-systems.mjs';
import {renderGuide} from './current-guide-page.mjs';
import {renderSystemSheets} from './current-guide-sheets.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const output=path.join(root,'docs/game-design'),staging=await fs.mkdtemp(path.join(os.tmpdir(),'packabunchas-current-'));
const base=process.env.GAME_URL??'http://127.0.0.1:8767';
const titles={home:'首页','home-living':'首页 · 轻浮、暖光与扫光','play-idle-single':'单舱 · 思考时的暖光与眨眼','play-idle-dual':'双舱 · 思考时的暖光与眨眼','friends-unmet':'伙伴手记 · 尚未相遇','home-chapter':'首页 · 完成12关，继续13关','home-progress':'首页 · 旅途中','home-complete':'首页 · 全部通关', 'route-hierarchy':'航线 · 当前17关与未来关卡','route-status':'航线 · 已通关、出发与未解锁','route-spacing':'航线 · 15与16关岛屿间距','route-focus':'航线 · 出发镜头推进','route-fresh':'航线 · 初次出发','route-progress':'航线 · 旅途中','route-locked':'航线 · 章节未解锁','route-ring':'航线 · 星环终点','route-1':'薄荷星航线','route-5':'双子星航线','route-6':'晨光星航线','play-4':'基础拼装','hint-4':'基础提示确认','settings-route':'航线设置','settings-home':'首页设置','settings-play':'局内设置','rules':'玩法说明','restart':'重开确认','play-48':'双重型换舱','hint-48':'换舱下一步提示','hint-52':'固定侧切换提示','album-1':'相册 · 前三站','album-2':'相册 · 后三站','friends':'伙伴手记','friends-16':'回声桥桥手记','arrival':'桥桥归队回忆','album-empty':'相册 · 前三站尚未收集','album-empty-2':'相册 · 后三站尚未收集','album-partial':'相册 · 部分收集','postcard-partial':'薄荷星 · 已收一块','postcard-empty':'薄荷星 · 尚未收集','postcard-celebration':'首次收齐明信片','travel':'跨星飞行','challenge-time':'倒计时挑战','challenge-auto':'第17关 · 无操作自动倒计时','challenge-rules':'限时挑战 · 自动计时说明','challenge-moves':'限步挑战','challenge-failed':'挑战失败与重试'};
for(const f of catalog.friends)if(f.level!==4)titles['friends-'+f.level]=f.name+'手记';
for(const ch of catalog.chapters)titles['postcard-'+ch.id]=ch.name+' · 完整明信片';
const records=[],errors=[];
const designScenes=new Set(GUIDE_SYSTEMS.filter(s=>s.source==='design-concept').flatMap(s=>s.scenes));
function record(name,width,height,scenario,mode){if(designScenes.has(name))return;records.push({file:`${width}-${name}.png`,title:titles[name],width,height,scenario,mode});}
try{
  if(process.env.CURRENT_GUIDE_SKIP_BUILD!=='1')execFileSync(process.execPath,['spikes/wechat-minigame/build.mjs'],{cwd:root,stdio:'inherit'});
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
      // Only missing runtime-system states; packing has its dedicated atlas.
      for(const earned of [0,5,12]){
        const save=freshSave(catalog);save.sound=false;save.reducedMotion=![3,12,22,47].includes(earned);
        for(let n=1;n<=earned;n++)save.cleared[n]=true;
        save.current=earned===0||earned===60?null:newAttempt(catalog.levels[earned===12?11:earned]);
        if(earned===12){save.current.placements=structuredClone(catalog.levels[11].solution);for(const [id,pose]of Object.entries(save.current.placements))save.current.rotations[id]=pose.r;save.pendingResult={levelId:12,first:true,independent:true};}
        const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,isMobile:true}),page=await context.newPage();
        page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
        await page.addInitScript(save=>{localStorage.setItem('packabunchas.rescue.wechat.v1',JSON.stringify(save));window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};},save);
        await page.goto(base+'/spikes/wechat-minigame/tests/browser-harness.html');
        await waitForResources(page);
        const tap=async id=>{await waitForResources(page);const p=await page.evaluate(id=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id&&!b.disabled);if(!b)throw Error('Missing '+id);const v=wechatViewport();return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.touchscreen.tap(p.x,p.y);await page.evaluate(()=>advanceTime(0));await waitForResources(page);};
        const shot=async(name,mode)=>{await waitForResources(page);await page.evaluate(()=>{if(JSON.parse(render_game_to_text()).pageTransition)advanceTime(500);});const s=await page.evaluate(()=>JSON.parse(render_game_to_text()));if(s.mode!==mode)throw Error(`${name}: expected ${mode}, got ${s.mode}`);await page.screenshot({path:path.join(staging,`${width}-${name}.png`)});record(name,width,height,`隔离存档：完成 ${earned} 关`,mode);};
        if(earned===12){
          await shot('postcard-celebration','postcard');await tap('journey-next');await page.evaluate(()=>advanceTime(600));await shot('travel','travel');
        }else{
          if(earned===5){await tap('home-route');await tap('menu');await shot('settings-route','chapter');await tap('modal-dismiss');await tap('page-home');}
          if(earned===0){await tap('home-friends');await shot('friends-unmet','friends');await tap('page-home');}
          await tap('home-album');
          if(earned===0){await shot('album-empty','album');await tap('album-next');await shot('album-empty-2','album');await tap('album-prev');}
          else await shot('album-partial','album');
          await tap('album-card-1');await shot(earned===0?'postcard-empty':'postcard-partial','postcard');
        }
        await context.close();
      }
    }
    records.push(...await captureLoadingGuide(browser,base,staging));
  }finally{await browser.close();}
  if(errors.length)throw new Error(errors.join('\n'));
  for(const item of records){const bytes=await fs.readFile(path.join(staging,item.file));item.sha256=createHash('sha256').update(bytes).digest('hex');}
  const capturedAt=new Date().toISOString(),manifest={capturedAt,host:'built-wechat-canvas-in-chromium',deviceRun:false,levels:catalog.levels.length,chapters:catalog.chapters.length,friends:catalog.friends.length,errors,images:records};
  // Render sheets in staging too; a rendering failure must not publish partial new captures.
  await renderSystemSheets(manifest,{output:staging,imagesDirectory:staging});
  // Publish only after every capture and sheet succeeds. Stable filenames replace the prior set.
  for(const system of RUNTIME_GUIDE_SYSTEMS){
    const directory=path.join(output,system.directory),images=path.join(directory,'screenshots');
    await fs.mkdir(images,{recursive:true});
    const current=records.filter(r=>guideImagePath(r.file).startsWith(system.directory+'/'));
    for(const item of current)await fs.copyFile(path.join(staging,item.file),path.join(output,guideImagePath(item.file)));
    const active=new Set(current.map(r=>r.file));
    for(const file of await fs.readdir(images))if(file.endsWith('.png')&&!active.has(file))await fs.unlink(path.join(images,file));
    await fs.cp(path.join(staging,system.directory),directory,{recursive:true});
  }
  await fs.mkdir(path.join(output,'shared'),{recursive:true});
  await fs.copyFile(path.join(staging,'shared/screen-coverage.json'),path.join(output,'shared/screen-coverage.json'));
  await fs.writeFile(path.join(output,'shared/screenshots.json'),JSON.stringify(manifest,null,2)+'\n');
  await fs.writeFile(path.join(output,'index.html'),renderGuide(manifest));
  console.log(JSON.stringify({output,images:records.length,capturedAt,errors}));
}finally{await fs.rm(staging,{recursive:true,force:true});}
