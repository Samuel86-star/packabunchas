import test from 'node:test';
import assert from 'node:assert/strict';
import {seatGoalView,seatTagAnchor,seatTagGeometry,paintSeatStamp,paintSeatCorners,paintSeatTag} from '../seat-ui.js';
import {orient} from '../core.js';
const level={board:[[0,0],[1,0],[0,1],[1,1]],pieces:[{id:'A',cells:[[0,0],[1,0]]},{id:'B',cells:[[0,0],[1,0]]}],seatGoals:[{pieceId:'A',cell:[1,0]}]};
const ui=(placements,extra={})=>({level,a:{placements},...extra});
test('seat matches covered cells rather than piece origin and tracks live layout',()=>{
 assert.equal(seatGoalView(ui({A:{x:0,y:0,r:0}})).satisfied,true);
 assert.equal(seatGoalView(ui({B:{x:0,y:0,r:0}})).satisfied,false);
 assert.equal(seatGoalView(ui({B:{x:0,y:0,r:0}},{selected:'A'})).selected,true);
 assert.equal(seatGoalView(ui({A:{x:0,y:0,r:0}},{drag:{id:'A'}})).occupiedBy,null);
 assert.equal(seatGoalView(ui({A:{x:0,y:0,r:0}},{returning:{id:'A'}})).satisfied,false);
});
test('seat world position remains fixed during cabin motion without premature success',()=>{
 const s=seatGoalView(ui({A:{x:0,y:0,r:0}},{cabinMotion:{elapsed:100}}));
 assert.deepEqual(s.cell,[1,0]);assert.equal(s.satisfied,false);
 assert.equal(seatGoalView({...ui({}),level:{...level,seatGoals:undefined}}),null);
 assert.equal(seatGoalView({...ui({}),level:{...level,seatGoals:[{pieceId:'X',cell:[1,0]}]}}),null);
});
test('cloth tag anchors to top occupied corner across rotations, not a concave hole',()=>{
 for(let r=0;r<4;r++){
  const cells=orient([[0,0],[0,1],[1,1]],r),a=seatTagAnchor(cells);
  assert(cells.some(([x,y])=>x===Math.floor(a.x)&&y===Math.floor(a.y)));
  assert.equal(Math.floor(a.y),0);
 }
});
function recorder(){const calls=[];return new Proxy({calls,globalAlpha:1},{get(o,k){return k in o?o[k]:(...args)=>calls.push([k,...args]);}});}
test('occupied seat avoids painting a grid over fabric, selected target exposes only world corners',()=>{
 const c=recorder(),b={x:20,y:30,u:40};
 const s=seatGoalView(ui({B:{x:0,y:0,r:0}},{selected:'A'}));
 paintSeatStamp(c,b,s);assert.equal(c.calls.length,0);
 paintSeatCorners(c,b,s);assert.equal(c.calls.filter(a=>a[0]==='stroke').length,4);
 assert.equal(c.calls.filter(a=>a[0]==='rect'||a[0]==='strokeRect').length,0);
 paintSeatTag(c,[[0,0],[1,0]],30,false);
 assert(c.calls.some(a=>a[0]==='rect'));
});

test('phone cloth tag retains at least 14 by 10 physical pixels above the face',()=>{
 for(const scale of [320/390,1,430/390])for(const u of [18,24,40,60])for(let r=0;r<4;r++){
  const cells=orient([[0,0],[0,1],[1,1]],r),g=seatTagGeometry(cells,u,scale);
  assert(g.w*scale>=14-1e-9);assert(g.h*scale>=10-1e-9);
  assert(g.y+g.h<=u*.25+1e-9,'larger patch grows above the face');
 }
});
test('temporarily occupied seat remains visible without target selection, with stronger focus when selected',()=>{
 const b={x:20,y:30,u:40},seat=seatGoalView(ui({B:{x:0,y:0,r:0}})),c=recorder();
 paintSeatCorners(c,b,seat);
 assert.equal(c.calls.filter(a=>a[0]==='stroke').length,4);assert.equal(c.globalAlpha,.65);
 assert.equal(c.strokeStyle,'#795c3c');const width=c.lineWidth;
 const focus=recorder();paintSeatCorners(focus,b,{...seat,selected:true});
 assert(focus.lineWidth>width);assert.equal(focus.globalAlpha,1);assert.equal(focus.strokeStyle,'#f7dfae');
 assert.equal(c.calls.filter(a=>a[0]==='rect'||a[0]==='strokeRect').length,0);
});
