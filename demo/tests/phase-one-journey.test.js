import test from 'node:test';
import assert from 'node:assert/strict';
import {openJourney, DEFAULT_SLICE_IDS, SLICE_SAVE_KEY, isSliceUnlocked, importLegacySlice} from '../phase-one/journey.js';
import {loadGame} from '../phase-one/games.js';
import {PRODUCTION_CAMPAIGN} from '../production-campaign.js';
import {freshSave, SAVE_KEY} from '../storage.js';
import {newAttempt} from '../core.js';

function memory(initial = {}) {
  const values = new Map(Object.entries(initial)), reads = [], writes = [];
  return {values, reads, writes, getItem(key) { reads.push(key); return values.get(key) ?? null; }, setItem(key, value) { writes.push({key, value}); values.set(key, value); }};
}
function actions(game) {
  if (game.kind === 'packing') return Object.entries(game.level.solution).map(([id, pose]) => ({type: 'move', id, pose}));
  if (game.kind === 'bridge' || game.kind === 'signal') return game.level.witness;
  if (game.kind === 'convoy') return [...game.level.solution.map(cells => ({type: 'stroke', cells})), {type: 'run'}];
  return game.level.trayOrder.map(id => {const p = game.level.pieces.find(p => p.id === id); return {type: 'place', id, row: p.row, col: p.col};});
}
function finish(controller) {
  for (const action of actions(controller.currentGame)) assert.equal(controller.action(action).ok, true, JSON.stringify(action));
  assert.equal(controller.view, 'result');
}

test('default isolated slice progresses P→J→C→B→S with explicit result acknowledgement and next entry', async () => {
  const store = memory({[SAVE_KEY]: 'real-player-data', 'packabunchas-starport-convoy:1': 'real-convoy-data'});
  const journey = await openJourney({storage: store});
  assert.equal(journey.view, 'route');
  assert.deepEqual(journey.data.ids, DEFAULT_SLICE_IDS);
  assert.deepEqual(store.reads, [SLICE_SAVE_KEY]);
  assert.deepEqual(journey.data.cleared, {});
  for (const [index, id] of DEFAULT_SLICE_IDS.entries()) {
    const nextId = DEFAULT_SLICE_IDS[index + 1];
    if (nextId) assert.equal((await journey.enter(nextId)).ok, false);
    assert.equal((await journey.enter(id)).ok, true);
    finish(journey);
    assert.equal(journey.data.pendingResult.first, true);
    assert.equal(journey.data.pendingResult.independent, true);
    const writes = store.writes.length;
    assert.equal(journey.action(actions(journey.currentGame).at(-1)).ok, false);
    assert.equal(journey.undo().ok, false);
    assert.equal((await journey.enter(id)).reason, 'result-pending');
    assert.equal(store.writes.length, writes);
    assert.equal(journey.acknowledgeResult().ok, true);
    assert.equal(journey.view, 'route', 'never auto-enter the next game');
    assert.equal(journey.currentGame.id, id);
    if (nextId) assert.equal(isSliceUnlocked(journey.data, nextId), true);
  }
  assert.deepEqual(Object.keys(journey.data.cleared), DEFAULT_SLICE_IDS);
  assert.equal(store.values.get(SAVE_KEY), 'real-player-data');
  assert.ok(store.reads.every(key => key === SLICE_SAVE_KEY));
  assert.ok(store.writes.every(({key}) => key === SLICE_SAVE_KEY));
});

test('all five kinds retain unfinished state/history on exit, re-entry and process reopen', async () => {
  for (const id of DEFAULT_SLICE_IDS) {
    const store = memory(), options = {storage: store, ids: [id]};
    let journey = await openJourney(options);
    await journey.enter(id);
    assert.equal(journey.action(actions(journey.currentGame)[0]).ok, true);
    const snapshot = journey.session;
    assert.equal(journey.exit().ok, true);
    assert.equal(journey.view, 'route');
    journey = await openJourney(options);
    assert.equal(journey.view, 'route');
    assert.deepEqual(journey.session, snapshot);
    await journey.enter(id);
    assert.deepEqual(journey.session, snapshot);
    journey = await openJourney(options);
    assert.equal(journey.view, 'play');
    assert.deepEqual(journey.session, snapshot);
    assert.equal(journey.undo().ok, true);
    assert.notDeepEqual(journey.session, snapshot);
    assert.equal(journey.suspend(), true);
    assert.equal(journey.destroy(), true);
    assert.equal(journey.action({type: 'reset'}).ok, false);
  }
});

test('results survive reopening and replay never creates a second first-completion award', async () => {
  const store = memory();
  let journey = await openJourney({storage: store});
  await journey.enter('packing:01'); finish(journey);
  const result = journey.data.pendingResult;
  journey = await openJourney({storage: store});
  assert.equal(journey.view, 'result');
  assert.deepEqual(journey.data.pendingResult, result);
  assert.equal(journey.acknowledgeResult().ok, true);
  assert.equal(journey.acknowledgeResult().ok, false);
  await journey.enter('packing:01');
  assert.equal(journey.currentGame.complete(journey.session), false);
  finish(journey);
  assert.equal(journey.data.pendingResult.first, false);
  assert.deepEqual(journey.data.cleared, {'packing:01': true});
});

test('assistance survives undo, reset, re-entry, reload and completed replay without erasing past independent records', async () => {
  const store = memory();
  let journey = await openJourney({storage: store});
  await journey.enter('packing:01'); finish(journey); journey.acknowledgeResult();
  await journey.enter('packing:01');
  journey.action(actions(journey.currentGame)[0]);
  journey.action({type: 'assist'});
  journey.undo(); journey.action({type: 'reset'}); journey.exit();
  journey = await openJourney({storage: store});
  await journey.enter('packing:01');
  assert.equal(journey.session.assisted, true);
  assert.equal(journey.session.state.assisted, true);
  finish(journey);
  assert.equal(journey.data.pendingResult.independent, false);
  assert.equal(journey.data.independent['packing:01'], true, 'past independent completion remains true');
  journey.acknowledgeResult(); await journey.enter('packing:01');
  assert.equal(journey.session.assisted, true);
});

test('failed writes retain memory; result stays undisplayed until the exact pending checkpoint is confirmed', async () => {
  const store = memory(), journey = await openJourney({storage: store});
  await journey.enter('packing:01');
  const [first, last] = actions(journey.currentGame);
  journey.action(first);
  const write = store.setItem;
  store.setItem = () => { throw Error('quota'); };
  const result = journey.action(last);
  assert.equal(result.saved, false);
  assert.ok(journey.warning);
  assert.equal(journey.blocked, false);
  assert.equal(journey.view, 'play');
  assert.equal(journey.data.pendingResult.first, true);
  const pending = journey.data;
  assert.equal(journey.action(last).reason, 'result-pending');
  assert.equal(journey.undo().reason, 'result-pending');
  assert.equal(journey.acknowledgeResult().reason, 'result-not-saved');
  assert.equal(journey.exit().reason, 'result-pending');
  let viewDuringWrite;
  store.setItem = (key, raw) => { viewDuringWrite = journey.view; write(key, raw); };
  assert.equal(journey.retrySave(), true);
  assert.equal(viewDuringWrite, 'play', 'display follows write confirmation');
  assert.equal(journey.view, 'result');
  assert.equal(journey.warning, '');
  assert.deepEqual(journey.data, pending);
});

test('failed readback after a successful write retries safely, and conflicting writers cannot overwrite', async () => {
  const store = memory(), journey = await openJourney({storage: store});
  await journey.enter('packing:01');
  const read = store.getItem, write = store.setItem;
  let failRead = false;
  store.setItem = (key, raw) => { write(key, raw); failRead = true; };
  store.getItem = key => { if (failRead) { failRead = false; throw Error('readback'); } return read(key); };
  assert.equal(journey.action(actions(journey.currentGame)[0]).saved, false);
  store.setItem = write;
  assert.equal(journey.retrySave(), true);
  const other = await openJourney({storage: store});
  other.action({type: 'rotate', id: 'A'});
  const bytes = store.values.get(SLICE_SAVE_KEY);
  assert.equal(journey.retrySave(), false);
  assert.equal(journey.blocked, true);
  assert.equal(store.values.get(SLICE_SAVE_KEY), bytes);
});

test('corrupt, unknown-version, wrong-route, invalid-history and forged pending saves remain untouched', async () => {
  const seed = memory(), journey = await openJourney({storage: seed});
  await journey.enter('packing:01');
  const initial = journey.data;
  const bad = [null, {}, {...initial, schema: 99}, {...initial, scope: 'phase-one'}, {...initial, ids: [...initial.ids].reverse()},
    {...initial, pendingResult: {id: 'packing:01', first: true, independent: true}, view: 'result'},
    {...initial, current: 'jigsaw:01'}, {...initial, assisted: {'packing:01': true}}];
  const damagedSession = structuredClone(initial), decoded = JSON.parse(damagedSession.sessions['packing:01']);
  decoded.session.state.history = [{placements: {}, rotations: {}}];
  damagedSession.sessions['packing:01'] = JSON.stringify(decoded); bad.push(damagedSession);
  for (const raw of ['', '{bad', ...bad.map(value => JSON.stringify(value))]) {
    const store = memory({[SLICE_SAVE_KEY]: raw, [SAVE_KEY]: 'untouched-real-save'});
    const opened = await openJourney({storage: store});
    assert.equal(opened.blocked, true, raw);
    assert.ok(opened.warning);
    assert.equal(opened.retrySave(), false);
    assert.equal(store.values.get(SLICE_SAVE_KEY), raw);
    assert.equal(store.writes.length, 0);
    assert.deepEqual(store.reads, [SLICE_SAVE_KEY]);
  }
});

test('invalid actions do not write, getters are owned copies, and async entry can be cancelled', async () => {
  const store = memory(), journey = await openJourney({storage: store});
  const enter = journey.enter('packing:01');
  journey.exit();
  assert.equal((await enter).reason, 'superseded-entry');
  await journey.enter('packing:01');
  const count = store.writes.length;
  assert.equal(journey.action({type: 'move', id: 'A', pose: {x: 999, y: 999, r: 0}}).ok, false);
  assert.equal(store.writes.length, count);
  const data = journey.data, session = journey.session;
  data.cleared['signal:01'] = true; session.assisted = true;
  assert.equal(journey.data.cleared['signal:01'], undefined);
  assert.equal(journey.session.assisted, false);
  assert.equal((await journey.enter('packing:02')).ok, false);
  for (const key of [SAVE_KEY, 'packabunchas-starport-convoy:1', 'packabunchas.phase-one.foundation.v1']) await assert.rejects(openJourney({storage: store, key}));
});

test('explicit pure import archives complete foundation without treating slice order as 150-route progress', async () => {
  const old = freshSave(PRODUCTION_CAMPAIGN);
  for (let n = 1; n <= 60; n++) old.cleared[n] = old.independent[n] = true;
  old.pendingResult = {levelId: 60, first: true, independent: true};
  const raw = JSON.stringify(old), imported = await importLegacySlice(raw);
  assert.deepEqual(imported.cleared, {'packing:01': true});
  assert.deepEqual(imported.importedFoundation.mappedIds, ['packing:01']);
  assert.equal(Object.keys(imported.importedFoundation.data.cleared).length, 60);
  assert.equal(imported.importedFoundation.data.legacy.raw, raw);
  assert.equal(imported.importedFoundation.data.pendingResult.id, 'packing:60');
  assert.equal(imported.pendingResult, null, 'do not replay old results as a new slice award');
  const store = memory({[SLICE_SAVE_KEY]: JSON.stringify(imported), [SAVE_KEY]: raw});
  const journey = await openJourney({storage: store});
  assert.equal(journey.blocked, false);
  assert.equal(isSliceUnlocked(journey.data, 'jigsaw:01'), true);
  assert.equal(isSliceUnlocked(journey.data, 'convoy:01'), false);
  assert.equal(store.values.get(SAVE_KEY), raw);
  assert.equal((await journey.enter('jigsaw:01')).ok, true);
  assert.equal(journey.data.importedFoundation.data.legacy.raw, raw);
});

test('legacy unfinished P01 can resume explicitly; out-of-slice P51 is archived without a false continuation', async () => {
  for (const n of [1, 51]) {
    const old = freshSave(PRODUCTION_CAMPAIGN), level = PRODUCTION_CAMPAIGN.levels.find(level => level.id === n);
    for (let i = 1; i < n; i++) old.cleared[i] = true;
    old.current = newAttempt(level); old.current.assisted = true;
    const imported = await importLegacySlice(JSON.stringify(old));
    assert.equal(imported.current, n === 1 ? 'packing:01' : null);
    assert.equal(imported.importedFoundation.resumedId, n === 1 ? 'packing:01' : null);
    assert.equal(imported.importedFoundation.data.current.id, n === 1 ? 'packing:01' : 'packing:51');
    if (n === 1) {
      assert.equal(imported.assisted['packing:01'], true);
      const game = await loadGame('packing:01');
      assert.deepEqual(game.decode(imported.sessions['packing:01']).state, old.current);
    }
  }
  await assert.rejects(importLegacySlice('{bad'));
});
