import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openJourney} from '../phase-one/journey.js';
import {upgradeSignalPreviewSave,LEGACY_SIGNAL_PREVIEW_IDS} from '../phase-one/journey-storage.js';
import {loadGame,loadSavedGame} from '../phase-one/games.js';
import {SIGNAL_LEVELS} from '../phase-one/signal-levels.js';

const PREVIEW_KEY = 'packabunchas.wechat.signal-preview.v1';
const IDS = SIGNAL_LEVELS.map(level => level.id);
const fixture = name => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const fixtureNames = {
  inProgress: 'signal-preview-v1-in-progress.json',
  afterExit: 'signal-preview-v1-after-exit.json',
  letterPending: 'signal-preview-v1-letter-pending.json',
  s04Collected: 'signal-preview-v1-s04-collected.json',
  legacyDecks: 'signal-preview-v1-legacy-decks.json',
};

// Every test owns its storage. Nothing here touches a player save.
function storageWith(entries = {}) {
  const map = new Map(Object.entries(entries));
  return {map, getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value)};
}
const openPreview = storage => openJourney({storage, key: PREVIEW_KEY, ids: IDS, upgradeSave: upgradeSignalPreviewSave});
const openPlain = storage => openJourney({storage, key: PREVIEW_KEY, ids: IDS});
const boardOf = async encoded => {
  const {game, session} = await loadSavedGame(JSON.parse(encoded).id, encoded);
  const state = session.state;
  return {poses: state.poses, turns: state.turns, camera: state.camera, moves: session.moves,
    assisted: session.assisted, trayPage: session.trayPage ?? null, hint: session.signalHint ?? null, game};
};

test('the old four-level save upgrades in place and keeps every field',async()=>{
  for(const name of Object.values(fixtureNames)){
    const raw = fixture(name);
    const storage = storageWith({[PREVIEW_KEY]: raw});
    const journey = await openPreview(storage);
    assert.equal(journey.blocked, false,`${name} must not block the preview`);
    assert.deepEqual(journey.data.ids, IDS, `${name} gains the new levels`);
    const before = JSON.parse(raw);
    assert.deepEqual(before.ids, [...LEGACY_SIGNAL_PREVIEW_IDS]);
    for(const field of ['cleared', 'independent', 'assisted']){
      assert.deepEqual(journey.data[field], before[field], `${name} keeps ${field}`);
    }
    assert.equal(journey.data.pendingResult?.id ?? null, before.pendingResult?.id ?? null);
    assert.equal(journey.data.view, before.view);
    assert.equal(journey.data.current, before.current);
    // The stored board itself is untouched by the upgrade.
    for(const [id, encoded] of Object.entries(before.sessions)){
      const old=await boardOf(encoded), now=await boardOf(journey.data.sessions[id]);
      assert.deepEqual(now.poses, old.poses, `${name} keeps the ${id} board`);
      assert.deepEqual(now.turns, old.turns, `${name} keeps the ${id} turns`);
      assert.deepEqual(now.camera, old.camera, `${name} keeps the ${id} camera`);
      assert.deepEqual(now.trayPage, old.trayPage, `${name} keeps the ${id} tray page`);
      assert.deepEqual(now.hint, old.hint, `${name} keeps the ${id} hint record`);
      assert.deepEqual(now.moves, old.moves, `${name} keeps the ${id} move count`);
      assert.deepEqual(now.assisted, old.assisted, `${name} keeps the ${id} assistance record`);
    }
  }
});

test('an old save that finished S04 continues into S05',async()=>{
  const storage = storageWith({[PREVIEW_KEY]: fixture(fixtureNames.s04Collected)});
  const journey = await openPreview(storage);
  assert.deepEqual(Object.keys(journey.data.cleared), LEGACY_SIGNAL_PREVIEW_IDS);
  assert.equal(journey.data.cleared['signal:05'], undefined);
  const entered = await journey.enter('signal:05');
  assert.equal(entered.ok, true, 'S05 unlocks after the upgrade');
  assert.equal(journey.currentGame.id, 'signal:05');
  assert.equal(journey.data.current, 'signal:05');
});

test('an old save with an uncollected letter restores the same letter',async()=>{
  const storage = storageWith({[PREVIEW_KEY]: fixture(fixtureNames.letterPending)});
  const journey = await openPreview(storage);
  assert.equal(journey.data.pendingResult?.id, 'signal:01');
  assert.equal(journey.data.cleared['signal:01'], true);
  assert.equal(journey.view, 'result');
  const acknowledged = journey.acknowledgeResult();
  assert.equal(acknowledged.ok, true);
  assert.equal(journey.data.pendingResult, null);
  assert.equal(journey.data.cleared['signal:01'], true, 'the letter is not handed out twice');
});

test('the upgrade is retryable and a repeated cold start keeps the progress',async()=>{
  const storage = storageWith({[PREVIEW_KEY]: fixture(fixtureNames.s04Collected)});
  const first = await openPreview(storage);
  assert.deepEqual(Object.keys(first.data.cleared), LEGACY_SIGNAL_PREVIEW_IDS);
  await first.enter('signal:05');
  first.action({type: 'place', id: 'A', x: 0, y: 12});
  const written = storage.getItem(PREVIEW_KEY);
  assert.equal(JSON.parse(written).ids.length, 22, 'the upgraded list is written back');
  const second = await openPreview(storage);
  assert.deepEqual(second.data.ids, IDS);
  assert.deepEqual(Object.keys(second.data.cleared), LEGACY_SIGNAL_PREVIEW_IDS);
  assert.equal(second.data.sessions['signal:05'] !== undefined, true, 'the new level keeps its board');
  assert.deepEqual(JSON.parse(storage.getItem(PREVIEW_KEY)).ids, IDS);
});

test('an unknown or damaged old save is kept and reported, never overwritten',async()=>{
  const cases = {
    broken: '{not json',
    wrongSchema: JSON.stringify({...JSON.parse(fixture(fixtureNames.afterExit)), schema: 99}),
    unknownScope: JSON.stringify({...JSON.parse(fixture(fixtureNames.afterExit)), scope: 'something-else'}),
    foreignIds: JSON.stringify({...JSON.parse(fixture(fixtureNames.afterExit)), ids: ['packing:01', 'packing:02']}),
    truncated: JSON.stringify({...JSON.parse(fixture(fixtureNames.afterExit)), sessions: {signal: 'not-a-save'}}),
  };
  for(const [name, raw] of Object.entries(cases)){
    const storage = storageWith({[PREVIEW_KEY]: raw});
    const journey = await openPreview(storage);
    assert.equal(journey.blocked, true, `${name} must block`);
    assert.match(journey.warning, /无法安全读取|未覆盖/);
    assert.equal(storage.getItem(PREVIEW_KEY), raw, `${name} keeps the original bytes`);
  }
});

test('without the upgrade hook the shared validation still rejects the old list',async()=>{
  const raw = fixture(fixtureNames.afterExit);
  const storage = storageWith({[PREVIEW_KEY]: raw});
  const journey = await openPlain(storage);
  assert.equal(journey.blocked, true, 'the plain slice keeps the exact-match rule');
  assert.equal(storage.getItem(PREVIEW_KEY), raw);
});

test('a failed write keeps the recoverable save and the retry path',async()=>{
  const raw = fixture(fixtureNames.inProgress);
  const map = new Map([[PREVIEW_KEY, raw]]);
  let failing = false;
  const storage = {getItem: key => map.get(key) ?? null, setItem: (key, value) => {
    if (failing && !key.endsWith('.guide')) throw Error('injected write failure');
    map.set(key, value);
  }};
  const journey = await openPreview(storage);
  assert.equal(journey.blocked, false);
  await journey.enter('signal:01');
  const confirmed = storage.getItem(PREVIEW_KEY);
  assert.notEqual(confirmed, raw, 'the confirmed save already carries the new level list');
  failing = true;
  const exit = journey.exit();
  assert.equal(exit.ok, true);
  assert.equal(journey.saveIssue?.kind, 'exit', 'the exit reports an unconfirmed save');
  assert.equal(storage.getItem(PREVIEW_KEY), confirmed, 'the confirmed bytes stay until a write is confirmed');
  failing = false;
  assert.equal(journey.retrySave(journey.saveIssue.id), true);
  assert.equal(JSON.parse(storage.getItem(PREVIEW_KEY)).ids.length, 22, 'the retry writes the upgraded list');
});

test('a save that cannot be read back keeps the confirmed bytes and reports the failure',async()=>{
  const raw = fixture(fixtureNames.inProgress);
  const map = new Map([[PREVIEW_KEY, raw]]);
  let unreadable = false;
  const storage = {getItem(key) {
    if (unreadable && key === PREVIEW_KEY) throw Error('readback');
    return map.get(key) ?? null;
  },
    setItem: (key, value) => map.set(key, value)};
  const journey = await openPreview(storage);
  assert.equal(journey.blocked, false);
  await journey.enter('signal:01');
  const confirmed = storage.getItem(PREVIEW_KEY);
  unreadable = true;
  const exit = journey.exit();
  assert.equal(exit.ok, true);
  assert.equal(journey.saveIssue?.kind, 'exit', 'the unconfirmed exit is reported');
  assert.equal(journey.saveIssue.status, 'unknown');
  assert.equal(map.get(PREVIEW_KEY), confirmed);
  assert.match(journey.warning, /保存尚未确认/);
  // The board stays in memory and the player may retry the save.
  assert.equal(journey.session.state.poses.E.x, 0);
  assert.equal(journey.saveIssue.kind, 'exit');
  unreadable = false;
  assert.equal(journey.retrySave(journey.saveIssue.id), true);
  assert.equal(JSON.parse(map.get(PREVIEW_KEY)).ids.length, 22, 'the retry confirms the save');
});

test('a new level saves and restores on a cold start',async()=>{
  const game = await loadGame('signal:05');
  const session = game.applyAction(game.createSession(), {type: 'place', id: 'E', x: 0, y: 15}).session;
  const data = {schema: 1, scope: 'phase-one-development-slice', ids: [...IDS],
    cleared: {'signal:01': true, 'signal:02': true, 'signal:03': true, 'signal:04': true},
    independent: {}, assisted: {}, sessions: {'signal:05': game.encode(session)},
    current: 'signal:05', pendingResult: null, view: 'play', importedFoundation: null};
  const storage = storageWith({[PREVIEW_KEY]: JSON.stringify(data)});
  const journey = await openPreview(storage);
  assert.equal(journey.blocked, false);
  const entered = await journey.enter('signal:05');
  assert.equal(entered.ok, true);
  assert.equal(journey.session.state.poses.E.x, 0);
  assert.equal(journey.session.state.poses.E.y, 15);
  journey.action({type: 'place', id: 'F', x: 0, y: 12});
  const reopened = await openPreview(storage);
  assert.equal(reopened.data.ids.length, 22);
  assert.equal(reopened.data.sessions['signal:05'] !== undefined, true);
  const again = await reopened.enter('signal:05');
  assert.equal(again.ok, true);
  assert.equal(reopened.session.state.poses.F.y, 12, 'the new board survives the cold start');
});
