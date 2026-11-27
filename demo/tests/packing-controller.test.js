import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../controller.js';
import {PACKING_CAMPAIGN as catalog} from '../packing-campaign.js';
import {PRODUCTION_CAMPAIGN as legacyCatalog} from '../production-campaign.js';
import {SAVE_KEY,freshSave,continuationLevel} from '../storage.js';
import {PACKING_SAVE_KEY} from '../packing-storage.js';
import {newAttempt} from '../core.js';
import {packingLayout,createPackingView} from '../packing-view.js';
import {PACKING_DRAWING_SPECS} from '../packing-art.js';

function storageFor(id){
  const old=freshSave(legacyCatalog);old.current=newAttempt(legacyCatalog.levels[id-1]);
  for(let n=1;n<id;n++)old.cleared[n]=true;
  const map=new Map([[SAVE_KEY,JSON.stringify(old)]]),writes=[];
  let failure=null,readback=false;
  return {map,writes,fail(kind){failure=kind;},getItem(key){if(key===PACKING_SAVE_KEY&&readback){readback=false;throw Error('readback failed');}return map.get(key)??null;},
    setItem(key,value){if(failure==='write'){failure=null;throw Error('storage full');}map.set(key,value);writes.push({key,value});if(failure==='readback'){failure=null;readback=true;}}};
}
function session(id=1,storage=storageFor(id),ambient=false,{autoContinue=true,station=false}={}){
  const art=Object.fromEntries(PACKING_DRAWING_SPECS.resources.map(r=>[r.id,{width:r.width,height:r.height}]));
  const ctx=new Proxy({measureText:s=>({width:s.length*7,actualBoundingBoxAscent:10,actualBoundingBoxDescent:2}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),createPattern:()=>({})},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
  const viewport={width:390,height:844,scale:1,offsetX:0,offsetY:0},view=createPackingView({context:ctx,art,viewport:()=>viewport});
  let ui=null;const sounds=[];
  const game=createGame({catalog,storage,renderer:{staticHome:station,getArtStatus:()=>ambient?{'journal-play-sky':'ready'}:{},getLayout:(level,a,page)=>packingLayout(level,a,viewport,page,catalog.hangarLevel===level.id),getResourceState:()=>({phase:'ready'}),draw:state=>{ui=state;return ['play','launch'].includes(state.mode)?view.draw(state):[];},getPackingMetrics:view.getMetrics},
    platform:{now:()=>0,requestFrame:()=>1,cancelFrame(){},setTimer:()=>1,clearTimer(){},sound:name=>sounds.push(name)}});
  if(autoContinue)game.action('continue');game.advanceTime(0);
  return {game,storage,sounds,get ui(){return ui;},paint:()=>game.advanceTime(0)};
}
const later=()=>new Promise(resolve=>setTimeout(resolve,20));
async function hintSettled(game){
  const deadline=performance.now()+3000;
  while(game.getState().packing.guidance?.loading){
    assert(performance.now()<deadline,'hint must settle within its bounded wall time');
    await new Promise(resolve=>setTimeout(resolve,5));
  }
}
const states=game=>game.getState().pieces.map(piece=>({id:piece.id,placed:piece.placed,rotation:piece.rotation}));
function dragPoint(piece){const [x,y]=piece.cells[0];return {x:piece.view.x+(x+.5)*piece.view.u,y:piece.view.y+(y+.5)*piece.view.u};}
function place(game,id,pose){
  game.action('select:'+id);let piece=game.getState().pieces.find(p=>p.id===id);
  for(let n=0;piece.rotation!==pose.r&&n<4;n++){game.action('rotate');piece=game.getState().pieces.find(p=>p.id===id);}
  const [cx,cy]=piece.cells[0],board=game.getState().level.geometry,from=dragPoint(piece),to={x:board.x+(pose.x+cx+.5)*board.u,y:board.y+(pose.y+cy+.5)*board.u};
  game.pointerDown({id:1,point:from});game.pointerMove({id:1,point:to});game.pointerUp({id:1,point:to});
}
function returnToPocket(game,id){
  const piece=game.getState().pieces.find(p=>p.id===id),tray=game.getState().tray.bounds,to={x:tray.x+tray.w/2,y:tray.y+tray.h/2};
  game.pointerDown({id:9,point:dragPoint(piece)});game.pointerMove({id:9,point:to});game.pointerUp({id:9,point:to});
}
function thirdLayer(game){game.action('hint');game.action('hint-next');game.action('hint-next');}

test('P04 presents one tool row and a direction hint before a separately requested action',async()=>{
 const {game,paint}=session(4);
 try{
  const before=states(game),initial=game.getState();
  assert(!initial.buttons.some(b=>b.id==='packing-inspect'));
  game.action('hint');paint();
  const direction=game.getState();
  assert.equal(direction.packing.guidance.layer,'relation');
  assert.equal(direction.packing.guidance.target.id,'C');
  assert.equal(direction.assisted,false);
  assert.equal(direction.buttons.find(b=>b.id==='hint-next').label,'查看具体动作');
  game.action('hint-next');await hintSettled(game);
  assert.equal(game.getState().packing.guidance.target.type,'rotate');
  assert.equal(game.getState().assisted,true);
  assert.deepEqual(states(game),before);
  game.action('hint-collapse');assert.equal(game.getState().packing.guidance,null);
  assert.deepEqual(game.getState().level.geometry,initial.level.geometry);
  game.action('hint');game.action('hint-next');game.setHidden(true);game.setHidden(false);
  await later();assert.equal(game.getState().packing.guidance,null);
 }finally{game.destroy();}
});

test('a new player can inspect and cancel a restart on the packing station map before starting P01',()=>{
  const storage=storageFor(1);storage.map.clear();
  const h=session(1,storage,false,{autoContinue:false,station:true}),{game}=h;
  try{
    const original=storage.map.get(PACKING_SAVE_KEY);
    game.action('chapter:1');game.action('menu');h.paint();
    const actions=h.ui.settingsPanel.layout.controls.filter(c=>c.kind!=='preference');
    assert.deepEqual(actions.map(c=>c.label),['玩法说明','重玩本关','返回游戏']);
    game.action('restart-confirm');h.paint();
    assert.equal(h.ui.packing.restartLevel.id,1);
    game.action('packing-restart-cancel');h.paint();
    assert.equal(h.ui.mode,'chapter');assert.equal(h.ui.modal,'menu');
    assert.equal(storage.map.get(PACKING_SAVE_KEY),original,'opening and canceling must not start the first attempt');
    game.action('resume');h.paint();
    assert.equal(h.ui.mode,'play');assert.equal(h.ui.level.id,1);assert.equal(h.ui.a.history.length,0);
    game.action('menu');game.action('rules');h.paint();assert.equal(h.ui.packing.guidance.mode,'review');
  }finally{game.destroy();}
});

test('hint work pauses decorative time only and completion or cancellation resumes the saved preference',async()=>{
  const {game}=session(59,undefined,true);try{
    game.advanceTime(1000);assert.equal(game.getState().ambient.active,true);
    thirdLayer(game);assert(game.getState().packing.guidance.loading);assert.equal(game.getState().ambient.active,false);
    const paused=game.getState().ambient.time;game.advanceTime(50);assert.equal(game.getState().ambient.time,paused);
    await hintSettled(game);assert(game.getState().packing.guidance.target);assert.equal(game.getState().ambient.active,true);
    assert.equal(game.getState().ambient.reduced,false);game.advanceTime(50);assert.equal(game.getState().ambient.time,paused+50);
    game.action('select:C');game.action('rotate');thirdLayer(game);assert(game.getState().packing.guidance.loading);
    game.action('hint-collapse');assert.equal(game.getState().ambient.active,true);
    game.action('menu');game.action('motion');game.action('resume');
    game.action('hint');game.action('hint-next');await hintSettled(game);
    assert.equal(game.getState().ambient.reduced,true);assert.equal(game.getState().ambient.active,false);
  }finally{game.destroy();}
});

test('teaching collapses, menu reopens the same lesson, and seen state survives continuation',()=>{
  const h=session(),{game}=h;try{
    const text=game.getState().packing.guidance.text;assert.equal(game.getState().packing.guidance.kind,'tutorial');
    game.action('teaching-collapse');assert.equal(game.getState().packing.guidance.expanded,false);
    game.action('menu');game.action('rules');assert.equal(game.getState().modal,null);assert.equal(game.getState().packing.guidance.text,text);
    game.action('chapter');assert.equal(game.getState().mode,'home');game.action('continue');assert.equal(game.getState().packing.guidance,null);
    const resumed=session(1,h.storage);assert.equal(resumed.game.getState().packing.guidance,null);resumed.game.destroy();
  }finally{game.destroy();}
});

test('P41 starts with the specified review instead of first-teaching metadata',()=>{
  const {game}=session(41);try{assert.equal(game.getState().packing.guidance.mode,'review');}finally{game.destroy();}
});

test('only the third hint layer assists; folding retains its target, and rotate/undo never revive it',async()=>{
  const {game}=session();try{
    game.action('hint');assert.equal(game.getState().packing.guidance.layer,'observe');assert.equal(game.getState().assisted,false);
    game.action('hint-next');assert.equal(game.getState().packing.guidance.layer,'relation');assert.equal(game.getState().assisted,false);
    game.action('hint-next');await hintSettled(game);let state=game.getState();assert.equal(state.packing.guidance.layer,'placement');assert.equal(state.assisted,true);
    const target=state.packing.guidance.target,revision=state.packing.revision;game.action('hint-collapse');state=game.getState();
    assert.equal(state.packing.guidance.expanded,false);assert.deepEqual(state.packing.guidance.target,target);
    game.action('hint');assert.equal(game.getState().packing.guidance.expanded,true);
    game.action('select:A');game.action('rotate');assert.equal(game.getState().packing.guidance,null);
    game.action('undo');assert(game.getState().packing.revision>revision+1);assert.equal(game.getState().packing.guidance,null);
  }finally{game.destroy();}
});

test('async hint is rejected after edit and undo return to the identical old board',async()=>{
  const {game}=session(2);try{
    const before=states(game);thirdLayer(game);assert(game.getState().packing.guidance.loading);
    game.action('select:A');game.action('rotate');game.action('undo');await later();
    assert.deepEqual(states(game),before);assert.equal(game.getState().packing.guidance,null);assert.equal(game.getState().assisted,false);
  }finally{game.destroy();}
});

for(const interrupt of ['menu','background','collapse'])test(`${interrupt} before an async hint returns does not consume unseen assistance`,async()=>{
  const {game}=session(2);try{
    thirdLayer(game);if(interrupt==='menu')game.action('menu');else if(interrupt==='background')game.setHidden(true);else game.action('hint-collapse');
    await later();assert.equal(game.getState().assisted,false,interrupt);
    if(interrupt==='collapse')assert.equal(game.getState().packing.guidance.expanded,false);
    if(interrupt==='menu')game.action('close');else if(interrupt==='background')game.setHidden(false);else game.action('hint');
    game.action('hint-next');await hintSettled(game);assert.equal(game.getState().assisted,true,'cancelled request remains retryable');
  }finally{game.destroy();}
});

test('stable pages include initially boarded crew, reject drag paging, resume and reset only after confirmed replay',()=>{
  const h=session(51),{game}=h;try{
    const slots=game.getState().pieces.filter(p=>!p.locked).map(p=>[p.id,p.originalPage,p.originalSlot]);
    game.action('packing-page-next');assert.equal(game.getState().packing.page,1);
    const boarded=game.getState().pieces.find(p=>p.id==='D');assert(boarded.placed);assert.equal(boarded.originalPage,0);
    returnToPocket(game,'D');assert.equal(game.getState().pieces.find(p=>p.id==='D').placed,null);
    assert.equal(game.getState().packing.page,1);assert.match(game.getState().notice,/第 1 页原槽位/);
    assert.deepEqual(game.getState().pieces.filter(p=>!p.locked).map(p=>[p.id,p.originalPage,p.originalSlot]),slots);
    game.action('undo');assert(game.getState().pieces.find(p=>p.id==='D').placed);assert.equal(game.getState().packing.page,1);
    const visible=game.getState().pieces.find(p=>!p.locked&&!p.placed&&p.visible);game.pointerDown({id:8,point:dragPoint(visible)});game.action('packing-page-prev');assert.equal(game.getState().packing.page,1);game.pointerCancel(8);
    const resumed=session(51,h.storage);assert.equal(resumed.game.getState().packing.page,1);resumed.game.destroy();
    game.action('menu');game.action('restart-confirm');game.action('packing-restart-cancel');assert.equal(game.getState().modal,'menu');assert.equal(game.getState().packing.page,1);
    game.action('restart-confirm');game.action('restart');assert.equal(game.getState().packing.page,0);assert.equal(game.getState().undoCount,0);assert(game.getState().pieces.find(p=>p.id==='D').placed);
  }finally{game.destroy();}
});

test('shared menu shields gameplay while its preferences remain immediately usable',()=>{
  const {game}=session(37);try{
    const before=states(game),revision=game.getState().packing.revision;
    game.action('menu');for(const action of ['turn-cabin:0','hold:0','hint','undo','level:1','packing-page-next'])game.action(action);
    assert.deepEqual(states(game),before);assert.equal(game.getState().packing.revision,revision);assert.equal(game.getState().modal,'menu');
    game.action('music');assert.equal(game.getState().audio.music,false);assert.equal(game.getState().modal,'menu');
    game.action('restart-confirm');assert.equal(game.getState().modal,'restart-confirm');game.action('packing-restart-cancel');assert.equal(game.getState().modal,'menu');
    assert.deepEqual(states(game),before);assert.equal(game.getState().packing.revision,revision);
    game.keyDown({key:'Escape'});assert.equal(game.getState().modal,null);
  }finally{game.destroy();}
});

test('cabin inspection preserves the entire attempt, page, selection and held cabin without saving',()=>{
  const h=session(37),{game,storage}=h;try{
    game.action('hold:0');assert.equal(game.getState().heldCabin,0);
    game.action('packing-page-next');assert.equal(game.getState().packing.page,1);
    game.action('select:F');game.action('rotate');
    const before=structuredClone(h.ui.save),selected=game.getState().selected,revision=game.getState().packing.revision,writes=storage.writes.length;
    assert(game.getState().undoCount>0);
    for(const close of ['packing-inspect-close','close','Escape']){
      game.action('packing-inspect');game.action('packing-inspect');h.paint();
      assert.equal(game.getState().modal,'packing-inspect');assert.equal(game.getState().mode,'play');
      for(const command of ['rotate','undo','turn-cabin:1','hold:0','select:C','packing-page-prev','hint','hint-next','teaching-collapse','menu','settings','restart','home','chapter','continue','level:1','retry-save'])game.action(command);
      for(const key of ['r','z','c','ArrowLeft','Enter'])game.keyDown({key,onCanvas:true});
      const piece=game.getState().pieces.find(p=>p.id==='F'),point=dragPoint(piece);
      game.pointerDown({id:30,point});game.pointerMove({id:30,point:{x:point.x+30,y:point.y-60}});game.pointerUp({id:30,point});
      assert.equal(game.getState().modal,'packing-inspect');assert.equal(game.getState().drag,null);
      if(close==='Escape')game.keyDown({key:'Escape'});else game.action(close);
      assert.equal(game.getState().mode,'play');assert.equal(game.getState().modal,null);
      assert.deepEqual(h.ui.save,before);assert.equal(game.getState().selected,selected);
      assert.equal(game.getState().packing.revision,revision);assert.equal(storage.writes.length,writes);
    }
  }finally{game.destroy();}
});

test('inspection cancels an uncommitted drag and ignores its late release',()=>{
  const h=session(),{game,storage}=h;try{
    const piece=game.getState().pieces.find(p=>p.id==='A'),board=game.getState().level.geometry,point={x:board.x+board.u*.5,y:board.y+board.u*.5};
    game.pointerDown({id:9,point:dragPoint(piece)});game.pointerMove({id:9,point});
    assert(game.getState().drag);assert(game.getState().preview.valid);
    const before=structuredClone(h.ui.save),writes=storage.writes.length;
    game.action('packing-inspect');assert.equal(game.getState().drag,null);assert.equal(game.getState().preview,null);
    assert.equal(game.getState().selected,'A');game.pointerUp({id:9,point});game.action('packing-inspect-close');game.pointerUp({id:9,point});
    assert.deepEqual(h.ui.save,before);assert.equal(storage.writes.length,writes);assert.equal(game.getState().undoCount,0);
    assert.equal(game.getState().selected,'A');
  }finally{game.destroy();}
});

test('inspection cancels a cabin press preview, but does not interrupt a committed cabin turn',()=>{
  const h=session(36),{game}=h;try{
    const button=game.getButtons().find(b=>b.action==='turn-cabin:0'),point={x:button.x+button.w/2,y:button.y+button.h/2};
    assert(game.controlDown({id:7,point}));assert(game.getState().packing.cabinPreview);
    const before=structuredClone(h.ui.save);
    game.action('packing-inspect');assert.equal(game.getState().packing.cabinPreview,null);
    assert.equal(game.controlDown({id:8,point}),false);game.controlUp({id:7,point});
    game.action('packing-inspect-close');game.controlUp({id:7,point});assert.deepEqual(h.ui.save,before);
    game.action('turn-cabin:0');assert(game.getState().cabinMotion);
    const turns=structuredClone(h.ui.save);game.action('packing-inspect');assert.equal(game.getState().modal,null);
    assert.deepEqual(h.ui.save,turns);assert(game.getState().cabinMotion);
    game.advanceTime(600);game.action('packing-inspect');assert.equal(game.getState().modal,'packing-inspect');
  }finally{game.destroy();}
});

test('inspection cancels pending help without consuming assistance and retains revealed help',async()=>{
  const h=session(2),{game,storage}=h;try{
    thirdLayer(game);assert(game.getState().packing.guidance.loading);
    const writes=storage.writes.length;
    game.action('packing-inspect');await later();game.action('packing-inspect-close');
    assert.equal(game.getState().assisted,false);assert.equal(game.getState().hintUsed,false);assert.equal(storage.writes.length,writes);
    game.action('hint-next');await hintSettled(game);assert.equal(game.getState().assisted,true);
    const before=structuredClone(h.ui.save),guidance=game.getState().packing.guidance;
    game.action('packing-inspect');game.action('packing-inspect-close');
    assert.deepEqual(h.ui.save,before);assert.deepEqual(game.getState().packing.guidance,guidance);
  }finally{game.destroy();}
});

test('inspection cannot open through another modal or after automatic completion',()=>{
  const {game}=session();try{
    game.action('menu');game.action('packing-inspect');assert.equal(game.getState().modal,'menu');
    game.action('packing-inspect-close');assert.equal(game.getState().modal,'menu');game.action('close');
    place(game,'A',{x:0,y:0,r:0});place(game,'B',{x:0,y:1,r:0});assert.equal(game.getState().mode,'launch');
    game.action('packing-inspect');assert.equal(game.getState().modal,null);assert.equal(game.getState().mode,'launch');
  }finally{game.destroy();}
});

test('cabin press previews before release, commits exactly once, and cancellation leaves no history',()=>{
  for(const cancel of [null,'move-out','pointercancel','lostcapture','menu','suspend','background']){
    const h=session(36),{game}=h;try{
      const button=game.getButtons().find(b=>b.action==='turn-cabin:0'),point={x:button.x+button.w/2,y:button.y+button.h/2};
      const before=states(game);assert(game.controlDown({id:7,point}));assert(game.getState().packing.cabinPreview.allowed);assert.deepEqual(states(game),before);assert.equal(game.getState().undoCount,0);
      if(cancel==='move-out')game.controlMove({id:7,point:{x:0,y:0}});
      if(cancel==='pointercancel')game.pointerCancel(7);
      if(cancel==='lostcapture')game.lostCapture(7);
      if(cancel==='menu')game.action('menu');
      if(cancel==='suspend')game.suspend();
      if(cancel==='background')game.setHidden(true);
      game.controlUp({id:7,point});game.controlUp({id:7,point});
      assert.equal(game.getState().packing.cabinPreview,null);
      assert.equal(game.getState().undoCount,cancel?0:1,cancel??'commit');assert.deepEqual(game.getState().cabin.turns,cancel?[0,0]:[1,3]);
    }finally{game.destroy();}
  }
});

test('a second pointer on canvas cancels a held cabin preview immediately',()=>{
  const {game}=session(36);try{
    const button=game.getButtons().find(b=>b.action==='turn-cabin:0'),point={x:button.x+button.w/2,y:button.y+button.h/2};
    game.controlDown({id:1,point});assert(game.getState().packing.cabinPreview);
    game.pointerDown({id:2,point:{x:0,y:0},touch:true});
    assert.equal(game.getState().packing.cabinPreview,null);
    game.controlUp({id:1,point});assert.deepEqual(game.getState().cabin.turns,[0,0]);assert.equal(game.getState().undoCount,0);
  }finally{game.destroy();}
});

test('completion waits for confirmed saving; retry, duplicate skip and background never award twice',()=>{
  const h=session(),{game,storage,sounds}=h;try{
    place(game,'A',{x:0,y:0,r:0});storage.fail('readback');place(game,'B',{x:0,y:1,r:0});let state=game.getState();
    assert.equal(state.mode,'play');assert.equal(state.packing.savingCompletion,true);assert.equal(state.progress.cleared.includes(1),false);assert(state.saveWarning);assert.equal(sounds.filter(s=>s==='win').length,0);
    game.action('result');assert.equal(game.getState().packing.savingCompletion,true);
    game.action('retry-save');state=game.getState();assert.equal(state.mode,'launch');assert.equal(state.packing.savingCompletion,false);assert.deepEqual(state.progress.cleared,[1]);assert.equal(sounds.filter(s=>s==='win').length,1);
    game.action('retry-save');game.setHidden(true);game.setHidden(false);game.action('result');game.action('result');game.advanceTime(6000);
    assert.deepEqual(game.getState().progress.cleared,[1]);assert.equal(sounds.filter(s=>s==='win').length,1);
    const persisted=JSON.parse(storage.map.get(PACKING_SAVE_KEY));assert.deepEqual(persisted.packing.slowIndependent,{1:true});assert.equal(persisted.current.levelId,2);
  }finally{game.destroy();}
});

test('P39 forecasts the exact blocked edge before the legal transfer',()=>{
  const {game}=session(39);
  try{
    game.action('hold:0');game.action('turn-cabin:1');game.advanceTime(600);
    const before=game.getState(),d=before.pieces.find(p=>p.id==='D'),b=before.level.geometry;
    const [cx,cy]=d.cells[0],to={x:b.x+(5+cx+.5)*b.u,y:b.y+(1+cy+.75)*b.u};
    const from=dragPoint(d);
    game.pointerDown({id:1,point:from,touch:true});
    for(let i=1;i<=8;i++)game.pointerMove({id:1,point:{x:from.x+(to.x-from.x)*i/8,y:from.y+(to.y-from.y)*i/8}});
    game.advanceTime(0);
    const held=game.getState();
    assert.equal(held.preview.valid,true);
    assert.deepEqual(held.preview.pose,{x:5,y:1,r:3});
    assert.deepEqual(held.preview.feedback?.boundaries,[{axis:'y',value:2,from:6,to:7}]);
    assert(held.packingMetrics.texts.some(t=>t.lines.join('').includes('可登船')));
    assert.equal(held.undoCount,before.undoCount);
    game.pointerUp({id:1,point:to});game.advanceTime(0);
    const after=game.getState(),button=game.getButtons().find(button=>button.id==='turn-1');
    assert.deepEqual(after.pieces.find(p=>p.id==='D').placed,held.preview.pose);
    assert.deepEqual(after.level.geometry,held.level.geometry);
    assert.equal(game.controlDown({id:2,point:{x:button.x+button.w/2,y:button.y+button.h/2}}),true);
    assert.deepEqual(game.getState().packing.cabinPreview.rejection.boundaries,held.preview.feedback.boundaries);
  }finally{game.destroy();}
});

test('P01 cold launch keeps the full checkpoint until the same result can register',()=>{
  const {game,storage}=session(),write=storage.setItem.bind(storage);
  let failRegistration=true;
  storage.setItem=(key,raw)=>{
    if(failRegistration&&key===PACKING_SAVE_KEY&&JSON.parse(raw).cleared[1])throw Error('registration unavailable');
    write(key,raw);
  };
  try{
    place(game,'A',{x:0,y:0,r:0});place(game,'B',{x:0,y:1,r:0});game.advanceTime(0);
    const full=states(game),disk=JSON.parse(storage.map.get(PACKING_SAVE_KEY));
    assert.equal(Object.keys(disk.current.placements).length,2);
    assert.equal(disk.cleared[1],undefined);
    const identity=disk.packing.pendingCompletion;
    assert(identity);
    const {game:reopened}=session(1,storage,false,{autoContinue:false});
    try{
      assert.equal(reopened.getState().mode,'home');
      assert.deepEqual(states(reopened),full);
      assert.equal(reopened.getState().packing.completion.checkpointSaved,true);
      reopened.action('chapter');assert.equal(reopened.getState().mode,'chapter');
      reopened.action('home');assert.deepEqual(states(reopened),full);
      reopened.action('continue');reopened.action('retry-save');
      assert.equal(JSON.parse(storage.map.get(PACKING_SAVE_KEY)).packing.pendingCompletion,identity);
      failRegistration=false;
      reopened.action('retry-save');reopened.action('retry-save');
      assert.equal(reopened.getState().mode,'launch');
      assert.deepEqual(reopened.getState().progress.cleared,[1]);
      const final=JSON.parse(storage.map.get(PACKING_SAVE_KEY));
      assert.equal(final.pendingResult.completionId,identity);
      assert.equal(final.packing.pendingCompletion,undefined);
      assert.equal(storage.writes.filter(({value})=>JSON.parse(value).pendingResult?.completionId===identity).length,1);
    }finally{reopened.destroy();}
  }finally{game.destroy();}
});

test('switching from a saved full board replaces it only after a confirmed write',()=>{
  const storage=storageFor(2),{game}=session(2,storage),write=storage.setItem.bind(storage);
  let failSwitch=false;
  storage.setItem=(key,raw)=>{
    const data=JSON.parse(raw);
    if(data.pendingResult?.completionId||failSwitch&&data.current.levelId===2)throw Error('injected write failure');
    write(key,raw);
  };
  try{
    game.action('level:1');place(game,'A',{x:0,y:0,r:0});place(game,'B',{x:0,y:1,r:0});
    const pending=storage.map.get(PACKING_SAVE_KEY);
    assert(JSON.parse(pending).packing.pendingCompletion);
    game.action('chapter');game.action('packing-save-leave');game.action('chapter');
    game.action('level:2');
    assert.equal(game.getState().modal,'packing-switch');
    assert.equal(game.getState().mode,'chapter');
    game.action('close');
    assert.equal(game.getState().modal,null);
    assert.equal(storage.map.get(PACKING_SAVE_KEY),pending);

    game.action('level:2');failSwitch=true;game.action('packing-switch-confirm');
    assert.equal(game.getState().packing.switch.failed,true);
    assert.equal(storage.map.get(PACKING_SAVE_KEY),pending);
    const {game:reopened}=session(1,storage,false,{autoContinue:false});
    try{
      assert.equal(reopened.getState().level.id,1);
      assert(reopened.getState().pieces.every(p=>p.placed));
      assert(reopened.getState().packing.completion.checkpointSaved);
    }finally{reopened.destroy();}

    game.action('close');
    assert.equal(game.getState().modal,null);
    assert.equal(storage.map.get(PACKING_SAVE_KEY),pending);
    failSwitch=false;game.action('level:2');game.action('packing-switch-confirm');game.action('packing-switch-confirm');
    assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,2);
    const saved=JSON.parse(storage.map.get(PACKING_SAVE_KEY));
    assert.equal(saved.current.levelId,2);
    assert.equal(saved.packing.pendingCompletion,undefined);
    assert.equal(saved.pendingResult,null);
    assert.deepEqual(saved.cleared,{1:true});
  }finally{game.destroy();}
});

for(const writeWon of ['registration','replacement'])test(`uncertain ${writeWon} readback respects the committed write`,()=>{
  const storage=storageFor(3),{game}=session(3,storage),write=storage.setItem.bind(storage);
  storage.setItem=(key,raw)=>{
    const data=JSON.parse(raw);
    if(data.pendingResult?.completionId){
      if(writeWon==='replacement')throw Error('registration unavailable');
      storage.fail('readback');
    }
    if(writeWon==='replacement'&&data.current.levelId===2)storage.fail('readback');
    write(key,raw);
  };
  try{
    game.action('level:1');place(game,'A',{x:0,y:0,r:0});place(game,'B',{x:0,y:1,r:0});
    game.action('chapter');game.action('packing-save-leave');game.action('chapter');
    game.action(writeWon==='registration'?'level:3':'level:2');
    assert.equal(game.getState().modal,'packing-switch');
    game.action('packing-switch-confirm');
    if(writeWon==='registration'){
      assert.equal(game.getState().mode,'chapter');
      assert.equal(JSON.parse(storage.map.get(PACKING_SAVE_KEY)).current.levelId,2);
      assert.equal(storage.writes.filter(({value})=>JSON.parse(value).pendingResult?.completionId).length,1);
    }else{
      assert(game.getState().packing.switch.failed);
      const confirmed=storage.map.get(PACKING_SAVE_KEY);
      game.action('close');
      assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,2);
      assert.equal(storage.map.get(PACKING_SAVE_KEY),confirmed);
    }
  }finally{game.destroy();}
});

test('a short input error expiring cannot clear the independent save failure warning',()=>{
  const {game,storage}=session();try{
    storage.fail('write');place(game,'A',{x:0,y:0,r:0});assert(game.getState().saveWarning);
    const p=game.getState().pieces.find(p=>p.id==='B'),outside={x:-100,y:30};game.pointerDown({id:1,point:dragPoint(p)});game.pointerMove({id:1,point:outside});game.pointerUp({id:1,point:outside});
    assert(game.getState().notice);game.advanceTime(4000);assert.equal(game.getState().notice,null);assert(game.getState().saveWarning);
    game.action('retry-save');assert.equal(game.getState().saveWarning,'');
  }finally{game.destroy();}
});

test('reload after an uncertain completion readback uses the committed result once',()=>{
  const h=session(),{game,storage}=h,write=storage.setItem.bind(storage);try{
    place(game,'A',{x:0,y:0,r:0});
    storage.setItem=(key,value)=>{if(JSON.parse(value).pendingResult)storage.fail('readback');write(key,value);};
    place(game,'B',{x:0,y:1,r:0});assert(game.getState().packing.savingCompletion);
    const restored=session(1,storage);try{
      assert.equal(restored.game.getState().level.id,2);assert.deepEqual(restored.game.getState().progress.cleared,[1]);
      assert.deepEqual(JSON.parse(storage.map.get(PACKING_SAVE_KEY)).packing.slowIndependent,{1:true});
      restored.game.setHidden(true);restored.game.setHidden(false);restored.game.action('result');assert.deepEqual(restored.game.getState().progress.cleared,[1]);
    }finally{restored.game.destroy();}
  }finally{game.destroy();}
});

test('a completed puzzle with permanently blocked storage keeps a usable return exit',()=>{
  const storage=storageFor(1);storage.map.set(PACKING_SAVE_KEY,'{unreadable');
  const {game}=session(1,storage);try{
    place(game,'A',{x:0,y:0,r:0});place(game,'B',{x:0,y:1,r:0});assert(game.getState().packing.savingCompletion);
    game.action('chapter');assert.equal(game.getState().modal,'packing-save-exit');
    game.action('packing-save-leave');assert.equal(game.getState().mode,'home');
    assert.equal(game.getState().progress.cleared.includes(1),false);assert.equal(storage.map.get(PACKING_SAVE_KEY),'{unreadable');
    const full=states(game);game.action('continue');assert.equal(game.getState().mode,'play');assert.deepEqual(states(game),full);assert(game.getState().packing.savingCompletion);
    game.action('chapter');game.action('packing-save-leave');game.action('continue');assert.deepEqual(states(game),full);assert(game.getState().packing.savingCompletion);
  }finally{game.destroy();}
});

test('saving recovers while away without taking over that page; continue presents the same completed puzzle',()=>{
  const h=session(),{game,storage,sounds}=h,set=storage.setItem.bind(storage);let writable=false;
  try{
    place(game,'A',{x:0,y:0,r:0});storage.setItem=(...args)=>{if(!writable)throw Error('full');return set(...args);};
    place(game,'B',{x:0,y:1,r:0});assert(game.getState().packing.savingCompletion);const full=states(game);
    game.action('chapter');game.action('packing-save-leave');assert.equal(game.getState().mode,'home');assert.deepEqual(states(game),full);assert.equal(sounds.filter(s=>s==='win').length,0);
    game.setHidden(true);writable=true;game.setHidden(false);h.paint();
    assert.equal(game.getState().mode,'home');assert.equal(game.getState().saveWarning,'');assert.equal(continuationLevel(h.ui.save,catalog),1);
    assert.equal(sounds.filter(s=>s==='win').length,0);assert.equal(JSON.parse(storage.map.get(PACKING_SAVE_KEY)).packing.awaitingCompletion,undefined);
    game.action('continue');assert.equal(game.getState().mode,'launch');assert.deepEqual(states(game),full);assert.equal(sounds.filter(s=>s==='win').length,1);
    game.action('result');assert.equal(game.getState().level.id,2);assert.deepEqual(game.getState().progress.cleared,[1]);
  }finally{game.destroy();}
});

test('an already cleared replay waiting for saving continues its own source instead of the next unlocked puzzle',()=>{
  const h=session(2),{game,storage}=h,set=storage.setItem.bind(storage);let writable=false;
  try{
    game.action('level:1');place(game,'A',{x:0,y:0,r:0});storage.setItem=(...args)=>{if(!writable)throw Error('full');return set(...args);};
    place(game,'B',{x:0,y:1,r:0});assert(game.getState().packing.savingCompletion);game.action('chapter');game.action('packing-save-leave');h.paint();
    assert.equal(game.getState().mode,'home');assert.equal(continuationLevel(h.ui.save,catalog),1);assert.equal(game.getState().packing.context.sourceNo,1);
    game.action('continue');assert.equal(game.getState().level.id,1);assert.equal(game.getState().mode,'play');assert(game.getState().pieces.every(p=>p.placed));
    game.action('chapter');game.action('packing-save-leave');writable=true;game.setHidden(true);game.setHidden(false);h.paint();
    assert.equal(game.getState().mode,'home');assert.equal(continuationLevel(h.ui.save,catalog),1);
    game.action('continue');assert.equal(game.getState().mode,'launch');assert.equal(game.getState().level.id,1);
    game.action('result');assert.deepEqual(game.getState().progress.cleared,[1]);assert.equal(game.getState().level.id,2);
  }finally{game.destroy();}
});

test('the six previous challenge puzzles run without countdown or failure limits',()=>{
  for(const id of [7,11,17,22,26,29]){
    const {game}=session(id);try{
      assert.equal(game.getState().challenge,null);game.action('select:A');for(let n=0;n<20;n++)game.action('rotate');
      for(let n=0;n<4;n++)game.advanceTime(60000);
      assert.equal(game.getState().mode,'play');assert.equal(game.getState().challenge,null);assert.notEqual(game.getState().modal,'challenge-failed');
    }finally{game.destroy();}
  }
});
