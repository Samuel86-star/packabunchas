import {phaseOneCatalog} from './catalog.js';
import {loadGame,loadSavedGame} from './games.js';

export const SLICE_SAVE_KEY = 'packabunchas.phase-one.slice.v1';
export const DEFAULT_SLICE_IDS = Object.freeze(['packing:01', 'jigsaw:01', 'convoy:01', 'bridge:01', 'signal:01']);
// The star-signal preview used to ship only these four levels. Older previews
// saved exactly this list, so the upgrade recognises nothing else.
export const LEGACY_SIGNAL_PREVIEW_IDS = Object.freeze(['signal:01', 'signal:02', 'signal:03', 'signal:04']);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const assert = (condition, message) => { if (!condition) throw Error(message); };
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ownKeys = (value, keys) => record(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));

export function validateSliceIds(ids) {
  assert(Array.isArray(ids) && ids.length > 0 && ids.length <= 150 && new Set(ids).size === ids.length && ids.every(id => phaseOneCatalog.get(id)), 'Invalid development slice identities');
  return [...ids];
}
export function freshSlice(ids = DEFAULT_SLICE_IDS) {
  return {schema: 1, scope: 'phase-one-development-slice', ids: validateSliceIds(ids), cleared: {}, independent: {}, assisted: {},
    sessions: {}, current: null, pendingResult: null, view: 'route', importedFoundation: null};
}
export function isSliceUnlocked(data, id) {
  return data.ids.includes(id) && (data.cleared[id] === true || data.ids.find(next => data.cleared[next] !== true) === id);
}

// Targeted upgrade for the standalone star-signal preview only. The old
// four-level save keeps every progress field and simply gains the new levels;
// nothing else is recognised, and the caller still has to pass the result
// through the full save validation.
export function upgradeSignalPreviewSave(value, ids) {
  if (!record(value) || !Array.isArray(value.ids)) return null;
  const legacy = LEGACY_SIGNAL_PREVIEW_IDS;
  if (value.ids.length !== legacy.length) return null;
  if (!value.ids.every((id, index) => id === legacy[index])) return null;
  if (!Array.isArray(ids) || ids.length < legacy.length) return null;
  if (!ids.slice(0, legacy.length).every((id, index) => id === legacy[index])) return null;
  if (!ids.every(id => phaseOneCatalog.get(id))) return null;
  return {...value, ids: [...ids]};
}

export async function validateSliceSave(value, ids = DEFAULT_SLICE_IDS) {
  assert(ownKeys(value, ['schema', 'scope', 'ids', 'cleared', 'independent', 'assisted', 'sessions', 'current', 'pendingResult', 'view', 'importedFoundation']) &&
    value.schema === 1 && value.scope === 'phase-one-development-slice' && equal(value.ids, validateSliceIds(ids)), 'Incompatible slice save or route');
  const data = structuredClone(value);
  for (const field of ['cleared', 'independent', 'assisted']) {
    assert(record(data[field]) && Object.entries(data[field]).every(([id, enabled]) => ids.includes(id) && enabled === true), 'Invalid slice progress');
  }
  assert(Object.keys(data.independent).every(id => data.cleared[id]), 'Independent record without completion');
  assert(record(data.sessions) && Object.keys(data.sessions).every(id => ids.includes(id) && isSliceUnlocked(data, id)), 'Unknown or locked saved game');
  const sessions = new Map();
  for (const [id, raw] of Object.entries(data.sessions)) {
    assert(typeof raw === 'string', 'Game save must be text');
    const {game,session}=await loadSavedGame(id,raw);
    assert(session.assisted === (data.assisted[id] === true), 'Assistance ledger mismatch');
    sessions.set(id, {game, session});
  }
  assert(['route', 'play', 'result'].includes(data.view), 'Invalid slice view');
  assert(data.current === null || sessions.has(data.current), 'Current game has no session');
  if (data.view !== 'route') assert(data.current !== null, 'Active view has no game');
  if (data.pendingResult !== null) {
    const p = data.pendingResult, active = sessions.get(data.current);
    assert(ownKeys(p, ['id', 'first', 'independent']) && p.id === data.current && data.cleared[p.id] === true &&
      typeof p.first === 'boolean' && typeof p.independent === 'boolean' && data.view === 'result' && active?.game.complete(active.session) &&
      p.independent === !active.session.assisted && (!p.independent || data.independent[p.id]), 'Invalid result checkpoint');
  } else {
    assert(data.view !== 'result', 'Result view has no checkpoint');
    if (data.view === 'play') {
      const active = sessions.get(data.current);
      assert(!active.game.complete(active.session), 'Completed play session has no checkpoint');
    }
  }
  if (data.importedFoundation !== null) {
    const source = data.importedFoundation;
    assert(ownKeys(source, ['kind', 'mappedIds', 'resumedId', 'data']) && source.kind === 'packing-source-only' &&
      Array.isArray(source.mappedIds) && source.mappedIds.every(id => ids.includes(id) && id.startsWith('packing:')) &&
      (source.resumedId === null || source.mappedIds.includes(source.resumedId)), 'Invalid source archive');
    const [{migratePackingSave}, {PRODUCTION_CAMPAIGN}] = await Promise.all([import('./storage.js'), import('../production-campaign.js')]);
    const foundation = migratePackingSave(source.data?.legacy?.raw, PRODUCTION_CAMPAIGN);
    assert(equal(foundation, source.data), 'Changed foundation archive');
    assert(equal(source.mappedIds, ids.filter(id => id.startsWith('packing:') && (foundation.cleared[id] || source.resumedId === id))), 'Invalid import mapping');
    assert(source.mappedIds.every(id => !foundation.cleared[id] || data.cleared[id]), 'Imported completion was removed');
    if (source.resumedId) assert(foundation.current?.id === source.resumedId && !foundation.current.complete, 'Invalid imported continuation');
  }
  return {data, sessions};
}

// Explicit PURE import: caller supplies legacy bytes, then may write this value
// to an isolated slice key. Neither the legacy key nor foundation key is read.
// Out-of-slice continuations and old pending results remain in the full archive;
// they are not advertised as resumable or replayed as new slice rewards.
export async function importLegacySlice(raw, {ids = DEFAULT_SLICE_IDS} = {}) {
  const [{migratePackingSave}, {PRODUCTION_CAMPAIGN}] = await Promise.all([import('./storage.js'), import('../production-campaign.js')]);
  const foundation = migratePackingSave(raw, PRODUCTION_CAMPAIGN), data = freshSlice(ids);
  for (const id of data.ids.filter(id => id.startsWith('packing:'))) {
    if (foundation.cleared[id]) data.cleared[id] = true;
    if (foundation.independent[id]) data.independent[id] = true;
    if (Object.keys(foundation.hintUsed).some(key => key.startsWith(`${id}@`) && foundation.hintUsed[key])) data.assisted[id] = true;
  }
  let resumedId = null;
  const current = foundation.current;
  if (current && !current.complete && data.ids.includes(current.id) && isSliceUnlocked(data, current.id)) {
    const game = await loadGame(current.id);
    let session = {state: structuredClone(current.attempt), assisted: current.attempt.assisted};
    if (session.assisted || data.assisted[current.id]) {
      session = game.applyAction(session, {type: 'assist'}).session;
      data.assisted[current.id] = true;
    }
    data.sessions[current.id] = game.encode(session);
    data.current = resumedId = current.id;
    data.view = 'play';
  }
  data.importedFoundation = {kind: 'packing-source-only', mappedIds: data.ids.filter(id => id.startsWith('packing:') && (foundation.cleared[id] || resumedId === id)), resumedId, data: foundation};
  return (await validateSliceSave(data, data.ids)).data;
}
