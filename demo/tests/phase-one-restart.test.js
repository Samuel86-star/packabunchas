import test from 'node:test';
import assert from 'node:assert/strict';
import {loadGame} from '../phase-one/games.js';
import {openJourney, DEFAULT_SLICE_IDS, SLICE_SAVE_KEY} from '../phase-one/journey.js';

function memory() {
  const values = new Map(), writes = [];
  return {values, writes, getItem: key => values.get(key) ?? null,
    setItem(key, raw) { writes.push({key, raw}); values.set(key, raw); }};
}

// Follow authored witnesses and native placement rules, without forging sessions
// or importing a test module (which would also register its unrelated tests).
function solutionActions(game) {
  if (game.kind === 'packing') return Object.entries(game.level.solution)
    .filter(([id]) => !game.level.pieces.find(piece => piece.id === id).locked)
    .map(([id, pose]) => ({type: 'move', id, pose}));
  if (game.kind === 'bridge' || game.kind === 'signal') return game.level.witness;
  if (game.kind === 'convoy') return [...game.level.solution.map(cells => ({type: 'stroke', cells})), {type: 'run'}];
  return game.level.trayOrder.flatMap(id => {
    const piece = game.level.pieces.find(piece => piece.id === id);
    return [...Array.from({length: (4 - piece.initialTurn) % 4}, () => ({type: 'rotate', id})),
      {type: 'place', id, row: piece.row, col: piece.col}];
  });
}

function apply(game, session, action) {
  const before = structuredClone(session), result = game.applyAction(session, action);
  assert.notEqual(result.session, session, `${game.id}: ${JSON.stringify(action)} (${result.reason})`);
  assert.deepEqual(session, before, 'actions must not mutate existing snapshots');
  assert.deepEqual(game.decode(game.encode(result.session)), result.session);
  return result.session;
}

function finish(journey) {
  for (const action of solutionActions(journey.currentGame)) assert.equal(journey.action(action).ok, true, JSON.stringify(action));
  assert.equal(journey.view, 'result');
}

for (const id of DEFAULT_SLICE_IDS) {
  test(`${id}: restart discards a changed board and its history, then undo cannot revive it`, async () => {
    const game = await loadGame(id), initial = game.createSession();
    const actions = game.kind === 'bridge' ? [{type: 'return', id: 'A'}, {type: 'trial'}]
      : game.kind === 'signal' ? [{type: 'return', id: 'A'}, {type: 'rotate', id: 'G'}, {type: 'pan', dx: 3, dy: -2}, {type: 'read'}]
      : game.kind === 'convoy' ? [{type: 'stroke', cells: [[0, 2]], erase: true}, {type: 'run'}]
      : [solutionActions(game)[0]];
    let session = initial;
    for (const action of actions) session = apply(game, session, action);
    assert.notDeepEqual(session.state, initial.state);
    assert.ok((session.history ?? session.state.history).length > 0, 'exercise real undo history before restart');
    const restarted = apply(game, session, {type: 'reset'});
    assert.deepEqual(restarted, initial, 'restore the entire authored initial state, including presets and report/camera state');
    assert.equal(game.complete(restarted), false);
    assert.equal(game.undoSession(restarted), restarted, 'restart is not an undoable board edit');
    const restored = game.decode(game.encode(restarted));
    assert.equal(game.undoSession(restored), restored, 'discarded history must stay discarded after save/reload');
    assert.equal(game.applyAction(restored, {type: 'reset'}).session, restored, 'repeated restart is a no-op');
  });

  test(`${id}: assisted replay restart survives reload without erasing prior completion records`, async () => {
    const store = memory(), options = {storage: store, ids: [id]};
    let journey = await openJourney(options);
    assert.equal((await journey.enter(id)).ok, true);
    finish(journey);
    assert.equal(journey.acknowledgeResult().ok, true);
    assert.equal((await journey.enter(id)).ok, true);
    const game = journey.currentGame;
    assert.equal(journey.action(solutionActions(game)[0]).ok, true);
    assert.equal(journey.action({type: 'assist'}).ok, true);
    const signalProgress = journey.session.signalHint;
    assert.deepEqual(journey.action({type: 'reset'}), {ok: true, saved: true});
    const restarted = journey.session;
    assert.equal(restarted.assisted, true);
    if (game.kind === 'packing') assert.equal(restarted.state.assisted, true);
    const expected = game.applyAction(game.createSession(), {type: 'assist'}).session;
    if (game.kind === 'signal') expected.signalHint = signalProgress;
    assert.deepEqual(restarted, expected);
    assert.deepEqual(journey.data.cleared, {[id]: true});
    assert.deepEqual(journey.data.independent, {[id]: true});
    assert.deepEqual(journey.data.assisted, {[id]: true});
    assert.deepEqual(journey.undo(), {ok: false, reason: 'no-history'});
    journey = await openJourney(options);
    assert.equal(journey.blocked, false);
    assert.equal(journey.view, 'play');
    assert.deepEqual(journey.session, restarted);
    assert.deepEqual(journey.undo(), {ok: false, reason: 'no-history'});
    finish(journey);
    assert.deepEqual(journey.data.pendingResult, {id, first: false, independent: false});
    assert.deepEqual(journey.data.independent, {[id]: true}, 'assisted replay cannot erase a past independent clear');
  });

  test(`${id}: failed restart save keeps the reset in memory and retries the exact checkpoint`, async () => {
    const store = memory(), options = {storage: store, ids: [id]}, journey = await openJourney(options);
    await journey.enter(id);
    assert.equal(journey.action(solutionActions(journey.currentGame)[0]).ok, true);
    assert.equal(journey.action({type: 'assist'}).ok, true);
    const before = journey.session, oldBytes = store.values.get(SLICE_SAVE_KEY), write = store.setItem;
    store.setItem = () => { throw Error('quota'); };
    assert.deepEqual(journey.action({type: 'reset'}), {ok: true, saved: false});
    assert.notDeepEqual(journey.session, before);
    assert.equal(journey.session.assisted, true);
    assert.equal(journey.blocked, false);
    assert.ok(journey.warning);
    assert.equal(store.values.get(SLICE_SAVE_KEY), oldBytes, 'failed storage write leaves the previous durable attempt intact');
    const checkpoint = journey.data, restarted = journey.session;
    assert.deepEqual(journey.undo(), {ok: false, reason: 'no-history'});
    store.setItem = write;
    assert.equal(journey.retrySave(), true);
    assert.equal(journey.warning, '');
    assert.deepEqual(journey.data, checkpoint);
    assert.deepEqual(JSON.parse(store.values.get(SLICE_SAVE_KEY)), checkpoint);
    const reopened = await openJourney(options);
    assert.equal(reopened.blocked, false);
    assert.deepEqual(reopened.session, restarted);
    assert.deepEqual(reopened.undo(), {ok: false, reason: 'no-history'});
  });

  test(`${id}: pending results reject restart before and after write confirmation`, async () => {
    const store = memory(), options = {storage: store, ids: [id]}, journey = await openJourney(options);
    await journey.enter(id);
    const actions = solutionActions(journey.currentGame);
    for (const action of actions.slice(0, -1)) assert.equal(journey.action(action).ok, true);
    const write = store.setItem;
    store.setItem = () => { throw Error('quota'); };
    assert.equal(journey.action(actions.at(-1)).saved, false);
    assert.equal(journey.view, journey.currentGame.kind==='signal'?'result':'play',
      'signal holds the result while saving, and no variant accepts another action');
    const checkpoint = journey.data, completed = journey.session;
    const assertProtected = controller => {
      const count = store.writes.length;
      assert.deepEqual(controller.action({type: 'reset'}), {ok: false, reason: 'result-pending'});
      assert.deepEqual(controller.undo(), {ok: false, reason: 'result-pending'});
      assert.deepEqual(controller.data, checkpoint);
      assert.deepEqual(controller.session, completed);
      assert.equal(store.writes.length, count, 'rejected restart must not write or clear the result');
    };
    assertProtected(journey);
    store.setItem = write;
    assert.equal(journey.retrySave(), true);
    assert.equal(journey.view, 'result');
    assertProtected(journey);
    const reopened = await openJourney(options);
    assert.equal(reopened.blocked, false);
    assertProtected(reopened);
    assert.equal(reopened.acknowledgeResult().ok, true);
    assert.equal((await reopened.enter(id)).ok, true);
    assert.equal(reopened.action(actions[0]).ok, true);
    assert.deepEqual(reopened.action({type: 'reset'}), {ok: true, saved: true}, 'acknowledged replay may restart normally');
  });
}

test('jigsaw restart restores authored turns, locked anchor, selection and tray page', async () => {
  const game = await loadGame('jigsaw:07'), initial = game.createSession();
  let session = initial;
  for (const action of [{type: 'page', page: 2}, {type: 'select', id: 'r0c1'}, {type: 'rotate', id: 'r0c1'},
    {type: 'place', id: 'r2c1', row: 2, col: 1}]) session = apply(game, session, action);
  assert.equal(session.state.pieces.r0c1.turn, 2);
  session = apply(game, session, {type: 'reset'});
  assert.deepEqual(session, initial);
  assert.deepEqual(session.state.pieces.r3c1, {turn: 0, placed: true});
  assert.deepEqual(session.state.pieces.r0c1, {turn: 1, placed: false});
  assert.equal(game.applyAction(session, {type: 'rotate', id: 'r3c1'}).session, session);
  assert.equal(game.undoSession(session), session);
});

test('convoy restart restores editable preset tracks while fixed rails remain immutable', async () => {
  const game = await loadGame('convoy:04'), initial = game.createSession(), fixed = structuredClone(game.level.fixed);
  assert.ok(Object.keys(fixed).length > 0);
  assert.deepEqual(initial.state.tracks, {'2,2': 10});
  let session = apply(game, initial, {type: 'stroke', cells: [[2, 2]], erase: true});
  session = apply(game, session, {type: 'run'});
  session = apply(game, session, {type: 'reset'});
  assert.deepEqual(session, initial);
  assert.deepEqual(game.level.fixed, fixed);
  const fixedCell = Object.keys(fixed)[0].split(',').map(Number);
  const rejected = game.applyAction(session, {type: 'stroke', cells: [fixedCell], erase: true});
  assert.equal(rejected.session, session);
  assert.equal(rejected.reason, '固定轨道不能擦除');
  assert.equal(game.undoSession(session), session);
});

test('packing restart restores locked passengers, cabin turns and the authored held cabin', async () => {
  const game = await loadGame('packing:51'), initial = game.createSession();
  assert.equal(initial.state.heldCabin, 0);
  let session = apply(game, initial, {type: 'turnCabin', index: 1});
  session = apply(game, session, {type: 'holdCabin', index: 1});
  assert.notDeepEqual(session.state.placements.B, initial.state.placements.B);
  assert.equal(session.state.heldCabin, 1);
  session = apply(game, session, {type: 'reset'});
  assert.deepEqual(session, initial);
  assert.deepEqual(session.state.cabinTurns, [0, 0]);
  assert.equal(game.applyAction(session, {type: 'return', id: 'B'}).session, session);
  assert.equal(game.undoSession(session), session);
});
