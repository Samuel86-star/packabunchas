import test from 'node:test';
import assert from 'node:assert/strict';
import {experiments,make,act,done,stepsFor,levelFor,groups} from '../competitor-lab/model.js';
import {validLayout,validCabinState,solve,snapshot} from '../core.js';

for(const id of Object.keys(experiments))test(`${id}: reference path is legal, reaches its own goal, and undo restores the full starting state`,()=>{
 const a=make(id),initial=id==='JS'?structuredClone(a.tiles):snapshot(a);assert.equal(done(id,a),false);
 for(const step of stepsFor(id)){assert.equal(act(id,a,step),true,JSON.stringify(step));if(id!=='JS'){assert.equal(validLayout(levelFor(id),a.placements),true);assert.equal(validCabinState(levelFor(id),a),true);}}
 assert.equal(done(id,a),true);while(a.history.length)assert.equal(act(id,a,{type:'undo'}),true);
 assert.deepEqual(id==='JS'?a.tiles:snapshot(a),initial);assert.equal(done(id,a),false);
});
test('TK second outline is independently solvable with the same partner shapes',()=>{const a=make('TK',true);assert.deepEqual(levelFor('TK').pieces,levelFor('TK',true).pieces);assert.notDeepEqual(levelFor('TK').board,levelFor('TK',true).board);for(const s of stepsFor('TK',true))assert.equal(act('TK',a,s,true),true);assert.equal(done('TK',a,true),true);});
for(const id of ['UB','FR'])test(`${id}: authored trap is locally legal but cannot be completed while that placement is fixed`,()=>{const a=make(id);assert.equal(act(id,a,experiments[id].trap),true);assert.equal(solve(levelFor(id),a.placements).status,'unsolvable');assert.equal(solve(levelFor(id)).status,'solved');});
test('UK: the initial cross-cabin partner blocks either turn; rejection preserves state; clearing it enables the turn',()=>{const a=make('UK'),before=structuredClone(a);for(const index of [0,1])assert.equal(act('UK',a,{type:'turn',index}),false);assert.deepEqual(a,before);assert.equal(act('UK',a,{type:'rotate',id:'A'}),false);assert.equal(act('UK',a,{type:'move',id:'B',pose:null}),true);assert.equal(act('UK',a,{type:'turn',index:0}),true);});
test('PO: turning directly moves the two heavy partners in opposite directions, not to their joint goal',()=>{const a=make('PO');assert.equal(act('PO',a,{type:'turn',index:0}),true);assert.equal(a.rotations.A,1);assert.equal(a.rotations.B,1);assert.equal(done('PO',a),false);assert.equal(act('PO',a,{type:'rotate',id:'B'}),false);});
test('RR: holding a cabin preserves it while the other turns; undo restores the held state and both phases',()=>{const a=make('RR');act('RR',a,{type:'turn',index:0});act('RR',a,{type:'hold',index:0});const before=snapshot(a);assert.equal(act('RR',a,{type:'turn',index:0}),false);act('RR',a,{type:'turn',index:1});assert.equal(a.cabinTurns[0],1);assert.equal(a.cabinTurns[1],0);act('RR',a,{type:'undo'});assert.deepEqual(snapshot(a),before);});
test('all board experiments reject overlaps and out of bounds without silently moving other partners',()=>{for(const id of Object.keys(experiments).filter(x=>x!=='JS')){const a=make(id),before=structuredClone(a),p=levelFor(id).pieces[0];assert.equal(act(id,a,{type:'move',id:p.id,pose:{x:-10,y:0,r:a.rotations[p.id]}}),false);assert.deepEqual(a,before);}});
test('JS: correct neighbours move together; collision/outside are atomic; undo can split a new group',()=>{
 const a=make('JS');act('JS',a,{type:'photo',id:0,x:1,y:1});const before=structuredClone(a.tiles);act('JS',a,{type:'photo',id:1,x:2,y:1});assert.deepEqual(groups(a).find(g=>g.includes(0)),[0,1]);const merged=structuredClone(a.tiles);
 assert.equal(act('JS',a,{type:'photo',id:0,x:1,y:2}),true);assert.deepEqual(a.tiles[1],[2,2]);act('JS',a,{type:'undo'});assert.deepEqual(a.tiles,merged);
 assert.equal(act('JS',a,{type:'photo',id:0,x:4,y:1}),false);assert.deepEqual(a.tiles,merged);assert.equal(act('JS',a,{type:'photo',id:0,x:0,y:3}),false);assert.deepEqual(a.tiles,merged);
 act('JS',a,{type:'undo'});assert.deepEqual(a.tiles,before);assert.equal(groups(a).length,6);
});
test('HX: no piece can rotate, but all authored fixed orientations permit completion',()=>{const a=make('HX');for(const p of levelFor('HX').pieces)assert.equal(act('HX',a,{type:'rotate',id:p.id}),false);for(const s of stepsFor('HX'))assert.equal(act('HX',a,s),true);assert.equal(done('HX',a),true);});
