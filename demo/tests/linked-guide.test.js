import test from 'node:test';
import assert from 'node:assert/strict';
import {CABIN_LEVELS as LINKED_LEVELS} from './fixtures/cabin-levels.js';
import {PRODUCTION_CAMPAIGN as LINKED_CATALOG} from '../production-campaign.js';
import {linkedGuide,learnCabin} from '../linked-guide.js';
import {newAttempt,move,turnCabin,holdCabin,undo,validPlacement,cabinTurnStatus} from '../core.js';
import {freshSave,decodeSave} from '../storage.js';

test('heavy guidance points at a legal loading space, then the real turn control, then retires',()=>{
 const l=LINKED_LEVELS[1],a=newAttempt(l),before=structuredClone(a),g=linkedGuide(l,a);
 assert.equal(g.stage,'load');assert(validPlacement(l,a.placements,g.piece,g.pose));assert.deepEqual(a,before);
 move(l,a,g.piece,g.pose);assert.equal(linkedGuide(l,a).button,'turn-cabin');
 turnCabin(l,a);assert.equal(linkedGuide(l,a).stage,'done');
 const save=freshSave(LINKED_CATALOG);save.current=a;save.cleared=Object.fromEntries(Array.from({length:a.levelId-1},(_,i)=>[i+1,true]));
 assert.equal(linkedGuide(l,decodeSave(JSON.stringify(save),LINKED_CATALOG).save.current).stage,'done');
 undo(a,l);assert.equal(linkedGuide(l,a).stage,'turn');undo(a,l);assert.equal(linkedGuide(l,a).stage,'load');
});

test('heavy guidance never draws an illegal ghost when players turn first or obstruct the cabin',()=>{
 const l=LINKED_LEVELS[1],a=newAttempt(l);turnCabin(l,a);
 const g=linkedGuide(l,a);assert.equal(g.stage,'space');assert(!g.pose);
 assert(move(l,a,'C',{x:0,y:0,r:0}));assert.equal(linkedGuide(l,a).stage,'blocked');
 assert(!linkedGuide(l,a).button);
});

test('holding either side points to the other turn button; toggling alone never counts as learned',()=>{
 const l=LINKED_LEVELS[4];
 for(const held of [0,1]){
  const a=newAttempt(l);assert.equal(linkedGuide(l,a).stage,'hold');
  holdCabin(l,a,held);assert.equal(linkedGuide(l,a).button,held===0?'turn-cabin-1':'turn-cabin');
  holdCabin(l,a,held);assert.equal(linkedGuide(l,a).stage,'hold');
  holdCabin(l,a,held);const before=a.cabinTurns[held];turnCabin(l,a,1-held);
  assert.equal(a.cabinTurns[held],before);assert.equal(linkedGuide(l,a).stage,'done');
  const save=freshSave(LINKED_CATALOG);save.current=a;save.cleared=Object.fromEntries(Array.from({length:a.levelId-1},(_,i)=>[i+1,true]));
  assert.equal(linkedGuide(l,decodeSave(JSON.stringify(save),LINKED_CATALOG).save.current).stage,'done');
  undo(a,l);assert.equal(linkedGuide(l,a).stage,'solo');
 }
 assert.equal(linkedGuide(LINKED_LEVELS[5],newAttempt(LINKED_LEVELS[5])),null);
});


test('only successful mechanism use retires teaching, and validated progress survives reload',()=>{
 const save=freshSave(LINKED_CATALOG);
 for(const index of [1,4]){
  const level=LINKED_LEVELS[index],a=newAttempt(level);save.current=a;save.cleared=Object.fromEntries(Array.from({length:a.levelId-1},(_,i)=>[i+1,true]));
  if(index===1){const guide=linkedGuide(level,a);move(level,a,guide.piece,guide.pose);}else holdCabin(level,a,0);
  const target=index===1?0:1,status=cabinTurnStatus(level,a,target);assert(status.allowed);
  turnCabin(level,a,target);learnCabin(level,a,save,status);undo(a,level);
  assert.equal(linkedGuide(level,a,save).stage,'done');
  const restored=decodeSave(JSON.stringify(save),LINKED_CATALOG).save;
  assert.equal(linkedGuide(level,newAttempt(level),restored).stage,'done');
 }
 assert.deepEqual(save.learned,{turn:true,heavy:true,hold:true});
 const malformed=decodeSave(JSON.stringify({...save,learned:{turn:'yes',heavy:1,hold:false,unknown:true}}),LINKED_CATALOG).save;
 assert.deepEqual(malformed.learned,{});
});
