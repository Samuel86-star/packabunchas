import test from 'node:test';
import assert from 'node:assert/strict';
import {LINKED_LEVEL as level,LINKED_CATALOG as catalog} from '../linked-level.js';
import {newAttempt,move,rotate,undo,solve,complete,validLayout,validCabinState,cabinTurnStatus,turnCabin} from '../core.js';
import {freshSave,persist,decodeSave,SAVE_KEY,settle} from '../storage.js';
import {createGame} from '../controller.js';
import {layout} from '../render.js';

const memory=()=>{const data=new Map([[SAVE_KEY,'release-sentinel']]);return {data,getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};};
function session(storage=memory()){
  const sounds=[];
  const game=createGame({catalog,storage,renderer:{draw:()=>[],getLayout:layout},platform:{now:()=>0,requestFrame:()=>1,cancelFrame(){},setTimer:()=>1,clearTimer(){},sound:k=>sounds.push(k)}});
  return {game,storage,sounds};
}
function place(game,id,pose){
  game.action('select:'+id);let p=game.getState().pieces.find(p=>p.id===id);
  for(let i=0;p.rotation!==pose.r&&i<4;i++){game.action('rotate');p=game.getState().pieces.find(p=>p.id===id);}
  const [cx,cy]=p.cells[0],b=game.getState().level.geometry;
  const from={x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u},to={x:b.x+(pose.x+cx+.5)*b.u,y:b.y+(pose.y+cy+.5)*b.u};
  game.pointerDown({id:1,point:from});game.pointerMove({id:1,point:to});game.pointerUp({id:1,point:to});
}

test('new cabin layout requires an actual shared rotation, with two solvable orientations',()=>{
  const a=newAttempt(level);
  for(let i=0;i<4;i++){
    assert(validCabinState(level,a));assert(validLayout(level,a.placements));
    const result=solve(level,a.placements);
    assert.equal(result.status,i%2?'solved':'unsolvable');
    if(result.solution)assert(complete(level,result.solution));
    assert(turnCabin(level,a));
  }
  assert.deepEqual(a.placements,level.initialPlacements);
  assert.equal(a.cabinTurns,0);
});

test('resident crew cannot move independently; one undo restores the whole cabin',()=>{
  const a=newAttempt(level),before=structuredClone(a);
  for(const id of ['A','B']){assert(!move(level,a,id,null));assert(!rotate(level,a,id));assert(!move(level,a,id,{x:0,y:0,r:0}));}
  assert.deepEqual(a,before);assert(turnCabin(level,a));assert.equal(a.history.length,1);
  assert(undo(a,level));assert.deepEqual(a.placements,before.placements);assert.deepEqual(a.rotations,before.rotations);assert.equal(a.cabinTurns,0);
});

test('crew crossing the cabin edge blocks a turn atomically and can be removed',()=>{
  const a=newAttempt(level);turnCabin(level,a);
  assert(move(level,a,'C',{x:0,y:0,r:0}));
  assert.deepEqual(cabinTurnStatus(level,a).blocked,['C']);const before=structuredClone(a);
  assert(!turnCabin(level,a));assert.deepEqual(a,before);
  assert(move(level,a,'C',null));assert(turnCabin(level,a));
});

test('all crew inside are carried and crew entirely outside stay in place',()=>{
  const a=newAttempt(level);
  assert(move(level,a,'E',{x:0,y:0,r:1}));
  assert(move(level,a,'D',{x:2,y:0,r:2}));
  assert.deepEqual(cabinTurnStatus(level,a).carried,['A','B','D']);const outside={...a.placements.E};
  assert(turnCabin(level,a));assert.deepEqual(a.placements.E,outside);
  assert.equal(a.placements.D.r,3);assert(validLayout(level,a.placements));
});

test('save restores orientation and undo; malformed resident positions are recovered safely',()=>{
  const a=newAttempt(level),save=freshSave(catalog),storage=memory();turnCabin(level,a);save.current=a;
  assert(persist(storage,save,catalog));assert.equal(storage.data.get(SAVE_KEY),'release-sentinel');
  const restored=decodeSave(storage.data.get(catalog.saveKey),catalog).save.current;
  assert.deepEqual(restored,a);assert(undo(restored,level));assert.equal(restored.cabinTurns,0);
  save.current.placements.A={x:0,y:0,r:1};
  const invalid=decodeSave(JSON.stringify(save),catalog);assert(invalid.recovered);assert.equal(invalid.save.current,null);
});

test('controller commits one turn, blocks duplicate input, pauses animation and survives reload',()=>{
  const {game,storage,sounds}=session();
  try{
    assert.equal(game.getState().mode,'play');game.action('turn-cabin');assert.equal(game.getState().cabin.turns,1);
    assert(game.getState().cabinMotion);game.action('turn-cabin');game.action('select:C');assert.equal(game.getState().cabin.turns,1);assert.equal(game.getState().selected,null);
    game.action('menu');game.advanceTime(300);assert.equal(game.getState().cabinMotion.elapsed,0);
    game.action('close');game.advanceTime(600);assert.equal(game.getState().cabinMotion,null);assert(sounds.includes('cabin'));
    game.action('turn-cabin');game.setHidden(true);assert.equal(game.getState().cabinMotion,null);game.setHidden(false);
    const reload=session(storage);assert.equal(reload.game.getState().cabin.turns,2);reload.game.action('undo');assert.equal(reload.game.getState().cabin.turns,1);reload.game.destroy();
    game.action('restart');assert.equal(game.getState().cabin.turns,0);assert.equal(game.getState().undoCount,0);
    game.action('hint');assert.equal(game.getState().hint,null);assert(!game.getState().hintUsed);
  }finally{game.destroy();}
});

test('player turns cabin then drags the three crew to departure and can replay',()=>{
  const {game,storage}=session();
  try{
    game.action('select:A');assert.equal(game.getState().selected,null);
    game.action('turn-cabin');game.advanceTime(600);
    const fixed=Object.fromEntries(game.getState().pieces.filter(p=>p.placed).map(p=>[p.id,p.placed])),solution=solve(level,fixed).solution;
    for(const p of level.pieces.filter(p=>!p.locked))place(game,p.id,solution[p.id]);
    assert.equal(game.getState().mode,'launch');assert.deepEqual(game.getState().progress.cleared,[1]);
    game.advanceTime(1800);assert.equal(game.getState().mode,'chapter');
    game.action('level:1');assert.equal(game.getState().cabin.turns,0);assert.equal(game.getState().pieces.filter(p=>p.placed).length,2);
    assert.equal(storage.data.get(SAVE_KEY),'release-sentinel');
  }finally{game.destroy();}
});

test('settlement rejects a tiled board that bypasses the resident crew contract',()=>{
  const a=newAttempt(level);a.placements=solve(level).solution;
  assert(complete(level,a.placements));assert.equal(settle(freshSave(catalog),level,a),null);
});
