import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TRANSFER_CAMPAIGN_LEVELS as levels} from '../transfer-campaign-data.js';
import {TRANSFER_CAMPAIGN as preview} from '../transfer-campaign.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {CAMPAIGN} from '../levels.js';
import {LINKED_CAMPAIGN_LEVELS} from '../linked-campaign-data.js';
import {RELAY_CAMPAIGN_LEVELS} from '../relay-campaign-data.js';
import {newAttempt,complete,validLayout,validCabinState,cabinTurnStatus,turnCabin,holdCabin,move,undo,orient} from '../core.js';
import {nextLinkedHint,applyLinkedStep,planLinked,restoreLinkedHint} from '../linked-hint.js';
import {freshSave,decodeSave,continuationLevel} from '../storage.js';
import {familyPose} from '../crew-family-materials.js';
import {linkedGuide} from '../linked-guide.js';
import {linkedMessage} from '../linked-ui.js';
const candidates=JSON.parse(readFileSync(new URL('../../docs/secondary-development/levels-51-60/candidates.json',import.meta.url))).candidates;
function finish(l,a){
 const seen=new Set();for(let i=0;i<40&&!complete(l,a.placements);i++){
  const before=structuredClone(a),h=nextLinkedHint(l,a);assert.equal(h.status,'ready',`L${l.id}`);assert.deepEqual(a,before,'hint does not play for the user');assert(!seen.has(h.position),'no hint cycle');seen.add(h.position);
  assert(linkedMessage({level:l,a:{...a,hint:h}}).replace(/^下一步：/,'').length<=19);
  assert(applyLinkedStep(l,a,h));assert(validLayout(l,a.placements));assert(validCabinState(l,a));assert.equal(restoreLinkedHint(l,a,h),null);
 }assert(complete(l,a.placements));
}
test('chapter six preserves the first fifty, uses supported art and has ten legal reference/live routes',()=>{
 assert.equal(catalog.levels.length,60);assert.equal(catalog.chapters.length,6);
 assert.deepEqual(catalog.levels.slice(0,50),[...CAMPAIGN.levels,...LINKED_CAMPAIGN_LEVELS,...RELAY_CAMPAIGN_LEVELS]);
 assert.deepEqual(levels.map(l=>l.id),Array.from({length:10},(_,i)=>51+i));
 for(const l of levels){
  assert.equal(l.chapterId,6);assert.equal(l.pieces.filter(p=>p.heavy).length,2);assert.equal(l.board.length,l.pieces.reduce((n,p)=>n+p.cells.length,0));
  for(const p of l.pieces)for(let r=0;r<4;r++)assert(familyPose(p,orient(p.cells,r)),`L${l.id} ${p.id} r${r}`);
  const a=newAttempt(l);assert(validLayout(l,a.placements));assert(validCabinState(l,a));assert(!complete(l,a.placements));
  for(const step of candidates.find(c=>c.id===l.id).referenceSteps)assert(applyLinkedStep(l,a,step));assert(complete(l,a.placements));finish(l,newAttempt(l));
 }
 assert.notEqual(preview.saveKey,catalog.saveKey);assert.notEqual(preview.saveKey,'packabunchas.relay-41-50.v1');
});
test('first-action cues point to the correct turn, switch and release without stale instructions',()=>{
 for(const [id,button]of [[51,'turn-cabin-1'],[52,'hold-1'],[53,'hold-1']]){
  const l=levels.find(l=>l.id===id),a=newAttempt(l);assert.equal(linkedGuide(l,a,{}).button,button);
  const h=nextLinkedHint(l,a);assert.equal(h.button,button);assert(applyLinkedStep(l,a,h));assert.equal(linkedGuide(l,a,{}).stage,id===51?'done':'shift-step');
  assert.equal(linkedGuide(l,newAttempt(l),{cleared:{[id]:true}}).stage,'done');
 }
 const switchState=newAttempt(levels[1]);assert.match(nextLinkedHint(levels[1],switchState).text,/换右舱固定 · 左舱可转/);
 const releaseState=newAttempt(levels[2]);assert.match(nextLinkedHint(levels[2],releaseState).text,/解锁右舱 · 恢复联动/);
});
test('reference paths change decisions: switch, release, borrow, return, recouple and finale handover',()=>{
 const c=id=>candidates.find(c=>c.id===id),e=id=>c(id).evidence;
 assert.deepEqual(e(52).holds.map(h=>[h.from,h.to]),[[0,1]]);
 assert.deepEqual(e(53).holds.map(h=>[h.from,h.to]),[[1,null]]);assert.equal(e(53).turns[0].groups.length,2);
 assert.deepEqual(e(54).transfers.map(t=>[t.from,t.to]),[[0,1],[1,0]]);
 assert.equal(c(55).referenceSteps.length,2);assert.equal(e(55).turns.length,1);
 assert.equal(e(56).removals[0].id,'E');assert.deepEqual(e(56).turns.map(t=>t.groups.length),[2,1]);
 assert.equal(e(57).removals[0].heavy,true);assert(e(57).transfers.some(t=>t.from!==t.to));
 assert.deepEqual(e(58).turns.map(t=>t.groups.length),[1,2]);assert.equal(e(58).turns[1].groups.flatMap(g=>g.heavy).length,2);
 assert.deepEqual(e(59).transfers.filter(t=>t.id==='D').map(t=>[t.from,t.to]),[[0,1],[1,0]]);
 assert.deepEqual(e(60).holds.map(h=>[h.from,h.to]),[[1,0]]);assert.equal(e(60).turns.at(-1).groups.flatMap(g=>g.heavy).length,2);
 assert.equal(levels.at(-1).feedbackStage,6);assert(levels.slice(0,-1).every(l=>l.feedbackStage<6));
});
test('initial latches survive undo, restart and serialization while old levels start coupled',()=>{
 assert(RELAY_CAMPAIGN_LEVELS.every(l=>newAttempt(l).heldCabin===null));
 for(const l of levels){const a=newAttempt(l),initial=structuredClone(a);holdCabin(l,a,a.heldCabin===0?1:0);assert(undo(a,l));assert.equal(a.heldCabin,initial.heldCabin);
  const save=freshSave(catalog);for(let n=1;n<l.id;n++)save.cleared[n]=true;save.current=a;a.hint=nextLinkedHint(l,a);a.assisted=true;save.hintUsed[`${l.id}:1`]=true;
  const decoded=decodeSave(JSON.stringify(save),catalog);assert.equal(decoded.recovered,false);assert.deepEqual(decoded.save.current,a);assert.deepEqual(newAttempt(l),initial);
  for(const held of [0,1]){const s=newAttempt(l);s.heldCabin=held;assert.equal(cabinTurnStatus(l,s,held).allowed,false);}
 }
 const old=freshSave(catalog);for(let n=1;n<=50;n++){old.cleared[n]=true;old.independent[n]=true;}old.hintUsed['48:1']=true;old.learned={turn:true,heavy:true,hold:true};
 const decoded=decodeSave(JSON.stringify(old),catalog);assert.equal(continuationLevel(decoded.save,catalog),51);assert.deepEqual(decoded.save,old);
});
test('live planner recovers from wrong turns, lock switches, legal misplacements and undo',()=>{
 let seed=5160;const rand=n=>{seed=(seed*1664525+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
 for(const l of levels)for(let sample=0;sample<4;sample++){
  const a=newAttempt(l),crew=l.pieces.filter(p=>!p.locked);
  for(let k=0;k<10;k++){const p=crew[rand(crew.length)],op=rand(5);if(op===0)turnCabin(l,a,rand(2));else if(op===1)holdCabin(l,a,rand(2));else if(op===2)undo(a,l);else move(l,a,p.id,op===3?null:{x:rand(6),y:rand(3),r:p.heavy?a.rotations[p.id]:rand(4)});}
  const plan=planLinked(l,a);assert.equal(plan.status,'ready',`L${l.id} sample${sample}`);for(const s of plan.steps)assert(applyLinkedStep(l,a,s));assert(complete(l,a.placements));
 }
});
