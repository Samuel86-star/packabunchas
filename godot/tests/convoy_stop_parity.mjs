import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {applyStroke, simulate, validateTracks} from '../source/starport-convoy/model.js';

const project = fileURLToPath(new URL('../', import.meta.url));
const base = {id: 1, title:'停一拍', levelVersion: 1, rulesVersion: 1, revision: 1, w: 5, h: 2, ships: [{id:'a',x:0,y:0}], order:['a'], exit:{x:4,y:0}, blocks:[], fixed:{}, junctions:{}, initial:{}, budget:4, ceremony_tier:'standard'};
const straight = {...base, stops:{'2,0':10}};
const line = [[0,0],[1,0],[2,0],[3,0],[4,0]];
const edited = applyStroke(straight, {}, line);
assert.equal(edited.ok, true);
assert.equal(Object.keys(edited.tracks).length, 4, 'Stop is a free fixed rail');
assert.equal(applyStroke(straight, edited.tracks, [[2,0]], {erase:true}).code, 'fixed');
assert.equal(applyStroke(straight, edited.tracks, [[2,0],[2,1]]).code, 'fixed');
assert.equal(validateTracks(straight, {...edited.tracks,'2,0':10}).ok, false);
const run = simulate(straight, edited.tracks);
assert.equal(run.status, 'success');
assert.deepEqual(run.frames.slice(2,5).map(f => [f.boats[0].x,f.boats[0].wait]), [[2,1],[2,0],[3,0]], 'Entry, one occupied wait, departure');
const vertical = {...base,w:2,h:5,exit:{x:0,y:4},stops:{'0,2':5}};
const verticalLine = [[0,0],[0,1],[0,2],[0,3],[0,4]];
const queue = {...base,w:6,h:3,budget:null,ships:[{id:'a',x:2,y:0},{id:'b',x:0,y:1}],order:['a','b'],exit:{x:5,y:1},junctions:{'2,1':{inputs:['N','W'],output:'E'}},stops:{'3,1':10}};
const queuePaths = [[[2,0],[2,1],[3,1],[4,1],[5,1]],[[0,1],[1,1],[2,1]]];
const cycle = {...base,w:5,h:4,budget:null,ships:[{id:'a',x:0,y:1}],exit:{x:4,y:3},junctions:{'1,1':{inputs:['W','S'],output:'E'}},stops:{'2,1':10}};
const cyclePaths = [[[0,1],[1,1],[2,1],[3,1],[3,2],[2,2],[1,2]],[[1,2],[1,1]]];
const cases = [];
const add = (name, level, operations) => {
  let tracks = {};
  const events = operations.map(op => {
    const change = applyStroke(level, tracks, op.cells, {erase:!!op.erase});
    if (change.ok) tracks = change.tracks;
    return {ok:change.ok, code:change.code || '', tracks};
  });
  cases.push({name,level,operations,events,tracks,sim:simulate(level,tracks)});
};
add('horizontal wait',straight,[{cells:line},{cells:[[2,0]],erase:true},{cells:[[2,0],[2,1]]}]);
add('vertical wait',vertical,[{cells:verticalLine}]);
add('rear-end collision',queue,queuePaths.map(cells=>({cells})));
add('true cycle with wait',cycle,cyclePaths.map(cells=>({cells})));
add('empty stops preserve old frames',{...base,budget:5,stops:{}},[{cells:line}]);
add('absent stops preserve old frames',{...base,budget:5},[{cells:line}]);
assert.deepEqual(cases[4].sim,cases[5].sim);
assert.equal(cases[2].sim.error.code,'collision');
assert.equal(cases[2].sim.error.tick,3);
assert.equal(cases[2].sim.error.message,'前车停一拍，后车追上啦。');
assert.equal(cases[2].sim.error.attempts.find(a=>a.id==='a').wait,true);
assert.equal(cases[3].sim.error.code,'cycle');
assert(cases[3].sim.frames.length > 7,'Waiting must not be mistaken for a repeated state');
for (const stops of [{'2,0':3},{'0,0':10},{'4,0':10},{'5,0':10},{'02,0':10},[],null]) {
  add('invalid stop '+JSON.stringify(stops),{...base,stops},[{cells:line}]);
  assert.equal(cases.at(-1).events[0].code,'invalid');
}
for (const extra of [{blocks:[[2,0]]},{junctions:{'2,0':{inputs:['N','W'],output:'E'}}},{fixed:{'2,0':5}}]) {
  add('overlapping stop '+JSON.stringify(extra),{...straight,...extra},[{cells:line}]);
  assert.equal(cases.at(-1).events[0].code,'invalid');
}
add('matching fixed stop',{...straight,fixed:{'2,0':10}},[{cells:line}]);
add('reverse approach',{...straight,ships:[{id:'a',x:4,y:0}],exit:{x:0,y:0}},[{cells:[...line].reverse()}]);
add('two consecutive stops',{...straight,stops:{'1,0':10,'2,0':10}},[{cells:line}]);
assert.equal(cases.at(-1).sim.ticks,6,'Each actual stop entry triggers its own wait');
add('safe following departure',{...queue,ships:[{id:'a',x:2,y:0},{id:'b',x:0,y:2}]},[{cells:queuePaths[0]},{cells:[[0,2],[0,1],[1,1],[2,1]]}]);
assert.equal(cases.at(-1).sim.status,'success','A follower can enter when the front car departs');

// Exercise the actual isolated authored fixtures, including recovery from each real failure.
const trials = JSON.parse(readFileSync(new URL('../../demo/tools/convoy-open-trials/stop-levels.json', import.meta.url), 'utf8'));
assert.deepEqual(trials.map(level=>level.trialId), ['S01','S02']);
for (const source of trials) {
  const level = {levelVersion:1,rulesVersion:1,revision:1,ceremony_tier:'standard',...source,trialLabel:source.trialId};
  add(`${source.trialId} solution`,level,source.solution.map(cells=>({cells})));
  assert.equal(cases.at(-1).sim.status,'success');
  assert.equal(source.counterexamples.length,2);
  for (const counter of source.counterexamples) {
    add(counter.id,level,counter.paths.map(cells=>({cells})));
    const failure = cases.at(-1);
    assert.equal(failure.sim.error.code,counter.expect,counter.id);
    assert.equal(failure.sim.error.tick,counter.expectTick,counter.id);
    assert.equal(failure.sim.error.message, source.trialId === 'S02' ? '前车停一拍，后车追上啦。' : '小艇在同一时刻相遇');
    const history = [level.initial, ...failure.events.slice(0,-1).map(event=>event.tracks)];
    let tracks = failure.tracks;
    failure.recoveryOperations = [...counter.paths.map(()=>({undo:true})), ...counter.recoveryPaths.map(cells=>({cells}))];
    const events = failure.recoveryOperations.map(op=>{
      if (op.undo) tracks = history.pop();
      else {
        const edit = applyStroke(level,tracks,op.cells);
        assert.equal(edit.ok,true,counter.id+' repair');
        tracks = edit.tracks;
      }
      return {ok:true,code:'',tracks};
    });
    failure.recovery = {events,sim:simulate(level,tracks)};
    assert.equal(failure.recovery.sim.status,'success',counter.id+' repaired success');
  }
}
const dir = mkdtempSync(path.join(tmpdir(),'convoy-stop-parity-'));
try {
  const input = path.join(dir,'cases.json'), output = path.join(dir,'native.json');
  writeFileSync(input, JSON.stringify(cases));
  execFileSync(process.env.GODOT_BIN || '/Applications/Godot.app/Contents/MacOS/Godot', ['--headless','--path',project,'--log-file',path.join(dir,'godot.log'),'--script','res://tests/convoy_stop_test.gd','--',`--input=${input}`,`--output=${output}`], {stdio:'inherit',timeout:60000});
  assert.doesNotMatch(readFileSync(path.join(dir,'godot.log'),'utf8'), /SCRIPT ERROR/, 'Native script errors invalidate parity');
  const actual = JSON.parse(readFileSync(output,'utf8'));
  assert.equal(actual.length,cases.length);
  let frames=0;
  for (const [i,native] of actual.entries()) {
    const js = cases[i];
    assert.deepEqual(native.events,js.events,js.name+' edit parity');
    for (const key of ['status','frames','ticks','arrivals']) assert.deepEqual(native.sim[key],js.sim[key],js.name+' '+key);
    if (js.sim.error) for (const [key,value] of Object.entries(js.sim.error)) {
      if (key !== 'message') assert.deepEqual(native.sim.error[key],value,js.name+' error '+key);
    }
    else assert.equal(native.sim.error,null);
    frames += js.sim.frames.length;
    if (js.sim.error?.message === '前车停一拍，后车追上啦。') assert.equal(native.sim.error.message, js.sim.error.message);
    if (js.recovery) {
      assert.deepEqual(native.recovery.events,js.recovery.events,js.name+' failure-state recovery edits');
      assert.deepEqual(native.recovery.sim,js.recovery.sim,js.name+' failure-state recovery exact frames');
      frames += js.recovery.sim.frames.length;
    }
  }
  console.log(`PASS stop parity: ${cases.length} scenarios, ${frames} exact frames, occupied wait, rear-end, cycle, fixed edits, signature and real board checks`);
} finally { rmSync(dir,{recursive:true,force:true}); }
