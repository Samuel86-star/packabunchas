import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {harness,createFixture,click,dragPiece,touchPoint,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';

const {PRODUCTION_CAMPAIGN}=requireFromTest(path.join(root,'dist/production-campaign.js'));
const {newAttempt,move}=requireFromTest(path.join(root,'dist/core.js'));
const candidates=JSON.parse(readFileSync(new URL('../../../docs/secondary-development/levels-31-40/candidates.json',import.meta.url))).candidates;
const normalized=pose=>pose&&({x:Object.is(pose.x,-0)?0:pose.x,y:Object.is(pose.y,-0)?0:pose.y,r:pose.r});

function tapPiece(h,game,piece){
 const [x,y]=piece.cells[0],point={x:piece.view.x+(x+.5)*piece.view.u,y:piece.view.y+(y+.5)*piece.view.u};
 touchPoint(h,game,'TouchStart',point);touchPoint(h,game,'TouchEnd',point);h.flushFrame();
}

function dragStep(h,game,step){
 let state=game.getState(),piece=state.pieces.find(p=>p.id===step.id);
 if(step.type==='place'&&!piece.heavy&&piece.rotation!==step.pose.r){
  tapPiece(h,game,piece);
  for(let n=0;n<4&&game.getState().pieces.find(p=>p.id===step.id).rotation!==step.pose.r;n++)click(h,game,'rotate');
  state=game.getState();piece=state.pieces.find(p=>p.id===step.id);
 }
 assert.equal(piece.rotation,step.type==='place'?step.pose.r:piece.rotation,`${step.id} rotation`);
 if(step.type==='place'){
  const preview=dragPiece(h,game,step.id,step.pose,{advanceMs:0,cellIndex:piece.cells.length-1,fraction:.7});assert.equal(preview?.valid,true,`L${state.level.id} ${step.id}`);assert.deepEqual(normalized(preview.pose),step.pose);assert.deepEqual(normalized(game.getState().pieces.find(p=>p.id===step.id).placed),step.pose,`L${state.level.id} immediate ${step.id}`);game.advanceTime(400);
  const after=game.getState();if(after.mode==='play')assert.deepEqual(normalized(after.pieces.find(p=>p.id===step.id).placed),step.pose,`L${state.level.id} place ${step.id}`);else assert.equal(after.mode,'launch');return;
 }
 const [cx,cy]=piece.cells.at(-1),start={x:piece.view.x+(cx+.7)*piece.view.u,y:piece.view.y+(cy+.7)*piece.view.u};
 const end={x:state.tray.interior.x+state.tray.interior.w/2,y:state.tray.interior.y+state.tray.interior.h/2};
 touchPoint(h,game,'TouchStart',start);touchPoint(h,game,'TouchMove',{x:(start.x+end.x)/2,y:(start.y+end.y)/2});touchPoint(h,game,'TouchMove',end);
 touchPoint(h,game,'TouchEnd',end);game.advanceTime(400);
 assert.equal(game.getState().pieces.find(p=>p.id===step.id).placed,null,`L${state.level.id} remove ${step.id}`);
}

function runStep(h,game,step){
 if(step.type==='place'||step.type==='remove')dragStep(h,game,step);
 else{click(h,game,step.button??(step.type==='hold'?`hold-${step.index}`:step.index?'turn-cabin-1':'turn-cabin'));game.advanceTime(600);}
}

test('native touch completes levels 31-40 through both reference and hint routes',()=>{
 for(const useHints of [false,true]){
  const level31=PRODUCTION_CAMPAIGN.levels[30],save=saveForLevel(level31);save.reducedMotion=false;const seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),{h,game}=createFixture({seed});click(h,game,'home-continue');
  for(const candidate of candidates){
   assert.equal(game.getState().level.id,candidate.id);let index=0;
   while(game.getState().mode==='play'&&index<40){
    let step=candidate.referenceSteps[index];
    if(useHints){click(h,game,'hint');step=game.getState().hint;assert.equal(step?.status,'ready',`L${candidate.id} hint ${index}`);}
    runStep(h,game,step);index++;
   }
   assert.equal(game.getState().mode,'launch',`L${candidate.id} departure`);assert.equal(game.getState().assisted,useHints);game.advanceTime(2000);
  }
  assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().journey.chapterId,4);assert.equal(game.getState().progress.cleared.length,40);
  const saved=JSON.parse(seed.get(SAVE_KEY));assert.equal(Object.keys(saved.cleared).length,40);assert.equal(saved.current,null);game.destroy();
 }
});

test('a completed 30-level ledger remains intact and starts the new chapter at 31',()=>{
 const level31=PRODUCTION_CAMPAIGN.levels[30],save=saveForLevel(level31);save.current=null;
 const before={...save.cleared},seed=new Map([[SAVE_KEY,JSON.stringify(save)]]),{h,game}=createFixture({seed});assert.equal(game.getState().mode,'home');
 assert.equal(game.getState().buttons.find(button=>button.id==='home-continue').label,'继续第 31 关');click(h,game,'home-continue');
 assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,31);assert.deepEqual(JSON.parse(seed.get(SAVE_KEY)).cleared,before);game.destroy();
});

// Exercise the native corner overlap, not just controller actions.
test('a crew drag through a cabin corner rotates no cabin and returns the crew to the tray',()=>{
 const level=PRODUCTION_CAMPAIGN.levels[34],save=saveForLevel(level);save.current=newAttempt(level);
 // D is an ordinary straight partner; its placement covers the left top corner.
 assert(move(level,save.current,'D',{x:0,y:0,r:0}));
 const {h,game}=createFixture({seed:new Map([[SAVE_KEY,JSON.stringify(save)]])});click(h,game,'home-continue');
 const before=game.getState(),b=before.level.geometry,start={x:b.x+5,y:b.y+5},t=before.tray.interior,end={x:t.x+t.w/2,y:t.y+t.h/2};
 touchPoint(h,game,'TouchStart',start);touchPoint(h,game,'TouchMove',{x:start.x+30,y:start.y+30});touchPoint(h,game,'TouchMove',end);touchPoint(h,game,'TouchEnd',end);game.advanceTime(0);
 assert.equal(game.getState().pieces.find(p=>p.id==='D').placed,null);assert.deepEqual(game.getState().cabin.turns,before.cabin.turns);game.destroy();
});

test('subpackage failure can retry without changing progress; a late completion cannot revive a destroyed game',()=>{
 const h=harness(),requests=[];h.wx.loadSubpackage=request=>requests.push(request);
 const make=()=>requireFromTest(path.join(root,'runtime.js')).createWechatGame({wx:h.wx,canvas:h.canvas,requestFrame:h.requestFrame,cancelFrame:h.cancelFrame,now:h.now,setTimer:h.setTimer,clearTimer:h.clearTimer});
 const game=make();h.flushFrame();assert.equal(requests.length,1);requests[0].fail();h.flushFrame();assert.equal(game.getState().art.hull,'failed');
 const before=game.getState().pieces;click(h,game,'menu');click(h,game,'modal-retry-art');assert.equal(requests.length,2);requests[1].success();
 for(const image of h.images)image.onload?.();h.flushFrame();assert.equal(game.getState().art.hull,'ready');assert.deepEqual(game.getState().pieces,before);
 game.destroy();for(const image of h.images){assert.equal(image.onload,null);assert.equal(image.onerror,null);}
 const other=harness(),pending=[];other.wx.loadSubpackage=request=>pending.push(request);
 const second=requireFromTest(path.join(root,'runtime.js')).createWechatGame({wx:other.wx,canvas:other.canvas,requestFrame:other.requestFrame,cancelFrame:other.cancelFrame,now:other.now});
 second.destroy();const count=other.images.length;pending[0].success();assert.equal(other.images.length,count);assert.equal(other.frames.size,0);
});
