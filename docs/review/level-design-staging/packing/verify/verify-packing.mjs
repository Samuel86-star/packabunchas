import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {newAttempt, move, rotate, turnCabin, holdCabin, undo, complete, validCabinState, validLayout, validPlacement, cabinTurnStatus, cabinPose, cabinsFor, clonePlacements, occupied} from '../../../../../demo/core.js';
import {staticSearch, lockedAtPhase} from './packing-search.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const levelsDir = path.join(root, 'levels');
const batch1Ids = [1, 2, 3, 4, 5, 6, 9, 15, 23, 29];
const batch2Ids = [7, 8, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20, 21, 22, 24, 25, 26, 27, 28, 30];
const expectedIds = [...batch1Ids, ...batch2Ids].sort((a, b) => a - b);
const frozenCabinProofs = [3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18, 28];
const cabinAblations = expectedIds.filter(id => ![1, 2, 10].includes(id));
const clutchAblations = [25, 26, 27, 29];
const logs = [];
const log = line => { logs.push(line); console.log(line); };
const sha = value => crypto.createHash('sha256').update(value).digest('hex');

function replay(level, actions, state = newAttempt(level), rejected = []) {
  for (const action of actions) {
    assert(!complete(level, state.placements), `${level.localId}: replay continued past native completion`);
    const before = JSON.stringify(state);
    let accepted;
    if (action.type === 'place') accepted = move(level, state, action.id, {x: action.x, y: action.y, r: state.rotations[action.id]});
    else if (action.type === 'return') accepted = move(level, state, action.id, null);
    else if (action.type === 'rotate') accepted = rotate(level, state, action.id);
    else if (action.type === 'turnCabin') accepted = turnCabin(level, state, action.index);
    else if (action.type === 'holdCabin') accepted = holdCabin(level, state, action.index);
    else if (action.type === 'undo') accepted = undo(state, level);
    else assert.fail(`Unknown action ${action.type}`);
    if (action.accepted === false) {
      assert.equal(accepted, false, `${level.localId}: expected rejection ${JSON.stringify(action)}`);
      assert.equal(JSON.stringify(state), before, `${level.localId}: rejected action mutated state`);
      rejected.push({action, state: structuredClone(state)});
    } else assert.equal(accepted, true, `${level.localId}: rejected ${JSON.stringify(action)}`);
  }
  return {state, rejected};
}

function withoutCabins(level) {
  const copy = structuredClone(level);
  for (const key of ['cabin', 'cabins', 'gears', 'clutch', 'initialHeldCabin']) delete copy[key];
  return copy;
}

function staticContinuationCount(level, state) {
  const copy = withoutCabins(level);
  copy.pieces = copy.pieces.map(p => ({...p, initialRotation: state.rotations[p.id]}));
  return staticSearch(copy, {fixed: state.placements, limit: 1}).solutions.length;
}

function targetAfterTurn(level, state, index) {
  const status = cabinTurnStatus(level, state, index);
  const cabins = level.cabins ?? [level.cabin];
  const target = clonePlacements(state.placements);
  for (const group of status.groups) for (const id of group.carried) {
    const p = level.pieces.find(piece => piece.id === id);
    target[id] = cabinPose(p, target[id], cabins[group.index], group.turns);
  }
  return {status, target};
}

function cellsInCabin(level, state, id, cabinIndex) {
  const piece = level.pieces.find(piece => piece.id === id);
  const cabin = cabinsFor(level)[cabinIndex];
  return occupied(piece, state.placements[id]).filter(([x, y]) =>
    x >= cabin.x && x < cabin.x + cabin.size && y >= cabin.y && y < cabin.y + cabin.size).length;
}

function rejectionEvidence(level, rejection) {
  const {action, state} = rejection;
  const board = new Set(level.board.map(p => p.join(',')));
  const missingFor = (id, pose) => occupied(level.pieces.find(p => p.id === id), pose).filter(([x, y]) => !board.has(`${x},${y}`)).map(([x, y]) => ({id, x, y}));
  const overlapsFor = placements => {
    const owner = new Map(), overlaps = [];
    for (const [id, pose] of Object.entries(placements)) for (const [x, y] of occupied(level.pieces.find(p => p.id === id), pose)) {
      const key = `${x},${y}`;
      if (owner.has(key)) overlaps.push({id, blocker: owner.get(key), x, y});
      else owner.set(key, id);
    }
    return overlaps;
  };
  if (action.type === 'place') {
    const pose = {x: action.x, y: action.y, r: state.rotations[action.id]};
    const missing = missingFor(action.id, pose);
    const others = Object.fromEntries(Object.entries(state.placements).filter(([id]) => id !== action.id));
    const intended = occupied(level.pieces.find(p => p.id === action.id), pose);
    const occupiedOwners = new Map();
    for (const [id, otherPose] of Object.entries(others)) for (const [x, y] of occupied(level.pieces.find(p => p.id === id), otherPose)) occupiedOwners.set(`${x},${y}`, id);
    const overlap = intended.filter(([x, y]) => occupiedOwners.has(`${x},${y}`)).map(([x, y]) => ({id: action.id, blocker: occupiedOwners.get(`${x},${y}`), x, y}));
    return {reason: missing.length ? 'missing-board-cell' : overlap.length ? 'overlap' : 'non-geometric', missing, overlap, blocked: []};
  }
  if (action.type === 'turnCabin') {
    if (state.heldCabin === action.index) return {reason: 'held-cabin', missing: [], overlap: [], blocked: []};
    const {status, target} = targetAfterTurn(level, state, action.index);
    if (status.blocked.length) return {reason: 'cross-seam-blocker', missing: [], overlap: [], blocked: status.blocked};
    const missing = Object.entries(target).flatMap(([id, pose]) => missingFor(id, pose));
    const overlap = overlapsFor(target);
    return {reason: missing.length ? 'missing-board-cell' : overlap.length ? 'overlap' : 'non-geometric', missing, overlap, blocked: []};
  }
  return {reason: 'non-geometric', missing: [], overlap: [], blocked: []};
}

function transformPoint(point, rotation, mirrored = false) {
  let p = mirrored ? [-point[0], point[1]] : [...point];
  for (let i = 0; i < rotation; i++) p = [-p[1], p[0]];
  return p;
}

function normalizedCells(cells) {
  const minX = Math.min(...cells.map(p => p[0])), minY = Math.min(...cells.map(p => p[1]));
  return cells.map(([x, y]) => [x - minX, y - minY]);
}

function transformedTerminal(level, rotation, mirrored) {
  const copy = structuredClone(level);
  const point = p => transformPoint(p, rotation, mirrored);
  const ids = Object.fromEntries(level.pieces.map((p, index) => [p.id, `synthetic-${index}`]));
  copy.board = level.board.map(point);
  copy.pieces = level.pieces.map(p => ({...p, id: ids[p.id], cells: normalizedCells(p.cells.map(point))}));
  copy.solution = {};
  for (const p of level.pieces) {
    const synthetic = copy.pieces.find(candidate => candidate.id === ids[p.id]);
    const absolute = occupied(p, level.solution[p.id]).map(point);
    const cells = normalizedCells(absolute);
    const target = cells.map(c => c.join(',')).sort().join(';');
    const r = [0, 1, 2, 3].find(rotation => normalizedCells(occupied(synthetic, {x: 0, y: 0, r: rotation})).map(c => c.join(',')).sort().join(';') === target);
    assert.notEqual(r, undefined, 'synthetic terminal pose must remain representable');
    copy.solution[ids[p.id]] = {x: Math.min(...absolute.map(c => c[0])), y: Math.min(...absolute.map(c => c[1])), r};
  }
  const cabins = level.cabins ?? (level.cabin ? [level.cabin] : []);
  copy.cabins = cabins.map(c => {
    const points = [];
    for (let y = c.y; y < c.y + c.size; y++) for (let x = c.x; x < c.x + c.size; x++) points.push(point([x, y]));
    const minX = Math.min(...points.map(p => p[0])), minY = Math.min(...points.map(p => p[1]));
    return {x: minX, y: minY, size: c.size};
  });
  if (level.cabin) copy.cabin = copy.cabins[0];
  else delete copy.cabin;
  return copy;
}

function canonicalTerminal(level) {
  const variants = [];
  for (const mirrored of [false, true]) for (let rotation = 0; rotation < 4; rotation++) {
    const transform = p => transformPoint(p, rotation, mirrored);
    const rawBoard = level.board.map(transform);
    const minX = Math.min(...rawBoard.map(p => p[0])), minY = Math.min(...rawBoard.map(p => p[1]));
    const key = p => {const [x, y] = transform(p); return `${x - minX},${y - minY}`;};
    const pieces = level.pieces.map(p => ({
      flags: `${p.locked ? 'L' : ''}${p.heavy ? 'H' : ''}`,
      cells: occupied(p, level.solution[p.id]).map(key).sort(),
    })).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    const cabins = (level.cabins ?? (level.cabin ? [level.cabin] : [])).map(c => {
      const points = [];
      for (let y = c.y; y < c.y + c.size; y++) for (let x = c.x; x < c.x + c.size; x++) points.push(key([x, y]));
      return points.sort();
    }).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    variants.push(JSON.stringify({board: level.board.map(key).sort(), pieces, cabins, gears: !!level.gears, clutch: !!level.clutch}));
  }
  return variants.sort()[0];
}

const levels = [];
try {
  const files = fs.readdirSync(levelsDir).filter(f => f.endsWith('.json')).sort();
  const cardsDir = path.join(root, 'cards');
  const cards = fs.readdirSync(cardsDir).filter(f => f.endsWith('.md')).sort();
  assert.equal(files.length, expectedIds.length);
  assert.deepEqual(cards, files.map(f => f.replace(/\.json$/, '.md')));
  for (const file of files) {
    const raw = fs.readFileSync(path.join(levelsDir, file), 'utf8');
    const level = JSON.parse(raw);
    levels.push(level);
    assert.equal(file, `ch${level.chapterId}-p${String(level.id).padStart(2, '0')}.json`);
    assert.equal(level.localId, `P${String(level.id).padStart(2, '0')}`);
    for (const key of ['id', 'localId', 'version', 'chapterId', 'title', 'width', 'height', 'board', 'pieces', 'solution', 'witness', 'counterexamples', 'hints', 'evidence', 'evidenceBoundary']) assert(Object.hasOwn(level, key), `${level.localId}: missing ${key}`);
    assert.equal(level.rulesVersion ?? 1, 1);
    assert.equal(level.version, 1);
    assert.equal(level.optimal, 'unproven');
    assert.equal(level.evidence.optimality, 'unproven');
    assert.equal(level.evidence.humanPlaytest, 'not-run');
    if (batch2Ids.includes(level.id)) {
      assert.equal(level.evidence.visual, 'not-run');
      const card = fs.readFileSync(path.join(cardsDir, file.replace(/\.json$/, '.md')), 'utf8');
      assert.equal(card.match(/^## [1-8]\./gm)?.length, 8, `${level.localId}: expected eight card sections`);
    }
    assert.equal(new Set(level.board.map(p => p.join(','))).size, level.board.length);
    assert(level.board.every(([x, y]) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < level.width && y < level.height));
    assert.equal(level.pieces.reduce((sum, p) => sum + p.cells.length, 0), level.board.length, `${level.localId}: not exact full coverage`);
    assert(level.pieces.length >= 3 && level.pieces.length <= 6);
    assert(Math.ceil(level.pieces.length / 3) <= 2);
    const designCellPx = Math.min(50, Math.floor(280 / level.width), Math.floor(254 / level.height));
    assert(designCellPx >= 32, `${level.localId}: below 32px authoring cell budget`);
    log(`LOAD ${level.localId} ${file} sha256=${sha(raw)} cells=${level.board.length} pieces=${level.pieces.length} designCellPx=${designCellPx}`);
  }
  assert.deepEqual(levels.map(l => l.id).sort((a, b) => a - b), expectedIds);

  const normalizationSource = levels.find(l => l.id === 3);
  const normalizationSignature = canonicalTerminal(normalizationSource);
  for (const [rotation, mirrored] of [[1, false], [0, true], [3, true]]) {
    const synthetic = transformedTerminal(normalizationSource, rotation, mirrored);
    assert.equal(canonicalTerminal(synthetic), normalizationSignature, `synthetic rotation=${rotation} mirrored=${mirrored} changed the terminal signature`);
    log(`PROBE normalization rotation=${rotation} mirrored=${mirrored} renamedIds=true equivalent=true`);
  }

  for (const level of levels) {
    assert(validLayout(level, level.solution), `${level.localId}: invalid authored terminal`);
    const played = replay(level, level.witness);
    assert(complete(level, played.state.placements), `${level.localId}: witness incomplete`);
    assert(validCabinState(level, played.state), `${level.localId}: invalid cabin terminal`);
    assert.deepEqual(played.state.placements, Object.fromEntries(Object.entries(level.solution).sort()), `${level.localId}: witness differs from declared solution`);
    const turns = played.state.cabinTurns ?? [];
    log(`PASS ${level.localId} witness actions=${level.witness.length} moves=${played.state.moves} turns=[${turns}] held=${played.state.heldCabin ?? 'none'} terminal=full`);
    if (level.id === 7) {
      const before = replay(level, level.witness.slice(0, 1)).state;
      const status = cabinTurnStatus(level, before, 0);
      assert.deepEqual([...status.carried].sort(), ['A', 'B'], 'P07 both the fixed and ordinary partner must ride the turn');
      assert.deepEqual(before.placements.B, { x: 0, y: 0, r: 3 });
      assert.deepEqual(replay(level, [level.witness[1]], before).state.placements.B, { x: 1, y: 0, r: 0 });
      log('PROOF P07 normal B rides turn from (0,0,r3) to (1,0,r0)');
    }
    if (level.id === 8) {
      const start = newAttempt(level);
      assert.deepEqual(cabinTurnStatus(level, start, 0).blocked, ['B']);
      const ready = replay(level, level.witness.slice(0, 1), start).state;
      assert(!Object.hasOwn(ready.placements, 'B') && cabinTurnStatus(level, ready, 0).allowed);
      assert.equal(level.witness[1].type, 'turnCabin');
      assert.notDeepEqual(played.state.placements.B, level.initialPlacements.B);
      log('PROOF P08 B blocks the turn before return, fits in new terminal after turn');
    }
    if (level.id === 10) {
      assert(level.witness.every(action => action.type === 'place'));
      assert.deepEqual(turns, [0]);
      assert.equal(played.state.placements.H.r, newAttempt(level).rotations.H);
      log('PROOF P10 no turn, heavy H retains the initial orientation');
    }
    if (level.id === 11) {
      const start = newAttempt(level);
      const load = { x: 2, y: 0, r: start.rotations.H };
      assert(!validPlacement(level, start.placements, 'H', load));
      const cleared = replay(level, level.witness.slice(0, 1), start).state;
      assert.deepEqual(cleared.placements.C, played.state.placements.C);
      assert(validPlacement(level, cleared.placements, 'H', load));
      const loaded = replay(level, [level.witness[1]], cleared).state;
      assert.deepEqual(loaded.placements.H, load);
      assert(cabinTurnStatus(level, loaded, 0).carried.includes('H'));
      log('PROOF P11 moving C to its terminal frees the same H loading placement');
    }
    if (level.id === 12) {
      const heavy = level.pieces.find(piece => piece.id === 'H');
      const loadingSpots = state => level.board.map(([x, y]) => ({ x, y, r: state.rotations.H }))
        .filter(pose => validPlacement(level, state.placements, 'H', pose))
        .filter(pose => cellsInCabin(level, { placements: { H: pose } }, 'H', 0) === heavy.cells.length);
      const start = newAttempt(level);
      assert.deepEqual(loadingSpots(start), [{ x: 1, y: 1, r: 1 }]);
      const afterFirstTurn = replay(level, level.witness.slice(0, 1), start).state;
      assert.deepEqual(afterFirstTurn.cabinTurns, [1]);
      assert.deepEqual(loadingSpots(afterFirstTurn), [{ x: 1, y: 0, r: 1 }]);
      const loaded = replay(level, [level.witness[1]], afterFirstTurn).state;
      assert.deepEqual(loaded.placements.H, { x: 1, y: 0, r: 1 });
      assert(cabinTurnStatus(level, loaded, 0).carried.includes('H'));
      const afterBorrow = replay(level, [level.witness[2]], loaded).state;
      assert.equal(afterBorrow.rotations.H, 2);
      assert.deepEqual(turns, [2]);
      for (const [phase, rotation] of [[0, 1], [1, 1], [1, 2]]) {
        const fixed = lockedAtPhase(level, [phase]);
        const candidate = { ...level, pieces: level.pieces.map(piece => piece.id === 'H' ? { ...piece, initialRotation: rotation } : piece) };
        const result = staticSearch(candidate, { fixed, limit: 1 });
        assert(result.exhausted && !result.solutions.length, `P12 unexpected terminal phase=${phase}, heavy=${rotation}`);
      }
      log('PROOF P12 unique loading position moves from (1,1) to (1,0); zero/one turn exact-cover exhausted with no terminal');
    }
    if (level.id === 13 || level.id === 16) {
      const start = newAttempt(level);
      const ordinary = level.pieces.find(piece => piece.id === 'B');
      assert.equal(cellsInCabin(level, start, 'B', 1), ordinary.cells.length);
      const afterLeftTurn = replay(level, level.witness.slice(0, 1)).state;
      assert.deepEqual(afterLeftTurn.cabinTurns, [1, 0]);
      assert.deepEqual(afterLeftTurn.placements.B, start.placements.B);
      assert.deepEqual(played.state.placements.B, start.placements.B);
      log(`PROOF ${level.localId} right cabin phase and B pose remain unchanged after left turn`);
    }
    if (level.id === 14) {
      const heavy = level.pieces.find(piece => piece.id === 'H');
      const loaded = replay(level, level.witness.slice(0, 1)).state;
      assert.equal(cellsInCabin(level, loaded, 'H', 0), heavy.cells.length);
      assert(cabinTurnStatus(level, loaded, 0).carried.includes('H'));
      const afterLeftTurn = replay(level, level.witness.slice(0, 2)).state;
      assert.notEqual(afterLeftTurn.rotations.H, loaded.rotations.H);
      const transferred = replay(level, [level.witness[2]], afterLeftTurn).state;
      assert.equal(cellsInCabin(level, transferred, 'H', 1), heavy.cells.length);
      assert.equal(transferred.rotations.H, (loaded.rotations.H + 1) % 4);
      assert.deepEqual(transferred.placements.H, played.state.placements.H);
      assert.deepEqual(turns, [1, 0]);
      log('PROOF P14 H is rotated in left cabin and transferred to right terminal without another turn');
    }
    if (level.id === 17 || level.id === 18) {
      const heavy = level.pieces.find(piece => piece.id === 'H');
      const loaded = replay(level, level.witness.slice(0, 1)).state;
      const borrowed = replay(level, level.witness.slice(0, 2)).state;
      assert.equal(cellsInCabin(level, loaded, 'H', 0), heavy.cells.length);
      assert(cabinTurnStatus(level, loaded, 0).carried.includes('H'));
      assert.equal(borrowed.rotations.H, (loaded.rotations.H + 1) % 4);
      const finalId = level.id === 17 ? 'H' : 'C';
      const finalCells = [0, 1].map(i => cellsInCabin(level, played.state, finalId, i));
      assert(finalCells.every(count => count > 0), `${level.localId}: expected a real cross-seam terminal`);
      if (level.id === 17) {
        const moved = replay(level, [level.witness[2]], borrowed).state;
        assert.deepEqual(moved.placements.H, played.state.placements.H);
        assert.equal(moved.rotations.H, (loaded.rotations.H + 1) % 4);
        assert.deepEqual(turns, [1, 0]);
      } else {
        assert.deepEqual(borrowed.cabinTurns, [1, 0]);
        const afterRight = replay(level, [level.witness[2]], borrowed).state;
        assert.deepEqual(afterRight.cabinTurns, [1, 1]);
        assert.deepEqual(afterRight.placements.A, borrowed.placements.A);
        assert.deepEqual(level.witness.at(-1).id, 'C');
        assert.deepEqual(turns, [1, 1]);
      }
      const rotations = [0, 1, 2, 3];
      const rightTurns = level.id === 17 ? [0] : rotations;
      const relaxed = { ...level, pieces: level.pieces.map(piece => ({ ...piece, heavy: false })) };
      for (const left of rotations) for (const right of rightTurns) {
        const fixed = lockedAtPhase(level, [left, right]);
        const noBorrow = staticSearch(level, {fixed, limit: 1});
        assert(noBorrow.exhausted && !noBorrow.solutions.length, `${level.localId}: heavy bypass at [${left},${right}]`);
        if (level.id === 18 && (left === 0 || right === 0)) {
          const noSide = staticSearch(relaxed, {fixed, limit: 1});
          assert(noSide.exhausted && !noSide.solutions.length, `${level.localId}: skip-side bypass at [${left},${right}]`);
        }
      }
      log(`PROOF ${level.localId} cross-seam ${finalId}, heavy borrow required across ${rotations.length * rightTurns.length} fixed phases`);
      if (level.id === 18) log('PROOF P18 both sides must turn even with unrestricted heavy orientations');
    }
    if (level.id >= 19 && level.id <= 24) {
      assert.equal(level.gears, true);
      assert(!Object.hasOwn(level, 'clutch') && !Object.hasOwn(level, 'initialHeldCabin'));
    }
    if ([19, 20, 21, 22].includes(level.id)) {
      const index = level.witness.findIndex(action => action.type === 'turnCabin');
      assert(index >= 0);
      const before = replay(level, level.witness.slice(0, index)).state;
      const status = cabinTurnStatus(level, before, 0);
      assert.deepEqual(status.groups.map(group => [group.index, group.turns]), [[0, 1], [1, 3]]);
      const after = replay(level, [level.witness[index]], structuredClone(before)).state;
      assert.deepEqual(after.cabinTurns, [1, 3]);
      if (level.id === 20) {
        assert(status.groups[0].carried.includes('H') && status.groups[1].carried.includes('B'));
        assert.equal(after.rotations.H, (before.rotations.H + 1) % 4);
        assert.equal(after.rotations.B, (before.rotations.B + 3) % 4);
        const dock = played.state.placements.D;
        assert(!validPlacement(level, before.placements, 'D', dock));
        assert(validPlacement(level, after.placements, 'D', dock));
      }
      if (level.id === 21) {
        assert(status.groups[1].carried.includes('H'));
        const wrong = replay(level, [{type: 'turnCabin', index: 1}], structuredClone(before)).state;
        assert.equal(after.rotations.H, (before.rotations.H + 3) % 4);
        assert.equal(wrong.rotations.H, (before.rotations.H + 1) % 4);
        assert.deepEqual(after.placements.H, played.state.placements.H);
      }
      if (level.id === 22) {
        assert.equal(cellsInCabin(level, before, 'E', 0) + cellsInCabin(level, before, 'E', 1), 0);
        assert.deepEqual(after.placements.E, before.placements.E);
      }
      log(`PROOF ${level.localId} active +1 and passive -1 in one linked turn; carried groups=${JSON.stringify(status.groups)}`);
    }
    if (level.id === 24) {
      const start = newAttempt(level);
      const load = { x: 0, y: 0, r: start.rotations.H };
      assert(!validPlacement(level, start.placements, 'H', load));
      const first = replay(level, level.witness.slice(0, 1)).state;
      assert.deepEqual(first.cabinTurns, [1, 3]);
      assert.notDeepEqual(first.placements.D, start.placements.D);
      assert(validPlacement(level, first.placements, 'H', load));
      const loaded = replay(level, level.witness.slice(0, 2)).state;
      assert.deepEqual(loaded.placements.H, load);
      assert(cabinTurnStatus(level, loaded, 0).carried.includes('H'));
      const borrowed = replay(level, level.witness.slice(0, 3)).state;
      assert.deepEqual(borrowed.cabinTurns, [2, 2]);
      assert.equal(borrowed.rotations.H, (start.rotations.H + 1) % 4);
      assert.notDeepEqual(borrowed.placements.D, first.placements.D);
      const receiver = played.state.placements.H;
      assert(!validPlacement(level, borrowed.placements, 'H', receiver));
      const clear = replay(level, [level.witness[3]], borrowed).state;
      assert.deepEqual(clear.placements.D, played.state.placements.D);
      assert(validPlacement(level, clear.placements, 'H', receiver));
      const relaxed = { ...level, pieces: level.pieces.map(piece => ({ ...piece, heavy: false })) };
      for (const left of [0, 1, 2, 3]) {
        const fixed = lockedAtPhase(level, [left, (4 - left) % 4]);
        const noBorrow = staticSearch(level, {fixed, limit: 1});
        assert(noBorrow.exhausted && !noBorrow.solutions.length, `P24 bypass without heavy borrow at phase ${left}`);
        if (left !== 2) {
          const noSecond = staticSearch(relaxed, {fixed, limit: 1});
          assert(noSecond.exhausted && !noSecond.solutions.length, `P24 reached a terminal with at most one linked turn at phase ${left}`);
        }
      }
      log('PROOF P24 first linked turn opens H loader, second carries H, moving D clears receiver; zero/one-turn phases exhausted even with relaxed heavy rotation');
    }
    if ([25, 26, 28, 30].includes(level.id)) {
      assert(level.gears && level.clutch);
      const firstTurn = level.witness.findIndex(action => action.type === 'turnCabin');
      assert(firstTurn >= 0);
      const preTurn = replay(level, level.witness.slice(0, firstTurn)).state;
      assert.equal(preTurn.heldCabin, 1);
      assert.deepEqual(cabinTurnStatus(level, preTurn, 0).groups.map(group => [group.index, group.turns]), [[0, 1]]);
      assert.deepEqual(turns, [1, 0]);
      assert.equal(played.state.heldCabin, 1);
      log(`PROOF ${level.localId} protected right side stays at initial phase and lock`);
    }
    if (level.id === 26) {
      const heavy = level.pieces.find(piece => piece.id === 'H');
      const entered = replay(level, level.witness.slice(0, 2)).state;
      const left = replay(level, level.witness.slice(0, 3)).state;
      const returned = replay(level, level.witness.slice(0, 5)).state;
      for (const frame of [entered, left, returned]) {
        assert.equal(frame.heldCabin, 1);
        assert.deepEqual(frame.placements.B, level.initialPlacements.B);
      }
      assert.equal(cellsInCabin(level, entered, 'H', 1), heavy.cells.length);
      assert.equal(cellsInCabin(level, left, 'H', 0), heavy.cells.length);
      assert.equal(cellsInCabin(level, returned, 'H', 1), heavy.cells.length);
      assert.notEqual(entered.rotations.H, returned.rotations.H);
      log('PROOF P26 H enters, exits and re-enters a held cabin without changing its lock');
    }
    if (level.id === 27) {
      assert(level.gears && level.clutch);
      assert.deepEqual(cabinsFor(level).map(cabin => cabin.size), [3, 2]);
      const heavy = level.pieces.find(piece => piece.id === 'H');
      const phases = [0, 1, 2, 3];
      for (const r of phases) {
        const cells = occupied(heavy, {x: 0, y: 0, r});
        assert(Math.max(...cells.flat()) >= 2, 'P27 H unexpectedly fits inside the 2x2 cabin');
      }
      const bigReady = replay(level, level.witness.slice(0, 2)).state;
      assert.equal(bigReady.heldCabin, 1);
      assert.equal(cellsInCabin(level, bigReady, 'H', 0), heavy.cells.length);
      assert(cabinTurnStatus(level, bigReady, 0).carried.includes('H'));
      const bigDone = replay(level, level.witness.slice(0, 3)).state;
      assert.deepEqual(bigDone.cabinTurns, [1, 0]);
      assert.deepEqual(bigReady.placements.B, bigDone.placements.B);
      const smallReady = replay(level, level.witness.slice(0, 4)).state;
      assert.equal(smallReady.heldCabin, 0);
      assert(cabinTurnStatus(level, smallReady, 1).carried.includes('B'));
      const smallDone = replay(level, level.witness.slice(0, 5)).state;
      assert.deepEqual(smallDone.cabinTurns, [1, 1]);
      assert.deepEqual(smallReady.placements.H, smallDone.placements.H);
      const relaxed = { ...level, pieces: level.pieces.map(piece => ({ ...piece, heavy: false })) };
      for (const left of phases) for (const right of phases) {
        const fixed = lockedAtPhase(level, [left, right]);
        const noBorrow = staticSearch(level, {fixed, limit: 1});
        assert(noBorrow.exhausted && !noBorrow.solutions.length, `P27 heavy borrow bypass at [${left},${right}]`);
        if ((left + right) % 4 === 0 || left === 0 || right === 0) {
          const limited = staticSearch(relaxed, {fixed, limit: 1});
          assert(limited.exhausted && !limited.solutions.length, `P27 lock or side bypass at [${left},${right}]`);
        }
      }
      assert.equal(level.evidence.necessity, 'clutch-required-by-phase-invariant-and-relaxed-exact-cover');
      log('PROOF P27 H fits only 3x3 in all orientations; switch lock sides; ablate each side, clutch and heavy borrow');
    }
    if (level.id === 28) {
      assert.equal(newAttempt(level).heldCabin, 1);
      assert.equal(level.witness[0].type, 'turnCabin');
      assert(!level.witness.some(action => action.type === 'holdCabin'));
      const zeroTurn = staticSearch(withoutCabins(level), {fixed: lockedAtPhase(level, [0, 0]), limit: 1});
      assert(zeroTurn.exhausted && zeroTurn.solutions.length === 0, 'P28: zero-cabin-turn bypass exists');
      assert.equal(level.evidence.zeroTurn, 'exact-cover-exhausted-zero');
      log('PROOF P28 zero-cabin-turn exact-cover exhausted=true solutions=0 ordinaryRotations=all initialRightLock=retained');
      log('PROOF P28 uses the initial right lock and never changes lock state');
    }
    if (level.id === 30) {
      const initial = newAttempt(level);
      const beforeLast = replay(level, level.witness.slice(0, -1)).state;
      assert(!complete(level, beforeLast.placements));
      assert.equal(level.witness.at(-1).type, 'place');
      assert.notDeepEqual(turns, initial.cabinTurns);
      assert.notEqual(played.state.heldCabin, initial.heldCabin);
      assert.equal(level.pieces.length, 4);
      assert.equal(level.witness.filter(action => action.type === 'turnCabin').length, 1);
      log(`PROOF P30 PR-06 last placement completes with changed phase [${turns}] and held side ${played.state.heldCabin}`);
    }
    if (level.id === 6) {
      const cabin = level.cabins?.[0] ?? level.cabin;
      const heavy = level.pieces.find(p => p.id === 'H');
      const terminalCells = occupied(heavy, played.state.placements.H);
      const inside = ([x, y]) => x >= cabin.x && x < cabin.x + cabin.size && y >= cabin.y && y < cabin.y + cabin.size;
      assert(terminalCells.every(cell => !inside(cell)), `P06: heavy terminal cells must all be outside the cabin: ${JSON.stringify(terminalCells)}`);
      const turnIndex = level.witness.findIndex(action => action.type === 'turnCabin');
      assert(turnIndex > 0, 'P06: missing borrow turn');
      const beforeTurn = replay(level, level.witness.slice(0, turnIndex)).state;
      const turnStatus = cabinTurnStatus(level, beforeTurn, level.witness[turnIndex].index);
      assert(turnStatus.carried.includes('H'), 'P06: borrow turn did not carry the heavy piece');
      assert.notEqual(beforeTurn.placements.H.r, played.state.placements.H.r, 'P06: borrow turn did not change heavy orientation');
      assert.notDeepEqual(beforeTurn.placements.H, played.state.placements.H, 'P06: heavy never moved to its post-turn terminal');
      log(`PROOF P06 heavyBorrowCarried=true terminalCells=${JSON.stringify(terminalCells)} allOutsideCabin=true`);
    }
    assert.equal(level.counterexamples.filter(c => c.expected.category === 'geometry-rejection').length, 1, `${level.localId}: expected exactly one geometry-rejection counterexample`);
    assert.equal(level.counterexamples.filter(c => c.expected.category === 'legal-misstep').length, 1, `${level.localId}: expected exactly one legal-misstep counterexample`);
    for (const counter of level.counterexamples) {
      const bad = replay(level, counter.actions);
      assert(!complete(level, bad.state.placements), `${level.localId}/${counter.id}: counterexample completed`);
      const category = counter.expected.category;
      if (category === 'legal-misstep') {
        assert.equal(bad.rejected.length, 0, `${level.localId}/${counter.id}: legal misstep itself was rejected`);
        const setup = counter.actions.slice(0, counter.expected.setupLength);
        const before = replay(level, setup);
        assert(counter.actions.length > setup.length, `${level.localId}/${counter.id}: missing legal misstep action`);
        assert.notEqual(JSON.stringify(before.state), JSON.stringify(bad.state), `${level.localId}/${counter.id}: legal misstep did not change state`);
        if (counter.expected.effect === 'static-continuation-unsat') {
          const beforeCount = staticContinuationCount(level, before.state);
          const afterCount = staticContinuationCount(level, bad.state);
          assert(beforeCount > 0, `${level.localId}/${counter.id}: no continuation existed before the misstep`);
          assert.equal(afterCount, 0, `${level.localId}/${counter.id}: legal misstep retained a static continuation`);
          log(`CONTROL ${level.localId}/${counter.id} legalMisstep=true continuationsBefore=${beforeCount} after=0`);
        } else if (counter.expected.effect === 'wrong-cabin-turn') {
          const correct = replay(level, [counter.expected.affectedAction], before.state).state;
          assert.notDeepEqual(correct.cabinTurns, bad.state.cabinTurns);
          assert(staticContinuationCount(level, correct) > 0);
          assert.equal(staticContinuationCount(level, bad.state), 0);
          log(`CONTROL ${level.localId}/${counter.id} sameSetup=true wrongPhase=${bad.state.cabinTurns} exhausted=true correctPhase=${correct.cabinTurns} hasTerminal=true`);
        } else if (counter.expected.effect === 'action-rejected') {
          const probe = counter.expected.affectedAction;
          assert(probe, `${level.localId}/${counter.id}: missing affected action`);
          const acceptedBefore = replay(level, [probe], before.state);
          assert.equal(acceptedBefore.rejected.length, 0, `${level.localId}/${counter.id}: affected action was not legal before misstep`);
          const rejectedAfter = replay(level, [{...probe, accepted: false}], bad.state);
          assert.equal(rejectedAfter.rejected.length, 1, `${level.localId}/${counter.id}: affected action remained legal after misstep`);
          const evidence = rejectionEvidence(level, rejectedAfter.rejected[0]);
          assert.equal(evidence.reason, counter.expected.reason, `${level.localId}/${counter.id}: wrong affected-action reason`);
          log(`CONTROL ${level.localId}/${counter.id} legalMisstep=true affectedAction=${JSON.stringify(probe)} before=accepted after=${evidence.reason}`);
        } else assert.fail(`${level.localId}/${counter.id}: unknown legal-misstep effect`);
      } else if (category === 'geometry-rejection' || category === 'rule-rejection') {
        assert.equal(bad.rejected.length, 1, `${level.localId}/${counter.id}: expected exactly one explicit rejection`);
        const rejection = bad.rejected[0];
        const evidence = rejectionEvidence(level, rejection);
        assert.equal(evidence.reason, counter.expected.reason, `${level.localId}/${counter.id}: declared ${counter.expected.reason}, actual ${evidence.reason}`);
        if (category === 'geometry-rejection') assert(['missing-board-cell', 'overlap', 'cross-seam-blocker'].includes(evidence.reason), `${level.localId}/${counter.id}: not a geometric rejection`);
        if (counter.expected.pureMissing) assert.equal(evidence.overlap.length, 0, `${level.localId}/${counter.id}: missing-cell rejection is contaminated by overlap`);
        if (counter.expected.blockingPiece) {
          const id = counter.expected.blockingPiece;
          assert(evidence.blocked.includes(id) || evidence.overlap.some(cell => cell.blocker === id), `${level.localId}/${counter.id}: ${id} is not the geometric blocker`);
        }
        if (counter.expected.blocked) for (const id of counter.expected.blocked) assert(evidence.blocked.includes(id), `${level.localId}/${counter.id}: ${id} not cross-seam blocker`);
        if (counter.expected.piece) assert(evidence.missing.some(cell => cell.id === counter.expected.piece), `${level.localId}/${counter.id}: wrong missing-cell passenger`);
        log(`CONTROL ${level.localId}/${counter.id} category=${category} reason=${evidence.reason} missing=${JSON.stringify(evidence.missing)} overlap=${JSON.stringify(evidence.overlap)} crossSeamBlockers=${JSON.stringify(evidence.blocked)}`);
      } else assert.fail(`${level.localId}/${counter.id}: missing or unknown counterexample category`);
      const healed = replay(level, counter.recovery, bad.state);
      assert(complete(level, healed.state.placements), `${level.localId}/${counter.id}: recovery incomplete`);
      assert(validCabinState(level, healed.state), `${level.localId}/${counter.id}: recovery cabin invalid`);
      log(`PASS ${level.localId}/${counter.id} category=${category} actions=${counter.actions.length} recovery=${counter.recovery.length} rejected=${bad.rejected.length} recovered=true`);
    }
  }

  assert.equal(cabinAblations.length, 27);
  for (const id of cabinAblations) {
    const level = levels.find(l => l.id === id);
    const copy = withoutCabins(level);
    const fixed = Object.fromEntries(level.pieces.filter(p => p.locked).map(p => [p.id, level.initialPlacements[p.id]]));
    const result = staticSearch(copy, {fixed, limit: 1});
    assert(result.exhausted && result.solutions.length === 0, `${level.localId}: cabin-free bypass exists`);
    if (frozenCabinProofs.includes(id)) assert.equal(level.evidence.necessity, 'cabin-free-unsat-proven', `${level.localId}: proof status not frozen in JSON`);
    log(`PROOF ${level.localId} cabin-disabled exact-cover exhausted=true solutions=0`);
  }

  const p02 = levels.find(l => l.id === 2);
  const noTurn = staticSearch(p02, {initialRotations: true, limit: 1});
  assert(noTurn.exhausted && noTurn.solutions.length === 0, 'P02: zero-turn bypass exists');
  assert.equal(p02.evidence.necessity, 'zero-turn-unsat-proven', 'P02: proof status not frozen in JSON');
  log('PROOF P02 zero-turn exact-cover exhausted=true solutions=0');

  const p29 = levels.find(l => l.id === 29);
  const p29Terminal = replay(p29, p29.witness).state;
  assert.deepEqual(p29Terminal.cabinTurns, [1, 2]);
  assert.equal(p29Terminal.heldCabin, 1);
  for (const id of clutchAblations) {
    const level = levels.find(l => l.id === id);
    assert(level.gears && level.clutch && cabinsFor(level).length === 2);
    const relaxed = {...level, clutch: false, initialHeldCabin: null, pieces: level.pieces.map(p => ({...p, heavy: false}))};
    assert.equal(newAttempt(relaxed).heldCabin, null);
    // Without a lock, either active side changes phases by (+1,-1).
    // Placements, single-piece rotations and returns do not change phases;
    // undo restores a previously reachable phase. Thus every reachable
    // terminal has phaseSum=0, even with arbitrarily many actions.
    // Allowing heavy pieces every rotation is a strict over-approximation:
    // exhausting this larger terminal set proves the real no-lock set empty.
    for (let left = 0; left < 4; left++) {
      const right = (4 - left) % 4;
      const fixed = lockedAtPhase(level, [left, right]);
      const result = staticSearch(relaxed, {fixed, limit: 1});
      assert(result.exhausted && result.solutions.length === 0, `${level.localId}: clutch-free phase ${left},${right} has relaxed tiling`);
      log(`PROOF ${level.localId} clutch-free phase=[${left},${right}] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true`);
    }
    assert.equal(level.evidence.necessity, 'clutch-required-by-phase-invariant-and-relaxed-exact-cover', `${level.localId}: proof status not frozen in JSON`);
    log(`PROOF ${level.localId} every clutch-free turn preserves (left+right) mod 4; all four reachable phases exhausted with heavy rotations relaxed`);
  }

  const p15 = levels.find(l => l.id === 15);
  const crossTerminal = replay(p15, p15.witness).state;
  const cross = occupied(p15.pieces.find(p => p.id === 'D'), crossTerminal.placements.D);
  assert(cross.some(([x]) => x < 3) && cross.some(([x]) => x >= 3), 'P15: terminal is not cross-seam');
  assert(complete(p15, crossTerminal.placements), 'P15: cross-seam terminal rejected');
  const undoState = replay(p15, [{type: 'turnCabin', index: 0}, {type: 'place', id: 'D', x: 0, y: 1}]).state;
  assert(undo(undoState, p15), 'P15: undo failed');
  const undoHealed = replay(p15, [{type: 'turnCabin', index: 1}, {type: 'place', id: 'D', x: 0, y: 1}, {type: 'place', id: 'C', x: 1, y: 0}], undoState).state;
  assert(complete(p15, undoHealed.placements), 'P15: undo recovery failed');
  log('PASS P15 legal cross-seam terminal accepted; undo restores pre-placement and recovery completes');

  const fingerprints = [];
  let isomorphismPairs = 0;
  for (const level of levels) {
    const signature = canonicalTerminal(level);
    for (const prior of fingerprints) {
      assert.notEqual(signature, prior.signature, `${level.localId}: terminal is isomorphic to ${prior.id}`);
      isomorphismPairs++;
    }
    fingerprints.push({ id: level.localId, signature });
    log(`PASS ${level.localId} non-isomorphic terminal fingerprint=${sha(signature).slice(0, 16)}`);
  }
  assert.equal(isomorphismPairs, expectedIds.length * (expectedIds.length - 1) / 2);

  log(`SUMMARY PASS levels=${levels.length} witnesses=${levels.length} counterexamples=${levels.reduce((n, l) => n + l.counterexamples.length, 0)} cabinAblations=${cabinAblations.length} zeroTurn=2 clutchInvariant=${clutchAblations.length} isomorphismPairs=${isomorphismPairs} optimal=unproven humanPlaytest=not-run`);
} catch (error) {
  log(`SUMMARY FAIL ${error.stack}`);
  process.exitCode = 1;
} finally {
  const scope = expectedIds.map(id => `P${String(id).padStart(2, '0')}`).join('、');
  const report = `# Packing Batch 2 验证报告\n\n- 一键命令为 \`node docs/review/level-design-staging/packing/verify/verify-packing.mjs\`。\n- Node \`${process.version}\`，真实规则由 \`demo/core.js\` 导入，完备对照使用 \`verify/packing-search.mjs\`。\n- 当前验证范围为 ${scope}。\n- 真人、视觉、Godot 原生及实体触控未运行。每关最少动作均未认证。\n- 无舱完备对照强制覆盖除 P01/P02/P10 外全部 27 关；普通伙伴允许所有朝向，重型保持初始朝向，固定伙伴保持初态，穷尽全部满载摆法为零。\n- P25/P26/P27/P29 的无锁对照以相位和不变量枚举四个可能相位，并放宽重型为全部朝向；更大的终局集合仍穷尽零解，证明完整无锁路径不存在。\n- P28 单列零次转舱穷尽零解，并回放保留初始右锁、零换锁的真实见证。P02 的零次单体旋转对照另列。\n\n## 完整实跑日志\n\n\`\`\`text\n${logs.join('\n')}\n\`\`\`\n`;
  fs.writeFileSync(path.join(here, 'verification-report.md'), report);
}
