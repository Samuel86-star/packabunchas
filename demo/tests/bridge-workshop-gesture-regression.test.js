import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../fusion-lab/bridge.js';
import {advanceSpin,aroundGrip,rotAxis,pair,pairDelta,turnGrip,project,dragPose} from '../bridge-workshop/gestures.js';
import {layout} from '../bridge-workshop/view.js';
test('one two-finger contact keeps its axis, and a new contact can choose another',()=>{
 let next=advanceSpin(null,'X',45);next=advanceSpin(next.spin,'Y',45);assert.equal(next.turn,0);assert.deepEqual(next.spin,{axis:'X',deg:45});next=advanceSpin(next.spin,'X',45);assert.equal(next.turn,1);assert.equal(next.spin.deg,0);
 assert.deepEqual(advanceSpin(null,'Y',45).spin,{axis:'Y',deg:45});
 const before=pair({x:0,y:0},{x:100,y:0}),after=pair({x:50,y:1},{x:150,y:1});
 assert.equal(pairDelta(before,after,'X').axis,'X');assert(pairDelta(before,after,'X').degrees<0);
});
test('long alternating motion has constant-size residual and no phantom quarter turns',()=>{
 let spin=null,turns=0;for(let i=0;i<20000;i++){const next=advanceSpin(spin,'Z',i%2?-5:5);spin=next.spin;turns+=Math.abs(next.turn);}
 assert.deepEqual(spin,{axis:'Z',deg:0});assert.equal(turns,0);
});
test('continuous mesh rotation keeps the actual gripped point under the pointer',()=>{
 const g={ox:150,oy:220,u:34,v:17,h:34};
 for(const id of B.IDS)for(const cells of B.ORIENTATIONS[id])for(const axis of ['X','Y','Z'])for(const deg of [-89,-45,1,45,89]){
  const grip=cells[0].map(n=>n+.4),p={x:160,y:250},pose=dragPose(p,grip,0,g,30,false),v=aroundGrip(grip,rotAxis(axis,deg),grip).map((n,i)=>n+[pose.x,pose.y,pose.z][i]),at=project(v,g,30);
  assert(Math.abs(at.x-p.x)<1e-8&&Math.abs(at.y-p.y)<1e-8);
 }
});
test('quarter-turn commit preserves projected vertex set at the same grip',()=>{
 const g={ox:150,oy:220,u:34,v:17,h:34},p={x:160,y:250};
 const pixels=(cells,grip,axis,deg)=>{const pose=dragPose(p,grip,0,g,0,false);return cells.flatMap(c=>Array.from({length:8},(_,i)=>{const v=aroundGrip(c.map((n,j)=>n+((i>>j)&1)),rotAxis(axis,deg),grip).map((n,j)=>n+[pose.x,pose.y,pose.z][j]),q=project(v,g,0);return [q.x.toFixed(5),q.y.toFixed(5)].join(',')})).sort();};
 for(const id of B.IDS)for(const cells of B.ORIENTATIONS[id])for(const axis of ['X','Y','Z']){const grip=cells[0].map(n=>n+.4),next=turnGrip(grip,cells,axis);assert.deepEqual(pixels(cells,grip,axis,90),pixels(B.turn(cells,axis),next,axis,0));}
});
test('compact layout keeps drawer, controls and bottom exit within 500px',()=>{
 for(const [w,h]of [[320,500],[320,568],[390,844]]){const l=layout(w,h);assert(l.exit+44<=h);assert(l.drawer.y+l.drawer.h<l.actions);for(const r of l.layers){assert(r.y+r.h<=l.drawer.y);assert(r.x>=l.stage.x);assert(r.w>=44&&r.h>=44);}assert(l.g.u>0);}
});
