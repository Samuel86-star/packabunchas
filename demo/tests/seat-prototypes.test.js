import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SEAT_PROTOTYPES} from '../seat-prototype-data.js';
import {newAttempt,move,turnCabin,undo,validLayout,validCabinState,seatGoalsSatisfied,complete,findHint,solve,orient,cabinTurnStatus} from '../core.js';
import {nextLinkedHint,applyLinkedStep} from '../linked-hint.js';

const fixtures=JSON.parse(readFileSync(new URL('./fixtures/seat-prototypes.json',import.meta.url),'utf8')).prototypes;
const fixture=id=>fixtures.find(item=>item.id===id);
import {PRODUCTION_CAMPAIGN} from '../production-campaign.js';
const placementsEqual=(a,b)=>assert.deepEqual(a,b);

function fromRecovery(level,recovery){
  const a=newAttempt(level);a.placements=structuredClone(recovery.placements);
  for(const p of level.pieces)if(a.placements[p.id])a.rotations[p.id]=a.placements[p.id].r;
  if(recovery.cabinTurns){a.cabinTurns=[...recovery.cabinTurns];a.heldCabin=recovery.heldCabin;}
  return a;
}

function applyReference(level,actions){
  const a=newAttempt(level);
  for(const action of actions){
    const ok=action.type==='turn'?turnCabin(level,a,action.index):move(level,a,action.id,action.pose);
    assert(ok,`L${level.id} reference action ${JSON.stringify(action)}`);
  }
  assert(validLayout(level,a.placements));assert(validCabinState(level,a));assert(complete(level,a.placements));assert(seatGoalsSatisfied(level,a.placements));
  return a;
}

function finishWithHints(level,attempt){
  const seen=new Set();
  for(let stepNo=0;stepNo<30&&!complete(level,attempt.placements);stepNo++){
    const signature=JSON.stringify([attempt.placements,attempt.rotations,attempt.cabinTurns,attempt.heldCabin]);
    assert(!seen.has(signature),`L${level.id} hint cycle`);seen.add(signature);
    const hint=level.cabin?nextLinkedHint(level,attempt,{deadline:0}):findHint(level,attempt.placements,{deadline:0});
    assert.equal(hint.status,'ready',`L${level.id} hint step ${stepNo}: ${hint.status}`);
    const action=level.cabin?hint:hint;
    const applied=level.cabin?applyLinkedStep(level,attempt,action):move(level,attempt,hint.id,hint.type==='remove'?null:hint.pose);
    assert(applied,`L${level.id} hint action ${JSON.stringify(hint)}`);
  }
  assert(complete(level,attempt.placements),`L${level.id} hint sequence reaches a seat-valid finish`);
}

test('frozen references and three recovery states are valid for each prototype',()=>{
  assert.deepEqual(SEAT_PROTOTYPES.map(l=>l.id),[62,65,66]);
  for(const level of SEAT_PROTOTYPES){
    const frozen=fixture(level.id);assert(frozen,`missing frozen witness L${level.id}`);
    const solved=applyReference(level,frozen.reference);
    assert.equal(solved.placements[level.seatGoals[0].pieceId]!==undefined,true);
    const partial=fromRecovery(level,frozen.recovery.legalMisplacement);
    assert(validLayout(level,partial.placements));assert(validCabinState(level,partial));
    assert(!complete(level,partial.placements));assert(!seatGoalsSatisfied(level,partial.placements));
    const wrong=fromRecovery(level,frozen.recovery.fullWrongSeat);
    assert(validLayout(level,wrong.placements));assert(validCabinState(level,wrong));
    assert(!seatGoalsSatisfied(level,wrong.placements));assert(!complete(level,wrong.placements));
    const undoCase=frozen.recovery.undo,undoAttempt=newAttempt(level);
    if(undoCase.action.type==='turn')assert(turnCabin(level,undoAttempt,undoCase.action.index));
    else assert(move(level,undoAttempt,undoCase.action.id,undoCase.action.pose));
    assert(undo(undoAttempt,level));placementsEqual(undoAttempt.placements,undoCase.expected.placements);
    if(undoCase.expected.cabinTurns)assert.deepEqual(undoAttempt.cabinTurns,undoCase.expected.cabinTurns);
    finishWithHints(level,partial);finishWithHints(level,wrong);finishWithHints(level,undoAttempt);
  }
});

test('L65 seat-first choice is legal but must yield before turning; direct turn remains possible',()=>{
 const level=SEAT_PROTOTYPES.find(l=>l.id===65),frozen=fixture(65),a=newAttempt(level);
 const fixed=structuredClone(a.placements);
 assert(move(level,a,'D',frozen.choices.seatFirst));assert(seatGoalsSatisfied(level,a.placements));
 assert.deepEqual(cabinTurnStatus(level,a).blocked,['D']);
 const hinted=structuredClone(a),hint=nextLinkedHint(level,hinted);assert.equal(hint.type,'remove');assert.equal(hint.id,'D');finishWithHints(level,hinted);
 const before=structuredClone(a);assert.equal(turnCabin(level,a),false);assert.deepEqual(a,before,'rejected turn does not disturb correct placements');
 assert(move(level,a,'D',null));assert.deepEqual(a.placements,fixed,'only D needs to yield');
 assert(turnCabin(level,a));
 // D returns to exactly the same seat and orientation. The insight is timing,
 // not a hidden seat restriction or extra mandatory rotation.
 assert(move(level,a,'D',frozen.choices.seatFirst));assert(seatGoalsSatisfied(level,a.placements));
 for(const step of frozen.reference.filter(s=>s.type==='place'&&s.id!=='D'))assert(move(level,a,step.id,step.pose));
 assert(complete(level,a.placements));
 applyReference(level,frozen.reference); // Players may anticipate the seam and avoid the detour.
});

test('L65 offers a distinct in-cabin seat choice and only one resident orientation can finish',()=>{
 const level=SEAT_PROTOTYPES.find(l=>l.id===65),frozen=fixture(65),a=newAttempt(level);
 const statuses=[];
 for(let i=0;i<4;i++){statuses.push(solve(level,a.placements,150000,{deadline:0}).status);assert(turnCabin(level,a));}
 assert.deepEqual(statuses,['unsolvable','solved','unsolvable','unsolvable'],'turning is necessary even with all movable pieces freely repacked');
 const choice=newAttempt(level);assert(move(level,choice,'D',frozen.choices.insideFirst));assert(seatGoalsSatisfied(level,choice.placements));
 assert(cabinTurnStatus(level,choice).allowed);assert(turnCabin(level,choice));assert(seatGoalsSatisfied(level,choice.placements),'the in-cabin choice rides into another seat-valid orientation');
 assert.notDeepEqual(choice.placements.D,frozen.choices.insideFirst);
 for(const step of frozen.choices.insideFinish)assert(move(level,choice,step.id,step.pose));
 assert(complete(level,choice.placements));
});


test('prototype recipes use existing shapes, exact playable areas and valid unfinished initial states',()=>{
 const canonical=cells=>[0,1,2,3].map(r=>orient(cells,r).map(c=>c.join(',')).sort().join(';')).sort()[0];
 const forms=new Set(PRODUCTION_CAMPAIGN.levels.flatMap(l=>l.pieces.map(p=>canonical(p.cells))));
 for(const l of SEAT_PROTOTYPES){
  assert.equal(new Set(l.board.map(c=>c.join(','))).size,l.board.length);
  assert.equal(l.board.length,l.pieces.reduce((n,p)=>n+p.cells.length,0));
  for(const p of l.pieces){assert(forms.has(canonical(p.cells)));assert.equal(new Set(p.cells.map(c=>c.join(','))).size,p.cells.length);}
  const a=newAttempt(l);assert(validLayout(l,a.placements));assert(validCabinState(l,a));assert(!complete(l,a.placements));
 }
});

test('seeded legal perturbations recover through the actual repeatable hint service within the normal budget',()=>{
 let seed=102;const random=n=>(seed=(seed*1664525+1013904223)>>>0)%n;
 for(const l of SEAT_PROTOTYPES)for(let sample=0;sample<12;sample++){
  const a=newAttempt(l),movable=l.pieces.filter(p=>!p.locked);
  for(let n=0;n<12;n++){
   const p=movable[random(movable.length)],action=random(5);
   if(action===0&&l.cabin)turnCabin(l,a);
   else if(action===1)undo(a,l);
   else move(l,a,p.id,action===2?null:{x:random(l.width),y:random(l.height),r:random(4)});
  }
  const seen=new Set();
  for(let n=0;n<30&&!complete(l,a.placements);n++){
   const signature=JSON.stringify([a.placements,a.cabinTurns,a.rotations]);assert(!seen.has(signature));seen.add(signature);
   const before=structuredClone(a),h=nextLinkedHint(l,a);assert.deepEqual(a,before);assert.equal(h.status,'ready');assert(applyLinkedStep(l,a,h));
  }
  assert(complete(l,a.placements));
 }
});
