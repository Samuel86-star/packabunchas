import test from 'node:test';
import assert from 'node:assert/strict';
import {loadGame} from '../phase-one/games.js';

function replay(game, actions, session = game.createSession()) {
  for (const action of actions) {
    const before = structuredClone(session);
    const result = game.applyAction(session, action);
    assert.notEqual(result.session, session, `accepted ${JSON.stringify(action)}: ${result.reason}`);
    assert.deepEqual(session, before, 'actions preserve their input and undo history');
    session = result.session;
    assert.deepEqual(game.decode(game.encode(session)), session, 'every intermediate state restores');
  }
  return session;
}

function undoToInitial(game, session) {
  while (session.state.history?.length || session.history?.length) {
    const previous = game.undoSession(session);
    assert.notEqual(previous, session);
    session = game.decode(game.encode(previous));
  }
  assert.deepEqual(session, game.createSession());
}

test('B03 distinguishes a legal, fully built upper bridge from a traversable lower route', async () => {
  const game = await loadGame('bridge:03'), {level, rules} = game;
  assert.deepEqual(level.bounds, [3, 3, 2]);
  assert.equal(Object.keys(level.pieces).length, 2);
  assert.equal(Object.values(level.pieces).flat().length, 6);
  assert.equal(rules.inspect(game.createSession().state).count, 0);
  assert(level.witness.every(action => action.type !== 'rotate' || action.axis === 'Z'));
  const built = replay(game, level.witness.slice(0, -1));
  assert(rules.inspect(built.state).ok);
  assert(!game.complete(built), 'trial remains deliberate');
  const solved = replay(game, level.witness);
  assert(game.complete(solved));
  undoToInitial(game, solved);

  const blocked = replay(game, level.counterexample.actions), report = rules.inspect(blocked.state);
  assert(report.geometry && report.upper.ok && !report.lower.ok);
  assert.equal(report.count, 2);
  const occupied = new Set(rules.IDS.flatMap(id => rules.cells(blocked.state, id)).map(cell => cell.join(',')));
  assert([0, 1, 2].every(x => occupied.has(`${x},1,0`)), 'an entire lower row blocks all detours');
  assert(!game.complete(blocked));
  assert.equal(game.applyAction(blocked, {type: 'trial'}).session, blocked, 'rechecking cannot clear a physical obstruction');
  const recovered = replay(game, level.counterexample.recovery, game.decode(game.encode(blocked)));
  assert(game.complete(recovered));
  assert.deepEqual(recovered.state, solved.state);
  undoToInitial(game, recovered);
});

test('B03 early planar actions cannot repair the error while leaving the blocking B in place', async () => {
  const game = await loadGame('bridge:03'), rules = game.rules;
  const blocked = replay(game, game.level.counterexample.actions).state;
  const base = {...blocked, poses: {B: blocked.poses.B}, report: null};
  const turns = new Set();
  let rotation = base.turns.A;
  for (let i = 0; i < 4; i++) { turns.add(rotation); rotation = rules.rotation('A', rotation, 'Z'); }
  let legal = 0;
  for (const r of turns) for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) for (let z = 0; z < 2; z++) {
    const pose = {x, y, z};
    if (!rules.fits(base, 'A', pose, r)) continue;
    legal++;
    assert(!rules.inspect({...base, poses: {...base.poses, A: pose}, turns: {...base.turns, A: r}}).ok);
  }
  assert(legal > 0, 'enumerated legal alternatives, not an empty search');
});

test('S03 seven cards and correct seams can still form two separate groups; recovery joins both', async () => {
  const game = await loadGame('signal:03'), {level, rules} = game;
  const initial = rules.inspect(game.createSession().state);
  assert.equal(initial.count, 2);
  assert(initial.geometry && initial.connected && !initial.bad.length && !initial.ok);
  const solved = replay(game, level.witness);
  assert(game.complete(solved));
  assert.equal(rules.inspect(solved.state).edges.length, 6);
  undoToInitial(game, solved);

  const counterexample = level.counterexamples[0];
  const separated = replay(game, counterexample.actions), report = rules.inspect(separated.state);
  assert.equal(report.count, 7);
  assert(report.geometry && !report.connected && !report.ok);
  assert.equal(report.bad.length, 0);
  assert.equal(report.edges.length, 5);
  for (const edge of report.edges) {
    assert.equal(edge.contacts.length, 2);
    assert(edge.contacts.every(contact => contact.match));
  }
  const components = [];
  const remaining = new Set(Object.keys(separated.state.poses));
  while (remaining.size) {
    const component = [remaining.values().next().value];
    remaining.delete(component[0]);
    for (let i = 0; i < component.length; i++) for (const edge of report.edges.filter(e => e.ok)) {
      const other = edge.a === component[i] ? edge.b : edge.b === component[i] ? edge.a : null;
      if (remaining.delete(other)) component.push(other);
    }
    components.push(component.sort());
  }
  assert.deepEqual(components, counterexample.expected.components);
  assert(!game.complete(separated));
  const recovered = replay(game, counterexample.recovery, game.decode(game.encode(separated)));
  assert(game.complete(recovered));
  assert.deepEqual(recovered.state, solved.state);
  assert.deepEqual(Object.keys(recovered.state.poses).sort(), ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  undoToInitial(game, recovered);
});

for (const [id, rows, cols, anchors] of [['jigsaw:02', 3, 2, []], ['jigsaw:03', 3, 3, ['r1c1']],
  ['jigsaw:04', 4, 3, ['r0c0', 'r0c1', 'r0c2', 'r1c0', 'r1c1', 'r1c2']]]) {
  test(`${id} rule fixture has planned anchors, shuffled pages and recoverable wrong releases`, async () => {
    const game = await loadGame(id), {level, rules} = game;
    assert.deepEqual([level.rows, level.cols, level.pageSize], [rows, cols, 3]);
    assert.deepEqual(level.pieces.filter(piece => piece.preplaced).map(piece => piece.id), anchors);
    assert(level.pieces.every(piece => piece.initialTurn === 0));
    assert.notDeepEqual(level.trayOrder, level.pieces.filter(piece => !piece.preplaced).map(piece => piece.id));
    let session = game.createSession();
    assert(!game.complete(session));
    const first = level.pieces.find(piece => piece.id === level.trayOrder[0]);
    const other = level.pieces.find(piece => !piece.preplaced && piece.id !== first.id);
    const wrong = game.applyAction(session, {type: 'place', id: first.id, row: other.row, col: other.col});
    assert.equal(wrong.reason, 'wrong-slot');
    assert.equal(wrong.session, session);
    session = replay(game, [{type: 'rotate', id: first.id}], session);
    const turned = game.applyAction(session, {type: 'place', id: first.id, row: first.row, col: first.col});
    assert.equal(turned.reason, 'wrong-turn');
    assert.equal(turned.session, session);
    session = replay(game, Array.from({length: 3}, () => ({type: 'rotate', id: first.id})), session);
    assert.deepEqual(session, game.createSession());

    const pages = rules.candidatePage(level, session.state).pageCount;
    const visible = [];
    for (let page = 0; page < pages; page++) {
      if (page) session = replay(game, [{type: 'page', page}], session);
      visible.push(...rules.candidatePage(level, session.state).ids);
    }
    assert.deepEqual(visible, level.trayOrder, 'every loose piece appears on exactly one page');
    session = replay(game, [{type: 'page', page: 0}], session);
    for (const id of level.trayOrder) {
      const piece = level.pieces.find(item => item.id === id);
      session = replay(game, [{type: 'place', id, row: piece.row, col: piece.col}], session);
    }
    assert(game.complete(session));
    undoToInitial(game, session);
    for (const id of anchors) {
      const locked = game.applyAction(game.createSession(), {type: 'rotate', id});
      assert.equal(locked.reason, 'locked-piece');
    }
  });
}
