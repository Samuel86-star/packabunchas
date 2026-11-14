import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {project,unproject,dragPose,surfacePoint,contains,turnGrip,pair,pairDelta,advanceSpin,magneticCell}=require('./geometry.js');

test('approved grid projections roundtrip at every camera quadrant and both layers',()=>{
 for(const grid of [{ox:160,oy:213,u:30.5,v:15.4,h:29},{ox:195,oy:350,u:46,v:24,h:45}])
  for(let view=0;view<360;view+=90)for(const z of [0,1])for(const q of [[.5,.5,z],[2.5,1.5,z],[-.5,3.5,z]]){
   const out=unproject(project(q,grid,view),z,grid,view);
   q.forEach((n,i)=>assert.ok(Math.abs(out[['x','y','z'][i]]-n)<1e-9));
  }
});

test('visible face contact and drag preserve the grabbed world point',()=>{
 const grid={ox:160,oy:213,u:30.5,v:15.4,h:29},cell=[1,2,1];
 for(const axis of ['X','Y','Z'])for(const direction of [-1,1]){
  const point=cell.map(n=>n+.5);point['XYZ'.indexOf(axis)]=cell['XYZ'.indexOf(axis)]+(direction>0?1:0);
  const screen=project(point,grid,0),grip=surfacePoint(screen,{cell,axis,direction,grid,view:0});
  point.forEach((n,i)=>assert.ok(Math.abs(grip[i]-n)<1e-9));
  const pose=dragPose(screen,grip,0,grid,0);assert.ok(Math.abs(pose.x)<1e-9&&Math.abs(pose.y)<1e-9);
 }
});

test('polygon hit, magnetic capture and two-finger quarter turns are deterministic',()=>{
 assert.equal(contains({x:5,y:5},[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]),true);
 assert.equal(contains({x:15,y:5},[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]),false);
 assert.deepEqual(magneticCell({x:.62,y:0},{x:0,y:0}),{x:0,y:0});
 assert.deepEqual(magneticCell({x:1.4,y:0},{x:1,y:0}),{x:1,y:0});
 const first=pair({x:0,y:0},{x:100,y:0});
 assert.equal(pairDelta(first,pair({x:50,y:-50},{x:50,y:50})).axis,'Z');
 assert.equal(pairDelta(first,pair({x:35,y:0},{x:135,y:0})).axis,'Y');
 assert.equal(pairDelta(first,pair({x:0,y:-35},{x:100,y:-35})).axis,'X');
 assert.equal(advanceSpin(null,'Z',89).turn,0);assert.equal(advanceSpin({axis:'Z',deg:89},'Z',2).turn,1);
});

test('turning the grip follows the rigid body and inverse returns exactly',()=>{
 assert.deepEqual(turnGrip([.25,.5,.75],[[0,0,0]],'X'),[.25,.25,.5]);
 const cells=[[0,0,0],[0,0,1],[1,0,1]],point=[.25,.5,.75];
 const turned=turnGrip(point,cells,'X'),back=turnGrip(turned,[[0,0,0],[0,1,0],[0,1,1]],'X',-1);
 point.forEach((n,i)=>assert.ok(Math.abs(back[i]-n)<1e-9));
});
