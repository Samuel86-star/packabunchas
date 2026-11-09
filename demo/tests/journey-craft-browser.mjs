import {waitForResources} from './resource-ready.mjs';
import {returnHome} from './browser-navigation.mjs';
// Actual glyphs, touch targets and collection states; visual judgement stays separate.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave} from '../storage.js';
const out=process.env.CRAFT_OUTPUT??'/tmp/packabunchas-journey-craft';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[],report=[];
try{for(const [width,height,status,bottom,left] of [[320,480,20,0,154],[320,568,20,0,224],[390,844,47,34,294]]){
 for(const earned of [0,5,60]){
  const tag=`${width}-${height}-${earned}`,context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,isMobile:true}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(`${tag}: ${e}`));page.on('console',m=>{if(m.type()==='error')errors.push(`${tag}: ${m.text()}`);});
  const save=freshSave(catalog);save.sound=false;save.reducedMotion=true;for(let id=1;id<=earned;id++)save.cleared[id]=true;
  const device={windowInfo:{windowWidth:width,windowHeight:height,pixelRatio:2,statusBarHeight:status,safeArea:{top:status,left:0,right:width,bottom:height-bottom}},menuButton:{top:status+4,bottom:status+36,left,right:width-8,height:32,width:width-8-left}};
  await page.addInitScript(({device,save})=>{
   window.__wechatTestDevice=device;localStorage.setItem('packabunchas.rescue.wechat.v1',JSON.stringify(save));
   const p=CanvasRenderingContext2D.prototype,fill=p.fillText,clear=p.clearRect;
   p.clearRect=function(...args){window.__text=[];return clear.apply(this,args);};
   p.fillText=function(label,x,y,...args){const m=this.measureText(label),t=this.getTransform(),dx=this.textAlign==='center'?-m.width/2:this.textAlign==='right'?-m.width:0;
    (window.__text??=[]).push({label,font:this.font,x:(t.a*(x+dx)+t.e)/2,y:(t.d*(y-m.actualBoundingBoxAscent)+t.f)/2,w:m.width*t.a/2,h:(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)*t.d/2});return fill.call(this,label,x,y,...args);
   };
  },{device,save});
  await page.goto((process.env.GAME_URL??'http://127.0.0.1:8769')+'/spikes/wechat-minigame/tests/browser-harness.html');
  await waitForResources(page);
  const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const tap=async id=>{await waitForResources(page);const p=await page.evaluate(id=>{const s=JSON.parse(render_game_to_text()),b=s.buttons.find(b=>b.id===id&&!b.disabled);if(!b)throw Error(`Missing ${id}`);const v=wechatViewport();return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.touchscreen.tap(p.x,p.y);await waitForResources(page);await page.evaluate(()=>advanceTime(400));};
  const browseChapter=async id=>{let current=(await state()).journey.chapterId;while(current!==id){current+=Math.sign(id-current);await tap('chapter-'+current);}};
  const check=async name=>{
   const texts=await page.evaluate(()=>window.__text),s=await state(),v=await page.evaluate(()=>wechatViewport());
   for(const t of texts){assert(t.x>=0&&t.x+t.w<=width+.1,`${tag} ${name}: text outside screen ${t.label}`);}
   if(s.mode==='album'){
    for(const t of texts.filter(t=>!t.label.startsWith('返回'))){assert(t.font.includes('StarJournal')&&!t.font.includes('bold'),`${tag} paper lettering: ${t.label}`);}
    for(const a of texts)for(const b of texts)if(a!==b)assert(!(Math.min(a.x+a.w,b.x+b.w)>Math.max(a.x,b.x)+1&&Math.min(a.y+a.h,b.y+b.h)>Math.max(a.y,b.y)+1),`${tag} ${name}: overlapping ${a.label}/${b.label}`);
   }
   const bs=s.buttons.filter(b=>!['menu','page-home'].includes(b.id));
   for(const b of bs)assert(b.w*v.scale>=43.9&&b.h*v.scale>=43.9&&v.offsetY+(b.y+b.h)*v.scale<=height-bottom+.1,`${tag} ${name}: safe 44px control ${b.id}`);
   if(s.mode==='album')for(const a of bs)for(const b of bs)if(a!==b)assert(!(Math.min(a.x+a.w,b.x+b.w)>Math.max(a.x,b.x)+.1&&Math.min(a.y+a.h,b.y+b.h)>Math.max(a.y,b.y)+.1),`${tag} touching entries ${a.id}/${b.id}`);
   await waitForResources(page);await page.screenshot({path:`${out}/${tag}-${name}.png`});report.push({tag,name,passed:true});
  };
  await tap('home-album');await check('album-1');assert((await state()).buttons.some(b=>b.id==='album-return'&&!b.disabled),'album keeps its bottom exit');await tap('album-return');assert.equal((await state()).mode,'chapter','home album exit returns to the route');await tap('page-home');await tap('home-album');
  await tap('album-card-1');assert.equal((await state()).journey.chapters[0].fragments.count,earned===0?0:earned===5?1:4);
  await waitForResources(page);await page.screenshot({path:`${out}/${tag}-postcard.png`});await tap('scene-back');await tap('album-next');await check('album-2');await tap('page-home');
  await tap('home-route');await browseChapter(1);await check('route-1');
  // Challenge captions travel with their island while browsing the long route.
  for(const [id,label] of [[7,'120 秒'],[11,'6 步']]){
   let found=false;
   // Begin at the highest islands, then browse through every visible segment.
   for(let step=0;step<30&&!(await state()).buttons.find(b=>b.id==='route-up').disabled;step++)await tap('route-up');
   assert((await state()).buttons.find(b=>b.id==='route-up').disabled,`${tag} route reaches its start`);
   for(let step=0;step<30;step++){
    const texts=await page.evaluate(()=>window.__text),s=await state(),v=await page.evaluate(()=>wechatViewport());
    const t=texts.find(t=>t.label===label),badge=texts.find(t=>t.label===String(id).padStart(2,'0'));
    if(t&&badge&&t.y>=v.offsetY+s.route.top*v.scale&&t.y+t.h<=v.offsetY+s.route.bottom*v.scale){
     assert(Math.abs(t.x+t.w/2-badge.x-badge.w/2)<1,`${tag} ${label}: caption shares its island axis`);
     assert(t.y>badge.y+badge.h,`${tag} ${label}: caption stays below its badge`);
     for(const other of texts.filter(q=>q!==t&&q!==badge&&/^\d{2}$/.test(q.label)))assert(!(Math.min(t.x+t.w,other.x+other.w)>Math.max(t.x,other.x)+1&&Math.min(t.y+t.h,other.y+other.h)>Math.max(t.y,other.y)+1),`${tag} challenge avoids other badges`);
     found=true;break;
    }
    if(s.buttons.find(b=>b.id==='route-down').disabled)break;
    await tap('route-down');
   }
   assert(found,`${tag} ${label}: caption visible while browsing route`);
  }
  // Open a concrete level even for a completed journey, then test source returns.
  await tap('menu');await returnHome(page);await tap('home-route');await browseChapter(1);for(let step=0;step<30&&!(await state()).buttons.some(b=>b.id==='level-1');step++){assert(!(await state()).buttons.find(b=>b.id==='route-down').disabled,'level 1 reachable by scrolling');await tap('route-down');}assert((await state()).buttons.some(b=>b.id==='level-1'),'level 1 appears within bounded route browsing');await tap('level-1');await tap('menu');
  await waitForResources(page);await page.screenshot({path:`${out}/${tag}-settings.png`});await tap('modal-dismiss');await tap('back');
  await tap('postcard');await check('postcard-context');
  await tap('scene-back');assert.equal((await state()).mode,'chapter');
  const persisted=await page.evaluate(()=>JSON.parse(localStorage.getItem('packabunchas.rescue.wechat.v1')));assert.deepEqual(persisted.cleared,save.cleared);
  await context.close();
 }
}assert.deepEqual(errors,[]);console.log(JSON.stringify({screens:report.length,errors,out}));}finally{await fs.writeFile(out+'/report.json',JSON.stringify({report,errors},null,2));await browser.close();}
