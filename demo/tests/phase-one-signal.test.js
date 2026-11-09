import test from 'node:test';
import assert from 'node:assert/strict';
import {createSignalRules} from '../fusion-lab/signal-rules.js';
import {SIGNAL_LEVELS,getSignalLevel} from '../phase-one/signal-levels.js';
import {createSignalGame,encodeSignalSession,decodeSignalSession,SIGNAL_HISTORY_LIMIT} from '../phase-one/signal.js';

const run=(game,actions,state=game.create())=>actions.reduce((s,a)=>game.reduce(s,a).state,state);
for(const level of SIGNAL_LEVELS){
 const game=createSignalGame(level.id);
 test(`${level.localId}: authored nine-card configuration, movable lawful preset, explicit seven-card read`,()=>{
  assert.equal(Object.keys(level.deck).length,9);
  assert.equal(Object.keys(level.initialPoses).length,{S01:4,S02:3,S03:2,S04:3,S05:2,S06:0,S07:0,
    S08:3,S09:4,S10:2,S11:0,S12:3,S13:3,S14:0,S15:3,S16:3,S17:0,S18:4,S19:0,S20:0,S21:3,S22:0}[level.localId]);
  assert.equal(level.evidence.status,'candidate');
  assert.equal(level.evidence.necessity,{S02:'turn-proven',S04:'branch-proven'}[level.localId]??'unproven');
  const start=game.create(),initial=game.inspect(start);
  assert(initial.geometry&&!initial.bad.length&&!initial.ok);
  const before=JSON.stringify(start);
  const presetIds=Object.keys(start.poses);
  if(presetIds.length){
   // The baseline four keep one connected preset. Newer presets may start as
   // two lawful groups or an empty sheet; they stay lawful either way.
   if(['S01','S02','S03','S04'].includes(level.localId))assert(initial.connected);
   const first=presetIds[0];
   const moved=game.reduce(start,{type:'place',id:first,x:-100,y:-200}).state;
   assert.notEqual(moved,start);
   assert.deepEqual(game.reduce(start,{type:'return',id:first}).state.poses[first],undefined);
  }
  assert.equal(JSON.stringify(start),before);
  const s=run(game,level.witness.slice(0,-1));
  assert(game.inspect(s).ok);
  assert(!game.complete(s),'success waits for deliberate read');
  assert(game.complete(run(game,[{type:'read'}],s)));
  assert.equal(Object.keys(s.poses).length,7);
  assert(game.validateState(s));
 });
 test(`${level.localId}: misconception is accepted as temporary state, diagnosed and recoverable`,()=>{
  for(const c of level.counterexamples){
   const bad=run(game,c.actions),report=game.inspect(bad);
   assert.equal(report.count,c.expected.count??Object.keys(level.initialPoses).length+1);
   assert(!game.complete(bad));
   assert(game.validateState(bad),'bad seams are lawful saved states');
   if(c.expected.pair){
    const edge=report.edges.find(e=>c.expected.pair.every(id=>e.a===id||e.b===id));
    assert(edge&&!edge.ok);
    assert.equal(edge.contacts.length,c.expected.contacts);
    assert.equal(edge.contacts.filter(p=>p.match).length,c.expected.matches);
   }else{
    assert.equal(report.bad.length,c.expected.badSeams);
    assert.equal(report.connected,c.expected.connected);
   }
   assert(game.complete(run(game,c.recovery,bad)));
  }
 });
 test(`${level.localId}: persisted state and every undo snapshot survive a completed run`,()=>{
  let session={...game.createSession(),assisted:true};
  for(const action of level.witness)session=game.applyAction(session,action).session;
  const raw=encodeSignalSession(game,session),decoded=decodeSignalSession(game,raw);
  assert(decoded.ok);assert.deepEqual(decoded.session,session);
  let restored=decoded.session;
  while(restored.history.length)restored=game.undoSession(restored);
  assert.deepEqual(restored,{...game.createSession(),assisted:true});
 });
}

test('representative decisions differ: S01 single seam, S02 changed edge orientation, S04 middle branch',()=>{
 const [one,two,four]=['signal:01','signal:02','signal:04'].map(getSignalLevel);
 assert.equal(one.witness.filter(a=>a.type==='rotate').length,0);
 assert(two.witness.some(a=>a.type==='rotate'));
 const degree=level=>{const g=createSignalGame(level.id),r=g.inspect(run(g,level.witness));return Math.max(...Object.keys(level.deck).map(id=>r.edges.filter(e=>e.a===id||e.b===id).length));};
 assert.equal(degree(one),2);assert.equal(degree(two),2);assert.equal(degree(four),4);
 assert.notDeepEqual(one.deck,two.deck);
 assert.notDeepEqual(two.deck,four.deck);
 assert(SIGNAL_LEVELS.every(l=>l.evidence.optimality==='unproven'&&l.evidence.humanPlaytest==='not-run'));
});

test('all geometric contacts matter: one/three contacts, mismatches and corners do not connect',()=>{
 const deck=Object.fromEntries('ABCDEFGHI'.split('').map(id=>[id,[1,1,1,1,1,1]]));
 const g=createSignalRules({deck});
 for(const [x,y,count]of [[2,0,3],[2,2,1],[2,3,0]]){
  const s=run(g,[{type:'place',id:'A',x:0,y:0},{type:'place',id:'B',x,y}]);
  const r=g.inspect(s);assert.equal(r.edges[0]?.contacts.length??0,count);assert(!r.connected);
 }
 // B and C each match A at two cells, but their incidental three-cell seam fails.
 const side=run(g,[{type:'place',id:'A',x:0,y:0},{type:'place',id:'B',x:0,y:3},{type:'place',id:'C',x:2,y:3}]);
 assert(g.inspect(side).bad.some(e=>e.contacts.length===3));
});

const mixedSeamPlacements=[
 {type:'place',id:'A',x:10,y:0},
 {type:'place',id:'E',x:12,y:1},
 {type:'place',id:'H',x:14,y:0},
 {type:'place',id:'I',x:16,y:0},
];

test('read reports missing cards before seam errors or disconnected groups',()=>{
 const game=createSignalGame('signal:01');
 const board=run(game,[...mixedSeamPlacements,{type:'return',id:'D'}]);
 const result=game.reduce(board,{type:'read'});
 assert.equal(result.state.report.count,6);
 assert.ok(result.state.report.bad.some(edge=>edge.contacts.length===2));
 assert.ok(result.state.report.bad.some(edge=>edge.contacts.length===3));
 assert.equal(result.state.report.connected,false);
 assert.equal(result.message,'纸面有6张，还差1张。');
 assert.deepEqual(game.readFeedback(result.state.report).contacts,[]);
});

test('read checks all seam lengths before any symbol mismatch, then checks connectivity',()=>{
 const game=createSignalGame('signal:01');
 const board=run(game,mixedSeamPlacements);
 const mixed=game.reduce(board,{type:'read'});
 assert.equal(mixed.state.report.count,7);
 assert.deepEqual(mixed.state.report.bad.map(edge=>[edge.a,edge.b,edge.contacts.length]),[
  ['A','E',2],['E','H',2],['H','I',3],
 ]);
 assert.equal(mixed.state.report.connected,false);
 assert.equal(mixed.message,'H与I：接触必须恰好两格。');
 assert.deepEqual(game.readFeedback(mixed.state.report).contacts,mixed.state.report.bad[2].contacts);
 const panned=run(game,[{type:'pan',dx:12,dy:0}],board);
 assert.equal(game.reduce(panned,{type:'read'}).message,mixed.message);

 const wrongSymbols=run(game,[{type:'place',id:'I',x:16,y:10}],board);
 const mismatch=game.reduce(wrongSymbols,{type:'read'});
 assert.equal(mismatch.message,'A与E：两对符号必须分别相同。');
 assert.deepEqual(game.readFeedback(mismatch.state.report).contacts,mismatch.state.report.bad[0].contacts);
 const disconnected=run(game,[
  {type:'place',id:'A',x:30,y:0},
  {type:'place',id:'E',x:40,y:0},
  {type:'place',id:'H',x:50,y:0},
 ],wrongSymbols);
 const split=game.reduce(disconnected,{type:'read'});
 assert.equal(split.state.report.bad.length,0);
 assert.equal(split.state.report.connected,false);
 assert.equal(split.message,'仍有分开的卡组，请把七张接成一体。');
 assert.deepEqual(game.readFeedback(split.state.report).contacts,[]);
});

test('only seven connected cards pass; free paper and unintended lawful topology remain accepted',()=>{
 const g=createSignalGame('signal:01');
 const solved=run(g,g.level.witness);
 const shifted={...solved,poses:Object.fromEntries(Object.entries(solved.poses).map(([id,p])=>[id,{...p,x:p.x-300,y:p.y+400}])),report:null};
 assert(g.complete(run(g,[{type:'read'}],shifted)));
 const isolated=g.reduce(solved,{type:'place',id:'G',x:100,y:100}).state;
 assert(!g.complete(run(g,[{type:'read'}],isolated)));
 for(const id of ['H','I']){
  const extra=g.reduce(solved,{type:'place',id,x:100,y:id==='H'?100:110}).state;
  assert(!g.complete(run(g,[{type:'read'}],extra)));
 }
 // The rule factory has no topology gate; even a designer label cannot impose one.
 const same=createSignalRules({...g.level,expectedTopology:'cycle'});
 assert(same.complete(run(same,g.level.witness)));
});

test('rotation keeps symbols, one card moves alone, overlap and unsafe inputs do not mutate state',()=>{
 const g=createSignalGame('signal:02'),start=g.create();
 let s=start;for(let n=0;n<4;n++)s=g.reduce(s,{type:'rotate',id:'D'}).state;
 assert.deepEqual(s,start);
 const moved=g.reduce(start,{type:'place',id:'A',x:40,y:40}).state;
 assert.deepEqual(moved.poses.B,start.poses.B);
 for(const action of [{type:'place',id:'D',x:0,y:0},{type:'place',id:'D',x:Infinity,y:3},{type:'place',id:'D',x:Number.MAX_SAFE_INTEGER,y:3},{type:'flip',id:'A'},{type:'place',id:'unknown',x:0,y:0}])assert.equal(g.reduce(start,action).state,start);
 const pan=g.applyAction(g.createSession(),{type:'pan',dx:100,dy:-50}).session;
 assert.equal(pan.history.length,0);assert.deepEqual(pan.state.poses,start.poses);
});

test('save recovery rejects wrong versions, forged completion, corrupt history and identity mismatches',()=>{
 const g=createSignalGame('signal:01');
 let session={...g.createSession(),assisted:false};
 session=g.applyAction(session,g.level.witness[0]).session;
 const raw=encodeSignalSession(g,session);
 for(const mutate of [
  s=>s.version++,s=>s.levelId='signal:02',s=>s.rulesVersion++,s=>s.levelVersion++,
  s=>s.session.assisted='true',s=>delete s.session.assisted,s=>s.session.moves++,
  s=>s.session.state.report={ok:true},s=>s.session.history[0].poses.A.x=Infinity,
  s=>s.session.history[0].turns.A=1,s=>s.session.state.poses.B={...s.session.state.poses.A},
  s=>s.session.state.poses.Z={x:0,y:0,r:0},s=>s.session.state.turns.Z=0,
  s=>s.session.state.camera.x=1.5,s=>s.session.state.poses.A.r=4,
 ]){
  const bad=JSON.parse(raw);mutate(bad);const bytes=JSON.stringify(bad);
  assert.equal(decodeSignalSession(g,bytes).ok,false);
  assert.equal(bytes,JSON.stringify(bad),'decoder does not overwrite bad bytes');
 }
 assert.equal(decodeSignalSession(g,'{broken').ok,false);
 assert.equal(decodeSignalSession(createSignalGame('signal:02'),raw).ok,false);
 assert.throws(()=>encodeSignalSession(g,{...session,assisted:'no'}));
});

test('configurations are isolated, validate dimensions and preserve frozen authored data',()=>{
 const level=getSignalLevel('signal:01');assert(Object.isFrozen(level.deck.A));
 const config=structuredClone(level),g=createSignalRules(config),before=g.create();
 config.deck.A[0]=5;config.initialPoses.A.x=100;
 assert.deepEqual(g.create(),before);assert.equal(g.shape('A')[0].v,level.deck.A[0]);
 assert.throws(()=>createSignalRules({deck:{A:[0,1]}}));
 assert.throws(()=>createSignalRules({...level,initialPoses:{A:{x:0,y:0,r:0},B:{x:0,y:0,r:0}}}));
 assert.throws(()=>createSignalGame('signal:23'));
});


test('bound sessions default to independent play and retain only the latest 200 undo steps across recovery',()=>{
 const game=createSignalGame('signal:01');
 let session=game.createSession();
 assert.equal(session.assisted,false);
 let oldestRetained;
 for(let n=0;n<207;n++){
  session=game.applyAction(session,{type:'rotate',id:'I'}).session;
  if(n===6)oldestRetained=structuredClone(session.state);
 }
 assert.equal(session.history.length,SIGNAL_HISTORY_LIMIT);
 assert.equal(session.dropped,7);
 assert.equal(session.moves,207);
 session.assisted=true;
 const loaded=decodeSignalSession(game,encodeSignalSession(game,session));
 assert(loaded.ok);assert.deepEqual(loaded.session,session);
 session=loaded.session;
 for(let n=0;n<SIGNAL_HISTORY_LIMIT;n++)session=game.undoSession(session);
 assert.equal(session.history.length,0);
 assert.equal(session.moves,7);
 assert.equal(session.dropped,7);
 assert.equal(session.assisted,true);
 assert.deepEqual(session.state,oldestRetained);
 assert.equal(game.undoSession(session),session,'discarded snapshots cannot be undone');
 assert.deepEqual(decodeSignalSession(game,encodeSignalSession(game,session)).session,session);
 session=game.applyAction(session,{type:'rotate',id:'I'}).session;
 assert.equal(session.moves,8);assert.equal(session.history.length,1);assert.equal(session.dropped,7);
 assert(decodeSignalSession(game,encodeSignalSession(game,session)).ok);
});

test('serialization rejects oversized history and inconsistent retained/dropped counts',()=>{
 const game=createSignalGame('signal:01'),initial=game.createSession();
 const oversized={...initial,history:Array.from({length:201},()=>game.create()),moves:201};
 assert.throws(()=>encodeSignalSession(game,oversized));
 const envelope=JSON.parse(encodeSignalSession(game,initial));
 envelope.session=oversized;
 assert.equal(decodeSignalSession(game,JSON.stringify(envelope)).ok,false);
 for(const change of [{moves:1},{dropped:-1},{dropped:0.5},{dropped:1,moves:0},{assisted:null},{assisted:undefined}]){
  const invalid={...initial,...change};
  assert.throws(()=>encodeSignalSession(game,invalid));
  envelope.session=invalid;
  assert.equal(decodeSignalSession(game,JSON.stringify(envelope)).ok,false);
 }
});
