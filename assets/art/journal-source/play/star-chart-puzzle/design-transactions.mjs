/** Deterministic planning transactions. No storage, sharing, advertising or runtime IO. */
const clone = value => structuredClone(value);

export function boardKey(puzzle, state) {
  const placed = [...state.placed].sort().join(',');
  // Turns are listed by piece id so a reordered piece array cannot change the identity of a board.
  const turns = [...puzzle.pieces].sort((a, b) => a.id.localeCompare(b.id)).map(piece => `${piece.id}:${state.turns[piece.id]}`).join(',');
  return `${puzzle.version}:${puzzle.id}|placed:${placed}|turns:${turns}`;
}

export function hintKey(puzzle, state, targetId) {
  return `${boardKey(puzzle, state)}|step:${targetId}`;
}

/** The target piece of a hint key. A rewarded entitlement may only follow its own target. */
export function hintTarget(key) {
  if (typeof key !== 'string') return null;
  const index = key.lastIndexOf('|step:');
  return index < 0 ? null : key.slice(index + '|step:'.length);
}

/** The level a hint key belongs to, or null when the key is malformed. */
export function hintLevel(key) {
  if (typeof key !== 'string') return null;
  const match = /^([^:]+):([^|]+)\|/.exec(key);
  return match ? match[2] : null;
}

/** A key is usable only when it is well formed and belongs to the ledger's level. */
function validKey(ledger, key) {
  if (typeof key !== 'string' || !key) return false;
  if (!hintTarget(key) || !hintLevel(key)) return false;
  return hintLevel(key) === ledger.levelId;
}

export function initialHintLedger(levelId) {
  return { levelId, revealedKeys: [], revealedTargets: [], revealedAliases: {}, pending: null, pendingByTarget: {} };
}

/** The entitlement that belongs to one hint key, if any. */
export function pendingForKey(ledger, key) {
  if (!key) return null;
  return Object.values(ledger.pendingByTarget ?? {}).find(entry => entry.key === key) ?? null;
}

function isRevealed(ledger, key) {
  return ledger.revealedKeys.includes(key) || Object.hasOwn(ledger.revealedAliases, key);
}

function placedPart(key) {
  return key.split('|turns:')[0];
}

export function hintRequirement(ledger, key) {
  // A malformed or foreign key is not a step at all, so it can never look like a free one.
  if (!validKey(ledger, key)) return 'unavailable';
  if (isRevealed(ledger, key) || pendingForKey(ledger, key)) return 'review';
  if (ledger.revealedKeys.length === 0) return 'free';
  return ledger.revealedKeys.length === 1 ? 'share' : 'ad';
}

const GATE_RANK = { free: 0, review: 0, share: 1, ad: 2 };

export function applyHintEvent(ledger, event) {
  const next = clone(ledger), key = event.key;
  switch (event.type) {
    case 'reward': {
      if (!validKey(next, key)) break;
      const required = hintRequirement(next, key);
      // A reward only unlocks the gate this step actually requires; a weaker gate never buys a stronger step.
      if (!['share', 'ad'].includes(event.gate)) break;
      if (['free', 'review'].includes(required)) break;
      if (GATE_RANK[event.gate] < GATE_RANK[required]) break;
      const target = hintTarget(key);
      // One entitlement per target; a new reward never discards a pending one.
      if (next.pendingByTarget[target]) break;
      next.pendingByTarget[target] = { key, gate: event.gate };
      next.pending = next.pendingByTarget[target];
      break;
    }
    case 'review-after-reward': {
      if (!next.pending || !validKey(next, key)) break;
      // Re-validation may only move the entitlement to the same target on a changed board.
      const target = hintTarget(key), pendingTarget = hintTarget(next.pending.key);
      if (!target || !pendingTarget || target !== pendingTarget) break;
      if (isRevealed(next, key)) break;
      if (GATE_RANK[hintRequirement(next, key)] > GATE_RANK[next.pending.gate]) break;
      next.pendingByTarget[target] = { key, gate: next.pending.gate };
      next.pending = next.pendingByTarget[target];
      break;
    }
    case 'rotate-revealed': {
      // Only a same-target rotation on the same placed set inherits the existing entitlement.
      const previousKey = event.previousKey;
      if (!validKey(next, key) || !validKey(next, previousKey)) break;
      if (hintTarget(key) !== hintTarget(previousKey)) break;
      if (placedPart(key) !== placedPart(previousKey) || key === previousKey) break;
      if (!isRevealed(next, previousKey) || isRevealed(next, key)) break;
      next.revealedAliases[key] = previousKey;
      break;
    }
    case 'reveal': {
      if (!validKey(next, key)) break;
      const target = hintTarget(key);
      if (isRevealed(next, key)) {
        if (next.pendingByTarget[target]) {
          delete next.pendingByTarget[target];
          next.pending = Object.values(next.pendingByTarget)[0] ?? null;
        }
        break;
      }
      if (!['free', 'review'].includes(hintRequirement(next, key))) break;
      next.revealedKeys.push(key);
      if (!next.revealedTargets.includes(target)) next.revealedTargets.push(target);
      if (next.pendingByTarget[target]) {
        delete next.pendingByTarget[target];
        next.pending = Object.values(next.pendingByTarget)[0] ?? null;
      }
      break;
    }
    // Requests, browsing, cancellation, host failure and lifecycle events never count a reveal.
    default: break;
  }
  return next;
}

export function initialSessionFlow() {
  return {
    attemptId: 0, board: 'initial', previous: null, restartConfirm: false,
    phase: 'playing', completionVisible: false, saveStatus: 'saved', resultStatus: 'none',
    unlocked: false, registrationCount: 0, registeredCompletions: [], completionId: null,
    lastConfirmed: { attemptId: 0, board: 'initial' }, rawArchive: null, exit: null,
  };
}

export function applySessionEvent(flow, event) {
  const next = clone(flow);
  switch (event.type) {
    case 'edit':
      // The current board is not a confirmed board; only a confirmed write advances the recovery point.
      next.board = event.board;
      next.phase = 'playing'; next.completionVisible = false;
      next.saveStatus = 'pending'; next.resultStatus = 'none'; next.exit = null;
      next.completionId = null;
      break;
    case 'restart-request': next.restartConfirm = true; break;
    case 'restart-cancel': next.restartConfirm = false; break;
    case 'restart-confirm':
      if (!next.restartConfirm) break;
      next.previous = { attemptId: next.attemptId, board: next.board, lastConfirmed: clone(next.lastConfirmed) };
      next.attemptId++;
      next.board = 'initial'; next.restartConfirm = false; next.phase = 'playing';
      next.completionVisible = false; next.saveStatus = 'pending'; next.resultStatus = 'none'; next.exit = null;
      next.completionId = null;
      break;
    case 'restore-old':
      if (next.previous) {
        const previous = next.previous;
        next.attemptId = previous.attemptId; next.board = previous.board;
        next.lastConfirmed = previous.lastConfirmed; next.previous = null;
        next.phase = 'playing'; next.completionVisible = false; next.saveStatus = 'pending';
        next.resultStatus = 'none'; next.exit = null; next.completionId = null;
      }
      break;
    case 'complete':
      next.board = event.board; next.phase = 'complete'; next.completionVisible = true;
      next.saveStatus = 'pending'; next.resultStatus = 'pending'; next.exit = null;
      // A completion identity binds the receipt to this attempt and this finished board.
      next.completionId = event.completionId ?? `${next.attemptId}:${event.board}`;
      break;
    case 'save-failed':
      next.saveStatus = 'failed';
      // A confirmed completion is never downgraded by a later write attempt.
      if (next.phase === 'complete' && next.resultStatus !== 'confirmed') next.resultStatus = 'failed';
      break;
    case 'save-retry':
      next.saveStatus = 'pending';
      if (next.phase === 'complete' && next.resultStatus !== 'confirmed') next.resultStatus = 'pending';
      break;
    case 'save-unknown':
      next.saveStatus = 'unknown';
      if (next.phase === 'complete' && next.resultStatus !== 'confirmed') next.resultStatus = 'unknown';
      break;
    case 'save-confirmed': {
      // A receipt only counts when it belongs to this attempt and this completion.
      if (event.attemptId !== undefined && event.attemptId !== next.attemptId) break;
      if (next.phase === 'complete') {
        if (event.completionId === undefined || event.completionId !== next.completionId) break;
        next.saveStatus = 'saved';
        next.lastConfirmed = { attemptId: next.attemptId, board: next.board };
        next.resultStatus = 'confirmed'; next.unlocked = true;
        // The same result registers once; a later write, retry or replay never registers it twice.
        if (!next.registeredCompletions.includes(next.completionId)) {
          next.registeredCompletions.push(next.completionId);
          next.registrationCount++;
        }
        break;
      }
      next.saveStatus = 'saved';
      next.lastConfirmed = { attemptId: next.attemptId, board: next.board };
      break;
    }
    case 'leave':
      next.exit = { destination: 'route', recoveryPoint: clone(next.lastConfirmed) };
      break;
    case 'corrupt-open':
      next.rawArchive = event.raw;
      next.attemptId = event.attemptId ?? next.attemptId + 1;
      next.board = 'initial'; next.previous = null; next.restartConfirm = false;
      next.phase = 'recovery'; next.completionVisible = false; next.saveStatus = 'unsaved';
      next.resultStatus = 'none'; next.exit = null; next.completionId = null;
      next.lastConfirmed = { attemptId: next.attemptId, board: 'initial' };
      // A corrupt record never downgrades an already confirmed result.
      break;
    default: break;
  }
  return next;
}
