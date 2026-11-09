import test from 'node:test';
import assert from 'node:assert/strict';
import {loadGame} from '../phase-one/games.js';

export function solutionActions(game) {
  if (game.kind === 'packing') return Object.entries(game.level.solution).filter(([id]) => !game.level.pieces.find(p => p.id === id).locked).map(([id, pose]) => ({type: 'move', id, pose}));
  if (game.kind === 'bridge' || game.kind === 'signal') return game.level.witness;
  if (game.kind === 'convoy') return [...game.level.solution.map(cells => ({type: 'stroke', cells})), {type: 'run'}];
  return game.level.trayOrder.flatMap(id => {
    const p = game.level.pieces.find(p => p.id === id);
    return [...Array.from({length: (4 - p.initialTurn) % 4}, () => ({type: 'rotate', id})), {type: 'place', id, row: p.row, col: p.col}];
  });
}
const ids = ['packing:01', 'jigsaw:01', 'convoy:01', 'bridge:01', 'signal:01'];

test('dispatcher loads source P60/C24 and authored candidates, rejects planned-only/unknown identities', async () => {
  for (const id of [...ids, 'packing:60', 'convoy:24', 'bridge:02', 'bridge:03', 'bridge:04', 'signal:02', 'signal:03', 'signal:04', 'jigsaw:02', 'jigsaw:03', 'jigsaw:04', 'jigsaw:07', 'jigsaw:21']) {
    const game = await loadGame(id), state = game.createSession();
    assert.equal(game.id, id);
    assert.equal(game.kind, id.split(':')[0]);
    assert.deepEqual(game.decode(game.encode(state)), state);
    assert.equal(game.complete(state), false);
    assert.equal(Object.isFrozen(game.level), true);
  }
  // S05 and later are authored now; the planned-only signal identity is S23.
  for (const id of ['packing:61', 'convoy:25', 'bridge:05', 'signal:23', 'jigsaw:05', '__proto__']) await assert.rejects(loadGame(id));
  const slow = await loadGame('packing:07');
  assert.equal(slow.level.challenge, undefined);
  assert.equal(slow.createSession().state.challenge, undefined);
});

test('five game sessions preserve native completion semantics and roundtrip every legal step', async () => {
  for (const id of ids) {
    const game = await loadGame(id), actions = solutionActions(game);
    let session = game.createSession();
    for (const [index, action] of actions.entries()) {
      const before = structuredClone(session), result = game.applyAction(session, action);
      assert.deepEqual(session, before, 'wrapper cannot mutate prior snapshots');
      assert.notEqual(result.session, session, `${id} ${JSON.stringify(action)} ${result.reason}`);
      session = result.session;
      assert.deepEqual(game.decode(game.encode(session)), session);
      if (index < actions.length - 1) assert.equal(game.complete(session), false);
    }
    assert.equal(game.complete(session), true, id);
    assert.equal(game.complete(game.undoSession(session)), false);
  }
});

test('invalid actions preserve session identity and assistance survives undo and reset across all kinds', async () => {
  for (const id of ids) {
    const game = await loadGame(id), original = game.createSession();
    for (const action of [null, {type: 'unknown'}, {type: 'move', id: 'missing', pose: {x: 999, y: 999, r: 0}}]) assert.equal(game.applyAction(original, action).session, original);
    assert.equal(game.undoSession(original), original);
    let session = game.applyAction(original, solutionActions(game)[0]).session;
    session = game.applyAction(session, {type: 'assist'}).session;
    session = game.undoSession(session);
    assert.equal(session.assisted, true);
    session = game.applyAction(session, {type: 'reset'}).session;
    assert.equal(session.assisted, true);
    if (game.kind === 'packing') assert.equal(session.state.assisted, true);
    assert.deepEqual(game.decode(game.encode(session)), session);
  }
});

test('decoder rejects mismatched versions/configurations, broken state and forged run reports', async () => {
  for (const id of ids) {
    const game = await loadGame(id), raw = game.encode(game.createSession());
    for (const mutate of [s => { s.schema++; }, s => { s.adapterVersion++; }, s => { s.id = 'packing:60'; }, s => { s.signature += '!'; },
      s => { s.session.assisted = 'false'; }, s => { s.session.state = {}; }, s => { s.session.history = [null]; }]) {
      const saved = JSON.parse(raw); mutate(saved);
      assert.throws(() => game.decode(JSON.stringify(saved)), id);
    }
    for (const invalid of ['null', '{}', '{']) assert.throws(() => game.decode(invalid));
    if (['convoy', 'bridge', 'signal'].includes(game.kind)) {
      const saved = JSON.parse(raw);
      saved.session.state.report = game.kind === 'convoy' ? {status: 'success'} : {ok: true};
      assert.throws(() => game.decode(JSON.stringify(saved)));
    }
  }
});

test('convoy validates atomic strokes and restores failure reports without rerunning or editing tracks', async () => {
  const game = await loadGame('convoy:01');
  let session = game.createSession();
  const invalid = game.applyAction(session, {type: 'stroke', cells: [[0, 2], [2, 2]]});
  assert.equal(invalid.session, session);
  session = game.applyAction(session, {type: 'run'}).session;
  assert.equal(session.state.report.status, 'failure');
  const restored = game.decode(game.encode(session));
  assert.deepEqual(restored, session);
  assert.equal(game.complete(restored), false);
  const edit = game.applyAction(restored, {type: 'edit'}).session;
  assert.equal(edit.state.report, null);
  assert.deepEqual(edit.state.tracks, session.state.tracks);
});
