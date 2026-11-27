import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {setTimeout as wait} from 'node:timers/promises';

const require=createRequire(import.meta.url);
const {createPreview}=require('./preview/runtime.js');
const SAVE='packabunchas.wechat.signal-preview.v1';

function progressStorage(cleared=2){
 const ids=Array.from({length:22},(_,i)=>`signal:${String(i+1).padStart(2,'0')}`);
 const done=Object.fromEntries(ids.slice(0,cleared).map(id=>[id,true]));
 return new Map([[SAVE,JSON.stringify({schema:1,scope:'phase-one-development-slice',ids,cleared:done,independent:{},assisted:{},sessions:{},current:null,pendingResult:null,view:'route',importedFoundation:null})]]);
}
async function boot({storage=new Map(),width=320,height=568,safeBottom=0,capsuleCenter=null,fail=()=>false,audio=false,settingsFailure=false,settingsImageFailure=false}={}){
 const listeners=new Map(),copy=[],audioPlayers=[],requestedImages=[];
 const ctx=new Proxy({measureText:value=>({width:String(value).length*7,actualBoundingBoxAscent:7,actualBoundingBoxDescent:2}),fillText:value=>copy.push(String(value)),getTransform:()=>({a:1}),createLinearGradient:()=>({addColorStop(){}})},{
  get:(target,key)=>target[key]??(()=>{}),set:(target,key,value)=>{target[key]=value;return true;},
});
 function makeAudioPlayer(){const player={plays:0,pauses:0,paused:true,play(){this.plays++;this.paused=false;this.onPlayCallback?.();return Promise.resolve();},pause(){this.pauses++;this.paused=true;this.onPauseCallback?.();}};for(const name of ['Error','Play','Pause','Stop','Ended','TimeUpdate','Waiting'])player['on'+name]=callback=>{player['on'+name+'Callback']=callback;};audioPlayers.push(player);return player;}
 const audioHost=audio?{createInnerAudioContext:makeAudioPlayer,createWebAudioContext:()=>{throw Error('test has no WebAudio');}}:{};
 const capsuleY=capsuleCenter??(width>=390?42:32);
 const wx=new Proxy({
  getWindowInfo:()=>({windowWidth:width,windowHeight:height,screenHeight:height,screenTop:0,statusBarHeight:16,safeArea:{top:16,bottom:height-safeBottom,left:0,right:width},pixelRatio:2}),
  getMenuButtonBoundingClientRect:()=>({top:capsuleY-16,bottom:capsuleY+16,left:width>=390?width-72:248,right:width}),
  getStorageSync:key=>storage.get(key)||null,
  setStorageSync:(key,value)=>{if(fail(key))throw Error('injected storage failure');storage.set(key,value);},
  loadFont:path=>path.includes('storybook')?'Storybook Display':'Star Journal',
  loadSubpackage:options=>(typeof settingsFailure==='function'?settingsFailure():settingsFailure)?options.fail():options.success(),
  createImage:()=>{let src='';return {width:260,height:346,set src(value){src=value;requestedImages.push(value);if(value.startsWith('settings-assets/')){if(typeof settingsImageFailure==='function'?settingsImageFailure(value):settingsImageFailure)this.onerror?.();else this.onload?.();}},get src(){return src;}};},
  ...audioHost,
 },{get:(target,key)=>target[key]??(key.startsWith('on')?listener=>listeners.set(key.slice(2),listener):undefined)});
 const runtime=await createPreview(wx,{getContext:()=>ctx}),state=runtime.state;
 const center=({x,y,w,h})=>({x:x+w/2,y:y+h/2});
 const emit=(type,p)=>{const {frame}=state(),touch={identifier:1,clientX:frame.x+p.x*frame.scale,clientY:frame.y+p.y*frame.scale};listeners.get(type)(type==='TouchEnd'?{changedTouches:[touch]}:{touches:[touch]});};
 const tapAt=p=>{emit('TouchStart',p);emit('TouchEnd',p);};
 const tap=id=>{const hit=state().painted.hits.find(hit=>hit.id===id);assert.ok(hit,'Missing button '+id);tapAt(center(hit));};
 const piece=id=>state().painted.board?.hits.find(hit=>hit.type==='piece'&&hit.id===id);
 function drag(from,to,options={}){emit('TouchStart',from);if(options.verticalFirst)emit('TouchMove',{x:from.x,y:from.y-20});emit('TouchMove',to);if(options.back)emit('TouchMove',from);const preview=state().ui.preview;if(options.cancel)listeners.get('TouchCancel')();else emit('TouchEnd',options.end??(options.back?from:to));return preview;}
 function panBy(dx,dy){
  if(!dx&&!dy)return;const grid=state().painted.board.grid,board=state().painted.board;
  const candidates=[[grid.x+grid.w-7,grid.y+grid.h-7],[grid.x+7,grid.y+grid.h-7],[grid.x+grid.w-7,grid.y+20],[grid.x+7,grid.y+20],[grid.x+grid.w/2,grid.y+grid.h/2]];
  const from=candidates.map(([x,y])=>({x,y})).find(p=>!board.hits.some(hit=>hit.type==='piece'&&p.x>=hit.x&&p.x<hit.x+hit.w&&p.y>=hit.y&&p.y<hit.y+hit.h));
  assert.ok(from,'blank paper start');drag(from,{x:from.x-dx*grid.u,y:from.y-dy*grid.u});
 }
 function swipeTray(direction=1){const tray=state().painted.board.tray,from={x:tray.x+tray.w-35,y:tray.y+50},to={x:from.x-direction*120,y:from.y};drag(from,to);}
 function select(id){
  if(state().session.state.poses[id]){const hit=piece(id);assert.ok(hit,'Missing placed card '+id);return hit;}
  for(let i=0;i<4&&state().painted.board.page.page>0;i++)swipeTray(-1);
  for(let i=0;i<4;i++){const hit=piece(id);if(hit)return hit;if(!state().painted.board||state().painted.board.page.page>=state().painted.board.page.pageCount-1)break;swipeTray(1);}
  const hit=piece(id);assert.ok(hit,'Missing card '+id);return hit;
 }
 function ensureVisible(x,y,r){
  const {grid}=state().painted.board,camera=grid.camera,w=2+r%2,h=3-r%2;
  const dx=x<camera.x?x-camera.x-1:x+w>camera.x+grid.cols?Math.ceil(x+w-camera.x-grid.cols)+1:0;
  const dy=y<camera.y?y-camera.y-1:y+h>camera.y+grid.rows?Math.ceil(y+h-camera.y-grid.rows)+1:0;
  if(dx||dy)panBy(dx,dy);
 }
 function drop(id,x,y,options={}){
  let hit=select(id);const r=state().session.state.turns[id];ensureVisible(x,y,r);hit=select(id);
  const from=center(hit),card=hit.card??{...hit,u:16},grab={x:(from.x-card.x)/card.u,y:(from.y-card.y)/card.u};
  const {grid}=state().painted.board,to={x:grid.x+(x-grid.camera.x+grab.x)*grid.u,y:grid.y+(y-grid.camera.y+grab.y)*grid.u};
  return drag(from,to,{...options,verticalFirst:true});
 }
 function moveInSteps(id,x,y){
  const initial=state().session.state.poses[id],view=state().painted.board.grid,camera=view.camera;
  panBy(Math.round(initial.x-camera.x-view.cols/2),Math.round(initial.y-camera.y-view.rows/2));
  for(let i=0;i<40;i++){
   const pose=state().session.state.poses[id],dx=x-pose.x,dy=y-pose.y;if(!dx&&!dy)return;
   const step={x:pose.x+Math.sign(dx)*Math.min(6,Math.abs(dx)),y:pose.y+Math.sign(dy)*Math.min(6,Math.abs(dy))},last=step.x===x&&step.y===y;
   const preview=drop(id,step.x,step.y);assert.equal(preview?.valid,true,JSON.stringify({id,step,before:pose,after:state().session.state.poses[id],camera:state().session.state.camera}));if(!last)panBy(step.x-pose.x,step.y-pose.y);
  }
  throw Error('move did not settle');
 }
 async function open(id){tap(id);await wait(0);assert.equal(state().currentGame.id,id);}
 async function act(action){
  if(action.type==='rotate'){const hit=select(action.id);tapAt(center(hit));tap('rotate');}
  else if(action.type==='place'){const preview=drop(action.id,action.x,action.y);assert.equal(preview?.valid,true,JSON.stringify(action));}
  else if(action.type==='return'){const hit=select(action.id),tray=state().painted.board.tray;drag(center(hit),center(tray));}
  else if(action.type==='read')tap('read');
  else throw Error('unsupported action '+action.type);
 }
 async function settleHint(){for(let i=0;i<200&&state().ui.offer?.status==='eligible';i++)await wait(5);}
 return {runtime,state,storage,listeners,tap,tapAt,open,drag,drop,select,copy,panBy,swipeTray,moveInSteps,act,audioPlayers,requestedImages,emit};
}

test('runtime requests every approved finish component from the built mapping',async()=>{
 const h=await boot();
 const {FINISH_COMPONENTS}=require('./preview/finish-components.js');
 for(const asset of Object.values(FINISH_COMPONENTS))assert.ok(h.requestedImages.includes('assets/finish-components/'+asset.file),asset.id);
 h.runtime.destroy();
});

test('placed card stays in front while crossing into the tray until release or cancellation',async()=>{
 for(const {width,height,safeBottom} of [{width:320,height:568,safeBottom:34},{width:390,height:844,safeBottom:0}]){
  const h=await boot({width,height,safeBottom});
  try{
   await h.open('signal:01');h.tap('guide-close');
   const center=({x,y,w,h})=>({x:x+w/2,y:y+h/2});
   const card=h.select('D').card,from=center(card),to=center(h.select('F').card),pose=h.state().session.state.poses.D;
   h.emit('TouchStart',from);h.emit('TouchMove',to);await wait(35);
   assert.equal(h.state().ui.preview,null);
   const {id,x,y,w,h:heightOfCard}=h.state().painted.dragCard;
   assert.deepEqual({id,x,y,w,h:heightOfCard},{id:'D',x:to.x-card.w/2,y:to.y-card.h/2,w:card.w,h:card.h});
   assert.equal(h.state().painted.board.hits.some(hit=>hit.id==='D'&&hit.placed),false);
   assert.deepEqual(h.state().session.state.poses.D,pose);
   h.emit('TouchMove',from);await wait(35);
   assert.equal(h.state().painted.dragCard,null);assert.equal(h.state().ui.preview.id,'D');
   h.emit('TouchMove',to);await wait(35);
   assert.equal(h.state().painted.dragCard.id,'D');
   h.listeners.get('TouchCancel')();
   assert.equal(h.state().painted.dragCard,null);assert.deepEqual(h.select('D').card,card);
   h.emit('TouchStart',from);h.emit('TouchMove',to);h.emit('TouchEnd',to);
   assert.equal(h.state().painted.dragCard,null);assert.equal(h.state().session.state.poses.D,undefined);
   assert.equal(h.select('D').placed,false);
  }finally{h.runtime.destroy();}
 }
});

test('tool and primary presses project through real touch start, end and cancellation',async()=>{
 const h=await boot();await h.open('signal:01');h.tap('guide-close');
 for(const id of ['hint','read']){
  const hit=h.state().painted.hits.find(hit=>hit.id===id),p={x:hit.x+hit.w/2,y:hit.y+hit.h/2};
  h.emit('TouchStart',p);assert.equal(h.state().ui.pressed,id);
  h.emit('TouchEnd',p);assert.equal(h.state().ui.pressed,null);
 }
 const hit=h.state().painted.hits.find(hit=>hit.id==='hint'),p={x:hit.x+hit.w/2,y:hit.y+hit.h/2};
 h.emit('TouchStart',p);assert.equal(h.state().ui.pressed,'hint');h.listeners.get('TouchCancel')();assert.equal(h.state().ui.pressed,null);
 h.runtime.destroy();
});

test('S01 opening restores approved top whitespace without clipping the D card',async()=>{
 for(const [width,height]of [[320,568],[390,844]]){
  const h=await boot({width,height});await h.open('signal:01');
  const state=h.state(),grid=state.painted.board.grid,u=grid.u,a=state.painted.board.hits.find(hit=>hit.id==='A'&&hit.placed),d=state.painted.board.hits.find(hit=>hit.id==='D'&&hit.placed),compact=width===320;
  // The opening note frames the placed chain and the E drop target together.
  assert.equal(state.session.state.camera.y,-1);assert.equal(grid.camera.x,compact?-7.75:-6.625);
  assert.ok(Math.abs(grid.camera.y-(compact?-.4375:-3/24))<1e-9);assert.equal(a.y,grid.y+(compact?.4375:3/24)*u);assert.ok(d.y+d.h<=grid.y+grid.h);
  // The E drop target stays fully inside the paper.
  assert.ok(grid.y+(12+3-grid.camera.y)*u<=grid.y+grid.h,'the E drop target fits the paper');
  h.runtime.destroy();
 }
});

test('S01 uses real three-card swipe pagination and preserves overlap and legal-mismatch rules',async()=>{
 const h=await boot();await h.open('signal:01');
 assert.equal(h.state().ui.guide.node,'first');
 assert.equal(h.state().painted.board.grid.w,280);assert.equal(h.state().painted.board.grid.h,254);
 assert.deepEqual(h.state().painted.board.hits.filter(hit=>hit.type==='piece'&&!hit.placed).map(hit=>hit.id),['E','F','G','H']);
 assert.ok(!h.state().painted.hits.some(hit=>['next','previous'].includes(hit.id)));
 const before=h.state().session;
 assert.equal(h.drop('E',1,11)?.valid,false);const rejected=h.state().session;
 assert.deepEqual(rejected.state.poses,before.state.poses);assert.deepEqual(rejected.state.turns,before.state.turns);assert.deepEqual(rejected.history,before.history);assert.equal(rejected.moves,before.moves);
 h.drop('E',1,12);assert.deepEqual(h.state().session.state.poses.E,{x:1,y:12,r:0});
 h.drop('E',0,12);assert.equal(h.state().ui.guide.node,'five');assert.equal(h.state().ui.feedback.seamLabel,'两对都一样');
 const landed=h.state().painted.board.hits.find(hit=>hit.id==='E'&&hit.placed);assert.deepEqual({x:landed.x,y:landed.y,w:landed.w,h:landed.h},{x:144,y:300,w:32,h:48},'approved 5/7 keeps the full E frame');
 assert.equal(h.state().session.state.camera.y,-1,'first drop does not move the approved camera');
 assert.ok(h.state().painted.hits.some(hit=>hit.id==='rotate')&&h.state().painted.hits.some(hit=>hit.id==='undo'),'selection and history enable both tools');
 h.swipeTray(1);assert.equal(h.state().session.trayPage,1);assert.equal(h.state().session.trayPageSize,3);assert.equal(h.state().painted.board.dots.active,1);
 h.swipeTray(-1);assert.equal(h.state().session.trayPage,undefined);
 h.runtime.destroy();
});

test('S01 teaching and a verified G-below-F hint wait for the active reading action',async()=>{
 const h=await boot();await h.open('signal:01');h.drop('E',0,12);h.drop('F',0,15);
 assert.equal(h.state().ui.guide.node,'six');assert.ok(h.copy.includes('上手 · 最后一张'));assert.ok(h.copy.includes('再对齐两对，接上最后一张'));
 const paper={...h.state().painted.board.grid};h.tap('hint');assert.equal(h.state().ui.feedback,null,'opening a hint clears the previous seam highlight');await wait(175);assert.deepEqual(h.state().painted.board.grid,paper);assert.equal(h.state().painted.note.progress.copy,'6/7');assert.ok(h.copy.includes('6/7'));
 h.tap('hint-more');await h.settleHint?.();
 for(let i=0;i<200&&h.state().ui.offer?.status==='eligible';i++)await wait(5);
 assert.equal(h.state().ui.offer.status,'available');h.tap('hint-more');
 assert.equal(h.state().ui.step.id,'G');assert.deepEqual(h.state().ui.step.preview,{id:'G',x:0,y:18,r:0});
 assert.ok(h.copy.includes('把 G 卡接到 F 卡下方。'));assert.ok(h.copy.includes('对齐星形和月牙。'));
 h.drop('G',0,18);assert.equal(h.state().ui.hint,'step');assert.ok(h.copy.includes('这一步已接好。'));
 h.tap('hint-close');assert.equal(h.state().ui.guide,null,'teaching triggered behind an active hint does not pop back up');assert.equal(h.state().view,'play');assert.equal(h.state().data.pendingResult,null);
 h.tap('read');await wait(1000);assert.equal(h.state().view,'result');assert.ok(h.copy.includes('守望台来信'));
 h.runtime.destroy();
});

test('menu toggles and independent guide swipes return to the identical board',async()=>{
 const h=await boot();await h.open('signal:01');h.drop('E',0,12);h.swipeTray(1);h.panBy(1,1);
 const before=h.state().session,selected=h.state().ui.selected;h.tap('menu');
 assert.deepEqual(h.state().painted.hits.map(hit=>hit.id),['toggle-music','toggle-sound','toggle-motion','rules','reset','continue']);
 h.tap('toggle-music');h.tap('toggle-sound');h.tap('toggle-motion');
 assert.deepEqual(h.state().ui.preferences,{music:false,sound:false,reducedMotion:true});assert.equal(h.state().ui.panel,'menu');
 h.tap('rules');assert.equal(h.state().ui.panel,'rules');
 for(const page of [1,2]){h.drag({x:250,y:250},{x:65,y:250});assert.equal(h.state().ui.rulesPage,page);assert.ok(h.copy.includes(`${page+1} / 3`));}
 h.tap('rules-close');assert.equal(h.state().ui.panel,null);assert.deepEqual(h.state().session,before);assert.equal(h.state().ui.selected,selected);
 h.runtime.destroy();
});

test('direct replay restores camera, page and history once, then a new placement consumes recovery',async()=>{
 const h=await boot();await h.open('signal:01');h.drop('E',0,12);h.swipeTray(1);h.panBy(1,2);const before=h.state().session;
 h.tap('menu');h.tap('reset');assert.equal(Object.keys(h.state().session.state.poses).length,4);assert.equal(h.state().ui.replayAvailable,true);assert.ok(h.copy.includes('已重玩'));
 h.panBy(-1,0);h.swipeTray(1);h.tap('menu');h.tap('rules');h.tap('continue');assert.equal(h.state().ui.replayAvailable,true);
 h.tap('restore');assert.deepEqual(h.state().session,before);assert.equal(h.state().ui.replayAvailable,false);
 h.tap('menu');h.tap('reset');const replay=h.drop('H',-2,-1);assert.equal(replay?.valid,true);assert.deepEqual(h.state().session.state.poses.H,{x:-2,y:-1,r:0});assert.equal(h.state().ui.replayAvailable,false);assert.ok(!h.state().painted.hits.some(hit=>hit.id==='restore'));
 assert.ok(!h.copy.some(row=>/保存|重试保存|确认重玩/.test(row)));
 h.runtime.destroy();
});

test('quiet cold resume restores the latest valid board and damaged records never show save UI',async()=>{
 const h=await boot();await h.open('signal:01');h.drop('E',0,12);h.swipeTray(1);h.panBy(1,1);const saved=h.state().session;h.runtime.destroy();
 const resumed=await boot({storage:h.storage});assert.equal(resumed.state().currentGame.id,'signal:01');assert.deepEqual(resumed.state().session,saved);assert.equal(resumed.state().ui.feedback.copy,'已找回上次排布');resumed.runtime.destroy();
 const damaged=await boot({storage:new Map([[SAVE,'{broken']])});assert.equal(damaged.state().warning,'');await damaged.open('signal:01');assert.equal(Object.keys(damaged.state().session.state.poses).length,4);assert.ok(!damaged.copy.some(row=>/保存|存档|重试/.test(row)));damaged.runtime.destroy();
});

test('damaged preview data is backed up and the next valid board survives a cold restart',async()=>{
 const damaged='{broken',storage=new Map([[SAVE,damaged]]),h=await boot({storage});
 await h.open('signal:01');h.drop('E',0,12);
 assert.equal(storage.get(SAVE+'.recovery'),damaged);
 assert.notEqual(storage.get(SAVE),damaged,'the backed-up main key accepts the new valid record');
 h.runtime.destroy();
 const resumed=await boot({storage});assert.equal(resumed.state().currentGame.id,'signal:01');assert.deepEqual(resumed.state().session.state.poses.E,{x:0,y:12,r:0});resumed.runtime.destroy();
});

test('a different old backup survives while the new damaged record gets its own resumable backup',async()=>{
 const previous='{old-broken',damaged='{new-broken',storage=new Map([[SAVE,damaged],[SAVE+'.recovery',previous]]),h=await boot({storage});
 await h.open('signal:01');h.drop('E',0,12);
 assert.equal(storage.get(SAVE+'.recovery'),previous);assert.equal(storage.get(SAVE+'.recovery.2'),damaged);assert.notEqual(storage.get(SAVE),damaged);
 h.runtime.destroy();const resumed=await boot({storage});assert.equal(resumed.state().currentGame.id,'signal:01');assert.deepEqual(resumed.state().session.state.poses.E,{x:0,y:12,r:0});resumed.runtime.destroy();
});

test('backup failure or an external main-key edit protects bytes while play stays in memory',async()=>{
 const damaged='{broken';
 const backupFailure=await boot({storage:new Map([[SAVE,damaged]]),fail:key=>key.endsWith('.recovery')});
 await backupFailure.open('signal:01');backupFailure.drop('E',0,12);assert.equal(backupFailure.storage.get(SAVE),damaged);assert.equal(backupFailure.state().session.state.poses.E.y,12);backupFailure.runtime.destroy();
 const storage=new Map([[SAVE,damaged]]),external=await boot({storage});await external.open('signal:01');
 const foreign='{"external":true}';storage.set(SAVE,foreign);external.drop('E',0,12);
 assert.equal(storage.get(SAVE),foreign);assert.equal(storage.get(SAVE+'.recovery'),damaged);assert.equal(external.state().session.state.poses.E.y,12);external.runtime.destroy();
});

test('34 px bottom safety keeps the S01 target visible and accepts a real placement',async()=>{
 const h=await boot({safeBottom:34});await h.open('signal:01');const layout=h.state().painted.layout;
 assert.deepEqual(layout.paper,{x:20,y:101,w:280,h:254});assert.ok(layout.note.y+layout.note.h<=layout.paper.y);assert.ok(layout.target.y>=layout.nav.back.y+layout.nav.back.h);
 assert.equal(h.drop('E',0,12)?.valid,true);assert.deepEqual(h.state().session.state.poses.E,{x:0,y:12,r:0});
 const read=h.state().painted.hits.find(hit=>hit.id==='read');assert.ok(read.y+read.h<=534);h.runtime.destroy();
});

test('a repeated read tap during a failed flip keeps the same animation and report',async()=>{
 const h=await boot();await h.open('signal:01');h.tap('read');await wait(400);assert.equal(h.state().ui.readPhase,'front');
 const before=h.state().session;h.tap('read');
 assert.equal(h.state().ui.readPhase,'front');assert.deepEqual(h.state().session,before);h.runtime.destroy();
});

test('starting a card drag settles a failed flip and still submits that gesture',async()=>{
 const h=await boot();await h.open('signal:01');h.tap('read');await wait(400);assert.equal(h.state().ui.readPhase,'front');
 const preview=h.drop('E',0,12);assert.equal(preview?.valid,true);assert.deepEqual(h.state().session.state.poses.E,{x:0,y:12,r:0});assert.equal(h.state().ui.readPhase,'settled');assert.equal(h.state().view,'play');h.runtime.destroy();
});

test('capsule 42 with 34 px safety moves locate into the menu and preserves the failed board and note',async()=>{
 const h=await boot({storage:progressStorage(),safeBottom:34,capsuleCenter:42});await h.open('signal:03');h.tap('hint');await wait(175);h.tap('hint-more');
 for(const action of h.state().currentGame.level.counterexamples[0].actions.slice(0,-1))await h.act(action);h.tap('read');await wait(1000);
 assert.equal(h.state().painted.layout.locator,null);assert.ok(!h.state().painted.hits.some(hit=>hit.id==='locate'));
 const overlapping=h.state().painted.hits.filter(hit=>175>=hit.x&&175<hit.x+hit.w&&53>=hit.y&&53<hit.y+hit.h).map(hit=>hit.id);assert.deepEqual(overlapping,['hint-more']);
 const before=h.state().session,note=h.state().painted.note.copy;h.tap('menu');assert.ok(h.state().painted.hits.some(hit=>hit.id==='locate'));h.tap('locate');const after=h.state();
 assert.notDeepEqual(after.session.state.camera,before.state.camera);assert.deepEqual(after.session.state.poses,before.state.poses);assert.deepEqual(after.session.state.turns,before.state.turns);assert.deepEqual(after.session.state.report,before.state.report);assert.deepEqual(after.session.history,before.history);assert.equal(after.session.moves,before.moves);assert.equal(after.painted.note.copy,note);assert.deepEqual(after.painted.layout.paper,{x:20,y:101,w:280,h:254});h.runtime.destroy();
});

test('S03 failure location, offscreen focus and successful letter use the real seven cards once',async()=>{
 const h=await boot({storage:progressStorage()});await h.open('signal:03');h.tap('hint');await wait(175);h.tap('hint-more');
 for(const action of h.state().currentGame.level.counterexamples[0].actions.slice(0,-1))await h.act(action);
 h.tap('read');await wait(450);assert.ok(h.copy.includes('纸面已标出'));assert.equal(h.state().ui.hint,'relation');await wait(550);
 assert.equal(h.state().painted.board.groupOutlines.length,2);assert.equal(h.state().painted.board.copper.length,10);
 const before=h.state().session;h.tap('locate');assert.deepEqual(h.state().session.state.poses,before.state.poses);assert.equal(h.state().session.moves,before.moves);
 h.moveInSteps('F',90,-90);h.moveInSteps('G',90,-87);h.panBy(-h.state().session.state.camera.x,-h.state().session.state.camera.y);h.tap('read');await wait(1000);
 const offscreen=h.state().session;h.tap('locate');assert.notDeepEqual(h.state().session.state.camera,offscreen.state.camera);assert.deepEqual(h.state().session.state.poses,offscreen.state.poses);assert.equal(h.state().session.moves,offscreen.moves);
 h.moveInSteps('F',8,7);h.moveInSteps('G',8,4);h.tap('read');await wait(1000);
 assert.equal(h.state().view,'result');assert.equal(h.state().painted.letter.cards.length,7);
 for(const row of ['译读星讯','星港来信','寄给接上这封信的人。','谢谢你把散落的星讯接好。','今晚的灯，给归航的人留着。','返回选关'])assert.ok(h.copy.includes(row),row);
 h.tap('result-exit');assert.equal(h.state().view,'route');assert.equal(h.state().data.pendingResult,null);
 h.runtime.destroy();
});

export {boot,progressStorage,SAVE,wait};

test('shared menu preserves preferences and board across cold launch, shields stray and dragged touches',async()=>{
 const storage=new Map();let h=await boot({storage});
 try{
  await h.open('signal:01');h.drop('E',0,12);h.tap('menu');const before=h.state().session;
  h.tap('toggle-music');h.tap('toggle-motion');
  const sound=h.state().painted.hits.find(hit=>hit.id==='toggle-sound'),from={x:sound.x+10,y:sound.y+22};
  h.drag(from,{x:from.x+30,y:from.y});assert.equal(h.state().ui.preferences.sound,true);
  h.tapAt({x:10,y:250});assert.equal(h.state().ui.panel,'menu');assert.deepEqual(h.state().session,before);
  h.listeners.get('Hide')();h.listeners.get('Show')();assert.equal(h.state().ui.panel,null);assert.deepEqual(h.state().session,before);
  h.runtime.destroy();h=await boot({storage});assert.deepEqual(h.state().ui.preferences,{music:false,sound:true,reducedMotion:true});assert.deepEqual(h.state().session,before);
  h.tap('menu');assert.equal(h.state().painted.settingsReady,true);h.tap('continue');assert.deepEqual(h.state().session,before);
 }finally{h.runtime.destroy();}
});

test('shared menu package and image failures retain a safe exit and retry on reopen',async()=>{
 for(const option of ['settingsFailure','settingsImageFailure']){
  let failed=true;const h=await boot({[option]:()=>failed});
  try{
   await h.open('signal:01');const before=h.state().session;h.tap('menu');
   assert.equal(h.state().painted.settingsReady,false);assert.equal(h.state().ui.settingsFailed,true);
   assert.deepEqual(h.state().painted.hits.map(hit=>hit.id),['continue']);h.tapAt({x:12,y:240});assert.deepEqual(h.state().session,before);
   h.tap('continue');failed=false;h.tap('menu');assert.equal(h.state().painted.settingsReady,true);assert.equal(h.state().ui.settingsFailed,false);
   h.tap('toggle-sound');assert.equal(h.state().ui.preferences.sound,false);h.tap('continue');assert.deepEqual(h.state().session,before);
  }finally{h.runtime.destroy();}
 }
});
