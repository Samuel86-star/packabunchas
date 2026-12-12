import {readCards} from '../../cards.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  DIRS,
  applyStroke,
  cellKey,
  initialTracks,
  simulate,
  validateTracks,
} from '../../../../../godot/source/starport-convoy/model.js';

const ROOT = new URL('../', import.meta.url);
const EXPECTED = [
  'c01', 'c02', 'c03', 'c04', 'c05', 'c06',
  'c07', 'c08', 'c09', 'c10', 'c11', 'c12',
  'c13', 'c14', 'c15', 'c16', 'c17', 'c18',
  'c19', 'c20', 'c21', 'c22', 'c23', 'c24',
  'c25', 'c26', 'c27', 'c28', 'c29', 'c30',
];
const BUDGET_EXPECTATIONS = {
  c19: { minimum: 3, offset: 0 }, c20: { minimum: 2, offset: 0 },
  c21: { minimum: 8, offset: 0 }, c22: { minimum: 3, offset: 1 },
  c23: { minimum: 9, offset: 0 }, c24: { minimum: 11, offset: 1 },
  c27: { minimum: 12, offset: 0 }, c29: { minimum: 9, offset: 0 },
};
const BUDGET_LEVELS = new Set(Object.keys(BUDGET_EXPECTATIONS));
const FILE_PREFIX = {
  c07: 'ch2', c08: 'ch2', c09: 'ch2', c10: 'ch2', c11: 'ch2', c12: 'ch2',
  c13: 'ch3', c14: 'ch3', c15: 'ch3', c16: 'ch3', c17: 'ch3', c18: 'ch3',
  c19: 'ch4', c20: 'ch4', c21: 'ch4', c22: 'ch4', c23: 'ch4', c24: 'ch4',
  c25: 'ch5', c26: 'ch5', c27: 'ch5', c28: 'ch5', c29: 'ch5', c30: 'ch5',
};
const DIRECTIONS = [
  ['N', 0, -1],
  ['E', 1, 0],
  ['S', 0, 1],
  ['W', -1, 0],
];
const OPPOSITE = { N: 'S', E: 'W', S: 'N', W: 'E' };
const MODEL_PATH = fileURLToPath(new URL('../../../../../godot/source/starport-convoy/model.js', import.meta.url));

function modelLevel(level) {
  const { w, h, ships, order, exit, blocks, fixed, junctions, initial, budget } = level;
  return { w, h, ships, order, exit, blocks, fixed, junctions, initial, budget };
}

function normalizedResult(result, phase) {
  if (phase === 'edit') {
    return { code: result.code, tick: null, cells: [], attempts: [], frames: 0, arrivals: [] };
  }
  const error = result.error;
  return {
    code: error.code,
    tick: error.tick,
    cells: error.cells,
    attempts: error.attempts || [],
    frames: result.frames.length,
    arrivals: result.arrivals,
  };
}

function arrivalTicks(result, ships) {
  const ticks = {};
  for (const ship of ships) {
    const frame = result.frames.find((entry) => entry.arrivals.includes(ship.id));
    assert.ok(frame, `${ship.id} must have a first-arrival frame`);
    ticks[ship.id] = frame.tick;
  }
  return ticks;
}

function routeTo(result, shipId, destination) {
  const route = [];
  for (const frame of result.frames) {
    const { x, y } = frame.boats.find((boat) => boat.id === shipId);
    const key = cellKey(x, y);
    route.push(key);
    if (key === destination) return route;
  }
  assert.fail(`${shipId} did not reach ${destination}`);
}

function applyOperations(level, operations, tracks) {
  let current = tracks;
  for (const operation of operations) {
    const result = applyStroke(level, current, operation.cells, { erase: operation.erase === true });
    assert.ok(result.ok, `applyStroke rejected an operation expected to succeed: ${result.code}`);
    current = result.tracks;
  }
  return current;
}

function fixedWithJunctions(level) {
  const fixed = { ...(level.fixed || {}) };
  for (const [key, junction] of Object.entries(level.junctions || {})) {
    fixed[key] = [...junction.inputs, junction.output].reduce((mask, name) => mask | DIRS[name], 0);
  }
  return fixed;
}

function inside(level, x, y) {
  return x >= 0 && y >= 0 && x < level.w && y < level.h;
}

function enumeratePaths(level, ship) {
  const fixed = fixedWithJunctions(level);
  const blocks = new Set((level.blocks || []).map((point) => cellKey(...point)));
  const sources = new Set(level.ships.map((entry) => cellKey(entry.x, entry.y)));
  const exitKey = cellKey(level.exit.x, level.exit.y);
  const paths = [];
  const start = [ship.x, ship.y];
  const path = [start];
  const used = new Set([cellKey(...start)]);

  function visit(point) {
    const key = cellKey(...point);
    if (key === exitKey) {
      paths.push(path.map((cell) => [...cell]));
      return;
    }
    for (const [name, dx, dy] of DIRECTIONS) {
      const next = [point[0] + dx, point[1] + dy];
      const nextKey = cellKey(...next);
      if (!inside(level, ...next) || blocks.has(nextKey) || used.has(nextKey)) continue;
      if (sources.has(nextKey) || (nextKey !== exitKey && nextKey === cellKey(...start))) continue;
      const currentMask = fixed[key];
      const nextMask = fixed[nextKey];
      if (currentMask != null && !(currentMask & DIRS[name])) continue;
      if ((level.junctions || {})[key] && level.junctions[key].output !== name) continue;
      if (nextMask != null && !(nextMask & DIRS[OPPOSITE[name]])) continue;
      const nextJunction = (level.junctions || {})[nextKey];
      if (nextJunction && !nextJunction.inputs.includes(OPPOSITE[name])) continue;
      path.push(next);
      used.add(nextKey);
      visit(next);
      used.delete(nextKey);
      path.pop();
    }
  }

  visit(start);
  return paths.sort((a, b) => a.length - b.length || JSON.stringify(a).localeCompare(JSON.stringify(b)));
}

function tracksFromPaths(level, paths) {
  const tracks = {};
  const sources = new Set(level.ships.map((entry) => cellKey(entry.x, entry.y)));
  const exitKey = cellKey(level.exit.x, level.exit.y);
  const fixed = fixedWithJunctions(level);
  for (const path of paths) {
    for (let index = 0; index < path.length; index += 1) {
      const key = cellKey(...path[index]);
      if (fixed[key] != null) continue;
      let mask = 0;
      for (const neighborIndex of [index - 1, index + 1]) {
        if (neighborIndex < 0 || neighborIndex >= path.length) continue;
        const dx = path[neighborIndex][0] - path[index][0];
        const dy = path[neighborIndex][1] - path[index][1];
        const direction = DIRECTIONS.find((entry) => entry[1] === dx && entry[2] === dy);
        assert.ok(direction, `non-adjacent path at ${key}`);
        mask |= DIRS[direction[0]];
      }
      const degree = (value) => DIRECTIONS.reduce((sum, entry) => sum + ((value & DIRS[entry[0]]) ? 1 : 0), 0);
      const nextMask = (tracks[key] || 0) | mask;
      assert.ok(degree(nextMask) <= ((sources.has(key) || key === exitKey) ? 1 : 2), `path combination exceeds port degree at ${key}`);
      if (nextMask) tracks[key] = nextMask;
    }
  }
  return tracks;
}

function enumerateCombinations(level) {
  const pathsByShip = level.ships.map((ship) => enumeratePaths(level, ship));
  for (const paths of pathsByShip) assert.ok(paths.length > 0, 'every ship must have at least one simple source-to-exit path');
  let combinations = 0;
  let validConfigurations = 0;
  let successfulConfigurations = 0;
  let minimumEditableCells = null;
  const successfulCosts = new Set();
  const selected = new Array(level.ships.length);

  function combine(index) {
    if (index < selected.length) {
      for (const path of pathsByShip[index]) {
        selected[index] = path;
        combine(index + 1);
      }
      return;
    }
    combinations += 1;
    let tracks;
    try {
      tracks = tracksFromPaths(level, selected);
    } catch {
      return;
    }
    const valid = validateTracks(level, tracks);
    if (!valid.ok) return;
    validConfigurations += 1;
    const result = simulate(level, tracks);
    if (result.status !== 'success') return;
    successfulConfigurations += 1;
    const cost = Object.keys(tracks).length;
    successfulCosts.add(cost);
    minimumEditableCells = minimumEditableCells == null ? cost : Math.min(minimumEditableCells, cost);
  }

  combine(0);
  return {
    pathCounts: Object.fromEntries(level.ships.map((ship, index) => [ship.id, pathsByShip[index].length])),
    pathLengths: Object.fromEntries(level.ships.map((ship, index) => [ship.id, [...new Set(pathsByShip[index].map((path) => path.length - 1))].sort((a, b) => a - b)])),
    combinations,
    validConfigurations,
    successfulConfigurations,
    successfulCosts: [...successfulCosts].sort((a, b) => a - b),
    minimumEditableCells,
  };
}

function permutations(values) {
  if (values.length <= 1) return [values];
  return values.flatMap((value, index) => permutations([...values.slice(0, index), ...values.slice(index + 1)]).map((rest) => [value, ...rest]));
}

const TRANSFORMS = [
  (x, y) => [x, y], (x, y) => [-y, x], (x, y) => [-x, -y], (x, y) => [y, -x],
  (x, y) => [-x, y], (x, y) => [x, -y], (x, y) => [y, x], (x, y) => [-y, -x],
];

function transformMask(mask, transform) {
  let result = 0;
  for (const [name, dx, dy] of DIRECTIONS) {
    if (!(mask & DIRS[name])) continue;
    const [tx, ty] = transform(dx, dy);
    const transformed = DIRECTIONS.find((entry) => entry[1] === tx && entry[2] === ty);
    result |= DIRS[transformed[0]];
  }
  return result;
}

function canonicalLevel(level) {
  const ids = level.ships.map((ship) => ship.id).sort();
  const canonicalIds = ids.map((_, index) => `s${index}`);
  let best = null;
  for (const transform of TRANSFORMS) {
    const transformPoint = ([x, y]) => transform(x, y);
    const swapsAxes = transform(1, 0)[0] === 0;
    const points = [
      ...level.blocks,
      ...level.ships.map((ship) => [ship.x, ship.y]),
      [level.exit.x, level.exit.y],
      ...Object.keys(level.fixed || {}).map((key) => key.split(',').map(Number)),
      ...Object.keys(level.junctions || {}).map((key) => key.split(',').map(Number)),
      ...Object.keys(level.initial || {}).map((key) => key.split(',').map(Number)),
    ].map(transformPoint);
    const minX = Math.min(...points.map((point) => point[0]));
    const minY = Math.min(...points.map((point) => point[1]));
    const point = (x, y) => {
      const [tx, ty] = transform(x, y);
      return [tx - minX, ty - minY];
    };
    const key = (value) => value.join(',');
    const transformRecord = (record, transformValue) => Object.fromEntries(Object.entries(record || {})
      .map(([sourceKey, value]) => [key(point(...sourceKey.split(',').map(Number))), transformValue(value)])
      .sort(([a], [b]) => a.localeCompare(b)));
    const transformDirection = (name) => {
      const direction = DIRECTIONS.find((entry) => entry[0] === name);
      const [dx, dy] = transform(direction[1], direction[2]);
      return DIRECTIONS.find((entry) => entry[1] === dx && entry[2] === dy)[0];
    };
    const transformTrack = (mask) => transformMask(mask, transform);
    const junctions = transformRecord(level.junctions, (junction) => ({
      inputs: junction.inputs.map(transformDirection).sort(),
      output: transformDirection(junction.output),
    }));
    for (const renamed of permutations(canonicalIds)) {
      const rename = Object.fromEntries(ids.map((id, index) => [id, renamed[index]]));
      const signature = {
        w: swapsAxes ? level.h : level.w,
        h: swapsAxes ? level.w : level.h,
        ships: level.ships.map((ship) => ({ id: rename[ship.id], at: point(ship.x, ship.y) })).sort((a, b) => a.id.localeCompare(b.id)),
        order: level.order.map((id) => rename[id]),
        exit: point(level.exit.x, level.exit.y),
        blocks: level.blocks.map((entry) => point(...entry)).map(key).sort(),
        fixed: transformRecord(level.fixed, transformTrack),
        junctions,
        initial: transformRecord(level.initial, transformTrack),
        budget: level.budget,
      };
      const serialized = JSON.stringify(signature);
      if (best == null || serialized < best) best = serialized;
    }
  }
  return best;
}

function findCollisionPair(result, predicate) {
  const attempts = result.error?.attempts || [];
  for (let i = 0; i < attempts.length; i += 1) for (let j = i + 1; j < attempts.length; j += 1) {
    if (predicate(attempts[i], attempts[j])) return [attempts[i], attempts[j]];
  }
  return null;
}

function sameTargetPair(result) {
  return findCollisionPair(result, (a, b) => a.to[0] === b.to[0] && a.to[1] === b.to[1]);
}

function swapPair(result) {
  return findCollisionPair(result, (a, b) => a.to[0] === b.from[0] && a.to[1] === b.from[1] && b.to[0] === a.from[0] && b.to[1] === a.from[1]);
}

function hasSameDirectionFollow(solution) {
  return solution.frames.slice(1).some((frame, index) => {
    const previous = solution.frames[index];
    const moves = frame.boats.map((boat) => ({
      current: boat,
      before: previous.boats.find((entry) => entry.id === boat.id),
    })).filter((entry) => entry.current.x !== entry.before.x || entry.current.y !== entry.before.y);
    return moves.some(({ current: leader, before: leaderBefore }) => moves.some(({ current: follower }) =>
      leader.id !== follower.id && leader.dir === follower.dir && leaderBefore.x === follower.x && leaderBefore.y === follower.y));
  });
}

function assertRequiredShape(level, id) {
  for (const key of ['w', 'h', 'ships', 'order', 'exit', 'blocks', 'fixed', 'junctions', 'initial', 'budget', 'routes', 'arrivalTicks', 'counterexamples', 'hints', 'evidence']) {
    assert.ok(Object.hasOwn(level, key), `${id} missing ${key}`);
  }
  assert.ok(level.w <= 7 && level.h <= 7 && level.w > 0 && level.h > 0, `${id} board exceeds 7x7`);
  const expectedLocalPrefix = FILE_PREFIX[id] || 'ch1';
  assert.equal(level.localId.toLowerCase(), `${expectedLocalPrefix}-${id}`);
  assert.equal(level.optimality, 'unproven', `${id} route optimality must remain unproven`);
  assert.equal(level.human, 'not-run', `${id} human validation must remain not-run`);
  assert.equal(level.hints.length, 3, `${id} must have L1/L2/L3 hints`);
  assert.equal(validateTracks(modelLevel(level), initialTracks(modelLevel(level))).ok, true, `${id} initial tracks invalid`);
  assert.ok(Array.isArray(level.counterexamples) && level.counterexamples.length >= 1, `${id} needs counterexamples`);
  assert.equal(level.evidence.viewport.cell, 44);
  assert.equal(level.evidence.viewport.width, 320);
  assert.equal(level.evidence.viewport.height, 568);
  assert.equal(level.evidence.viewport.boardWidth, level.w * 44);
  assert.equal(level.evidence.viewport.boardHeight, level.h * 44);
  assert.equal(level.evidence.viewport.scaling, 'none');
  assert.equal(level.evidence.viewport.panning, 'none');
  assert.equal(level.evidence.viewport.status, 'self-check');
}

async function verifyLevel(id, cards) {
  const filePrefix = FILE_PREFIX[id] || 'ch1';
  const levelUrl = new URL(`levels/${filePrefix}-${id}.json`, ROOT);
  const level = JSON.parse(await readFile(levelUrl, 'utf8'));
  const card = cards.get(`${filePrefix}-${id}`);
  assertRequiredShape(level, id);
  for (const heading of ['核心命题', '前置与非同构', '配置索引', '合法见证与到达拍', '直觉翻车反例与精确冻结拍/恢复', '证据与反逃课', 'L1观察/L2关系/L3动作', '320×568全图直编自检']) {
    assert.ok(card.includes(heading), `${id} card missing ${heading}`);
  }
  if (['c08', 'c14', 'c21', 'c29'].includes(id)) assert.ok(card.includes(`levels/${filePrefix}-${id}.json`), `${id} card must reference its actual chapter path`);
  const target = modelLevel(level);
  let solutionTracks = initialTracks(target);
  solutionTracks = applyOperations(target, level.routes, solutionTracks);
  assert.equal(validateTracks(target, solutionTracks).ok, true, `${id} solution tracks invalid`);
  const solution = simulate(target, solutionTracks);
  assert.equal(solution.status, 'success', `${id} solution must succeed: ${JSON.stringify(solution.error)}`);
  const ticks = arrivalTicks(solution, level.ships);
  assert.deepEqual(ticks, level.arrivalTicks, `${id} arrivalTicks must be frame-derived`);
  assert.deepEqual(solution.arrivals, level.order, `${id} arrivals must match target order`);
  assert.equal(level.evidence.solutionUsedCells, Object.keys(solutionTracks).length, `${id} solution cell count mismatch`);

  const observedCases = new Map();
  const caseUsedCells = new Map();
  for (const counterexample of level.counterexamples) {
    const phase = counterexample.phase;
    assert.ok(['simulate', 'edit', 'budget'].includes(phase), `${id}/${counterexample.id} invalid phase`);
    let preservedTracks = initialTracks(target);
    let failedTracks;
    let observed;
    if (phase === 'simulate') {
      failedTracks = applyOperations(target, counterexample.routes, preservedTracks);
      preservedTracks = failedTracks;
      observed = simulate(target, failedTracks);
      assert.equal(observed.status, 'failure', `${id}/${counterexample.id} must fail`);
      assert.deepEqual(normalizedResult(observed, phase), counterexample.result, `${id}/${counterexample.id} stale simulation evidence`);
    } else if (phase === 'edit') {
      const prior = counterexample.routes.slice(0, -1);
      const rejected = counterexample.routes.at(-1);
      preservedTracks = applyOperations(target, prior, preservedTracks);
      const rejection = applyStroke(target, preservedTracks, rejected.cells, { erase: rejected.erase === true });
      assert.equal(rejection.ok, false, `${id}/${counterexample.id} edit must be rejected`);
      assert.equal(rejection.code, counterexample.result.code);
      assert.deepEqual(rejection.tracks, preservedTracks, `${id}/${counterexample.id} rejection must be atomic`);
      assert.deepEqual(normalizedResult(rejection, phase), counterexample.result);
    } else {
      assert.ok(counterexample.greedy === true, `${id}/${counterexample.id} budget case must be the greedy independent routing`);
      const prior = counterexample.routes.slice(0, -1);
      const rejected = counterexample.routes.at(-1);
      preservedTracks = applyOperations(target, prior, preservedTracks);
      const rejection = applyStroke(target, preservedTracks, rejected.cells);
      assert.equal(rejection.ok, false, `${id}/${counterexample.id} final greedy stroke must be rejected`);
      assert.equal(rejection.code, 'budget');
      assert.deepEqual(rejection.tracks, preservedTracks, `${id}/${counterexample.id} budget rejection must preserve tracks`);
      failedTracks = applyOperations({ ...target, budget: null }, counterexample.routes, initialTracks({ ...target, budget: null }));
      assert.equal(validateTracks({ ...target, budget: null }, failedTracks).ok, true, `${id}/${counterexample.id} greedy geometry must be port-legal without budget`);
      assert.equal(validateTracks(target, failedTracks).code, 'budget');
      assert.ok([level.budget + 1, level.budget + 2].includes(Object.keys(failedTracks).length), `${id}/${counterexample.id} greedy cost must be budget+1 or +2`);
      observed = simulate(target, failedTracks);
      assert.deepEqual(normalizedResult(observed, phase), counterexample.result);
      assert.equal(observed.frames.length, 0);
      assert.equal(observed.error.tick, 0);
    }
    assert.ok(counterexample.recovery.operations.length > 0, `${id}/${counterexample.id} needs real recovery operations`);
    if (observed) observedCases.set(counterexample.id, observed);
    if (failedTracks) caseUsedCells.set(counterexample.id, Object.keys(failedTracks).length);
    const recoveredTracks = applyOperations(target, counterexample.recovery.operations, preservedTracks);
    assert.deepEqual(recoveredTracks, solutionTracks, `${id}/${counterexample.id} recovery must edit the failed/preserved layout into the witness`);
    const recovered = simulate(target, recoveredTracks);
    assert.equal(recovered.status, 'success', `${id}/${counterexample.id} recovery must succeed`);
    assert.deepEqual(arrivalTicks(recovered, level.ships), counterexample.recovery.arrivalTicks);
  }

  const enumeration = enumerateCombinations(BUDGET_LEVELS.has(id) ? { ...target, budget: null } : target);
  assert.deepEqual(enumeration.pathCounts, level.evidence.pathCounts, `${id} path counts changed`);
  assert.deepEqual(enumeration.pathLengths, level.evidence.pathLengths, `${id} path length tiers changed`);
  for (const ship of level.ships) {
    const lengths = enumeration.pathLengths[ship.id];
    assert.ok(lengths.length <= 3, `${id}/${ship.id} has too many non-equivalent length tiers: ${lengths}`);
    if (enumeration.pathCounts[ship.id] > 1) assert.ok(lengths.length >= 2, `${id}/${ship.id} needs at least two non-equivalent length tiers`);
  }
  if (id === 'c03') {
    assert.equal(level.ships.length, 2);
    assert.equal(level.junctions && Object.keys(level.junctions).length, 1);
    assert.deepEqual(level.counterexamples.map((entry) => entry.result.code), ['order', 'collision']);
    const [first, second] = level.counterexamples;
    const secondLength = second.routes.at(-1).cells.length;
    const firstLength = first.routes.at(-1).cells.length;
    const solutionLength = level.routes.at(-1).cells.length;
    assert.equal(secondLength - firstLength, 2, 'C03 small bend must add exactly two cells to the editable later-boat branch');
    assert.equal(solutionLength - secondLength, 2, 'C03 large bend must add two more cells');
    const firstShip = level.ships.find((ship) => ship.id === level.order[0]);
    const firstKey = cellKey(firstShip.x, firstShip.y);
    assert.ok(level.fixed[firstKey] != null, 'C03 first-arrival boat full route must be fixed, including its source');
    const firstSolutionPath = level.routes[0].cells;
    assert.ok(firstSolutionPath.every((point) => fixedWithJunctions(target)[cellKey(...point)] != null), 'C03 first-arrival boat route must contain only fixed cells');
  }
  if (id === 'c06') {
    assert.equal(level.counterexamples[0].result.code, 'broken', 'C06 initial old-port route must reach the reverse-junction broken diagnostic');
  }
  if (id === 'c08') {
    const lengths = Object.values(enumeration.pathLengths);
    assert.ok(lengths.some((entries) => entries.length >= 2 && entries[1] - entries[0] === 2), 'C08 needs a +2 branch');
    assert.equal(level.counterexamples[0].result.code, 'order');
    assert.equal(level.routes.at(-1).cells.length - level.counterexamples[0].routes.at(-1).cells.length, 2, 'C08 witness must add exactly two cells to the shorter boat');
    const orderedTicks = level.order.map((shipId) => level.arrivalTicks[shipId]);
    assert.equal(orderedTicks[1] - orderedTicks[0], 1, 'C08 success must arrive one tick apart');
    assert.ok(hasSameDirectionFollow(solution), 'C08 must contain a real same-direction one-tick follow, not just arrivals one tick apart');
  }
  if (id === 'c07') {
    assert.equal(level.w, 6);
    assert.equal(level.h, 5);
    assert.equal(level.ships.length, 3, 'C07 producer exception requires three boats');
    assert.equal(Object.keys(level.junctions).length, 2, 'C07 producer exception requires two junctions');
    assert.ok(level.hints.every((hint) => !hint.includes('attempts')), 'C07 player hints must avoid debug fields');
    assert.deepEqual(level.counterexamples.map((entry) => entry.result.code), ['collision', 'collision']);
    const same = sameTargetPair(observedCases.get('same-target-collision'));
    const swap = swapPair(observedCases.get('opposite-swap-collision'));
    assert.ok(same, 'C07 needs a real same-target collision pair');
    assert.ok(swap, 'C07 needs a real opposite-edge swap pair');
    const parity = (shipId) => {
      const source = level.ships.find((entry) => entry.id === shipId);
      return (source.x + source.y) % 2;
    };
    assert.equal(parity(same[0].id), parity(same[1].id), 'C07 same-target pair must start on the same checkerboard color');
    assert.notEqual(parity(swap[0].id), parity(swap[1].id), 'C07 swap pair must start on opposite checkerboard colors');
    assert.equal(enumeration.pathCounts.b, 1);
    assert.equal(enumeration.pathCounts.c, 1);
  }
  if (id === 'c09') {
    assert.deepEqual(level.counterexamples.map((entry) => entry.result.code), ['collision', 'collision']);
    const direct = observedCases.get('direct-same-tick');
    const both = observedCases.get('both-plus2-still-same-tick');
    assert.equal(direct.error.tick + 2, both.error.tick, 'C09 both +2 must move the same-tick collision by two ticks');
    const orderedTicks = level.order.map((shipId) => level.arrivalTicks[shipId]);
    assert.equal(orderedTicks[1] - orderedTicks[0], 2);
  }
  if (id === 'c10') {
    const orderedTicks = level.order.map((shipId) => level.arrivalTicks[shipId]);
    assert.equal(orderedTicks[1] - orderedTicks[0], 1);
    assert.ok(hasSameDirectionFollow(solution), 'C10 must follow through a shared cell one tick apart');
    assert.ok(swapPair(observedCases.get('same-tick-swap-control')), 'C10 control must be a real swap collision');
    assert.deepEqual(enumeration.pathLengths.b, [5, 7], 'C10 needs a modest optional detour');
    assert.equal(enumeration.successfulConfigurations, 2, 'C10 both short follow and optional detour must remain playable');
  }
  if (id === 'c11') {
    assert.ok(level.hints.every((hint) => !/collision|order/.test(hint)), 'C11 hints must describe player-facing outcomes');
    assert.deepEqual(level.junctions['2,2'], { inputs: ['W', 'E'], output: 'S' });
    assert.deepEqual(level.counterexamples.map((entry) => entry.result.code), ['collision', 'order']);
    assert.equal(observedCases.get('no-collision-but-order').error.code, 'order');
  }
  if (id === 'c12') {
    assert.deepEqual(level.counterexamples.map((entry) => entry.result.code), ['collision', 'collision', 'order']);
    const direct = observedCases.get('old-head-on-swap');
    const longer = observedCases.get('both-longer-still-head-on');
    assert.ok(swapPair(direct), 'C12 original layout must be a swap collision');
    assert.ok(swapPair(longer), 'C12 longer layout must remain a swap collision');
    assert.equal(direct.error.tick + 2, longer.error.tick, 'C12 equal lengthening must preserve the head-on relation');
    const orderedTicks = level.order.map((shipId) => level.arrivalTicks[shipId]);
    assert.equal(orderedTicks[1] - orderedTicks[0], 1);
  }
  if (id === 'c14') {
    assert.equal(level.ships.length, 3);
    assert.equal(Object.keys(level.junctions).length, 2);
    assert.ok(level.evidence.beforeAfter && level.evidence.beforeAfter.before && level.evidence.beforeAfter.after);
    assert.deepEqual(level.evidence.beforeAfter.after, level.arrivalTicks);
    const beforeResult = observedCases.get('direct-shared-before');
    assert.ok(beforeResult, 'C14 needs the observed direct-shared before run');
    const beforeTicks = Object.fromEntries(level.ships.map((ship) => {
      const frame = beforeResult.frames.find((entry) => entry.arrivals.includes(ship.id));
      return [ship.id, frame ? frame.tick : null];
    }));
    assert.deepEqual(beforeTicks, level.evidence.beforeAfter.before, 'C14 before ticks must come from frames with unarrived boats null');
    assert.equal(level.evidence.beforeAfter.beforeComplete, false);
    assert.equal(level.evidence.beforeAfter.beforeErrorTick, beforeResult.error.tick);
    assert.equal(level.evidence.beforeAfter.before.a + 2, level.arrivalTicks.a, 'C14 upstream first boat must be delayed exactly two ticks');
    assert.equal(beforeResult.error.tick + 2, level.arrivalTicks.b, 'C14 upstream second boat arrival must move from the failed t7 attempt to t9');
    assert.equal(enumeration.pathLengths.c[0], level.arrivalTicks.c, 'C14 downstream fixed route keeps its arrival length');
  }
  if (id === 'c13') {
    assert.equal(level.ships.length, 3);
    assert.equal(Object.keys(level.junctions).length, 2);
    assert.deepEqual(level.counterexamples.map((entry) => entry.result.code), ['collision', 'order']);
    assert.ok(sameTargetPair(observedCases.get('first-junction-same-tick')), 'C13 first failure must be a same-target junction collision');
    assert.equal(enumeration.pathCounts.a, 1);
    assert.equal(enumeration.pathCounts.c, 1);
    assert.equal(enumeration.pathCounts.b, 3);
  }
  if (id === 'c15') {
    assert.deepEqual(level.counterexamples.map((entry) => entry.result.code), ['order', 'order']);
    const initial = observedCases.get('initial-order');
    const extended = observedCases.get('tail-plus2-still-order');
    const evidence = level.evidence.tailExtension;
    assert.ok(evidence && Number.isInteger(evidence.initialErrorTick));
    assert.equal(evidence.initialErrorTick, initial.error.tick);
    assert.equal(evidence.tailOnlyErrorTick, extended.error.tick);
    assert.equal(initial.error.tick + 2, extended.error.tick, 'C15 tail-only +2 must move the same order failure by two ticks');
    const firstArrival = (result, shipId) => result.frames.find((frame) => frame.arrivals.includes(shipId))?.tick ?? null;
    assert.equal(firstArrival(initial, 'a') + 2, firstArrival(extended, 'a'), 'C15 tail extension must delay the arrived upstream boat by exactly two ticks');
    assert.deepEqual(initial.arrivals, ['a']);
    assert.deepEqual(extended.arrivals, ['a']);
    for (const ship of level.ships) {
      assert.deepEqual(routeTo(extended, ship.id, '4,2'), routeTo(initial, ship.id, '4,2'),
        `C15 ${ship.id} must follow the same route until the final junction`);
    }
    assert.deepEqual(evidence.after, level.arrivalTicks);
  }
  if (id === 'c16') {
    assert.deepEqual(level.counterexamples.map((entry) => entry.phase), ['edit', 'simulate']);
    assert.deepEqual(level.counterexamples.map((entry) => entry.result.code), ['blocked', 'broken']);
    const fixed = fixedWithJunctions(target);
    for (const ship of level.ships) {
      assert.ok(routeTo(solution, ship.id, '1,2').every((key) => Object.hasOwn(fixed, key)),
        `C16 ${ship.id} must use fixed track until the final junction`);
    }
    assert.ok(Object.values(enumeration.pathCounts).every((count) => count === 1), 'C16 must leave only the fixed upstream route and one tail detour per boat');
    assert.deepEqual(solution.arrivals, ['a', 'c', 'b']);
  }
  if (id === 'c17') {
    assert.deepEqual(level.counterexamples.map((entry) => entry.result.code), ['order', 'cycle']);
    const cycle = observedCases.get('tail-closed-loop-cycle');
    assert.deepEqual(cycle.arrivals, ['c'], 'C17 cycle control must let C legally arrive first');
    assert.ok(cycle.error.tick > 0);
    assert.equal(level.evidence.cycleErrorTick, cycle.error.tick);
    assert.deepEqual(level.evidence.cycleArrivals, cycle.arrivals);
    assert.deepEqual(solution.arrivals, ['c', 'a', 'b']);
  }
  if (id === 'c18') {
    assert.equal(level.ships.length, 3);
    assert.equal(Object.keys(level.junctions).length, 2);
    assert.equal(Object.keys(level.fixed).length, 0, 'C18 all ordinary branches must be editable');
    assert.equal(level.budget, null);
    assert.deepEqual(level.counterexamples.map((entry) => entry.result.code), ['collision', 'order']);
    assert.ok(sameTargetPair(observedCases.get('upstream-same-tick')), 'C18 needs a real upstream same-tick collision');
    assert.deepEqual(solution.arrivals, ['a', 'c', 'b']);
  }
  if (BUDGET_LEVELS.has(id)) {
    assert.ok(Number.isInteger(level.budget));
    assert.ok(level.counterexamples.some((entry) => entry.phase === 'budget' && entry.greedy), `${id} needs a geometrically legal greedy budget rejection`);
    assert.ok(Object.keys(solutionTracks).length <= level.budget, `${id} witness exceeds budget`);
  }
  if (id === 'c19') {
    assert.equal(level.ships.length, 1);
    assert.equal(Object.keys(level.junctions).length, 0);
    assert.equal(level.budget, 3);
    assert.equal(Object.keys(solutionTracks).length, 3);
    assert.equal(caseUsedCells.get('greedy-independent-detour'), 5);
    assert.ok(level.fixed['1,2'] != null, 'C19 fixed borrowed segment must be free');
  }
  if (id === 'c20') {
    assert.equal(level.ships.length, 2);
    assert.equal(level.budget, 2);
    assert.equal(Object.keys(solutionTracks).length, 2);
    assert.equal(caseUsedCells.get('greedy-independent-branches'), 4);
    assert.ok(level.fixed['4,2'] != null && level.fixed['5,2'] != null, 'C20 shared tail must be fixed and free');
    assert.deepEqual(solution.arrivals, ['b', 'a']);
  }
  if (id === 'c22') {
    assert.equal(Object.keys(solutionTracks).length, level.budget - 1, 'C22 must prove unused capacity is legal');
    assert.equal(caseUsedCells.get('one-extra-cell-broken'), level.budget, 'C22 one-cell stub must be within budget');
    assert.equal(observedCases.get('one-extra-cell-broken').error.code, 'broken');
    assert.equal(caseUsedCells.get('greedy-independent-branch'), level.budget + 1);
  }
  if (id === 'c23') {
    assert.equal(caseUsedCells.get('tail-spend-still-order'), level.budget, 'C23 tail version must be within the same budget');
    assert.equal(Object.keys(solutionTracks).length, level.budget);
    assert.equal(observedCases.get('tail-spend-still-order').error.code, 'order');
    assert.equal(caseUsedCells.get('greedy-independent-c'), level.budget + 2);
  }
  if (id === 'c24') {
    assert.equal(Object.keys(solutionTracks).length, 11);
    assert.equal(level.budget, 12);
    assert.equal(observedCases.get('wrong-shared-order').error.code, 'order');
    assert.ok(caseUsedCells.get('wrong-shared-order') <= level.budget);
    assert.equal(caseUsedCells.get('greedy-independent-a'), level.budget + 1);
    assert.ok(level.fixed['2,2'] != null && level.fixed['0,1'] != null, 'C24 savings must include the fixed vertical trunk and left tail');
  }
  if (id === 'c25') {
    assert.equal(level.w, 7);
    assert.equal(level.h, 7);
    assert.equal(enumeration.pathCounts.a, 1);
    assert.equal(enumeration.pathCounts.b, 1);
    const pair = swapPair(observedCases.get('old-link-head-on'));
    assert.ok(pair, 'C25 opposite-parity A/C control must be a real edge swap');
    assert.deepEqual(pair.map((entry) => entry.id).sort(), ['a', 'c']);
    assert.deepEqual(level.order, ['a', 'c', 'b']);
    assert.deepEqual(level.order.map((shipId) => level.arrivalTicks[shipId]), [6, 7, 8]);
    assert.equal(observedCases.get('extra-bend-misses-window').error.code, 'order');
    assert.deepEqual(enumeration.pathLengths.c, [7, 9]);
  }
  if (id === 'c26') {
    assert.deepEqual(level.counterexamples.map((entry) => entry.result.code), ['order', 'collision']);
    assert.equal(observedCases.get('original-inputs-order').error.tick, 6);
    assert.ok(sameTargetPair(observedCases.get('same-tick-candidate')), 'C26 same-tick candidate must be a real collision');
    assert.ok(level.routes.some((entry) => entry.id.endsWith('a-west-input')));
    assert.ok(level.routes.some((entry) => entry.id.endsWith('b-north-input')));
    const original = level.counterexamples[0];
    assert.ok(original.routes.some((entry) => entry.id.endsWith('a-north-input')));
    assert.ok(original.routes.some((entry) => entry.id.endsWith('b-west-input')));
    assert.deepEqual(solution.arrivals, ['a', 'c', 'b']);
  }
  if (id === 'c27') {
    assert.equal(level.w, 7);
    assert.equal(level.h, 7);
    assert.equal(level.ships.length, 3);
    assert.equal(Object.keys(level.junctions).length, 2);
    assert.equal(Object.keys(solutionTracks).length, 12);
    assert.equal(observedCases.get('shared-tail-no-window').error.code, 'order');
    assert.equal(caseUsedCells.get('greedy-independent-a'), 14);
    assert.equal(level.budget, enumeration.minimumEditableCells, 'C27 public budget must equal exhaustively proven B_min');
    const expensiveTail = level.counterexamples.find((entry) => entry.id === 'long-shared-tail-exceeds-budget');
    assert.equal(expensiveTail?.phase, 'budget', 'C27 needs an otherwise successful shared tail that only fails the budget');
    const unrestricted = { ...target, budget: null };
    const unrestrictedTracks = applyOperations(unrestricted, expensiveTail.routes, initialTracks(unrestricted));
    const unrestrictedResult = simulate(unrestricted, unrestrictedTracks);
    assert.equal(unrestrictedResult.status, 'success', 'C27 removing the budget alone must make the expensive layout succeed');
    assert.equal(caseUsedCells.get(expensiveTail.id), level.budget + 1);
    const longerTicks = arrivalTicks(unrestrictedResult, level.ships);
    for (const ship of level.ships) {
      assert.deepEqual(routeTo(unrestrictedResult, ship.id, '5,2'), routeTo(solution, ship.id, '5,2'),
        `C27 ${ship.id} must follow the same route until the final junction`);
      assert.equal(longerTicks[ship.id], ticks[ship.id] + 2);
    }
  }
  if (id === 'c28') {
    assert.equal(level.budget, null);
    assert.equal(enumeration.pathCounts.a, 1);
    assert.equal(enumeration.pathCounts.b, 1);
    assert.equal(enumeration.pathCounts.c, 2, 'C28 breathing level must prune mixed detours');
    assert.ok(hasSameDirectionFollow(solution), 'C28 must contain real same-direction following');
    assert.ok(sameTargetPair(observedCases.get('same-tick-insert')), 'C28 same-tick insertion must collide');
  }
  if (id === 'c30') {
    assert.equal(level.w, 7);
    assert.equal(level.h, 7);
    assert.equal(level.budget, null, 'C30 must not have a budget');
    assert.equal(Object.keys(level.fixed).length, 0, 'C30 ordinary branches must remain editable');
    assert.ok(Object.values(level.junctions).some((j) => j.inputs.includes(OPPOSITE[j.inputs[0]])),
      'C30 must include an opposing-input junction, not merely rotate C28 orthogonal inputs');
    assert.deepEqual(level.order.map((shipId) => level.arrivalTicks[shipId]), [6, 7, 8], 'C30 must arrive on three continuous ticks');
    assert.ok(hasSameDirectionFollow(solution), 'C30 must contain real same-direction following');
    assert.ok(sameTargetPair(observedCases.get('intuitive-same-tick')), 'C30 intuitive insertion must collide');
    for (const route of level.routes) {
      let turns = 0;
      let previous = null;
      for (let index = 1; index < route.cells.length; index += 1) {
        const delta = `${Math.sign(route.cells[index][0] - route.cells[index - 1][0])},${Math.sign(route.cells[index][1] - route.cells[index - 1][1])}`;
        if (previous && delta !== previous) turns += 1;
        previous = delta;
      }
      assert.ok(turns <= 4, `C30/${route.id} has excessive back-and-forth turns: ${turns}`);
    }
  }
  if (BUDGET_LEVELS.has(id)) {
    // Every budget level is independently searched without the public budget filter.
    // Accepted files retain their old metadata; that cannot opt them out of this proof.
    const expected = BUDGET_EXPECTATIONS[id];
    assert.equal(enumeration.minimumEditableCells, expected.minimum, `${id} exhaustive B_min changed`);
    const offset = level.budget - enumeration.minimumEditableCells;
    assert.equal(offset, expected.offset, `${id} public budget must match its proven offset`);
    assert.ok(offset === 0 || offset === 1, `${id} budget must equal B_min or B_min+1`);
    if (id === 'c22') assert.equal(offset, 1, 'C22 must leave exactly one cell over B_min');
    const rewritten = id === 'c23' || id === 'c24';
    if (rewritten || ['c21', 'c27', 'c29'].includes(id)) {
      // Legacy certificates counted budget-admissible layouts; preserve and verify that scope.
      const certificateEnumeration = rewritten ? enumeration : enumerateCombinations(target);
      const proof = {
        combinations: certificateEnumeration.combinations,
        validConfigurations: certificateEnumeration.validConfigurations,
        successfulConfigurations: certificateEnumeration.successfulConfigurations,
        successfulCosts: certificateEnumeration.successfulCosts,
        minimumEditableCells: certificateEnumeration.minimumEditableCells,
        initialEditableCells: Object.keys(level.initial).length,
        proof: 'exhaustive-simple-path-combinations-no-extraneous-cells-in-a-minimal-layout',
      };
      assert.deepEqual(level.evidence.budgetProof, proof, `${id} stored budget proof changed`);
      assert.equal(level.evidence.minimum, 'proven');
      if (rewritten) assert.equal(level.evidence.budgetOffset, offset, `${id} stored offset must match the complete proof`);
    } else {
      assert.equal(level.evidence.minimum, 'unproven', `${id} accepted author metadata is preserved; verifier now proves B_min independently`);
    }
  } else {
    assert.equal(level.evidence.minimum, 'unproven');
  }
  if (id === 'c29') {
    assert.equal(level.w, 7);
    assert.equal(level.h, 7);
    assert.equal(level.ships.length, 3);
    assert.equal(Object.keys(level.junctions).length, 2);
    assert.equal(level.budget, enumeration.minimumEditableCells);
  }
  return { id, level, ticks, solutionTicks: solution.ticks, cases: level.counterexamples.length, enumeration, canonical: canonicalLevel(level), solutionTracks };
}

async function main() {
  const cards = readCards(ROOT);
  const reports = [];
  for (const id of EXPECTED) reports.push(await verifyLevel(id, cards));
  assert.equal(reports.length, 30);
  for (const { id, level, canonical } of reports) {
    const reverseEntries = (record) => Object.fromEntries(Object.entries(record).reverse());
    const reordered = {
      ...level,
      fixed: reverseEntries(level.fixed),
      junctions: reverseEntries(level.junctions),
      initial: reverseEntries(level.initial),
    };
    assert.equal(canonicalLevel(reordered), canonical, `${id} JSON key order must not obscure an isomorphic board`);
  }
  // Ignore budget, fixed/decorative cells, solution and ship naming for a second, stricter warning layer.
  const coreSignature = (level) => canonicalLevel({ ...level, w: 1, h: 1, blocks: [], fixed: {}, initial: {}, budget: null, order: [] });
  for (const [revised, reference] of [['c11', 'c09'], ['c23', 'c15'], ['c24', 'c18'], ['c30', 'c28']]) {
    assert.notEqual(coreSignature(reports.find((r) => r.id === revised).level), coreSignature(reports.find((r) => r.id === reference).level),
      `${revised} must change source/junction/exit geometry relative to ${reference}`);
  }
  // Mutation check: minor obstacles, fixed tracks or solution edits cannot hide a core clone.
  for (const { id, level } of reports) {
    assert.equal(coreSignature({ ...level, blocks: [], fixed: {}, initial: {}, routes: [] }), coreSignature(level),
      `${id} minor decoration/solution changes must preserve the core warning signature`);
  }
  const coreSignatures = new Map(reports.map(({ id, level }) => [id, coreSignature(level)]));
  const cloneWarnings = [];
  let pairCount = 0;
  for (let i = 0; i < reports.length; i += 1) for (let j = 0; j < i; j += 1) {
    assert.ok(reports[i].canonical !== reports[j].canonical, `${reports[i].id} is structurally/symbolically isomorphic to ${reports[j].id}`);
    if (coreSignatures.get(reports[i].id) === coreSignatures.get(reports[j].id)) {
      cloneWarnings.push(`${reports[j].id.toUpperCase()}/${reports[i].id.toUpperCase()}: same source/junction/exit geometry (review remaining differences)`);
    }
    pairCount += 1;
  }
  assert.equal(pairCount, 435);
  console.log(`Convoy Batch 2 verifier (30/30) | Node ${process.version}`);
  console.log(`Real model: ${MODEL_PATH}`);
  console.log('Exports used: DIRS, applyStroke, cellKey, initialTracks, simulate, validateTracks');
  for (const report of reports) {
    const proof = BUDGET_LEVELS.has(report.id)
      ? `; exhaustive combos=${report.enumeration.combinations}, success=${report.enumeration.successfulConfigurations}, B_min=${report.enumeration.minimumEditableCells}, budgetOffset=${report.level.budget - report.enumeration.minimumEditableCells}`
      : '';
    console.log(`${report.id.toUpperCase()} PASS | arrivals=${JSON.stringify(report.ticks)}; ticks=${report.solutionTicks}; counterexamples=${report.cases}; paths=${JSON.stringify(report.enumeration.pathCounts)}; lengths=${JSON.stringify(report.enumeration.pathLengths)}${proof}`);
  }
  for (const warning of cloneWarnings) console.log(`CLONE WARNING ${warning}`);
  console.log(`PASS ${reports.length}/${EXPECTED.length} levels; ${pairCount} cross-level isomorphism pairs passed; human=not-run; optimality=unproven; viewport=self-check only`);
}

export { arrivalTicks, enumerateCombinations, enumeratePaths, modelLevel, normalizedResult, tracksFromPaths };

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
