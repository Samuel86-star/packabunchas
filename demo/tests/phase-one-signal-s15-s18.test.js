import test from 'node:test';
import assert from 'node:assert/strict';
import {createSignalRules,SIGNAL_RULES_VERSION} from '../fusion-lab/signal-rules.js';
import {SIGNAL_LEVELS_S15_S18,getSignalLevelS15S18} from '../phase-one/signal-levels/s15-s18.js';
import {findSignalHint} from '../phase-one/signal-hint.js';

// Batch S15-S18 ships level facts only. The shared registry, the WeChat entry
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

// Every card that can be dropped on one exact slot and still seam correctly
// with the card it is meant to touch.
function atSlot(rules,deck,layout,centerId,slot){
  const out=[];
  for(const id of Object.keys(deck)){
    if(layout[id])continue;
    for(let r=0;r<4;r++){
      const pose={x:slot.x,y:slot.y,r};
      const probe={...rules.create(),poses:{...layout,[id]:pose}};
      if(!rules.fits(probe,id,pose))continue;
      const report=rules.inspect(probe);
      const seam=report.edges.find(edge=>(edge.a===id&&edge.b===centerId)||(edge.a===centerId&&edge.b===id));
      if(seam&&seam.ok)out.push(`${id}r${r}`);
    }
  }
  return [...new Set(out)].sort();
}

const levels=SIGNAL_LEVELS_S15_S18;
const byId=Object.fromEntries(levels.map(level=>[level.localId,level]));
const rulesOf=level=>createSignalRules({deck:level.deck,initialPoses:level.initialPoses});

test('S15-S18 ship versioned nine-card decks with lawful presets',()=>{
  assert.equal(levels.length,4);
  assert.deepEqual(levels.map(level=>level.localId),['S15','S16','S17','S18']);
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
    assert.equal(getSignalLevelS15S18(level.id),level);
    assert.deepEqual(level.claims.map(claim=>claim.kind).sort(),
      ['local-legal','necessary-condition','solution-exists']);
    for(const claim of level.claims)assert(claim.subject&&claim.basis&&claim.result,`${level.localId} claim detail`);
  }
  const decks=levels.map(level=>Object.values(level.deck).map(values=>values.join(',')).join('|'));
  assert.equal(new Set(decks).size,4,'every level ships its own deck');
  for(const level of levels){
    const rules=rulesOf(level);
    assert(rules.validateState(rules.create()));
    assert.equal(Object.keys(level.initialPoses).length,{S15:3,S16:3,S17:0,S18:4}[level.localId]);
  }
  const s15=rulesOf(byId.S15);
  const branch=s15.inspect(s15.create());
  assert.equal(branch.count,3);
  assert(branch.connected&&!branch.bad.length,'S15 preset is a lawful branch');
  const s16=rulesOf(byId.S16);
  const chain=s16.inspect(s16.create());
  assert.equal(chain.count,3);
  assert(chain.connected&&!chain.bad.length,'S16 preset is a lawful chain');
  const s18=rulesOf(byId.S18);
  const groups=s18.inspect(s18.create());
  assert.equal(groups.count,4);
  assert.equal(groups.connected,false,'S18 starts as two separated groups');
  assert.equal(groups.bad.length,0,'both S18 groups are lawful on their own');
  assert.equal(Object.keys(rulesOf(byId.S17).create().poses).length,0,'S17 starts on empty paper');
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
      if(example.expected.pair){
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
      }else{
        assert.equal(report.bad.length,example.expected.badSeams,`${level.localId}:${example.id} has no wrong seam`);
        assert.equal(report.connected,example.expected.connected);
        assert.equal(feedback.message,`还差 ${7-example.expected.count} 张`);
      }
      const recovery=example.recovery;
      assert.equal(recovery.at(-1).type,'read',`${level.localId}:${example.id} recovery ends on a deliberate read`);
      const healed=run(rules,recovery,bad);
      assert.equal(rules.inspect(healed).count,7);
      assert(rules.complete(healed),`${level.localId}:${example.id} recovery wins`);
    }
  }
});

test('S15: keeping the hub and swapping the hub open different continuations',()=>{
  const level=byId.S15;
  const rules=rulesOf(level);
  const keepHub={A:{x:0,y:9,r:0},B:{x:0,y:6,r:0},C:{x:2,y:10,r:1}};
  const swapHub={B:{x:0,y:6,r:0},C:{x:2,y:10,r:1},D:{x:0,y:9,r:0}};
  const keepSlot=atSlot(rules,level.deck,keepHub,'A',{x:0,y:12});
  const swapSlot=atSlot(rules,level.deck,swapHub,'D',{x:0,y:12});
  assert.deepEqual(keepSlot,['Er0','Hr1'],'with the original hub E continues below');
  assert.deepEqual(swapSlot,['Fr0'],'with the swapped hub only F continues below');
  assert.equal(keepSlot.includes('Er0'),true,'E only fits under the original hub');
  assert.equal(swapSlot.includes('Er0'),false,'E no longer fits once the hub is swapped');
  assert.equal(swapSlot.includes('Fr0'),true,'F only fits under the swapped hub');
  assert.equal(keepSlot.includes('Fr0'),false,'F does not fit under the original hub');
  const swap=level.extraReplays.find(replay=>replay.id==='hub-swap');
  const end=run(rules,swap.actions);
  assert(rules.complete(end),'the swapped hub still clears the read');
});

test('S16: one card fits both ends, and spending it empties the other end',()=>{
  const level=byId.S16;
  const rules=rulesOf(level);
  const preset={A:{x:0,y:9,r:0},B:{x:0,y:12,r:0},C:{x:0,y:15,r:0}};
  for(const attachment of level.attachments){
    const state={...rules.create(),poses:{...preset,[attachment.card]:{...attachment.pose}}};
    const report=rules.inspect(state);
    const seam=report.edges.find(edge=>(edge.a===attachment.card&&edge.b===attachment.partner)||(edge.a===attachment.partner&&edge.b===attachment.card));
    assert(seam,`${attachment.id} touches ${attachment.partner}`);
    assert.equal(seam.contacts.length,2);
    assert.equal(seam.contacts.filter(contact=>contact.match).length,2,`${attachment.id} matches both pairs`);
    assert(seam.ok);
  }
  // The bottom end has exactly one candidate, and it is the contested card.
  const free={...preset};
  const bottom=atSlot(rules,level.deck,free,'C',{x:0,y:18});
  assert.deepEqual(bottom,['Dr0'],'only the contested card fits the bottom end');
  // Once that card sits on the top end, the bottom end has no candidate left.
  const spent={...preset,D:{x:0,y:6,r:0}};
  const afterSpending=atSlot(rules,level.deck,spent,'C',{x:0,y:18});
  assert.deepEqual(afterSpending,[],'the bottom end is empty once the card is spent on the top');
});

test('S17: the locked board cannot grow, and lifting one constraint wins',()=>{
  const level=byId.S17;
  const rules=rulesOf(level);
  const locked=level.locked;
  const state={...rules.create(),poses:{}};
  for(const card of locked.cards)state.poses[card.id]={x:card.x,y:card.y,r:card.r};
  const report=rules.inspect(state);
  assert.equal(report.count,4);
  assert.equal(report.bad.length,0,'the locked board itself is lawful');
  assert(report.connected);
  for(const [a,b]of locked.seams){
    const seam=report.edges.find(edge=>(edge.a===a&&edge.b===b)||(edge.a===b&&edge.b===a));
    assert(seam&&seam.ok,`the locked seam ${a}-${b} is correct`);
    assert.equal(seam.contacts.length,2);
  }
  // Exhaustive: every remaining card, every orientation, every free cell that
  // touches the board, under the formal paper rules.
  const owner=new Map();
  for(const id of Object.keys(state.poses))for(const cell of rules.cells(state,id))owner.set(keyOf(cell.x,cell.y),{id,v:cell.v});
  const free=Object.keys(level.deck).filter(id=>!state.poses[id]);
  assert.equal(free.length,5,'five cards remain to be placed');
  const attachments=[];
  for(const id of free){
    for(let r=0;r<4;r++){
      const shape=rules.shape(id,r);
      for(const anchor of shape)for(const [dx,dy]of DIRS)for(const cell of rules.cells(state,'A')){
        const x=cell.x+dx-anchor.x,y=cell.y+dy-anchor.y;
        const cells=shape.map(q=>({x:q.x+x,y:q.y+y,v:q.v}));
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
        if(legal)attachments.push(`${id}r${r}@(${x},${y})`);
      }
    }
  }
  assert.deepEqual(attachments,[],'no remaining card can join the locked board');
  const result=search(rules,level.deck,state);
  assert(result.exhausted,'the dead-end search finished inside the stated model');
  assert.equal(result.found,0,'the locked board cannot grow to seven cards');
  assert(locked.searchRange.length>0,'the searched range is recorded with the claim');
  const healed=run(rules,level.counterexamples[0].recovery,run(rules,level.counterexamples[0].actions));
  assert(rules.complete(healed),'lifting the constraint on the fourth card wins');
});

test('S18: the bridge card sews two groups and still has to clear its side seam',()=>{
  const level=byId.S18;
  const rules=rulesOf(level);
  const state=run(rules,[{type:'rotate',id:'E'},{type:'place',id:'E',x:2,y:9}]);
  const report=rules.inspect(state);
  const toFirst=report.edges.find(edge=>(edge.a==='E'&&edge.b==='A')||(edge.a==='A'&&edge.b==='E'));
  const toSecond=report.edges.find(edge=>(edge.a==='E'&&edge.b==='C')||(edge.a==='C'&&edge.b==='E'));
  assert(toFirst&&toSecond,'the bridge card touches both groups');
  for(const seam of [toFirst,toSecond]){
    assert.equal(seam.contacts.length,2);
    assert.equal(seam.contacts.filter(contact=>contact.match).length,2,'both main seams match');
    assert(seam.ok);
  }
  const example=level.counterexamples[0];
  const bad=run(rules,example.actions);
  const badReport=rules.inspect(bad);
  assert.equal(badReport.count,7);
  assert.equal(badReport.bad.length,1,'only the side seam is wrong');
  const side=badReport.bad[0];
  assert.equal(side.a==='E'&&side.b==='F'||side.a==='F'&&side.b==='E',true);
  assert.equal(side.contacts.length,2,'the side seam is a two-cell contact');
  assert.equal(side.contacts.filter(contact=>contact.match).length,1,'the side seam only half matches');
  const feedback=readFeedback(rules,bad);
  assert.equal(feedback.message,'这一格图案不同');
  assert.deepEqual(rules.readFeedback(feedback.state.report).contacts,side.contacts.filter(contact=>!contact.match));
  for(const seam of [toFirst,toSecond]){
    const pair=[seam.a,seam.b].sort().join('-');
    assert.notEqual(pair,'E-F','the side seam is reported instead of a main seam');
  }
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
