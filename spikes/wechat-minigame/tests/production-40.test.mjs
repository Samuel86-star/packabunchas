import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {harness,createFixture,click,dragPiece,touchPoint,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';

const {PRODUCTION_CAMPAIGN}=requireFromTest(path.join(root,'dist/production-campaign.js'));
const {newAttempt,move}=requireFromTest(path.join(root,'dist/core.js'));
const candidates=JSON.parse(readFileSync(new URL('../../../demo/tests/fixtures/levels-31-40.json',import.meta.url))).candidates;
import {runStep} from './linked-touch-helpers.mjs';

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
   assert.equal(game.getState().mode,'launch',`L${candidate.id} departure`);assert.equal(game.getState().assisted,useHints);
   if(candidate.id<40){game.advanceTime(4380);assert.equal(game.getState().mode,'chapter');click(h,game,'level-'+(candidate.id+1));}
   else{
    game.advanceTime(2400);assert.equal(game.getState().mode,'reward');assert.equal(game.getState().completionReward.chapterEnd,true);
    game.advanceTime(1360);assert.equal(game.getState().mode,'postcard');assert.equal(game.getState().journey.postcardId,4);game.advanceTime(720);
    click(h,game,'journey-next');assert.equal(game.getState().mode,'travel');game.advanceTime(1320);assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().journey.chapterId,5);
    click(h,game,'level-41');
   }
  }
  assert.equal(game.getState().mode,'play');assert.equal(game.getState().level.id,41);assert.equal(game.getState().journey.chapterId,5);assert.equal(game.getState().progress.cleared.length,40);
  const saved=JSON.parse(seed.get(SAVE_KEY));assert.equal(Object.keys(saved.cleared).length,40);assert.equal(saved.current.levelId,41);game.destroy();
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
 const game=make();h.flushFrame();assert.deepEqual(requests.map(request=>request.name).sort(),['journal-assets','journey-assets','linked-assets']);const journal=()=>requests.filter(request=>request.name==='journal-assets');const linked=()=>requests.filter(request=>request.name==='linked-assets'),journey=()=>requests.filter(request=>request.name==='journey-assets');linked()[0].fail();journey()[0].fail();journal()[0].fail();h.flushFrame();assert.equal(game.getState().art['linked-package'],'failed');assert.equal(game.getState().art['journal-font'],'failed');
 const before=game.getState().pieces;click(h,game,'retry-art');assert.equal(linked().length,2);assert.equal(journey().length,2);assert.equal(journal().length,2);linked()[1].success();journey()[1].success();journal()[1].success();
 for(const image of h.images)image.onload?.();h.flushFrame();assert.equal(game.getState().art['linked-package'],'ready');assert.equal(game.getState().art['journal-home-ui'],'ready');assert.deepEqual(game.getState().pieces,before);
 game.destroy();for(const image of h.images){assert.equal(image.onload,null);assert.equal(image.onerror,null);}
 const other=harness(),pending=[];other.wx.loadSubpackage=request=>pending.push(request);
 const second=requireFromTest(path.join(root,'runtime.js')).createWechatGame({wx:other.wx,canvas:other.canvas,requestFrame:other.requestFrame,cancelFrame:other.cancelFrame,now:other.now});
 second.destroy();const count=other.images.length;for(const request of pending)request.success();assert.equal(other.images.length,count);assert.equal(other.frames.size,0);
});

test('native preview is limited to develop and trial environments',()=>{
 for(const [envVersion,allowed] of [['develop',true],['trial',true],['release',false],[undefined,false]]){
  const {game}=createFixture({envVersion});assert.equal(game.getState().previewAllowed,allowed,envVersion??'missing');game.destroy();
 }
});
