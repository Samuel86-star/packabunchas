import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

import { LEVELS } from '../starport-convoy/levels.js';
import { DIRS, applyStroke, cellKey, initialTracks, simulate } from '../starport-convoy/model.js';

const moves = [
  { name: 'N', opposite: 'S', dx: 0, dy: -1 },
  { name: 'E', opposite: 'W', dx: 1, dy: 0 },
  { name: 'S', opposite: 'N', dx: 0, dy: 1 },
  { name: 'W', opposite: 'E', dx: -1, dy: 0 },
];

export function canonicalGeometry(level) {
  const blocks = new Set(level.blocks.map(([x, y]) => cellKey(x, y)));
  const sources = new Set(level.ships.map(({ x, y }) => cellKey(x, y)));
  const sink = cellKey(level.exit.x, level.exit.y);
  const signatures = [];
  for (const reflection of [1, -1]) {
    for (let turns = 0; turns < 4; turns++) {
      const transform = (x, y) => {
        x *= reflection;
        for (let turn = 0; turn < turns; turn++) [x, y] = [-y, x];
        return [x, y];
      };
      const portMap = Object.fromEntries(moves.map(({ name, dx, dy }) => {
        const [tx, ty] = transform(dx, dy);
        return [name, moves.find((move) => move.dx === tx && move.dy === ty).name];
      }));
      const tiles = [];
      for (let y = 0; y < level.h; y++) {
        for (let x = 0; x < level.w; x++) {
          const key = cellKey(x, y);
          if (blocks.has(key)) continue;
          const junction = level.junctions[key];
          const fixed = level.fixed[key];
          let kind = '.';
          if (sources.has(key)) kind = 'source';
          else if (key === sink) kind = 'exit';
          if (junction) {
            kind += `:${junction.inputs.map((input) => portMap[input]).sort().join('')}>${portMap[junction.output]}`;
          } else if (fixed) {
            kind += `:${moves.filter(({ name }) => fixed & DIRS[name]).map(({ name }) => portMap[name]).sort().join('')}`;
          }
          tiles.push([...transform(x, y), kind]);
        }
      }
      const minX = Math.min(...tiles.map(([x]) => x));
      const minY = Math.min(...tiles.map(([, y]) => y));
      signatures.push(tiles.map(([x, y, kind]) => `${x - minX},${y - minY}=${kind}`).sort().join(';'));
    }
  }
  return signatures.sort()[0];
}

const PER_LENGTH = 8;
const VISITS_PER_SHIP = 60_000;
const COMBINATIONS_PER_BOARD = 20_000;
const pathKey = (path) => path.map(([x, y]) => cellKey(x, y)).join(';');

function sampleRoutes(level, ship, witness) {
  const { exit } = level;
  const sources = level.ships.filter(({ id }) => id !== ship.id);
  const blocked = new Set([...level.blocks, ...sources.map(({ x, y }) => [x, y])].map(([x, y]) => cellKey(x, y)));
  const start = [ship.x, ship.y];
  const path = [start];
  const occupied = new Set([cellKey(...start)]);
  const candidates = new Map([[pathKey(witness), witness]]);
  const minLength = Math.abs(ship.x - exit.x) + Math.abs(ship.y - exit.y);
  const maxLength = witness.length + 1;
  const initial = initialTracks(level);
  let visits = 0;
  for (let targetLength = minLength; targetLength <= maxLength && visits < VISITS_PER_SHIP; targetLength += 2) {
    let found = 0;
    function visit(x, y) {
      const distance = Math.abs(x - exit.x) + Math.abs(y - exit.y);
      const length = path.length - 1;
      if (length + distance > targetLength || found >= PER_LENGTH || visits >= VISITS_PER_SHIP) return;
      visits++;
      if (distance === 0) {
        if (length === targetLength && applyStroke(level, initial, path).ok) {
          candidates.set(pathKey(path), [...path]);
          found++;
        }
        return;
      }
      const key = cellKey(x, y);
      const fromJunction = level.junctions[key];
      for (const { name, opposite, dx, dy } of moves) {
        if (fromJunction && fromJunction.output !== name) continue;
        if (level.fixed[key] && !(level.fixed[key] & DIRS[name])) continue;
        const nextX = x + dx;
        const nextY = y + dy;
        if (nextX < 0 || nextY < 0 || nextX >= level.w || nextY >= level.h) continue;
        const next = cellKey(nextX, nextY);
        if (occupied.has(next) || blocked.has(next)) continue;
        const toJunction = level.junctions[next];
        if (toJunction && !toJunction.inputs.includes(opposite)) continue;
        if (level.fixed[next] && !(level.fixed[next] & DIRS[opposite])) continue;
        path.push([nextX, nextY]);
        occupied.add(next);
        visit(nextX, nextY);
        occupied.delete(next);
        path.pop();
      }
    }
    visit(...start);
  }
  return { candidates: [...candidates.values()], capped: visits >= VISITS_PER_SHIP };
}

export function reviewChoices(level) {
  const unlimited = { ...level, budget: null };
  const samples = level.ships.map((ship, index) => sampleRoutes(unlimited, ship, level.solution[index]));
  const outcomes = { success: 0, degree: 0, collision: 0, order: 0, budget: 0 };
  const arrivals = new Set();
  let attempts = 0;
  function visit(index, tracks) {
    for (const path of samples[index].candidates) {
      if (attempts >= COMBINATIONS_PER_BOARD) return;
      attempts++;
      const edit = applyStroke(level, tracks, path);
      if (!edit.ok) {
        outcomes[edit.code] = (outcomes[edit.code] ?? 0) + 1;
      } else if (index + 1 < samples.length) {
        visit(index + 1, edit.tracks);
      } else {
        const replay = simulate(level, edit.tracks);
        const outcome = replay.error?.code ?? 'success';
        outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
        if (replay.status === 'success') {
          arrivals.add(replay.frames.map(({ arrivals: list }) => list.length).join(''));
        }
      }
    }
  }
  visit(0, initialTracks(level));
  return {
    routes: samples.map(({ candidates }) => candidates.length),
    outcomes,
    timings: arrivals.size,
    capped: samples.some(({ capped }) => capped) || attempts >= COMBINATIONS_PER_BOARD,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assert.equal(new Set(LEVELS.map(canonicalGeometry)).size, LEVELS.length, '题面几何出现旋转或镜像重复');
  const rows = LEVELS.map((level) => {
    const { routes, outcomes, timings, capped } = reviewChoices(level);
    assert.ok(outcomes.success, `第${level.id}关的见证在采样中未复现`);
    return {
      关卡: level.id,
      单艇候选: routes.join('/'),
      成功组合: outcomes.success,
      成功节拍: timings,
      接口拒绝: outcomes.degree,
      同拍冲突: outcomes.collision,
      顺序错误: outcomes.order,
      超预算拒绝: outcomes.budget,
      达到总上限: capped ? '是' : '',
    };
  });
  console.table(rows);
}
