import {loadGame,loadSavedGame} from './games.js';
import {DEFAULT_SLICE_IDS, SLICE_SAVE_KEY, freshSlice, isSliceUnlocked, validateSliceSave} from './journey-storage.js';
export {DEFAULT_SLICE_IDS, SLICE_SAVE_KEY, isSliceUnlocked, importLegacySlice} from './journey-storage.js';

const clone = value => structuredClone(value);
const absent = value => value === null || value === undefined;

// A stored save normally has to match the entry list exactly. When the caller
// names a targeted upgrade, an upgrade that still has to pass the same full
// validation may stand in for the original bytes.
async function restoreSlice(value, ids, upgradeSave) {
  try {
    return await validateSliceSave(value, ids);
  } catch (error) {
    if (typeof upgradeSave !== 'function') throw error;
    const upgraded = await upgradeSave(value, ids);
    if (!upgraded) throw error;
    return await validateSliceSave(upgraded, ids);
  }
}

// A deliberately separate five-kind development slice, not the 150-level main
// route. Storage is caller-owned and synchronous (localStorage-shaped).
export async function openJourney({storage, key = SLICE_SAVE_KEY, ids = DEFAULT_SLICE_IDS, clock = () => performance.now(), upgradeSave = null} = {}) {
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function' || typeof key !== 'string' || !key ||
      ['packabunchas.rescue.stage-a.v1', 'packabunchas-starport-convoy:1', 'packabunchas.phase-one.foundation.v1'].includes(key)) throw Error('Explicit isolated storage required');
  let data = freshSlice(ids), game = null, session = null;
  let warning = '', blocked = false, expected = null, pendingWrite = null, resultSaved = false, destroyed = false, entryRequest = 0;
  let signalSince = null, signalRequest = null;
  let saveTransition = null, saveSequence = 0;
  try {
    const raw = storage.getItem(key);
    expected = absent(raw) ? null : raw;
    if (expected !== null) {
      const restored = await restoreSlice(JSON.parse(raw), ids, upgradeSave);
      data = restored.data;
      const active = restored.sessions.get(data.current);
      if (active) ({game, session} = active);
      resultSaved = data.pendingResult !== null;
    }
  } catch {
    blocked = true;
    warning = '开发切片存档无法安全读取，原内容已保留，未覆盖。';
  }

  function persist(snapshot, {confirmExisting = false} = {}) {
    if (blocked || destroyed) return false;
    const encoded = JSON.stringify(snapshot);
    try {
      const raw = storage.getItem(key), actual = absent(raw) ? null : raw;
      if (actual !== expected && actual !== pendingWrite) {
        blocked = true;
        warning = '开发切片已被另一会话修改；未覆盖，当前内存局面保留。';
        return false;
      }
      // Readback can fail after a write. A later read of those exact bytes
      // confirms ownership even when the next write also fails.
      expected = actual;
      if (!confirmExisting || actual !== encoded) {
        pendingWrite = encoded;
        storage.setItem(key, encoded);
        if (storage.getItem(key) !== encoded) throw Error('Save readback failed');
      }
      expected = encoded;
      pendingWrite = null;
      warning = '';
      return true;
    } catch {
      warning = '保存尚未确认，当前局面仍在内存中；请重试保存。';
      return false;
    }
  }
  function save() {
    if (saveTransition || !persist(data)) return false;
    resultSaved = data.pendingResult !== null;
    return true;
  }
  function confirmTransition(transition) {
    if (saveTransition !== transition || !persist(transition.snapshot)) return false;
    if (saveTransition !== transition) return false;
    data = transition.snapshot;
    resultSaved = data.pendingResult !== null;
    saveTransition = null;
    return true;
  }
  function saveAs(kind, snapshot = data, previous = null) {
    const transition = {id: ++saveSequence, kind, snapshot, previous};
    saveTransition = transition;
    return confirmTransition(transition);
  }
  const unavailable = reason => ({ok: false, reason});
  function cancelSignalHint() {
    signalRequest?.controller.abort();
    signalRequest = null;
  }
  function pauseSignalHint() {
    signalSince = null;
    cancelSignalHint();
  }
  function trackSignal(next, type) {
    if (game.kind !== 'signal') return next;
    const rules = game.rules;
    if (rules.hintPositionKey(session.state) !== rules.hintPositionKey(next.state)) cancelSignalHint();
    if (type === 'reset') pauseSignalHint();
    if (data.cleared[game.id]) return next;
    const now = clock();
    const tracked = rules.trackHint(session, next, type, signalSince === null ? 0 : now - signalSince);
    if (tracked.edited) signalSince = now;
    return tracked.session;
  }
  const playingSignal = () => !destroyed && data.view === 'play' && game?.kind === 'signal' && !data.pendingResult && !saveTransition;
  function signalStatus() {
    if (!playingSignal()) return {status:'relation'};
    const {state,signalHint} = session;
    const rules = game.rules;
    const receipt = signalHint?.receipt;
    if (receipt) {
      const status = rules.hintReceiptStatus(state, receipt);
      if (status === 'done') return {status, canRead:rules.inspect(state).ok};
      if (rules.inspect(state).ok) return {status:'read'};
      return {status};
    }
    if (rules.inspect(state).ok) return {status:'read'};
    return {status:!data.cleared[game.id] && rules.canPrepareHint(session) ? 'eligible' : 'relation'};
  }
  function saveHint(next) {
    const previousData = data, previousSession = session;
    data = {...data, sessions:{...data.sessions, [game.id]:game.encode(next)},
      assisted:next.assisted ? {...data.assisted, [game.id]:true} : data.assisted};
    session = next;
    if (save()) return true;
    data = previousData;
    session = previousSession;
    return false;
  }
  const step = receipt => ({status:'step', id:receipt.action.id, text:game.rules.hintStepText(receipt),
    preview:receipt.action.type === 'place' ? {id:receipt.action.id, ...receipt.after.pose} : null});
  function commit(next, resetFrom = null) {
    session = next;
    if (session.assisted) data.assisted[game.id] = true;
    data.sessions[game.id] = game.encode(session);
    if (game.complete(session)) {
      const first = data.cleared[game.id] !== true;
      data.cleared[game.id] = true;
      if (!session.assisted) data.independent[game.id] = true;
      data.pendingResult = {id: game.id, first, independent: !session.assisted};
      data.view = 'result';
      resultSaved = false;
      return {ok:true,saved:saveAs('result')};
    }
    return {ok:true,saved:resetFrom ? saveAs('reset',data,resetFrom) : save()};
  }
  return {
    get data() { return clone(data); },
    get currentGame() { return game; },
    get session() { return session ? clone(session) : null; },
    get warning() { return warning; },
    get blocked() { return blocked; },
    get saveIssue() { return saveTransition ? {id:saveTransition.id,kind:saveTransition.kind} : null; },
    get view() { return data.pendingResult && !resultSaved && game?.kind !== 'signal' ? 'play' : data.view; },
    async enter(id) {
      if (destroyed) return unavailable('destroyed');
      if (data.pendingResult) return unavailable('result-pending');
      if (saveTransition) return unavailable('save-pending');
      if (!isSliceUnlocked(data, id)) return unavailable('locked-or-outside-slice');
      const request = ++entryRequest;
      let nextGame, next;
      try {
        const raw=data.sessions[id];
        if(raw)({game:nextGame,session:next}=await loadSavedGame(id,raw));
        else {nextGame=await loadGame(id);next=nextGame.createSession();}
      }
      catch { return unavailable('configuration-unavailable'); }
      if (destroyed || request !== entryRequest) return unavailable('superseded-entry');
      if (data.pendingResult) return unavailable('result-pending');
      if (saveTransition) return unavailable('save-pending');
      if (nextGame.complete(next)) next = nextGame.kind === 'signal'
        ? nextGame.applyAction(next,{type:'reset'}).session : nextGame.createSession();
      if (data.assisted[id]) next = nextGame.applyAction(next, {type: 'assist'}).session;
      pauseSignalHint();
      game = nextGame;
      data.current = id;
      data.view = 'play';
      return commit(next);
    },
    action(action) {
      if (destroyed || data.view !== 'play' || !game || data.pendingResult) return unavailable(data.pendingResult ? 'result-pending' : 'not-playing');
      if (saveTransition || action?.type === 'reset' && warning) return unavailable('save-pending');
      const result = game.applyAction(session, action);
      if (result.session === session) return unavailable(result.reason ?? 'unchanged');
      const resetFrom=action.type==='reset'?{data:clone(data),session}:null;
      return {...commit(trackSignal(result.session, action.type),resetFrom), ...(result.reason ? {reason: result.reason} : {})};
    },
    undo() {
      if (destroyed || data.view !== 'play' || !game || data.pendingResult) return unavailable(data.pendingResult ? 'result-pending' : 'not-playing');
      const next = game.undoSession(session);
      if (next === session) return unavailable('no-history');
      return saveTransition ? unavailable('save-pending') : commit(trackSignal(next, 'undo'));
    },
    signalHintStatus: signalStatus,
    cancelSignalHint,
    pauseSignalHint,
    async prepareSignalHint() {
      const current = signalStatus();
      if (current.status !== 'eligible') return current;
      cancelSignalHint();
      const rules = game.rules, controller = new AbortController();
      const request = {controller, key:rules.hintPositionKey(session.state), receipt:null};
      signalRequest = request;
      let result;
      try { result = await rules.findHint(session.state,{signal:controller.signal}); }
      catch { result = {status:'relation'}; }
      if (signalRequest !== request || !playingSignal() || rules.hintPositionKey(session.state) !== request.key) return {status:'stale'};
      if (result.status !== 'available') return {status:result.status};
      request.receipt = result.receipt;
      const progress = session.signalHint;
      const notify = rules.hasHintPity(progress) && !progress.notified &&
        saveHint({...session,signalHint:{...progress,notified:true}});
      return {status:'available',notify};
    },
    revealSignalHint() {
      const current = signalStatus();
      if (current.status === 'replay') return step(session.signalHint.receipt);
      if (current.status !== 'eligible') return current;
      const rules = game.rules, request = signalRequest;
      if (!request?.receipt || rules.hintPositionKey(session.state) !== request.key) return {status:'relation'};
      const receipt = request.receipt;
      const progress = session.signalHint ?? {layouts:[],failures:[],activeMs:0,notified:false};
      if (!saveHint({...session,assisted:true,signalHint:{...progress,receipt}})) return {status:'save-failed'};
      cancelSignalHint();
      return step(receipt);
    },
    exit() {
      if (destroyed) return unavailable('destroyed');
      if (data.pendingResult) return unavailable('result-pending');
      if (saveTransition) return unavailable('save-pending');
      ++entryRequest;
      pauseSignalHint();
      return {ok:true,saved:saveAs('exit',{...data,view:'route'})};
    },
    acknowledgeResult() {
      if (destroyed || !data.pendingResult) return unavailable('no-result');
      if (!resultSaved) return unavailable('result-not-saved');
      if (saveTransition) return unavailable('save-pending');
      return {ok:true,saved:saveAs('acknowledge',{...data,pendingResult:null,view:'route'})};
    },
    retrySave(id) {
      if (id !== undefined && (saveTransition?.id ?? null) !== id) return false;
      return saveTransition ? confirmTransition(saveTransition) : save();
    },
    continueAfterFailedExit(id) {
      if (!saveTransition || saveTransition.id !== id || saveTransition.kind !== 'exit' || destroyed) return false;
      saveTransition = null;
      save();
      return true;
    },
    restoreBeforeFailedReset(id) {
      if (!saveTransition || saveTransition.id !== id || saveTransition.kind !== 'reset' || destroyed) return false;
      const previous=saveTransition.previous;
      if (!persist(previous.data,{confirmExisting:true})) return false;
      data=previous.data;
      session=previous.session;
      saveTransition=null;
      return true;
    },
    suspend() { ++entryRequest; pauseSignalHint(); return save(); },
    destroy() { ++entryRequest; pauseSignalHint(); const saved = save(); destroyed = true; return saved; },
  };
}
