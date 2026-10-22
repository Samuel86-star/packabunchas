import test from 'node:test';
import assert from 'node:assert/strict';
import {SAMPLE_CATALOG,SAMPLE_LEVELS} from '../sample-levels.js';
import {CAMPAIGN,LEVELS} from '../levels.js';
import {complete,validLayout,move,undo,newAttempt,solve,findHint,wishSatisfied,occupied} from '../core.js';
import {freshSave,settle,decodeSave,loadSave,persist,unlocked,SAVE_KEY} from '../storage.js';
import {createGame} from '../controller.js';
import {layout} from '../render.js';
import {enumerateLayouts} from './sample-helpers.mjs';

const memory=()=>{const data=new Map();return {data,getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};};
function session(storage=memory()){
  const sounds=[];
  const game=createGame({catalog:SAMPLE_CATALOG,storage,renderer:{draw:()=>[],getLayout:layout},platform:{now:()=>0,requestFrame:()=>1,cancelFrame(){},setTimer:()=>1,clearTimer(){},sound:(kind,detail)=>sounds.push({kind,detail})}});
  return {game,storage,sounds};
}
function place(game,id,pose){
  game.action('select:'+id);let state=game.getState(),p=state.pieces.find(p=>p.id===id);
  for(let i=0;p.rotation!==pose.r&&i<4;i++){game.action('rotate');p=game.getState().pieces.find(p=>p.id===id);}
  const [cx,cy]=p.cells[0],b=game.getState().level.geometry;
  const from={x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u};
  const to={x:b.x+(pose.x+cx+.5)*b.u,y:b.y+(pose.y+cy+.5)*b.u};
  game.pointerDown({id:1,point:from});game.pointerMove({id:1,point:to});game.pointerUp({id:1,point:to});
}

test('six samples preserve the release campaign and provide optional achievable wishes',()=>{
  assert.equal(LEVELS.length,30);assert.equal(CAMPAIGN.levels,LEVELS);
  assert.equal(SAMPLE_LEVELS.length,6);assert.equal(SAMPLE_LEVELS.filter(l=>l.wish).length,3);
  for(const l of SAMPLE_LEVELS){
    assert(!l.challenge);assert.equal(l.board.length,l.pieces.reduce((n,p)=>n+p.cells.length,0));
    assert(complete(l,l.solution));const layouts=enumerateLayouts(l);assert(layouts.length);
    if(l.wish){
      assert(layouts.some(s=>wishSatisfied(l,s)),'a wish can be achieved');
      assert(layouts.some(s=>!wishSatisfied(l,s)),'a wish is a real optional choice');
      assert(layouts.filter(s=>wishSatisfied(l,s)).length>=2,'more than one wish arrangement remains');
      const solved=solve(l,{},150000,{wish:true});assert.equal(solved.status,'solved');assert(wishSatisfied(l,solved.solution));
    }
  }
});

test('neighbor wishes require a shared edge and window wishes use any occupied cell',()=>{
  const l={pieces:[{id:'A',cells:[[0,0]]},{id:'B',cells:[[0,0]]}],wish:{kind:'neighbors',pieces:['A','B']}};
  assert(!wishSatisfied(l,{A:{x:0,y:0,r:0}}));
  assert(!wishSatisfied(l,{A:{x:0,y:0,r:0},B:{x:1,y:1,r:0}}));
  assert(wishSatisfied(l,{A:{x:0,y:0,r:0},B:{x:1,y:0,r:0}}));
  const target=SAMPLE_LEVELS[2],solution=solve(target,{},150000,{wish:true}).solution;
  assert(occupied(target.pieces.find(p=>p.id===target.wish.piece),solution[target.wish.piece]).some(([x,y])=>x===3&&y===0));
});

test('wish-aware hints retain a wish solution, recover incompatible arrangements, and preserve timeout status',()=>{
  for(const l of SAMPLE_LEVELS.filter(l=>l.wish)){
    for(const solution of enumerateLayouts(l).filter(s=>wishSatisfied(l,s))){
      for(let mask=0;mask<(1<<l.pieces.length)-1;mask++){
        const fixed=Object.fromEntries(l.pieces.filter((_,i)=>mask&(1<<i)).map(p=>[p.id,solution[p.id]]));
        const hint=findHint(l,fixed);assert.equal(hint.status,'ready');assert.equal(hint.type,'place');
        assert.equal(solve(l,{...fixed,[hint.id]:hint.pose},150000,{wish:true}).status,'solved');
      }
    }
    const plain=enumerateLayouts(l).find(s=>!wishSatisfied(l,s)),hint=findHint(l,plain);
    assert.equal(hint.type,'remove');assert(plain[hint.id]);
    assert.equal(findHint(l,{}, {budget:0}).status,'timeout');
    assert.equal(findHint(l,{}, {wish:false}).status,'ready');
  }
});

test('ordinary completion succeeds, assisted wishes award once, replay never erases badges',()=>{
  const l=SAMPLE_LEVELS[2],s=freshSave(SAMPLE_CATALOG),layouts=enumerateLayouts(l);
  const a=newAttempt(l);a.placements=layouts.find(x=>!wishSatisfied(l,x));
  assert(settle(s,l,a));assert(s.cleared[l.id]);assert(!s.wishBadges[l.id]);
  a.assisted=true;a.placements=layouts.find(x=>wishSatisfied(l,x));assert(settle(s,l,a).wish);
  const saved=JSON.stringify(s.wishBadges);settle(s,l,a);assert.equal(JSON.stringify(s.wishBadges),saved);
  a.placements=layouts.find(x=>!wishSatisfied(l,x));settle(s,l,a);assert(s.wishBadges[l.id]);
  assert(decodeSave(JSON.stringify(s),SAMPLE_CATALOG).save.wishBadges[l.id]);
});

test('sample saves, settings and free selection never touch the release save',()=>{
  const storage=memory();storage.data.set(SAVE_KEY,'release-save-sentinel');
  const s=freshSave(SAMPLE_CATALOG);s.feedback=false;s.current=newAttempt(SAMPLE_LEVELS[5]);
  move(SAMPLE_LEVELS[5],s.current,'A',SAMPLE_LEVELS[5].solution.A);
  assert(persist(storage,s,SAMPLE_CATALOG));
  const loaded=loadSave(storage,SAMPLE_CATALOG);assert(!loaded.blocked);assert.equal(loaded.save.feedback,false);
  assert.deepEqual(loaded.save.current,s.current);assert.equal(unlocked(loaded.save,SAMPLE_CATALOG),6);
  assert.equal(storage.data.get(SAVE_KEY),'release-save-sentinel');
  const broken=memory();broken.data.set(SAMPLE_CATALOG.saveKey,'broken');assert(loadSave(broken,SAMPLE_CATALOG).blocked);
});

test('six samples play through real controller drag/rotation, depart in order and stop on the route',()=>{
  const {game,storage,sounds}=session();
  try{
    assert.equal(game.getState().mode,'chapter');game.action('level:1');
    for(const l of SAMPLE_LEVELS){
      assert.equal(game.getState().level.id,l.id);
      const solution=solve(l,{},150000,{wish:!!l.wish}).solution;
      for(const p of l.pieces)place(game,p.id,solution[p.id]);
      assert.equal(game.getState().mode,'launch');assert(game.getState().progress.cleared.includes(l.id));
      if(l.wish)assert(game.getState().wishBadges[l.id]);
      game.advanceTime(1800);
    }
    assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().progress.cleared.length,6);
    assert.equal(Object.keys(game.getState().wishBadges).length,3);
    assert.equal(sounds.filter(s=>s.kind==='full').length,6);
    assert(sounds.some(s=>s.kind==='board'));assert(sounds.some(s=>s.kind==='wish'));
    const restored=session(storage);assert.equal(restored.game.getState().mode,'chapter');restored.game.destroy();
  }finally{game.destroy();}
});

test('undo, reload and feedback comparisons preserve live wish state and placements',()=>{
  const {game,storage,sounds}=session(),l=SAMPLE_LEVELS[2];
  try{
    game.action('level:3');const solution=solve(l,{},150000,{wish:true}).solution;
    place(game,l.wish.piece,solution[l.wish.piece]);assert(game.getState().wish.met);
    game.action('undo');assert(!game.getState().wish.met);assert(!game.getState().wishBadges[3]);
    place(game,l.wish.piece,solution[l.wish.piece]);
    game.action('feedback');assert.equal(game.getState().feedback,false);
    const before=game.getState().pieces.map(p=>p.placed);game.setHidden(true);game.setHidden(false);
    const reload=session(storage);reload.game.action('continue');assert.equal(reload.game.getState().level.id,3);
    assert.deepEqual(reload.game.getState().pieces.map(p=>p.placed),before);assert(reload.game.getState().wish.met);
    assert.equal(reload.game.getState().feedback,false);reload.game.destroy();
    const start=sounds.length;
    for(const p of l.pieces.filter(p=>p.id!==l.wish.piece))place(game,p.id,solution[p.id]);
    assert.equal(game.getState().mode,'launch');assert(!sounds.slice(start).some(s=>['full','board','wish'].includes(s.kind)));
    assert(game.getState().wishBadges[3]);
  }finally{game.destroy();}
});
