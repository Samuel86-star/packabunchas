import {waitForResources} from './resource-ready.mjs';
// Visual evidence is reviewed separately; these checks cover layout and behaviour.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave} from '../storage.js';
const output=process.env.JOURNAL_OUTPUT??'/tmp/packabunchas-companion-journal';
await fs.mkdir(output,{recursive:true});
const browser=await chromium.launch(),errors=[],results=[];
try{for(const [width,height,status,bottom,left] of [[320,480,20,0,224],[320,568,20,0,224],[390,844,47,34,294],[428,926,47,34,332],[430,932,47,34,334],[320,568,20,0,140]]){
 for(const earned of [true,false]){
  const tag=`${width}-${height}-${left}-${earned?'met':'future'}`;
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,isMobile:true});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(`${tag}: ${e}`));
  const save=freshSave(catalog);save.sound=false;save.reducedMotion=true;
  if(earned)for(let id=1;id<=60;id++)save.cleared[id]=true;
  const device={windowInfo:{windowWidth:width,windowHeight:height,pixelRatio:2,statusBarHeight:status,safeArea:{top:status,left:0,right:width,bottom:height-bottom}},menuButton:{top:status+4,bottom:status+36,left,right:width-8,height:32,width:width-8-left}};
  await page.addInitScript(({save,device})=>{
   window.__wechatTestDevice=device;localStorage.setItem('packabunchas.rescue.wechat.v1',JSON.stringify(save));
   const proto=CanvasRenderingContext2D.prototype,fill=proto.fillText,clear=proto.clearRect;
   proto.clearRect=function(...args){window.__text=[];return clear.apply(this,args);};
   proto.fillText=function(label,x,y,...args){const m=this.measureText(label),t=this.getTransform(),dx=this.textAlign==='center'?-m.width/2:this.textAlign==='right'?-m.width:0;
    (window.__text??=[]).push({label,font:this.font,color:this.fillStyle,x:(t.a*(x+dx)+t.e)/2,y:(t.d*(y-m.actualBoundingBoxAscent)+t.f)/2,w:m.width*t.a/2,h:(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)*t.d/2});return fill.call(this,label,x,y,...args);
   };
  },{save,device});
  await page.goto((process.env.GAME_URL??'http://127.0.0.1:8767')+'/spikes/wechat-minigame/tests/browser-harness.html');
  await waitForResources(page);
  const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const tap=async id=>{await waitForResources(page);const p=await page.evaluate(id=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id&&!b.disabled);if(!b)throw Error(`Missing ${id}`);const v=wechatViewport();return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.touchscreen.tap(p.x,p.y);await waitForResources(page);await page.evaluate(()=>advanceTime(400));};
  await tap('home-friends');assert.equal((await state()).buttons.some(b=>b.id==='return'),false);
  await waitForResources(page);await page.screenshot({path:`${output}/${tag}-home-entry.png`});await tap('page-home');
  await tap('home-album');assert.equal((await state()).buttons.some(b=>b.id==='album-return'),false);await tap('page-home');
  await tap('home-route');const chapter=(await state()).journey.chapterId;await tap('friends');
  while((await state()).buttons.some(b=>b.id==='friend-prev'&&!b.disabled))await tap('friend-prev');
  for(const [i,friend]of catalog.friends.entries()){
   const s=await state();assert.equal(s.journey.selectedFriendLevel,friend.level);
   const v=await page.evaluate(()=>wechatViewport());
   const controls=s.buttons.filter(b=>['friend-prev','friend-next','memory-16','return'].includes(b.id));
   for(const b of controls){assert(b.w*v.scale>=43.9&&b.h*v.scale>=43.9,`${tag} ${b.id} 44px touch target`);assert(v.offsetY+(b.y+b.h)*v.scale<=height-bottom,`${tag} ${b.id} safe bottom`);}
   for(const a of controls)for(const b of controls)if(a!==b)assert(!(Math.min(a.x+a.w,b.x+b.w)>Math.max(a.x,b.x)&&Math.min(a.y+a.h,b.y+b.h)>Math.max(a.y,b.y)),`${tag} controls overlap ${a.id}/${b.id}`);
   const texts=await page.evaluate(()=>window.__text);
   assert.equal(s.art['journal-font'],'ready');
   for(const label of ['伙伴手记',friend.name]){
    const drawn=texts.find(t=>t.label===label);assert(drawn.font.includes('StarJournal'),`${tag} ${label} uses bundled outlines`);
    assert(!drawn.font.includes('bold'),`${tag} no synthetic bold on paper`);
   }
   const content=texts.filter(t=>!['首页', '返回航线'].includes(t.label));
   for(const t of content){assert(t.x>=0&&t.x+t.w<=width+.1,`${tag} text outside horizontal bounds: ${t.label}`);}
   for(const a of content)for(const b of content)if(a!==b)assert(!(Math.min(a.x+a.w,b.x+b.w)>Math.max(a.x,b.x)+1&&Math.min(a.y+a.h,b.y+b.h)>Math.max(a.y,b.y)+1),`${tag} text collision: ${a.label} / ${b.label}`);
   assert.equal(texts.some(t=>t.label.startsWith('FRIEND')||t.label==='已相遇'),false,'no repeated standalone collection labels');
   assert.equal(texts.filter(t=>t.label==='尚未相遇').length,earned?0:1,'one future-portrait stamp only');
   assert.equal(s.buttons.some(b=>b.id==='memory-16'),earned&&friend.level===16);
   await waitForResources(page);await page.screenshot({path:`${output}/${tag}-${friend.level}.png`});
   if(earned&&friend.level===16){await tap('memory-16');assert.equal((await state()).mode,'arrival');await tap('journey-next');assert.equal((await state()).journey.selectedFriendLevel,16);}
   if(i<catalog.friends.length-1)await tap('friend-next');
  }
  await tap('return');assert.equal((await state()).mode,'chapter');assert.equal((await state()).journey.chapterId,chapter);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('packabunchas.rescue.wechat.v1')));assert.deepEqual(saved.cleared,save.cleared);assert.equal(saved.current,save.current);
  results.push({tag,screens:catalog.friends.length,passed:true});await context.close();
 }
}assert.deepEqual(errors,[]);await fs.writeFile(`${output}/report.json`,JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results,errors},null,2));}finally{await browser.close();}
