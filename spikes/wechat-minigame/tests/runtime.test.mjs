import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {returnHome,createFixture as bootFixture,createLegacyFixture as bootLegacyFixture,click,selectFriend,dragPiece,LEGACY_KEY,BACKUP_KEY,requireFromTest,root,SAVE_KEY,saveForLevel,toScreen,touchPoint} from './runtime-harness.mjs';

const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));
const {cellContourCommands}=requireFromTest(path.join(root,'dist/render.js'));
const normalizedPose=pose=>pose&&({x:Object.is(pose.x,-0)?0:pose.x,y:Object.is(pose.y,-0)?0:pose.y,r:pose.r});

// Existing input regressions begin after the explicit new home action.
function createLegacyFixture(options={}){const f=bootLegacyFixture(options);if(f.game.getState().mode==='home')click(f.h,f.game,'home-continue');return f;}
function createFixture(options={}){const f=bootFixture(options);if(f.game.getState().mode==='home')click(f.h,f.game,'home-continue');return f;}





test('[legacy source contract] all 30 classic solutions return to the route through wx touch, collect three postcards and enter the production fourth chapter',()=>{
  const {h,game}=createLegacyFixture();
  for(const level of LEVELS){
    assert.equal(game.getState().level.id,level.id);
    for(const piece of level.pieces){
      const current=game.getState().pieces.find(item=>item.id===piece.id),[sx,sy]=current.cells[0],select={x:current.view.x+(sx+.5)*current.view.u,y:current.view.y+(sy+.5)*current.view.u};
      touchPoint(h,game,'TouchStart',select);touchPoint(h,game,'TouchEnd',select);h.flushFrame();
      for(let turns=0;turns<(4-current.rotation)%4;turns++)click(h,game,'rotate');
      const preview=dragPiece(h,game,piece.id,level.solution[piece.id],{advanceMs:0});
      assert.equal(preview?.valid,true,`level ${level.id} piece ${piece.id} must preview a legal placement`);
      assert.deepEqual(normalizedPose(game.getState().pieces.find(item=>item.id===piece.id).placed),level.solution[piece.id]);
    }
    assert.equal(game.getState().mode,'launch',`level ${level.id} must launch only after touch placements`);
    game.advanceTime(4700);
    assert(!game.getState().buttons.some(b=>b.id==='next'));
    if(level.id===30){
      assert.equal(game.getState().mode,'postcard');game.advanceTime(720);click(h,game,'journey-next');
      assert.equal(game.getState().mode,'travel');game.advanceTime(1320);assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().journey.chapterId,4);assert.equal(game.getState().progress.cleared.length,30);click(h,game,'level-31');assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,31);
    }else if([12,24].includes(level.id)){
      assert.equal(game.getState().mode,'postcard');game.advanceTime(720);click(h,game,'journey-next');game.advanceTime(1320);click(h,game,'level-'+(level.id+1));
    }else{
      assert.equal(game.getState().mode,'chapter');click(h,game,'level-'+(level.id+1));assert.equal(game.getState().level.id,level.id+1);
      if(level.id===16)assert.equal(game.getState().journey.friends.length,4);
    }
  }
  assert.deepEqual(game.getState().progress.independent,LEVELS.map(level=>level.id));assert(h.storage.has(SAVE_KEY));game.destroy();
});

test('[legacy source contract] hint direction magnetically aligns and release coordinate jitter commits the visible preview',()=>{
  const {h,game}=createLegacyFixture();click(h,game,'hint');click(h,game,'modal-use-hint');
  const state=game.getState(),hint=state.hint,piece=state.pieces.find(item=>item.id===hint.id),board=state.level.geometry;
  const xs=piece.cells.map(cell=>cell[0]),ys=piece.cells.map(cell=>cell[1]),target={x:board.x+(hint.pose.x+(Math.max(...xs)+1)/2)*board.u,y:board.y+(hint.pose.y+(Math.max(...ys)+1)/2)*board.u+Math.min(24,board.u*.25)},start={x:piece.view.x+piece.view.u*.8,y:piece.view.y+piece.view.u*.8};
  touchPoint(h,game,'TouchStart',start);touchPoint(h,game,'TouchMove',target);const preview=game.getState().preview;
  assert.equal(preview.hint,true);assert.deepEqual(preview.pose,hint.pose);touchPoint(h,game,'TouchEnd',{x:target.x+12,y:target.y-9});game.advanceTime(400);
  assert.deepEqual(game.getState().pieces.find(item=>item.id===hint.id).placed,preview.pose);assert.equal(game.getState().hintUsed,true);assert.equal(game.getState().assisted,true);game.destroy();
});

test('[legacy source contract] three imprecise grab points place every piece on all 30 levels',()=>{
  let gestures=0;
  for(const level of LEVELS)for(const piece of level.pieces)for(const sample of [0,1,2]){
    const placements=JSON.parse(JSON.stringify(level.solution));delete placements[piece.id];
    const seed=new Map([[SAVE_KEY,JSON.stringify(saveForLevel(level,{placements}))]]),{h,game}=createLegacyFixture({seed});
    let current=game.getState().pieces.find(item=>item.id===piece.id);const [sx,sy]=current.cells[0],select={x:current.view.x+(sx+.5)*current.view.u,y:current.view.y+(sy+.5)*current.view.u};touchPoint(h,game,'TouchStart',select);touchPoint(h,game,'TouchEnd',select);h.flushFrame();for(let turns=0;turns<(4-current.rotation)%4;turns++)click(h,game,'rotate');current=game.getState().pieces.find(item=>item.id===piece.id);const index=sample===0?0:sample===1?Math.floor(current.cells.length/2):current.cells.length-1;
    const preview=dragPiece(h,game,piece.id,level.solution[piece.id],{advanceMs:0,cellIndex:index,fraction:[.08,.5,.92][sample],jitterX:[-.12,.11,.12][sample],jitterY:[-.12,.11,-.12][sample]});
    assert.equal(preview?.valid,true,`L${level.id} ${piece.id} grip ${sample}`);assert.deepEqual(normalizedPose(preview.pose),level.solution[piece.id]);assert.deepEqual(normalizedPose(game.getState().pieces.find(item=>item.id===piece.id).placed),level.solution[piece.id]);gestures++;game.destroy();
  }
  assert(gestures>=180,'the matrix must cover three grips for every authored piece');
});

test('multi-touch, foreign release, cancel, hide and resize cannot commit a stale preview',()=>{
  function begin(fixture,id=1){const {h,game}=fixture,state=game.getState(),piece=state.pieces[0],pose=LEVELS[0].solution.A,board=state.level.geometry,start={x:piece.view.x+piece.view.u/2,y:piece.view.y+piece.view.u/2},end={x:board.x+(pose.x+.5)*board.u,y:board.y+(pose.y+.5)*board.u+Math.min(24,board.u*.25)};touchPoint(h,game,'TouchStart',start,id);touchPoint(h,game,'TouchMove',end,id);assert(game.getState().preview?.valid);return {end};}
  {
    const fixture=createFixture(),{h,game}=fixture,{end}=begin(fixture),a=toScreen(game,end),b={x:a.x+20,y:a.y+20};h.event('TouchStart',{changed:[{id:2,...b}],touches:[{id:1,...a},{id:2,...b}]});h.event('TouchEnd',{changed:[{id:1,...a}],touches:[]});assert.equal(game.getState().pieces[0].placed,null);assert.equal(game.getState().preview,null);game.destroy();
  }
  {
    const fixture=createFixture(),{h,game}=fixture,{end}=begin(fixture,7);touchPoint(h,game,'TouchEnd',end,8);assert.equal(game.getState().pieces[0].placed,null);touchPoint(h,game,'TouchEnd',end,7);assert.deepEqual(normalizedPose(game.getState().pieces[0].placed),LEVELS[0].solution.A);game.destroy();
  }
  for(const interruption of ['TouchCancel','Hide','WindowResize']){
    const fixture=createFixture(),{h,game}=fixture;begin(fixture);if(interruption==='TouchCancel')h.event('TouchCancel');else h.trigger(interruption);
    assert.equal(game.getState().pieces[0].placed,null,interruption);assert.equal(game.getState().preview,null,interruption);touchPoint(h,game,'TouchEnd',{x:195,y:354});assert.equal(game.getState().pieces[0].placed,null,interruption);
    if(interruption==='Hide'){assert.equal(h.frames.size,game.getState().ambient.active?1:0);h.trigger('Show');h.flushFrame();}game.destroy();
  }
});

test('canvas buttons bind to the pressing finger and rotate, undo and confirmed restart remain usable',()=>{
  const {h,game}=createFixture(),piece=game.getState().pieces[0],[cx,cy]=piece.cells[0],select={x:piece.view.x+(cx+.5)*piece.view.u,y:piece.view.y+(cy+.5)*piece.view.u};
  touchPoint(h,game,'TouchStart',select,3);touchPoint(h,game,'TouchEnd',select,3);h.flushFrame();
  const rotate=game.getState().buttons.find(button=>button.id==='rotate'),center={x:rotate.x+rotate.w/2,y:rotate.y+rotate.h/2},before=game.getState().pieces[0].rotation;
  touchPoint(h,game,'TouchStart',center,3);touchPoint(h,game,'TouchEnd',center,4);assert.equal(game.getState().pieces[0].rotation,before);touchPoint(h,game,'TouchEnd',center,3);h.flushFrame();assert.equal(game.getState().pieces[0].rotation,(before+1)%4);
  while(game.getState().pieces[0].rotation!==0)click(h,game,'rotate');dragPiece(h,game,'A',LEVELS[0].solution.A);click(h,game,'undo');assert.equal(game.getState().pieces[0].placed,null);
  dragPiece(h,game,'A',LEVELS[0].solution.A);click(h,game,'menu');click(h,game,'modal-restart-confirm');click(h,game,'modal-1');assert.equal(game.getState().pieces[0].placed,null);assert.equal(game.getState().undoCount,0);
  assert(h.audioStarts>0);assert(h.audioDisconnects>0);game.destroy();
});

test('rendering is coalesced and idle, with no DOM-only canvas APIs',()=>{
  const {h,game}=createFixture();assert.equal(h.frames.size,game.getState().ambient.active?1:0);const state=game.getState(),piece=state.pieces[0],start={x:piece.view.x+piece.view.u/2,y:piece.view.y+piece.view.u/2};
  touchPoint(h,game,'TouchStart',start);for(let i=0;i<12;i++)touchPoint(h,game,'TouchMove',{x:150+i,y:320});assert.equal(h.frames.size,1,'many moves before paint share one frame');h.flushFrame();assert.equal(h.frames.size<=1,true);
  touchPoint(h,game,'TouchCancel',start);game.advanceTime(1000);assert.equal(h.frames.size,game.getState().ambient.active?1:0);assert(h.context.calls.some(call=>call[0]==='clip'));assert(h.context.calls.some(call=>call[0]==='drawImage'&&call[1].src?.endsWith('pk-pocket-panel.png')));
  const domino=cellContourCommands([[0,0],[1,0]],40);assert.equal(domino.filter(command=>command[0]==='M').length,1);assert.equal(domino.filter(command=>command[0]==='Z').length,1);assert(!('roundRect' in h.context));game.destroy();
});

test('DPR is capped at two and safe-area/capsule viewport maps touches after resize',()=>{
  const first={windowWidth:430,windowHeight:932,pixelRatio:3,safeArea:{left:10,right:420,top:20,bottom:900,width:410,height:880}},fixture=createFixture({windowInfo:first,menuButton:{top:28,bottom:60,left:330,right:410,width:80,height:32}}),{h,game}=fixture,scale=410/390;
  assert.equal(h.canvas.width,860);assert.equal(h.canvas.height,1864);assert.deepEqual(game.getViewport(),{width:430,height:932,pixelRatio:2,insetTop:66,insetBottom:32,insetLeft:10,insetRight:10,scale,offsetX:10+(410-390*scale)/2,offsetY:66,contentWidth:390*scale,contentHeight:834,logicalHeight:834/scale,navigation:{top:20,center:44,height:32,right:330}});
  const preview=dragPiece(h,game,'A',LEVELS[0].solution.A);assert.equal(preview?.valid,true);assert.deepEqual(normalizedPose(game.getState().pieces[0].placed),LEVELS[0].solution.A);
  h.setWindowInfo({windowWidth:360,windowHeight:780,pixelRatio:2,safeArea:{left:0,right:360,top:40,bottom:760,width:360,height:720}});h.trigger('WindowResize');h.flushFrame();assert.equal(game.getViewport().insetTop,84);assert.equal(h.canvas.width,720);assert.equal(h.canvas.height,1560);assert.equal(dragPiece(h,game,'B',LEVELS[0].solution.B)?.valid,true);assert.equal(game.getState().mode,'launch');game.destroy();
});

test('[legacy source contract] full save restores hint usage, corrupt saves stay untouched, write failures remain playable, and legacy level one migrates',()=>{
  const level=LEVELS[0],saved=saveForLevel(level,{placements:{A:level.solution.A},hintUsed:{'1:1':true}});saved.current.history=[{placements:{},rotations:{A:0,B:0}}];saved.current.moves=1;
  let seed=new Map([[SAVE_KEY,JSON.stringify(saved)]]),fixture=createLegacyFixture({seed}),{h,game}=fixture;assert.deepEqual(game.getState().pieces[0].placed,level.solution.A);assert.equal(game.getState().hintUsed,true);assert.equal(game.getState().undoCount,1);game.destroy();
  seed=new Map([[SAVE_KEY,'{broken']]);({h,game}=bootLegacyFixture({seed}));assert.match(game.getState().saveWarning,/原始记录/,'the player is told the record was unreadable');click(h,game,'home-continue');dragPiece(h,game,'A',level.solution.A);assert.equal(seed.get(BACKUP_KEY),'{broken','the unreadable payload is kept once');assert.notEqual(seed.get(SAVE_KEY),'{broken','the rescue can save again');game.destroy();
  fixture=createLegacyFixture({storageWriteFails:true});({h,game}=fixture);dragPiece(h,game,'A',level.solution.A);assert.deepEqual(game.getState().pieces[0].placed,level.solution.A);assert.match(game.getState().saveWarning,/保存/);game.destroy();
  const legacy={schema:1,levelId:1,version:1,placements:{A:level.solution.A},rotations:{A:0,B:0}};seed=new Map([[LEGACY_KEY,JSON.stringify(legacy)]]);fixture=createLegacyFixture({seed});({h,game}=fixture);assert.deepEqual(game.getState().pieces[0].placed,level.solution.A);assert(seed.has(LEGACY_KEY));assert(seed.has(SAVE_KEY),'explicit continue persists migrated progress');dragPiece(h,game,'B',level.solution.B);assert(seed.has(SAVE_KEY));assert(seed.has(LEGACY_KEY));game.destroy();
});

test('[legacy source contract] failed unreadable-save backup protects the original while play continues and a later write retries',()=>{
  const original='{unreadable-current',seed=new Map([[SAVE_KEY,original]]);let backupFails=true;
  const {h,game}=bootLegacyFixture({seed,storageWriteFails:key=>key===BACKUP_KEY&&backupFails});
  assert.match(game.getState().saveWarning,/未另存/);
  assert.equal(seed.get(SAVE_KEY),original);
  click(h,game,'home-continue');dragPiece(h,game,'A',LEVELS[0].solution.A);
  assert.deepEqual(game.getState().pieces[0].placed,LEVELS[0].solution.A);
  assert.equal(seed.get(SAVE_KEY),original,'a writable primary key must not bypass the failed backup');
  assert.equal(seed.has(BACKUP_KEY),false);assert.match(game.getState().saveWarning,/保存暂不可用/);
  backupFails=false;h.trigger('Hide');
  assert.equal(seed.get(BACKUP_KEY),original);
  assert.deepEqual(JSON.parse(seed.get(SAVE_KEY)).current.placements.A,LEVELS[0].solution.A);
  assert.equal(game.getState().saveWarning,'');game.destroy();
});

test('[legacy source contract] only an identical existing backup permits replacing an unreadable current save',()=>{
  const original='{current-unreadable';
  for(const backup of ['{older-unreadable',original]){
    const seed=new Map([[SAVE_KEY,original],[BACKUP_KEY,backup]]),{h,game}=bootLegacyFixture({seed});
    if(backup!==original)assert.match(game.getState().saveWarning,/未另存/);
    click(h,game,'home-continue');dragPiece(h,game,'A',LEVELS[0].solution.A);
    assert.equal(seed.get(BACKUP_KEY),backup,'never discard an earlier original');
    if(backup!==original){assert.equal(seed.get(SAVE_KEY),original);assert.match(game.getState().saveWarning,/保存暂不可用/);}
    else{assert.deepEqual(JSON.parse(seed.get(SAVE_KEY)).current.placements.A,LEVELS[0].solution.A);assert.equal(game.getState().saveWarning,'');}
    game.destroy();
  }
});

test('destroy removes listeners and cancels scheduled work',()=>{
  const {h,game}=createFixture();game.destroy();const before=game.getState();assert.equal(h.frames.size,game.getState().ambient.active?1:0);h.trigger('Show');h.event('TouchStart',{changed:[{id:1,x:100,y:600}],touches:[{id:1,x:100,y:600}]});assert.deepEqual(game.getState(),before);
});


test('[legacy source contract] responsive safe-area layouts preserve imprecise touch placement across every authored level',()=>{
  const profiles=[[320,568,64,0],[375,667,64,0],[390,844,89,34],[428,926,89,34],[430,932,95,34],[360,800,64,20],[768,1024,64,20]];
  for(const [width,height,top,bottom] of profiles)for(const level of LEVELS){
    const piece=level.pieces.at(-1),placements=JSON.parse(JSON.stringify(level.solution));delete placements[piece.id];
    const seed=new Map([[SAVE_KEY,JSON.stringify(saveForLevel(level,{placements}))]]);
    const {h,game}=createLegacyFixture({seed,windowInfo:{windowWidth:width,windowHeight:height,pixelRatio:3,safeArea:{left:0,right:width,top:20,bottom:height-bottom}},menuButton:{bottom:top-6}});

    let current=game.getState().pieces.find(item=>item.id===piece.id);const [x,y]=current.cells[0],point={x:current.view.x+(x+.5)*current.view.u,y:current.view.y+(y+.5)*current.view.u};
    touchPoint(h,game,'TouchStart',point);touchPoint(h,game,'TouchEnd',point);h.flushFrame();
    for(let i=0;i<(4-current.rotation)%4;i++)click(h,game,'rotate');
    const preview=dragPiece(h,game,piece.id,level.solution[piece.id],{advanceMs:0,fraction:.1,jitterX:.12,jitterY:-.12,releaseJitterX:12,releaseJitterY:-9});
    assert.equal(preview?.valid,true,`${width}x${height} level ${level.id}`);
    assert.deepEqual(normalizedPose(game.getState().pieces.find(item=>item.id===piece.id).placed),level.solution[piece.id]);
    assert.equal(game.getState().mode,'launch');game.destroy();
  }
});

test('legacy pending completion preserves a later unfinished puzzle when browsing another chapter roster',()=>{
  const saved=saveForLevel(LEVELS[4],{placements:{A:LEVELS[4].solution.A}});saved.pendingResult={levelId:4,independent:true,first:true};
  const {h,game}=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});const before=game.getState();
  assert.equal(before.mode,'chapter');assert.equal(before.level.id,5);
  click(h,game,'menu');returnHome(h,game);click(h,game,'home-friends');selectFriend(h,game,16);
  assert.equal(game.getState().journey.chapterId,2);click(h,game,'page-home');h.context.calls.length=0;click(h,game,'home-continue');
  assert.equal(game.getState().mode,'play');assert.deepEqual(game.getState().pieces,before.pieces);
  assert.equal(game.getState().art['journal-play-sky'],'ready');assert(h.context.calls.some(call=>call[0]==='drawImage')); game.destroy();
});

test('missing or empty capsule geometry still reserves the navigation row below the iPhone notch',()=>{
  for(const menuButton of [undefined,{}, {bottom:0}, {bottom:NaN}]){
    const {h,game}=createFixture({windowInfo:{windowWidth:428,windowHeight:926,pixelRatio:3,statusBarHeight:47,safeArea:{top:47,left:0,right:428,bottom:892}},menuButton});
    assert.equal(game.getViewport().insetTop,91);assert.equal(game.getViewport().insetBottom,34);
    assert.equal(dragPiece(h,game,'A',LEVELS[0].solution.A,{jitterX:.1,releaseJitterX:12})?.valid,true);
    game.destroy();
  }
});
