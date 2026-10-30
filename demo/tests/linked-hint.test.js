import test from 'node:test';
import assert from 'node:assert/strict';
import {CABIN_LEVELS as LINKED_LEVELS} from './fixtures/cabin-levels.js';
import {PRODUCTION_CAMPAIGN as LINKED_CATALOG} from '../production-campaign.js';
const catalog=LINKED_CATALOG;
import {newAttempt,complete,validCabinState,validLayout,move,turnCabin,holdCabin} from '../core.js';
import {planLinked,nextLinkedHint,applyLinkedStep,hintPosition,restoreLinkedHint} from '../linked-hint.js';
import {freshSave,decodeSave} from '../storage.js';

function finishWithHints(level,a){
 const seen=new Set(),kinds=new Set();
 for(let n=0;n<40&&!complete(level,a.placements);n++){
  const signature=hintPosition(a);assert(!seen.has(signature),'repeated hints must not loop');seen.add(signature);
  const before=structuredClone(a),hint=nextLinkedHint(level,a);assert.deepEqual(a,before,'asking does not play for the user');
  assert.equal(hint.status,'ready');kinds.add(hint.type);
  if(hint.type==='place'&&level.pieces.find(p=>p.id===hint.id).heavy)assert.equal(hint.pose.r,a.rotations[hint.id],'never rotate heavy crew by teleporting');
  assert(applyLinkedStep(level,a,hint));assert(validLayout(level,a.placements));assert(validCabinState(level,a));
 }
 assert(complete(level,a.placements));return kinds;
}
test('six levels can be completed by repeatedly asking for one actual next move',()=>{
 for(const level of LINKED_LEVELS){const kinds=finishWithHints(level,newAttempt(level));assert(kinds.has('turn'));assert(kinds.has('place'));if(level.clutch)assert(kinds.has('hold'));}
});
test('hints replan after either side is fixed, wrong turns and border-crossing crew',()=>{
 for(const level of LINKED_LEVELS.slice(4))for(const side of [0,1]){
  const a=newAttempt(level);holdCabin(level,a,side);turnCabin(level,a,1-side);finishWithHints(level,a);
 }
 const level=LINKED_LEVELS[5],a=newAttempt(level);turnCabin(level,a);turnCabin(level,a);assert(move(level,a,'E',{x:4,y:0,r:0}));
 const plan=planLinked(level,a);assert(plan.steps.some(s=>s.type==='remove'&&s.id==='E'));finishWithHints(level,a);
});
test('a complete plan stays legal from varied user arrangements, including occupied destinations',()=>{
 let seed=701;const random=n=>{seed=(seed*1664525+1013904223)>>>0;return seed%n;};
 for(const level of LINKED_LEVELS)for(let sample=0;sample<8;sample++){
  const a=newAttempt(level);
  for(let n=0;n<15;n++){
   const p=level.pieces.filter(p=>!p.locked)[random(level.pieces.filter(p=>!p.locked).length)];
   const action=random(4);
   if(action===0)turnCabin(level,a,random(level.cabins?.length??1));
   else if(action===1&&level.clutch)holdCabin(level,a,random(2));
   else move(level,a,p.id,action===3?null:{x:random(level.width),y:random(level.height),r:p.heavy?a.rotations[p.id]:random(4)});
  }
  const plan=planLinked(level,a);assert.equal(plan.status,'ready');for(const step of plan.steps)assert(applyLinkedStep(level,a,step));assert(complete(level,a.placements));
 }
});
test('revealed hints survive reload only on their exact valid position; forged or stale actions are rejected',()=>{
 const level=LINKED_LEVELS[4],a=newAttempt(level),save=freshSave(catalog);a.hint=nextLinkedHint(level,a);save.current=a;save.cleared=Object.fromEntries(Array.from({length:a.levelId-1},(_,i)=>[i+1,true]));a.assisted=true;
 const reload=decodeSave(JSON.stringify(save),catalog).save.current;assert.deepEqual(reload.hint,a.hint);
 assert.equal(restoreLinkedHint(level,a,{...a.hint,index:'0'}),null);
 assert.equal(restoreLinkedHint(level,a,{...a.hint,type:'remove',id:'A'}),null);
 assert.equal(restoreLinkedHint(level,a,{...a.hint,type:'place',id:'C',pose:{x:99,y:0,r:0}}),null);
 holdCabin(level,a,1);assert.equal(restoreLinkedHint(level,a,a.hint),null);
 const heavy=LINKED_LEVELS[5],ha=newAttempt(heavy),forged={status:'ready',position:hintPosition(ha),type:'place',id:'D',pose:{x:0,y:0,r:1}};
 assert.equal(restoreLinkedHint(heavy,ha,forged),null);
 const placed=newAttempt(level);for(const step of planLinked(level,placed).steps){applyLinkedStep(level,placed,step);if(step.type==='place'){assert.equal(restoreLinkedHint(level,placed,{status:'ready',position:hintPosition(placed),type:'place',id:step.id,pose:null}),null);break;}}
});
test('budget exhaustion offers no fake next step and leaves the puzzle unchanged',()=>{
 const level=LINKED_LEVELS[5],a=newAttempt(level),before=structuredClone(a);
 assert.equal(nextLinkedHint(level,a,{limit:0}).status,'timeout');assert.deepEqual(a,before);
});
