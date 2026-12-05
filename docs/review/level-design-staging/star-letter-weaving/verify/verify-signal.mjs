import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {createSignalRules, SIGNAL_RULES_VERSION} from '../../../../../demo/fusion-lab/signal-rules.js';

const BATCH_ONE = [
  'ch1-s01.json', 'ch1-s02.json', 'ch1-s03.json', 'ch1-s04.json', 'ch1-s05.json',
  'ch1-s06.json', 'ch2-s07.json', 'ch3-s13.json', 'ch4-s23.json', 'ch5-s30.json',
];
const BATCH_TWO = [
  'ch2-s08.json', 'ch2-s09.json', 'ch2-s10.json', 'ch2-s11.json', 'ch2-s12.json',
  'ch3-s14.json', 'ch3-s15.json', 'ch3-s16.json', 'ch3-s17.json', 'ch3-s18.json',
  'ch4-s19.json', 'ch4-s20.json', 'ch4-s21.json', 'ch4-s22.json', 'ch4-s24.json',
  'ch5-s25.json', 'ch5-s26.json', 'ch5-s27.json', 'ch5-s28.json', 'ch5-s29.json',
];
const FILES = [...BATCH_ONE, ...BATCH_TWO].sort();
const INITIAL_COUNTS = [4, 3, 3, 5, 4, 0, 3, 3, 1, 5, 3, 2, 5, 5, 4, 3, 3, 0, 4, 4, 4, 4, 0, 4, 4, 5, 3, 5, 2, 2];
const EMPTY_FIRST_PAIRS = {S06: 18, S18: 15, S23: 18};
const OPENING_BUDGETS = {
  S08: [2, 3, 2, 3], S09: [2, 3, 2, 3], S10: [2, 2, 2, 2], S11: [2, 2, 2, 3], S12: [2, 3, 2, 3],
  S14: [2, 2, 2, 3], S15: [2, 2, 2, 2], S16: [2, 2, 2, 2], S17: [2, 3, 2, 3],
  S19: [2, 2, 2, 2], S20: [2, 2, 2, 3], S21: [2, 3, 2, 3], S22: [2, 2, 2, 2], S24: [2, 3, 2, 4],
  S25: [2, 2, 2, 2], S26: [2, 2, 2, 3], S27: [2, 2, 2, 3], S28: [2, 2, 2, 2], S29: [2, 4, 2, 4],
};
const WITNESS_DEGREES = {
  S08: '3,2,2,2,1,1,1', S10: '2,2,2,2,2,1,1', S11: '2,2,2,2,2,1,1', S12: '3,3,2,1,1,1,1',
  S14: '2,2,2,2,2,1,1', S15: '2,2,2,2,2,1,1', S16: '2,2,2,2,2,1,1', S17: '3,2,2,2,1,1,1', S18: '3,3,2,1,1,1,1',
  S19: '2,2,2,2,2,1,1', S20: '2,2,2,2,2,1,1', S21: '3,2,2,2,1,1,1', S22: '2,2,2,2,2,1,1', S24: '3,2,2,2,1,1,1',
  S25: '3,2,2,2,1,1,1', S26: '2,2,2,2,2,2,2', S27: '2,2,2,2,2,1,1', S28: '3,2,2,2,1,1,1', S29: '3,3,2,1,1,1,1',
};
const REQUIRED = [
  'id', 'localId', 'title', 'difficulty', 'rulesVersion', 'levelVersion', 'deck', 'initialPoses',
  'expectedTopology', 'witness', 'counterexamples', 'hints', 'evidence', 'evidenceBoundary',
];
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const IDS = [...'ABCDEFGHI'];
const pairKey = (a, b) => [a, b].sort().join('-');
const cellKey = (x, y) => `${x},${y}`;

const [levelFiles, cardFiles] = await Promise.all([
  readdir(new URL('../levels/', import.meta.url)),
  readdir(new URL('../cards/', import.meta.url)),
]);
assert.deepEqual(levelFiles.filter(name => name.endsWith('.json')).sort(), FILES);
assert.deepEqual(cardFiles.filter(name => name.endsWith('.md')).sort(), FILES.map(name => name.replace(/\.json$/, '.md')));

const levels = await Promise.all(FILES.map(async file => {
  const level = JSON.parse(await readFile(new URL(`../levels/${file}`, import.meta.url), 'utf8'));
  return {file, level, rules: createSignalRules(level)};
}));
const byId = Object.fromEntries(levels.map(entry => [entry.level.localId, entry]));

function withPose(state, id, pose) {
  return {...state, poses: {...state.poses, [id]: pose}, turns: {...state.turns, [id]: pose.r}, report: null};
}
function layoutKey(state) {
  const entries = Object.entries(state.poses);
  if (!entries.length) return '[]';
  const left = Math.min(...entries.map(([, p]) => p.x)), top = Math.min(...entries.map(([, p]) => p.y));
  return JSON.stringify(entries.sort(([a], [b]) => a.localeCompare(b)).map(([id, p]) => [id, p.x - left, p.y - top, p.r]));
}
function layoutLabel(state) {
  const entries = Object.entries(state.poses);
  if (!entries.length) return '[]';
  const left = Math.min(...entries.map(([, p]) => p.x)), top = Math.min(...entries.map(([, p]) => p.y));
  return entries.sort(([a], [b]) => a.localeCompare(b)).map(([id, p]) => `${id}r${p.r}@${p.x - left},${p.y - top}`).join(' ');
}
function boundingBox(rules, state) {
  const cells = Object.keys(state.poses).flatMap(id => rules.cells(state, id));
  if (!cells.length) return {width: 0, height: 0, minX: 0, minY: 0, maxX: -1, maxY: -1};
  const minX = Math.min(...cells.map(c => c.x)), maxX = Math.max(...cells.map(c => c.x));
  const minY = Math.min(...cells.map(c => c.y)), maxY = Math.max(...cells.map(c => c.y));
  return {width: maxX - minX + 1, height: maxY - minY + 1, minX, minY, maxX, maxY};
}
function groupsOf(rules, state) {
  const report = rules.inspect(state), remaining = new Set(Object.keys(state.poses).sort()), groups = [];
  while (remaining.size) {
    const first = remaining.values().next().value;
    remaining.delete(first);
    const group = [first];
    for (const member of group) for (const edge of report.edges) if (edge.ok) {
      const other = edge.a === member ? edge.b : edge.b === member ? edge.a : null;
      if (other && remaining.delete(other)) group.push(other);
    }
    groups.push(group.sort());
  }
  return groups.sort((a, b) => b.length - a.length || a[0].localeCompare(b[0]));
}
function run(rules, actions, state = rules.create()) {
  let current = state;
  for (const [index, action] of actions.entries()) {
    const result = rules.reduce(current, action);
    assert(result.state !== current || action.type === 'read', `refused action ${index}: ${JSON.stringify(action)} (${result.message})`);
    current = result.state;
    assert(rules.validateState(current), `invalid state after action ${index}`);
  }
  return current;
}
function layerOf(message) {
  if (/还差|收回/.test(message)) return 'quantity';
  if (/只能贴 2 格/.test(message)) return 'length';
  if (/图案不同/.test(message)) return 'symbol';
  if (/组没接通/.test(message)) return 'groups';
  if (/已经连成一组/.test(message)) return 'success';
  return 'other';
}
function graphOf(rules, state) {
  const report = rules.inspect(state), nodes = Object.keys(state.poses).sort();
  const edges = report.edges.filter(e => e.ok).map(e => [e.a, e.b].sort());
  const degrees = new Map(nodes.map(id => [id, 0]));
  for (const [a, b] of edges) {degrees.set(a, degrees.get(a) + 1); degrees.set(b, degrees.get(b) + 1);}
  return {nodes, edges, degrees: [...degrees.values()].sort((a, b) => b - a), maxDegree: Math.max(...degrees.values())};
}
function checkExpected(rules, state, expected) {
  const report = rules.inspect(state), read = rules.reduce(state, {type: 'read'});
  assert.equal(layerOf(read.message), expected.layer, `feedback layer: ${read.message}`);
  assert.equal(report.count, expected.count, 'counterexample count');
  assert.equal(report.bad.length, expected.badSeams, 'counterexample bad seam count');
  assert.equal(report.connected, expected.connected, 'counterexample connectivity');
  if (expected.pair) {
    const edge = report.edges.find(e => pairKey(e.a, e.b) === pairKey(...expected.pair));
    assert(edge, `missing counterexample pair ${expected.pair}`);
    assert.equal(edge.contacts.length, expected.contacts, 'counterexample contacts');
    assert.equal(edge.contacts.filter(c => c.match).length, expected.matches, 'counterexample matches');
    if (expected.layer === 'length') assert.notEqual(edge.contacts.length, 2);
    if (expected.layer === 'symbol') {
      assert.equal(edge.contacts.length, 2);
      assert(!report.bad.some(e => e.contacts.length !== 2), 'a length error masks the symbol example');
    }
  }
  if (expected.components) assert.deepEqual(groupsOf(rules, state), expected.components, 'counterexample components');
}

console.log(`ENV node=${process.version} platform=${process.platform} rulesVersion=${SIGNAL_RULES_VERSION}`);
console.log('ENGINE demo/fusion-lab/signal-rules.js (real create/reduce/inspect/readFeedback/extensions)');

// Schema, witness replay, exact counterexample feedback and recovery.
for (const {file, level, rules} of levels) {
  for (const key of REQUIRED) assert(Object.hasOwn(level, key), `${file}: missing ${key}`);
  assert.equal(level.rulesVersion, SIGNAL_RULES_VERSION, `${file}: rules version`);
  assert.equal(level.levelVersion, 1, `${file}: level version`);
  assert.match(level.difficulty, /^D[1-5]$/, `${file}: difficulty`);
  assert.deepEqual(Object.keys(level.deck), IDS, `${file}: nine ordered card IDs`);
  for (const [id, symbols] of Object.entries(level.deck)) {
    assert.equal(symbols.length, 6, `${file}:${id}: six symbols`);
    assert(symbols.every(value => Number.isInteger(value) && value >= 0 && value <= 5));
  }
  assert.equal(level.evidence.optimality, 'unproven', `${file}: optimality boundary`);
  assert.equal(level.evidence.humanPlaytest, 'not-run', `${file}: human evidence boundary`);
  if (BATCH_TWO.includes(file)) {
    assert.equal(level.evidence.visual, 'not-run');
    const card = await readFile(new URL(`../cards/${file.replace(/\.json$/, '.md')}`, import.meta.url), 'utf8');
    assert.deepEqual([...card.matchAll(/^## ([1-8])\./gm)].map(match => Number(match[1])), [1, 2, 3, 4, 5, 6, 7, 8]);
  }
  assert(rules.validateState(rules.create()), `${file}: lawful initial state`);
  assert(level.hints.observe && level.hints.relation && level.hints.action, `${file}: L1/L2/L3 hints`);
  assert.equal(level.witness.at(-1).type, 'read', `${file}: witness ends in read`);
  const before = run(rules, level.witness.slice(0, -1));
  assert(!rules.complete(before), `${file}: victory must wait for read`);
  const won = run(rules, level.witness);
  assert(rules.complete(won), `${file}: witness does not win`);
  const report = rules.inspect(won), graph = graphOf(rules, won), box = boundingBox(rules, won);
  if (WITNESS_DEGREES[level.localId]) assert.equal(graph.degrees.join(','), WITNESS_DEGREES[level.localId], `${level.localId}: witness topology`);
  assert(box.width <= 21 && box.height <= 21, `${file}: witness exceeds normalized 21-cell bound`);
  const used = Object.keys(won.poses).sort().join(''), discarded = IDS.filter(id => !won.poses[id]).join('');
  console.log(`WITNESS ${level.localId} used=${used} discarded=${discarded} seams=${graph.edges.length} maxDegree=${graph.maxDegree} topology=${level.expectedTopology} bbox=${box.width}x${box.height}@(${box.minX},${box.minY})`);
  for (const example of level.counterexamples) {
    const badState = run(rules, example.actions);
    assert(!rules.complete(badState), `${level.localId}:${example.id}: counterexample wins`);
    checkExpected(rules, badState, example.expected);
    const healed = run(rules, example.recovery, badState);
    assert(rules.complete(healed), `${level.localId}:${example.id}: recovery does not win`);
    console.log(`COUNTEREXAMPLE ${level.localId}:${example.id} layer=${example.expected.layer} count=${example.expected.count} bad=${example.expected.badSeams} recovery=PASS`);
  }
}
console.log(`PASS replay: ${levels.length} witnesses, all counterexamples and recoveries use real reduce/read`);

// S13: exactly seven cards, three equal contacts, length feedback; witness has no three-cell seam.
{
  const {level, rules} = byId.S13;
  const example = level.counterexamples.find(e => e.expected.layer === 'length');
  const state = run(rules, example.actions), report = rules.inspect(state);
  const edge = report.edges.find(e => pairKey(e.a, e.b) === pairKey(...example.expected.pair));
  assert.equal(report.count, 7);
  assert.equal(edge.contacts.length, 3);
  assert.equal(edge.contacts.filter(c => c.match).length, 3);
  assert.equal(layerOf(rules.reduce(state, {type: 'read'}).message), 'length');
  const witness = run(rules, level.witness);
  assert(rules.inspect(witness).edges.every(e => e.contacts.length === 2), 'S13 witness contains a non-two-cell seam');
  console.log('PASS S13: seven-card three-equal-contact decoy reports length; witness seams are all two cells');
}

// Reposition the loose card in S13's length fixture to add a symbol error.
function contactPlacements(rules, state, id) {
  const occupied = new Map();
  for (const other of Object.keys(state.poses)) for (const cell of rules.cells(state, other)) occupied.set(cellKey(cell.x, cell.y), cell);
  const out = [];
  for (let r = 0; r < 4; r++) {
    const candidates = new Map();
    for (const p of occupied.values()) for (const [dx, dy] of DIRS) for (const c of rules.shape(id, r)) {
      const q = {x: p.x + dx - c.x, y: p.y + dy - c.y, r};
      candidates.set(cellKey(q.x, q.y), q);
    }
    for (const q of candidates.values()) if (rules.fits(state, id, q)) out.push(q);
  }
  return out;
}
let mixed;
{
  const {level, rules} = byId.S13;
  const example = level.counterexamples.find(e => e.expected.layer === 'length');
  const lengthState = run(rules, example.actions);
  const loose = Object.keys(lengthState.poses).filter(id => !level.initialPoses[id] && !example.expected.pair.includes(id));
  assert.equal(loose.length, 1);
  const [looseId] = loose;
  const withoutLoose = run(rules, [{type: 'return', id: looseId}], lengthState);
  for (const pose of contactPlacements(rules, withoutLoose, looseId)) {
    const candidate = withPose(withoutLoose, looseId, pose), report = rules.inspect(candidate);
    if (report.count === 7 && !report.connected && report.bad.some(e => e.contacts.length !== 2) && report.bad.some(e => e.contacts.length === 2 && e.contacts.some(c => !c.match))) {
      mixed = {level, rules, state: candidate};
      break;
    }
  }
  assert(mixed, 'failed to construct shared mixed-error state');
  const lengthRead = rules.reduce(mixed.state, {type: 'read'});
  assert.equal(layerOf(lengthRead.message), 'length');
  const lengthDecoy = level.discards.find(item => item.role === 'three-cell');
  assert(example.expected.pair.includes(lengthDecoy.id));
  const symbolState = run(rules, [{type: 'place', id: lengthDecoy.id, x: 30, y: 30}], mixed.state);
  const symbolReport = rules.inspect(symbolState);
  assert(symbolReport.bad.length && symbolReport.bad.every(e => e.contacts.length === 2), 'symbol-priority fixture still has a length error');
  assert(!symbolReport.connected, 'symbol-priority fixture is connected');
  const symbolRead = rules.reduce(symbolState, {type: 'read'});
  assert.equal(layerOf(symbolRead.message), 'symbol');
  const quantityState = run(rules, [{type: 'return', id: looseId}], mixed.state);
  assert(rules.inspect(quantityState).bad.some(e => e.contacts.length !== 2), 'quantity fixture lacks a masked length error');
  const quantityRead = rules.reduce(quantityState, {type: 'read'});
  assert.equal(layerOf(quantityRead.message), 'quantity');
  console.log(`PASS feedback matrix: quantity="${quantityRead.message}"; length="${lengthRead.message}"; symbol="${symbolRead.message}"`);
}

// Complete growth search. There is no state cap and no timeout in this model.
// Every connected legal terminal can be generated along a spanning tree of its
// own seam graph; translation normalization removes only whole-layout shifts.
function searchFromStarts(rules, starts, {fixedTurns = null, terminal = state => rules.inspect(state).ok, stopOnFound = false, permitGlobalRotation = false} = {}) {
  const seen = new Set(), stack = [];
  const stateKey = permitGlobalRotation ? state => canonicalRotatedLayout(state.poses) : layoutKey;
  for (const start of starts) {
    const key = stateKey(start);
    if (!seen.has(key)) {seen.add(key); stack.push(start);}
  }
  let visited = 0, found = 0, first = null, maxAxis = 0;
  while (stack.length) {
    const current = stack.pop();
    visited++;
    const box = boundingBox(rules, current);
    maxAxis = Math.max(maxAxis, box.width, box.height);
    assert(box.width <= 21 && box.height <= 21, `connected state exceeds the proved 21-cell axis bound: ${layoutLabel(current)}`);
    if (Object.keys(current.poses).length === 7) {
      if (terminal(current)) {
        found++;
        first ||= current;
        if (stopOnFound) return {visited, deduped: seen.size, found, first, exhausted: false, maxAxis};
      }
      continue;
    }
    for (const ext of rules.extensions(current)) {
      if (fixedTurns && ext.r !== fixedTurns[ext.id]) continue;
      const next = withPose(current, ext.id, {x: ext.x, y: ext.y, r: ext.r}), key = stateKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      stack.push(next);
    }
  }
  return {visited, deduped: seen.size, found, first, exhausted: true, maxAxis};
}
function emptyState(rules) {return {...rules.create(), poses: {}, report: null};}
function allStarts(rules, fixedTurns = null) {
  const empty = emptyState(rules), starts = [];
  for (const id of IDS) for (let r = 0; r < 4; r++) {
    if (fixedTurns && r !== fixedTurns[id]) continue;
    starts.push(withPose(empty, id, {x: 0, y: 0, r}));
  }
  return starts;
}

// Each discard has concrete local evidence. For a lawful partial trap, grow
// the fixed arrangement along every possible seam until naturally exhausted.
const deadResults = new Map();
const discardFrequency = Object.fromEntries(IDS.map(id => [id, 0]));
const discardPairs = new Set();
for (const {level, rules} of levels) {
  const won = run(rules, level.witness);
  const discarded = IDS.filter(id => !Object.hasOwn(won.poses, id));
  assert.equal(discarded.length, 2, `${level.localId}: exactly two witness discards`);
  assert.deepEqual(level.discards.map(d => d.id).sort(), discarded, `${level.localId}: evidence must cover both witness discards`);
  for (const id of discarded) discardFrequency[id]++;
  discardPairs.add(pairKey(...discarded));
  for (const discard of [...level.discards, ...(level.extraDeadEnds ?? [])]) {
    const state = run(rules, discard.actions), report = rules.inspect(state);
    assert(discard.pair.includes(discard.id), `${level.localId}:${discard.id}: the local seam must involve this card`);
    const edge = report.edges.find(e => pairKey(e.a, e.b) === pairKey(...discard.pair));
    assert(edge, `${level.localId}:${discard.id}: missing local discard seam`);
    assert.equal(edge.contacts.length, discard.contacts);
    assert.equal(edge.contacts.filter(c => c.match).length, discard.matches);
    assert(discard.actions.some(a => a.id === discard.id), `${level.localId}:${discard.id}: discard is never acted on`);
    if (discard.role === 'dead-end') {
      assert(report.count >= 2 && report.count <= 6 && report.connected && !report.bad.length && report.geometry,
        `${level.localId}:${discard.id}: expected a lawful connected partial trap`);
      const result = searchFromStarts(rules, [state], {stopOnFound: true});
      deadResults.set(`${level.localId}:${discard.id}`, result);
      assert(result.exhausted, `${level.localId}:${discard.id}: dead-end search stopped early on ${result.first && layoutLabel(result.first)}`);
      assert.equal(result.found, 0, `${level.localId}:${discard.id}: trap extends to a legal seven`);
      console.log(`DEAD-END ${level.localId}:${discard.id} pair=${discard.pair.join('-')} count=${report.count} visited=${result.visited} deduped=${result.deduped} exhausted=TRUE found=0`);
    } else if (discard.role === 'first-pair') {
      assert.equal(discard.contacts, 2);
      assert.equal(discard.matches, 1);
      assert.equal(report.count, 7);
      assert(!report.bad.some(e => e.contacts.length !== 2));
      assert.equal(layerOf(rules.reduce(state, {type: 'read'}).message), 'symbol');
      console.log(`DECOY ${level.localId}:${discard.id} first-same/second-different reports symbol at seven cards`);
    } else if (discard.role === 'three-cell') {
      assert.equal(discard.contacts, 3);
      assert.equal(discard.matches, 3);
      assert.equal(report.count, 7);
      assert.equal(layerOf(rules.reduce(state, {type: 'read'}).message), 'length');
      console.log(`DECOY ${level.localId}:${discard.id} three equal contacts report length at seven cards`);
    } else if (discard.role === 'side-seam') {
      const main = report.edges.find(e => pairKey(e.a, e.b) === pairKey(...discard.mainPair));
      assert(main?.ok, `${level.localId}:${discard.id}: intended main seam is not legal`);
      assert.equal(discard.mainContacts, 2);
      assert.equal(discard.mainMatches, 2);
      assert(!edge.ok, `${level.localId}:${discard.id}: side seam unexpectedly legal`);
      assert.equal(report.count, 7);
      assert.equal(report.bad.length, 1);
      for (const required of discard.requiredMainPairs ?? [])
        assert(report.edges.some(e => e.ok && pairKey(e.a, e.b) === pairKey(...required)));
      const layer = edge.contacts.length === 2 ? 'symbol' : 'length';
      assert.equal(layerOf(rules.reduce(state, {type: 'read'}).message), layer);
      console.log(`DECOY ${level.localId}:${discard.id} legal main seam plus ${edge.contacts.length}-cell side seam reports ${layer}`);
    } else assert.fail(`${level.localId}:${discard.id}: unknown role ${discard.role}`);
  }
  for (const proof of level.allocationProofs ?? []) {
    const wrong = run(rules, proof.actions);
    const wrongReport = rules.inspect(wrong);
    assert(wrongReport.connected && wrongReport.geometry && wrongReport.bad.length === 0);
    assert(wrongReport.edges.some(e => e.ok && pairKey(e.a, e.b) === pairKey(...proof.widePair)));
    const correct = rules.inspect(run(rules, level.witness));
    assert(correct.edges.some(e => e.ok && pairKey(e.a, e.b) === pairKey(...proof.narrowPair)));
    const result = searchFromStarts(rules, [wrong], {stopOnFound: true});
    assert(result.exhausted && result.found === 0, `${level.localId}: wrong resource allocation can still complete`);
    console.log(`PROOF ${level.localId} ${proof.id}: visited=${result.visited}, exhausted=TRUE, solutions=0`);
    if (level.localId === 'S08') {
      const before = run(rules, proof.actions.slice(0, -1));
      const choices = rules.extensions(before).filter(ext => ext.id === proof.cardId)
        .map(ext => stateForCandidate(before, ext))
        .filter(candidate => rules.inspect(candidate).edges.some(edge => edge.ok && pairKey(edge.a, edge.b) === pairKey(...proof.widePair)));
      assert.equal(choices.length, 2);
      for (const choice of choices) {
        const dead = searchFromStarts(rules, [choice], {stopOnFound: true});
        assert(dead.exhausted && !dead.found);
        console.log(`PROOF S08 wide branch ${layoutLabel(choice)} visited=${dead.visited}, exhausted=TRUE, solutions=0`);
      }
    }
  }
}
const frequency = Object.values(discardFrequency);
assert.equal(discardPairs.size, levels.length, 'a discard pair is repeated');
assert(Math.max(...frequency) - Math.min(...frequency) <= 1, 'discard positions are not balanced');
console.log(`PASS discards: ${levels.length * 2} verified local roles across ${discardPairs.size} distinct pairs; ${JSON.stringify(discardFrequency)}; all dead-end searches exhausted`);

// S02: all 9 choose 7, all presets dismantled, and every card frozen at its own
// initial orientation (not the incorrect shortcut of forcing every r=0).
{
  const {level, rules} = byId.S02, initial = emptyState(rules).turns;
  const result = searchFromStarts(rules, allStarts(rules, initial), {fixedTurns: initial, stopOnFound: true});
  assert(result.exhausted, `S02 zero-turn search found a bypass or stopped early: ${result.first && layoutLabel(result.first)}`);
  assert.equal(result.found, 0);
  assert.equal(level.evidence.necessity, 'zero-turn-proven');
  console.log(`PROOF S02 zero-turn: visited=${result.visited} deduped=${result.deduped} exhausted=TRUE solutions=0 initialTurns=${JSON.stringify(initial)} maxAxis=${result.maxAxis}`);
}

// S07: all rotations and all subsets; reject every legal pure chain or ring.
{
  const {level, rules} = byId.S07;
  const result = searchFromStarts(rules, allStarts(rules), {
    terminal: state => rules.inspect(state).ok && graphOf(rules, state).maxDegree <= 2,
    stopOnFound: true,
    permitGlobalRotation: true,
  });
  assert(result.exhausted, `S07 pure chain/ring bypass or early stop: ${result.first && layoutLabel(result.first)}`);
  assert.equal(result.found, 0);
  const witnessGraph = graphOf(rules, run(rules, level.witness));
  assert(witnessGraph.maxDegree >= 3, 'S07 author witness is not a Y tree');
  assert.equal(level.evidence.necessity, 'branch-proven');
  console.log(`PROOF S07 no max-degree<=2 terminal: visited=${result.visited} deduped=${result.deduped} exhausted=TRUE solutions=0 maxAxis=${result.maxAxis}`);
}

if (byId.S09) {
  const {level, rules} = byId.S09;
  const isBalanced = state => {
    const graph = graphOf(rules, state);
    if (graph.edges.length !== 6 || graph.degrees.join(',') !== '3,2,2,2,1,1,1') return false;
    const degree = id => graph.edges.filter(edge => edge.includes(id)).length;
    const hub = graph.nodes.find(id => degree(id) === 3);
    return graph.edges.filter(edge => edge.includes(hub)).every(edge => degree(edge.find(id => id !== hub)) === 2);
  };
  assert(isBalanced(run(rules, level.witness)));
  const result = searchFromStarts(rules, allStarts(rules), {
    terminal: state => rules.inspect(state).ok && !isBalanced(state),
    stopOnFound: true, permitGlobalRotation: true,
  });
  assert(result.exhausted && result.found === 0, 'S09 a short branch, cycle or linear bypass exists');
  console.log(`PROOF S09 no non-balanced terminal: visited=${result.visited}, exhausted=TRUE, solutions=0`);
}

// S23: identify the six-card trap shown in the failed seven-card read.
{
  const {level, rules} = byId.S23;
  const example = level.counterexamples.find(item => item.id === 'locally-perfect-global-dead-end');
  const largestGroup = example.expected.components[0];
  const traps = level.discards.filter(item => largestGroup.includes(item.id));
  assert.equal(traps.length, 1);
  const [trap] = traps, result = deadResults.get(`S23:${trap.id}`);
  assert.deepEqual(Object.keys(run(rules, trap.actions).poses).sort(), largestGroup);
  assert(result?.exhausted && result.found === 0, 'S23 trap was not naturally exhausted');
  assert.equal(level.evidence.necessity, 'trap-proven');
  console.log(`PROOF S23 recorded six-card ${trap.id} trap: visited=${result.visited} exhausted=TRUE solutions=0 cap=NONE timeout=NONE`);
}

for (const id of ['S21', 'S24']) {
  if (!byId[id]) continue;
  const {level, rules} = byId[id];
  const evidence = level.mechanismEvidence;
  const bridgeId = id === 'S21' ? evidence.rareCardId : evidence.bridgeCardId;
  const start = rules.create();
  const left = withPose(start, bridgeId, evidence.correctPose);
  const wrong = withPose(start, bridgeId, evidence.wrongPose);
  assert.notDeepEqual(left.poses[bridgeId], wrong.poses[bridgeId]);
  for (const candidate of [left, wrong]) {
    const report = rules.inspect(candidate);
    assert(report.geometry && report.connected && !report.bad.length && report.count === 5);
  }
  const result = searchFromStarts(rules, [wrong], {stopOnFound: true});
  assert(result.exhausted && result.found === 0, `${id}: incorrectly allocated bridge can still complete`);
  console.log(`PROOF ${id} two admissible placements of ${bridgeId}, wrong-allocation visited=${result.visited}, exhausted=TRUE, solutions=0`);
}

if (byId.S25) {
  const {level, rules} = byId.S25;
  const initial = rules.create();
  const startReport = rules.inspect(initial);
  assert(startReport.connected && !startReport.bad.length && startReport.geometry, 'S25 fixed presets must start as a lawful connected component');
  const result = searchFromStarts(rules, [initial], {stopOnFound: true});
  assert(result.exhausted && result.found === 0, 'S25 the presets can be completed without moving a card');
  const final = run(rules, level.witness), graph = graphOf(rules, final);
  const hub = graph.nodes.find(id => graph.edges.filter(edge => edge.includes(id)).length === 3);
  assert(initial.poses[hub], 'S25 hub must come from a preset');
  const {x, y} = final.poses[hub];
  assert(x !== initial.poses[hub].x || y !== initial.poses[hub].y, 'S25 must move the preset hub and reuse it');
  console.log(`PROOF S25 fixed original presets: visited=${result.visited}, exhausted=TRUE, solutions=0; moved ${hub} to (${x},${y})`);
}

if (byId.S27) {
  const {level, rules} = byId.S27;
  const [a, b] = level.fixedOrientationReplacement.pair;
  assert.deepEqual([...level.deck[a]].sort(), [...level.deck[b]].sort());
  assert.notDeepEqual(level.deck[a], level.deck[b]);
  const reference = run(rules, level.witness);
  const example = level.counterexamples.find(item => item.id === 'fixed-orientation-identity-swap');
  const swapped = run(rules, example.actions);
  assert.deepEqual(swapped.poses[a], reference.poses[b]);
  assert.deepEqual(swapped.poses[b], reference.poses[a]);
  const bad = rules.inspect(swapped).bad;
  assert.equal(bad.length, 1);
  const [wrong] = bad;
  assert.equal(pairKey(wrong.a, wrong.b), pairKey(...example.expected.pair));
  assert([wrong.a, wrong.b].includes(a) || [wrong.a, wrong.b].includes(b));
  assert.equal(wrong.contacts.length, 2);
  assert(wrong.contacts.every(contact => !contact.match));
  const reorganized = run(rules, example.recovery, swapped);
  assert(rules.complete(reorganized));
  const moved = new Set(example.recovery.map(action => action.id));
  const retained = Object.keys(reference.poses).filter(id => !moved.has(id));
  assert.equal(retained.length, 3);
  for (const id of retained) {
    assert.deepEqual(swapped.poses[id], reference.poses[id]);
    assert.deepEqual(reorganized.poses[id], reference.poses[id]);
  }
  for (const id of [a, b]) assert.notEqual(reorganized.poses[id].r, swapped.poses[id].r);
  console.log(`PROOF S27 swapping the same-multiset ${a}/${b} at unchanged orientations breaks only ${pairKey(wrong.a, wrong.b)}; actual rotations restore a legal bend`);
}

if (byId.S28) {
  const {level, rules} = byId.S28;
  const [place, rotate] = level.witness;
  const bridge = level.opening.authorFirstId;
  assert.deepEqual([place.type, place.id, rotate.type, rotate.id], ['place', bridge, 'rotate', bridge]);
  const before = run(rules, [place]);
  const after = run(rules, [rotate], before);
  const groups = groupsOf(rules, rules.create());
  const bridgeEdges = state => rules.inspect(state).edges.filter(edge => edge.ok && (edge.a === bridge || edge.b === bridge));
  assert.equal(bridgeEdges(before).length, 0);
  const seams = bridgeEdges(after);
  assert.equal(seams.length, 2);
  assert.equal(groups.length, 2);
  for (const group of groups) assert(seams.some(edge => group.includes(edge.a) || group.includes(edge.b)));
  assert.deepEqual([before.poses[bridge].x, before.poses[bridge].y], [after.poses[bridge].x, after.poses[bridge].y]);
  console.log(`PROOF S28 one actual in-place clockwise action creates two legal seams, ${seams.map(edge => pairKey(edge.a, edge.b)).join(' and ')}`);
}

// S30: the exact same seven IDs succeed as a six-seam tree and a ringed graph.
{
  const {level, rules} = byId.S30;
  assert.equal(level.extraReplays.length, 1);
  const tree = run(rules, level.witness), ring = run(rules, level.extraReplays[0].actions);
  assert(rules.complete(tree) && rules.complete(ring));
  assert.deepEqual(Object.keys(tree.poses).sort(), Object.keys(ring.poses).sort(), 'S30 tree/ring card subsets differ');
  const treeGraph = graphOf(rules, tree), ringGraph = graphOf(rules, ring);
  assert.equal(treeGraph.edges.length, 6);
  assert(ringGraph.edges.length >= 7);
  assert(ringGraph.edges.length >= ringGraph.nodes.length, 'S30 second layout contains no cycle');
  console.log(`PASS S30 same seven=${Object.keys(tree.poses).sort().join('')} treeSeams=${treeGraph.edges.length} ringSeams=${ringGraph.edges.length}; expectedTopology is descriptive only`);
}

// Opening measurements count every legal extension, including dead decoys.
// On empty paper, the entire pair may translate or rotate together.
function stateForCandidate(state, candidate) {return withPose(state, candidate.id, {x: candidate.x, y: candidate.y, r: candidate.r});}
function emptyFirstPairs(rules) {
  const translations = new Set();
  const pairs = new Map();
  for (const single of allStarts(rules)) for (const ext of rules.extensions(single)) {
    const candidate = stateForCandidate(single, ext);
    translations.add(layoutKey(candidate));
    const signature = canonicalRotatedLayout(candidate.poses);
    if (!pairs.has(signature)) pairs.set(signature, candidate);
  }
  return { translations: translations.size, pairs };
}

function canonicalRotatedLayout(poses) {
  return [0, 1, 2, 3].map(turn => normalizePoses(poses, turn)).sort()[0];
}

assert.equal(
  canonicalRotatedLayout({A: {x: 0, y: 0, r: 0}, B: {x: 2, y: 1, r: 1}}),
  canonicalRotatedLayout({A: {x: -2, y: 0, r: 1}, B: {x: -2, y: 2, r: 2}}),
  'mixed rectangle orientations must share a signature when the pair rotates as a whole',
);

function distinctPrintedPlacements(rules, placements) {
  return new Set(placements.map(({id, x, y, r}) => JSON.stringify([
    id,
    rules.shape(id, r).map(cell => [cell.x + x, cell.y + y, cell.v]).sort(),
  ]))).size;
}

const geometricPairSpace = emptyFirstPairs(createSignalRules({
  deck: Object.fromEntries(IDS.map(id => [id, [0, 0, 0, 0, 0, 0]])),
}));
assert.equal(geometricPairSpace.translations, 4032);
assert.equal(geometricPairSpace.pairs.size, 1008);

for (const {file, level, rules} of levels) {
  const start = rules.create(), empty = Object.keys(level.initialPoses).length === 0;
  const [firstMin, firstMax, secondMin, secondMax] = OPENING_BUDGETS[level.localId] ?? [2, 4, 2, 4];
  let first = [], anchorState;
  if (empty) {
    const measured = emptyFirstPairs(rules);
    first = [...measured.pairs.values()];
    const [a, b] = level.opening.anchorIds;
    anchorState = withPose(withPose(start, a, finalPose(level, rules, a)), b, finalPose(level, rules, b));
    console.log(`OPENING ${level.localId} complete legal pairs translation=${measured.translations}/${geometricPairSpace.translations} translation+global-4-turn=${first.length}/${geometricPairSpace.pairs.size}`);
    console.log(`OPENING-LIST ${level.localId} ${[...measured.pairs.keys()].sort().join(' | ')}`);
    assert(first.length >= 6 && first.length <= 18, `${level.localId}: expected at most 18 complete normalized starting pairs, got ${first.length}`);
    assert.equal(first.length, EMPTY_FIRST_PAIRS[level.localId], `${level.localId}: card renaming must preserve every normalized starting pair count`);
    const symbolPairs = new Map();
    for (const [key, candidate] of measured.pairs) {
      const [edge] = rules.inspect(candidate).edges;
      assert(edge?.ok && edge.contacts.length === 2);
      const symbols = edge.contacts.map(contact => contact.a.v).sort();
      if (symbols[0] === symbols[1]) continue;
      const symbolKey = symbols.join('/');
      const occurrences = symbolPairs.get(symbolKey) ?? [];
      occurrences.push({key, candidate, cards: `${edge.a}-${edge.b}`, symbols: symbolKey});
      symbolPairs.set(symbolKey, occurrences);
    }
    const rare = [...symbolPairs.values()].filter(group => group.length === 1).map(([pair]) => pair);
    const authorKey = canonicalRotatedLayout(anchorState.poses);
    assert(rare.some(pair => pair.key === authorKey), `${level.localId}: the witness opening anchor must be unique across the full deck`);
    if (['S06', 'S23'].includes(level.localId)) {
      const witness = run(rules, level.witness);
      const witnessAnchors = rare.filter(pair => {
        const ids = Object.keys(pair.candidate.poses);
        if (ids.some(id => !witness.poses[id])) return false;
        const layout = Object.fromEntries(ids.map(id => [id, witness.poses[id]]));
        const count = rules.extensions({...witness, poses: layout, report: null}).length;
        return canonicalRotatedLayout(layout) === pair.key && count >= 2 && count <= 4;
      });
      assert(witnessAnchors.length >= 2, `${level.localId}: needs at least two unique witness anchors with 2–4 continuations`);
      console.log(`OPENING-WITNESS-ANCHORS ${level.localId} ${witnessAnchors.map(pair => `${pair.cards}{${pair.symbols}}`).join(' | ')}`);
    }
    console.log(`OPENING-RARE ${level.localId} unique non-uniform=${rare.length}/${first.length} ${rare.map(pair => `${pair.cards}{${pair.symbols}} second=${rules.extensions(pair.candidate).length}`).join(' | ')}`);
  } else {
    const raw = rules.extensions(start);
    if (BATCH_TWO.includes(file)) assert.equal(distinctPrintedPlacements(rules, raw), raw.length,
      `${level.localId}: equivalent printed face counted twice in first steps`);
    first = raw.map(ext => stateForCandidate(start, ext));
    assert(first.length >= firstMin && first.length <= firstMax, `${level.localId}: first-step budget ${first.length}`);
    const id = level.opening.authorFirstId, final = level.opening.authorFirstPose ?? finalPose(level, rules, id);
    if (BATCH_TWO.includes(file))
      assert(first.some(candidate => candidate.poses[id]?.x === final.x && candidate.poses[id]?.y === final.y && candidate.poses[id]?.r === final.r),
        `${level.localId}: selected opening must be one of the enumerated first steps`);
    anchorState = withPose(start, id, final);
    console.log(`OPENING ${level.localId} FIRST count=${first.length}`);
    console.log(`OPENING-LIST ${level.localId} ${first.map(layoutLabel).join(' | ')}`);
    if (BATCH_TWO.includes(file)) {
      const branches = first.map(candidate => `${layoutLabel(candidate)} -> ${rules.extensions(candidate).length}`);
      console.log(`OPENING-BRANCH-COUNTS ${level.localId} ${branches.join(' | ')}`);
    }
  }
  const next = rules.extensions(anchorState);
  if (BATCH_TWO.includes(file)) assert.equal(distinctPrintedPlacements(rules, next), next.length,
    `${level.localId}: equivalent printed face counted twice in next steps`);
  const second = next.map(ext => stateForCandidate(anchorState, ext));
  assert(second.length >= secondMin && second.length <= secondMax, `${level.localId}: author-anchor second-step budget ${second.length}`);
  console.log(`OPENING ${level.localId} AUTHOR-ANCHOR-SECOND count=${second.length}`);
  console.log(`OPENING-SECOND-LIST ${level.localId} ${second.map(layoutLabel).join(' | ')}`);
}
function finalPose(level, rules, id) {
  const state = run(rules, level.witness);
  assert(state.poses[id], `${level.localId}: opening anchor ${id} is not in witness`);
  return state.poses[id];
}

// Cross-level isomorphism: card IDs and symbols may rename; whole layouts may
// translate/rotate but never reflect. Presets, final occupied geometry, discard
// roles and the actual seam graph must all match before declaring a duplicate.
const finalStates = new Map(levels.map(({level, rules}) => [level.localId, run(rules, level.witness)]));
function roleMap(level) {
  const final = finalStates.get(level.localId), used = new Set(Object.keys(final.poses));
  const discards = Object.fromEntries(level.discards.map(d => [d.id, d.role]));
  return Object.fromEntries(IDS.map(id => [id, `${level.initialPoses[id] ? 'P' : '-'}${used.has(id) ? 'U' : '-'}${discards[id] || '-'}`]));
}
function equalitySignature(values) {return values.map(v => values.indexOf(v)).join('');}
function mergeValues(source, target, forward, backward) {
  const f = {...forward}, b = {...backward};
  for (let i = 0; i < 6; i++) {
    const s = source[i], t = target[i];
    if (Object.hasOwn(f, s) && f[s] !== t) return null;
    if (Object.hasOwn(b, t) && b[t] !== s) return null;
    f[s] = t; b[t] = s;
  }
  return [f, b];
}
function normalizePoses(poses, rotation = 0, cardMap = null) {
  const rotated = Object.entries(poses).map(([id, p]) => {
    let x = p.x, y = p.y;
    let [width, height] = p.r % 2 ? [3, 2] : [2, 3];
    for (let i = 0; i < rotation; i++) {
      [x, y] = [-(y + height - 1), x];
      [width, height] = [height, width];
    }
    return [cardMap?.[id] || id, {x, y, r: (p.r + rotation) % 4}];
  });
  const left = Math.min(...rotated.map(([, p]) => p.x)), top = Math.min(...rotated.map(([, p]) => p.y));
  return JSON.stringify(rotated.sort(([a], [b]) => a.localeCompare(b)).map(([id, p]) => [id, p.x - left, p.y - top, p.r]));
}
function layoutsMatch(sourceEntry, targetEntry, cardMap) {
  const {level: source, rules: sourceRules} = sourceEntry, {level: target, rules: targetRules} = targetEntry;
  const sourceFinal = finalStates.get(source.localId), targetFinal = finalStates.get(target.localId);
  for (let rotation = 0; rotation < 4; rotation++) {
    if (normalizePoses(source.initialPoses, rotation, cardMap) !== normalizePoses(target.initialPoses)) continue;
    if (normalizePoses(sourceFinal.poses, rotation, cardMap) !== normalizePoses(targetFinal.poses)) continue;
    const sourceEdges = sourceRules.inspect(sourceFinal).edges.map(e => pairKey(cardMap[e.a], cardMap[e.b])).sort();
    const targetEdges = targetRules.inspect(targetFinal).edges.map(e => pairKey(e.a, e.b)).sort();
    if (JSON.stringify(sourceEdges) === JSON.stringify(targetEdges)) return rotation;
  }
  return null;
}
function isomorphic(sourceEntry, targetEntry) {
  const source = sourceEntry.level, target = targetEntry.level;
  const sourceRoles = roleMap(source), targetRoles = roleMap(target);
  let result = null;
  function walk(cardMap, forward, backward) {
    if (result) return;
    if (Object.keys(cardMap).length === 9) {
      const rotation = layoutsMatch(sourceEntry, targetEntry, cardMap);
      if (rotation !== null) result = {cardMap, forward, rotation};
      return;
    }
    const remaining = IDS.filter(id => !cardMap[id]);
    let bestId, bestCandidates;
    for (const id of remaining) {
      const candidates = IDS.filter(t => !Object.values(cardMap).includes(t) && sourceRoles[id] === targetRoles[t] && equalitySignature(source.deck[id]) === equalitySignature(target.deck[t]));
      if (!bestCandidates || candidates.length < bestCandidates.length) {bestId = id; bestCandidates = candidates;}
    }
    for (const targetId of bestCandidates) {
      const merged = mergeValues(source.deck[bestId], target.deck[targetId], forward, backward);
      if (merged) walk({...cardMap, [bestId]: targetId}, merged[0], merged[1]);
    }
  }
  walk({}, {}, {});
  return result;
}
let isoPairs = 0;
for (let i = 0; i < levels.length; i++) for (let j = i + 1; j < levels.length; j++) {
  isoPairs++;
  const match = isomorphic(levels[i], levels[j]);
  assert(!match, `isomorphic levels ${levels[i].level.localId}/${levels[j].level.localId}: ${JSON.stringify(match)}`);
}
console.log(`PASS isomorphism: ${isoPairs} cross-level pairs checked for ID/symbol renaming, translation, rotation, presets, discard roles, geometry and seam graphs`);
assert.equal(isoPairs, FILES.length * (FILES.length - 1) / 2);

// Static 320x568 data checks only; no claim of native integration or visual QA.
for (const {level, rules} of levels) {
  const view = level.viewportCheck;
  assert.equal(view.width, 320); assert.equal(view.height, 568);
  assert.equal(view.boardWidth, 280); assert.equal(view.boardHeight, 254);
  assert.equal(view.trayPageSize, 3);
  const initialCount = Object.keys(level.initialPoses).length;
  assert.equal(initialCount, INITIAL_COUNTS[Number(level.localId.slice(1)) - 1]);
  const trayPages = Math.ceil((9 - initialCount) / 3);
  const focused = rules.reduce(rules.create(), {type: 'focus'}).state;
  const camera = focused.camera, visibleAnchors = view.initialAnchorIds.filter(id => rules.cells(focused, id).some(c => c.x >= camera.x && c.x < camera.x + 11 && c.y >= camera.y && c.y < camera.y + 12));
  if (initialCount) assert(visibleAnchors.length > 0, `${level.localId}: no initial anchor in focused 11x12 window`);
  else assert(view.initialAnchorIds.every(id => IDS.indexOf(id) < 3), `${level.localId}: empty-paper rare anchors are not on the first three-card tray page`);
  const finalBox = boundingBox(rules, finalStates.get(level.localId));
  assert(finalBox.width <= 21 && finalBox.height <= 21);
  console.log(`VIEW320 ${level.localId} trayPages=${trayPages} pageSize=3 board=280x254 focusCamera=${camera.x},${camera.y} visibleAnchors=${visibleAnchors.join('/') || 'tray:' + view.initialAnchorIds.join('/')} finalBBox=${finalBox.width}x${finalBox.height} visualRuntime=NOT-RUN`);
}
console.log('PASS static viewport data; Godot integration remains signal:01 only, human playtest NOT-RUN, optimality UNPROVEN');
console.log(`PASS ${levels.length}/${FILES.length} levels; ${isoPairs} cross-level isomorphism pairs; human=not-run; optimality=unproven; viewport=self-check only`);
