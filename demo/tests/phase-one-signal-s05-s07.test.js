import test from 'node:test';
import assert from 'node:assert/strict';
import {createSignalRules,SIGNAL_RULES_VERSION} from '../fusion-lab/signal-rules.js';
import {SIGNAL_LEVELS_S05_S07,getSignalLevelS05S07} from '../phase-one/signal-levels/s05-s07.js';

// Batch S05-S07 ships level facts only. The shared registry, the WeChat entry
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

// A placement that touches the assembly with exactly two matching contacts is
// the only way a lawful layout can grow. The search model is stated with every
// result, so a bounded run is never reported as a proof.
function extensions(rules,deck,state,{window=4}={}){
  const occupied=new Map();
  for(const id of Object.keys(state.poses))for(const cell of rules.cells(state,id))occupied.set(keyOf(cell.x,cell.y),cell);
  const entries=Object.entries(state.poses);
  const box={
    minX:Math.min(...entries.map(([,p])=>p.x)),maxX:Math.max(...entries.map(([,p])=>p.x))+2,
    minY:Math.min(...entries.map(([,p])=>p.y)),maxY:Math.max(...entries.map(([,p])=>p.y))+3,
  };
  const frontier=[];
  for(const [key]of occupied){
    const [x,y]=key.split(',').map(Number);
    if(DIRS.some(([dx,dy])=>!occupied.has(keyOf(x+dx,y+dy))))frontier.push({x,y});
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
        let overlap=false,contacts=0,allMatch=true;
        for(const q of cells){
          if(occupied.has(keyOf(q.x,q.y))){overlap=true;break;}
          for(const [nx,ny]of DIRS){
            const hit=occupied.get(keyOf(q.x+nx,q.y+ny));
            if(!hit)continue;
            contacts++;
            if(hit.v!==q.v)allMatch=false;
          }
        }
        if(overlap||contacts!==2||!allMatch)continue;
        out.push({id,x,y,r});
      }
    }
  }
  return out;
}

// Forward search over the extension model. `exhausted` is false when the state
// cap cut the search short; such a result is never used as a proof.
function search(rules,deck,state,{maxStates=120000}={}){
  const seen=new Set([layoutKey(state)]);
  const stack=[state];
  let visited=0,found=0,exhausted=true;
  while(stack.length){
    if(++visited>maxStates){exhausted=false;break;}
    const current=stack.pop();
    if(Object.keys(current.poses).length===7){
      if(rules.inspect(current).ok)found++;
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

// One shared traversal from every single-card opening. Every lawful layout is
// reachable by building along its own contact tree, so a card that shows up in
// one of the collected layouts can also be the first card placed.
function solveAll(rules,deck,{maxStates=200000}={}){
  const layouts=new Set();
  const seen=new Set();
  const stack=[];
  for(const id of Object.keys(deck))for(let r=0;r<4;r++){
    const start=withPose(rules.create(),id,{x:0,y:0,r});
    seen.add(layoutKey(start));
    stack.push(start);
  }
  let visited=0,exhausted=true;
  while(stack.length){
    if(++visited>maxStates){exhausted=false;break;}
    const current=stack.pop();
    if(Object.keys(current.poses).length===7){
      if(rules.inspect(current).ok)layouts.add(layoutKey(current));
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
  const openings=new Set();
  for(const layout of layouts)for(const [id,p]of JSON.parse(layout))openings.add(`${id}r${p[3]}`);
  return {layouts,openings,exhausted,visited};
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

const levels=SIGNAL_LEVELS_S05_S07;
const byId=Object.fromEntries(levels.map(level=>[level.localId,level]));
const rulesOf=level=>createSignalRules({deck:level.deck,initialPoses:level.initialPoses});

test('S05-S07 ship versioned nine-card decks with lawful presets',()=>{
  assert.equal(levels.length,3);
  assert.deepEqual(levels.map(level=>level.localId),['S05','S06','S07']);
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
    assert.equal(level.expectedTopology,'chain');
    const rules=rulesOf(level);
    const start=rules.create();
    assert(rules.validateState(start));
    assert.equal(Object.keys(level.initialPoses).length,{S05:2,S06:0,S07:0}[level.localId]);
    assert.equal(getSignalLevelS05S07(level.id),level);
  }
  const s05=rulesOf(byId.S05);
  const preset=s05.inspect(s05.create());
  assert.equal(preset.count,2);
  assert(preset.connected&&!preset.bad.length,'S05 preset is a lawful connected pair');
  for(const level of levels.slice(1)){
    const rules=rulesOf(level);
    assert.equal(Object.keys(rules.create().poses).length,0,`${level.localId} starts on empty paper`);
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

test('every counterexample is a lawful state, is diagnosed, and recovers into a win',()=>{
  for(const level of levels){
    const rules=rulesOf(level);
    for(const example of level.counterexamples){
      const actions=example.actions;
      assert.equal(actions.at(-1).type,'read');
      const bad=run(rules,actions);
      const report=rules.inspect(bad);
      assert.equal(report.count,example.expected.count);
      assert(rules.validateState(bad),'a wrong layout is still a lawful saved state');
      assert(!rules.complete(bad));
      const feedback=readFeedback(rules,bad);
      if(example.expected.pair){
        assert.equal(report.bad.length,1,`${level.localId}:${example.id} has one wrong seam`);
        const [a,b]=example.expected.pair;
        const edge=report.bad.find(item=>item.a===a&&item.b===b);
        assert(edge,`${level.localId}:${example.id} seam ${a}-${b} is reported`);
        assert.equal(edge.contacts.length,example.expected.contacts);
        assert.equal(edge.contacts.filter(contact=>contact.match).length,example.expected.matches);
        assert.equal(feedback.message,'这一格图案不同');
        assert.deepEqual(rules.readFeedback(feedback.state.report).contacts,edge.contacts.filter(contact=>!contact.match));
      }else{
        assert.equal(report.bad.length,example.expected.badSeams);
        assert.equal(report.connected,example.expected.connected);
        assert.equal(feedback.message,`收回 ${example.expected.count-7} 张`);
      }
      const recovery=example.recovery;
      assert.equal(recovery.at(-1).type,'read',`${level.localId}:${example.id} recovery ends on a deliberate read`);
      const healed=run(rules,recovery,bad);
      assert.equal(rules.inspect(healed).count,7);
      assert(rules.complete(healed),`${level.localId}:${example.id} recovery wins`);
    }
  }
});

test('S05: both candidates fit the same landing spot, only the decoy matches one pair',()=>{
  const level=byId.S05;
  const rules=rulesOf(level);
  const start=rules.create();
  const spot={x:0,y:15,r:0};
  assert(rules.fits(start,'I',spot)&&rules.fits(start,'H',spot),'both candidates fit the open end');
  const withI=withPose(start,'I',spot);
  const seamI=rules.inspect(withI).edges.find(edge=>edge.a==='A'&&edge.b==='I');
  assert.equal(seamI.contacts.length,2);
  assert.equal(seamI.contacts.filter(contact=>contact.match).length,2,'the correct candidate matches both pairs');
  const withH=withPose(start,'H',spot);
  const seamH=rules.inspect(withH).edges.find(edge=>edge.a==='A'&&edge.b==='H');
  assert.equal(seamH.contacts.length,2,'the decoy still touches exactly two cells');
  assert.equal(seamH.contacts.filter(contact=>contact.match).length,1,'the decoy matches only the first pair');
  const wrong=seamH.contacts.find(contact=>!contact.match);
  assert.equal(wrong.a.x,1,'the wrong pair is the second column');
  assert.equal(wrong.a.v,level.deck.A[1]);
  assert.equal(wrong.b.v,level.deck.H[5]);
  const openings=extensions(rules,level.deck,start);
  assert.deepEqual(openings.map(item=>`${item.id}r${item.r}@(${item.x},${item.y})`),['Ir0@(0,15)'],'only the correct candidate seams onto the open end');
});

test('S06: an eighth card is a lawful placement, the read reports the count and the return restores the win',()=>{
  const level=byId.S06;
  const rules=rulesOf(level);
  const example=level.counterexamples[0];
  const bad=run(rules,example.actions);
  const report=rules.inspect(bad);
  assert.equal(report.count,8);
  assert.equal(report.bad.length,0,'the eighth card sits on a lawful seam');
  assert(report.connected);
  assert.equal(readFeedback(rules,bad).message,'收回 1 张');
  const healed=run(rules,[{type:'return',id:'H'},{type:'read'}],bad);
  assert(rules.complete(healed));
  assert.equal(Object.keys(healed.poses).length,7);
});

test('S07: the decoy seats on a correct seam and still blocks the end of the chain',()=>{
  const level=byId.S07;
  const rules=rulesOf(level);
  const blocked=run(rules,[
    {type:'place',id:'A',x:0,y:21},{type:'place',id:'B',x:0,y:18},{type:'place',id:'C',x:0,y:15},
    {type:'place',id:'D',x:0,y:12},{type:'place',id:'E',x:0,y:9},{type:'place',id:'H',x:0,y:6},
  ]);
  const report=rules.inspect(blocked);
  assert.equal(report.count,6);
  assert(report.connected&&!report.bad.length,'the decoy seats on a correct seam, so the trap looks right');
  const seam=report.edges.find(edge=>edge.a==='E'&&edge.b==='H');
  assert.equal(seam.contacts.length,2);
  assert.equal(seam.contacts.filter(contact=>contact.match).length,2);
  const result=search(rules,level.deck,blocked);
  assert(result.exhausted,'the blocked-state search finished inside the stated model');
  assert.equal(result.found,0,'no lawful seven-card layout can grow out of the blocked end');
  const healed=run(rules,level.counterexamples[0].recovery,run(rules,level.counterexamples[0].actions));
  assert(rules.complete(healed));
});

test('S06 and S07 share one yardstick: openings, dead-end candidates and tray paging',()=>{
  const measured={};
  for(const localId of ['S06','S07']){
    const level=byId[localId];
    const rules=rulesOf(level);
    const solved=solveAll(rules,level.deck);
    assert(solved.exhausted,`${localId} opening search finished inside the stated model`);
    const first=level.witness.find(action=>action.type==='place');
    const afterFirst=withPose(rules.create(),first.id,{x:first.x,y:first.y,r:0});
    const candidates=extensions(rules,level.deck,afterFirst);
    const viable=[],dead=[];
    for(const candidate of candidates){
      const next=withPose(afterFirst,candidate.id,{x:candidate.x,y:candidate.y,r:candidate.r});
      const result=search(rules,level.deck,next);
      assert(result.exhausted,`${localId} second-step search finished inside the stated model`);
      (result.found?viable:dead).push(`${candidate.id}r${candidate.r}`);
    }
    measured[localId]={openings:solved.openings.size,viable:viable.length,dead:dead.length,tray:trayBurden(level)};
  }
  // S07 is the buffer level: it must not ask for more blind trials than S06.
  assert(measured.S07.openings<=measured.S06.openings,'S07 has no more viable openings than S06');
  assert(measured.S07.viable+measured.S07.dead<=measured.S06.viable+measured.S06.dead,'S07 offers no more second-step candidates than S06');
  assert(measured.S07.tray.switches<=measured.S06.tray.switches,'S07 needs no more tray paging than S06');
});

test('a concrete step exists on the author path and on an alternative local layout, and falls back to the relation layer when nothing is provable',()=>{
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
      const result=search(rules,level.deck,next.state);
      assert(result.exhausted,`${level.localId}:${key} search finished inside the stated model`);
      assert(result.found>0,`${level.localId}:${key} still reaches a lawful seven-card layout`);
    }
    const fallback=run(rules,examples.relationFallback.from);
    assert.equal(Object.keys(fallback.poses).length,8,`${level.localId} fallback board holds eight cards`);
    const result=search(rules,level.deck,fallback);
    assert(result.exhausted,`${level.localId} fallback search finished inside the stated model`);
    assert.equal(result.found,0,`${level.localId} offers no provable step and stays on the relation layer`);
  }
});

test('alternative lawful layouts are accepted as well',()=>{
  const rules=rulesOf(byId.S06);
  const alternative=run(rules,[
    {type:'place',id:'B',x:0,y:21},{type:'place',id:'C',x:0,y:18},{type:'place',id:'D',x:0,y:15},
    {type:'place',id:'E',x:0,y:12},{type:'place',id:'F',x:0,y:9},{type:'place',id:'G',x:0,y:6},
    {type:'place',id:'H',x:0,y:3},{type:'read'},
  ]);
  assert(rules.complete(alternative),'a different seven-card chain also clears the read');
});
