import test from 'node:test';import assert from 'node:assert/strict';
import * as B from '../fusion-lab/bridge.js';
import {create,step,encode,decode,orientation,candidate,validState,hint} from '../bridge-workshop/model.js';
import {pair,pairDelta,project,unproject,surfacePoint,dragPose,turnGrip} from '../bridge-workshop/gestures.js';
import {layout} from '../bridge-workshop/view.js';
function grab(m,id){return step(m,{type:'begin',id});}
function move(m,id,p){m=grab(m,id);m=step(m,{type:'move',pose:p});return step(m,{type:'release'});}
function solved(){let m=create();for(const a of B.solution){if(a.type==='rotate')m=step(m,{type:'turn',id:a.id,axis:a.axis});else if(a.type==='place')m=move(m,a.id,a);else m=step(m,a);}return m;}
test('pointer-down immediately holds material, no select or confirmation phase',()=>{const m=grab(create(),'A');assert.equal(m.drag.id,'A');assert.equal(B.inspect(m.session.state).count,0);assert.equal(m.session.history.length,0);assert(!('pending' in m));});
test('one continuous grab/three turns/drop reaches the original five-voxel witness',()=>{let m=grab(create(),'A');for(let i=0;i<3;i++)m=step(m,{type:'turn',axis:'X'});assert.equal(m.session.history.length,3);assert.equal(B.inspect(m.session.state).count,0);m=step(m,{type:'move',pose:{x:0,y:0,z:0}});assert(candidate(m).valid);assert.equal(B.inspect(m.session.state).count,0);m=step(m,{type:'release'});assert.equal(m.drag,null);assert(m.collapsed);assert.equal(m.session.history.length,4);assert.deepEqual(B.cells(m.session.state,'A').sort(),[[0,0,0],[0,0,1],[0,1,0],[0,2,0],[1,0,1]].sort());m=step(m,{type:'undo'});assert.equal(B.inspect(m.session.state).count,0);m=step(m,{type:'undo'});assert.equal(m.session.history.length,2);});
test('rejected shelf release preserves rotated orientation/history, adds no phantom drop',()=>{let m=grab(create(),'A');m=step(m,{type:'turn',axis:'X'});const before=m.session;m=step(m,{type:'move',pose:{x:3,y:0,z:0}});assert(!candidate(m).valid);m=step(m,{type:'release'});assert.equal(m.session,before);assert.equal(m.outcome,'bounce');assert.equal(m.drag,null);});
test('invalid placed drag restores exact origin; in-flight turns and recovery are undoable legal states',()=>{let m=grab(solved(),'A'),original=structuredClone(m.session.state);m=step(m,{type:'turn',axis:'X'});assert(!m.session.state.poses.A);assert(m.drag.turned);m=step(m,{type:'move',pose:{x:9,y:9,z:0}});m=step(m,{type:'release'});assert.deepEqual(m.session.state.poses,original.poses);assert.deepEqual(m.session.state.turns,original.turns);assert.equal(m.session.state.report,null);assert(m.session.history.every(validState));assert(validState(m.session.state));m=step(m,{type:'undo'});assert(!m.session.state.poses.A);assert(validState(m.session.state));});
test('placed cancel without rotation never changes state or trial report',()=>{const start=solved();let m=grab(start,'B');m=step(m,{type:'move',pose:{x:0,y:0,z:1}});m=step(m,{type:'cancel'});assert.equal(m.session,start.session);});
test('direct face tap rejects colliding turn atomically',()=>{let m=solved();const before=m.session;m=step(m,{type:'turn',id:'A',axis:'X'});assert.equal(m.session,before);assert.equal(m.outcome,'blocked-turn');});
test('a rejected drop names its cause instead of showing a bare cross',()=>{
 // Three cells tall: no layer can take it, and the player is told to turn it.
 let m=step(create(),{type:'begin',id:'C'});
 m=step(m,{type:'move',pose:{x:0,y:0,z:0}});
 assert.equal(candidate(m).valid,false);
 assert.equal(candidate(m).reason.code,'thick');
 // C lies flat, and flat C is the shape that completes the upper deck.
 m=step(m,{type:'turn',axis:'X',direction:-1});
 assert.equal(m.session.state.turns.C,8,'C lies flat in the shape that completes the deck');
 m=step(m,{type:'move',pose:{x:0,y:0,z:1}});
 assert.equal(candidate(m).valid,true);
 assert.equal(candidate(m).reason,null);
 // B is two cells thick, so the upper layer cannot take it anywhere at all.
 let b=step(create(),{type:'begin',id:'B'});
 b=step(b,{type:'move',pose:{x:0,y:0,z:1}});
 assert.equal(candidate(b).valid,false);
 assert.equal(candidate(b).reason.code,'layer');
 assert.match(candidate(b).reason.text,/下层/,'the reason names the layer to move to');
 b=step(b,{type:'move',pose:{x:0,y:0,z:0}});
 assert.equal(candidate(b).valid,true);
 // A as the west column leaves B a place, but not at every position.
 let a=step(create(),{type:'begin',id:'A'});
 a=step(a,{type:'turn',axis:'X',direction:-1});
 assert.equal(a.session.state.turns.A,11);
 a=step(a,{type:'move',pose:{x:0,y:0,z:0}});
 assert.equal(candidate(a).valid,true);
 a=step(a,{type:'release'});
 let c=step(a,{type:'begin',id:'B'});
 c=step(c,{type:'move',pose:{x:2,y:0,z:0}});
 assert.equal(candidate(c).reason.code,'bounds');
 c=step(c,{type:'move',pose:{x:0,y:0,z:0}});
 assert.equal(candidate(c).reason.code,'overlap');
 assert.equal(candidate(c).reason.with,'A');
});
test('the hint coaches first: it turns the piece, shows the target, and places it on the next press',()=>{
 let m=create();
 assert.match(hint(m).text,/A/);
 m=step(m,{type:'hint'});
 assert.equal(m.session.state.turns.A,11,'the piece is turned so the shape it needs is visible');
 assert(m.hint&&m.hint.stage==='guide','the target is staged for the player to drag to');
 assert(!m.session.state.poses.A,'the first press coaches, it does not place');
 m=step(m,{type:'hint'});
 assert(m.session.state.poses.A,'the second press puts it where the ghost was');
 assert.equal(m.session.history.length,2,'turning and placing are separate undo steps');
 m=step(m,{type:'hint'});m=step(m,{type:'hint'});m=step(m,{type:'hint'});m=step(m,{type:'hint'});
 assert.equal(B.inspect(m.session.state).count,3);
 assert(B.complete(step(m,{type:'trial'}).session.state),'guided hints then a trial finish the level');});
test('the hint names the rule a wrongly placed piece broke and puts it right',()=>{
 const base=create();
 const bad={...base,session:{...base.session,state:{...base.session.state,poses:{A:{x:1,y:0,z:0}},turns:{...base.session.state.turns,A:8}}}};
 assert.match(hint(bad).text,/摆错了/);
 const m=step(bad,{type:'hint'});
 assert(m.session.state.poses.A);
 assert.notEqual(m.session.state.turns.A,8,'the hint turns it into the orientation that solves it');
 assert.equal(m.session.history.length,1);});
test('the sound preference survives a save and defaults on for old saves',()=>{const m=solved();assert.equal(m.sound,true);assert.equal(decode(encode(m)).sound,true);const off={...m,sound:false};assert.equal(decode(encode(off)).sound,false);const raw=JSON.parse(encode(m));delete raw.sound;assert.equal(decode(JSON.stringify(raw)).sound,true,'an old save without the flag still loads with sound on');});
test('drawer return is whole-body and undoable; no selected-piece prerequisite',()=>{let m=solved();m=step(grab(m,'C'),{type:'release',toDrawer:true});assert(!m.session.state.poses.C);assert(!B.complete(m.session.state));m=step(m,{type:'undo'});assert(B.complete(m.session.state));});
test('shelf return after a turn peels the rotation and the return as two undo steps',()=>{const base=solved(),before=base.session.state.turns.A;let m=step(grab(base,'A'),{type:'turn',axis:'X'});m=step(m,{type:'release',toDrawer:true});assert(!m.session.state.poses.A);assert.equal(m.session.history.length,base.session.history.length+2);assert(m.session.history.every(validState));m=step(m,{type:'undo'});assert(!m.session.state.poses.A,'rotation stays undone on the shelf first');assert.notEqual(m.session.state.turns.A,before);assert(validState(m.session.state));m=step(m,{type:'undo'});assert.deepEqual(m.session.state.poses,base.session.state.poses);assert.equal(m.session.state.turns.A,before);});
test('all 24/24/12 orientations reachable by gesture quarter-turns, inverse cancels',()=>{for(const id of B.IDS){const seen=new Set([0]),queue=[0];for(const r of queue)for(const axis of ['X','Y','Z']){const next=orientation(id,r,axis);assert.equal(orientation(id,next,axis,-1),r);if(!seen.has(next)){seen.add(next);queue.push(next);}}assert.equal(seen.size,id==='C'?12:24);}});
test('real all-pieces double-route success, repeated trial does not add undo; flipped witness fails',()=>{let m=solved();assert(B.complete(m.session.state));assert.equal(B.inspect(m.session.state).volume,15);assert.equal(step(m,{type:'trial'}).session,m.session);m=create();m.session.state=B.flippedWitness();m=step(m,{type:'trial'});assert(!m.session.state.report.lower.ok);assert(!m.session.state.report.upper.ok);});
test('save v2 roundtrip and old v1 migration preserve complete history; transient drag excluded',()=>{const m=solved(),drag=grab(m,'A');assert.deepEqual(decode(encode(drag)).session,m.session);assert.equal(decode(encode(drag)).drag,null);const old={version:1,session:m.session,mode:'lower',selected:'A'};const migrated=decode(JSON.stringify(old));assert.deepEqual(migrated.session,m.session);assert.equal(migrated.drag,null);});
test('v1 saves without a selection still migrate; an unknown piece name stays rejected',()=>{const m=solved();for(const selected of [undefined,null]){const o={version:1,session:m.session,mode:'lower'};if(selected!==undefined)o.selected=selected;assert.deepEqual(decode(JSON.stringify(o)).session,m.session);}assert.throws(()=>decode(JSON.stringify({version:1,session:m.session,mode:'lower',selected:'Z'})));});
test('corrupt saves and forged success are rejected',()=>{assert.throws(()=>decode('{'));for(const mutate of [o=>o.version=9,o=>o.session.state.turns.A=24,o=>o.session.state.poses.A.z=1,o=>o.session.moves++,o=>o.session.state.report.upper.ok=false,o=>o.session.history[0].view=-1]){const o=JSON.parse(encode(solved()));mutate(o);assert.throws(()=>decode(JSON.stringify(o)));}});
test('camera/section observations do not add undo or alter bodies',()=>{let m=solved(),before=m.session;m=step(step(m,{type:'orbit'}),{type:'mode',value:'upper'});assert.equal(m.session.history,before.history);assert.deepEqual(m.session.state.poses,before.state.poses);});
test('camera tilt raises and lowers the view without moving bodies or adding undo',()=>{const base=solved();let m=step(base,{type:'tilt',delta:1});assert.equal(m.session.state.elev,1);assert.equal(m.session.history.length,base.session.history.length);assert.deepEqual(m.session.state.poses,base.session.state.poses);m=step(m,{type:'tilt',delta:1});assert.equal(m.session.state.elev,1,'clamped at the highest view');m=step(m,{type:'tilt',delta:-1});assert.equal(m.session.state.elev,0);m=step(m,{type:'tilt',delta:-1});assert.equal(m.session.state.elev,-1);m=step(m,{type:'tilt',delta:-1});assert.equal(m.session.state.elev,-1,'clamped at the lowest view');assert.equal(m.session.history.length,base.session.history.length);});
test('the camera azimuth is free; only the nearest compass is recorded',()=>{const base=solved();let m=step(base,{type:'cam',view:1});assert.equal(m.session.state.view,1);assert.equal(m.session.history.length,base.session.history.length,'the camera never adds an undo step');assert.deepEqual(m.session.state.poses,base.session.state.poses);m=step(m,{type:'cam',view:5});assert.equal(m.session.state.view,1,'the compass wraps to four');});
test('the landing cell sticks past the halfway line until the finger pulls well past it',()=>{let m=step(create(),{type:'begin',id:'B'});m=step(m,{type:'move',pose:{x:0.62,y:0,z:0}});assert.deepEqual(candidate(m).cell,{x:1,y:0,z:0});m=step(m,{type:'move',pose:{x:1.4,y:0,z:0}});assert.deepEqual(candidate(m).cell,{x:1,y:0,z:0},'still captured inside the magnet radius');m=step(m,{type:'move',pose:{x:1.9,y:0,z:0}});assert.deepEqual(candidate(m).cell,{x:2,y:0,z:0},'released once pulled past it');});
test('a save written before the camera had elevation still loads',()=>{const m=solved(),raw=JSON.parse(encode(m));delete raw.session.state.elev;raw.session.history=raw.session.history.map(h=>{delete h.elev;return h;});const back=decode(JSON.stringify(raw));assert.equal(back.session.state.elev,0);assert.deepEqual(back.session.state.poses,m.session.state.poses);});
test('screen/world mapping roundtrips all cameras and both placement planes',()=>{const g={ox:150,oy:220,u:34,v:17,h:34};for(let view=0;view<360;view+=30)for(const z of [0,1])for(const p of [[.5,.5,z],[2.5,1.5,z],[-.5,3.5,z]]){const out=unproject(project(p,g,view),z,g,view);assert(Math.abs(out.x-p[0])<1e-9);assert(Math.abs(out.y-p[1])<1e-9);}});
test('production pairDelta resolves twist and both rolls',()=>{const a=pair({x:0,y:0},{x:100,y:0});assert.equal(pairDelta(a,pair({x:35,y:0},{x:135,y:0})).axis,'Y');assert.equal(pairDelta(a,pair({x:0,y:-35},{x:100,y:-35})).axis,'X');assert.equal(pairDelta(a,pair({x:50,y:-50},{x:50,y:50})).axis,'Z');assert.equal(pairDelta(a,a),null);});
test('grabbing the top or either side preserves its 3D contact point at every camera angle',()=>{
 const grid={ox:150,oy:220,u:34,v:17,h:34},cell=[1,2,1];
 for(let view=0;view<360;view+=90)for(const axis of ['X','Y','Z'])for(const direction of [-1,1]){
  const point=cell.map(n=>n+.5);point['XYZ'.indexOf(axis)]=cell['XYZ'.indexOf(axis)]+(direction>0?1:0);
  const screen=project(point,grid,view),grip=surfacePoint(screen,{cell,axis,direction,grid,view});
  point.forEach((n,i)=>assert(Math.abs(grip[i]-n)<1e-9));
  const pose=dragPose(screen,grip,0,grid,view);assert(Math.abs(pose.x)<1e-9&&Math.abs(pose.y)<1e-9);
  const moved=project(point.map((n,i)=>n+(i===0?1:0)),grid,view);assert(Math.abs(dragPose(moved,grip,0,grid,view).x-1)<1e-9);
 }
});
test('a held physical point rotates with the solid and returns after inverse/four turns',()=>{
 assert.deepEqual(turnGrip([.25,.5,.75],[[0,0,0]],'X'),[.25,.25,.5]);
 for(const id of B.IDS)for(const cells of B.ORIENTATIONS[id])for(const axis of ['X','Y','Z']){
  const p=cells[0].map(n=>n+.4),turned=turnGrip(p,cells,axis),back=turnGrip(turned,B.turn(cells,axis),axis,-1);
  p.forEach((n,i)=>assert(Math.abs(n-back[i])<1e-9));
  let grip=p,cs=cells;for(let i=0;i<4;i++){grip=turnGrip(grip,cs,axis);cs=B.turn(cs,axis);}p.forEach((n,i)=>assert(Math.abs(n-grip[i])<1e-9));
 }
});
test('the control column fits inside the stage at every supported size',()=>{
 for(const [w,h]of [[320,568],[390,844],[430,932]]){
  const L=layout(w,h),upper=L.slider.y+L.slider.h+8+46+44;
  assert(upper<=L.drawer.y,`upper-layer key bottom ${upper} must stay above the drawer at ${w}x${h}`);
  assert(L.slider.spacing>=20,'slider stops stay tappable');
 }
});
test('a stale hint ghost never places into a cell the board has since occupied',()=>{
 let m=step(create(),{type:'hint'});
 assert.equal(m.hint.stage,'guide');
 const id=m.hint.id,target=m.hint.cell,other=B.IDS.find(n=>n!==id);
 const taken=new Set(B.ORIENTATIONS[id][m.hint.turn].map(c=>[c[0]+target.x,c[1]+target.y,c[2]+target.z].join(',')));
 // Occupy the ghost's target with another piece before the second press.
 let blocked=null;
 for(let r=0;r<B.ORIENTATIONS[other].length&&!blocked;r++){
  const cs=B.ORIENTATIONS[other][r].map(c=>[c[0]+target.x,c[1]+target.y,c[2]+target.z]);
  if(!cs.some(c=>taken.has(c.join(','))))continue;
  if(!cs.every(c=>c.every((n,i)=>n>=0&&n<(i===2?2:3))))continue;
  blocked={pose:{...target},turn:r};
 }
 assert(blocked,'test needs a colliding placement to exist');
 const s=m.session.state;
 m={...m,session:{...m.session,state:{...s,poses:{...s.poses,[other]:blocked.pose},turns:{...s.turns,[other]:blocked.turn}}}};
 m=step(m,{type:'hint'});
 assert(validState(m.session.state),'the board stays legal after the second press');
 assert(m.session.history.every(validState));
});
test('the undo stack is bounded and the truncated save still validates',()=>{
 let m=grab(create(),'A');
 for(let i=0;i<260;i++)m=step(m,{type:'turn',axis:'X'});
 assert.equal(m.session.history.length,200);
 assert.equal(m.session.moves,260);
 assert.equal(m.session.dropped,60);
 const back=decode(encode(m));
 assert.equal(back.session.history.length,200);
 m=step(back,{type:'undo'});
 assert.equal(m.session.history.length,199);
 assert(validState(m.session.state));
});
