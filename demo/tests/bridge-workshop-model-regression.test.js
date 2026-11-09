import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../fusion-lab/bridge.js';
import {create,step,encode,decode,validState} from '../bridge-workshop/model.js';
import {SOLUTIONS} from '../bridge-workshop/solution-data.js';
import {enumerateSolutions} from '../tools/generate-bridge-solutions.mjs';
import {rejectCause} from '../fusion-lab/voxel-rules.js';

const check=m=>{assert.equal(m.session.moves,m.session.history.length+(m.session.dropped||0));assert(m.session.history.every(validState));assert(validState(m.session.state));return decode(encode(m));};
const place=(m,id,p)=>step(step(step(m,{type:'begin',id}),{type:'move',pose:p}),{type:'release'});
test('generated solutions exactly match complete ordered enumeration',()=>assert.deepEqual(SOLUTIONS,enumerateSolutions()));
test('bounded history survives observation, placement, trial and repeated undo with serialization',()=>{
 let m=create();
 for(let i=0;i<260;i++)m=step(m,{type:'turn',id:'A',axis:'X'});
 m=check(m);assert.equal(m.session.history.length,200);assert.equal(m.session.dropped,60);
 for(const e of [{type:'place',value:1},{type:'cam',view:2,elev:1},{type:'place',value:0},{type:'trial'}])m=check(step(m,e));
 m=check(step(m,{type:'undo'}));
 // Rotate to the first generated solution and place each body through the drag path.
 for(const id of B.IDS){
  const target=SOLUTIONS[0];
  // Start from a valid state with the selected solution's orientation using legal turns.
  const queue=[[m.session.state.turns[id],[]]],seen=new Set([queue[0][0]]);let path;
  for(const [r,steps] of queue){if(r===target.turns[id]){path=steps;break;}for(const axis of ['X','Y','Z']){const cs=B.turn(B.ORIENTATIONS[id][r],axis),n=B.ORIENTATIONS[id].findIndex(o=>JSON.stringify(o)===JSON.stringify(cs));if(!seen.has(n)){seen.add(n);queue.push([n,[...steps,axis]]);}}}
  for(const axis of path)m=check(step(m,{type:'turn',id,axis}));
  m=check(place(m,id,target.poses[id]));assert(m.session.state.poses[id]);
 }
 m=check(step(m,{type:'trial'}));assert(m.session.state.report.ok);assert.equal(m.session.history.length,200);
 for(let i=0;i<200;i++)m=check(step(m,{type:'undo'}));
 assert.equal(m.session.history.length,0);assert.equal(m.session.moves,m.session.dropped);assert.equal(step(m,{type:'undo'}).session,m.session);
});
test('completed hint is informational and never creates an invalid turn',()=>{
 let m=create();const sol=SOLUTIONS[0];m={...m,session:{...m.session,state:{...m.session.state,poses:structuredClone(sol.poses),turns:structuredClone(sol.turns)}}};
 const before=m.session;m=step(m,{type:'hint'});assert.equal(m.session,before);assert.equal(m.hint.id,null);check(m);m=step(m,{type:'hint'});assert.equal(m.session,before);check(m);
});
test('occupied layer is classified as collision rather than vertical extent',()=>{
 const sol=SOLUTIONS[0],s={...B.create(),poses:{A:sol.poses.A,B:sol.poses.B},turns:sol.turns};
 const result=rejectCause(B,B.BOUNDS,B.cells,B.fits,s,'C',sol.poses.A,sol.turns.C);
 assert.equal(result.code,'overlap');
});
test('legacy oversized history is fully validated then trimmed without losing move count',()=>{
 let m=create();for(let i=0;i<210;i++)m=step(m,{type:'turn',id:'A',axis:'X'});
 const raw=JSON.parse(encode(m));
 // Simulate an old placement path that retained more than the current cap.
 raw.session.history=[...Array.from({length:25},()=>structuredClone(raw.session.history[0])),...raw.session.history];
 raw.session.moves+=25;
 const invalid=structuredClone(raw);invalid.session.history[0].turns.A=999;
 assert.throws(()=>decode(JSON.stringify(invalid)));
 const restored=decode(JSON.stringify(raw));
 assert.equal(restored.session.history.length,200);assert.equal(restored.session.dropped,35);assert.equal(restored.session.moves,235);
 assert.deepEqual(decode(encode(restored)).session,restored.session);
});
test('250 placements alone obey the history cap and survive roundtrip',()=>{
 let m=create();
 for(let i=0;i<250;i++)m=place(m,'B',{x:i%2,y:0,z:0});
 assert.equal(m.session.moves,250);assert.equal(m.session.history.length,200);assert.equal(m.session.dropped,50);
 m=check(m);m=check(step(m,{type:'undo'}));assert.equal(m.session.moves,249);assert.equal(m.session.dropped,50);
});
