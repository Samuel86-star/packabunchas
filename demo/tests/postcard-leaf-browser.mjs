import {waitForResources} from './resource-ready.mjs';
// Inspect actual Canvas glyphs and earned artwork, with isolated natural-progress saves.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave} from '../storage.js';
import {newAttempt} from '../core.js';
const out=process.env.POSTCARD_OUTPUT??'/tmp/packabunchas-postcard-leaf';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),report=[],errors=[];
try{for(const [width,height,status,bottom,left] of [[320,480,20,0,154],[320,568,20,0,224],[390,844,47,34,294],[430,932,47,34,334]]){
 for(const ch of catalog.chapters)for(const count of ch.id===1?[0,1,2,3,4]:[0,2,4]){
  const tag=`${width}-${height}-star${ch.id}-${count}`,context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,isMobile:true,hasTouch:true}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(`${tag}: ${e}`));page.on('console',m=>{if(m.type()==='error')errors.push(`${tag}: ${m.text()}`);});
  const save=freshSave(catalog);save.sound=false;save.reducedMotion=true;
  for(let n=1;n<=(count?ch.milestones[count-1]:ch.start-1);n++)save.cleared[n]=true;
  const next=catalog.levels.find(l=>!save.cleared[l.id]);save.current=next?newAttempt(next):null;save.learned={};
  const device={windowInfo:{windowWidth:width,windowHeight:height,pixelRatio:2,statusBarHeight:status,safeArea:{top:status,left:0,right:width,bottom:height-bottom}},menuButton:{top:status+4,bottom:status+36,left,right:width-8,height:32,width:width-8-left}};
  await page.addInitScript(({save,device})=>{
   window.__wechatTestDevice=device;localStorage.setItem('packabunchas.rescue.wechat.v1',JSON.stringify(save));
   const p=CanvasRenderingContext2D.prototype,fill=p.fillText,clear=p.clearRect,draw=p.drawImage;
   p.clearRect=function(...args){window.__text=[];window.__prints=[];return clear.apply(this,args);};
   p.drawImage=function(image,...args){if(/postcard-[1-6]\.png/.test(image.src??''))(window.__prints??=[]).push(image.src);return draw.call(this,image,...args);};
   p.fillText=function(label,x,y,...args){const m=this.measureText(label),t=this.getTransform(),dx=this.textAlign==='center'?-m.width/2:this.textAlign==='right'?-m.width:0;
    const pts=[[x+dx,y-m.actualBoundingBoxAscent],[x+dx+m.width,y-m.actualBoundingBoxAscent],[x+dx,y+m.actualBoundingBoxDescent],[x+dx+m.width,y+m.actualBoundingBoxDescent]].map(([x,y])=>({x:(t.a*x+t.c*y+t.e)/2,y:(t.b*x+t.d*y+t.f)/2}));
    (window.__text??=[]).push({label,font:this.font,x:Math.min(...pts.map(p=>p.x)),y:Math.min(...pts.map(p=>p.y)),right:Math.max(...pts.map(p=>p.x)),bottom:Math.max(...pts.map(p=>p.y))});return fill.call(this,label,x,y,...args);
   };
  },{save,device});
  await page.goto((process.env.GAME_URL??'http://127.0.0.1:8767')+'/spikes/wechat-minigame/tests/browser-harness.html');
  await waitForResources(page);
  const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const tap=async id=>{await waitForResources(page);const p=await page.evaluate(id=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id&&!b.disabled),v=wechatViewport();if(!b)throw Error(`Missing ${id}`);return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.touchscreen.tap(p.x,p.y);await waitForResources(page);await page.evaluate(()=>advanceTime(400));};
  const browseChapter=async id=>{let current=(await state()).journey.chapterId;while(current!==id){current+=Math.sign(id-current);await tap('chapter-'+current);}};
  const before=await page.evaluate(()=>localStorage.getItem('packabunchas.rescue.wechat.v1'));
  await tap('home-album');if(ch.id>3)await tap('album-next');await tap('album-card-'+ch.id);
  let s=await state();assert.equal(s.mode,'postcard');assert.equal(s.journey.chapters[ch.id-1].fragments.count,count);
  assert.deepEqual(s.buttons.map(b=>b.id),['page-home','menu','scene-back'],'browsing never advances or duplicates the return');
  const texts=await page.evaluate(()=>window.__text),prints=await page.evaluate(()=>window.__prints),v=await page.evaluate(()=>wechatViewport());
  assert.equal(prints.length,count===4?1:count,`${tag}: only earned image pieces are drawn`);
  for(const t of texts){
   assert(t.x>=0&&t.right<=width+.1&&t.y>=status&&t.bottom<=height-bottom,`${tag}: text outside safe display: ${t.label}`);
   if(!t.label.includes('返回'))assert(t.font.includes('StarJournal')&&!t.font.includes('bold'),`${tag}: consistent paper typeface ${t.label}`);
  }
  for(const a of texts)for(const b of texts)if(a!==b)assert(!(Math.min(a.right,b.right)>Math.max(a.x,b.x)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.y,b.y)+1),`${tag}: glyph collision ${a.label}/${b.label}`);
  const back=s.buttons.find(b=>b.id==='scene-back');assert(back.w*v.scale>=44&&back.h*v.scale>=43.9);assert(v.offsetY+(back.y+back.h)*v.scale<=height-bottom);
  if(count<4)assert(texts.some(t=>t.label===`下一块 · 完成第 ${ch.milestones[count]} 关`));
  else for(const caption of ch.caption)assert(texts.some(t=>t.label===caption));
  await waitForResources(page);await page.screenshot({path:`${out}/${tag}.png`});
  assert.equal(await page.evaluate(()=>localStorage.getItem('packabunchas.rescue.wechat.v1')),before,`${tag}: opening the print leaves the save intact`);
  await tap('menu');await tap('modal-dismiss');await tap('scene-back');s=await state();assert.equal(s.mode,'album');assert.equal(s.albumPage,ch.id>3?1:0);
  await tap('page-home');await tap('home-route');await browseChapter(ch.id);await tap('postcard');await tap('scene-back');assert.equal((await state()).mode,'chapter');assert.equal((await state()).journey.chapterId,ch.id);
  assert.equal(await page.evaluate(()=>localStorage.getItem('packabunchas.rescue.wechat.v1')),before,`${tag}: browsing leaves the save byte-for-byte intact`);
  report.push({tag,count,passed:true});await context.close();
 }
}assert.deepEqual(errors,[]);console.log(JSON.stringify({cases:report.length,errors,out}));}finally{await fs.writeFile(out+'/report.json',JSON.stringify({report,errors},null,2));await browser.close();}
