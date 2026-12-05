import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {analyzeLevel,evaluatePaths,routeTiming,enumerateBounded,isStopRearEnd} from './health.mjs';
import {visitBudgetLayouts,entrySignature,firstPair} from './budget-proof.mjs';
import {compareStopCampaign} from './layout-similarity.mjs';
import {LEVELS} from '../../../godot/source/starport-convoy/levels.js';
import {simulate} from '../../../godot/source/starport-convoy/model.js';
const levels=JSON.parse(await readFile(new URL('stop-levels.json',import.meta.url)));
test('stop cost and geometry agree in both independent enumerations',()=>{
  for(const l of levels){
    const r=analyzeLevel(l,{ablations:false,fullBudget:true});
    assert.equal(r.geometry.editableCells,23);
    assert.equal(r.geometry.stops,1);
    assert.equal(r.fullBudget.inWindowLayouts,r.connected.denominator);
    assert.equal(r.fullBudget.inWindowWins,r.connected.success);
    assert.ok(r.fullBudget.wins>0);
    assert.equal(r.fullBudget.minimumPaid,r.bestWitness.cost);
    assert.equal(r.fullBudget.longLast[6].wins,0);
    assert.equal(r.fullBudget.longLast[8].wins,0);
    for(const stop of Object.keys(l.stops)) assert.ok(!Object.hasOwn(r.bestWitness.tracks,stop));
  }
});
test('actual elapsed windows differ from geometry and match official arrival frames',()=>{
  for(const l of levels){
    const r=analyzeLevel(l,{ablations:false});
    const run=evaluatePaths(l,l.solution).result;
    for(let i=0;i<l.ships.length;i++){
      const id=l.ships[i].id,t=routeTiming(l,l.solution[i]);
      assert.equal(t.elapsedTicks,run.frames.find(f=>f.arrivals.includes(id)).tick);
      assert.equal(r.knownWitness.windows[`${l.exit.x},${l.exit.y}`].visits.find(v=>v.ship===id).tick,t.elapsedTicks);
    }
    assert.ok(r.knownWitness.occupancy.length>0);
    for(const hold of r.knownWitness.occupancy){
      const before=run.frames[hold.enteredTick].boats.find(b=>b.id===hold.ship);
      const held=run.frames[hold.heldTick].boats.find(b=>b.id===hold.ship);
      assert.deepEqual([before.x,before.y],[held.x,held.y]);
      assert.equal(before.wait,1);assert.equal(held.wait,0);
    }
  }
});
test('no-stop S01 cannot win in the full budget, S02 ordinary following can',()=>{
  const [a,b]=levels;
  const ordinary=l=>({...l,stops:{},fixed:{...l.fixed,...l.stops}});
  let wins=0;
  visitBudgetLayouts(ordinary(a),paths=>wins+=evaluatePaths(ordinary(a),paths).code==='success');
  assert.equal(wins,0);
  assert.equal(evaluatePaths(ordinary(b),b.counterexamples[0].paths).code,'success');
  const chasing=evaluatePaths(b,b.counterexamples[0].paths).result.error;
  assert.equal(chasing.tick,4);
  assert.ok(chasing.attempts.some(a=>a.wait===true));
});
test('path banks respect stop straight ports instead of inventing a turn',()=>{
  for(const l of levels)for(const ship of l.ships){
    for(const path of enumerateBounded(l,ship).paths){
      for(let i=1;i<path.length-1;i++)if(Object.hasOwn(l.stops,path[i].join(','))){
        assert.equal(path[i-1][1],path[i+1][1]);
        assert.equal(Math.abs(path[i-1][0]-path[i+1][0]),2);
      }
    }
  }
});


test('stop ablation compares the same full-board denominator and retains causal witnesses',()=>{
  for(const l of levels){
    const r=analyzeLevel(l,{ablations:false,fullBudget:true}), e=r.stopEvidence;
    assert.equal(e.actualControl.status,'complete-full-budget');
    assert.equal(e.actualControl.layouts,r.fullBudget.layouts);
    assert.equal(e.actualControl.wins,r.fullBudget.wins);
    assert.equal(e.ordinaryFixedControl.layouts,e.actualControl.layouts);
    assert.equal(Object.values(e.actualControl.outcomes).reduce((a,b)=>a+b,0),r.fullBudget.layouts);
    assert.ok(e.materiallyChangesChallenge);
    if(e.causalComparison.rearEndWitness){
      const w=e.causalComparison.rearEndWitness;
      assert.equal(evaluatePaths(l,w.paths).code,'collision');
      assert.equal(evaluatePaths({...l,stops:{},fixed:{...l.fixed,...l.stops}},w.paths).code,'success');
      assert.ok(w.attempts.some(a=>a.wait));
    }
  }
});

test('C43–C60 meet the complete stop-campaign gates with measured positive controls',()=>{
  const chapter=LEVELS.filter(l=>l.id>=43);
  assert.deepEqual(chapter.map(l=>l.id),Array.from({length:18},(_,i)=>43+i));
  for(const l of chapter){
    const r=analyzeLevel(l,{fullBudget:true}),f=r.fullBudget,e=r.stopEvidence,id=l.localId;
    assert.equal(l.chapterId,Math.floor((l.id-1)/6)+1,id);
    assert.equal(l.ships.length,3,id);
    assert.ok(l.w<=7&&l.h<=7&&l.blocks.length<=1,id);
    assert.ok(Object.keys(l.stops||{}).length>0,id);
    assert.ok(r.geometry.R_open>=.85&&r.cost.S_slack>=8,id);
    assert.ok(Number.isInteger(l.budget)&&r.cost.deltaB>=0&&r.cost.deltaB<=1,id);
    assert.equal(f.status,'complete-full-budget',id);
    assert.equal(r.connected.status,'exact-in-bounded-model',id);
    assert.equal(f.inWindowLayouts,r.connected.denominator,id);
    assert.equal(f.inWindowWins,r.connected.success,id);
    assert.ok(r.connected.denominator>=100&&r.connected.passRate<=r.qualityTargets.maximumPassRate,id);
    assert.ok(f.wins>0&&f.minimumPaid===l.budget-r.cost.deltaB,id);
    assert.deepEqual(r.reviewFlags,[],id);
    for(const extra of [6,8])assert.equal(f.longLast[extra].wins,0,id);
    const breathing=[46,52,58].includes(l.id);
    assert.equal(r.trap.tier,breathing?2:3,id);
    if(!breathing){
      assert.equal(f.winsWithGreedyEntries,0,id);
      const paired=f.greedyPair&&!f.winningPairs[f.greedyPair];
      const control=paired?f.relaxedPair:f.relaxedEntries;
      assert.equal(control.status,'complete-full-budget',id);
      const w=control.witness;
      assert.ok(w&&w.budget>l.budget&&w.budget<=l.budget+2,id);
      assert.equal(evaluatePaths(l,w.paths).code,'budget',id);
      assert.equal(evaluatePaths({...l,budget:w.budget},w.paths).code,'success',id);
      assert.equal(paired?firstPair(l,w.paths):entrySignature(l,w.paths),paired?f.greedyPair:f.greedyEntries,id);
    }
    assert.ok(e.materiallyChangesChallenge,id);
    assert.equal(e.actualControl.wins,f.wins,id);
    assert.equal(e.actualControl.layouts,f.layouts,id);
    assert.equal(e.ordinaryFixedControl.layouts,f.layouts,id);
    assert.ok(e.counterexamples.length>=2,id);
    for(const c of e.counterexamples){
      assert.equal(c.actual.phase,'run',id+': '+c.id);
      assert.notEqual(c.actual.code,'success',id+': '+c.id);
      assert.equal(c.actual.code,c.expectedCode,id+': '+c.id);
      assert.equal(c.actual.tick,c.expectedTick,id+': '+c.id);
      assert.ok(c.cost<=l.budget,id+': '+c.id);
      assert.equal(c.recovery?.code,'success',id+': '+c.id);
      assert.ok(c.recovery.cost<=l.budget,id+': '+c.id);
    }
    const actual=evaluatePaths(l,r.knownWitness.paths).result;
    for(let i=0;i<l.ships.length;i++)assert.equal(routeTiming(l,r.knownWitness.paths[i]).elapsedTicks,
      actual.frames.find(frame=>frame.arrivals.includes(l.ships[i].id)).tick,id);
    for(const hold of e.witness.occupancy){
      const entered=actual.frames.find(frame=>frame.tick===hold.enteredTick).boats.find(b=>b.id===hold.ship);
      const waited=actual.frames.find(frame=>frame.tick===hold.heldTick).boats.find(b=>b.id===hold.ship);
      assert.deepEqual([entered.x,entered.y],[waited.x,waited.y],id);
      assert.equal(entered.wait,1,id); assert.equal(waited.wait,0,id);
    }
    if(l.chapterId===9)assert.ok(e.causalComparison.rearEndFailuresRemoved>0,id+': chapter nine needs a genuine stop rear-end control');
    for(const a of r.ablations.filter(a=>a.kind==='crate'))assert.equal(a.assessment,'changes-bounded-behavior',id);
    if([59,60].includes(l.id)){
      assert.deepEqual([l.w,l.h],[7,7],id);
      assert.equal(Object.keys(l.junctions).length,3,id);
    }
    if(l.id===59)assert.ok(Object.keys(l.initial).length>0,'C59 includes a real starting-rail trap');
    if(l.id===60)assert.ok(r.geometry.ordinaryFixed>0,'C60 includes free ordinary rails');
    if(l.id===43){
      assert.equal(e.ordinaryFixedControl.wins,0,'C43 must need the extra stop tick to fit the public budget');
      const firstRun=simulate(l,l.initial);
      const held=firstRun.frames.some((frame,i)=>i>0&&frame.boats.some(boat=>{
        const before=firstRun.frames[i-1].boats.find(b=>b.id===boat.id);
        return before?.wait===1&&boat.wait===0&&before.x===boat.x&&before.y===boat.y;
      }));
      assert.ok(held,'C43 first run must visibly complete a one-tick stop hold');
    }
    if(l.id===55)assert.ok(Object.keys(e.actualControl.winningStopVisitors).every(k=>k.split(';').every(v=>v.endsWith(':'))),'C55 wins must avoid every stop');
  }
  const lateEight=chapter.filter(l=>[47,48].includes(l.id));
  assert.ok(lateEight.some(l=>Object.keys(l.junctions).length===3),'C47–C48 include three junctions');
  assert.ok(lateEight.some(l=>Object.keys(l.fixed).some(k=>!l.junctions[k]&&!l.stops[k])),'C47–C48 include free rails');
  for(const r of compareStopCampaign(LEVELS))assert.deepEqual(r.sameFacilities,[],r.level);
});


test('an unrelated waiting car cannot turn another collision into stop rear-ending',()=>{
  const held={id:'c',from:[4,4],to:[4,4],wait:true};
  const collision={code:'collision',cells:[[1,1]],attempts:[
    {id:'a',from:[0,1],to:[1,1]}, {id:'b',from:[1,0],to:[1,1]}, held]};
  assert.equal(isStopRearEnd(collision),false);
  assert.equal(isStopRearEnd({code:'collision',cells:[[4,4]],attempts:[
    held,{id:'a',from:[4,3],to:[4,4]}]}),true);
  assert.equal(isStopRearEnd({...collision,code:'broken'}),false);
});
