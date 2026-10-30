import test from 'node:test';
import assert from 'node:assert/strict';
import {CABIN_LEVELS as LINKED_LEVELS} from './fixtures/cabin-levels.js';
import {PRODUCTION_CAMPAIGN as LINKED_CATALOG} from '../production-campaign.js';
import {newAttempt,holdCabin,turnCabin,undo,move,cabinTurnStatus} from '../core.js';
import {clutchStates,controlIcon,cabinControlGeometry,clutchBrackets} from '../linked-clutch.js';
import {linkedLayout} from '../linked-ui.js';

test('hold, swap, release and undo advertise exactly the cabins allowed by the mechanics',()=>{
 for(const level of LINKED_LEVELS.slice(4)){
  const a=newAttempt(level),ui={level,a,save:{},time:1000};
  for(const held of [0,1,null]){
   holdCabin(level,a,held??1);const poses=structuredClone(a.placements),states=clutchStates(ui);
   assert.deepEqual(states.map(s=>s.held),[held===0,held===1]);
   assert(states.every(s=>s.coupled===(held===null)));
   for(const i of [0,1])assert.equal(!states[i].held&&!states[i].blocked,cabinTurnStatus(level,a,i).allowed);
   assert.deepEqual(a.placements,poses);
  }
  undo(a,level);assert.deepEqual(clutchStates(ui).map(s=>s.held),[false,true]);
  const status=cabinTurnStatus(level,a,0);turnCabin(level,a,0);ui.cabinMotion={groups:status.groups};
  assert.deepEqual(clutchStates(ui).map(s=>s.turns),[1,0]);
 }
});

test('switching opens the old latch and closes the new, while reduced/feedback-off states settle immediately',()=>{
 const level=LINKED_LEVELS[5],a=newAttempt(level);holdCabin(level,a,0);holdCabin(level,a,1);
 const ui={level,a,time:130,save:{},resonance:{at:0,impact:{type:'hold',held:1}}};
 assert.deepEqual(clutchStates(ui).map(s=>[s.held,s.latch,s.changing]),[[false,.5,true],[true,.5,true]]);
 for(const options of [{time:400},{reduced:true},{save:{feedback:false}}]){
  const states=clutchStates({...ui,...options});assert.deepEqual(states.map(s=>[s.held,s.latch,s.changing]),[[false,1,false],[true,0,false]]);
 }
});

test('cross-border obstruction never advertises a successful turn',()=>{
 const level=LINKED_LEVELS[5],a=newAttempt(level);turnCabin(level,a);turnCabin(level,a);assert(move(level,a,'E',{x:4,y:0,r:0}));
 const ui={level,a,time:0};assert(clutchStates(ui).every(s=>s.blocked));
 holdCabin(level,a,0);assert.equal(clutchStates(ui)[0].held,true);assert.equal(clutchStates(ui)[1].blocked,true);
});

test('swap and release immediately gray only the fixed rotation icon throughout the clamp animation',()=>{
 const level=LINKED_LEVELS[5],a=newAttempt(level);holdCabin(level,a,0);
 const geometry=linkedLayout(level,a,{scale:320/390,logicalHeight:480/(320/390)});
 for(const held of [1,null]){
  holdCabin(level,a,1);
  for(const time of [0,130,260])for(const i of [0,1]){
   const calls=[],c=new Proxy({},{get:(_,key)=>(...args)=>calls.push([key,...args]),set:(_,key,value)=>{calls.push([key,value]);return true;}});
   const ui={level,a,geometry,time,save:{},resonance:{at:0,impact:{type:'hold'}}};
   controlIcon(c,ui,i,'turn',0,0,1);
   assert(calls.some(x=>x[0]==='strokeStyle'&&x[1]===(i===held?'#5c7d86':i?'#a4eaff':'#ffe4a0')));
  }
 }
});

test('small-cabin turn centre sits on the corner while locks and fixed brackets remain attached',()=>{
 const level=LINKED_LEVELS[5],a=newAttempt(level);holdCabin(level,a,1);
 const v={scale:320/390,logicalHeight:480/(320/390)},geometry=linkedLayout(level,a,v),ui={level,a,geometry,mode:'play',time:1000,save:{feedback:false}};
 const calls=[],c=new Proxy({},{get:(_,key)=>(...args)=>calls.push([key,...args]),set:(_,key,value)=>{calls.push([key,value]);return true;}});
 const group=cabinControlGeometry(level,geometry.board,v.scale,1);
 assert.equal(group.turnCenterY,geometry.board.y);
 assert(Math.abs((group.turnY+group.turnH-geometry.board.y)*v.scale-14)<1e-9);
 assert(group.holdY+group.h<=geometry.board.y+1e-9);clutchBrackets(c,ui,geometry.board);
 assert(calls.filter(x=>x[0]==='lineTo').length>=8);
});
