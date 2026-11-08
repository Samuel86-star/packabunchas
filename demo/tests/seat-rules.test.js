import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SEAT_PROTOTYPES} from '../seat-prototype-data.js';
import {TRANSFER_CAMPAIGN_LEVELS} from '../transfer-campaign-data.js';
import {newAttempt,validLayout,validSeatGoals,seatGoalsSatisfied,complete,solve,occupied,turnCabin,undo,move,holdCabin,cabinTurnStatus,validCabinState,findHint} from '../core.js';
import {settle,decodeSave,continuationLevel} from '../storage.js';
import {restoreLinkedHint} from '../linked-hint.js';

const witnesses=JSON.parse(readFileSync(new URL('./fixtures/seat-prototypes.json',import.meta.url),'utf8')).prototypes;
const witness=id=>witnesses.find(item=>item.id===id);

const invalidGoals=[
  level=>({...level,seatGoals:'A'}),
  level=>({...level,seatGoals:[level.seatGoals[0],level.seatGoals[0]]}),
  level=>({...level,seatGoals:[{pieceId:'missing',cell:[0,0]}]}),
  level=>({...level,seatGoals:[{pieceId:level.pieces[0].id,cell:[99,99]}]}),
  level=>({...level,seatGoals:[{pieceId:level.pieces.find(p=>p.locked)?.id??'A',cell:[0,0]}]}),
  level=>({...level,seatGoals:[{pieceId:level.seatGoals[0].pieceId,cell:[0.5,0]}]}),
];

test('seat schema rejects malformed, duplicate, missing, locked, and unavailable goals',()=>{
  const base=SEAT_PROTOTYPES.find(level=>level.id===65);
  for(const mutate of invalidGoals){const level=mutate(base);assert.equal(validSeatGoals(level),false);assert.equal(seatGoalsSatisfied(level,{}),false);assert.throws(()=>newAttempt(level),/Invalid seat goals/);}
  assert.equal(validSeatGoals({...base,seatGoals:[]}),true,'an explicit empty target list is valid');
  assert.equal(validSeatGoals({...base,seatGoals:undefined}),true,'legacy levels without the field stay valid');
});

test('seat is satisfied by any occupied cell rather than the piece anchor',()=>{
  const level=SEAT_PROTOTYPES.find(item=>item.id===62),goal=level.seatGoals[0],pose={x:0,y:0,r:0};
  assert.notDeepEqual([pose.x,pose.y],goal.cell);
  assert(occupied(level.pieces.find(p=>p.id===goal.pieceId),pose).some(([x,y])=>x===goal.cell[0]&&y===goal.cell[1]));
  assert(seatGoalsSatisfied(level,{A:pose}));
  assert(!seatGoalsSatisfied(level,{}));
});

test('temporary wrong seats remain legal, full wrong-seat tilings cannot complete or settle',()=>{
  for(const level of SEAT_PROTOTYPES){
    const recovery=witness(level.id).recovery,partial=recovery.legalMisplacement.placements,wrong=recovery.fullWrongSeat.placements;
    assert(validLayout(level,partial),`L${level.id} legal misplacement`);
    assert(!seatGoalsSatisfied(level,partial),`L${level.id} temporary mismatch`);
    assert(validLayout(level,wrong),`L${level.id} full alternate tiling is geometrically legal`);
    assert(!seatGoalsSatisfied(level,wrong),`L${level.id} target remains uncovered`);
    assert(!complete(level,wrong),`L${level.id} wrong-seat board cannot complete`);
    const save={cleared:{},independent:{},unreadFriends:{}};
    assert.equal(settle(save,level,{placements:wrong,assisted:false}),null);
    assert.deepEqual(save.cleared,{});
  }
});

test('solve filters target-piece candidates and reports fixed wrong-seat placements as unsolvable',()=>{
  for(const level of SEAT_PROTOTYPES){
    const result=solve(level,{},150000,{deadline:0});
    assert.equal(result.status,'solved',`L${level.id}`);
    assert(seatGoalsSatisfied(level,result.solution),`L${level.id} solution covers its seat`);
    const wrong=witness(level.id).recovery.legalMisplacement.placements;
    const target=level.seatGoals[0].pieceId;
    assert.equal(solve(level,{[target]:wrong[target]},150000,{deadline:0}).status,'unsolvable',`L${level.id} cannot hold a fixed wrong target`);
  }
});

test('turn, undo, restart, and the single-cabin fixed residents preserve world-seat coordinates',()=>{
  const level=SEAT_PROTOTYPES.find(item=>item.id===65),initial=newAttempt(level),target=[...level.seatGoals[0].cell];
  assert(validCabinState(level,initial));
  for(let turn=1;turn<=4;turn++){
    assert(turnCabin(level,initial),`turn ${turn}`);
    assert.deepEqual(level.seatGoals[0].cell,target);
    assert(validCabinState(level,initial));
  }
  assert.deepEqual(initial.cabinTurns,[0]);
  assert(undo(initial,level));assert.deepEqual(initial.cabinTurns,[3]);
  const restarted=newAttempt(level);
  assert.deepEqual(restarted.placements,newAttempt(level).placements);
  assert.deepEqual(restarted.cabinTurns,[0]);assert.deepEqual(level.seatGoals[0].cell,target);
  assert(!move(level,restarted,'A',{x:0,y:0,r:0}),'resident remains immovable');

  const dual=TRANSFER_CAMPAIGN_LEVELS[0],resident=dual.pieces.find(p=>p.id==='B'),movable=dual.pieces.find(p=>p.id==='D');
  const cell=occupied(movable,dual.initialPlacements.D)[0],withGoal={...dual,seatGoals:[{pieceId:movable.id,cell}]},attempt=newAttempt(withGoal);
  assert.equal(attempt.heldCabin,0);
  assert(holdCabin(withGoal,attempt,1));assert.equal(attempt.heldCabin,1);
  const heldPose={...attempt.placements[resident.id]};
  assert.equal(cabinTurnStatus(withGoal,attempt,1).allowed,false,'the held side cannot rotate');
  assert(turnCabin(withGoal,attempt,0),'the opposite side may rotate');
  assert.deepEqual(attempt.placements[resident.id],heldPose,'resident on held side stays fixed');
  assert.deepEqual(withGoal.seatGoals[0].cell,cell,'the seat stays in world coordinates');
});

test('hint timeout returns without changing placements, history, cabin state, or moves',()=>{
  const level=SEAT_PROTOTYPES.find(item=>item.id===65),attempt=newAttempt(level),before=structuredClone(attempt);
  assert.deepEqual(findHint(level,attempt.placements,{deadline:1,now:()=>1}),{status:'timeout'});
  assert.deepEqual(attempt,before);
});

test('legal wrong-seat saves restore without recovery and stale linked hints are discarded',()=>{
  const base=SEAT_PROTOTYPES.find(item=>item.id===65),wrong=witness(65).recovery.fullWrongSeat.placements;
  const level={...base,id:1,version:1},rotations=Object.fromEntries(level.pieces.map(p=>[p.id,wrong[p.id]?.r??p.initialRotation]));
  const raw={schema:1,cleared:{1:true},independent:{},hintUsed:{'1:1':true},current:{levelId:1,version:1,placements:wrong,rotations,cabinTurns:witness(65).recovery.fullWrongSeat.cabinTurns,heldCabin:null,history:[],assisted:true,hint:{status:'ready',type:'remove',id:'D',position:'stale'}},pendingResult:null};
  const catalog={levels:[level],friends:[],chapterFor:()=>({id:1,start:1,end:1}),chapterComplete:save=>save.cleared[1]===true,restoreHint:restoreLinkedHint};
  const decoded=decodeSave(JSON.stringify(raw),catalog);
  assert.equal(decoded.recovered,false);
  assert.equal(decoded.save.current.levelId,1);
  assert.deepEqual(decoded.save.current.placements,wrong);
  assert(validLayout(level,decoded.save.current.placements));
  assert(!complete(level,decoded.save.current.placements));
  assert.equal(decoded.save.current.hint,null,'stale hint is rejected while wrong-seat progress survives');
  assert.equal(decoded.save.current.assisted,true);
  assert.equal(decoded.save.hintUsed['1:1'],true);
  assert.equal(continuationLevel(decoded.save,catalog),1);
});
