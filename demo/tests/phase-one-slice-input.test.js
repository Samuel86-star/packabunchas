import test from 'node:test';
import assert from 'node:assert/strict';
import * as input from '../phase-one/slice-input.js';
import {createSignalGame} from '../phase-one/signal.js';
import {applyStroke,initialTracks} from '../starport-convoy/model.js';
import {LEVELS} from '../starport-convoy/levels.js';
const grid={x:45,y:32,u:54,cols:5,rows:4},point=(x,y)=>({x:grid.x+(x+.5)*grid.u,y:grid.y+(y+.5)*grid.u});
const {strokeSegment}=input;
test('coalesced straight movement preserves every crossed cell in either direction',()=>{
 assert.deepEqual(strokeSegment(grid,point(1,3),point(4,3)),{ok:true,cells:[[1,3],[2,3],[3,3],[4,3]]});
 assert.deepEqual(strokeSegment(grid,point(4,3),point(1,3)).cells,[[4,3],[3,3],[2,3],[1,3]]);
 const level=LEVELS[0],path=[[0,2],[1,2],...strokeSegment(grid,point(1,3),point(4,3)).cells,[4,2]];
 assert.equal(applyStroke(level,initialTracks(level),path).ok,true);
});

const paper={x:26,y:12,w:308,h:196,u:28,cols:11,rows:7,camera:{x:0,y:0}};
const tray={x:12,y:220,w:336,h:104};
const diagram={hits:[{...paper,type:'grid'},{x:26,y:12,w:56,h:84,type:'piece',placed:true,id:'A'}]};
const game=createSignalGame('signal:01');
const start=game.create();
const fits=(id,pose)=>game.fits(start,id,pose);

test('signal locks the card at its visible edge, including when the pointer leaves that card',()=>{
 const from={x:81.5,y:32},to={x:137.5,y:32};
 const hit=input.signalHitAt(diagram,from);
 assert.equal(hit.id,'A');
 assert.equal(input.signalHitAt(diagram,{x:82,y:32}).type,'grid');
 const active=input.beginSignalGesture(hit,from,paper,start,8);
 input.updateSignalGesture(active,to,paper,fits);
 assert.equal(active.mode,'card');
 assert.deepEqual(active.preview,{id:'A',x:2,y:0,r:0,valid:true});
 assert.deepEqual(input.finishSignalGesture(active,to,{paper,tray,hit:input.signalHitAt(diagram,to),elapsed:200,fits}).action,
  {type:'place',id:'A',x:2,y:0});
 assert.deepEqual(input.finishSignalGesture(active,{x:100,y:250},{paper,tray,fits}).action,{type:'return',id:'A'});
 assert.equal(input.finishSignalGesture(active,{x:100,y:215},{paper,tray,fits}).action,undefined);
});

test('signal blank drag stays a pan over cards and cannot become a tap after returning',()=>{
 const from={x:100,y:32},overCard={x:56,y:32};
 const blank=input.signalHitAt(diagram,from);
 const active=input.beginSignalGesture(blank,from,paper,start,8);
 input.updateSignalGesture(active,overCard,paper,fits);
 assert.equal(active.mode,'pan');
 assert.deepEqual(input.finishSignalGesture(active,overCard,{paper,tray,hit:input.signalHitAt(diagram,overCard),elapsed:180,fits}).action,
  {type:'pan',dx:2,dy:0});
 input.updateSignalGesture(active,from,paper,fits);
 assert.deepEqual(input.finishSignalGesture(active,from,{paper,tray,hit:blank,elapsed:200,fits}),{});
 const tap=input.beginSignalGesture(blank,from,paper,start,8);
 assert.deepEqual(input.finishSignalGesture(tap,from,{paper,tray,hit:blank,elapsed:200,fits}),{blankTap:true});
 assert.deepEqual(input.finishSignalGesture(tap,from,{paper,tray,hit:blank,elapsed:301,fits}),{});
 assert.deepEqual(input.finishSignalGesture(tap,{x:109,y:32},{paper,tray,hit:blank,elapsed:100,fits}),{});
});

test('signal commits the last visible geometry preview and never substitutes a different landing',()=>{
 for(const id of ['signal:01','signal:02']){
  const rules=createSignalGame(id),state=rules.create(),canPlace=(card,pose)=>rules.fits(state,card,pose);
  const from={x:60,y:254},hit={type:'piece',id:'E',card:{x:43,y:237,w:34,h:51,u:17}};
  const active=input.beginSignalGesture(hit,from,paper,state,8);
  input.updateSignalGesture(active,{x:110,y:54},paper,canPlace);
  input.updateSignalGesture(active,{x:125,y:54},paper,canPlace);
  assert.deepEqual(active.preview,{id:'E',x:2,y:1,r:0,valid:true});
  const release={x:151,y:54};
  const options={paper,tray,hit:{type:'grid'},elapsed:250,fits:canPlace};
  const result=input.finishSignalGesture(active,release,options);
  assert.deepEqual(result.action,{type:'place',id:'E',x:2,y:1});
  const placed=rules.reduce(state,result.action).state;
  assert.deepEqual(placed.poses.E,{x:2,y:1,r:0});
  assert.ok(rules.inspect(placed).bad.some(edge=>edge.a==='E'||edge.b==='E'),'bad seams remain legal trial placements');
  const rechecked=input.finishSignalGesture(active,release,{...options,fits:()=>false});
  assert.equal(rechecked.action,undefined);
  assert.equal(rechecked.reason,'overlap');
  const outside={x:paper.x-1,y:54};
  assert.equal(input.finishSignalGesture(active,outside,options).reason,'outside-paper');
  assert.equal(input.finishSignalGesture(active,outside,options).action,undefined);
  input.updateSignalGesture(active,{x:54,y:54},paper,canPlace);
  assert.equal(active.preview.valid,false);
  assert.equal(input.finishSignalGesture(active,{x:54,y:54},options).reason,'overlap');
  assert.equal(input.finishSignalGesture(active,{x:54,y:54},options).action,undefined);
  assert.equal(input.finishSignalGesture(active,outside,options).reason,'outside-paper');
 }
});
test('fractional camera snapping never persists negative zero coordinates',()=>{
 const gesture={mode:'card',id:'E',from:{x:0,y:0},threshold:8,drag:true,grab:{x:0,y:0},r:0,preview:null};
 input.updateSignalGesture(gesture,{x:paper.x+paper.u*.1,y:paper.y+paper.u},{...paper,camera:{x:-.2,y:0}},()=>true);
 assert.deepEqual(gesture.preview,{id:'E',x:0,y:1,r:0,valid:true});
 assert.equal(Object.is(gesture.preview.x,-0),false);
});

test('outside, nonfinite and diagonal shortcuts cannot synthesize a legal route',()=>{
 for(const end of [{x:-100,y:100},{x:NaN,y:100},point(5,3)])assert.equal(strokeSegment(grid,point(1,3),end).ok,false);
 const diagonal=strokeSegment(grid,point(1,2),point(2,3));assert.equal(diagonal.ok,true);
 assert.equal(applyStroke(LEVELS[0],initialTracks(LEVELS[0]),diagonal.cells).ok,false);
});
