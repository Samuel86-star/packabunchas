import test from 'node:test';
import assert from 'node:assert/strict';
import {createBridge} from '../phase-one/bridge.js';
import {BRIDGE_LEVELS, BRIDGE_RULES_VERSION, getBridgeLevel} from '../phase-one/bridge-levels.js';

function replay(game, actions, start=game.createSession()) {
  let session=start;
  for (const action of actions) {
    const next=game.applyAction(session,action);
    assert.notEqual(next.session,session,`accepted ${JSON.stringify(action)} (${next.reason})`);
    assert(game.validState(next.session.state));
    session=next.session;
  }
  return session;
}
function placements(game,state,id,rotations=game.ORIENTATIONS[id].map((_,i)=>i)) {
  const list=[];
  for (const r of rotations) for (let x=0;x<3;x++) for (let y=0;y<3;y++) for (let z=0;z<2;z++) {
    const pose={x,y,z};
    if (game.fits(state,id,pose,r)) list.push({pose,r});
  }
  return list;
}

for (const level of BRIDGE_LEVELS) {
  test(`${level.id}: all-piece witness uses no horizontal-axis flip, saves and fully undoes`,()=>{
    const game=createBridge(level), initial=game.createSession();
    assert.equal(level.status,'candidate');
    assert.equal(level.rulesVersion,BRIDGE_RULES_VERSION);
    assert.deepEqual(level.bounds,[3,3,2]);
    assert(level.witness.every(a=>a.type!=='rotate'||a.axis==='Z'));
    const beforeTrial=replay(game,level.witness.slice(0,-1));
    assert(game.inspect(beforeTrial.state).ok);
    assert(!game.complete(beforeTrial.state),'trial is explicit');
    const solved=replay(game,level.witness), report=game.inspect(solved.state);
    assert(game.complete(solved.state));
    assert.equal(report.count,Object.keys(level.pieces).length);
    assert.equal(report.volume,Object.values(level.pieces).flat().length);
    assert.deepEqual(report.lower.route,[[1,0],[1,1],[1,2]]);
    assert.deepEqual(report.upper.route,[[0,1],[1,1],[2,1]]);
    let restored=game.decode(game.encode(solved));
    assert.deepEqual(restored,solved);
    assert.equal(game.applyAction(solved,{type:'trial'}).session,solved);
    while(restored.history.length) restored=game.undoSession(restored);
    assert.deepEqual(restored,initial);
  });
  test(`${level.id}: error example is geometrically legal and reversible`,()=>{
    const game=createBridge(level), error=replay(game,level.counterexample.actions);
    assert(game.inspect(error.state).geometry);
    assert(!game.complete(error.state));
    const restored=game.decode(game.encode(error));
    assert.deepEqual(restored,error);
    const reset=game.applyAction(restored,{type:'reset'}).session;
    assert.deepEqual(reset.state,game.create());
    assert.deepEqual(game.undoSession(reset).state,restored.state);
  });
}

test('B01 preset supplies an incomplete bridge, can be moved and returned without a lock',()=>{
  const level=getBridgeLevel('bridge:01'),game=createBridge(level),initial=game.createSession();
  assert.equal(game.inspect(initial.state).count,1);
  assert(game.inspect(initial.state).lower.ok);
  assert(!game.inspect(initial.state).upper.ok);
  assert(game.cells(initial.state,'A').some(c=>c[2]===1));
  const moved=game.applyAction(initial,{type:'place',id:'A',x:0,y:2,z:0}).session;
  assert.notDeepEqual(moved.state.poses.A,initial.state.poses.A);
  const returned=game.applyAction(initial,{type:'return',id:'A'}).session;
  assert.equal(game.inspect(returned.state).count,0);
  assert.deepEqual(game.undoSession(returned),initial);
  const wrong=replay(game,level.counterexample.actions).state;
  assert(game.cells(wrong,'B').some(c=>c.join(',')==='1,0,0'));
  assert(!game.inspect(wrong).lower.ok);
});

test('B02 exhaustively has no solution with both initial orientations unchanged',()=>{
  const level=getBridgeLevel('bridge:02'),game=createBridge(level),initial=game.create();
  let legalPairs=0, completions=0;
  for(const a of placements(game,initial,'A',[0])) {
    const first={...initial,poses:{A:a.pose}};
    for(const b of placements(game,first,'B',[0])) {
      legalPairs++;
      if(game.inspect({...first,poses:{...first.poses,B:b.pose}}).ok)completions++;
    }
  }
  assert(legalPairs>0);
  assert.equal(completions,0,'all nonnegative in-bounds translations enumerated; return/move cannot change orientation');
  const wrong=replay(game,level.counterexample.actions).state;
  const rotated=game.reduce(wrong,{type:'rotate',id:'B',axis:'Z'}).state;
  assert.notEqual(rotated,wrong);
  assert(game.inspect(rotated).ok,'one in-place planar turn fixes the exact legal error layout');
});

test('B04 both routes can be complete while the remaining piece has no legal placement in ANY rigid orientation',()=>{
  const level=getBridgeLevel('bridge:04'),game=createBridge(level);
  const wrong=replay(game,level.counterexample.actions).state, report=game.inspect(wrong);
  assert.equal(report.count,2);
  assert(report.upper.ok && report.lower.ok);
  const remaining=level.counterexample.remaining;
  assert.equal(game.ORIENTATIONS[remaining].length,24);
  assert.equal(placements(game,wrong,remaining).length,0,'exhaustive 24 orientations × 18 anchors; not a rotational pseudo-trap');
  let session=game.createSession();
  session=replay(game,level.counterexample.actions,session);
  session=replay(game,[{type:'place',id:'A',x:1,y:0,z:0},{type:'place',id:'B',x:0,y:1,z:0},{type:'trial'}],session);
  assert(game.complete(session.state),'moving one placed piece recovers without reset');
});

test('representatives change actual geometry, and B04 pieces are not rotations of the old three-piece puzzle',async()=>{
  assert.deepEqual(BRIDGE_LEVELS.map(l=>Object.values(l.pieces).flat().length),[5,6,6,15]);
  const old=await import('../fusion-lab/bridge.js'), game=createBridge(getBridgeLevel('bridge:04'));
  const signature=cs=>JSON.stringify(cs);
  for(const id of game.IDS)assert(!old.IDS.some(other=>old.ORIENTATIONS[other].some(cs=>signature(cs)===signature(game.BASE[id]))));
});

test('invalid actions reject atomically, with usable geometric causes',()=>{
  const game=createBridge(getBridgeLevel('bridge:01')),session=game.createSession(),before=JSON.stringify(session);
  for(const [action,reason] of [
    [{type:'place',id:'B',x:0,y:1,z:0},'overlap'],
    [{type:'place',id:'B',x:3,y:1,z:0},'bounds'],
    [{type:'place',id:'B',x:2,y:1,z:1},'layer'],
    [{type:'place',id:'B',x:.5,y:1,z:0},'coordinate'],
    [{type:'place',id:'B',x:NaN,y:1,z:0},'coordinate'],
    [{type:'place',id:'D',x:2,y:1,z:0},'piece'],
    [{type:'rotate',id:'B',axis:'Q'},'action'],
    [{type:'mirror',id:'B'},'action'],
  ]) {
    const result=game.applyAction(session,action);
    assert.equal(result.session,session);
    assert.equal(result.reason,reason);
    assert.equal(JSON.stringify(session),before);
  }
});

test('all listed pieces remain required and changing construction clears trial results',()=>{
  const level=getBridgeLevel('bridge:04'),game=createBridge(level),solved=replay(game,level.witness);
  const partial=game.applyAction(solved,{type:'return',id:'B'}).session;
  assert.equal(partial.state.report,null);
  assert(!game.complete(partial.state));
  const tried=game.applyAction(partial,{type:'trial'}).session;
  assert(!game.complete(tried.state));
  assert.deepEqual(game.undoSession(partial),solved);
});

test('save boundary rejects foreign definitions, malformed geometry, forged reports and illegal history',()=>{
  const level=getBridgeLevel('bridge:02'),game=createBridge(level),solved=replay(game,level.witness);
  for(const change of [
    raw=>raw.version=2,raw=>raw.levelId='bridge:01',raw=>raw.rulesVersion='future',raw=>raw.levelRevision=2,
    raw=>raw.session.moves++,raw=>raw.session.dropped=-1,
    raw=>raw.session.state.turns.A=99,raw=>raw.session.state.turns.B=.5,
    raw=>raw.session.state.poses.B.x=0,
    raw=>raw.session.state.poses.X={x:0,y:0,z:0},
    raw=>raw.session.state.report.upper.ok=false,
    raw=>raw.session.history[0].poses.A={x:5,y:0,z:0},
    raw=>raw.session.history[0].report={ok:true},
  ]) {
    const raw=JSON.parse(game.encode(solved));change(raw);
    assert.throws(()=>game.decode(JSON.stringify(raw)));
  }
  assert.throws(()=>game.decode('{'));
  assert.throws(()=>game.decode('null'));
  assert.throws(()=>game.encode({...solved,moves:0}));
  assert.throws(()=>createBridge(getBridgeLevel('bridge:01')).decode(game.encode(solved)));
});

test('bounded history remains legal and preserves dropped-depth metadata through save and undo',()=>{
  const game=createBridge(getBridgeLevel('bridge:02'));
  let session=game.createSession();
  for(let i=0;i<215;i++)session=game.applyAction(session,{type:'rotate',id:'B',axis:'Z'}).session;
  assert.equal(session.history.length,200);
  assert.equal(session.dropped,15);
  assert.equal(session.moves,215,'moves tracks undo depth plus discarded entries, not a certified score');
  session=game.decode(game.encode(session));
  for(let i=0;i<200;i++)session=game.undoSession(session);
  assert(game.validSession(session));
  assert.equal(session.moves,15);
  assert.equal(game.undoSession(session),session);
});

test('definition rejects oversized, disconnected, overlapping, or wrong-route data and is isolated from callers',()=>{
  const original=getBridgeLevel('bridge:01');
  for(const change of [
    l=>l.bounds=[4,3,2],l=>l.pieces.D=[[0,0,0]],l=>l.rulesVersion='future',
    l=>l.pieces.A.push([0,0,0]),l=>l.pieces.A=[[0,0,0],[2,2,1]],
    l=>l.initial.poses.B={x:0,y:1,z:0},l=>l.routes[0].solid=true,
  ]) {
    const level=structuredClone(original);change(level);
    // Adding D makes three pieces but lacks its initial orientation, also invalid.
    assert.throws(()=>createBridge(level));
  }
  const level=structuredClone(original),game=createBridge(level);level.pieces.A[0][0]=99;
  assert.equal(game.level.pieces.A[0][0],0);
  assert.throws(()=>game.level.pieces.A.push([2,2,0]));
  assert.throws(()=>getBridgeLevel('bridge:99'));
});


test('assistance survives restoration, construction reset and every undo including pre-hint history',()=>{
  const level=getBridgeLevel('bridge:02'),game=createBridge(level);
  assert.equal(game.createSession().assisted,false);
  const independent=replay(game,level.witness.slice(0,1));
  // The future hint owner marks the attempt. No hint action/UI is added here.
  const assisted={...independent,assisted:true};
  let restored=game.decode(game.encode(assisted));
  assert.equal(restored.assisted,true);
  assert.deepEqual(restored.history,independent.history);
  restored=game.applyAction(restored,{type:'reset'}).session;
  assert.deepEqual(restored.state,game.create());
  assert.equal(restored.assisted,true);
  while(restored.history.length){
    restored=game.undoSession(restored);
    assert.equal(restored.assisted,true);
    assert(game.validSession(restored));
  }
  assert.equal(game.undoSession(restored).assisted,true);
  restored=replay(game,level.witness,restored);
  assert(game.complete(restored.state));
  assert.equal(game.decode(game.encode(restored)).assisted,true);
});

test('save and load require an explicit boolean assistance field',()=>{
  const game=createBridge(getBridgeLevel('bridge:01'));
  for(const assisted of [undefined,null,0,1,'false','true',{},[]]){
    const session={...game.createSession(),assisted};
    assert.equal(game.validSession(session),false);
    assert.throws(()=>game.encode(session));
    const raw=JSON.parse(game.encode(game.createSession()));
    raw.session.assisted=assisted;
    assert.throws(()=>game.decode(JSON.stringify(raw)));
  }
  const missing=game.createSession();delete missing.assisted;
  assert.equal(game.validSession(missing),false);
  assert.throws(()=>game.encode(missing));
  for(const assisted of [false,true])assert.equal(game.decode(game.encode({...game.createSession(),assisted})).assisted,assisted);
});
