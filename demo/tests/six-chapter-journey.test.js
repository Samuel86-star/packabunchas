import test from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {createGame} from '../controller.js';
import {newAttempt,move,complete} from '../core.js';
import {nextLinkedHint,applyLinkedStep} from '../linked-hint.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {layout} from '../render.js';

function session(seed=freshSave(catalog),platform={}){
  const saveKey=catalog.saveKey??SAVE_KEY,data=new Map([[saveKey,JSON.stringify(seed)]]);
  let ui;
  const game=createGame({catalog,storage:{getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)},renderer:{getLayout:layout,draw:state=>(ui=state,[])},platform:{now:()=>0,requestFrame:()=>1,cancelFrame(){},setTimer:()=>1,clearTimer(){},...platform}});
  game.advanceTime(0);
  return {game,data,get ui(){return ui;}};
}

function completedThrough(end){
  const save=freshSave(catalog);
  for(let id=1;id<=end;id++)save.cleared[id]=save.independent[id]=true;
  const level=catalog.levels.find(level=>level.id===end),attempt=newAttempt(level);
  if(level.solution){attempt.placements=structuredClone(level.solution);for(const [id,pose] of Object.entries(attempt.placements))attempt.rotations[id]=pose.r;}
  else for(let guard=0;!complete(level,attempt.placements)&&guard<50;guard++)assert(applyLinkedStep(level,attempt,nextLinkedHint(level,attempt)));
  save.current=attempt;
  save.pendingResult={levelId:end,first:true,independent:true};
  return save;
}

function completePreviewLevelOne(game){
  game.action('preview-level:1');
  for(const piece of catalog.levels[0].pieces){
    const state=game.getState(),shown=state.pieces.find(p=>p.id===piece.id),pose=catalog.levels[0].solution[piece.id],board=state.level.geometry;
    const from={x:shown.view.x+shown.view.u/2,y:shown.view.y+shown.view.u/2},to={x:board.x+(pose.x+.5)*board.u,y:board.y+(pose.y+.5)*board.u};
    game.pointerDown({id:piece.id,point:from});game.pointerMove({id:piece.id,point:to});game.pointerUp({id:piece.id,point:to});
  }
}

test('the production catalog adds three postcard chapters without changing the first three',()=>{
  assert.deepEqual(catalog.chapters.slice(0,3).map(ch=>({id:ch.id,name:ch.name,start:ch.start,end:ch.end,milestones:ch.milestones,postcardArt:ch.postcardArt})),[
    {id:1,name:'薄荷星',start:1,end:12,milestones:[3,6,9,12],postcardArt:'postcard-mint'},
    {id:2,name:'回声星',start:13,end:24,milestones:[15,18,21,24],postcardArt:'postcard-echo'},
    {id:3,name:'星环星',start:25,end:30,milestones:[26,27,29,30],postcardArt:'postcard-ring'},
  ]);
  assert.deepEqual(catalog.chapters.slice(3).map(ch=>({id:ch.id,name:ch.name,location:ch.location,start:ch.start,end:ch.end,postcardAvailable:ch.postcardAvailable,postcardArt:ch.postcardArt,milestones:ch.milestones})),[
    {id:4,name:'转盘星',location:'转盘港',start:31,end:40,postcardAvailable:true,postcardArt:'postcard-turntable',milestones:[33,36,38,40]},
    {id:5,name:'双子星',location:'接力船坞',start:41,end:50,postcardAvailable:true,postcardArt:'postcard-twin',milestones:[42,45,48,50]},
    {id:6,name:'晨光星',location:'换班空间站',start:51,end:60,postcardAvailable:true,postcardArt:'postcard-dawn',milestones:[53,55,58,60]},
  ]);
  for(const ch of catalog.chapters.slice(3))assert.equal(ch.caption.length,2);
});

test('postcard rewards derive from cleared milestones for every chapter and never need a new ledger',()=>{
  const save=freshSave(catalog);save.cleared={33:true,36:true,40:true,42:true,45:true,48:true,50:true,53:true,55:true,58:true,60:true};
  assert.deepEqual(catalog.postcardProgress(save,4),{chapterId:4,milestones:[33,36,38,40],collected:[33,36,40],count:3,total:4,nextLevel:38,complete:false});
  assert.equal(catalog.postcardProgress(save,5).count,4);assert.equal(catalog.postcardProgress(save,5).complete,false,'fragments alone do not complete a chapter');
  assert.equal(catalog.postcardProgress(save,6).count,4);assert.equal(catalog.postcardProgress(save,6).nextLevel,null);
  assert.deepEqual(Object.keys(save).sort(),['schema','cleared','current','hintUsed','independent','pendingResult','reducedMotion','sound','unreadFriends'].sort());
});

test('all stars and empty postcards are browseable without replacing an ongoing rescue',()=>{
  const save=freshSave(catalog);for(let id=1;id<5;id++)save.cleared[id]=true;
  const formal=newAttempt(catalog.levels[4]);move(catalog.levels[4],formal,'A',catalog.levels[4].solution.A);save.current=formal;
  const s=session(save);try{
    s.game.action('chapter:6');assert.equal(s.game.getState().mode,'chapter');assert.equal(s.game.getState().journey.chapterId,6);
    s.game.action('postcard:6');assert.equal(s.game.getState().mode,'postcard');assert.equal(s.game.getState().journey.postcardId,6);
    s.game.action('scene-back');s.game.action('chapter:1');s.game.action('level:5');
    const state=s.game.getState();assert.equal(state.level.id,5);assert.deepEqual(state.pieces.find(p=>p.id==='A').placed,catalog.levels[4].solution.A);assert.equal(state.undoCount,1);
    s.game.action('galaxy');assert.equal(s.game.getState().mode,'galaxy');s.game.action('galaxy-return');assert.equal(s.game.getState().mode,'play');assert.equal(s.game.getState().level.id,5);
    assert.deepEqual(JSON.parse(s.data.get(SAVE_KEY)).current,formal);
  }finally{s.game.destroy();}
});

test('postcards at 30, 40 and 50 route to the next chapter while 60 completes the journey',()=>{
  for(const [end,nextChapter,nextLevel] of [[30,4,31],[40,5,41],[50,6,51]]){
    const s=session(completedThrough(end));try{
      assert.equal(s.game.getState().mode,'postcard');assert.equal(s.game.getState().journey.postcardId,end===30?3:end/10);
      s.game.action('journey-next');assert.equal(s.game.getState().mode,'travel');s.game.action('skip-travel');
      assert.equal(s.game.getState().mode,'chapter');assert.equal(s.game.getState().journey.chapterId,nextChapter);
      s.game.action('level:'+nextLevel);assert.equal(s.game.getState().mode,'play');assert.equal(s.game.getState().level.id,nextLevel);
    }finally{s.game.destroy();}
  }
  const s=session(completedThrough(60));try{
    assert.equal(s.game.getState().mode,'postcard');s.game.action('journey-next');
    assert.equal(s.game.getState().mode,'galaxy');assert.equal(s.game.getState().journey.chapterId,6);assert.equal(s.game.getState().progress.cleared.length,60);
    assert.equal(JSON.parse(s.data.get(SAVE_KEY)).pendingResult,null);
  }finally{s.game.destroy();}
});

test('galaxy and two-page album navigation return to their exact source page',()=>{
  const s=session();try{
    assert.equal(s.game.getState().previewAllowed,false);s.game.action('galaxy');
    assert.equal(s.game.getState().mode,'galaxy');assert.equal(s.game.getState().galaxyBack,'home');
    s.game.action('chapter:5');assert.equal(s.game.getState().journey.chapterId,5);
    s.game.action('galaxy');assert.equal(s.game.getState().galaxyBack,'chapter');s.game.action('galaxy-return');assert.equal(s.game.getState().mode,'chapter');
    s.game.action('album');assert.equal(s.game.getState().albumPage,0);s.game.action('album-next');assert.equal(s.game.getState().albumPage,1);
    s.game.action('album-next');assert.equal(s.game.getState().albumPage,1);s.game.action('album-prev');assert.equal(s.game.getState().albumPage,0);
    s.game.action('album-back');assert.equal(s.game.getState().mode,'chapter');
  }finally{s.game.destroy();}
});

test('developer preview is gated, isolated in memory and restores the formal attempt after completion',()=>{
  const save=freshSave(catalog);for(let id=1;id<5;id++)save.cleared[id]=true;
  const formal=newAttempt(catalog.levels[4]);move(catalog.levels[4],formal,'A',catalog.levels[4].solution.A);save.current=formal;
  const denied=session(save);try{denied.game.action('preview-level:1');assert.equal(denied.game.getState().level.id,5);assert.equal(denied.game.getState().previewing,false);}finally{denied.game.destroy();}
  const s=session(save,{previewAllowed:true});try{
    const before=structuredClone(JSON.parse(s.data.get(SAVE_KEY)));
    assert.equal(s.game.getState().previewAllowed,true);s.game.action('preview-level:1');
    assert.equal(s.game.getState().previewing,true);assert.equal(s.game.getState().level.id,1);
    s.game.action('hint');s.game.action('use-hint');assert.equal(s.game.getState().hintUsed,true);assert.deepEqual(JSON.parse(s.data.get(SAVE_KEY)),before);
    s.game.action('level:2');assert.equal(s.game.getState().level.id,2);assert.equal(s.game.getState().previewing,true);assert.deepEqual(JSON.parse(s.data.get(SAVE_KEY)),before);
    completePreviewLevelOne(s.game);assert.equal(s.game.getState().mode,'launch');assert.deepEqual(JSON.parse(s.data.get(SAVE_KEY)),before);
    s.game.advanceTime(1499);assert.equal(s.game.getState().mode,'launch');s.game.advanceTime(1);
    assert.equal(s.game.getState().mode,'preview-complete');assert.deepEqual(JSON.parse(s.data.get(SAVE_KEY)),before);
    s.game.action('preview-exit');const restored=s.game.getState();assert.equal(restored.mode,'home');assert.equal(restored.previewing,false);assert.equal(restored.level.id,5);
    assert.deepEqual(restored.pieces.find(p=>p.id==='A').placed,catalog.levels[4].solution.A);assert.equal(restored.undoCount,1);
  }finally{s.game.destroy();}
});

test('preview launch skip, background and reduced motion finish without touching formal pending results',()=>{
  for(const scenario of ['skip','background','reduced']){
    const save=completedThrough(30),s=session(save,{previewAllowed:true,...(scenario==='reduced'?{reducedMotion:true}:{})});
    try{
      assert.equal(s.game.getState().mode,'postcard');const before=structuredClone(JSON.parse(s.data.get(SAVE_KEY)));
      completePreviewLevelOne(s.game);assert.equal(s.game.getState().mode,'launch');
      if(scenario==='skip')s.game.action('result');
      else if(scenario==='background')s.game.setHidden(true);
      else s.game.advanceTime(200);
      assert.equal(s.game.getState().mode,'preview-complete',scenario);assert.deepEqual(JSON.parse(s.data.get(SAVE_KEY)),before,scenario);
      if(scenario==='background')s.game.setHidden(false);
      s.game.action('preview-exit');assert.equal(s.game.getState().mode,'postcard');assert.deepEqual(JSON.parse(s.data.get(SAVE_KEY)),before,scenario);
    }finally{s.game.destroy();}
  }
});

test('preview route has independent chapter navigation and unwinds through route to the formal page',()=>{
  const save=freshSave(catalog);for(let id=1;id<5;id++)save.cleared[id]=true;
  const formal=newAttempt(catalog.levels[4]);move(catalog.levels[4],formal,'A',catalog.levels[4].solution.A);save.current=formal;
  const denied=session(save);try{denied.game.action('preview-route');assert.equal(denied.game.getState().mode,'home');}finally{denied.game.destroy();}
  const s=session(save,{previewAllowed:true});try{
    const before=structuredClone(JSON.parse(s.data.get(SAVE_KEY)));
    s.game.action('preview-route');assert.equal(s.game.getState().mode,'preview-route');
    s.game.action('preview-chapter:6');assert.equal(s.game.getState().mode,'preview-route');assert.equal(s.game.getState().journey.chapterId,6);
    s.game.action('preview-level:60');assert.equal(s.game.getState().mode,'play');assert.equal(s.game.getState().level.id,60);assert.equal(s.game.getState().previewing,true);
    s.game.action('preview-exit');assert.equal(s.game.getState().mode,'preview-route');assert.equal(s.game.getState().journey.chapterId,6);
    s.game.action('preview-exit');const restored=s.game.getState();assert.equal(restored.mode,'home');assert.equal(restored.level.id,5);assert.deepEqual(restored.pieces.find(p=>p.id==='A').placed,catalog.levels[4].solution.A);
    assert.deepEqual(JSON.parse(s.data.get(SAVE_KEY)),before);
    s.game.action('preview-route');s.game.action('preview-chapter:6');s.game.action('chapter:2');
    assert.equal(s.game.getState().mode,'chapter');assert.equal(s.game.getState().journey.chapterId,2);assert.deepEqual(JSON.parse(s.data.get(SAVE_KEY)),before);
  }finally{s.game.destroy();}
});

test('leaving preview for another page restores formal pending settlement before navigating',()=>{
  const save=completedThrough(30),s=session(save,{previewAllowed:true});try{
    assert.equal(s.game.getState().mode,'postcard');s.game.action('preview-level:60');s.game.action('galaxy');
    assert.equal(s.game.getState().mode,'galaxy');assert.equal(s.game.getState().previewing,false);
    assert.deepEqual(JSON.parse(s.data.get(SAVE_KEY)).pendingResult,{levelId:30,first:true,independent:true,stage:'postcard'});
  }finally{s.game.destroy();}
});
