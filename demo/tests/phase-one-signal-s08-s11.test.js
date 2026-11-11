import test from 'node:test';
import assert from 'node:assert/strict';
import {createSignalRules,SIGNAL_RULES_VERSION} from '../fusion-lab/signal-rules.js';
import {SIGNAL_LEVELS_S08_S11,getSignalLevelS08S11} from '../phase-one/signal-levels/s08-s11.js';
import {getSignalLevel} from '../phase-one/signal-levels.js';
import {findSignalHint} from '../phase-one/signal-hint.js';

// Batch S08-S11 ships level facts only. The shared registry, the WeChat entry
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
        // Every contact with an already placed card must be a correct two-cell
        // seam, and at least one seam must exist.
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

// Every card that can be dropped on one slot and still seam correctly with the
// centre card, over all nine cards and all four orientations.
function slotCandidates(rules,deck,layout,centerId,slot){
  const center=layout[centerId];
  const centerCells=rules.shape(centerId,center.r).map(c=>({...c,x:c.x+center.x,y:c.y+center.y}));
  const occupied=new Set();
  for(const [id,p] of Object.entries(layout)){
    if(id===centerId)continue;
    for(const cell of rules.shape(id,p.r))occupied.add(keyOf(cell.x+p.x,cell.y+p.y));
  }
  const out=[];
  for(const id of Object.keys(deck)){
    if(id===centerId||layout[id])continue;
    for(let r=0;r<4;r++){
      const cells=rules.shape(id,r).map(c=>({...c,x:c.x+slot.x,y:c.y+slot.y}));
      if(cells.some(cell=>occupied.has(keyOf(cell.x,cell.y))))continue;
      const contacts=[];
      for(const u of cells)for(const v of centerCells){
        if(Math.abs(u.x-v.x)+Math.abs(u.y-v.y)===1)contacts.push([u,v]);
      }
      if(contacts.length!==2)continue;
      if(!contacts.every(([u,v])=>u.v===v.v))continue;
      out.push({id,r});
    }
  }
  return out;
}

const levels=SIGNAL_LEVELS_S08_S11;
const byId=Object.fromEntries(levels.map(level=>[level.localId,level]));
const rulesOf=level=>createSignalRules({deck:level.deck,initialPoses:level.initialPoses});
const poseOf=(state,id)=>state.poses[id];

test('S08-S11 ship versioned nine-card decks with lawful presets',()=>{
  assert.equal(levels.length,4);
  assert.deepEqual(levels.map(level=>level.localId),['S08','S09','S10','S11']);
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
    assert.equal(level.hints.observe.length>0,true);
    assert.equal(level.hints.relation.length>0,true);
    assert.equal(level.evidenceBoundary.length>0,true);
    assert.equal(getSignalLevelS08S11(level.id),level);
    // Every claim states its kind, so a local fact, a known solution and a
    // proven necessity never share one sentence.
    assert.deepEqual(level.claims.map(claim=>claim.kind).sort(),
      ['local-legal','necessary-condition','solution-exists']);
    for(const claim of level.claims)assert(claim.subject&&claim.basis&&claim.result,`${level.localId} claim detail`);
  }
  const decks=levels.map(level=>Object.values(level.deck).map(values=>values.join(',')).join('|'));
  assert.equal(new Set(decks).size,4,'every level ships its own deck');
  for(const level of levels){
    const rules=rulesOf(level);
    const start=rules.create();
    assert(rules.validateState(start));
    assert.equal(Object.keys(level.initialPoses).length,{S08:3,S09:4,S10:2,S11:0}[level.localId]);
  }
  const s08=rulesOf(byId.S08);
  const preset=s08.inspect(s08.create());
  assert.equal(preset.count,3);
  assert(preset.connected&&!preset.bad.length,'S08 preset is a lawful connected chain');
  const s09=rulesOf(byId.S09);
  const groups=s09.inspect(s09.create());
  assert.equal(groups.count,4);
  assert.equal(groups.connected,false,'S09 starts as two separated groups');
  assert.equal(groups.bad.length,0,'both S09 groups are lawful on their own');
  const s10=rulesOf(byId.S10);
  const pair=s10.inspect(s10.create());
  assert.equal(pair.count,2);
  assert(pair.connected&&!pair.bad.length,'S10 preset is a lawful pair');
  assert.equal(Object.keys(rulesOf(byId.S11).create().poses).length,0,'S11 starts on empty paper');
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
      const actions=example.actions;
      assert.equal(actions.at(-1).type,'read');
      const bad=run(rules,actions);
      const report=rules.inspect(bad);
      assert.equal(report.count,example.expected.count);
      assert(rules.validateState(bad),'a wrong layout is still a lawful saved state');
      assert(!rules.complete(bad));
      const feedback=readFeedback(rules,bad);
      const [a,b]=example.expected.pair;
      const edge=report.bad.find(item=>item.a===a&&item.b===b);
      assert(edge,`${level.localId}:${example.id} seam ${a}-${b} is reported`);
      assert.equal(report.bad.length,1,`${level.localId}:${example.id} has one wrong seam`);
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

test('S08: two candidates seam onto the same middle edge and change what follows',()=>{
  const level=byId.S08;
  const rules=rulesOf(level);
  const preset={A:{x:0,y:0,r:0},B:{x:0,y:3,r:0},C:{x:0,y:6,r:0}};
  const branch=slotCandidates(rules,level.deck,preset,'B',{x:2,y:4});
  assert.deepEqual(branch.map(candidate=>`${candidate.id}r${candidate.r}`),['Dr1','Er1'],
    'only D and E, both turned 90°, may claim the middle edge');
  const withD={...preset,D:{x:2,y:4,r:1}};
  const withE={...preset,E:{x:2,y:4,r:1}};
  for(const [id,layout]of [['D',withD],['E',withE]]){
    const state={...rules.create(),poses:layout};
    const seam=rules.inspect(state).edges.find(edge=>edge.a==='B'&&edge.b===id);
    assert.equal(seam.contacts.length,2);
    assert.equal(seam.contacts.filter(contact=>contact.match).length,2,`${id} seams onto B with both pairs`);
  }
  const afterD=slotCandidates(rules,level.deck,withD,'D',{x:5,y:4});
  const afterE=slotCandidates(rules,level.deck,withE,'E',{x:5,y:4});
  assert(afterD.some(candidate=>candidate.id==='F'&&candidate.r===0),'F follows D');
  assert(!afterE.some(candidate=>candidate.id==='F'&&candidate.r===0),'F does not follow E');
  assert(afterE.some(candidate=>candidate.id==='G'&&candidate.r===0),'G follows E');
  assert(!afterD.some(candidate=>candidate.id==='G'&&candidate.r===0),'G does not follow D');
  // Both branches reach a legal seven-card ending, so the choice is a trade-off.
  const branchRuns=[['D','F'],['E','G']];
  for(const [first,second]of branchRuns){
    const actions=[{type:'rotate',id:first},{type:'place',id:first,x:2,y:4},
      {type:'place',id:second,x:5,y:4},{type:'place',id:'H',x:0,y:9},{type:'place',id:'I',x:0,y:12},{type:'read'}];
    const rules2=rulesOf(level);
    const end=run(rules2,actions);
    assert(rules2.complete(end),`${first} branch wins on its own read`);
  }
});

test('S09: one card bridges both groups, and the preset may be taken apart',()=>{
  const level=byId.S09;
  const rules=rulesOf(level);
  const state=run(rules,[{type:'rotate',id:'E'},{type:'place',id:'E',x:2,y:9}]);
  const report=rules.inspect(state);
  const toGroupOne=report.edges.find(edge=>(edge.a==='E'&&edge.b==='B')||(edge.a==='B'&&edge.b==='E'));
  const toGroupTwo=report.edges.find(edge=>(edge.a==='E'&&edge.b==='D')||(edge.a==='D'&&edge.b==='E'));
  assert(toGroupOne&&toGroupTwo,'the bridge card touches both groups');
  for(const edge of [toGroupOne,toGroupTwo]){
    assert.equal(edge.contacts.length,2);
    assert.equal(edge.contacts.filter(contact=>contact.match).length,2,'both bridge seams match');
    assert(edge.ok);
  }
  const rebuilt=level.extraReplays.find(replay=>replay.id==='rebuilt-from-scratch');
  const start=rules.create();
  assert.equal(Object.keys(start.poses).length,4);
  const dismantled=run(rules,rebuilt.actions.slice(0,4),start);
  assert.equal(Object.keys(dismantled.poses).length,0,'the preset can be taken apart');
  const end=run(rules,rebuilt.actions,dismantled);
  assert(rules.complete(end),'the rebuilt chain still clears the read');
});

test('S10: three matching contacts are reported as a contact-count error first',()=>{
  const level=byId.S10;
  const rules=rulesOf(level);
  const example=level.counterexamples[0];
  const bad=run(rules,example.actions);
  const report=rules.inspect(bad);
  assert.equal(report.count,7);
  assert.equal(report.bad.length,1);
  const seam=report.bad[0];
  assert.equal(seam.a==='A'&&seam.b==='C'||seam.a==='C'&&seam.b==='A',true);
  assert.equal(seam.contacts.length,3,'the decoy seam touches three cells');
  assert.equal(seam.contacts.filter(contact=>contact.match).length,3,'all three symbol pairs match');
  const feedback=readFeedback(rules,bad);
  assert.equal(feedback.message,'这里贴了 3 格，只能贴 2 格');
  assert.deepEqual(rules.readFeedback(feedback.state.report).contacts,seam.contacts);
  assert(!feedback.message.includes('符号'),'the contact count outranks the symbol check');
  // One turn turns the three-cell contact into a lawful two-cell seam.
  const healed=run(rules,example.recovery,bad);
  assert(rules.complete(healed));
  const after=rules.inspect(healed);
  const fixed=after.edges.find(edge=>(edge.a==='A'&&edge.b==='C')||(edge.a==='C'&&edge.b==='A'));
  assert.equal(fixed.contacts.length,2);
  assert.equal(fixed.contacts.filter(contact=>contact.match).length,2);
});

test('S10: three matching contacts are reported as a contact-count error first',()=>{
  const level=byId.S10;
  const rules=rulesOf(level);
  const example=level.counterexamples[0];
  const bad=run(rules,example.actions);
  const report=rules.inspect(bad);
  assert.equal(report.count,7);
  assert.equal(report.bad.length,1,'only the flush seam is wrong');
  const seam=report.bad[0];
  assert.equal(seam.a==='A'&&seam.b==='C'||seam.a==='C'&&seam.b==='A',true);
  assert.equal(seam.contacts.length,3,'the two flush cards touch three cells');
  assert.equal(seam.contacts.filter(contact=>contact.match).length,3,'all three symbol pairs match');
  const feedback=readFeedback(rules,bad);
  assert.equal(feedback.message,'这里贴了 3 格，只能贴 2 格');
  assert.deepEqual(rules.readFeedback(feedback.state.report).contacts,seam.contacts);
  assert(!feedback.message.includes('符号'),'the contact count outranks the symbol check');
  // Turning the card turns the three-cell contact into a lawful two-cell seam.
  const healed=run(rules,example.recovery,bad);
  assert(rules.complete(healed));
  const fixed=rules.inspect(healed).edges.find(edge=>(edge.a==='A'&&edge.b==='C')||(edge.a==='C'&&edge.b==='A'));
  assert.equal(fixed.contacts.length,2);
  assert.equal(fixed.contacts.filter(contact=>contact.match).length,2);
  // Shifting the card only shortens the contact; the symbols still miss, so the
  // turn is the repair this level ships.
  const shifted=run(rules,[{type:'place',id:'C',x:8,y:13}],bad);
  const shiftedSeam=rules.inspect(shifted).edges
    .find(edge=>(edge.a==='A'&&edge.b==='C')||(edge.a==='C'&&edge.b==='A'));
  assert.equal(shiftedSeam.contacts.length,2);
  assert.equal(shiftedSeam.contacts.filter(contact=>contact.match).length,0,'shifting does not repair the symbols');
});

test('S11: the two edges of one centre share a candidate, unlike S04',()=>{
  const level=byId.S11;
  const rules=rulesOf(level);
  const board={C:{x:6,y:6,r:0},B:{x:6,y:0,r:0},F:{x:6,y:12,r:0},
    H:{x:6,y:15,r:0},D:{x:3,y:6,r:1},G:{x:0,y:6,r:1}};
  const up=slotCandidates(rules,level.deck,board,'C',{x:6,y:3});
  const down=slotCandidates(rules,level.deck,board,'C',{x:6,y:9});
  assert.deepEqual(up.map(candidate=>`${candidate.id}r${candidate.r}`),['Ar0','Er0'],
    'the upper edge admits exactly A and E');
  assert.deepEqual(down.map(candidate=>`${candidate.id}r${candidate.r}`),['Er0'],
    'the lower edge admits exactly E');
  const upIds=up.map(candidate=>candidate.id),downIds=down.map(candidate=>candidate.id);
  assert(upIds.some(id=>downIds.includes(id)),'the two edges compete for the same card');
  // Spending E on the upper edge empties the lower edge.
  const spent={...board,E:{x:6,y:3,r:0}};
  const afterSpending=slotCandidates(rules,level.deck,spent,'C',{x:6,y:9});
  assert.deepEqual(afterSpending,[],'the lower edge has no candidate left once E is spent');
  // S04 compares two independent sides; its candidate sets do not overlap.
  const s04=getSignalLevel('signal:04');
  const s04rules=createSignalRules({deck:s04.deck,initialPoses:s04.initialPoses});
  const s04layout={C:{x:3,y:0,r:0},A:{x:3,y:3,r:0},E:{x:3,y:6,r:0},
    D:{x:0,y:4,r:1},B:{x:5,y:3,r:1},F:{x:8,y:3,r:1},G:{x:6,y:0,r:0}};
  const s04withoutD={...s04layout};
  delete s04withoutD.D;
  const s04withoutB={...s04layout};
  delete s04withoutB.B;
  const s04left=slotCandidates(s04rules,s04.deck,s04withoutD,'A',{x:0,y:4});
  const s04right=slotCandidates(s04rules,s04.deck,s04withoutB,'A',{x:5,y:3});
  const s04leftIds=s04left.map(candidate=>candidate.id),s04rightIds=s04right.map(candidate=>candidate.id);
  assert.equal(s04leftIds.some(id=>s04rightIds.includes(id)),false,
    'S04 branch candidates never overlap, so S11 adds a cross-edge decision');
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

test('the same witness text is accepted for alternative lawful layouts',()=>{
  const rules=rulesOf(byId.S09);
  const alternative=run(rules,[
    {type:'rotate',id:'E'},{type:'place',id:'E',x:2,y:9},
    {type:'place',id:'F',x:0,y:3},{type:'place',id:'G',x:5,y:3},{type:'read'},
  ]);
  assert(rules.complete(alternative),'a second bridge route also clears the read');
  const s11=rulesOf(byId.S11);
  const alternativeTree=run(s11,[
    {type:'place',id:'C',x:6,y:6},{type:'place',id:'A',x:6,y:3},{type:'place',id:'E',x:6,y:9},
    {type:'place',id:'F',x:6,y:12},{type:'place',id:'H',x:6,y:15},
    {type:'rotate',id:'D'},{type:'place',id:'D',x:3,y:6},
    {type:'rotate',id:'G'},{type:'place',id:'G',x:0,y:6},{type:'read'},
  ]);
  assert(s11.complete(alternativeTree),'the three-branch tree clears the read');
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
