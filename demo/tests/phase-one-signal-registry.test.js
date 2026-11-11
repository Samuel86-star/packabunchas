import test from 'node:test';
import assert from 'node:assert/strict';
import {phaseOneCatalog} from '../phase-one/catalog.js';
import {loadGame,loadSavedGame} from '../phase-one/games.js';
import {openJourney} from '../phase-one/journey.js';
import {SIGNAL_LEVELS,getSignalLevel} from '../phase-one/signal-levels.js';
import {PHASE_ONE_ROUTE} from '../phase-one/route-data.js';

const run=(game,actions,state=game.createSession())=>actions.reduce((s,a)=>game.applyAction(s,a).session,state);
const ids=Array.from({length:22},(_,index)=>`signal:${String(index+1).padStart(2,'0')}`);

test('the registry holds every S01–S22 level in order with matching route entries',()=>{
  assert.equal(SIGNAL_LEVELS.length,22);
  assert.deepEqual(SIGNAL_LEVELS.map(level=>level.id),ids);
  assert.deepEqual(SIGNAL_LEVELS.map(level=>level.localId),ids.map((id,index)=>`S${String(index+1).padStart(2,'0')}`));
  for(const level of SIGNAL_LEVELS){
    assert.equal(level.rulesVersion,SIGNAL_LEVELS[0].rulesVersion);
    assert.equal(Object.keys(level.deck).length,9);
    const entry=PHASE_ONE_ROUTE.find(item=>item.id===level.id);
    assert(entry,`${level.id} has no route entry`);
    assert.equal(entry.kind,'signal');
    assert.equal(entry.localId,level.localId);
    assert.equal(entry.title,level.title);
    assert.equal(phaseOneCatalog.get(level.id).title,level.title);
  }
  // The route keeps its own global numbering; the registry only owns the order.
  const routeSignal=PHASE_ONE_ROUTE.filter(entry=>entry.kind==='signal').map(entry=>entry.id);
  assert.deepEqual(routeSignal,ids);
});

test('the baseline four keep their decks, versions and witnesses beside the new batches',()=>{
  const baseline=['signal:01','signal:02','signal:03','signal:04'];
  for(const id of baseline){
    const level=getSignalLevel(id);
    assert.equal(level.levelVersion,id==='signal:01'||id==='signal:03'?1:2);
    assert.equal(level.evidence.necessity,{S02:'turn-proven',S04:'branch-proven'}[level.localId]??'unproven');
    assert(level.witness.length>0&&level.witness.at(-1).type==='read');
    assert.equal(level.counterexamples.length,1);
  }
  // S02 and S04 still resolve their earlier revision for old saves.
  assert.notDeepEqual(getSignalLevel('signal:02',{version:1}).deck,getSignalLevel('signal:02').deck);
  assert.notDeepEqual(getSignalLevel('signal:04',{version:1}).deck,getSignalLevel('signal:04').deck);
  assert.deepEqual(getSignalLevel('signal:02',{version:1}).deck,getSignalLevel('signal:02',{version:1}).deck);
  // New levels start at their own version and never borrow the baseline rule.
  for(const level of SIGNAL_LEVELS.filter(item=>!baseline.includes(item.id))){
    assert.equal(level.levelVersion,1);
    assert.equal(getSignalLevel(level.id,{version:1}),level);
    assert.throws(()=>getSignalLevel(level.id,{version:2}));
  }
  assert.throws(()=>getSignalLevel('signal:23'));
  assert.throws(()=>getSignalLevel('signal:23',{version:1}));
});

test('every registered level loads, replays its witness and recovers from its decoy',async()=>{
  for(const level of SIGNAL_LEVELS){
    const game=await loadGame(level.id);
    assert.equal(game.id,level.id);
    assert.equal(game.kind,'signal');
    assert.equal(game.level.id,level.id);
    assert.deepEqual(game.level.deck,level.deck);
    const session=game.createSession();
    assert.equal(game.complete(session),false);
    const encoded=game.encode(session);
    assert.deepEqual(game.decode(encoded),session);

    const witness=run(game,level.witness.slice(0,-1));
    assert.equal(game.complete(witness),false,'success waits for the deliberate read');
    const read=game.applyAction(witness,{type:'read'});
    assert.equal(game.complete(read.session),true,`${level.id} witness wins`);
    assert.equal(Object.keys(read.session.state.poses).length,7);

    for(const example of level.counterexamples){
      const bad=run(game,example.actions);
      assert.equal(game.complete(bad),false,`${level.id}:${example.id} must fail`);
      const state=game.rules.inspect(bad.state);
      assert.equal(state.count,example.expected.count??Object.keys(level.initialPoses).length+1);
      const feedback=game.rules.readFeedback(state);
      // The read reports the count first, then contact length, then symbols.
      if(state.count!==7){
        const expected=state.count<7?`还差 ${7-state.count} 张`:`收回 ${state.count-7} 张`;
        assert.equal(feedback.message,expected);
      }else if(example.expected.pair){
        const edge=state.bad.find(item=>example.expected.pair.every(id=>item.a===id||item.b===id));
        assert(edge&&!edge.ok,`${level.id}:${example.id} reports its seam`);
        assert.equal(edge.contacts.length,example.expected.contacts);
        assert.equal(edge.contacts.filter(contact=>contact.match).length,example.expected.matches);
        assert.equal(feedback.message,example.expected.contacts===2?'这一格图案不同':`这里贴了 ${example.expected.contacts} 格，只能贴 2 格`);
        assert.deepEqual(feedback.contacts,example.expected.contacts===2?edge.contacts.filter(contact=>!contact.match):edge.contacts);
      }else{
        assert.equal(state.bad.length,example.expected.badSeams);
        assert.equal(feedback.message,`还有 ${example.expected.components.length} 组没接通`);
      }
      const healed=run(game,example.recovery,bad);
      assert.equal(game.complete(healed),true,`${level.id}:${example.id} recovery wins`);
    }
  }
});

test('the saved session round-trips for every level and keeps its own version',async()=>{
  for(const level of SIGNAL_LEVELS){
    const game=await loadGame(level.id);
    const session=game.createSession();
    const raw=game.encode(session);
    const saved=JSON.parse(raw);
    assert.equal(saved.id,level.id);
    assert.equal(JSON.parse(saved.signature).levelVersion,level.levelVersion);
    const restored=await loadSavedGame(level.id,raw);
    assert.equal(restored.game.id,level.id);
    assert.deepEqual(restored.session,session);
  }
});

test('the levels that ship alternatives accept both endings',async()=>{
  const withAlternatives=SIGNAL_LEVELS.filter(level=>(level.extraReplays??[]).length);
  assert(withAlternatives.length>=3,'several levels offer a second route');
  for(const level of withAlternatives){
    const game=await loadGame(level.id);
    for(const replay of level.extraReplays??[]){
      const end=run(game,replay.actions);
      assert.equal(game.complete(end),true,`${level.id}:${replay.id} also wins`);
      assert.equal(Object.keys(end.state.poses).length,7);
    }
  }
  // S14 and S22 ship the two topologies the design asks for.
  const s14=await loadGame('signal:14');
  const ring=run(s14,s14.level.witness);
  const tree=run(s14,s14.level.extraReplays.find(replay=>replay.id==='tree-ending').actions);
  assert.equal(s14.complete(ring),true);
  assert.equal(s14.complete(tree),true);
  const seams=session=>s14.rules.inspect(session.state).edges.filter(edge=>edge.ok).length;
  assert.equal(seams(ring),7,'the ring ending carries seven seams');
  assert.equal(seams(tree),6,'the tree ending carries six seams');
});

test('the preview unlocks every level in order and crosses each batch boundary',async()=>{
  const map=new Map();
  const storage={getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};
  const journey=await openJourney({storage,key:'packabunchas.signal.registry-test.v1',ids:SIGNAL_LEVELS.map(level=>level.id)});
  const boundaries=['signal:04','signal:07','signal:11','signal:14','signal:18'];
  for(const level of SIGNAL_LEVELS){
    const entered=await journey.enter(level.id);
    assert.equal(entered.ok,true,`${level.id} must be reachable`);
    const session=journey.session;
    for(const action of level.witness)journey.action(action);
    assert.equal(journey.view,'result',`${level.id} hands over its letter`);
    journey.acknowledgeResult();
    const next=SIGNAL_LEVELS[SIGNAL_LEVELS.indexOf(level)+1];
    if(next){
      assert.equal(journey.data.cleared[level.id],true);
      const unlocked=await journey.enter(next.id);
      assert.equal(unlocked.ok,true,`${next.id} unlocks after ${level.id}`);
      if(boundaries.includes(level.id))assert.equal(journey.data.cleared[next.id],undefined,`${next.id} starts fresh`);
    }
  }
  assert.equal(Object.keys(journey.data.cleared).length,22);
});
