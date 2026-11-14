import test from 'node:test';
import assert from 'node:assert/strict';
import {createSignalGame} from '../phase-one/signal.js';
import {loadGame} from '../phase-one/games.js';

test('legacy tray pages default to four cards and survive serialization',async()=>{
 const game=await loadGame('signal:01');
 const initial=game.createSession();
 const legacy=game.applyAction(initial,{type:'signal-page',page:1}).session;
 assert.equal(legacy.trayPage,1);
 assert.equal(legacy.trayPageSize,undefined);
 assert.deepEqual(game.decode(game.encode(legacy)),legacy);
 assert.equal(game.rules.trayPageSize,4);
});

test('three-card pages remain valid at four loose cards and persist their capacity',async()=>{
 const game=await loadGame('signal:01');
 const placed=game.applyAction(game.createSession(),{type:'place',id:'E',x:0,y:12}).session;
 const small=game.applyAction(placed,{type:'signal-page',page:1,pageSize:3}).session;
 assert.equal(small.trayPage,1);
 assert.equal(small.trayPageSize,3);
 assert.deepEqual(game.decode(game.encode(small)),small);
 const clamped=game.applyAction(small,{type:'place',id:'F',x:0,y:15}).session;
 assert.equal(clamped.trayPage,undefined,'three loose cards leave only one page');
 assert.equal(clamped.trayPageSize,3,'clamping does not erase the viewport capacity');
});

test('five-card pages and capacity-only migration produce valid sessions',async()=>{
 const game=await loadGame('signal:01');
 const initial=game.createSession();
 const wide=game.applyAction(initial,{type:'signal-page',page:0,pageSize:5}).session;
 assert.notEqual(wide,initial);
 assert.equal(wide.trayPage,undefined);
 assert.equal(wide.trayPageSize,5);
 assert.equal(wide.history.length,0,'pagination is view state, not undo history');
 assert.deepEqual(game.decode(game.encode(wide)),wide);
 const rejected=game.applyAction(wide,{type:'signal-page',page:0,pageSize:2}).session;
 assert.equal(rejected,wide);
});

test('legacy four-card records still load beside current three-card records',()=>{
 const game=createSignalGame('signal:01');
 const initial=game.createSession();
 const legacy=game.applyAction(initial,{type:'signal-page',page:1}).session;
 const current=game.applyAction(initial,{type:'signal-page',page:1,pageSize:3}).session;
 assert.equal(legacy.trayPageSize,undefined);
 assert.equal(current.trayPageSize,3);
 assert.equal(game.applyAction(legacy,{type:'signal-page',page:1}).session,legacy);
});
