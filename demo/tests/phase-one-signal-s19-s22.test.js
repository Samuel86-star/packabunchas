import test from 'node:test';
import assert from 'node:assert/strict';
import {createSignalRules,SIGNAL_RULES_VERSION} from '../fusion-lab/signal-rules.js';
import {SIGNAL_LEVELS_S19_S22,getSignalLevelS19S22} from '../phase-one/signal-levels/s19-s22.js';
import {findSignalHint} from '../phase-one/signal-hint.js';

// Batch S19-S22 ships level facts only. The shared registry, the WeChat entry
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
// correct seam.
function seamGraph(report){
  const nodes=[...new Set(report.edges.flatMap(edge=>[edge.a,edge.b]))];
  const edges=report.edges.filter(edge=>edge.ok).map(edge=>[edge.a,edge.b].sort());
  const degrees=new Map(nodes.map(node=>[node,0]));
  for(const [a,b]of edges){degrees.set(a,degrees.get(a)+1);degrees.set(b,degrees.get(b)+1);}
  return {nodes,edges,degrees:[...degrees.values()].sort((x,y)=>y-x)};
}

// Graph isomorphism on small unlabelled graphs, by trying every node mapping.
function isomorphic(first,second){
  if(first.nodes.length!==second.nodes.length)return false;
  if(first.edges.length!==second.edges.length)return false;
  const neighbours=(graph,node)=>graph.edges.filter(([a,b])=>a===node||b===node).map(([a,b])=>a===node?b:a);
  const map=new Map(),used=new Set();
  function walk(index){
    if(index===first.nodes.length)return true;
    const node=first.nodes[index];
    for(const candidate of second.nodes){
      if(used.has(candidate))continue;
      if(neighbours(first,node).length!==neighbours(second,candidate).length)continue;
      let ok=true;
      for(const [a,b]of first.edges){
        if(!map.has(a)||!map.has(b))continue;
        const imageA=map.get(a),imageB=map.get(b);
        if(!second.edges.some(([c,d])=>(c===imageA&&d===imageB)||(c===imageB&&d===imageA))){ok=false;break;}
      }
      if(!ok)continue;
      map.set(node,candidate);
      used.add(candidate);
      if(walk(index+1))return true;
      map.delete(node);
      used.delete(candidate);
    }
    return false;
  }
  return walk(0);
}

// Every card combination that can carry a given ordered symbol pair on a seam.
function pairCarriers(deck,pair){
  const out=[];
  const ids=Object.keys(deck);
  const rightOf=(id,r)=>r===1?[deck[id][0],deck[id][1]]:[deck[id][5],deck[id][4]];
  const leftOf=(id,r)=>r===0?[deck[id][0],deck[id][2]]:[deck[id][5],deck[id][3]];
  const bottomOf=(id,r)=>r===0?[deck[id][4],deck[id][5]]:[deck[id][1],deck[id][0]];
  const topOf=(id,r)=>r===1?[deck[id][4],deck[id][2]]:[deck[id][1],deck[id][3]];
  const same=(a,b)=>a.join()===b.join();
  for(const x of ids)for(const y of ids){
    if(x===y)continue;
    for(const rx of [1,3])for(const ry of [0,2]){
      if(same(rightOf(x,rx),pair)&&same(leftOf(y,ry),pair))
        out.push({kind:'horizontal',left:x,leftRotation:rx,right:y,rightRotation:ry});
    }
    for(const rx of [0,2])for(const ry of [1,3]){
      if(same(bottomOf(x,rx),pair)&&same(topOf(y,ry),pair))
        out.push({kind:'vertical',top:x,topRotation:rx,bottom:y,bottomRotation:ry});
    }
  }
  return out;
}

// Tray burden on the authored path. The tray keeps deck order and shows four
// cards per page, the same page size the shared session uses.
function trayBurden(level,{pageSize=4}={}){
  const order=Object.keys(level.deck);
  const placed=[];
  let page=0,switches=0;
  const pages=new Set();
  for(const action of level.witness){
    if(action.type!=='place')continue;
    const remaining=order.filter(id=>!placed.includes(id)&&id!==action.id);
    const target=Math.floor(remaining.indexOf(action.id)/pageSize);
    pages.add(target);
    if(target!==page){switches++;page=target;}
    placed.push(action.id);
  }
  return {switches,pages:pages.size};
}

// How many single-card openings can grow at all, and how many second steps the
// author's opening offers. Both numbers are the recorded buffer burden.
function openingBurden(rules,deck){
  let openings=0;
  for(const id of Object.keys(deck))for(let r=0;r<4;r++){
    const state=withPose(rules.create(),id,{x:0,y:0,r});
    if(extensions(rules,deck,state).length)openings++;
  }
  return {openings};
}

const levels=SIGNAL_LEVELS_S19_S22;
const byId=Object.fromEntries(levels.map(level=>[level.localId,level]));
const rulesOf=level=>createSignalRules({deck:level.deck,initialPoses:level.initialPoses});

test('S19-S22 ship versioned nine-card decks with lawful presets',()=>{
  assert.equal(levels.length,4);
  assert.deepEqual(levels.map(level=>level.localId),['S19','S20','S21','S22']);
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
    assert.equal(getSignalLevelS19S22(level.id),level);
    assert.deepEqual(level.claims.map(claim=>claim.kind).sort(),
      ['local-legal','necessary-condition','solution-exists']);
    for(const claim of level.claims)assert(claim.subject&&claim.basis&&claim.result,`${level.localId} claim detail`);
  }
  const decks=levels.map(level=>Object.values(level.deck).map(values=>values.join(',')).join('|'));
  assert.equal(new Set(decks).size,4,'every level ships its own deck');
  for(const level of levels){
    const rules=rulesOf(level);
    assert(rules.validateState(rules.create()));
    assert.equal(Object.keys(level.initialPoses).length,{S19:0,S20:0,S21:3,S22:0}[level.localId]);
  }
  const s21=rulesOf(byId.S21);
  const branch=s21.inspect(s21.create());
  assert.equal(branch.count,3);
  assert(branch.connected&&!branch.bad.length,'S21 preset is a lawful chain');
  for(const localId of ['S19','S20','S22']){
    assert.equal(Object.keys(rulesOf(byId[localId]).create().poses).length,0,`${localId} starts on empty paper`);
  }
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

test('S19: the rare ordered pair has exactly one carrier combination, and the burden stays low',()=>{
  const level=byId.S19;
  const rules=rulesOf(level);
  const rare=level.rarePair;
  const slots=Object.values(level.deck).flat().filter(value=>value===rare.symbolCount.value);
  assert.equal(slots.length,rare.symbolCount.slots,'the rare symbol appears only twice in the deck');
  const carriers=pairCarriers(level.deck,rare.pair);
  assert.equal(carriers.length,1,'exactly one card combination can carry the rare ordered pair');
  const carrier=carriers[0];
  const provider=rare.providers.find(entry=>entry.id===carrier.left);
  assert(provider,'the declared provider is the one that carries the pair');
  assert.equal(provider.rotation,carrier.leftRotation);
  assert.deepEqual(provider.reads,rare.pair);
  assert.equal(rare.providers.length,2,'one card on each side of the rare seam');
  // The pair is rare because the symbol is scarce: no other card holds it.
  for(const [id,symbols]of Object.entries(level.deck)){
    const count=symbols.filter(value=>value===rare.symbolCount.value).length;
    assert.equal(count,id==='D'||id==='E'?1:0,`${id} holds the rare symbol`);
  }
  // Recorded buffer burden: the search openings and the tray paging.
  const burden={...openingBurden(rules,level.deck),...trayBurden(level)};
  assert.equal(burden.openings,level.burden.openings,'the recorded opening burden matches');
  assert.equal(burden.switches,level.burden.switches,'the recorded tray paging matches');
  assert(burden.switches<=level.burden.switchBudget,'the tray paging stays inside the buffer budget');
  assert(burden.openings<=level.burden.openingBudget,'the opening burden stays inside the buffer budget');
});

test('S20: the two orientations share the cells but not the edge order',()=>{
  const level=byId.S20;
  const rules=rulesOf(level);
  const straight=rules.shape('G',0).map(cell=>`${cell.x},${cell.y}`).sort();
  const flipped=rules.shape('G',2).map(cell=>`${cell.x},${cell.y}`).sort();
  assert.deepEqual(flipped,straight,'a half turn occupies exactly the same cells');
  const readOrder=(rotation)=>{
    const cells=rules.shape('G',rotation);
    const maxY=Math.max(...cells.map(cell=>cell.y));
    return cells.filter(cell=>cell.y===maxY).sort((a,b)=>a.x-b.x).map(cell=>cell.v);
  };
  assert.notDeepEqual(readOrder(0),readOrder(2),'the edge order along the seam differs');
  const example=level.counterexamples[0];
  const bad=run(rules,example.actions);
  const report=rules.inspect(bad);
  assert.equal(report.bad.length,1);
  const seam=report.bad[0];
  assert.equal(seam.contacts.length,2,'the target seam still touches two cells');
  assert.equal(seam.contacts.filter(contact=>contact.match).length,1,'only one symbol pair matches');
  const feedback=readFeedback(rules,bad);
  assert.equal(feedback.message,'这一格图案不同');
  assert.deepEqual(rules.readFeedback(feedback.state.report).contacts,seam.contacts.filter(contact=>!contact.match));
  const healed=run(rules,example.recovery,bad);
  assert(rules.complete(healed),'turning the card back wins');
});

test('S21: the hub branches three ways and the side seam is reported first',()=>{
  const level=byId.S21;
  const rules=rulesOf(level);
  const win=run(rules,level.witness.slice(0,-1));
  const graph=seamGraph(rules.inspect(win));
  assert.deepEqual(graph.degrees,[3,2,2,2,1,1,1],'the hub branches three ways');
  const example=level.counterexamples[0];
  const bad=run(rules,example.actions);
  const report=rules.inspect(bad);
  assert.equal(report.bad.length,1,'only the side seam is wrong');
  const side=report.bad[0];
  assert.equal(side.a==='E'&&side.b==='G'||side.a==='G'&&side.b==='E',true);
  assert.equal(side.contacts.length,3,'the side seam touches three cells');
  assert.equal(side.contacts.filter(contact=>contact.match).length,3,'all three symbol pairs match');
  const target=report.edges.find(edge=>(edge.a==='D'&&edge.b==='G')||(edge.a==='G'&&edge.b==='D'));
  assert(target&&target.ok,'the intended seam with D stays correct');
  const feedback=readFeedback(rules,bad);
  assert.equal(feedback.message,'这里贴了 3 格，只能贴 2 格');
  assert.deepEqual(rules.readFeedback(feedback.state.report).contacts,side.contacts);
  const healed=run(rules,example.recovery,bad);
  assert(rules.complete(healed),'moving the affected card alone wins');
  const moved=Object.entries(healed.poses).filter(([id,pose])=>{
    const before=bad.poses[id];
    return before&&(before.x!==pose.x||before.y!==pose.y||before.r!==pose.r);
  });
  assert.deepEqual(moved.map(([id])=>id),['G'],'only the affected card moves');
});

test('S22: two routes, same edge count and degrees, but not the same graph',()=>{
  const level=byId.S22;
  const rules=rulesOf(level);
  const spider=seamGraph(rules.inspect(run(rules,level.witness.slice(0,-1))));
  const broomReplay=level.extraReplays.find(replay=>replay.id==='broom-route');
  const broom=seamGraph(rules.inspect(run(rules,broomReplay.actions.slice(0,-1))));
  assert.equal(spider.nodes.length,7);
  assert.equal(broom.nodes.length,7);
  assert.equal(spider.edges.length,broom.edges.length,'both routes use six seams');
  assert.deepEqual(spider.degrees,broom.degrees,'both routes share the degree sequence');
  assert.equal(isomorphic(spider,broom),false,'the two seam graphs are not isomorphic');
  // The routes differ in how the hub's three legs are spent.
  const spiderLegs=spider.edges.filter(([a,b])=>a==='A'||b==='A').length;
  const broomLegs=broom.edges.filter(([a,b])=>a==='A'||b==='A').length;
  assert.equal(spiderLegs,3);
  assert.equal(broomLegs,3);
  const example=level.counterexamples[0];
  const bad=run(rules,example.actions);
  const report=rules.inspect(bad);
  assert.equal(report.bad.length,1);
  const seam=report.bad[0];
  assert.equal(seam.contacts.length,1,'the drifted card only touches one cell');
  const feedback=readFeedback(rules,bad);
  assert.equal(feedback.message,'这里贴了 1 格，只能贴 2 格');
  assert.deepEqual(rules.readFeedback(feedback.state.report).contacts,seam.contacts);
  const healed=run(rules,example.recovery,bad);
  assert(rules.complete(healed));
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
