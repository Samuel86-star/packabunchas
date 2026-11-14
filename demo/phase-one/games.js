import {phaseOneCatalog} from './catalog.js';

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const clone = value => structuredClone(value);
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const assert = (condition, message) => { if (!condition) throw Error(message); };
const ownKeys = (value, keys) => record(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
function freeze(value) {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
}

async function packing(id) {
  const [rules, {PRODUCTION_CAMPAIGN: catalog}, storage] = await Promise.all([
    import('../core.js'), import('../production-campaign.js'), import('./storage.js'),
  ]);
  const level = freeze(storage.slowPackingLevel(id, catalog));
  const createSession = () => ({state: rules.newAttempt(level), assisted: false});
  return {
    level, rules, createSession,
    valid: session => ownKeys(session, ['state', 'assisted']) && session.state.assisted === session.assisted && storage.validatePackingAttempt(level, session.state, catalog),
    complete: session => rules.complete(level, session.state.placements) && rules.validCabinState(level, session.state),
    applyAction(session, action) {
      const state = clone(session.state);
      let changed = false;
      if (action.type === 'move' || action.type === 'place') changed = rules.move(level, state, action.id, action.pose);
      if (action.type === 'return') changed = rules.move(level, state, action.id, null);
      if (action.type === 'rotate') changed = rules.rotate(level, state, action.id);
      if (action.type === 'turnCabin' && Number.isInteger(action.index)) changed = rules.turnCabin(level, state, action.index);
      if (action.type === 'holdCabin' && Number.isInteger(action.index)) changed = rules.holdCabin(level, state, action.index);
      // A linked hint is tied to an exact position. Board edits clear that hint,
      // while the attempt's assistance flag remains monotonic.
      if (changed && level.cabin) state.hint = null;
      return changed ? {session: {...session, state}} : {session, reason: 'invalid-or-unchanged-action'};
    },
    undoSession(session) {
      const state = clone(session.state);
      if (!rules.undo(state, level)) return session;
      if (level.cabin) state.hint = null;
      return {...session, state};
    },
  };
}

async function bridge(id) {
  const [{createBridge}, {getBridgeLevel}] = await Promise.all([import('./bridge.js'), import('./bridge-levels.js')]);
  const rules = createBridge(getBridgeLevel(id));
  return {level: rules.level, rules, createSession: rules.createSession, applyAction: rules.applyAction, undoSession: rules.undoSession,
    valid: rules.validSession, complete: session => rules.complete(session.state)};
}

async function signal(id,version) {
  const module = await import('./signal.js');
  const rules = module.createSignalGame(id,version);
  return {
    level: rules.level, rules, createSession: rules.createSession, undoSession: rules.undoSession,
    applyAction(session, action) {
      const result = rules.applyAction(session, action);
      return {session: equal(result.session, session) ? session : result.session, reason: result.message};
    },
    valid(session) {
      if (!ownKeys(session, ['state', 'history', 'moves', 'assisted', ...(Object.hasOwn(session, 'dropped') ? ['dropped'] : []),
        ...(Object.hasOwn(session, 'signalHint') ? ['signalHint'] : []),
        ...(Object.hasOwn(session, 'trayPage') ? ['trayPage'] : []),
        ...(Object.hasOwn(session, 'trayPageSize') ? ['trayPageSize'] : [])])) return false;
      try { module.encodeSignalSession(rules, session); return true; } catch { return false; }
    },
    complete: session => rules.complete(session.state),
  };
}

async function jigsaw(id) {
  const [rules, {JIGSAW_FIXTURES}] = await Promise.all([import('./jigsaw.js'), import('./jigsaw-levels.js')]);
  const level = JIGSAW_FIXTURES.find(item => item.id === id);
  assert(level, `Jigsaw configuration is not available: ${id}`);
  const applyAction = (session, action) => {
    const result = rules.reduce(level, session.state, action);
    return {session: result.state === session.state ? session : {...session, state: result.state}, reason: result.reason};
  };
  return {level, rules, createSession: () => ({state: rules.create(level), assisted: false}), applyAction,
    undoSession: session => applyAction(session, {type: 'undo'}).session,
    valid: session => ownKeys(session, ['state', 'assisted']) && rules.validateState(level, session.state),
    complete: session => rules.status(level, session.state).complete};
}

async function convoy(id) {
  const [rules, {getLevel}, shared] = await Promise.all([
    import('../starport-convoy/model.js'), import('../starport-convoy/levels.js'), import('../fusion-lab/session.js'),
  ]);
  const source = getLevel(Number(id.split(':')[1]));
  assert(source, `Convoy configuration is not available: ${id}`);
  const level = freeze(clone(source));
  const createState = () => ({tracks: rules.initialTracks(level), report: null});
  const validState = state => ownKeys(state, ['tracks', 'report']) && rules.validateTracks(level, state.tracks).ok &&
    (state.report === null || equal(state.report, rules.simulate(level, state.tracks)));
  return {
    level, rules, createSession: () => ({state: createState(), history: [], moves: 0, assisted: false}),
    valid: session => ownKeys(session, ['state', 'history', 'moves', 'assisted', ...(Object.hasOwn(session, 'dropped') ? ['dropped'] : [])]) &&
      validState(session.state) && Array.isArray(session.history) && session.history.length <= 200 && session.history.every(validState) &&
      Number.isSafeInteger(session.moves) && Number.isSafeInteger(session.dropped ?? 0) && (session.dropped ?? 0) >= 0 && session.moves === session.history.length + (session.dropped ?? 0),
    complete: session => session.state.report?.status === 'success' && rules.simulate(level, session.state.tracks).status === 'success',
    applyAction(session, action) {
      let state;
      if (action.type === 'stroke') {
        const result = rules.applyStroke(level, session.state.tracks, action.cells, {erase: action.erase ?? false});
        if (!result.ok) return {session, reason: result.reason};
        if (equal(result.tracks, session.state.tracks)) return {session, reason: 'unchanged'};
        state = {tracks: result.tracks, report: null};
      } else if (action.type === 'run') state = {...session.state, report: rules.simulate(level, session.state.tracks)};
      else if (action.type === 'edit') state = {...session.state, report: null};
      else return {session, reason: 'invalid-action'};
      if (equal(state, session.state)) return {session, reason: 'unchanged'};
      return {session: shared.commitSession(session, state, {limit: 200})};
    },
    undoSession: shared.undoSession,
  };
}

const loaders = {packing, bridge, signal, jigsaw, convoy};
const cache = new Map();
// Only the chosen kind imports its rules/data. A route entry alone is not
// evidence that a configuration has been made; candidate lookup still checks.
export async function loadGame(id,version) {
  const entry = phaseOneCatalog.get(id);
  assert(entry, `Unknown phase-one identity: ${id}`);
  const cacheKey=version===undefined?id:`${id}@${version}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);
  const loading = (async () => {
    const adapter = await loaders[entry.kind](id,version);
    const signature = JSON.stringify(adapter.level);
    const markAssisted = session => ({...session, assisted: true,
      ...(entry.kind === 'packing' ? {state: {...session.state, assisted: true}} : {})});
    const valid = session => {
      try { return record(session) && typeof session.assisted === 'boolean' && adapter.valid(session); }
      catch { return false; }
    };
    const game = {
      id, kind: entry.kind, level: adapter.level, rules: adapter.rules,
      createSession: adapter.createSession,
      applyAction(session, action) {
        assert(valid(session), 'Invalid session');
        if (!record(action)) return {session, reason: 'invalid-action'};
        if (action.type === 'assist') return session.assisted ? {session, reason: 'unchanged'} : {session: markAssisted(session)};
        if (action.type === 'reset') {
          const fresh = adapter.createSession();
          const initial = entry.kind === 'signal' && record(action.pan)
            ? adapter.applyAction(fresh,{type:'pan',dx:action.pan.dx,dy:action.pan.dy}).session : fresh;
          const next = session.assisted ? markAssisted(initial) : initial;
          if (entry.kind === 'signal' && session.signalHint) next.signalHint = session.signalHint;
          return equal(next, session) ? {session, reason: 'unchanged'} : {session: next};
        }
        const result = adapter.applyAction(session, action);
        assert(valid(result.session), 'Action produced invalid session');
        return result;
      },
      undoSession(session) {
        assert(valid(session), 'Invalid session');
        const next = adapter.undoSession(session);
        assert(valid(next), 'Undo produced invalid session');
        return next;
      },
      complete: session => valid(session) && adapter.complete(session),
      encode(session) {
        assert(valid(session), 'Invalid session');
        return JSON.stringify({schema: 1, adapterVersion: 1, id, kind: entry.kind, signature, session});
      },
      decode(raw) {
        const saved = JSON.parse(raw);
        assert(ownKeys(saved, ['schema', 'adapterVersion', 'id', 'kind', 'signature', 'session']) && saved.schema === 1 && saved.adapterVersion === 1 &&
          saved.id === id && saved.kind === entry.kind && saved.signature === signature && valid(saved.session), 'Incompatible or invalid game save');
        return saved.session;
      },
    };
    return Object.freeze(game);
  })();
  cache.set(cacheKey, loading);
  try { return await loading; } catch (error) { cache.delete(cacheKey); throw error; }
}

export async function loadSavedGame(id,raw) {
  const saved=JSON.parse(raw);
  const version=id.startsWith('signal:')?JSON.parse(saved.signature).levelVersion:undefined;
  if(id.startsWith('signal:'))assert(Number.isInteger(version),'Missing signal level version');
  const game=await loadGame(id,version);
  return {game,session:game.decode(raw)};
}
