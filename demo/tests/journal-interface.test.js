import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {newAttempt} from '../core.js';
import {createFixture,click,touchPoint,saveForLevel,SAVE_KEY,root,requireFromTest} from '../../spikes/wechat-minigame/tests/runtime-harness.mjs';

const {PRODUCTION_CAMPAIGN:catalog}=requireFromTest(path.join(root,'dist/production-campaign.js'));
const devices=[[320,480],[320,568],[390,844]];
// Shared system layouts still cover 320×480; packing's approved minimum is 320×568.
const packingDevices=[[320,568],[390,844],[430,932]];
const {homeLobbyLayout}=requireFromTest(path.join(root,'dist/journal-home.js'));

// Load the actual built assets, including their real dimensions. Calling
// every onload is essential: otherwise this fixture tests the legacy fallback UI.
function loadedFixture(width=390,height=844,level=18,prepareSave=()=>{}){
 const source=catalog.levels[level-1],save=saveForLevel(source);save.current=newAttempt(source);prepareSave(save);const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]);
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
 assert.equal(f.game.getState().resources.phase,'ready','all current-page native materials ready');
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
  click(h,game,'menu');check('home settings');click(h,game,'modal-dismiss');
 }finally{game.destroy();}
});

for(const [width,height] of packingDevices)test(`production packing controls and nested menus fit at ${width}×${height}`,()=>{
 const {h,game}=loadedFixture(width,height),check=name=>assertControls(game,`${width}×${height} packing ${name}`);
 try{
  click(h,game,'home-continue');check('play');click(h,game,'menu');check('menu');
  click(h,game,'modal-2');assert.equal(game.getState().modal,'settings');check('settings');
  click(h,game,'modal-close');assert.equal(game.getState().modal,'menu');
  click(h,game,'modal-1');assert.equal(game.getState().modal,null);check('inline rules');
  click(h,game,'teaching-collapse');click(h,game,'menu');click(h,game,'modal-3');
  assert.equal(game.getState().modal,'restart-confirm');check('restart confirmation');
 }finally{game.destroy();}
});

for(const [width,height] of packingDevices)test(`six former challenges remain slow packing at ${width}×${height}`,()=>{
 for(const id of [7,11,17,22,26,29]){
  const {h,game}=loadedFixture(width,height,id);
  try{click(h,game,'home-continue');game.advanceTime(180000);assert.equal(game.getState().challenge,null);assert.notEqual(game.getState().modal,'challenge-failed');assertControls(game,`${width}×${height} slow P${id}`);}
  finally{game.destroy();}
 }
});

// The approved lobby keeps its independent title, island, CTA, teaser and nav.
// Height pressure reduces illustration/whitespace without squeezing controls.
for(const [width,height,padding,rowHeight] of [[320,480,18,44],[320,568,18,46],[390,844,24,56],[430,932,24,56]])test(`reference CTA and settings row proportions at ${width}×${height}`,()=>{
 const f=loadedFixture(width,height),{h,game}=f;
 try{
  const button=id=>bounds(game,game.getState().buttons.find(b=>b.id===id));
  const primary=button('home-continue'),vHome=game.getViewport(),g=homeLobbyLayout(vHome),p=g.physical;
  assert.deepEqual(game.getState().homeLobby.layout,g,'the rendered and tested layout share one geometry contract');
  assert(Math.abs(primary.w-750/854*Math.min(width,390))<.001,'CTA follows the approved 750/854 ratio and 342.5px physical width cap');
  assert(primary.x>=14,'CTA retains a visible side margin');
  assert(Math.abs(primary.x+primary.w/2-width/2)<.01,'CTA remains centered');
  assert(Math.abs(primary.h-Math.max(60,175/854*Math.min(width,390)))<.001,'CTA retains the authored height ratio with a 60px minimum');
  assert(Math.abs(g.hero.w/g.hero.h-750/520)<.001,'island retains its proportions on short phones');
  assert(Math.abs(g.title.w/g.title.h-560/180)<.001,'title retains its proportions');
  for(const [a,b] of [[p.title,p.hero],[p.hero,p.primary],[p.primary,p.teaser],[p.teaser,p.nav]])assert(a.y+a.h<b.y,'each authored block has separate vertical space');
  assert(p.teaser.h>=64&&p.nav.h>=68,'teaser and navigation preserve readable physical height');
  assert(Math.abs(height-vHome.insetBottom-p.nav.y-p.nav.h-12)<.001,'navigation remains 12px above the actual safe bottom');
  assert(!game.getState().buttons.some(b=>{const r=bounds(game,b);return r.x<p.teaser.x+p.teaser.w&&r.x+r.w>p.teaser.x&&r.y<p.teaser.y+p.teaser.h&&r.y+r.h>p.teaser.y;}),'preview paper has no hit target');
  const entries=['home-route','home-friends','home-album'].map(button);
  assert(entries[0].x>=primary.x,'entry inset stays within the centered paper card');
  assert(Math.abs(entries[1].x+entries[1].w/2-width/2)<.01,'middle entry stays centered');
  for(let i=0;i<entries.length;i++)for(const key of ['x','y','w','h'])assert(Math.abs(entries[i][key]-p.nav.items[i][key])<.001,'rendered navigation uses its own paper layout');
  assertControls(game,`${width}×${height} home`);
  for(let i=1;i<entries.length;i++)assert(entries[i].x-entries[i-1].x-entries[i-1].w>=7.99,'entry hit areas keep 8px separation');
  const nav=button('menu');assert(nav.y>=19.999&&Math.abs(nav.h-44)<.001,'menu touch target respects the status area');
  assert(Math.abs(p.menu.visual.y+p.menu.visual.h/2-40)<.001,'38px paper menu is centered exactly on the native capsule');
  assert(p.title.y>=nav.y+nav.h+7.999,'title clears the native touch row');
  click(h,game,'menu');
  const rows=['modal-music','modal-sound','modal-motion'].map(button),v=game.getViewport(),inset=(width<360?10:13)+padding;
  for(const r of rows){assert(Math.abs(r.x-v.offsetX-inset)<.01,'rows share paper content inset');assert(Math.abs(r.w-(390*v.scale-2*inset))<.01,'rows share parent width');assert(Math.abs(r.h-(height===480?44:width<360?48:64))<.01,'preference row height follows size class');}
  for(let i=1;i<rows.length;i++)assert(rows[i].y>=rows[i-1].y+rows[i-1].h-.01,'shared preference touch rows never overlap');
 }finally{game.destroy();}
});

for(const height of [600,720,738])test(`wide browser home preserves the ship hierarchy at 460×${height}`,()=>{
 const scale=Math.min(460/390,height/(catalog.ui.minHeight??660),1.4),v={width:460,height,scale,logicalHeight:height/scale,offsetX:(460-390*scale)/2,offsetY:0},g=homeLobbyLayout(v),p=g.physical;
 assert(Math.abs(p.hero.w/p.hero.h-750/520)<.001,'height pressure preserves the island aspect ratio');
 assert(Math.abs(p.primary.w-750/854*390)<.001,'wide screens retain the approved CTA width cap');
 if(height>=720)assert(p.hero.w>=300,'wide-screen island retains its illustration hierarchy');
 assert(p.primary.h>=60,'wide button retains a readable two-line interior');
 assert(p.nav.h>=68&&p.teaser.h>=64,'navigation and preview retain their distinct spaces');
 assert(p.primary.y+p.primary.h<p.teaser.y&&p.teaser.y+p.teaser.h<p.nav.y,'preview stays between the main action and navigation');
 assert(Math.abs(p.nav.y+p.nav.h-(height-12))<.001,'whole composition fits above the bottom inset');
 for(const item of p.nav.items)assert(item.w>=44&&item.h>=44,'navigation retains touchable targets');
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
 }finally{game.destroy();}
});

for(const [width,height]of packingDevices)test(`packing navigation is return then menu and preserves its real entry at ${width}×${height}`,()=>{
 const {h,game}=loadedFixture(width,height);try{
  click(h,game,'home-continue');const back=bounds(game,game.getState().buttons.find(b=>b.id==='back')),menu=bounds(game,game.getState().buttons.find(b=>b.id==='menu'));
  assert.equal(back.x,width<=320?12:16);assert.equal(back.y,menu.y);assert(menu.x-back.x-back.w>=7.99);assert.equal(back.w,44);assert.equal(menu.w,44);
  assert(!game.getState().buttons.some(b=>['rules','restart-level','return'].includes(b.id)));
  const before=game.getState().pieces,returnMode=game.getState().packing.context.returnMode;
  click(h,game,'menu');click(h,game,'modal-3');assert.equal(game.getState().modal,'restart-confirm');
  click(h,game,'modal-0');assert.equal(game.getState().modal,'menu');assert.deepEqual(game.getState().pieces,before);
  click(h,game,'modal-0');click(h,game,'back');assert.equal(game.getState().mode,returnMode);
 }finally{game.destroy();}
});

for(const [name,level,prepare,expected,station,action] of [
 ['new player',1,s=>{s.current=null;},'旅途即将启程','薄荷星','开始救援'],
 ['next chapter',13,()=>{},'已完成第 12 关','回声星','继续第 13 关'],
 ['unfinished replay',4,s=>{for(let n=1;n<=12;n++)s.cleared[n]=true;},'已完成第 12 关','薄荷星','继续第 04 关'],
 ['complete journey',60,s=>{s.cleared[60]=true;s.current=null;},'旅途已全部完成','晨光星','回看救援旅途'],
])test(`home separates saved progress from its action: ${name}`,()=>{
 const {h,game}=loadedFixture(390,844,level,prepare);
 try{
  const text=h.context.calls.filter(c=>c[0]==='fillText').map(c=>c[1]),metrics=game.getState().homeLobby,sourceState=metrics.state;
  const completed=name==='complete journey',subtitle=completed?'满载而归':'船舱拼装';
  assert.equal(sourceState.status,expected);assert.equal(sourceState.chapter.name,station);
  assert.equal(sourceState.target,completed?null:level);assert.equal(sourceState.primary.label,action);assert.equal(sourceState.primary.subtitle,subtitle);
  assert.equal(sourceState.currentTitle,completed?'满载而归':catalog.levels[level-1].title);
  assert.equal(game.getState().buttons.find(b=>b.id==='home-continue').label,`${action} · ${subtitle}`);
  const currentText=metrics.texts.map(item=>item.text);
  assert(currentText.includes(action)&&currentText.includes(subtitle),'both CTA lines match the actual source state');
  for(const copy of currentText)assert(text.includes(copy),'reported live text was actually painted');
  assert(currentText.includes(sourceState.teaser.label));assert.equal(sourceState.teaser.interactive,false);
  if(!completed){assert.equal(sourceState.nextLevel.id,level+1);assert(currentText.includes(`第 ${String(level+1).padStart(2,'0')} 关 · 船舱拼装`));assert.equal(sourceState.nextTitle,catalog.levels[level].title);}
  assert(!currentText.some(s=>/^旅程 \d|^已完成|^当前航站/.test(s)),'progress and station are not repeated outside the CTA and preview');
 }finally{game.destroy();}
});

for(const entry of [null,'home-route','home-friends','home-album','home-continue'])test(`shared settings and packing parent menu retain distinct actions: ${entry??'home'}`,()=>{
 const {h,game}=loadedFixture();try{
  if(entry)click(h,game,entry);click(h,game,'menu');
  if(entry==='home-continue'){
   assert.deepEqual(game.getState().buttons.filter(b=>/^modal-\d+$/.test(b.id)).map(b=>b.label),['继续游戏','玩法说明','航行设置','重玩本关']);
   click(h,game,'modal-2');assert.equal(game.getState().modal,'settings');
   assert.deepEqual(game.getState().buttons.filter(b=>/^modal-\d+$/.test(b.id)).map(b=>b.label.split(' · ')[0]),['音乐','音效','轻动效','返回菜单']);
   click(h,game,'modal-close');assert.equal(game.getState().modal,'menu');click(h,game,'modal-0');click(h,game,'back');assert.equal(game.getState().mode,'home');
  }else{
   const buttons=game.getState().buttons;
   assert(!buttons.some(b=>['modal-home','modal-chapter','modal-rules','preview-route','modal-restart-confirm'].includes(b.id)));
   for(const id of ['modal-sound','modal-motion','modal-dismiss'])assert(buttons.some(b=>b.id===id));
   click(h,game,'modal-dismiss');if(entry){click(h,game,'page-home');assert.equal(game.getState().mode,'home');}
  }
 }finally{game.destroy();}
});
