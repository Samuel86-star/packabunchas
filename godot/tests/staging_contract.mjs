import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {newAttempt, move, rotate, turnCabin, holdCabin, undo, complete, occupied} from '../../demo/core.js';
import {lockedAtPhase, staticSearch} from '../../docs/review/level-design-staging/packing/verify/packing-search.mjs';
import {createBridge} from '../../demo/phase-one/bridge.js';
import {createSignalRules} from '../../demo/fusion-lab/signal-rules.js';
import {createPuzzle, create, reduce, status, candidatePage} from '../../demo/phase-one/jigsaw.js';
import {initialTracks, applyStroke, simulate} from '../source/starport-convoy/model.js';
import {PHASE_ONE_ROUTE as planningRoute} from '../../demo/phase-one/route-data.js';
import {PHASE_ONE_ROUTE as nativeRoute} from '../source/phase-one/route-data.js';
import {exportConvoyCatalog} from '../tools/export_convoy_catalog.mjs';

const dir = resolve(process.argv[2] ?? new URL('../', import.meta.url).pathname);
function fixtures(mode) {
  return JSON.parse(readFileSync(join(dir, 'tests/fixtures/stage1-' + mode + '.json')));
}
async function catalog(path, name) {
  return (await import(pathToFileURL(join(dir, 'source', path))))[name];
}
for (const [station, file, name] of [
  ['packing', 'packing-campaign.js', 'PACKING_CAMPAIGN'],
  ['convoy', 'starport-convoy/levels.js', 'LEVELS'],
  ['signal', 'phase-one/signal-levels.js', 'SIGNAL_LEVELS'],
  ['bridge', 'phase-one/bridge-levels.js', 'BRIDGE_LEVELS'],
]) {
  const source = await catalog(file, name);
  const levels = source.levels ?? source;
  assert.equal(levels.length, station === 'convoy' ? 60 : 30);
  for (const [index, level] of levels.entries()) {
    assert.equal(level.id, index + 1);
    assert.equal(level.key, station + ':' + String(level.id).padStart(2, '0'));
    assert.equal(level.chapterId, Math.ceil((index + 1) / 6));
    assert(level.title.length > 0);
  }
}
function packing(level, fixture) {
  function run(actions, state = newAttempt(level)) {
    for (const a of actions) {
      const ops = {place: () => move(level,state,a.id,{x:a.x,y:a.y,r:state.rotations[a.id]}),
        return: () => move(level,state,a.id,null), rotate: () => rotate(level,state,a.id),
        turnCabin: () => turnCabin(level,state,a.index), holdCabin: () => holdCabin(level,state,a.index), undo: () => undo(state,level)};
      assert.equal(ops[a.type](), a.accepted !== false, level.localId + ' ' + a.type);
    }
    return state;
  }
  assert(complete(level,run(fixture.witness).placements));
  for (const path of level.hintAlternatives ?? []) {
    assert(complete(level,run(path).placements), level.localId + ' alternate route must finish');
  }
  for (const e of fixture.counterexamples) {
    const state = run(e.actions);
    assert(!complete(level,state.placements));
    assert(complete(level,run(e.recovery,state).placements));
  }
}
const p = fixtures('packing'), packingLevels = (await catalog('packing-campaign.js','PACKING_CAMPAIGN')).levels, p1 = packingLevels[0];
assert.deepEqual(packingLevels.slice(0, 6).map(level => level.saveId), [1, 2, 4, 3, 5, 6]);
assert.deepEqual(packingLevels.slice(0, 6).map(level => level.localId), ['P01', 'P02', 'P04', 'P03', 'P05', 'P06']);
assert.equal(p.levels[2].witness.length, 2);
assert.equal(p.levels[3].witness.length, 5);
for (const [index, level] of packingLevels.entries()) {
  assert.equal(p.levels[index].id, level.id);
  assert.equal(p.levels[index].saveId, level.saveId);
  const raw = JSON.parse(readFileSync(new URL(`../../docs/review/level-design-staging/packing/levels/ch${level.chapterId}-p${String(level.saveId).padStart(2, '0')}.json`, import.meta.url)));
  for (const key of ['board', 'pieces', 'initialPlacements', 'cabin']) assert.deepEqual(level[key], raw[key]);
  assert.deepEqual(p.levels[index].witness, raw.witness);
  assert.deepEqual(p.levels[index].counterexamples, raw.counterexamples);
  for (const key of ['title', 'instruction']) assert.equal(level[key], raw[key].replace(/\s+/gu, ''));
  if (![24, 27].includes(level.saveId) && !/[A-Z]/u.test(raw.hints.L1)) assert.equal(level.hints.L1, raw.hints.L1.replace(/\s+/gu, ''));
  assert.doesNotMatch(level.hints.L1, /[A-Za-z]/u, level.localId + ': reference a visible feature or location');
  assert.deepEqual(level.hintActions, raw.witness.map(({accepted, ...step}) => step));
  assert.deepEqual(level.hintAlternatives, raw.alternateWitnesses?.map(path => path.map(({accepted, ...step}) => step)));
  assert.deepEqual(level.hintStep, level.hintActions[0]);
  assert(level.hints.L2.length <= 40, level.localId + ': next-step note must stay concise');
  assert.doesNotMatch(level.hints.L2, /[A-Z]|turnCabin|holdCabin|r[0-3]|[（(]\d+[,，]/, level.localId);
  packing(level, p.levels[index]);
}
// A fixed opening alone cannot prove that H has to turn. Try all four
// phases of the locked piece, allowing every orientation for the other pieces.
const p05 = packingLevels[4];
assert.deepEqual(p05.cabin, {x:0, y:0, size:3});
assert.deepEqual(p05.initialPlacements.A, {x:0, y:1, r:3});
assert.deepEqual(p05.pieces.map(p => p.initialRotation), [3, 2, 0, 0]);
assert.equal(p05.hintActions.length, 6);
const earlyTurn = newAttempt(p05);
assert(turnCabin(p05, earlyTurn, 0));
assert(!move(p05, earlyTurn, 'H', {x:1,y:1,r:2}), 'Old five-action bypass now fails on its first placement');
assert(move(p05, earlyTurn, 'H', {x:1,y:0,r:2}), 'One early turn must leave H an entry');
const relaxed = {...p05, pieces:p05.pieces.map(piece => ({...piece, heavy:false}))};
const heavy = p05.pieces.find(piece => piece.id === 'H');
assert(heavy.heavy);
for (let phase = 0; phase < 4; phase++) {
  const fixed = lockedAtPhase(p05, [phase]);
  assert.equal(staticSearch(p05, {fixed}).solutions.length, 0, 'H cannot stay in its initial orientation');
  const result = staticSearch(relaxed, {fixed, limit:2});
  assert(result.exhausted && result.solutions.length === 1, 'One geometric finish per phase');
  assert(occupied(heavy, result.solutions[0].H).every(([x,y]) => x < 3 && y < 3), 'H stays inside until P06');
}
assert.deepEqual([p1.width,p1.height,p1.pieces.length], [4,3,3]);
packing(p1,p.levels[0]);
assert.equal(packingLevels[28].initialHeldCabin, 0);
for (const level of packingLevels.slice(6, 12)) {
  assert.doesNotMatch(level.hints.L2, /左舱|右舱/, level.localId);
  if (p.levels[level.id - 1].witness.some(step => step.type === 'turnCabin')) {
    assert.match(level.hints.L2, /转动船舱/, level.localId);
  }
}
for (const level of packingLevels.slice(12)) {
  assert.equal(level.cabins.length, 2, level.localId);
  assert.match(level.hints.L2, /[左右]舱/, level.localId);
}
assert.match(packingLevels[14].hints.L2, /左舱.*右舱.*跨/);
assert.match(packingLevels[29].hints.L2, /右舱.*锁/);
for (const level of packingLevels) {
  assert.doesNotMatch(level.hints.L2, /再(?:把|让|转动|放|锁住)|第[一二三四五六七八九十0-9]+[行列]/u, level.localId + ': explain the relationship without a solution sequence');
}

const signal = await catalog('phase-one/signal-levels.js','SIGNAL_LEVELS');
const signalCases = fixtures('signal').levels;
assert.equal(signal[1].initialTurns.G, 1);
for (const hint of Object.values(signal[29].hints)) {
  assert.doesNotMatch(hint, /拓扑|隐藏门槛|六缝树|七缝|预期/, 'S30 player note');
}
assert.match(signal[29].hints.observe, /已放好.*边缘符号/);
assert.match(signal[29].hints.relation, /分支.*一圈.*都能译读/);
assert.equal(signalCases[29].extraReplays.length, 1, 'S30 retains the second valid arrangement');
for (const [index, level] of signal.entries()) {
  const fixture = signalCases[index];
  const early = [level.hints.observe, level.hints.relation].join('');
  assert.doesNotMatch(early, /有序对|非均匀|孤卡落点|纯链|接口|先报接触长度|[无有]序符号|孤锚/u, level.localId);
  if (level.localId === 'S03') {
    assert.deepEqual(Object.keys(level.initialPoses).sort(), ['E', 'G', 'H']);
    assert.match(level.hints.observe, /三张/);
    assert.doesNotMatch(early, /五张组|移动[BD]|先数七张/);
  }
  if (level.localId === 'S23') {
    assert.equal(Object.keys(level.initialPoses).length, 0);
    assert.match(level.hints.observe, /空纸/);
    assert.doesNotMatch(early, /当前六张|陷阱中的/);
  }
  const rules = createSignalRules(level);
  const run = (actions,state=rules.create()) => actions.reduce((board,a)=>rules.reduce(board,a).state,state);
  assert(!('expectedTopology' in level));
  assert(rules.complete(run(fixture.witness)));
  for (const e of fixture.extraReplays) assert(rules.complete(run(e.actions)));
  for (const e of fixture.counterexamples) {
    const bad = run(e.actions);
    assert(!rules.complete(bad));
    assert.equal(rules.inspect(bad).bad.length,e.expected.badSeams);
    assert(rules.complete(run(e.recovery,bad)));
  }
}
const b = (await catalog('phase-one/bridge-levels.js','BRIDGE_LEVELS'))[21];
const bf = fixtures('bridge').levels[21];
const bridge = createBridge({...b, id: b.key}), runBridge = (actions,state=bridge.create()) => actions.reduce((board,a)=>bridge.reduce(board,a).state,state);
assert(bridge.complete(runBridge(bf.witness)));
const bad = runBridge(bf.counterexample.actions);
assert(!bridge.complete(bad));
assert(bridge.complete(runBridge(bf.counterexample.recovery,bad)));
for (let z=0; z<2; z++) for (let y=0; y<3; y++) for (let x=0; x<3; x++) {
  assert.equal(bridge.reduce(bridge.create(), {type:'place', id:'B',x,y,z}).reason,'thick');
}

const convoy = await catalog('starport-convoy/levels.js','LEVELS');
const convoyCases = fixtures('convoy').levels;
assert.equal(convoyCases.length, convoy.length);
const frozen42 = JSON.parse(readFileSync(join(dir, 'tests/fixtures/legacy/convoy-42-clears.json')));
for (let index = 0; index < 42; index++) {
  assert.equal(createHash('sha256').update(JSON.stringify(convoy[index])).digest('hex'), frozen42.levelSha256[index], `C${index + 1} released board, hints and signature input remain unchanged`);
  assert.equal(createHash('sha256').update(JSON.stringify(convoyCases[index])).digest('hex'), frozen42.fixtureSha256[index], `C${index + 1} released positive/negative fixtures remain unchanged`);
}
assert.deepEqual(nativeRoute.filter(level => level.kind === 'convoy'), convoy.map(level => ({
  kind: 'convoy', id: level.key, number: level.number, localId: level.localId,
  chapterId: level.chapterId, title: level.title,
})), 'native route metadata comes from the authoritative convoy catalog');
const exportedConvoy = JSON.parse(exportConvoyCatalog().match(/^data = (.+)$/m)[1]).levels;
assert.deepEqual(exportedConvoy.map(({ceremony_tier, ...level}) => level), convoy);
assert.deepEqual(exportedConvoy.filter(level => level.ceremony_tier === 'grand').map(level => level.id), [6, 12, 18, 24, 30, 36, 42, 48, 54, 60]);
assert.deepEqual(convoy.slice(30, 36).map(level => level.chapterId), Array(6).fill(6));
assert.deepEqual(convoy.slice(36, 42).map(level => level.chapterId), Array(6).fill(7));
for (const chapter of [8, 9, 10]) {
  assert.deepEqual(convoy.slice((chapter - 1) * 6, chapter * 6).map(level => level.chapterId), Array(6).fill(chapter));
}
assert.equal(Object.keys(convoy[31].junctions).length, 3, 'C32 retains its three junctions');
assert.ok(Object.keys(convoy[32].fixed).length, 'C33 retains fixed rails');
assert.ok(Object.keys(convoy[34].initial).length, 'C35 opens with genuine editable rail');
assert.ok(convoyCases[34].routes.some(operation => operation.erase), 'C35 witness repairs its initial rail');

function strokes(c, ops, tracks=initialTracks(c)) {
  for (const op of ops) {
    const edit = applyStroke(c,tracks,op.cells,{erase:op.erase??false});
    if (!edit.ok) return {tracks,reject:edit.code};
    tracks = edit.tracks;
  }
  return {tracks};
}
for (const level of convoy) {
  const entry = convoyCases[level.id - 1];
  assert.equal(typeof level.rulesVersion, 'string', level.localId + ': rules version is required to sign saves');
  assert.ok(level.rulesVersion.length > 0, level.localId);
  if (level.id <= 42) assert.equal(level.revision, level.id === 33 ? 3 : 2, level.localId);
  else assert.ok(Number.isInteger(level.revision) && level.revision >= 1, level.localId);
  assert.equal(Object.keys(level.stops ?? {}).length > 0, level.id >= 43, level.localId + ': stops enter the campaign only in chapter eight');
  if (entry.source === 'production-level-json')
    assert.equal(entry.sourceSha256, createHash('sha256').update(JSON.stringify(level)).digest('hex'));
  else assert.ok([21,30].includes(level.id), level.localId + ' retained native benchmark');
  assert.equal(level.budget == null, level.id < 5, level.localId);
  assert.equal(level.hints.length, 3);
  if ([3, 4].includes(level.id)) {
    assert.equal(Object.keys(level.initial).length, 0);
    assert.doesNotMatch(level.hints.join(''), /留着①|①的路可以留着/);
  }
  assert.equal(new Set(level.hints).size, 3);
  for (const note of level.hints) {
    assert.match(note, /\p{Script=Han}/u, level.localId);
    assert(note.length <= 40, level.localId + ': each hint stays a short spoken nudge');
    assert.doesNotMatch(note, /[↑↓←→]|[（(]\d+[,，]|第[一二三四五六七八九十\d]+[行列]|坐标|端口|接口|旗号|轨料|额度|独用支线|共用尾线|临港支路|到达拍|同拍相遇|超额|整数拍|窗口|小艇|艘|领艇|前艇|后艇/, level.localId);
    for (const [index, marker] of ['①', '②', '③'].entries()) {
      if (note.includes(marker)) assert(level.ships.some(ship => ship.id === 'abc'[index]), level.localId + ': hint names an existing cart');
    }
  }
  assert.deepEqual(strokes(level,entry.routes).tracks,level.hintTracks);
  assert.deepEqual(simulate(level,level.hintTracks).arrivals,level.order);
  assert.ok(entry.counterexamples.length >= (level.id <= 2 ? 1 : 2), level.localId);
  if (level.id >= 13) assert.ok(entry.counterexamples.filter(e => e.phase === 'simulate').length >= 2, level.localId);
  for (const e of entry.counterexamples) {
    const result = strokes(level,e.routes);
    assert.equal(result.reject ?? simulate(level,result.tracks).error.code,e.result.code);
    if (e.relaxedBudget) {
      assert.equal(result.reject, 'budget');
      const relaxed = {...level, budget:e.relaxedBudget};
      const layout = strokes(relaxed,e.routes);
      assert.ifError(layout.reject);
      const run = simulate(relaxed,layout.tracks);
      assert.equal(run.status,'success');
      for (const [id, tick] of Object.entries(e.relaxedArrivalTicks)) {
        assert.equal(run.frames.find(frame => frame.arrivals.includes(id)).tick, tick);
      }
    }
    if (e.alternative) {
      assert.equal(result.reject, 'degree');
      assert.deepEqual(e.routes.map(op => op.cells.length), e.alternative.map(op => op.cells.length));
      const alternative = strokes(level,e.alternative);
      assert.ifError(alternative.reject);
      assert.equal(simulate(level,alternative.tracks).status,'success');
    }
    const recovered = strokes(level,e.recovery.operations,result.tracks);
    assert.ifError(recovered.reject);
    assert.equal(simulate(level,recovered.tracks).status,'success');
  }
}

const chart = fixtures('chart');
const release = JSON.parse(readFileSync(resolve(dir, dir === resolve(new URL('../', import.meta.url).pathname)
  ? '../art/source/star-chart-puzzle/cut-config.json' : 'chart-release/art/source/star-chart-puzzle/cut-config.json')));
assert.equal(Object.keys(release.puzzles).length, 30);
assert.equal(chart.isolated.length, 30);
assert.deepEqual(chart.statistics, {levels:30,total:368,preset:40,loose:328,rotated:85,clues:984});
for (const [slice, count] of [['ch1', 6], ['full', 30]]) {
  assert.equal(chart.routes[slice].length, count);
  assert.deepEqual(chart.routes[slice].map(n=>n.id), Array.from({length:count},(_,i)=>i+1));
  assert.deepEqual(chart.routes[slice].filter(n=>n.checkpoint).map(n=>n.id), Array.from({length:count/6},(_,i)=>(i+1)*6));
  for (const node of chart.routes[slice]) {
    const level = chart.isolated[node.id - 1].level;
    assert.deepEqual(node, {id:level.number,chapter:level.chapterId,title:level.title,key:level.key,checkpoint:node.id%6===0});
  }
}
for (const [index, {level,fixture}] of chart.isolated.entries()) {
  const {image, imageSha256, cutSha256, ...rules} = release.puzzles[level.id];
  assert.equal(image, level.id.toLowerCase() + '.png');
  assert.match(cutSha256, /^[0-9a-f]{64}$/);
  assert.equal(imageSha256, release.sourcePaintings[index].sha256);
  assert.deepEqual({...rules, image: null}, level);
  assert.equal(level.pageSize,3);
  assert.equal(level.number, index + 1);
  assert.equal(level.chapterId, Math.ceil(level.number / 6));
  assert.equal(level.id, 'J' + String(level.number).padStart(2, '0'));
  assert.equal(level.key, 'jigsaw:' + String(level.number).padStart(2, '0'));
  assert.equal(level.globalNo, planningRoute.find(row => row.id === level.key)?.globalNo ?? null);
  assert.equal(level.pieces.length, level.rows * level.cols);
  assert.deepEqual(new Set([...level.preset,...level.trayOrder]), new Set(level.pieces.map(p=>p.id)));
  assert.equal(level.preset.length + level.trayOrder.length, level.pieces.length);
  assert.deepEqual(level.hintOrder, level.trayOrder);
  assert(level.pieces.filter(p=>!level.preset.includes(p.id)).every(p=>p.clues.length===3));
  for (const piece of level.pieces) for (const clue of piece.clues) {
    assert.match(clue, /\p{Script=Han}/u);
    assert.match(clue, /^[\p{Script=Han}，。！？；、：『』「」“”（）《》…\s]+$/u);
  }
  assert.deepEqual(fixture.statistics, {total:level.pieces.length,preset:level.preset.length,loose:level.trayOrder.length,
    pages:Math.ceil(level.trayOrder.length/3),rotated:level.pieces.filter(p=>p.initialTurn!==0).length,clues:level.trayOrder.length*3});
  const short = id=>id.split('-').at(-1);
  const puzzle = createPuzzle({id:'jigsaw:'+String(level.number).padStart(2,'0'),version:level.version,rows:level.rows,cols:level.cols,
    pageSize:3,preplaced:level.preset.map(short),trayOrder:level.trayOrder.map(short),
    edges:Object.fromEntries(level.pieces.map(p=>[short(p.id),p.edges])),
    initialTurns:Object.fromEntries(level.pieces.map(p=>[short(p.id),p.initialTurn]))});
  for (const piece of puzzle.pieces) {
    assert.deepEqual(Object.fromEntries(Object.entries(piece.edges).map(([side, edge])=>[side, edge.polarity])),
      level.pieces.find(p=>short(p.id)===piece.id).edges,
      level.id + ': shared replay uses the actual authored cut rather than fallback geometry');
  }
  assert.equal(fixture.openingAnchors.length, 2);
  assert.equal(new Set(fixture.openingAnchors.map(a=>a.id)).size, 2);
  assert(fixture.openingAnchors.some(a=>a.page===1));
  assert(fixture.openingAnchors.every(a=>a.page===1||a.page===2));
  assert(Number.isFinite(fixture.suLimits.S) && Number.isFinite(fixture.suLimits.U));
  function drop(id) {
    const {row, col} = puzzle.pieces.find(piece => piece.id === id);
    return {type: 'release', point: {x: col * 50 + 25, y: row * 50 + 25},
      frame: {x: 0, y: 0, width: 50 * puzzle.cols, height: 50 * puzzle.rows}, tolerance: 8};
  }
  for (const [index, anchor] of fixture.openingAnchors.entries()) {
    const rest = puzzle.trayOrder.filter(id => id !== anchor.id);
    const order = [anchor.id, ...(index ? rest.reverse() : rest)];
    let state = create(puzzle);
    function commit(action) {
      const result = reduce(puzzle, state, action);
      assert(result.ok, result.reason);
      state = result.state;
    }
    for (const id of order) {
      const loose = puzzle.trayOrder.filter(key => !state.pieces[key].placed);
      const page = Math.floor(loose.indexOf(id) / puzzle.pageSize);
      if (state.page !== page) commit({type: 'page', page});
      assert(candidatePage(puzzle, state).ids.includes(id));
      if (id === anchor.id) assert.equal(page + 1, anchor.page);
      commit({type: 'select', id});
      while (state.pieces[id].turn) commit({type: 'rotate'});
      if (id === anchor.id) {
        const rejected = reduce(puzzle, state, drop(order[1]));
        assert.equal(rejected.reason, 'wrong-slot');
        assert.equal(rejected.state, state);
      }
      commit(drop(id));
    }
    assert.equal(status(puzzle, state).complete, true);
  }
}
console.log('PASS C01–C60 and unchanged 30-level sibling catalogs, S01–30/P01–30, C01–C60 hints, budgets and recoveries, B22 and production J01–J30: 368 cells, 328 loose pieces, 984 Chinese clues, 60 opening replays');
