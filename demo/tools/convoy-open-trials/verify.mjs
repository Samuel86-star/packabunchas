// Run the same six-metric health check as the formal bank, then replay the authored controls.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { applyStroke, simulate } from '../../../godot/source/starport-convoy/model.js';
import { LEVELS } from '../../../godot/source/starport-convoy/levels.js';
import { arrivalTicks } from '../../../docs/review/level-design-staging/starport-convoy/verify/verify-convoy.mjs';
import { analyzeLevel, connectedStats, enumerateBounded, LIMITS } from './health.mjs';

const gates = {
  C09: { size: [5, 5], ships: 2, pass: [0.10, 0.25], tiers: [2], arrivals: { a: 6, b: 8 } },
  C21: { size: [6, 6], ships: 2, pass: [0.05, 0.15], tiers: [2, 3], arrivals: { a: 7, b: 9 } },
  C30: { size: [7, 7], ships: 3, pass: [0, 0.05], tiers: [2, 3], arrivals: { a: 10, b: 8, c: 9 } },
};

function lay(level, paths) {
  let tracks = { ...level.initial };
  assert.equal(paths.length, level.ships.length);
  for (const [i, path] of paths.entries()) {
    assert.deepEqual(path[0], [level.ships[i].x, level.ships[i].y]);
    assert.deepEqual(path.at(-1), [level.exit.x, level.exit.y]);
    const stroke = applyStroke(level, tracks, path);
    if (!stroke.ok) return stroke;
    tracks = stroke.tracks;
  }
  return { ok: true, tracks };
}

function replay(level, paths) {
  const edit = lay(level, paths);
  assert.ok(edit.ok, level.trialId + ': rejected stroke ' + edit.code);
  const result = simulate(level, edit.tracks);
  return { tracks: edit.tracks, result };
}

function statsSummary(stats) {
  assert.equal(stats.status, 'exact-in-bounded-model');
  return { wins: stats.success, layouts: stats.denominator, outcomes: stats.outcomes };
}

// Predict only from when each route first reaches a named junction. The official
// simulator independently scores every buildable layout retained by this rule.
function testLocalArrivalRule(level, junction, reference) {
  const banks = level.order.map(id => {
    const ship = level.ships.find(candidate => candidate.id === id);
    const bank = enumerateBounded(level, ship);
    assert.ok(bank.complete);
    const byTick = new Map();
    for (const path of bank.paths) {
      const tick = path.findIndex(cell => cell.join(',') === junction);
      if (tick < 0) continue;
      if (!byTick.has(tick)) byTick.set(tick, []);
      byTick.get(tick).push(path);
    }
    return { id, bank, byTick };
  });
  const chosen = new Map();
  let wins = 0, layouts = 0;
  function visit(index, previousTick) {
    if (index === banks.length) {
      const stats = statsSummary(connectedStats(level, level.ships.map(ship => chosen.get(ship.id))));
      wins += stats.wins;
      layouts += stats.layouts;
      return;
    }
    const { id, bank, byTick } = banks[index];
    for (const [tick, paths] of byTick) {
      if (tick <= previousTick) continue;
      chosen.set(id, { ...bank, paths });
      visit(index + 1, tick);
    }
  }
  visit(0, -1);
  // A final rail mask fixes each ship's route and therefore belongs to exactly one group of ticks.
  assert.ok(layouts > 0 && wins === layouts);
  assert.ok(layouts <= reference.layouts && wins <= reference.wins);
  return { junction, requestedLocalOrder: level.order, wins, layouts };
}

// A complete budget-admissible simple route can use at most B paid cells and every fixed cell once.
function budgetCandidates(level) {
  const fixedCount = new Set([...Object.keys(level.fixed), ...Object.keys(level.junctions)]).size;
  const bound = level.budget + fixedCount - 1;
  return level.ships.map(ship => enumerateBounded(level, ship, LIMITS, bound));
}

function verifyEarlyMerge(level, witness) {
  const { earlyJunction, lateControlPaths, lateControlBudget } = level.authorOnly;
  const candidates = budgetCandidates(level);
  const full = connectedStats(level, candidates);
  const summary = statsSummary(full);
  assert.equal(full.best.cost, level.budget);
  assert.equal(full.best.cost, level.authorOnly.expectedMinimumEditableCells);

  // If either ship skips the early junction, do any budget-admissible solutions survive?
  const skipEarly = candidates.map((_, i) => {
    const subset = candidates.map((bank, j) => i !== j ? bank : {
      ...bank, paths: bank.paths.filter(path => path.every(cell => cell.join(',') !== earlyJunction)),
    });
    const stats = statsSummary(connectedStats(level, subset));
    assert.equal(stats.wins, 0);
    return { ship: level.ships[i].id, ...stats };
  });
  assert.equal(lay(level, lateControlPaths).code, 'budget');
  const late = replay({ ...level, budget: lateControlBudget }, lateControlPaths);
  assert.equal(late.result.status, 'success');
  assert.equal(Object.keys(late.tracks).length, lateControlBudget);
  const arrivals = arrivalTicks(late.result, level.ships);
  assert.deepEqual(arrivals, witness.arrivalTicks);
  return { fullBudget: summary, minimumPaidCells: full.best.cost, skipEarly,
    lateControl: { editAtPublicBudget: 'budget', failureTick: null, acceptedAt: lateControlBudget, arrivals } };
}

function verifyBankChoice(level) {
  const control = level.authorOnly.equalLengthBankControl;
  assert.equal(control.blockedFirstShip.length, control.openFirstShip.length);
  assert.equal(lay(level, [control.blockedFirstShip, control.secondShipPath]).code, 'degree');
  const open = replay(level, [control.openFirstShip, control.secondShipPath]);
  assert.equal(open.result.status, 'success');
  return { firstRouteEdges: control.openFirstShip.length - 1, secondRouteEdges: control.secondShipPath.length - 1,
    blocked: 'degree', openArrivals: arrivalTicks(open.result, level.ships) };
}

function verifyWindow(level, result) {
  const ticks = {};
  for (const [ship, expected] of Object.entries(level.authorOnly.witnessJunctionTicks)) {
    ticks[ship] = {};
    for (const [junction, expectedTick] of Object.entries(expected)) {
      const frame = result.frames.find(frame => frame.boats.some(boat =>
        boat.id === ship && [boat.x, boat.y].join(',') === junction));
      assert.equal(frame?.tick, expectedTick);
      ticks[ship][junction] = frame.tick;
    }
  }
  assert.deepEqual(level.order.map(ship => ticks[ship]['3,4']), [5, 6, 7]);
  return ticks;
}

function removeJunction(level, at) {
  const junctions = { ...level.junctions };
  delete junctions[at];
  const variant = { ...level, junctions };
  const attempt = lay(variant, level.solution);
  assert.equal(attempt.ok, false);
  const control = { removed: at, sameStrokes: attempt.code };
  if (level.budget != null) {
    const alternatives = statsSummary(connectedStats(variant, budgetCandidates(variant)));
    assert.equal(alternatives.wins, 0);
    control.wholeBudgetAfterDeletion = alternatives;
  } else {
    // Every simultaneous source needs a route to the single one-port exit.
    // A two-input merge is the only facility that can combine two components.
    assert.ok(Object.keys(junctions).length < level.ships.length - 1);
    control.remainingMerges = Object.keys(junctions).length;
    control.minimumMergesForAllShips = level.ships.length - 1;
  }
  return control;
}

const bytes = await readFile(new URL('./levels.json', import.meta.url));
const levels = JSON.parse(bytes);
assert.deepEqual(levels.map(level => level.trialId), Object.keys(gates));
const report = {
  fixtureSha256: createHash('sha256').update(bytes).digest('hex'),
  source: 'health.mjs analyzeLevel + production applyStroke/simulate',
  levels: [],
};
for (const level of levels) {
  const gate = gates[level.trialId];
  const metrics = analyzeLevel(level);
  const { geometry, cost, connected, sharing, timing, trap } = metrics;
  assert.deepEqual([level.w, level.h], gate.size);
  assert.equal(level.ships.length, gate.ships);
  assert.ok(geometry.R_open >= 0.5 && cost.S_slack >= 6);
  assert.ok(geometry.crates <= 6 && gate.tiers.includes(trap.tier));
  const meetsRate = connected.passRate >= gate.pass[0] && connected.passRate <= gate.pass[1];
  assert.ok(connected.success > 0);
  assert.equal(meetsRate, level.trialId !== 'C30', 'The historical unlimited C30 fails its original design target');
  assert.equal(metrics.shortestTies.success, 0);
  assert.equal(geometry.crates + geometry.ordinaryFixed, 0, 'These three designs deliberately use no removable scenery');
  assert.deepEqual(metrics.ablations, []);

  const solved = replay(level, level.solution);
  assert.equal(solved.result.status, 'success');
  const witness = { paidCells: Object.keys(solved.tracks).length, arrivalTicks: arrivalTicks(solved.result, level.ships) };
  assert.deepEqual(witness.arrivalTicks, gate.arrivals);
  assert.ok(level.counterexamples.length >= 2);
  const counterexamples = level.counterexamples.map(sample => {
    const { result } = replay(level, sample.paths);
    assert.equal(result.error?.code, sample.expect);
    assert.equal(result.error.tick, sample.tick);
    assert.equal(result.frames.at(-1).tick, sample.tick - 1);
    return { id: sample.id, name: sample.name, code: result.error.code, tick: sample.tick, cells: result.error.cells };
  });
  const row = { id: level.trialId, meetsRate, longSnakeWarning: timing.longSnakeProbe.widened,
    witness, counterexamples, geometry, slack: cost.S_slack,
    connected: statsSummary(connected), trapTier: trap.tier, tierScope: trap.status,
    deltaB: cost.deltaB, sharing, minimumGap: timing.minimumWindow,
    ablations: metrics.ablations, junctionRemoval: Object.keys(level.junctions).map(at => removeJunction(level, at)) };
  const shortBanks = level.ships.map(ship => enumerateBounded(level, ship, { ...LIMITS, maxExtra: 2 }));
  row.shortPathBands = {
    plus0: statsSummary(metrics.shortestTies),
    plus2: statsSummary(connectedStats(level, shortBanks)),
    plus4: row.connected,
  };
  if (level.trialId === 'C30') {
    // Correct routed baseline includes a8 rather than the disconnected a6 bypass.
    // The original no-budget benchmark is not a <=5% puzzle under this scope.
    assert.deepEqual([row.shortPathBands.plus2.wins, row.shortPathBands.plus2.layouts], [18, 300]);
    assert.deepEqual([row.connected.wins, row.connected.layouts], [252, 3055]);
    row.longSnakeProbe = metrics.timing.longSnakeProbe;
    assert.equal(row.longSnakeProbe.widened, true);
    const official = LEVELS.find(l => l.localId === 'C30');
    assert.equal(official.budget, 18);
    const tight = analyzeLevel(official, { ablations: false });
    assert.ok(tight.connected.success > 0 && tight.connected.passRate <= gate.pass[1]);
    row.officialBounded = statsSummary(tight.connected);
    row.budget18LongSnakeControl = tight.timing.longSnakeProbe;
    assert.equal(row.budget18LongSnakeControl.widened, false);
    assert.equal(row.budget18LongSnakeControl.budgetBlockedWidening, true);
  } else assert.equal(row.shortPathBands.plus2.wins, 0, 'A single short detour per boat should expose the contradiction');
  assert.ok(row.shortPathBands.plus2.layouts > 0);
  // A has one merge, B tests the early merge, C tests the lower insertion window.
  const junction = { C09: '3,2', C21: '1,2', C30: '3,4' }[level.trialId];
  row.localArrivalRule = testLocalArrivalRule(level, junction, row.connected);
  if (level.trialId === 'C21') {
    assert.ok(cost.deltaB >= 0 && cost.deltaB <= 1 && sharing.editableReuseFraction >= 0.25);
    row.budgetProof = verifyEarlyMerge(level, witness);
  } else {
    assert.equal(level.budget, null);
    if (level.trialId === 'C09') row.equalLengthControl = verifyBankChoice(level);
    if (level.trialId === 'C30') row.junctionTicks = verifyWindow(level, solved.result);
  }
  report.levels.push(row);
  console.log(level.trialId, 'replay PASS', row.connected.wins + '/' + row.connected.layouts,
    row.longSnakeWarning ? '🔴 unlimited prototype permits long snakes' : 'no long snake detected', witness.arrivalTicks);
}
const outputIndex = process.argv.indexOf('--output');
const output = outputIndex < 0 ? new URL('./verification.json', import.meta.url) : process.argv[outputIndex + 1];
assert.ok(output, '--output requires a path');
await writeFile(output, JSON.stringify(report, null, 2) + '\n');
