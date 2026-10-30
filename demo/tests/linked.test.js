import test from 'node:test';
import assert from 'node:assert/strict';
import {CABIN_LEVELS as LINKED_LEVELS} from './fixtures/cabin-levels.js';
import {PRODUCTION_CAMPAIGN as LINKED_CATALOG} from '../production-campaign.js';
const catalog=LINKED_CATALOG,level=LINKED_LEVELS[0];
import {newAttempt,move,rotate,undo,solve,complete,validLayout,validCabinState,cabinTurnStatus,turnCabin,holdCabin} from '../core.js';
import {freshSave,persist,decodeSave,SAVE_KEY,settle} from '../storage.js';
import {createGame} from '../controller.js';
import {layout} from '../render.js';
import {readFileSync} from 'node:fs';
import {canFinishWithoutHolding} from './linked-helpers.mjs';
const witnesses=JSON.parse(readFileSync(new URL('./fixtures/cabin-witnesses.json',import.meta.url)));

const memory=(id=31)=>{const save=freshSave(catalog);save.cleared=Object.fromEntries(Array.from({length:id-1},(_,i)=>[i+1,true]));save.current=newAttempt(catalog.levels[id-1]);const data=new Map([[SAVE_KEY,JSON.stringify(save)]]);return {data,getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};};
function session(storage=memory()){
  const sounds=[];
  const game=createGame({catalog,storage,renderer:{draw:()=>[],getLayout:layout},platform:{now:()=>0,requestFrame:()=>1,cancelFrame(){},setTimer:()=>1,clearTimer(){},sound:k=>sounds.push(k)}});
  game.action('continue');return {game,storage,sounds};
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
  assert.equal(a.cabinTurns[0],0);
});

test('resident crew cannot move independently; one undo restores the whole cabin',()=>{
  const a=newAttempt(level),before=structuredClone(a);
  for(const id of ['A','B']){assert(!move(level,a,id,null));assert(!rotate(level,a,id));assert(!move(level,a,id,{x:0,y:0,r:0}));}
  assert.deepEqual(a,before);assert(turnCabin(level,a));assert.equal(a.history.length,1);
  assert(undo(a,level));assert.deepEqual(a.placements,before.placements);assert.deepEqual(a.rotations,before.rotations);assert.equal(a.cabinTurns[0],0);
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
  const a=newAttempt(level),save=freshSave(catalog),storage=memory();turnCabin(level,a);save.current=a;save.cleared=Object.fromEntries(Array.from({length:a.levelId-1},(_,i)=>[i+1,true]));
  assert(persist(storage,save,catalog));
  const restored=decodeSave(storage.data.get(SAVE_KEY),catalog).save.current;
  assert.deepEqual(restored,a);assert(undo(restored,level));assert.equal(restored.cabinTurns[0],0);
  save.current.placements.A={x:0,y:0,r:1};
  const invalid=decodeSave(JSON.stringify(save),catalog);assert(invalid.recovered);assert.equal(invalid.save.current,null);
});

test('controller commits one turn, blocks duplicate input, pauses animation and survives reload',()=>{
  const {game,storage,sounds}=session();
  try{
    assert.equal(game.getState().mode,'play');game.action('turn-cabin');assert.equal(game.getState().cabin.turns[0],1);
    assert(game.getState().cabinMotion);game.action('turn-cabin');game.action('select:C');assert.equal(game.getState().cabin.turns[0],1);assert.equal(game.getState().selected,null);
    game.action('menu');game.advanceTime(300);assert.equal(game.getState().cabinMotion.elapsed,0);
    game.action('close');game.advanceTime(600);assert.equal(game.getState().cabinMotion,null);assert(sounds.includes('cabin'));
    game.action('turn-cabin');game.setHidden(true);assert.equal(game.getState().cabinMotion,null);game.setHidden(false);
    const reload=session(storage);assert.equal(reload.game.getState().cabin.turns[0],2);reload.game.action('undo');assert.equal(reload.game.getState().cabin.turns[0],1);reload.game.destroy();
    game.action('restart');assert.equal(game.getState().cabin.turns[0],0);assert.equal(game.getState().undoCount,0);
    game.action('hint');assert.equal(game.getState().hint.type,'turn');assert(game.getState().hintUsed);
  }finally{game.destroy();}
});

test('player turns cabin then drags the three crew to departure and can replay',()=>{
  const {game,storage}=session();
  try{
    game.action('select:A');assert.equal(game.getState().selected,null);
    game.action('turn-cabin');game.advanceTime(600);
    const fixed=Object.fromEntries(game.getState().pieces.filter(p=>p.placed).map(p=>[p.id,p.placed])),solution=solve(level,fixed).solution;
    for(const p of level.pieces.filter(p=>!p.locked))place(game,p.id,solution[p.id]);
    assert.equal(game.getState().mode,'launch');assert(game.getState().progress.cleared.includes(31));
    game.advanceTime(3500);assert.equal(game.getState().level.id,32);game.action('chapter');
    game.action('level:31');assert.equal(game.getState().cabin.turns[0],0);assert.equal(game.getState().pieces.filter(p=>p.placed).length,2);

  }finally{game.destroy();}
});

test('settlement rejects a tiled board that bypasses the resident crew contract',()=>{
  const a=newAttempt(level);a.placements=solve(level).solution;
  assert(complete(level,a.placements));assert.equal(settle(freshSave(catalog),level,a),null);
});


test('representative production levels complete via transport, turning and holding',()=>{
 for(const [i,l] of LINKED_LEVELS.entries()){
  const {game}=session(memory(l.id));
  try{
   const witness=witnesses[i];
   for(const step of witness.steps){
    if(step.kind==='turn'){game.action('turn-cabin:'+step.index);game.advanceTime(600);}
    else if(step.kind==='hold')game.action('hold:'+step.index);
    else place(game,step.id,step.pose);
   }
   for(const p of l.pieces.filter(p=>!p.locked))if(JSON.stringify(game.getState().pieces.find(q=>q.id===p.id).placed)!==JSON.stringify(witness.solution[p.id]))place(game,p.id,witness.solution[p.id]);
   assert.equal(game.getState().mode,'launch',`level ${l.id} departure`);
   assert(game.getState().progress.cleared.includes(l.id));
  }finally{game.destroy();}
 }
});

test('heavy crew cannot be rotated directly or bypassed through a move pose',()=>{
 const l=LINKED_LEVELS[1],a=newAttempt(l),before=structuredClone(a);
 assert(!rotate(l,a,'D'));assert(!move(l,a,'D',{x:2,y:0,r:3}));assert.deepEqual(a,before);
 assert(move(l,a,'D',{x:2,y:0,r:2}));assert(turnCabin(l,a));assert.equal(a.rotations.D,3);
 assert(undo(a,l));assert.equal(a.rotations.D,2);
});

test('independent double cabin requires adjusting both sides; gears rotate opposite directions',()=>{
 const l=LINKED_LEVELS[2];
 for(let i=0;i<2;i++){const a=newAttempt(l);for(let n=0;n<4;n++){assert.equal(solve(l,a.placements).status,'unsolvable');turnCabin(l,a,i);}}
 const g=LINKED_LEVELS[3],a=newAttempt(g);turnCabin(g,a,0);assert.deepEqual(a.cabinTurns,[1,3]);assert.equal(solve(g,a.placements).status,'solved');
 assert(undo(a,g));assert.deepEqual(a.cabinTurns,[0,0]);
});

test('clutch lesson cannot be solved through the coupled rotations alone; holding is reversible and saved',()=>{
 const l=LINKED_LEVELS[4],a=newAttempt(l);
 for(let i=0;i<4;i++){assert.equal(solve(l,a.placements).status,'unsolvable');assert(turnCabin(l,a));}
 assert(holdCabin(l,a,0));assert(!turnCabin(l,a,0));assert(turnCabin(l,a,1));assert.deepEqual(a.cabinTurns,[0,1]);
 const save=freshSave(catalog);save.current=a;save.cleared=Object.fromEntries(Array.from({length:a.levelId-1},(_,i)=>[i+1,true]));
 const restored=decodeSave(JSON.stringify(save),catalog).save.current;assert.deepEqual(restored.cabinTurns,[0,1]);assert.equal(restored.heldCabin,0);
 undo(restored,l);assert.deepEqual(restored.cabinTurns,[0,0]);undo(restored,l);assert.equal(restored.heldCabin,null);
});

test('a piece bridging the gears blocks the entire coupled operation atomically',()=>{
 const l=LINKED_LEVELS[3],a=newAttempt(l);turnCabin(l,a);const solution=witnesses[3].solution;
 assert(move(l,a,'C',solution.C));const before=structuredClone(a);
 assert(cabinTurnStatus(l,a).blocked.includes('C'));assert(!turnCabin(l,a));assert.deepEqual(a,before);
});

test('final relay cannot be bypassed by leaving gears coupled and freely moving heavy crew',()=>{
 assert.equal(canFinishWithoutHolding(LINKED_LEVELS[5]),false);
 assert(witnesses[5].steps.some(s=>s.kind==='hold'));
 const save=freshSave(catalog),a=newAttempt(LINKED_LEVELS[5]);save.current=a;save.cleared=Object.fromEntries(Array.from({length:a.levelId-1},(_,i)=>[i+1,true]));
 a.cabinTurns=[0,7];assert(decodeSave(JSON.stringify(save),catalog).recovered);
 a.cabinTurns=[0,0];a.heldCabin=2;assert(decodeSave(JSON.stringify(save),catalog).recovered);
});


test('first rotation teaching stays dismissed after undo, restart and reload, while hints remain available',()=>{
 const {game,storage}=session();
 try{
  assert.equal(game.getState().guide.stage,'intro');game.action('turn-cabin');game.advanceTime(600);game.action('undo');
  assert.equal(game.getState().guide,null);game.action('restart');assert.equal(game.getState().guide,null);
  const reload=session(storage);assert.equal(reload.game.getState().guide,null);reload.game.destroy();
  for(const l of LINKED_LEVELS){
   const {game:lesson}=session(memory(l.id));const before=lesson.getState();lesson.action('hint');const after=lesson.getState();
   assert(after.notice.length>0);assert.deepEqual(after.pieces,before.pieces);assert.equal(after.undoCount,before.undoCount);assert.equal(after.hintUsed,true);assert.equal(after.hint.status,'ready');
   lesson.advanceTime(6100);assert.equal(lesson.getState().notice,null);lesson.destroy();
  }
 }finally{game.destroy();}
});
