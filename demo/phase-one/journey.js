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
export async function openJourney({storage, key = SLICE_SAVE_KEY, ids = DEFAULT_SLICE_IDS, clock = () => performance.now(), upgradeSave = null, quiet = false} = {}) {
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function' || typeof key !== 'string' || !key ||
      ['packabunchas.rescue.stage-a.v1', 'packabunchas-starport-convoy:1', 'packabunchas.phase-one.foundation.v1'].includes(key)) throw Error('Explicit isolated storage required');
  let data = freshSlice(ids), game = null, session = null;
  let warning = '', blocked = false, saveStatus = null, expected = null, pendingWrite = null, resultSaved = false, destroyed = false, entryRequest = 0;
  let signalSince = null, signalRequest = null;
  let saveTransition = null, saveSequence = 0, replayRecovery = null;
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
    if (quiet) {
      const damaged = expected;
      let secured = false;
      if (damaged !== null) {
        try {
          const baseKey = key + '.recovery';
          for (let slot = 1; slot <= 32 && !secured; slot++) {
            const recoveryKey = slot === 1 ? baseKey : `${baseKey}.${slot}`, existing = storage.getItem(recoveryKey);
            if (existing === damaged) { secured = true; break; }
            if (!absent(existing)) continue;
            storage.setItem(recoveryKey, damaged);
            // A failed or mismatched readback stops the whole recovery write path.
            secured = storage.getItem(recoveryKey) === damaged;
          }
        } catch { /* Without a verified backup, the damaged main key stays protected. */ }
      }
      expected = damaged;
      data = freshSlice(ids);
      game = null;
      session = null;
      blocked = !secured;
      saveStatus = null;
      warning = '';
    } else {
      blocked = true;
      saveStatus = 'protected';
      warning = '开发切片存档无法安全读取，原内容已保留，未覆盖。';
    }
  }

  function observeSave(encoded) {
    let actual;
    try {
      const raw = storage.getItem(key);
      actual = absent(raw) ? null : raw;
    } catch {
      return 'unknown';
    }
    if (actual !== encoded && actual !== expected && (pendingWrite === null || actual !== pendingWrite)) return 'protected';
    expected = actual;
    pendingWrite = null;
    return actual === encoded ? 'saved' : 'unsaved';
  }
  function recordSave(status) {
    if (status === 'protected') blocked = true;
    saveStatus = status === 'saved' ? null : status;
    warning = {
      protected: '存档已变化，原记录仍在。',
      unsaved: '这次还没存好。',
      unknown: '保存尚未确认。',
    }[status] ?? '';
    return status === 'saved';
  }
  function persist(encoded) {
    if (blocked || destroyed) return false;
    const before = observeSave(encoded);
    if (before === 'unknown') return recordSave(observeSave(encoded));
    if (before !== 'unsaved') return recordSave(before);
    pendingWrite = encoded;
    try {
      storage.setItem(key, encoded);
    } catch {
      return recordSave(observeSave(encoded));
    }
    const after = observeSave(encoded);
    return recordSave(after === 'unknown' || after === 'unsaved' ? observeSave(encoded) : after);
  }
  function save() {
    if (saveTransition) return false;
    const saved = persist(JSON.stringify(data));
    if (!saved && !quiet) return false;
    resultSaved = data.pendingResult !== null;
    return saved;
  }
  function finishTransition(transition) {
    if (saveTransition !== transition) return false;
    data = transition.snapshot;
    session = transition.session;
    resultSaved = data.pendingResult !== null;
    saveTransition = null;
    if (transition.kind === 'hint') cancelSignalHint();
    return true;
  }
  function confirmTransition(transition) {
    return saveTransition === transition && persist(transition.encoded) && finishTransition(transition);
  }
  function saveAs(kind, snapshot = data, nextSession = session, previous = null) {
    const transition = {id: ++saveSequence, kind, snapshot, encoded: JSON.stringify(snapshot), session:nextSession, previous};
    saveTransition = transition;
    const saved = confirmTransition(transition);
    // Quiet hosts finish the same state transition in memory. Protected bytes
    // still stop later writes; they never become a player-facing recovery flow.
    if (!saved && quiet && saveTransition === transition) finishTransition(transition);
    return saved;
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
  const playingSignal = () => !destroyed && (!blocked || quiet) && data.view === 'play' && game?.kind === 'signal' && !data.pendingResult && !saveTransition;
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
  function saveHint(kind, next) {
    const snapshot = {...data, sessions:{...data.sessions, [game.id]:game.encode(next)},
      assisted:next.assisted ? {...data.assisted, [game.id]:true} : data.assisted};
    return saveAs(kind, snapshot, next);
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
    return {ok:true,saved:resetFrom ? saveAs('reset',data,session,resetFrom) : save()};
  }
  return {
    get data() { return clone(data); },
    get currentGame() { return game; },
    get session() { return session ? clone(session) : null; },
    get warning() { return warning; },
    get blocked() { return blocked; },
    get saveStatus() { return saveStatus; },
    get saveIssue() { return saveTransition ? {id:saveTransition.id,kind:saveTransition.kind,status:saveStatus} : null; },
    get replayAvailable() { return !!replayRecovery && data.view === 'play' && game?.id === replayRecovery.id && !data.pendingResult; },
    get view() { return data.pendingResult && !resultSaved && game?.kind !== 'signal' ? 'play' : data.view; },
    async enter(id) {
      if (destroyed) return unavailable('destroyed');
      if (blocked && !quiet) return unavailable('save-protected');
      if (data.pendingResult) return unavailable('result-pending');
      if (saveTransition) return unavailable('save-pending');
      if (!isSliceUnlocked(data, id)) return unavailable('locked-or-outside-slice');
      const request = ++entryRequest;
      const raw = data.sessions[id];
      let nextGame, next;
      try {
        if(raw)({game:nextGame,session:next}=await loadSavedGame(id,raw));
        else {nextGame=await loadGame(id);next=nextGame.createSession();}
      }
      catch { return unavailable('configuration-unavailable'); }
      if (destroyed || request !== entryRequest) return unavailable('superseded-entry');
      if (data.pendingResult) return unavailable('result-pending');
      if (saveTransition || (blocked && !quiet)) return unavailable('save-pending');
      const completed = nextGame.complete(next);
      if (completed) next = nextGame.kind === 'signal'
        ? nextGame.applyAction(next,{type:'reset'}).session : nextGame.createSession();
      if (data.assisted[id]) next = nextGame.applyAction(next, {type: 'assist'}).session;
      pauseSignalHint();
      game = nextGame;
      data.current = id;
      data.view = 'play';
      return {...commit(next),resumed:!!raw&&!completed};
    },
    action(action) {
      if (destroyed || data.view !== 'play' || !game || data.pendingResult) return unavailable(data.pendingResult ? 'result-pending' : 'not-playing');
      if (saveTransition || (blocked && !quiet) || action?.type === 'reset' && warning && !quiet) return unavailable('save-pending');
      const result = game.applyAction(session, action);
      if (result.session === session) return unavailable(result.reason ?? 'unchanged');
      if (action.type === 'reset') replayRecovery = {id:game.id, session:clone(session)};
      else if (['place', 'rotate', 'return'].includes(action.type)) replayRecovery = null;
      const resetFrom=action.type==='reset'?{data:clone(data),session}:null;
      return {...commit(trackSignal(result.session, action.type),resetFrom), ...(result.reason ? {reason: result.reason} : {})};
    },
    undo() {
      if (destroyed || data.view !== 'play' || !game || data.pendingResult) return unavailable(data.pendingResult ? 'result-pending' : 'not-playing');
      const next = game.undoSession(session);
      if (next === session) return unavailable('no-history');
      if (saveTransition || (blocked && !quiet)) return unavailable('save-pending');
      replayRecovery = null;
      return commit(trackSignal(next, 'undo'));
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
        saveHint('hint-notice',{...session,signalHint:{...progress,notified:true}});
      if (saveTransition?.kind === 'hint-notice' && saveStatus === 'unsaved') saveTransition = null;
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
      const saved = saveHint('hint',{...session,assisted:true,signalHint:{...progress,receipt}});
      if (!saved && !quiet) return {status:'save-failed'};
      return step(receipt);
    },
    restoreReplay() {
      if (destroyed || !replayRecovery || data.view !== 'play' || !game || data.pendingResult) return false;
      if (saveTransition || (blocked && !quiet) || game.id !== replayRecovery.id) return false;
      const restored = clone(replayRecovery.session);
      restored.assisted = restored.assisted || session.assisted;
      if (session.signalHint || restored.signalHint) restored.signalHint = session.signalHint ?? restored.signalHint;
      replayRecovery = null;
      const snapshot = {...data, sessions:{...data.sessions, [game.id]:game.encode(restored)},
        assisted:restored.assisted ? {...data.assisted, [game.id]:true} : data.assisted};
      saveAs('restore-replay', snapshot, restored);
      return true;
    },
    exit() {
      if (destroyed) return unavailable('destroyed');
      if (data.pendingResult) return unavailable('result-pending');
      if (saveTransition || (blocked && !quiet)) return unavailable('save-pending');
      ++entryRequest;
      pauseSignalHint();
      return {ok:true,saved:saveAs('exit',{...data,view:'route'})};
    },
    acknowledgeResult() {
      if (destroyed || !data.pendingResult) return unavailable('no-result');
      if (!resultSaved) return unavailable('result-not-saved');
      if (saveTransition || (blocked && !quiet)) return unavailable('save-pending');
      return {ok:true,saved:saveAs('acknowledge',{...data,pendingResult:null,view:'route'})};
    },
    retrySave(id) {
      if (id !== undefined && (saveTransition?.id ?? null) !== id) return false;
      return saveTransition ? confirmTransition(saveTransition) : save();
    },
    continueAfterFailedExit(id) {
      if (!saveTransition || saveTransition.id !== id || saveTransition.kind !== 'exit' || destroyed || blocked) return false;
      const status = observeSave(saveTransition.encoded);
      recordSave(status);
      if (status === 'unknown' || status === 'protected') return false;
      saveTransition = null;
      save();
      return true;
    },
    continueAfterFailedHint(id) {
      const transition = saveTransition;
      if (!transition || transition.id !== id || transition.kind !== 'hint' || saveStatus !== 'unsaved' || destroyed || blocked) return false;
      const status = observeSave(transition.encoded);
      recordSave(status);
      if (status === 'saved') finishTransition(transition);
      if (status !== 'unsaved') return false;
      saveTransition = null;
      saveStatus = null;
      warning = '';
      cancelSignalHint();
      return true;
    },
    restoreBeforeFailedReset(id) {
      if (!saveTransition || saveTransition.id !== id || saveTransition.kind !== 'reset' || destroyed || blocked) return false;
      const previous=saveTransition.previous;
      return saveAs('restore-reset',previous.data,previous.session);
    },
    suspend() { ++entryRequest; pauseSignalHint(); return save(); },
    destroy() { ++entryRequest; pauseSignalHint(); const saved = save(); destroyed = true; return saved; },
  };
}
