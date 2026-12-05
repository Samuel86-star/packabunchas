import {orient, occupied, validLayout, cabinPose, cabinsFor} from '../../../../../demo/core.js';

export const pose = (x, y, r = 0) => ({x, y, r});
export const cells = (w, h, omit = []) => {
  const blocked = new Set(omit.map(([x, y]) => `${x},${y}`));
  return Array.from({length: w * h}, (_, i) => [i % w, Math.floor(i / w)]).filter(([x, y]) => !blocked.has(`${x},${y}`));
};
export const piece = (id, cells, extra = {}) => ({id, cells, initialRotation: 0, color: ['#f4dfb5', '#9b6b43'], ...extra});

export function staticSearch(level, {fixed = {}, initialRotations = false, limit = 1} = {}) {
  const board = new Set(level.board.map(([x, y]) => `${x},${y}`));
  const total = level.pieces.reduce((sum, p) => sum + p.cells.length, 0);
  if (total !== board.size || !validLayout(level, fixed)) return {solutions: [], exhausted: true};
  const remaining = level.pieces.filter(p => !fixed[p.id]);
  const used = new Set();
  for (const p of level.pieces) if (fixed[p.id]) for (const [x, y] of occupied(p, fixed[p.id])) used.add(`${x},${y}`);
  const placements = new Map();
  for (const p of remaining) {
    const rotations = initialRotations || p.heavy ? [p.initialRotation] : [0, 1, 2, 3];
    const seen = new Set();
    const list = [];
    for (const r of rotations) for (let y = 0; y < level.height; y++) for (let x = 0; x < level.width; x++) {
      const at = {x, y, r};
      const occupiedCells = occupied(p, at);
      const shapeKey = occupiedCells.map(([a, b]) => `${a},${b}`).sort().join(';');
      if (seen.has(shapeKey)) continue;
      seen.add(shapeKey);
      if (occupiedCells.every(([a, b]) => board.has(`${a},${b}`))) list.push({id: p.id, pose: at, cells: occupiedCells.map(([a, b]) => `${a},${b}`)});
    }
    placements.set(p.id, list);
  }
  const solutions = [];
  function visit(ids, solution) {
    if (solutions.length >= limit) return;
    if (!ids.length) {
      if (used.size === board.size) solutions.push({...fixed, ...solution});
      return;
    }
    let best = null;
    for (const id of ids) {
      const options = placements.get(id).filter(c => c.cells.every(k => !used.has(k)));
      if (!options.length) return;
      if (!best || options.length < best.length) best = options;
    }
    for (const option of best) {
      option.cells.forEach(k => used.add(k));
      visit(ids.filter(id => id !== option.id), {...solution, [option.id]: option.pose});
      option.cells.forEach(k => used.delete(k));
      if (solutions.length >= limit) return;
    }
  }
  visit(remaining.map(p => p.id), {});
  return {solutions, exhausted: solutions.length < limit};
}

export function lockedAtPhase(level, turns) {
  const cabins = cabinsFor(level);
  return Object.fromEntries(level.pieces.filter(p => p.locked).map(p => [p.id, cabinPose(p, level.initialPlacements[p.id], cabins[p.cabinIndex ?? 0], turns[p.cabinIndex ?? 0])]));
}

export function solveAtPhases(level, phases, options = {}) {
  for (const turns of phases) {
    const fixed = lockedAtPhase(level, turns);
    const result = staticSearch(level, {...options, fixed});
    if (result.solutions.length) return {turns, solution: result.solutions[0], all: result.solutions};
  }
  return null;
}

export function ascii(level, solution) {
  const grid = Array.from({length: level.height}, () => Array(level.width).fill('#'));
  for (const [x, y] of level.board) grid[y][x] = '.';
  for (const p of level.pieces) {
    const at = solution[p.id];
    if (!at) continue;
    for (const [x, y] of occupied(p, at)) grid[y][x] = p.id;
  }
  return grid.map(row => row.join('')).join('\n');
}

export function inverseCabin(p, at, cabin, turns = 1) {
  return cabinPose(p, at, cabin, (4 - turns) % 4);
}
