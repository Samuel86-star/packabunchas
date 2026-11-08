import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../controller.js';
import {PRODUCTION_CAMPAIGN as production} from '../production-campaign.js';
import {SEAT_PROTOTYPES} from '../seat-prototype-data.js';
import {newAttempt,solve,seatGoalsSatisfied} from '../core.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {layout} from '../render.js';
import {linkedLayout} from '../linked-ui.js';
function session(level,allowed=true,hint=production.hint,getLayout=layout){
 const seed=freshSave(production);seed.current=newAttempt(production.levels[4]);seed.reducedMotion=true;for(let id=1;id<5;id++)seed.cleared[id]=true;
 const raw=JSON.stringify(seed),data=new Map([[SAVE_KEY,raw]]),catalog={...production,previewLevels:[level],previewStart:level.id,hint};
 const game=createGame({catalog,storage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},renderer:{getLayout,draw:()=>[],resize(){}},platform:{previewAllowed:allowed,now:()=>0,requestFrame:()=>1,cancelFrame(){},setTimer:()=>1,clearTimer(){}}});
 return {game,data,raw};
}
function gesture(game,id,pose){
 const s=game.getState(),p=s.pieces.find(p=>p.id===id),[cx,cy]=p.cells[0],b=s.level.geometry;
 const from={x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u};
 const to=pose?{x:b.x+(pose.x+.5)*b.u,y:b.y+(pose.y+.5)*b.u}:{x:p.tray.x+p.tray.w/2,y:p.tray.y+p.tray.h/2};
 game.pointerDown({id:1,point:from});game.pointerMove({id:1,point:to});game.pointerUp({id:1,point:to});
}
for(const level of SEAT_PROTOTYPES)test(`L${level.id}: repeatable visible hints complete preview without altering formal save`,()=>{
 const {game,data,raw}=session(level);try{
  assert.equal(game.getState().level.id,level.id);assert(game.getState().previewing);
  const seen=new Set();
  for(let n=0;n<30&&game.getState().mode==='play';n++){
   game.action('hint');const s=game.getState(),h=s.hint;assert.equal(h?.status,'ready');assert.equal(s.modal,null);
   const signature=JSON.stringify(s.pieces.map(p=>[p.id,p.placed,p.rotation]));assert(!seen.has(signature));seen.add(signature);
   if(h.type==='turn')game.action('turn-cabin:'+h.index);
   else if(h.type==='remove')gesture(game,h.id,null);
   else gesture(game,h.id,h.pose);
   assert.equal(game.getState().hint,null,'committed action clears the stale repeatable hint');
  }
  assert.equal(game.getState().mode,'launch');game.advanceTime(10000);assert.equal(game.getState().mode,'preview-complete');
  game.action('preview-exit');assert.equal(game.getState().mode,'home');assert.equal(game.getState().level.id,5);assert.equal(data.get(SAVE_KEY),raw);
 }finally{game.destroy();}
});
test('release cannot enter unpublished recipes even with a configured previewStart',()=>{
 const {game,data,raw}=session(SEAT_PROTOTYPES[0],false);try{game.action('preview-level:62');assert.equal(game.getState().level.id,5);assert(!game.getState().previewing);assert.equal(data.get(SAVE_KEY),raw);}finally{game.destroy();}
});
test('hint timeout leaves the current attempt unassisted and formal save untouched',()=>{
 const {game,data,raw}=session(SEAT_PROTOTYPES[0],true,()=>({status:'timeout'}));try{const before=game.getState().pieces;game.action('hint');const s=game.getState();assert.equal(s.assisted,false);assert.equal(s.hintUsed,false);assert.equal(s.hint,null);assert.deepEqual(s.pieces,before);assert.equal(data.get(SAVE_KEY),raw);}finally{game.destroy();}
});
test('a geometrically full wrong-seat preview stays playable and offers recovery',()=>{
 const base=SEAT_PROTOTYPES[0],free={...base,seatGoals:[]};let wrong;
 for(let r=0;r<4&&!wrong;r++)for(let y=0;y<3&&!wrong;y++)for(let x=0;x<4&&!wrong;x++){
  const result=solve(free,{A:{x,y,r}});if(result.status==='solved'&&!seatGoalsSatisfied(base,result.solution))wrong=result.solution;
 }
 assert(wrong);const level={...base,initialPlacements:wrong,pieces:base.pieces.map(p=>({...p,initialRotation:wrong[p.id].r}))};
 const {game,data,raw}=session(level);try{assert.equal(game.getState().mode,'play');assert(!game.getState().level.seatSatisfied);game.action('hint');assert.equal(game.getState().hint.type,'remove');assert.equal(data.get(SAVE_KEY),raw);gesture(game,game.getState().hint.id,null);game.action('undo');assert.equal(game.getState().mode,'play');assert.equal(game.getState().pieces.filter(p=>p.placed).length,3);game.action('menu');game.action('restart-confirm');game.action('restart');assert.equal(game.getState().mode,'play');assert.equal(data.get(SAVE_KEY),raw);}finally{game.destroy();}
});

for(const [width,height] of [[390,844],[320,568]])for(const touch of [false,true])test(`L62 ${width}px ${touch?'touch':'mouse'}: outline snap survives pointer crossing the old drop-zone boundary`,()=>{
 const v={scale:width/390,logicalHeight:height/(width/390),journal:true};
 const {game}=session(SEAT_PROTOTYPES[0],true,production.hint,(l,a)=>linkedLayout(l,a,v));
 try{
  const s=game.getState(),p=s.pieces.find(p=>p.id==='A'),b=s.level.geometry;
  // Grab the bottom cell near its edge, then let the silhouette snap locally.
  const from={x:p.view.x+1.5*p.view.u,y:p.view.y+2.85*p.view.u};
  const lift=touch?Math.min(24,b.u*.25):0;
  const point=offset=>({x:b.x+1.5*b.u,y:b.y+(2.85+offset)*b.u+lift});
  game.pointerDown({id:1,point:from,touch});
  game.pointerMove({id:1,point:point(.3)});
  assert.equal(game.getState().preview?.valid,true,'first show a valid aligned outline');
  game.pointerMove({id:1,point:point(.6)});
  assert.equal(game.getState().preview?.valid,true,'shape is still within local snap tolerance');
  assert.deepEqual(game.getState().preview.pose,{x:0,y:0,r:1});
  game.pointerUp({id:1,point:point(.6)});
  assert.deepEqual(game.getState().pieces.find(p=>p.id==='A').placed,{x:0,y:0,r:1});
  assert.equal(game.getState().undoCount,1,'one release commits once');
 }finally{game.destroy();}
});
for(const end of ['withdraw','cancel'])test(`L62 aligned outline does not commit after ${end}`,()=>{
 const {game}=session(SEAT_PROTOTYPES[0]);
 try{
  const s=game.getState(),p=s.pieces[0],b=s.level.geometry,[cx,cy]=p.cells[0];
  game.pointerDown({id:1,point:{x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u}});
  let to={x:b.x+(cx+.5)*b.u,y:b.y+(cy+.5)*b.u};
  game.pointerMove({id:1,point:to});assert(game.getState().preview.valid);
  if(end==='cancel')game.pointerCancel(1);
  else{to={...to,x:to.x+b.w*2};game.pointerMove({id:1,point:to});assert.equal(game.getState().preview?.valid,false);}
  game.pointerUp({id:1,point:to});
  assert.equal(game.getState().pieces[0].placed,null);assert.equal(game.getState().undoCount,0);
 }finally{game.destroy();}
});

function alignedRelease({last=false,touch=false}={}){
 const base=SEAT_PROTOTYPES[0],level=last?{...base,initialPlacements:{A:{x:0,y:0,r:0},B:{x:1,y:0,r:0}},pieces:base.pieces.map(p=>({...p,initialRotation:p.id==='C'?2:0}))}:base;
 const result=session(level),{game}=result,s=game.getState(),id=last?'C':'A',p=s.pieces.find(p=>p.id===id),[cx,cy]=p.cells[0],b=s.level.geometry;
 const pose=last?{x:0,y:2,r:2}:{x:0,y:0,r:1};
 const from={x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u};
 const to={x:b.x+(pose.x+cx+.5)*b.u,y:b.y+(pose.y+cy+.5)*b.u+(touch?Math.min(24,b.u*.25):0)};
 game.pointerDown({id:1,point:from,touch});game.pointerMove({id:1,point:to});assert(game.getState().preview.valid);
 return {...result,id,to,pose};
}
for(const last of [false,true])test(`released mouse capture before pointerup commits ${last?'the final partner':'one partner'} exactly once`,()=>{
 const {game,id,to,pose,data,raw}=alignedRelease({last});
 try{
  // User trace: valid preview -> lostcapture(buttons=0) -> pointerup 13ms later.
  game.lostCapture(1,{buttons:0,point:to});
  assert.deepEqual(game.getState().pieces.find(p=>p.id===id).placed,pose);
  game.advanceTime(13);game.pointerUp({id:1,point:to});game.mouseUp(to);game.lostCapture(1,{buttons:0,point:to});
  assert.equal(game.getState().undoCount,1,'late duplicate release events must not commit twice');
  assert.equal(game.getState().mode,last?'launch':'play');assert.equal(data.get(SAVE_KEY),raw);
 }finally{game.destroy();}
});
for(const reason of ['held','unknown','touch','cancel','hidden','resize'])test(`capture loss preserves cancellation for ${reason}`,()=>{
 const {game,id,to}=alignedRelease({touch:reason==='touch'});
 try{
  if(reason==='cancel')game.pointerCancel(1);
  if(reason==='hidden')game.setHidden(true);
  if(reason==='resize')game.resize();
  game.lostCapture(1,reason==='unknown'?undefined:{buttons:reason==='held'?1:0,point:to});
  game.pointerUp({id:1,point:to});game.mouseUp(to);
  assert.equal(game.getState().pieces.find(p=>p.id===id).placed,null);assert.equal(game.getState().undoCount,0);
 }finally{game.destroy();}
});
