import {waitForResources} from './resource-ready.mjs';
// Real Canvas + touch verification for Web and built WeChat adapter, not a device run.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt,complete} from '../core.js';
import {nextLinkedHint,applyLinkedStep} from '../linked-hint.js';
const base=process.env.GAME_URL??'http://127.0.0.1:8767',out=process.env.JOURNEY_OUTPUT??'/tmp/packabunchas-route-journey';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[],results=[];
try{
 for(const [native,width,height] of [[false,320,568],[true,320,480],[true,320,568],[true,390,844]]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,isMobile:true}),page=await context.newPage();
  const tag=`${native?'wechat':'web'}-${width}x${height}`,key=native?'packabunchas.rescue.wechat.v1':SAVE_KEY;
  page.on('pageerror',e=>errors.push(tag+': '+e));page.on('console',m=>{if(m.type()==='error')errors.push(tag+': '+m.text());});
  const save=freshSave(catalog);save.sound=false;save.reducedMotion=true;for(let id=1;id<=22;id++)save.cleared[id]=true;save.current=newAttempt(catalog.levels[22]);
  await page.addInitScript(({key,save})=>{if(window.name.startsWith('journey-seed:')){const next=JSON.parse(window.name.slice(13));localStorage.setItem(key,JSON.stringify(next));window.name='';}else if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(save));},{key,save});
  const url=base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/');
  const ready=async()=>{await waitForResources(page);await page.evaluate(()=>advanceTime(3000));};
  await page.goto(url);await ready();
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const stored=()=>page.evaluate(key=>localStorage.getItem(key),key);
  const tap=async id=>{await waitForResources(page);
   await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id&&!b.disabled),id);
   if(native){const pt=await page.evaluate(id=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id),v=wechatViewport();return {x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.touchscreen.tap(pt.x,pt.y);await waitForResources(page);}
   else await page.locator(`[data-control="${id}"]`).tap();await waitForResources(page);
   await page.evaluate(()=>advanceTime(1));
  };
  const browseChapter=async id=>{let current=(await read()).journey.chapterId;while(current!==id){current+=Math.sign(id-current);await tap('chapter-'+current);}};
  const shot=async name=>{await waitForResources(page);return page.screenshot({path:`${out}/${tag}-${name}.png`});};
  const before=await stored();
  await shot('home');assert.deepEqual((await read()).buttons.filter(b=>b.id.startsWith('home-')).map(b=>b.id),['home-continue','home-route','home-friends','home-album']);
  await tap('home-route');await browseChapter(6);assert.equal((await read()).journey.chapterId,6);assert((await read()).buttons.find(b=>b.id==='level-51').disabled);await shot('future-chapter');
  await tap('chapter-5');await tap('chapter-6');await tap('postcard');assert.equal((await read()).mode,'postcard');await shot('postcard-empty');await tap('scene-back');
  await tap('menu');assert(!(await read()).buttons.some(b=>['preview-route','modal-home'].includes(b.id)));await tap('modal-dismiss');await tap('page-home');
  await tap('home-album');await shot('album-first');await tap('album-next');await shot('album-second');await tap('album-card-6');assert.equal((await read()).mode,'postcard');await tap('scene-back');assert.equal((await read()).albumPage,1);await tap('page-home');assert.equal(await stored(),before,'browsing/preview must preserve actual save');
  // Old cleared records must reveal all new cards without replaying milestones.
  const finished=freshSave(catalog);finished.sound=false;finished.reducedMotion=true;for(let id=1;id<=60;id++)finished.cleared[id]=true;
  await page.evaluate(save=>{window.name='journey-seed:'+JSON.stringify(save);},finished);await page.reload();await ready();await tap('home-continue');assert.equal((await read()).mode,'chapter');assert.equal((await read()).journey.chapterId,6);await shot('journey-complete');await tap('page-home');await tap('home-album');await tap('album-next');await shot('album-owned');
  for(const id of [4,5,6]){await tap('album-card-'+id);await shot('postcard-'+id);await tap('scene-back');}
  // Recover the chapter-end settlement from a real save; collect then return to the completed final route.
  const level=catalog.levels[59],a=newAttempt(level);for(let n=0;!complete(level,a.placements)&&n<70;n++)assert(applyLinkedStep(level,a,nextLinkedHint(level,a)));
  assert(complete(level,a.placements));finished.current=a;finished.pendingResult={levelId:60,first:true,independent:true};
  await page.evaluate(save=>{window.name='journey-seed:'+JSON.stringify(save);},finished);await page.reload();await ready();assert.equal((await read()).mode,'postcard');await tap('journey-next');assert.equal((await read()).mode,'chapter');assert.equal((await read()).progress.cleared.length,60);
  results.push({host:native?'built-wechat-canvas':'web',width,height,passed:true});await context.close();
 }
 assert.deepEqual(errors,[]);await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:true,results,errors},null,2));console.log(JSON.stringify({passed:true,results,errors},null,2));
}finally{await browser.close();}
