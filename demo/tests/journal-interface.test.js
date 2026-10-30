import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createFixture,click,touchPoint,saveForLevel,SAVE_KEY,root,requireFromTest} from '../../spikes/wechat-minigame/tests/runtime-harness.mjs';

const {PRODUCTION_CAMPAIGN:catalog}=requireFromTest(path.join(root,'dist/production-campaign.js'));
const devices=[[320,480],[320,568],[390,844]];
const {journalHomeLayout}=requireFromTest(path.join(root,'dist/journal-ui.js'));

// Load the actual built assets, including their real dimensions. Calling
// every onload is essential: otherwise this fixture tests the legacy fallback UI.
function loadedFixture(width=390,height=844,level=18,prepareSave=()=>{}){
 const save=saveForLevel(catalog.levels[level-1]);prepareSave(save);const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]);
 const f=createFixture({seed,windowInfo:{windowWidth:width,windowHeight:height,pixelRatio:2,statusBarHeight:20,safeArea:{top:20,bottom:height,left:0,right:width}},menuButton:{top:24,bottom:56,height:32,left:width-96,right:width-8,width:88}});
 for(let i=0;i<f.h.images.length;i++){
  const image=f.h.images[i],bytes=fs.readFileSync(path.join(root,image.src));
  if(bytes.toString('ascii',1,4)==='PNG'){image.width=bytes.readUInt32BE(16);image.height=bytes.readUInt32BE(20);}
  else {
   assert.equal(bytes.readUInt16BE(0),0xffd8,image.src+' JPEG signature');let offset=2;
   while(offset<bytes.length){const marker=bytes[offset+1],length=bytes.readUInt16BE(offset+2);if([0xc0,0xc1,0xc2].includes(marker)){image.height=bytes.readUInt16BE(offset+5);image.width=bytes.readUInt16BE(offset+7);break;}offset+=length+2;}
  }
  assert(image.width>0&&image.height>0,image.src+' has real dimensions');image.onload?.();
 }
 f.h.flushFrame();
 assert(Object.entries(f.game.getState().art).every(([,status])=>status==='ready'),'all native materials ready');
 return {...f,seed};
}
function bounds(game,b){const v=game.getViewport();return {x:v.offsetX+b.x*v.scale,y:v.offsetY+b.y*v.scale,w:b.w*v.scale,h:b.h*v.scale};}
function assertControls(game,context){
 const state=game.getState(),v=game.getViewport(),bs=state.buttons.filter(b=>!b.id.startsWith('modal-outside'));
 for(const b of bs){
  const r=bounds(game,b),name=`${context}: ${b.id}`;
  assert(r.w>=43.99&&r.h>=43.99,`${name} must have a 44px touch area, got ${r.w}×${r.h}`);
  assert(r.x>=-.01&&r.x+r.w<=v.width+.01,`${name} is outside screen horizontally`);
  assert(r.y>=-.01&&r.y+r.h<=v.height+.01,`${name} is outside screen vertically: ${r.y}..${r.y+r.h}/${v.height}`);
 }
 for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){
  const a=bounds(game,bs[i]),b=bounds(game,bs[j]);
  assert(!(a.x<b.x+b.w-.01&&a.x+a.w>b.x+.01&&a.y<b.y+b.h-.01&&a.y+a.h>b.y+.01),`${context}: ${bs[i].id} overlaps ${bs[j].id}`);
 }
}
function swipe(f,direction){const {game,h}=f,g=game.getState().route,x=195,dy=Math.min(120/game.getViewport().scale,(g.bottom-g.top)*.7),start={x,y:direction>0?g.bottom-4:g.top+4},end={x,y:start.y-direction*dy};touchPoint(h,game,'TouchStart',start);touchPoint(h,game,'TouchMove',end);touchPoint(h,game,'TouchEnd',end);h.flushFrame();}
function scrollTo(f,id){
 for(let n=0;n<80;n++){
  const visible=f.game.getState().buttons.find(b=>b.id===id);if(visible)return visible;
  const route=f.game.getState().route,target=route.points.find(p=>p.l.id===Number(id.slice(6)));
  const direction=target.y<route.top+22/f.game.getViewport().scale?'route-up':'route-down';
  const b=f.game.getState().buttons.find(b=>b.id===direction);assert(b&&!b.disabled,`cannot reach ${id}`);click(f.h,f.game,direction);
 }
 assert.fail(`scroll did not reach ${id}`);
}

for(const [width,height] of devices)test(`loaded journal route swipes preserve the save and reach all chapter endpoints at ${width}×${height}`,()=>{
 const f=loadedFixture(width,height),{h,game,seed}=f;
 try{
  const before=seed.get(SAVE_KEY);click(h,game,'home-route');
  const offset=game.getState().route.offset;swipe(f,1);assert(game.getState().route.offset>offset,'upward finger swipe moves the map upward');
  swipe(f,-1);assert(game.getState().route.offset<offset+120/game.getViewport().scale,'downward swipe moves the map downward');
  for(const ch of catalog.chapters){
   while(game.getState().journey.chapterId!==ch.id){const d=game.getState().journey.chapterId<ch.id?1:-1;click(h,game,'chapter-'+(game.getState().journey.chapterId+d));}
   assert.equal(game.getState().journey.chapterId,ch.id);
   assert.equal(scrollTo(f,'level-'+ch.start).id,'level-'+ch.start);
   assert.equal(scrollTo(f,'level-'+ch.end).id,'level-'+ch.end);
  }
  click(h,game,'page-home');assert.equal(game.getState().mode,'home');assert.equal(seed.get(SAVE_KEY),before,'route-only actions never write progress');
 }finally{game.destroy();}
});

test('loaded journal route keeps locked islands inert and preserves its return chapter',()=>{
 const f=loadedFixture(390,844,1),{h,game,seed}=f;
 try{
  const before=seed.get(SAVE_KEY);click(h,game,'home-route');const b=scrollTo(f,'level-2');assert(b.disabled);
  click(h,game,'level-2');assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().level.id,1);
  click(h,game,'chapter-2');click(h,game,'friends');click(h,game,'return');assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().journey.chapterId,2);
  click(h,game,'postcard');click(h,game,'scene-back');assert.equal(game.getState().journey.chapterId,2);
  click(h,game,'page-home');assert.equal(seed.get(SAVE_KEY),before);
 }finally{game.destroy();}
});

for(const [width,height] of devices)test(`loaded journal controls fit and do not overlap at ${width}×${height}`,()=>{
 const f=loadedFixture(width,height),{h,game}=f,check=name=>assertControls(game,`${width}×${height} ${name}`);
 try{
  check('home navigation and CTA');click(h,game,'home-route');check('route');
  for(let i=0;i<4&&!game.getState().buttons.find(b=>b.id==='route-down').disabled;i++){click(h,game,'route-down');check('scrolled route');}
  click(h,game,'friends');check('friends context + memory');click(h,game,'memory-16');check('arrival memory');click(h,game,'journey-next');click(h,game,'return');click(h,game,'postcard');check('postcard context');click(h,game,'scene-back');click(h,game,'page-home');
  click(h,game,'home-friends');check('friends home');click(h,game,'page-home');
  click(h,game,'home-album');check('album page 1');click(h,game,'album-next');check('album page 2');click(h,game,'album-card-4');check('empty postcard');click(h,game,'scene-back');click(h,game,'album-prev');click(h,game,'album-card-1');check('complete postcard');click(h,game,'page-home');
  click(h,game,'menu');check('home settings');click(h,game,'modal-dismiss');click(h,game,'home-continue');check('play');
  click(h,game,'menu');check('play settings');click(h,game,'modal-dismiss');click(h,game,'rules');check('rules');click(h,game,'modal-close');
  click(h,game,'menu');click(h,game,'modal-restart-confirm');check('restart confirmation');
 }finally{game.destroy();}
});

for(const [width,height] of devices)test(`challenge failure actions stay inside their paper panel at ${width}×${height}`,()=>{
 const f=loadedFixture(width,height,7),{h,game}=f;
 try{
  click(h,game,'home-continue');const p=game.getState().pieces.find(p=>!p.locked&&!p.placed),[x,y]=p.cells[0],point={x:p.view.x+(x+.5)*p.view.u,y:p.view.y+(y+.5)*p.view.u};
  touchPoint(h,game,'TouchStart',point);touchPoint(h,game,'TouchEnd',point);game.advanceTime(60000);game.advanceTime(60000);game.advanceTime(1000);
  assert.equal(game.getState().modal,'challenge-failed');assertControls(game,`${width}×${height} challenge failed`);
  const v=game.getViewport(),u=1/v.scale,H=v.logicalHeight,hh=Math.min(H-24*u,(H/u<650?420:540)*u),py=Math.max(8*u,(H-hh)/2);
  for(const id of ['modal-restart','modal-chapter']){const b=game.getState().buttons.find(b=>b.id===id);assert(b,`${id} visible`);assert(b.x>=25&&b.x+b.w<=365&&b.y>=py&&b.y+b.h<=py+hh+.01,`${id} stays in the panel`);}
 }finally{game.destroy();}
});

// Home controls follow screen width, while their interiors reflow vertically.
// Height pressure must never turn the whole home into a narrow center column.
for(const [width,height,padding,rowHeight] of [[320,480,18,44],[320,568,18,46],[390,844,24,56],[430,932,24,56]])test(`reference CTA and settings row proportions at ${width}×${height}`,()=>{
 const f=loadedFixture(width,height),{h,game}=f;
 try{
  const button=id=>bounds(game,game.getState().buttons.find(b=>b.id===id));
  const primary=button('home-continue'),vHome=game.getViewport(),g=journalHomeLayout(vHome);
  assert(Math.abs(primary.w-Math.min(354,width*354/390))<.001,'CTA retains side margins and a 354px physical width cap');
  assert(primary.x>=14,'CTA retains a visible side margin');
  assert(Math.abs(primary.x+primary.w/2-width/2)<.01,'CTA remains centered');
  assert(primary.h>=56&&primary.h<=primary.w*265/825+.01,'button reflows in height while retaining a comfortable touch target');
  assert(Math.abs(g.shipW/g.titleW-326/270)<.001,'spaceship stays wider than the title as in the reference');
  assert(g.shipY>=g.top+g.titleH&&g.buttonY>=g.shipY+g.shipH,'title, ship and CTA never overlap');
  assert(g.navY+g.navH<=vHome.logicalHeight,'navigation remains within the usable height');
  const entries=['home-route','home-friends','home-album'].map(button);
  assert(entries[0].x>=primary.x,'entry inset stays within the centered paper card');
  assert(Math.abs(entries[1].x+entries[1].w/2-width/2)<.01,'middle entry stays centered');
  assert(Math.abs(entries[0].w-primary.w*.27)<.01,'navigation and CTA share the same outer width');
  assert(entries[0].y-primary.y-primary.h>=30&&entries[0].y-primary.y-primary.h<=38,'one next-level description fits between CTA and navigation');
  assertControls(game,`${width}×${height} home`);
  for(let i=1;i<entries.length;i++)assert(entries[i].x-entries[i-1].x-entries[i-1].w>=7.99,'entry hit areas keep 8px separation');
  const nav=button('menu');assert(nav.y+nav.h<=game.getViewport().insetTop+.01,'navigation reuses native safe row');
  click(h,game,'home-continue');click(h,game,'menu');
  const rows=['modal-restart-confirm'].map(button),v=game.getViewport(),inset=(width<360?10:13)+padding;
  for(const r of rows){assert(Math.abs(r.x-v.offsetX-inset)<.01,'rows share paper content inset');assert(Math.abs(r.w-(390*v.scale-2*inset))<.01,'rows share parent width');assert(Math.abs(r.h-rowHeight)<.01,'row height follows size class');}
  for(let i=1;i<rows.length;i++)assert(rows[i].y-rows[i-1].y-rows[i-1].h>=7.99,'action rows retain an 8px gap');
 }finally{game.destroy();}
});

for(const height of [600,720,738])test(`wide browser home preserves the ship hierarchy at 460×${height}`,()=>{
 const scale=Math.min(460/390,height/(catalog.ui.minHeight??660),1.4),v={width:460,scale,logicalHeight:height/scale},g=journalHomeLayout(v,62/scale);
 assert(g.shipW>g.titleW*1.20,'height pressure must not shrink only the spaceship');
 assert(Math.abs(g.width*scale-354)<.001,'wide screens do not stretch the controls beyond 354px');
 if(height>=720)assert(g.shipW*scale>=300,'wide-screen spaceship retains its illustration hierarchy');
 assert(g.buttonH*scale>=g.width*scale*.19-.01,'wide button must not become a thin strip');
 assert(g.navH*scale>=111.99,'navigation preserves room for readable labels and round icons');
 assert(g.navY+g.navH<=v.logicalHeight-12/scale+1e-8,'whole composition fits above the bottom inset');
 assert(g.width*.27*scale>=44,'navigation retains touchable targets');
});

test('buddy primary exit from home returns to the saved route without starting a level',()=>{
 const {h,game,seed}=loadedFixture(390,844,18);
 try{
  const before=seed.get(SAVE_KEY);click(h,game,'home-friends');
  assert.equal(game.getState().buttons.find(b=>b.id==='return').label,'返回航线');
  click(h,game,'return');assert.equal(game.getState().mode,'chapter');
  assert.equal(seed.get(SAVE_KEY),before,'browsing back preserves the current puzzle');
 }finally{game.destroy();}
});

test('album home exit opens the route and detail return preserves the index page and save',()=>{
 const {h,game,seed}=loadedFixture(390,844,18);
 try{
  const before=seed.get(SAVE_KEY);click(h,game,'home-album');click(h,game,'album-next');
  click(h,game,'album-card-4');click(h,game,'scene-back');
  assert.equal(game.getState().mode,'album');assert.equal(game.getState().albumPage,1);
  assert.equal(game.getState().buttons.find(b=>b.id==='album-return').label,'返回航线');
  click(h,game,'album-return');assert.equal(game.getState().mode,'chapter');
  assert.equal(seed.get(SAVE_KEY),before,'browsing and returning never replace an unfinished rescue');
 }finally{game.destroy();}
});

for(const [width,height] of devices)test(`route follows the reference upward journey and departure target at ${width}×${height}`,()=>{
 const {h,game}=loadedFixture(width,height,6);
 try{
  click(h,game,'home-route');const s=game.getState(),g=s.route,v=game.getViewport();
  for(let i=1;i<g.points.length;i++)assert(g.points[i].y<g.points[i-1].y,'higher level is above its predecessor');
  const current=s.buttons.find(b=>b.id==='level-6');assert(current&&!current.disabled,'current departure is initially reachable');
  assert(current.h*v.scale>=64,'current hit target includes its leather departure ribbon');
  assertControls(game,'upward journey');
  click(h,game,'level-6');assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,6);
 }finally{game.destroy();}
});

test('a completed chapter opens at its final island and chapters without new buddies use the full handbook',()=>{
 const f=loadedFixture(390,844,31),{h,game}=f;
 try{
  click(h,game,'home-route');assert.equal(game.getState().buttons.find(b=>b.id==='friends').label,'全部伙伴');
  click(h,game,'chapter-3');assert.equal(game.getState().route.offset,0,'completed ring chapter opens at its destination');
  assert(game.getState().buttons.some(b=>b.id==='level-30'&&!b.disabled),'last island is visible and replayable');
  click(h,game,'chapter-4');click(h,game,'friends');click(h,game,'return');assert.equal(game.getState().journey.chapterId,4,'global handbook still returns to source chapter');
 }finally{game.destroy();}
});

for(const [width,height] of devices)test(`loaded top navigation uses fixed settings and context exit at ${width}×${height}`,()=>{
 const {h,game}=loadedFixture(width,height);
 try{
  const menu=()=>bounds(game,game.getState().buttons.find(b=>b.id==='menu'));
  const first=menu();assert(!game.getState().buttons.some(b=>b.id==='page-home'));
  for(const entry of ['home-route','home-friends','home-album']){
   click(h,game,entry);assert.deepEqual(menu(),first,'settings stays in the same physical slot');
   const home=bounds(game,game.getState().buttons.find(b=>b.id==='page-home'));
   assert(Math.abs(home.x-first.x-first.w-12)<.01,'home is second with a 12px gap');
   click(h,game,'menu');assert(!game.getState().buttons.some(b=>['menu','page-home','back'].includes(b.id)),'modal removes underlying navigation targets');
   click(h,game,'modal-dismiss');click(h,game,'page-home');
  }
  click(h,game,'home-continue');assert.deepEqual(menu(),first);
  const back=bounds(game,game.getState().buttons.find(b=>b.id==='back'));
  assert(!game.getState().buttons.some(b=>b.id==='restart-level'));
  const rules=bounds(game,game.getState().buttons.find(b=>b.id==='rules'));
  assert(Math.abs(back.x-rules.x-rules.w-12)<.01,'return occupies the third slot');
  assert(Math.abs(rules.x-first.x-first.w-12)<.01,'rules occupies the second slot');
  const before=game.getState().pieces;click(h,game,'menu');click(h,game,'modal-restart-confirm');assert.equal(game.getState().modal,'restart-confirm');
  click(h,game,'modal-close');assert.deepEqual(game.getState().pieces,before);
  click(h,game,'back');assert.equal(game.getState().mode,'chapter');
 }finally{game.destroy();}
});

for(const [name,level,prepare,expected,station,action] of [
 ['new player',1,s=>{s.current=null;},'旅途即将启程','薄荷星','开始救援'],
 ['next chapter',13,()=>{},'已完成第 12 关','回声星','继续第 13 关'],
 ['unfinished replay',4,s=>{for(let n=1;n<=12;n++)s.cleared[n]=true;},'已完成第 12 关','薄荷星','继续第 04 关'],
 ['complete journey',60,s=>{s.cleared[60]=true;s.current=null;},'已完成第 60 关','晨光星','回看救援旅途'],
])test(`home separates saved progress from its action: ${name}`,()=>{
 const {h,game}=loadedFixture(390,844,level,prepare);
 try{
  const text=h.context.calls.filter(c=>c[0]==='fillText').map(c=>c[1]);
  assert(text.includes(expected));assert(text.includes(`当前航站 · ${station}`));
  assert.equal(game.getState().buttons.find(b=>b.id==='home-continue').label,action);
  assert(!text.some(s=>/^旅程 \d|^已完成 \d+ \/ /.test(s)),'no redundant progress rows');
 }finally{game.destroy();}
});

for(const entry of [null,'home-route','home-friends','home-album','home-continue'])test(`settings offer replay only during play and omit duplicated navigation: ${entry??'home'}`,()=>{
 const {h,game}=loadedFixture();
 try{
  if(entry)click(h,game,entry);click(h,game,'menu');
  const buttons=game.getState().buttons;
  assert(!buttons.some(b=>['modal-home','modal-chapter','modal-rules','preview-route'].includes(b.id)));
  assert.equal(buttons.some(b=>b.id==='modal-restart-confirm'),entry==='home-continue');
  for(const id of ['modal-sound','modal-motion','modal-dismiss'])assert(buttons.some(b=>b.id===id));
  if(entry==='home-continue')assert(buttons.some(b=>b.id==='modal-restart-confirm'));
  click(h,game,'modal-dismiss');
  if(entry==='home-continue'){click(h,game,'back');}
  if(entry){click(h,game,'page-home');assert.equal(game.getState().mode,'home');}
 }finally{game.destroy();}
});
