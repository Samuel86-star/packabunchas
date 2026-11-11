import test from 'node:test';
import assert from 'node:assert/strict';
import {createSignalRules,SIGNAL_RULES_VERSION} from '../fusion-lab/signal-rules.js';
import {SIGNAL_LEVELS_S12_S14,getSignalLevelS12S14} from '../phase-one/signal-levels/s12-s14.js';
import {findSignalHint} from '../phase-one/signal-hint.js';

// Batch S12-S14 ships level facts only. The shared registry, the WeChat entry
// and the save format belong to the integration owner, so these tests import
// this batch deck and the shared rules directly.
const DIRS=[[1,0],[-1,0],[0,1],[0,-1]];
const keyOf=(x,y)=>`${x},${y}`;
const withPose=(state,id,pose)=>({...state,poses:{...state.poses,[id]:pose},turns:{...state.turns,[id]:pose.r},report:null});
const layoutKey=state=>{
  const entries=Object.entries(state.poses);
  if(!entries.length)return '[]';
  const left=Math.min(...entries.map(([,p])=>p.x)),top=Math.min(...entries.map(([,p])=>p.y));
  return JSON.stringify(entries.sort(([a],[b])=>a.localeCompare(b)).map(([id,p])=>[id,p.x-left,p.y-top,p.r]));
};
const run=(rules,actions,state=rules.create())=>actions.reduce((s,a)=>rules.reduce(s,a).state,state);
const readFeedback=(rules,state)=>rules.reduce(state,{type:'read'});

// Growth model for the search below. A new card may be dropped anywhere that
// does not overlap, as long as every contact it makes with the cards already
// on the paper is a correct two-cell seam and at least one such seam exists.
// Every lawful seven-card layout can be built in this order, so the model is
// complete for the existence claim; a bounded run is never called a proof.
function extensions(rules,deck,state,{window=4}={}){
  const placed=Object.keys(state.poses);
  const owner=new Map();
  for(const id of placed)for(const cell of rules.cells(state,id))owner.set(keyOf(cell.x,cell.y),{id,v:cell.v});
  const entries=Object.entries(state.poses);
  const box={
    minX:Math.min(...entries.map(([,p])=>p.x)),maxX:Math.max(...entries.map(([,p])=>p.x))+3,
    minY:Math.min(...entries.map(([,p])=>p.y)),maxY:Math.max(...entries.map(([,p])=>p.y))+3,
  };
  const frontier=[];
  for(const [key]of owner){
    const [x,y]=key.split(',').map(Number);
    if(DIRS.some(([dx,dy])=>!owner.has(keyOf(x+dx,y+dy))))frontier.push({x,y});
  }
  const out=[];
  for(const id of Object.keys(deck)){
    if(state.poses[id])continue;
    for(let r=0;r<4;r++){
      const shape=rules.shape(id,r);
      const seen=new Set();
      for(const anchor of shape)for(const [dx,dy]of DIRS)for(const cell of frontier){
        const x=cell.x+dx-anchor.x,y=cell.y+dy-anchor.y;
        const key=`${x},${y}`;
        if(seen.has(key))continue;
        seen.add(key);
        const cells=shape.map(q=>({x:q.x+x,y:q.y+y,v:q.v}));
        const minX=Math.min(...cells.map(q=>q.x)),maxX=Math.max(...cells.map(q=>q.x))+1;
        const minY=Math.min(...cells.map(q=>q.y)),maxY=Math.max(...cells.map(q=>q.y))+1;
        if(minX<box.minX-window||maxX>box.maxX+window)continue;
        if(minY<box.minY-window||maxY>box.maxY+window)continue;
        if(cells.some(q=>owner.has(keyOf(q.x,q.y))))continue;
        const perOwner=new Map();
        for(const q of cells)for(const [nx,ny]of DIRS){
          const hit=owner.get(keyOf(q.x+nx,q.y+ny));
          if(!hit)continue;
          if(!perOwner.has(hit.id))perOwner.set(hit.id,[]);
          perOwner.get(hit.id).push(q.v===hit.v);
        }
        if(!perOwner.size)continue;
        let legal=true;
        for(const matches of perOwner.values()){
          if(matches.length!==2||!matches.every(Boolean)){legal=false;break;}
        }
        if(!legal)continue;
        out.push({id,x,y,r});
      }
    }
  }
  return out;
}

// Forward search over the extension model. `exhausted` is false when the state
// cap cut the search short; such a result is never used as a proof.
function search(rules,deck,state,{maxStates=120000,stopAtFirst=false}={}){
  const seen=new Set([layoutKey(state)]);
  const stack=[state];
  let visited=0,found=0,exhausted=true;
  while(stack.length){
    if(++visited>maxStates){exhausted=false;break;}
    const current=stack.pop();
    if(Object.keys(current.poses).length===7){
      if(rules.inspect(current).ok)found++;
      if(found&&stopAtFirst)break;
      continue;
    }
    for(const ext of extensions(rules,deck,current)){
      const next=withPose(current,ext.id,{x:ext.x,y:ext.y,r:ext.r});
      const key=layoutKey(next);
      if(seen.has(key))continue;
      seen.add(key);
      stack.push(next);
    }
  }
  return {found,visited,exhausted};
}

// Unlabelled seam graph of a finished layout: one node per card, one edge per
// correct seam. A tree has exactly n-1 edges, a ringed graph has n or more.
function seamGraph(report){
  const nodes=[...new Set(report.edges.flatMap(edge=>[edge.a,edge.b]))];
  const edges=report.edges.filter(edge=>edge.ok).map(edge=>[edge.a,edge.b].sort());
  const degrees=new Map(nodes.map(node=>[node,0]));
  for(const [a,b]of edges){degrees.set(a,degrees.get(a)+1);degrees.set(b,degrees.get(b)+1);}
  return {nodes,edges,degrees:[...degrees.values()].sort((x,y)=>y-x)};
}

const levels=SIGNAL_LEVELS_S12_S14;
const byId=Object.fromEntries(levels.map(level=>[level.localId,level]));
const rulesOf=level=>createSignalRules({deck:level.deck,initialPoses:level.initialPoses});

test('S12-S14 ship versioned nine-card decks with lawful presets',()=>{
  assert.equal(levels.length,3);
  assert.deepEqual(levels.map(level=>level.localId),['S12','S13','S14']);
  for(const level of levels){
    assert.equal(level.levelVersion,1);
    assert.equal(level.rulesVersion,SIGNAL_RULES_VERSION);
    assert.equal(Object.keys(level.deck).length,9);
    for(const [id,symbols]of Object.entries(level.deck)){
      assert.match(id,/^[A-Z]$/);
      assert.equal(symbols.length,6);
      assert(symbols.every(value=>Number.isInteger(value)&&value>=0&&value<=5),`${level.localId}:${id} symbols`);
    }
    assert.equal(level.evidence.status,'candidate');
    assert.equal(level.evidence.necessity,'unproven');
    assert.equal(level.evidence.optimality,'unproven');
    assert.equal(level.evidence.humanPlaytest,'not-run');
    assert(level.hints.observe.length>0&&level.hints.relation.length>0);
    assert(level.evidenceBoundary.length>0);
    assert.equal(getSignalLevelS12S14(level.id),level);
    assert.deepEqual(level.claims.map(claim=>claim.kind).sort(),
      ['local-legal','necessary-condition','solution-exists']);
    for(const claim of level.claims)assert(claim.subject&&claim.basis&&claim.result,`${level.localId} claim detail`);
  }
  const decks=levels.map(level=>Object.values(level.deck).map(values=>values.join(',')).join('|'));
  assert.equal(new Set(decks).size,3,'every level ships its own deck');
  for(const level of levels){
    const rules=rulesOf(level);
    assert(rules.validateState(rules.create()));
    assert.equal(Object.keys(level.initialPoses).length,{S12:3,S13:3,S14:0}[level.localId]);
  }
  for(const localId of ['S12','S13']){
    const rules=rulesOf(byId[localId]);
    const preset=rules.inspect(rules.create());
    assert.equal(preset.count,3);
    assert(preset.connected&&!preset.bad.length,`${localId} preset is a lawful chain`);
  }
  assert.equal(Object.keys(rulesOf(byId.S14).create().poses).length,0,'S14 starts on empty paper');
});

test('every witness reaches a lawful seven-card layout and only the deliberate read wins',()=>{
  for(const level of levels){
    const rules=rulesOf(level);
    const actions=level.witness;
    assert.equal(actions.at(-1).type,'read',`${level.localId} witness ends on a deliberate read`);
    const before=run(rules,actions.slice(0,-1));
    const report=rules.inspect(before);
    assert.equal(report.count,7);
    assert(report.connected&&!report.bad.length,`${level.localId} witness layout is lawful`);
    assert(!rules.complete(before),'success waits for the deliberate read');
    const after=readFeedback(rules,before);
    assert(rules.complete(after.state));
    assert.equal(after.message,'七张已经连成一组');
  }
});

test('every extra replay is a second lawful winning route',()=>{
  for(const level of levels){
    const rules=rulesOf(level);
    for(const replay of level.extraReplays){
      assert.equal(replay.actions.at(-1).type,'read',`${level.localId}:${replay.id} ends on a deliberate read`);
      const before=run(rules,replay.actions.slice(0,-1));
      const report=rules.inspect(before);
      assert.equal(report.count,7,`${level.localId}:${replay.id} holds seven cards`);
      assert(report.connected&&!report.bad.length,`${level.localId}:${replay.id} is lawful`);
      assert(rules.complete(readFeedback(rules,before).state),`${level.localId}:${replay.id} wins on the read`);
    }
  }
});

test('every counterexample is a lawful state, is diagnosed, and recovers into a win',()=>{
  for(const level of levels){
    const rules=rulesOf(level);
    for(const example of level.counterexamples){
      const bad=run(rules,example.actions);
      const report=rules.inspect(bad);
      assert.equal(report.count,example.expected.count);
      assert(rules.validateState(bad),'a wrong layout is still a lawful saved state');
      assert(!rules.complete(bad));
      const feedback=readFeedback(rules,bad);
      const [a,b]=example.expected.pair;
      assert.equal(report.bad.length,1,`${level.localId}:${example.id} has one wrong seam`);
      const edge=report.bad.find(item=>item.a===a&&item.b===b);
      assert(edge,`${level.localId}:${example.id} seam ${a}-${b} is reported`);
      assert.equal(edge.contacts.length,example.expected.contacts);
      assert.equal(edge.contacts.filter(contact=>contact.match).length,example.expected.matches);
      if(example.expected.contacts===2){
        assert.equal(feedback.message,'这一格图案不同');
        assert.deepEqual(rules.readFeedback(feedback.state.report).contacts,edge.contacts.filter(contact=>!contact.match));
      }else{
        assert.equal(feedback.message,`这里贴了 ${example.expected.contacts} 格，只能贴 2 格`);
        assert.deepEqual(rules.readFeedback(feedback.state.report).contacts,edge.contacts);
      }
      const recovery=example.recovery;
      assert.equal(recovery.at(-1).type,'read',`${level.localId}:${example.id} recovery ends on a deliberate read`);
      const healed=run(rules,recovery,bad);
      assert.equal(rules.inspect(healed).count,7);
      assert(rules.complete(healed),`${level.localId}:${example.id} recovery wins`);
    }
  }
});

test('S12: two look-alike substitutes both seam on, but only one carries a follower',()=>{
  const level=byId.S12;
  const rules=rulesOf(level);
  const preset={A:{x:0,y:9,r:0},B:{x:0,y:12,r:0},C:{x:0,y:15,r:0}};
  // The two substitutes differ in only two of six symbols.
  const differences=level.deck.D.map((value,index)=>value===level.deck.E[index]?0:1).reduce((a,b)=>a+b,0);
  assert.equal(differences,2,'D and E are near substitutes');
  for(const id of ['D','E']){
    const state={...rules.create(),poses:{...preset,[id]:{x:0,y:6,r:0}}};
    const seam=rules.inspect(state).edges.find(edge=>(edge.a==='A'&&edge.b===id)||(edge.a===id&&edge.b==='A'));
    assert(seam,`${id} seams onto the open end`);
    assert.equal(seam.contacts.length,2);
    assert.equal(seam.contacts.filter(contact=>contact.match).length,2,`${id} matches both pairs`);
  }
  // Same opening state, two legal continuations with different followers.
  // The follower slot is the cell straight above the chain end.
  const atSlot=(layout,centerId,slot)=>{
    const out=[];
    for(const id of ['F','G']){
      if(layout[id])continue;
      for(let r=0;r<4;r++){
        const state={...rules.create(),poses:{...layout,[id]:{x:slot.x,y:slot.y,r}}};
        if(!rules.fits(state,id,{x:slot.x,y:slot.y,r}))continue;
        const report=rules.inspect(state);
        const seam=report.edges.find(edge=>(edge.a===id&&edge.b===centerId)||(edge.a===centerId&&edge.b===id));
        if(seam&&seam.ok)out.push(`${id}r${r}`);
      }
    }
    return [...new Set(out)].sort();
  };
  const presetLayout={A:{x:0,y:9,r:0},B:{x:0,y:12,r:0},C:{x:0,y:15,r:0}};
  const afterD=atSlot({...presetLayout,D:{x:0,y:6,r:0}},'D',{x:0,y:3});
  const afterE=atSlot({...presetLayout,E:{x:0,y:6,r:0}},'E',{x:0,y:3});
  assert.deepEqual(afterD,['Fr0'],'only F continues the D branch');
  assert.deepEqual(afterE,['Gr0'],'only G continues the E branch');
});

test('S13: the target seam is fine but a third card is touched as well',()=>{
  const level=byId.S13;
  const rules=rulesOf(level);
  const example=level.counterexamples[0];
  const bad=run(rules,example.actions);
  const report=rules.inspect(bad);
  assert.equal(report.count,7);
  assert.equal(report.bad.length,1,'only the side contact is wrong');
  const side=report.bad[0];
  assert.equal(side.a==='B'&&side.b==='D'||side.a==='D'&&side.b==='B',true);
  assert.equal(side.contacts.length,1,'the third card is touched along a single cell');
  const target=report.edges.find(edge=>(edge.a==='A'&&edge.b==='D')||(edge.a==='D'&&edge.b==='A'));
  assert(target&&target.ok,'the intended seam with A stays correct');
  assert.equal(target.contacts.length,2);
  assert.equal(target.contacts.filter(contact=>contact.match).length,2);
  const feedback=readFeedback(rules,bad);
  assert.equal(feedback.message,'这里贴了 1 格，只能贴 2 格');
  assert.deepEqual(rules.readFeedback(feedback.state.report).contacts,side.contacts);
  assert.notDeepEqual(rules.readFeedback(feedback.state.report).contacts,target.contacts,'the read points at the side contact');
  const healed=run(rules,example.recovery,bad);
  assert(rules.complete(healed));
  const after=rules.inspect(healed);
  assert.equal(after.bad.length,0,'turning the card removes the side contact');
});

test('S14: one deck yields both a tree ending and a ringed ending',()=>{
  const level=byId.S14;
  const rules=rulesOf(level);
  const cycleState=run(rules,level.witness.slice(0,-1));
  const treeState=run(rules,level.extraReplays.find(replay=>replay.id==='tree-ending').actions.slice(0,-1));
  assert(rules.complete(readFeedback(rules,cycleState).state),'the ringed ending clears the read');
  assert(rules.complete(readFeedback(rules,treeState).state),'the tree ending clears the read');
  const cycle=seamGraph(rules.inspect(cycleState));
  const tree=seamGraph(rules.inspect(treeState));
  assert.equal(cycle.nodes.length,7);
  assert.equal(tree.nodes.length,7);
  assert.equal(tree.edges.length,6,'the tree ending has six seams');
  assert.equal(cycle.edges.length,7,'the ringed ending has seven seams');
  assert.equal(tree.edges.length===tree.nodes.length-1,true,'six seams over seven cards is a tree');
  assert(cycle.edges.length>=cycle.nodes.length,'seven seams over seven cards contains a ring');
  assert.deepEqual(cycle.degrees,[3,2,2,2,2,2,1]);
  assert.deepEqual(tree.degrees,[2,2,2,2,2,1,1]);
  // Equal edge count and equal degree sequence would still need an isomorphism
  // check; here the edge counts already differ, so the graphs cannot match.
  assert.notEqual(cycle.edges.length,tree.edges.length,'the two seam graphs differ in edge count');
  // The ring closing seam must be legal in the trap, and only the extra
  // side contact may be wrong.
  const trap=run(rules,level.counterexamples[0].actions);
  const trapReport=rules.inspect(trap);
  assert.equal(trapReport.bad.length,1);
  const closing=['A','D','C'].filter(id=>trapReport.edges.some(edge=>edge.ok&&(edge.a===id||edge.b===id)));
  assert.equal(closing.length,3,'the ring seam A-D and C-D stay correct');
});

test('a concrete step exists on the author path and on an alternative local layout, and falls back to the relation layer when nothing is provable',async()=>{
  for(const level of levels){
    const rules=rulesOf(level);
    const examples=level.hintExamples;
    for(const key of ['authorPath','alternative']){
      const example=examples[key];
      const from=run(rules,example.from);
      const next=rules.reduce(from,example.action);
      assert.notEqual(next.state,from,`${level.localId}:${key} step is refused`);
      const kept=rules.inspect(from).edges.filter(edge=>edge.ok&&(example.action.type!=='return'||(edge.a!==example.action.id&&edge.b!==example.action.id)));
      const after=rules.inspect(next.state).edges.filter(edge=>edge.ok);
      for(const seam of kept){
        assert(after.some(edge=>edge.a===seam.a&&edge.b===seam.b),`${level.localId}:${key} keeps every correct seam`);
      }
      const result=search(rules,level.deck,next.state,{stopAtFirst:true});
      assert(result.exhausted,`${level.localId}:${key} search finished inside the stated model`);
      assert(result.found>0,`${level.localId}:${key} still reaches a lawful seven-card layout`);
    }
    const fallback=run(rules,examples.relationFallback.from);
    assert.equal(Object.keys(fallback.poses).length,8,`${level.localId} fallback board holds eight cards`);
    const result=search(rules,level.deck,fallback);
    assert(result.exhausted,`${level.localId} fallback search finished inside the stated model`);
    assert.equal(result.found,0,`${level.localId} offers no provable step and stays on the relation layer`);
    const hint=await findSignalHint({...rules,level},fallback);
    assert.equal(hint.status,'relation',`${level.localId} hint stays on the relation layer`);
    assert.equal(hint.receipt,undefined,`${level.localId} hands out no concrete step, so no count is spent`);
  }
});

test('the human reproduction steps match the verified replays',()=>{
  for(const level of levels){
    const rules=rulesOf(level);
    const trace=(actions,startTurns={})=>{
      const turns={...rules.create().turns,...startTurns};
      const out=[];
      for(const action of actions){
        if(action.type==='rotate'){turns[action.id]=(turns[action.id]+1)%4;out.push({card:action.id,turn:'转向',spot:'-'});continue;}
        if(action.type==='return'){out.push({card:action.id,turn:'收回',spot:'-'});continue;}
        if(action.type==='place')out.push({card:action.id,turn:turns[action.id],spot:`${action.x},${action.y}`});
      }
      return {steps:out,turns};
    };
    const repro=level.repro;
    assert.deepEqual(repro.preset,Object.entries(level.initialPoses)
      .map(([id,pose])=>`${id}(${pose.x},${pose.y},${pose.r*90}°)`),`${level.localId} preset steps`);
    assert.deepEqual(repro.steps,trace(level.witness).steps,`${level.localId} winning steps`);
    const example=level.counterexamples[0];
    const decoy=trace(example.actions);
    assert.deepEqual(repro.decoy,decoy.steps,`${level.localId} decoy steps`);
    assert.deepEqual(repro.recovery,trace(example.recovery,decoy.turns).steps,`${level.localId} recovery steps`);
    const bad=run(rules,example.actions);
    const count=example.expected.count??7;
    const contact=example.expected.contacts;
    const expectedCopy=count<7?`还差 ${7-count} 张`:count>7?`收回 ${count-7} 张`:
      contact===2?'这一格图案不同':contact?`这里贴了 ${contact} 格，只能贴 2 格`:`还有 ${example.expected.components.length} 组没接通`;
    assert.equal(readFeedback(rules,bad).message,expectedCopy,`${level.localId} decoy feedback`);
    const healed=run(rules,example.recovery,bad);
    assert.equal(readFeedback(rules,healed).message,'七张已经连成一组',`${level.localId} recovery feedback`);
  }
});
