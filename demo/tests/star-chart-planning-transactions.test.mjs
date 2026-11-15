import test from 'node:test';
import assert from 'node:assert/strict';
import {
  boardKey, hintKey, initialHintLedger, hintRequirement, applyHintEvent,
  initialSessionFlow, applySessionEvent,
} from '../../assets/art/journal-source/play/star-chart-puzzle/design-transactions.mjs';

const puzzle = { id: 'J04', version: 'design-v1', pieces: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] };
const board = () => ({ placed: [], turns: { a: 0, b: 0, c: 0 }, page: 1, selected: null });
// Real hint keys carry the target piece, so a changed board revalidation keeps the same target.
const keyFor = (target, state = board()) => hintKey(puzzle, state, target);

function revealed(ledger, key, gate = null) {
  if (gate) ledger = applyHintEvent(ledger, { type: 'reward', key, gate });
  return applyHintEvent(ledger, { type: 'reveal', key });
}

test('board identity ignores page, selection, placed order and object insertion order', () => {
  const a = board();
  const b = { ...board(), placed: [], turns: { c: 0, b: 0, a: 0 }, page: 3, selected: 'a' };
  assert.equal(boardKey(puzzle, a), boardKey(puzzle, b));
  assert.equal(hintKey(puzzle, a, 'a'), hintKey(puzzle, b, 'a'));
  assert.notEqual(hintKey(puzzle, a, 'a'), hintKey(puzzle, a, 'b'));
  assert.notEqual(boardKey(puzzle, a), boardKey(puzzle, { ...a, turns: { a: 1, b: 0, c: 0 } }));
  assert.notEqual(boardKey(puzzle, a), boardKey(puzzle, { ...a, placed: ['a'] }));
});

test('actual unique reveals advance free, share and ad; a revealed key is review', () => {
  const one = keyFor('a'), two = keyFor('b'), three = keyFor('c');
  let ledger = initialHintLedger('J04');
  assert.equal(hintRequirement(ledger, one), 'free');
  ledger = revealed(ledger, one);
  assert.equal(hintRequirement(ledger, one), 'review');
  assert.equal(hintRequirement(ledger, two), 'share');
  ledger = revealed(ledger, two, 'share');
  assert.equal(hintRequirement(ledger, three), 'ad');
  ledger = revealed(ledger, three, 'ad');
  assert.deepEqual(ledger.revealedKeys, [one, two, three]);
  assert.deepEqual(ledger.revealedTargets, ['a', 'b', 'c']);
  const rotated = keyFor('a', { ...board(), turns: { a: 1, b: 0, c: 0 } });
  assert.equal(hintRequirement(ledger, rotated), 'ad');
  ledger = applyHintEvent(ledger, { type: 'rotate-revealed', previousKey: one, key: rotated });
  assert.equal(hintRequirement(ledger, rotated), 'review');
});

test('rotating the revealed target keeps the same entitlement on the new board key', () => {
  const target = 'b';
  const before = keyFor(target);
  const after = keyFor(target, { ...board(), turns: { a: 0, b: 1, c: 0 } });
  assert.notEqual(before, after);
  let ledger = revealed(initialHintLedger('J04'), keyFor('a'));
  ledger = revealed(ledger, before, 'share');
  assert.equal(hintRequirement(ledger, after), 'ad');
  ledger = applyHintEvent(ledger, { type: 'rotate-revealed', previousKey: before, key: after });
  assert.equal(hintRequirement(ledger, after), 'review');
  const revealedAfterRotation = applyHintEvent(ledger, { type: 'reveal', key: after });
  assert.deepEqual(revealedAfterRotation.revealedTargets, ['a', 'b']);
  assert.equal(revealedAfterRotation.revealedKeys.length, 2);
});

test('requests, browsing, cancellation and unavailable hosts never unlock or count a hint', () => {
  const original = initialHintLedger('J04');
  const key = keyFor('a');
  for (const event of [
    { type: 'request', key }, { type: 'page', key },
    { type: 'cancel', key }, { type: 'host-unavailable', key },
  ]) assert.deepEqual(applyHintEvent(original, event), original);
  assert.deepEqual(applyHintEvent(original, { type: 'request', key: null }), original);
  assert.deepEqual(original.revealedKeys, []);
  assert.equal(original.pending, null);
});

test('an interrupted rewarded reveal is reissued once without charging again', () => {
  const one = keyFor('a'), two = keyFor('b');
  let ledger = revealed(initialHintLedger('J04'), one);
  ledger = applyHintEvent(ledger, { type: 'reward', key: two, gate: 'share' });
  assert.deepEqual(ledger.pending, { key: two, gate: 'share' });
  assert.deepEqual(ledger.revealedKeys, [one]);
  assert.equal(hintRequirement(ledger, two), 'review');
  ledger = applyHintEvent(ledger, { type: 'interrupt' });
  ledger = applyHintEvent(ledger, { type: 'resume' });
  ledger = applyHintEvent(ledger, { type: 'reveal', key: two });
  ledger = applyHintEvent(ledger, { type: 'reveal', key: two });
  assert.deepEqual(ledger.revealedKeys, [one, two]);
  assert.equal(ledger.pending, null);
  assert.equal(hintRequirement(ledger, keyFor('c')), 'ad');
});

test('restart preserves the ledger and an undo board key remains a free review', () => {
  const initial = keyFor('a');
  let ledger = revealed(initialHintLedger('J04'), initial);
  const restarted = applyHintEvent(ledger, { type: 'restart' });
  assert.deepEqual(restarted, ledger);
  assert.equal(hintRequirement(restarted, initial), 'review');
  assert.equal(hintRequirement(restarted, keyFor('b')), 'share');
});

test('a rewarded entitlement can be revalidated on a changed board without another gate', () => {
  const first = keyFor('a');
  const rewarded = keyFor('b');
  const changedBoard = { ...board(), turns: { a: 0, b: 1 } };
  const revalidated = keyFor('b', changedBoard);
  assert.notEqual(rewarded, revalidated);
  let ledger = revealed(initialHintLedger('J04'), first);
  ledger = applyHintEvent(ledger, { type: 'reward', key: rewarded, gate: 'share' });
  ledger = applyHintEvent(ledger, { type: 'review-after-reward', key: revalidated });
  assert.equal(hintRequirement(ledger, revalidated), 'review');
  ledger = applyHintEvent(ledger, { type: 'reveal', key: revalidated });
  assert.deepEqual(ledger.revealedKeys, [first, revalidated]);
  assert.equal(ledger.pending, null);
});

test('a paid reveal cannot bypass a missing reward or an invalid step', () => {
  const one = keyFor('a'), two = keyFor('b');
  let ledger = revealed(initialHintLedger('J04'), one);
  const locked = applyHintEvent(ledger, { type: 'reveal', key: two });
  assert.deepEqual(locked, ledger);
  assert.deepEqual(applyHintEvent(ledger, { type: 'reward', key: null, gate: 'share' }), ledger);
});

test('a cheaper gate cannot unlock a step that requires a stronger gate', () => {
  const one = keyFor('a'), two = keyFor('b'), three = keyFor('c');
  let ledger = revealed(initialHintLedger('J04'), one);
  ledger = revealed(ledger, two, 'share');
  assert.equal(hintRequirement(ledger, three), 'ad');
  const shared = applyHintEvent(ledger, { type: 'reward', key: three, gate: 'share' });
  assert.equal(shared.pending, null);
  assert.deepEqual(applyHintEvent(shared, { type: 'reveal', key: three }), shared);
  const advertised = applyHintEvent(ledger, { type: 'reward', key: three, gate: 'ad' });
  assert.deepEqual(advertised.pending, { key: three, gate: 'ad' });
  const revealedByAd = applyHintEvent(advertised, { type: 'reveal', key: three });
  assert.deepEqual(revealedByAd.revealedKeys, [one, two, three]);
});

test('a rewarded entitlement cannot be re-pointed to another target or to a stronger gate', () => {
  const first = keyFor('a');
  const rewarded = keyFor('b');
  const otherTarget = keyFor('a', { ...board(), turns: { a: 1, b: 0 } });
  let ledger = revealed(initialHintLedger('J04'), first);
  ledger = applyHintEvent(ledger, { type: 'reward', key: rewarded, gate: 'share' });
  const moved = applyHintEvent(ledger, { type: 'review-after-reward', key: otherTarget });
  assert.deepEqual(moved.pending, { key: rewarded, gate: 'share' });
  assert.deepEqual(applyHintEvent(moved, { type: 'reveal', key: otherTarget }), moved);
});

test('a pending entitlement is never swallowed or replaced by another reward', () => {
  const first = keyFor('a');
  const rewarded = keyFor('b');
  const otherTarget = keyFor('c');
  let ledger = revealed(initialHintLedger('J04'), first);
  ledger = applyHintEvent(ledger, { type: 'reward', key: rewarded, gate: 'share' });
  const toRevealed = applyHintEvent(ledger, { type: 'review-after-reward', key: first });
  assert.deepEqual(toRevealed.pending, { key: rewarded, gate: 'share' });
  assert.deepEqual(applyHintEvent(toRevealed, { type: 'reveal', key: first }), toRevealed);
  const otherReward = applyHintEvent(ledger, { type: 'reward', key: otherTarget, gate: 'ad' });
  assert.deepEqual(otherReward.pending, { key: otherTarget, gate: 'ad' });
  assert.deepEqual(otherReward.pendingByTarget.b, { key: rewarded, gate: 'share' });
  assert.deepEqual(otherReward.pendingByTarget.c, { key: otherTarget, gate: 'ad' });
});

test('a free step never needs a reward and never leaves a pending entitlement', () => {
  const ledger = initialHintLedger('J04');
  const rewarded = applyHintEvent(ledger, { type: 'reward', key: keyFor('a'), gate: 'share' });
  assert.equal(rewarded.pending, null);
  assert.equal(hintRequirement(rewarded, keyFor('a')), 'free');
});

test('direct restart is immediate and undo restores the pre-restart board exactly once', () => {
  let flow = initialSessionFlow();
  flow = applySessionEvent(flow, { type: 'edit', board: '7/12' });
  flow = applySessionEvent(flow, { type: 'restart' });
  assert.equal(flow.board, 'initial');
  assert.equal(flow.saveStatus, 'pending');
  assert.equal(flow.previous.board, '7/12');
  const discardedAttempt = flow.attemptId;
  flow = applySessionEvent(flow, { type: 'undo-restart' });
  assert.equal(flow.board, '7/12');
  assert.equal(flow.previous, null);
  assert.deepEqual(applySessionEvent(flow, { type: 'undo-restart' }), flow);
  assert.deepEqual(applySessionEvent(flow, { type: 'save-confirmed', attemptId: discardedAttempt }), flow);
});

test('after restart write fails, returning to the old save uses the confirmed checkpoint', () => {
  let flow = initialSessionFlow();
  for (const action of [
    { type: 'edit', board: '7/12' }, { type: 'save-confirmed' }, { type: 'edit', board: '8/12' },
    { type: 'restart' }, { type: 'save-failed' },
  ]) flow = applySessionEvent(flow, action);
  assert.equal(applySessionEvent(flow, { type: 'restore-old' }).board, '7/12');
  assert.equal(applySessionEvent(flow, { type: 'undo-restart' }).board, '8/12');
});

test('a failed write never advances the confirmed recovery point', () => {
  let flow = initialSessionFlow();
  flow = applySessionEvent(flow, { type: 'edit', board: '7/12' });
  flow = applySessionEvent(flow, { type: 'save-failed' });
  assert.equal(flow.saveStatus, 'failed');
  flow = applySessionEvent(flow, { type: 'leave' });
  assert.equal(flow.exit.recoveryPoint.board, 'initial');
});

test('a confirmed board becomes the recovery point only after a confirmed write', () => {
  let flow = initialSessionFlow();
  flow = applySessionEvent(flow, { type: 'edit', board: '7/12' });
  flow = applySessionEvent(flow, { type: 'save-confirmed' });
  flow = applySessionEvent(flow, { type: 'edit', board: '8/12' });
  flow = applySessionEvent(flow, { type: 'save-unknown' });
  flow = applySessionEvent(flow, { type: 'leave' });
  assert.equal(flow.exit.recoveryPoint.board, '7/12');
});

test('the same completion is registered once even after a failed write and retry', () => {
  let flow = initialSessionFlow();
  flow = applySessionEvent(flow, { type: 'complete', board: '12/12' });
  const receipt = { type: 'save-confirmed', attemptId: flow.attemptId, completionId: flow.completionId };
  flow = applySessionEvent(flow, receipt);
  assert.equal(flow.registrationCount, 1);
  flow = applySessionEvent(flow, { type: 'save-failed' });
  flow = applySessionEvent(flow, { type: 'save-retry' });
  flow = applySessionEvent(flow, receipt);
  assert.equal(flow.registrationCount, 1);
  assert.equal(flow.unlocked, true);
});

test('replaying the level does not register the same result twice', () => {
  let flow = initialSessionFlow();
  flow = applySessionEvent(flow, { type: 'complete', board: '12/12' });
  const receipt = { type: 'save-confirmed', attemptId: flow.attemptId, completionId: flow.completionId };
  flow = applySessionEvent(flow, receipt);
  assert.equal(flow.registrationCount, 1);
  flow = applySessionEvent(flow, { type: 'edit', board: '12/12' });
  flow = applySessionEvent(flow, { type: 'complete', board: '12/12' });
  flow = applySessionEvent(flow, { type: 'save-confirmed', attemptId: flow.attemptId, completionId: flow.completionId });
  assert.equal(flow.registrationCount, 1);
  assert.equal(flow.unlocked, true);
});

test('a corrupt record never downgrades an already confirmed result', () => {
  let flow = initialSessionFlow();
  flow = applySessionEvent(flow, { type: 'complete', board: '12/12' });
  flow = applySessionEvent(flow, { type: 'save-confirmed', attemptId: flow.attemptId, completionId: flow.completionId });
  flow = applySessionEvent(flow, { type: 'corrupt-open', raw: '{broken-json', attemptId: 9 });
  assert.equal(flow.unlocked, true);
  assert.equal(flow.registrationCount, 1);
  assert.equal(flow.phase, 'recovery');
  assert.equal(flow.rawArchive, '{broken-json');
});

test('completion art and exit are available before the result receipt is known', () => {
  let flow = initialSessionFlow();
  flow = applySessionEvent(flow, { type: 'edit', board: '11/12' });
  flow = applySessionEvent(flow, { type: 'save-confirmed' });
  flow = applySessionEvent(flow, { type: 'complete', board: '12/12' });
  assert.equal(flow.completionVisible, true);
  assert.equal(flow.unlocked, false);
  assert.equal(flow.resultStatus, 'pending');
  flow = applySessionEvent(flow, { type: 'save-unknown' });
  assert.equal(flow.resultStatus, 'unknown');
  assert.equal(flow.unlocked, false);
  flow = applySessionEvent(flow, { type: 'leave' });
  assert.deepEqual(flow.exit, { destination: 'route', recoveryPoint: { attemptId: 0, board: '11/12' } });
});
test('late confirmation registers a completion once and honest failure never claims a save', () => {
  let flow = initialSessionFlow();
  flow = applySessionEvent(flow, { type: 'complete', board: '12/12' });
  const receipt = { type: 'save-confirmed', attemptId: flow.attemptId, completionId: flow.completionId };
  flow = applySessionEvent(flow, { type: 'save-unknown' });
  flow = applySessionEvent(flow, receipt);
  flow = applySessionEvent(flow, receipt);
  assert.equal(flow.unlocked, true);
  assert.equal(flow.registrationCount, 1);
  flow = applySessionEvent(flow, { type: 'save-failed' });
  assert.equal(flow.saveStatus, 'failed');
  assert.notEqual(flow.saveStatus, 'saved');
});

test('a confirmed completion is never downgraded by a later failed or unknown write', () => {
  let flow = initialSessionFlow();
  flow = applySessionEvent(flow, { type: 'complete', board: '12/12' });
  flow = applySessionEvent(flow, { type: 'save-confirmed', attemptId: flow.attemptId, completionId: flow.completionId });
  assert.equal(flow.resultStatus, 'confirmed');
  for (const event of [{ type: 'save-failed' }, { type: 'save-unknown' }, { type: 'save-retry' }]) {
    const next = applySessionEvent(flow, event);
    assert.equal(next.resultStatus, 'confirmed', event.type);
    assert.equal(next.unlocked, true, event.type);
    assert.equal(next.registrationCount, 1, event.type);
  }
});

test('an unknown or failed completion never reports a confirmed result', () => {
  for (const event of [{ type: 'save-failed' }, { type: 'save-unknown' }]) {
    let flow = initialSessionFlow();
    flow = applySessionEvent(flow, { type: 'complete', board: '12/12' });
    flow = applySessionEvent(flow, event);
    assert.equal(flow.unlocked, false, event.type);
    assert.equal(flow.resultStatus, event.type === 'save-failed' ? 'failed' : 'unknown');
    assert.notEqual(flow.registrationCount, 1);
  }
});

test('a corrupt record is archived while an independent new attempt remains playable and exitable', () => {
  let flow = initialSessionFlow();
  flow = applySessionEvent(flow, { type: 'edit', board: '8/12' });
  flow = applySessionEvent(flow, { type: 'corrupt-open', raw: '{broken-json', attemptId: 9 });
  assert.equal(flow.rawArchive, '{broken-json');
  assert.equal(flow.attemptId, 9);
  assert.equal(flow.board, 'initial');
  assert.equal(flow.phase, 'recovery');
  flow = applySessionEvent(flow, { type: 'leave' });
  assert.equal(flow.exit.destination, 'route');
  assert.equal(flow.rawArchive, '{broken-json');
});

test('a receipt from an earlier attempt cannot confirm the current attempt', () => {
  let flow = initialSessionFlow();
  flow = applySessionEvent(flow, { type: 'complete', board: '12/12' });
  const oldReceipt = { type: 'save-confirmed', attemptId: flow.attemptId, completionId: flow.completionId };
  flow = applySessionEvent(flow, { type: 'restart' });
  flow = applySessionEvent(flow, { type: 'complete', board: '12/12' });
  assert.notEqual(flow.completionId, oldReceipt.completionId);
  const late = applySessionEvent(flow, oldReceipt);
  assert.equal(late.resultStatus, 'pending');
  assert.equal(late.unlocked, false);
  assert.equal(late.registrationCount, 0);
});

test('a receipt for the current completion registers the result exactly once', () => {
  let flow = initialSessionFlow();
  flow = applySessionEvent(flow, { type: 'complete', board: '12/12' });
  const receipt = { type: 'save-confirmed', attemptId: flow.attemptId, completionId: flow.completionId };
  flow = applySessionEvent(flow, receipt);
  assert.equal(flow.unlocked, true);
  assert.equal(flow.registrationCount, 1);
  const again = applySessionEvent(flow, receipt);
  assert.equal(again.registrationCount, 1);
  const wrongAttempt = applySessionEvent(flow, { type: 'save-confirmed', attemptId: 99, completionId: flow.completionId });
  assert.equal(wrongAttempt.registrationCount, 1);
  assert.equal(wrongAttempt.resultStatus, 'confirmed');
});

test('the board key does not depend on the piece array order', () => {
  const ordered = { ...puzzle, pieces: [puzzle.pieces[0], puzzle.pieces[1], puzzle.pieces[2]] };
  const permuted = { ...puzzle, pieces: [puzzle.pieces[2], puzzle.pieces[0], puzzle.pieces[1]] };
  assert.equal(boardKey(ordered, board()), boardKey(permuted, board()));
  assert.equal(hintKey(ordered, board(), 'a'), hintKey(permuted, board(), 'a'));
});

test('an empty or foreign hint key is never treated as a valid free step', () => {
  const ledger = initialHintLedger('J04');
  assert.equal(hintRequirement(ledger, null), 'unavailable');
  assert.equal(hintRequirement(ledger, ''), 'unavailable');
  assert.equal(hintRequirement(ledger, 'not-a-key'), 'unavailable');
  const foreign = hintKey({ ...puzzle, id: 'J03' }, board(), 'a');
  assert.equal(hintRequirement(ledger, foreign), 'unavailable');
  assert.deepEqual(applyHintEvent(ledger, { type: 'reveal', key: foreign }), ledger);
  assert.deepEqual(ledger.revealedKeys, []);
});

test('a reward for a different level is rejected', () => {
  const ledger = initialHintLedger('J04');
  const foreign = hintKey({ ...puzzle, id: 'J03' }, board(), 'a');
  const rewarded = applyHintEvent(ledger, { type: 'reward', key: foreign, gate: 'share' });
  assert.equal(rewarded.pending, null);
});
