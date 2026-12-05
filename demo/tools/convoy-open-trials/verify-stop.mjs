import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {applyStroke, simulate} from '../../../godot/source/starport-convoy/model.js';
import {analyzeLevel, evaluatePaths, routeTiming} from './health.mjs';
import {visitBudgetLayouts} from './budget-proof.mjs';
const here = new URL('./', import.meta.url);
const raw = await readFile(new URL('stop-levels.json', here), 'utf8');
const levels = JSON.parse(raw);
function replay(level, paths) {
  let tracks = {...level.initial};
  for (const path of paths) {
    const step = applyStroke(level, tracks, path);
    assert.equal(step.ok, true, `${level.trialId}: legal budgeted stroke`);
    tracks = step.tracks;
  }
  return {tracks, ...simulate(level, tracks)};
}
function operational(run) {
  return {status:run.status, cost:Object.keys(run.tracks).length, error:run.error,
    arrivals:run.arrivals, finalTick:run.ticks, frames:run.frames};
}
const report = {schema:1, fixtureSha256:createHash('sha256').update(raw).digest('hex'),
  modelSha256:createHash('sha256').update(await readFile(new URL('../../../godot/source/starport-convoy/model.js', here))).digest('hex'),
  scope:'Two isolated mechanism benchmarks, not formal chapter levels; no human difficulty or optimal-edit certification.', levels:[]};
for (const level of levels) {
  const health = analyzeLevel(level, {ablations:false, fullBudget:true});
  assert.ok(health.geometry.R_open >= .85);
  assert.equal(health.geometry.crates,0);
  assert.equal(health.fullBudget.longLast[6].wins,0);
  assert.equal(health.fullBudget.longLast[8].wins,0);
  assert.equal(health.connected.denominator, health.fullBudget.inWindowLayouts);
  assert.equal(health.connected.success, health.fullBudget.inWindowWins);
  const win = replay(level, level.solution);
  assert.equal(win.status,'success');
  for (let i=0;i<level.ships.length;i++) {
    const arrival=win.frames.find(f=>f.arrivals.includes(level.ships[i].id)).tick;
    assert.equal(arrival,routeTiming(level,level.solution[i]).elapsedTicks);
  }
  const failures=level.counterexamples.map(c=> {
    const run=replay(level,c.paths), recovery=replay(level,c.recoveryPaths);
    assert.equal(run.status,'failure');assert.equal(run.error.code,c.expect);assert.equal(run.error.tick,c.tick);
    assert.equal(recovery.status,'success');
    return {id:c.id,name:c.name,explanation:c.explanation,recoveryExplanation:c.recoveryExplanation,
      run:operational(run), recovery:operational(recovery)};
  });
  const ordinary={...level,stops:{},fixed:{...level.fixed,...level.stops}};
  let ordinaryWins=0,ordinaryOutcomes={};
  const ordinarySearch=visitBudgetLayouts(ordinary,paths=> {
    const trial=evaluatePaths(ordinary,paths);ordinaryWins+=trial.code==='success';
    ordinaryOutcomes[trial.code]=(ordinaryOutcomes[trial.code]||0)+1;
  });
  const controls={ordinaryFullBudget:{...ordinarySearch,wins:ordinaryWins,outcomes:ordinaryOutcomes}};
  if(level.trialId==='S01') {
    assert.equal(ordinaryWins,0);
    const ship=level.ships[0];
    for(const [name,rules] of [['stopped',level],['ordinary',ordinary]]) {
      const solo={...rules,ships:[ship],order:[ship.id]};
      controls[name+'SameVehicle']=operational(replay(solo,[level.solution[0]]));
      assert.equal(controls[name+'SameVehicle'].status,'success');
    }
    assert.equal(controls.stoppedSameVehicle.finalTick,controls.ordinarySameVehicle.finalTick+1);
    assert.notEqual(controls.stoppedSameVehicle.finalTick%2,controls.ordinarySameVehicle.finalTick%2);
    assert.ok(health.sharing.sharedEditableCellCount>=2);
  } else {
    const safe=replay(ordinary,level.counterexamples[0].paths);
    assert.equal(safe.status,'success');controls.ordinaryFollowing=operational(safe);
    for(const failure of failures) {
      const wait=failure.run.error.attempts.find(a=>a.wait===true);
      assert.ok(wait);assert.deepEqual(wait.from,wait.to);
      const chasing=failure.run.error.attempts.find(a=>a.id!==wait.id);
      assert.deepEqual(chasing.to,wait.to);assert.equal(chasing.dir,wait.dir);
    }
  }
  report.levels.push({id:level.trialId,health:{geometry:health.geometry,cost:health.cost,fullBudget:health.fullBudget,connected:{denominator:health.connected.denominator,success:health.connected.success,status:health.connected.status},sharing:health.sharing,timing:health.stopEvidence.witness},witness:operational(win),failures,controls});
}
await writeFile(new URL('stop-verification.json',here),JSON.stringify(report,null,2)+'\n');
console.log(report.levels.map(r=>`${r.id}: ${r.health.fullBudget.wins}/${r.health.fullBudget.layouts}; ${r.failures.length} failures recovered; +6/+8 zero wins`).join('\n'));
