import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {OPENING_IDS,OPENING_SAVE_KEY,PRACTICE_IDS} from '../phase-one/opening.js';
import {openJourney,SLICE_SAVE_KEY} from '../phase-one/journey.js';
import {loadGame} from '../phase-one/games.js';
import {cabinPreview,paperPan} from '../phase-one/slice-input.js';
const reference=JSON.parse(await readFile(new URL('./fixtures/levels-31-40.json',import.meta.url)));
const memory=()=>{const values=new Map([[SLICE_SAVE_KEY,'five-station-original'],['packabunchas.rescue.stage-a.v1','production-original']]);return {values,getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};};
function actions(game){
 if(game.kind==='packing'){
  const steps=reference.candidates.find(item=>item.id===game.level.id)?.referenceSteps;
  return steps?steps.map(step=>step.type==='turn'?{type:'turnCabin',index:step.index}:step.type==='remove'?{type:'return',id:step.id}:{type:'move',id:step.id,pose:step.pose}):Object.entries(game.level.solution).map(([id,pose])=>({type:'move',id,pose}));
 }
 if(['bridge','signal'].includes(game.kind))return game.level.witness;
 if(game.kind==='convoy')return [...game.level.solution.map(cells=>({type:'stroke',cells})),{type:'run'}];
 return game.level.trayOrder.flatMap(id=>{const p=game.level.pieces.find(p=>p.id===id);return [...Array.from({length:(4-p.initialTurn)%4},()=>({type:'rotate',id})),{type:'place',id,row:p.row,col:p.col}];});
}
test('opening route implements the approved sixteen-station order without changing five-station storage',async()=>{
 assert.deepEqual(OPENING_IDS,['packing:01','packing:02','packing:31','packing:32','packing:33','jigsaw:01','jigsaw:02','packing:34','convoy:01','convoy:02','packing:03','bridge:01','bridge:02','packing:04','signal:01','signal:02']);
 const storage=memory(),options={storage,key:OPENING_SAVE_KEY,ids:OPENING_IDS};
 let journey=await openJourney(options);
 for(const [i,id]of OPENING_IDS.entries()){
  if(OPENING_IDS[i+1])assert.equal((await journey.enter(OPENING_IDS[i+1])).reason,'locked-or-outside-slice');
  assert.equal((await journey.enter(id)).ok,true);
  const steps=actions(journey.currentGame);
  for(const [n,action]of steps.entries()){
   assert.equal(journey.action(action).ok,true,`${id} ${JSON.stringify(action)}`);
   if(n===0&&journey.view==='play'){
    const expected=journey.session;assert.equal(journey.suspend(),true);
    journey=await openJourney(options);assert.deepEqual(journey.session,expected);
   }
  }
  assert.equal(journey.view,'result',id);
  journey=await openJourney(options);assert.equal(journey.view,'result');
  assert.equal(journey.data.pendingResult.id,id);assert.equal(journey.action(steps[0]).reason,'result-pending');
  assert.equal(journey.acknowledgeResult().ok,true);assert.equal(journey.view,'route');
 }
 assert.deepEqual(Object.keys(journey.data.cleared),OPENING_IDS);
 assert.equal(storage.values.get(SLICE_SAVE_KEY),'five-station-original');
 assert.equal(storage.values.get('packabunchas.rescue.stage-a.v1'),'production-original');
});
test('wrong route saves are protected and all practice configurations use separate journeys',async()=>{
 const storage=memory();storage.values.set(OPENING_SAVE_KEY,JSON.stringify((await openJourney({storage,key:'temporary-five'})).data));
 const original=storage.values.get(OPENING_SAVE_KEY),blocked=await openJourney({storage,key:OPENING_SAVE_KEY,ids:OPENING_IDS});
 assert.equal(blocked.blocked,true);assert.equal(blocked.retrySave(),false);assert.equal(storage.values.get(OPENING_SAVE_KEY),original);
 for(const id of PRACTICE_IDS){
  const options={storage,key:`${OPENING_SAVE_KEY}:practice:${id}`,ids:[id]},journey=await openJourney(options);
  assert.equal((await journey.enter(id)).ok,true);
  for(const action of actions(journey.currentGame))assert.equal(journey.action(action).ok,true,`${id} ${JSON.stringify(action)}`);
  const restored=await openJourney(options);assert.equal(restored.view,'result');assert.equal(restored.data.pendingResult.id,id);
 }
 assert.equal(storage.values.get(OPENING_SAVE_KEY),original);
});
test('cabin preview preserves fixed partners and never writes the attempted state or history',async()=>{
 const game=await loadGame('packing:31'),session=game.createSession(),before=game.encode(session);
 const preview=cabinPreview(game,session,0);
 assert(preview.state);assert.equal(game.encode(session),before);
 assert.notDeepEqual(preview.state.placements,session.state.placements);
 assert.equal(game.rules.validCabinState(game.level,preview.state),true);
 assert.equal(game.applyAction(session,{type:'move',id:'A',pose:null}).session,session);
 const committed=game.applyAction(session,{type:'turnCabin',index:0}).session;
 assert.deepEqual(committed.state,preview.state);
 assert.deepEqual(game.undoSession(committed).state.placements,session.state.placements);
 assert.equal(cabinPreview(game,session,99).state,null);
 const heavy=await loadGame('packing:33'),s=heavy.createSession(),piece=heavy.level.pieces.find(p=>p.heavy);
 assert.equal(heavy.applyAction(s,{type:'rotate',id:piece.id}).session,s);
});
test('paper dragging pans a whole grid displacement without adding an arrangement move',async()=>{
 const game=await loadGame('signal:02'),session=game.createSession(),grid={u:28};
 const delta=paperPan(grid,{x:160,y:150},{x:104,y:66});assert.deepEqual(delta,{dx:2,dy:3});
 const result=game.applyAction(session,{type:'pan',...delta}).session;
 assert.deepEqual(result.state.poses,session.state.poses);assert.deepEqual(result.history,session.history);assert.equal(result.moves,session.moves);
 assert.deepEqual(result.state.camera,{x:2,y:3});
 assert.equal(paperPan(grid,{x:0,y:0},{x:NaN,y:0}),null);
 assert.deepEqual(paperPan(grid,{x:0,y:0},{x:4,y:6}),{dx:0,dy:0});
});
