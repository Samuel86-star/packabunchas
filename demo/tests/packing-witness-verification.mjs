import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import {
  cabinsFor, cabinTurnStatus, complete, holdCabin, key, move, newAttempt,
  occupied, rotate, turnCabin, validCabinState, validLayout,
} from '../core.js';
import { PACKING_CAMPAIGN } from '../packing-campaign.js';

const command = 'node demo/tests/packing-witness-verification.mjs';
const root = new URL('../../', import.meta.url);
const cardsPath = 'docs/game-design/gameplay/packing/planning/level-design/levels.md';
const outputPath = 'docs/review/gameplay/packing/packing-witness-verification.json';
const cards = readFileSync(new URL(cardsPath, root), 'utf8');

// The Markdown rows are the fixture. A missing, duplicated or unreadable row fails the run.
const witnessRows = [...cards.matchAll(/^\| (P\d{2})（v(\d+) · [^）]+） \| ([^|\n]+) \|$/gm)];
const errorRows = [...cards.matchAll(/^\| (P\d{2})／原[^\n|]+\|[^\n]+?见证第 (\d+) 步前试放 ([A-Z])\((-?\d+),(-?\d+);r([0-3])\)，([^；\n]+)；/gm)];
const witnesses = new Map(witnessRows.map(([, id, version, steps]) => [
  id, { version: Number(version), steps: steps.trim().split('；') },
]));
const errors = new Map(errorRows.map(([, id, step, partner, x, y, r, reason]) => [
  id, { step: Number(step), partner, pose: { x: Number(x), y: Number(y), r: Number(r) }, reason },
]));
const levels = new Map(PACKING_CAMPAIGN.levels.map(level => [
  `P${String(level.id).padStart(2, '0')}`, level,
]));
assert.equal(PACKING_CAMPAIGN.levels.length, 60, 'Expected 60 formal slow-mode levels');
assert.equal(levels.size, 60, 'Duplicate formal level ID');
assert.equal(witnessRows.length, 60, 'Expected 60 readable witness rows');
assert.equal(witnesses.size, 60, 'Duplicate witness row');
assert.equal(errorRows.length, 60, 'Expected 60 readable invalid-placement rows');
assert.equal(errors.size, 60, 'Duplicate invalid-placement row');

const placementPattern = /^([A-Z])\((-?\d+),(-?\d+);r([0-3])\)$/;

function apply(level, attempt, step, context) {
  const placement = step.match(placementPattern);
  if (placement) {
    const [, partner, x, y, r] = placement;
    assert.equal(attempt.rotations[partner], Number(r), `${context}: wrong phase for ${partner}`);
    return move(level, attempt, partner, { x: Number(x), y: Number(y), r: Number(r) });
  }
  if (/^[A-Z]转$/.test(step)) return rotate(level, attempt, step[0]);
  if (/^[A-Z]回$/.test(step)) return move(level, attempt, step[0], null);
  switch (step) {
    case '按左／本舱角': return turnCabin(level, attempt, 0);
    case '按右舱角': return turnCabin(level, attempt, 1);
    case '触左锁': return holdCabin(level, attempt, 0);
    case '触右锁': return holdCabin(level, attempt, 1);
    default: assert.fail(`${context}: unknown step "${step}"`);
  }
}

function checkRejectedPlacement(level, attempt, error, context) {
  const { partner, pose, reason } = error;
  const piece = level.pieces.find(candidate => candidate.id === partner);
  assert(piece && !piece.locked, `${context}: expected a movable partner`);
  assert.equal(attempt.rotations[partner], pose.r, `${context}: wrong phase for invalid placement`);
  const description = reason.match(/^(?:([A-Z]) 占用 )?\((-?\d+),(-?\d+)\)( 超出边界| 为缺格)?$/);
  assert(description, `${context}: unknown rejection reason "${reason}"`);
  const [, blocker, x, y, kind] = description;
  const cell = [Number(x), Number(y)];
  const cellKey = key(cell);
  assert(occupied(piece, pose).some(position => key(position) === cellKey), `${context}: reason cell not in attempted placement`);

  const inBounds = cell[0] >= 0 && cell[0] < level.width && cell[1] >= 0 && cell[1] < level.height;
  let rejectionType;
  if (blocker && !kind) {
    const occupant = level.pieces.find(candidate => candidate.id === blocker);
    assert(occupant && blocker !== partner && attempt.placements[blocker], `${context}: absent blocker`);
    assert(occupied(occupant, attempt.placements[blocker]).some(position => key(position) === cellKey), `${context}: blocker does not occupy the stated cell`);
    rejectionType = 'overlap';
  } else if (!blocker && kind === ' 超出边界') {
    assert(!inBounds, `${context}: stated edge cell is in bounds`);
    rejectionType = 'out-of-bounds';
  } else {
    assert(!blocker && kind === ' 为缺格' && inBounds, `${context}: invalid missing-cell reason`);
    assert(!level.board.some(position => key(position) === cellKey), `${context}: stated missing cell is playable`);
    rejectionType = 'missing-cell';
  }

  const before = structuredClone(attempt);
  assert.equal(move(level, attempt, partner, pose), false, `${context}: invalid placement was accepted`);
  assert.deepEqual(attempt, before, `${context}: rejection changed attempt state`);
  return { ...error, rejectionType, cell, ...(blocker ? { blocker } : {}), rejected: true, stateUnchanged: true };
}

const results = [];
for (const [id, level] of levels) {
  const witness = witnesses.get(id);
  const error = errors.get(id);
  assert(witness && error, `${id}: missing witness or invalid placement`);
  assert.equal(level.version, witness.version, `${id}: level version mismatch`);
  assert(!level.challenge, `${id}: expected slow-mode rules`);
  assert.equal(witness.steps[error.step - 1]?.match(placementPattern)?.[1], error.partner, `${id}: invalid placement must replace the stated partner's witness step`);

  const attempt = newAttempt(level);
  assert(validLayout(level, attempt.placements) && validCabinState(level, attempt), `${id}: invalid initial state`);
  let placementPhaseChecks = 0;
  let invalidPlacement;
  for (const [index, step] of witness.steps.entries()) {
    const context = `${id} step ${index + 1} (${step})`;
    assert(!complete(level, attempt.placements), `${context}: witness already completed before this step`);
    if (index + 1 === error.step) invalidPlacement = checkRejectedPlacement(level, attempt, error, context);
    assert(apply(level, attempt, step, context), `${context}: witness action was rejected`);
    assert(validLayout(level, attempt.placements) && validCabinState(level, attempt), `${context}: invalid committed layout or cabin state`);
    if (placementPattern.test(step)) placementPhaseChecks++;
  }
  assert(invalidPlacement, `${id}: invalid placement was not replayed`);
  assert(complete(level, attempt.placements), `${id}: witness ended before full boarding`);
  results.push({
    id, levelVersion: witness.version, acceptedActions: witness.steps.length,
    placementPhaseChecks, complete: true, invalidPlacement,
  });
}

function atStep(id, count = 0) {
  const level = levels.get(id);
  const attempt = newAttempt(level);
  for (const step of witnesses.get(id).steps.slice(0, count)) {
    assert(apply(level, attempt, step, `${id} review prefix`));
  }
  return { level, attempt };
}

function checkReviewVariants() {
  const cross = atStep('P39', 12);
  assert(apply(cross.level, cross.attempt, 'G(3,0;r2)', 'P39 cross-boundary last step'));
  assert(complete(cross.level, cross.attempt.placements));
  const right = cabinsFor(cross.level)[1];
  assert.equal(right.size, 2);
  const g = cross.level.pieces.find(piece => piece.id === 'G');
  const cells = occupied(g, cross.attempt.placements.G);
  assert.deepEqual(cells.map(key).sort(), ['3,1', '4,0', '4,1', '5,1']);
  const insideRight = cells.filter(([x, y]) =>
    x >= right.x && x < right.x + right.size && y >= right.y && y < right.y + right.size
  ).length;
  assert.equal(insideRight, 1);

  for (const side of [0, 1]) {
    const { level, attempt } = atStep('P37', 13);
    assert.equal(attempt.heldCabin, 0);
    if (side === 1) assert(holdCabin(level, attempt, 1));
    assert.equal(attempt.heldCabin, side);
    assert(apply(level, attempt, 'F(5,0;r1)', 'P37 alternate final lock side'));
    assert(complete(level, attempt.placements) && validCabinState(level, attempt));
  }

  const together = atStep('P44', 3);
  const rightGroup = cabinTurnStatus(together.level, together.attempt, 1).groups.find(group => group.index === 1);
  assert(rightGroup?.carried.includes('D') && rightGroup.carried.includes('F'));
  assert(turnCabin(together.level, together.attempt, 1));

  const relock = atStep('P51');
  assert.equal(relock.attempt.heldCabin, 0);
  assert(holdCabin(relock.level, relock.attempt, 0));
  assert.equal(relock.attempt.heldCabin, null);
  assert(holdCabin(relock.level, relock.attempt, 0));
  assert.equal(relock.attempt.heldCabin, 0);
  assert(turnCabin(relock.level, relock.attempt, 1));

  const swap = atStep('P52');
  assert.equal(swap.attempt.heldCabin, 0);
  assert(holdCabin(swap.level, swap.attempt, 1));
  assert.equal(swap.attempt.heldCabin, 1);
  assert(turnCabin(swap.level, swap.attempt, 0));

  const gears = atStep('P53');
  assert.equal(gears.attempt.heldCabin, 1);
  assert(holdCabin(gears.level, gears.attempt, 1));
  assert.equal(gears.attempt.heldCabin, null);
  assert(turnCabin(gears.level, gears.attempt, 0));
  assert.deepEqual(gears.attempt.cabinTurns, [1, 3]);

  const bridge = atStep('P38');
  assert.deepEqual(cabinTurnStatus(bridge.level, bridge.attempt, 0).blocked, ['D']);
  assert(!turnCabin(bridge.level, bridge.attempt, 0));
  assert(move(bridge.level, bridge.attempt, 'D', null));
  assert(turnCabin(bridge.level, bridge.attempt, 0));

  return {
    P37: { finalLockSidesCompleted: ['left', 'right'] },
    P38: { blockedBy: 'D', canTurnLeftAfterReturn: true },
    P39: { finalPartner: 'G', cells, insideRight, outsideRight: cells.length - insideRight, complete: true },
    P44: { carriedByRightTurn: rightGroup.carried },
    P51: { unlockedAndRelockedLeft: true, turnedRight: true },
    P52: { switchedLockToRight: true, turnedLeft: true },
    P53: { releasedRightLock: true, cabinTurns: gears.attempt.cabinTurns },
  };
}

const variants = checkReviewVariants();
const sha256 = content => createHash('sha256').update(content).digest('hex');
const sourcePaths = [cardsPath, 'demo/core.js', 'demo/packing-campaign.js', 'demo/tests/packing-witness-verification.mjs'];
const rejectionCounts = Object.fromEntries(['overlap', 'out-of-bounds', 'missing-cell'].map(type => [
  type, results.filter(row => row.invalidPlacement.rejectionType === type).length,
]));
const report = {
  checkedAt: new Date().toISOString(),
  command,
  scope: 'Read-only replay of the Markdown witnesses against the formal slow-mode rule engine',
  nodeVersion: process.version,
  rulesVersion: PACKING_CAMPAIGN.rulesVersion,
  sourceHashes: Object.fromEntries(sourcePaths.map(path => [path, sha256(readFileSync(new URL(path, root)))])),
  catalogLevelsSha256: sha256(JSON.stringify(PACKING_CAMPAIGN.levels)),
  summary: {
    levels: results.length,
    completed: results.filter(row => row.complete).length,
    acceptedActions: results.reduce((sum, row) => sum + row.acceptedActions, 0),
    placementPhaseChecks: results.reduce((sum, row) => sum + row.placementPhaseChecks, 0),
    rejectedUnchangedPlacements: results.filter(row => row.invalidPlacement.stateUnchanged).length,
    rejectionCounts,
  },
  variants,
  levels: results,
  notVerified: [
    'Rendered feedback, input and modal behavior, saving and result handoff',
    'Physical-device touch tolerance and 320 px identity-label legibility',
    'Human comprehension, first-five-minute experience and pacing',
  ],
};

const output = new URL(outputPath, root);
const temp = new URL(`.packing-witness-verification-${randomUUID()}.tmp`, output);
try {
  writeFileSync(temp, `${JSON.stringify(report, null, 2)}\n`, { flag: 'wx' });
  renameSync(temp, output);
} finally {
  rmSync(temp, { force: true });
}
console.log(JSON.stringify(report.summary));
console.log(`Wrote ${outputPath}`);
