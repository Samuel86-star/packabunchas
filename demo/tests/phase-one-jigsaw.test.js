import test from 'node:test';
import assert from 'node:assert/strict';
import {createPuzzle, create, reduce, piecePath, nearestSlot, candidatePage, status, serialize, restore, validateState} from '../phase-one/jigsaw.js';
import {JIGSAW_FIXTURES} from '../phase-one/jigsaw-levels.js';

const [small, rotated, large] = ['jigsaw:01', 'jigsaw:07', 'jigsaw:21'].map(id => JIGSAW_FIXTURES.find(level => level.id === id));
const copy = value => JSON.parse(JSON.stringify(value));
function play(level, state, action) {
  const before = copy(state);
  const result = reduce(level, state, action);
  assert.deepEqual(state, before, 'reducer must not mutate the input or history');
  assert.equal(result.ok, true, `${JSON.stringify(action)}: ${result.reason}`);
  assert.equal(validateState(level, result.state), true);
  return result.state;
}
function place(level, state, id) {
  const p = level.pieces.find(piece => piece.id === id);
  return play(level, state, {type: 'place', id, row: p.row, col: p.col});
}
function solve(level, state = create(level)) {
  for (const id of level.trayOrder) {
    while (state.pieces[id].turn !== 0) state = play(level, state, {type: 'rotate', id});
    state = place(level, state, id);
  }
  return state;
}

test('fixtures match J01–04/J07/J21 rule dimensions, anchors and nonzero initial turns', () => {
  for (const [index, level] of JIGSAW_FIXTURES.entries()) {
    assert.deepEqual([level.pieces.length, level.pieces.filter(p => p.preplaced).length, level.pieces.filter(p => p.initialTurn !== 0).length], [[6, 3, 0], [6, 0, 0], [9, 1, 0], [12, 6, 0], [12, 1, 3], [20, 0, 10]][index]);
    assert.equal(status(level, create(level)).complete, false);
    assert.equal(Object.isFrozen(level.pieces[0].edges.top), true);
    assert.equal(Object.isFrozen(level.trayOrder), true);
    assert.equal(Object.isFrozen(Object.values(level.seams)[0].commands[0]), true);
    assert.throws(() => { level.pieces[0].row = 99; }, TypeError);
  }
});

test('every source cell exists exactly once and every internal seam belongs to two complementary sides', () => {
  for (const level of JIGSAW_FIXTURES) {
    const owners = new Map();
    assert.equal(new Set(level.pieces.map(p => `${p.row},${p.col}`)).size, level.rows * level.cols);
    for (const p of level.pieces) {
      for (const [side, edge] of Object.entries(p.edges)) {
        const boundary = side === 'top' ? p.row === 0 : side === 'bottom' ? p.row === level.rows - 1 : side === 'left' ? p.col === 0 : p.col === level.cols - 1;
        assert.equal(edge.seam === null, boundary);
        assert.equal(edge.polarity === 0, boundary);
        if (edge.seam) owners.set(edge.seam, [...(owners.get(edge.seam) ?? []), {p, side, ...edge}]);
      }
    }
    assert.equal(owners.size, level.rows * (level.cols - 1) + level.cols * (level.rows - 1));
    for (const pair of owners.values()) {
      assert.equal(pair.length, 2);
      assert.equal(pair[0].polarity, -pair[1].polarity);
      assert.notEqual(pair[0].reverse, pair[1].reverse);
      assert.equal(Math.abs(pair[0].p.row - pair[1].p.row) + Math.abs(pair[0].p.col - pair[1].p.col), 1);
    }
  }
});

// Expand path segments to verify that a neighbour traverses the actual SAME
// Bézier boundary backwards, including control points, not merely an edge tag.
function segments(commands) {
  let from;
  return commands.flatMap(([method, ...coordinates]) => {
    if (method === 'moveTo') { from = coordinates; return []; }
    if (method === 'closePath') return [];
    const points = [from];
    for (let i = 0; i < coordinates.length; i += 2) points.push(coordinates.slice(i, i + 2));
    from = coordinates.slice(-2);
    return [points];
  });
}
test('cut paths reconstruct in full-image coordinates and reverse exactly across curved seams', () => {
  for (const level of JIGSAW_FIXTURES) {
    const paths = Object.fromEntries(level.pieces.map(p => [p.id, segments(piecePath(level, p.id))]));
    for (const p of level.pieces) {
      const path = piecePath(level, p.id);
      assert.deepEqual(path[0], ['moveTo', p.col, p.row]);
      assert.deepEqual(path.at(-1), ['closePath']);
      assert.ok(path.some(command => command[0] === 'bezierCurveTo'), 'real curved pieces, not square proxies');
      for (const edge of Object.values(p.edges).filter(e => e.seam)) {
        const neighbour = level.pieces.find(q => q.id !== p.id && Object.values(q.edges).some(e => e.seam === edge.seam));
        const original = segments([['moveTo', ...level.seams[edge.seam].start], ...level.seams[edge.seam].commands]);
        for (const segment of original) {
          const a = edge.reverse ? [...segment].reverse() : segment;
          assert.ok(paths[p.id].some(s => JSON.stringify(s) === JSON.stringify(a)));
          assert.ok(paths[neighbour.id].some(s => JSON.stringify(s) === JSON.stringify([...a].reverse())));
        }
      }
    }
    // Mapping each cell centre back to the same source canvas covers every
    // source sample exactly once. This is geometry evidence, not image QA.
    const sourceSamples = level.pieces.map(p => (p.row + .5) / level.rows + ':' + (p.col + .5) / level.cols);
    assert.equal(new Set(sourceSamples).size, level.pieces.length);
  }
});

test('rotation is clockwise in screen coordinates, four turns restore orientation, and mirror is rejected', () => {
  const id = 'r0c1';
  let state = create(rotated);
  const first = copy(state);
  for (let i = 0; i < 4; i++) state = play(rotated, state, {type: 'rotate', id});
  assert.deepEqual(state, first);
  assert.deepEqual(piecePath(rotated, id, 1)[0], ['moveTo', 2, 0]);
  assert.deepEqual(piecePath(rotated, id, 2)[0], ['moveTo', 2, 1]);
  assert.deepEqual(piecePath(rotated, id, 3)[0], ['moveTo', 1, 1]);
  assert.throws(() => piecePath(rotated, id, 4));
  assert.equal(reduce(rotated, state, {type: 'mirror', id}).state, state);
  assert.equal(reduce(rotated, state, {type: 'place', id, row: 0, col: 1}).reason, 'wrong-turn');
  for (let i = 0; i < 3; i++) state = play(rotated, state, {type: 'rotate', id});
  state = place(rotated, state, id);
  assert.equal(state.pieces[id].placed, true);
  assert.equal(reduce(rotated, state, {type: 'rotate', id}).reason, 'locked-piece');
});

test('invalid releases preserve the exact state, selection, rotations, page and history', () => {
  let state = play(rotated, create(rotated), {type: 'page', page: 1});
  state = play(rotated, state, {type: 'select', id: 'r0c1'});
  const frame = {x: 10, y: 20, width: 300, height: 400};
  const actions = [
    {type: 'place', id: 'r0c1', row: 0, col: 1}, // wrong orientation
    {type: 'place', id: 'r2c1', row: 1, col: 1}, // wrong source
    {type: 'place', id: 'r2c1', row: 3, col: 1}, // occupied anchor
    {type: 'place', id: 'r2c1', row: .5, col: 1},
    {type: 'place', id: 'missing', row: 2, col: 1},
    {type: 'release', id: 'r2c1', point: {x: NaN, y: 270}, frame, tolerance: 20},
    {type: 'release', id: 'r2c1', point: {x: 160, y: 270}, frame, tolerance: -1},
    {type: 'release', id: 'r2c1', point: {x: 900, y: 900}, frame, tolerance: 20},
    {type: 'page', page: 999}, {type: 'drag', id: 'r2c1'}, null,
  ];
  const before = copy(state);
  for (const action of actions) {
    const result = reduce(rotated, state, action);
    assert.equal(result.ok, false);
    assert.equal(result.state, state);
    assert.deepEqual(state, before);
  }
});

test('snap chooses nearest of all slots before rule checks, rejects ties and requires explicit tolerance', () => {
  const frame = {x: 0, y: 0, width: 200, height: 300}, state = create(small);
  assert.equal(nearestSlot(small, {x: 100, y: 50}, frame, 60).reason, 'ambiguous-slot');
  assert.deepEqual(nearestSlot(small, {x: 149, y: 52}, frame, 3), {ok: true, row: 0, col: 1});
  assert.equal(nearestSlot(small, {x: 150, y: 50}, frame).reason, 'invalid-release');
  const release = point => reduce(small, state, {type: 'release', id: 'r0c1', point, frame, tolerance: 200});
  assert.equal(release({x: 50, y: 50}).reason, 'occupied-slot', 'must not skip nearer locked anchor to find answer');
  assert.equal(release({x: 150, y: 150}).reason, 'wrong-slot', 'must not filter candidates to this piece source');
  assert.equal(release({x: 100, y: 50}).state, state);
  const placed = release({x: 149, y: 52});
  assert.equal(placed.ok, true);
  assert.equal(status(small, placed.state).placed, 4);
});

test('preplaced and committed pieces lock; only player placement can be undone', () => {
  const initial = create(small);
  assert.equal(reduce(small, initial, {type: 'undo'}).state, initial);
  for (const type of ['select', 'rotate', 'place', 'release']) assert.equal(reduce(small, initial, {type, id: 'r0c0', row: 0, col: 0}).reason, 'locked-piece');
  let state = play(small, initial, {type: 'select', id: 'r0c1'});
  const beforePlacement = copy(state);
  state = place(small, state, 'r0c1');
  assert.equal(state.selected, null);
  const count = status(small, state).placed;
  assert.equal(reduce(small, state, {type: 'place', id: 'r0c1', row: 0, col: 1}).state, state);
  assert.equal(status(small, state).placed, count);
  state = play(small, state, {type: 'undo'});
  assert.deepEqual(state, beforePlacement);
  assert.equal(reduce(small, state, {type: 'undo'}).reason, 'initial-state');
});

test('pages preserve selection and orientation; placement clamp and undo restore the whole prior state', () => {
  let state = play(rotated, create(rotated), {type: 'select', id: 'r0c1'});
  state = play(rotated, state, {type: 'page', page: 2});
  state = play(rotated, state, {type: 'rotate'});
  const restored = restore(rotated, serialize(rotated, state));
  assert.equal(restored.ok, true);
  assert.deepEqual(restored.state, state);
  assert.equal(state.selected, 'r0c1');
  assert.equal(state.pieces.r0c1.turn, 2);
  state = place(rotated, state, 'r2c1');
  state = place(rotated, state, 'r0c2');
  const before = copy(state);
  state = place(rotated, state, 'r3c0');
  assert.equal(state.page, 1);
  assert.equal(state.selected, 'r0c1', 'placing another piece must not erase selection');
  assert.deepEqual(play(rotated, state, {type: 'undo'}), before);
});

test('all fixtures can complete and undo to initial without losing or duplicating any piece', () => {
  for (const level of JIGSAW_FIXTURES) {
    let state = solve(level);
    assert.deepEqual(status(level, state), {placed: level.pieces.length, total: level.pieces.length, complete: true});
    assert.deepEqual(candidatePage(level, state), {page: 0, pageCount: 1, ids: []});
    state = restore(level, serialize(level, state)).state;
    while (state.history.length) {
      state = play(level, state, {type: 'undo'});
      const loose = level.trayOrder.filter(id => !state.pieces[id].placed);
      const placed = level.pieces.filter(p => state.pieces[p.id].placed).map(p => p.id);
      assert.equal(new Set([...loose, ...placed]).size, level.pieces.length);
      assert.equal(loose.length + placed.length, level.pieces.length);
    }
    assert.equal(status(level, state).placed, level.pieces.filter(p => p.preplaced).length);
    assert.equal(status(level, state).complete, false);
  }
});

test('corrupt save data, malformed history and mismatched configuration are rejected without replacement state', () => {
  const raw = serialize(rotated, solve(rotated));
  const changes = [
    saved => { saved.version++; }, saved => { saved.rulesVersion++; }, saved => { saved.levelId = small.id; }, saved => { saved.levelVersion++; },
    saved => { saved.signature += 'changed'; }, saved => { delete saved.state.pieces.r0c0; },
    saved => { saved.state.pieces.extra = {turn: 0, placed: false}; }, saved => { saved.state.pieces.r3c1.placed = false; },
    saved => { saved.state.pieces.r0c0.turn = 1; }, saved => { saved.state.pieces.r0c0.turn = 1.5; },
    saved => { saved.state.page = 1; }, saved => { saved.state.selected = 'r0c0'; },
    saved => { saved.state.history.pop(); }, saved => { saved.state.history[0].pieces.r0c0.placed = true; },
    saved => { saved.state.history[1].pieces.r2c1.placed = false; }, saved => { saved.state.history[0] = null; },
    saved => { saved.state.history[1].pieces.r2c1.turn = 2; }, saved => { saved.state.history[0].history = []; },
    saved => { saved.state.history[0].pieces.r2c1.turn = 1; }, saved => { saved.state.mirrored = true; },
  ];
  for (const change of changes) {
    const saved = JSON.parse(raw);
    change(saved);
    const corrupt = JSON.stringify(saved);
    assert.deepEqual(restore(rotated, corrupt), {ok: false, state: null, reason: 'incompatible-or-corrupt-save'});
  }
  for (const corrupt of ['{', 'null', '[]', '{}']) assert.equal(restore(rotated, corrupt).ok, false);
  assert.equal(restore(rotated, raw).ok, true, 'original serialized data remains untouched');
  const changed = createPuzzle({id: small.id, version: small.version, rows: 3, cols: 2, pageSize: 2, preplaced: ['r0c0', 'r1c0', 'r2c0'], trayOrder: [...small.trayOrder]});
  assert.equal(restore(changed, serialize(small, create(small))).ok, false);
  assert.throws(() => serialize(small, {...create(small), pieces: {}}));
});

test('invalid configurations fail before creating missing, duplicate, rotated-anchor or already-complete puzzles', () => {
  const config = {id: 'jigsaw:01', version: 1, rows: 1, cols: 2, pageSize: 2, trayOrder: ['r0c1', 'r0c0']};
  for (const bad of [
    {...config, rows: 0}, {...config, cols: 2.5}, {...config, version: 0}, {...config, pageSize: 0},
    {...config, trayOrder: ['r0c0', 'r0c0']}, {...config, trayOrder: ['r0c0']}, {...config, initialTurns: {r0c0: 4}},
    {...config, preplaced: ['r0c0'], initialTurns: {r0c0: 1}, trayOrder: ['r0c1']},
    {...config, preplaced: ['r0c0', 'r0c1'], trayOrder: []},
  ]) assert.throws(() => createPuzzle(bad));
  assert.deepEqual(createPuzzle(config), createPuzzle(config), 'geometry and initial state are deterministic');
});

test('authored cuts reach shared curves and save identity; incomplete or noncomplementary cuts fail closed', () => {
  const config = {id: 'jigsaw:01', version: 2, rows: 2, cols: 2, pageSize: 3,
    trayOrder: ['r0c1', 'r1c0', 'r0c0', 'r1c1']};
  const legacy = createPuzzle(config);
  const edges = Object.fromEntries(legacy.pieces.map(p => [p.id,
    Object.fromEntries(Object.entries(p.edges).map(([side, edge]) => [side, edge.polarity]))]));
  assert.deepEqual(createPuzzle({...config, edges}), legacy, 'explicit legacy cuts preserve identity');
  edges.r0c0.right *= -1;
  edges.r0c1.left *= -1;
  edges.r0c0.bottom *= -1;
  edges.r1c0.top *= -1;
  const authored = createPuzzle({...config, edges});
  for (const p of authored.pieces) assert.deepEqual(Object.fromEntries(Object.entries(p.edges).map(([s, e]) => [s, e.polarity])), edges[p.id]);
  assert.notDeepEqual(piecePath(authored, 'r0c0'), piecePath(legacy, 'r0c0'));
  assert.equal(restore(authored, serialize(legacy, create(legacy))).ok, false);
  assert.equal(status(authored, solve(authored)).complete, true);
  for (const mutate of [
    e => { delete e.r0c0; }, e => { e.extra = e.r0c0; }, e => { delete e.r0c0.top; },
    e => { e.r0c0.top = 1; }, e => { e.r0c0.right = 0; }, e => { e.r0c0.right = '1'; },
    e => { e.r0c1.left *= -1; }, e => { e.r1c0.top *= -1; },
  ]) {
    const invalid = copy(edges); mutate(invalid);
    assert.throws(() => createPuzzle({...config, edges: invalid}), /jigsaw cut/);
  }
});
