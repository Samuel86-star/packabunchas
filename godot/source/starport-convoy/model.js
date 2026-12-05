// Grid direction names describe ports on a cell, not the direction of arrival.
export const DIRS = Object.freeze({ N: 1, E: 2, S: 4, W: 8 });
const directions = [
  { name: 'N', bit: 1, dx: 0, dy: -1, opposite: 4 },
  { name: 'E', bit: 2, dx: 1, dy: 0, opposite: 8 },
  { name: 'S', bit: 4, dx: 0, dy: 1, opposite: 1 },
  { name: 'W', bit: 8, dx: -1, dy: 0, opposite: 2 },
];
export const cellKey = (x, y) => `${x},${y}`;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const record = x => x && typeof x === 'object' && !Array.isArray(x);
const ports = mask => directions.filter(d => mask & d.bit);
const failure = (code, reason) => ({ ok: false, code, reason });
const inside = (level, x, y) => Number.isSafeInteger(x) && Number.isSafeInteger(y) && x >= 0 && y >= 0 && x < level.w && y < level.h;
const parseKey = k => {
  if (!/^(0|[1-9]\d*),(0|[1-9]\d*)$/.test(k)) return null;
  return k.split(',').map(Number);
};
const validMask = m => Number.isInteger(m) && m > 0 && m <= 15;

function inspectLevel(level) {
  if (!record(level) || !Number.isSafeInteger(level.w) || !Number.isSafeInteger(level.h) || level.w < 1 || level.h < 1 || !Array.isArray(level.ships) || !level.ships.length || !Array.isArray(level.order) || !record(level.exit) || !inside(level, level.exit.x, level.exit.y)) return failure('invalid', '题面格式无效');
  if ((level.blocks != null && !Array.isArray(level.blocks)) || (level.fixed != null && !record(level.fixed)) || (level.junctions != null && !record(level.junctions)) || (own(level, 'stops') && !record(level.stops)) || (level.initial != null && !record(level.initial)) || (level.budget != null && (!Number.isSafeInteger(level.budget) || level.budget < 0))) return failure('invalid', '题面格式无效');
  const blocks = new Set();
  for (const p of level.blocks || []) {
    if (!Array.isArray(p) || p.length !== 2 || !inside(level, ...p) || blocks.has(cellKey(...p))) return failure('invalid', '障碍位置无效');
    blocks.add(cellKey(...p));
  }
  const ids = new Set(), sources = new Set();
  for (const s of level.ships) {
    if (!record(s) || typeof s.id !== 'string' || !s.id || ids.has(s.id) || !inside(level, s.x, s.y)) return failure('invalid', '出发点无效');
    const k = cellKey(s.x, s.y);
    if (blocks.has(k) || sources.has(k) || k === cellKey(level.exit.x, level.exit.y)) return failure('invalid', '出发点重叠');
    ids.add(s.id); sources.add(k);
  }
  if (blocks.has(cellKey(level.exit.x, level.exit.y)) || level.order.length !== ids.size || new Set(level.order).size !== ids.size || level.order.some(id => !ids.has(id))) return failure('invalid', '归队次序无效');
  const fixed = { ...(level.fixed || {}) };
  for (const [k, j] of Object.entries(level.junctions || {})) {
    const p = parseKey(k);
    if (!p || !inside(level, ...p) || blocks.has(k) || sources.has(k) || k === cellKey(level.exit.x, level.exit.y) || !record(j) || !Array.isArray(j.inputs) || j.inputs.length !== 2 || !j.inputs.every(d => own(DIRS, d)) || !own(DIRS, j.output) || new Set([...j.inputs, j.output]).size !== 3) return failure('invalid', '汇口格式无效');
    const mask = [...j.inputs, j.output].reduce((m, d) => m | DIRS[d], 0);
    if (own(fixed, k) && fixed[k] !== mask) return failure('invalid', '固定轨与汇口不一致');
    Object.defineProperty(fixed, k, { value: mask, writable: true, enumerable: true, configurable: true });
  }
  for (const [k, mask] of Object.entries(level.stops || {})) {
    const p = parseKey(k);
    if (!p || !inside(level, ...p) || blocks.has(k) || sources.has(k) || k === cellKey(level.exit.x, level.exit.y) || own(level.junctions || {}, k) || ![5, 10].includes(mask) || (own(fixed, k) && fixed[k] !== mask)) return failure('invalid', '停靠台格式无效');
    Object.defineProperty(fixed, k, { value: mask, writable: true, enumerable: true, configurable: true });
  }
  for (const [k, mask] of Object.entries(fixed)) {
    const p = parseKey(k);
    if (!p || !inside(level, ...p) || blocks.has(k) || !validMask(mask) || ports(mask).length > (own(level.junctions || {}, k) ? 3 : (sources.has(k) || k === cellKey(level.exit.x, level.exit.y) ? 1 : 2))) return failure('invalid', '固定轨格式无效');
  }
  return { ok: true, fixed, blocks, sources, exitKey: cellKey(level.exit.x, level.exit.y) };
}

export function initialTracks(level) {
  return { ...(level?.initial || {}) };
}

export function validateTracks(level, tracks) {
  const info = inspectLevel(level);
  if (!info.ok) return info;
  if (!record(tracks)) return failure('invalid', '轨道格式无效');
  for (const [k, mask] of Object.entries(tracks)) {
    const p = parseKey(k);
    if (!p || !inside(level, ...p) || info.blocks.has(k) || own(info.fixed, k) || !validMask(mask)) return failure('invalid', '轨道位置或端口无效');
    const max = info.sources.has(k) || k === info.exitKey ? 1 : 2;
    if (ports(mask).length > max) return failure('degree', '轨道端口过多');
  }
  if (level.budget != null && Object.keys(tracks).length > level.budget) return failure('budget', '轨道格数超过预算');
  return { ok: true };
}

export function applyStroke(level, tracks, cells, options = {}) {
  if (!record(options)) return { ...failure('invalid', '笔画选项无效'), tracks };
  const { erase = false } = options;
  const valid = validateTracks(level, tracks);
  if (!valid.ok) return { ...valid, tracks };
  const info = inspectLevel(level);
  if (!Array.isArray(cells) || !cells.length || typeof erase !== 'boolean') return { ...failure('invalid', '笔画无效'), tracks };
  const seen = new Set();
  for (let i = 0; i < cells.length; i++) {
    const p = cells[i];
    if (!Array.isArray(p) || p.length !== 2 || !inside(level, ...p) || info.blocks.has(cellKey(...p))) return { ...failure('blocked', '不能在此处铺轨'), tracks };
    const k = cellKey(...p);
    if (seen.has(k)) return { ...failure('stroke', '笔画不能自交'), tracks };
    seen.add(k);
    if (i && Math.abs(p[0] - cells[i - 1][0]) + Math.abs(p[1] - cells[i - 1][1]) !== 1) return { ...failure('stroke', '轨道必须相邻'), tracks };
    if (erase && own(info.fixed, k)) return { ...failure('fixed', '固定轨道不能擦除'), tracks };
  }
  const next = { ...tracks };
  if (erase) {
    for (const [x, y] of cells) {
      delete next[cellKey(x, y)];
      for (const d of directions) {
        const nk = cellKey(x + d.dx, y + d.dy);
        if (own(next, nk)) {
          next[nk] &= ~d.opposite;
          if (!next[nk]) delete next[nk];
        }
      }
    }
  } else {
    for (let i = 1; i < cells.length; i++) {
      const [x, y] = cells[i - 1], [nx, ny] = cells[i];
      const d = directions.find(v => x + v.dx === nx && y + v.dy === ny);
      for (const [k, bit] of [[cellKey(x, y), d.bit], [cellKey(nx, ny), d.opposite]]) {
        if (own(info.fixed, k)) {
          if (!(info.fixed[k] & bit)) return { ...failure('fixed', '固定轨道没有这个接口'), tracks };
        } else Object.defineProperty(next, k, { value: (own(next, k) ? next[k] : 0) | bit, writable: true, enumerable: true, configurable: true });
      }
    }
  }
  const result = validateTracks(level, next);
  return result.ok ? { ok: true, tracks: next } : { ...result, tracks };
}

export function simulate(level, tracks) {
  const valid = validateTracks(level, tracks);
  if (!valid.ok) return { status: 'failure', frames: [], error: { code: valid.code, message: valid.reason, cells: [], tick: 0 }, arrivals: [], ticks: 0 };
  const info = inspectLevel(level);
  const maskAt = (x, y) => {
    const k = cellKey(x, y);
    return own(info.fixed, k) ? info.fixed[k] : own(tracks, k) ? tracks[k] : 0;
  };
  const junctionAt = (x, y) => {
    const junctions = level.junctions || {}, k = cellKey(x, y);
    return own(junctions, k) ? junctions[k] : null;
  };
  const hasStops = Object.keys(level.stops || {}).length > 0;
  let boats = level.ships.map(s => ({ id: s.id, x: s.x, y: s.y, arrived: false, ...(hasStops ? { wait: 0 } : {}) })).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  let arrivals = [];
  const frames = [{ tick: 0, boats: boats.map(b => ({ ...b })), arrivals: [] }];
  const seen = new Set();
  const fail = (code, message, cells, tick, attempts) => ({ status: 'failure', frames, error: { code, message, cells, tick, ...(attempts ? { attempts } : {}) }, arrivals: [...arrivals], ticks: frames.length - 1 });
  for (let tick = 1; ; tick++) {
    const state = JSON.stringify([boats.map(b => [b.id, b.x, b.y, b.dir || null, b.arrived, ...(hasStops ? [b.wait] : [])]), arrivals]);
    if (seen.has(state)) return fail('cycle', '当前路线会一直绕行', boats.filter(b => !b.arrived).map(b => [b.x, b.y]), tick);
    seen.add(state);
    const attempts = [], bad = [];
    for (const b of boats) {
      if (b.arrived) continue;
      if (b.wait) {
        attempts.push({ id: b.id, from: [b.x, b.y], to: [b.x, b.y], dir: b.dir, wait: true });
        continue;
      }
      const mask = maskAt(b.x, b.y), junction = junctionAt(b.x, b.y);
      let outgoing;
      if (!b.dir) outgoing = ports(mask)[0];
      else {
        const entered = directions.find(d => d.name === b.dir).opposite;
        if (!(mask & entered)) { bad.push([b.x, b.y]); continue; }
        if (junction) {
          if (!junction.inputs.some(name => DIRS[name] === entered)) { bad.push([b.x, b.y]); continue; }
          outgoing = directions.find(d => d.name === junction.output);
        } else outgoing = ports(mask).find(d => d.bit !== entered);
      }
      if (!outgoing) { bad.push([b.x, b.y]); continue; }
      const x = b.x + outgoing.dx, y = b.y + outgoing.dy;
      attempts.push({ id: b.id, from: [b.x, b.y], to: [x, y], dir: outgoing.name });
      const j = junctionAt(x, y);
      if (!inside(level, x, y) || info.blocks.has(cellKey(x, y)) || !(maskAt(x, y) & outgoing.opposite) || (j && !j.inputs.some(name => DIRS[name] === outgoing.opposite))) bad.push([x, y]);
    }
    const collisions = [];
    for (let i = 0; i < attempts.length; i++) for (let j = i + 1; j < attempts.length; j++) {
      const a = attempts[i], b = attempts[j];
      if (a.to[0] === b.to[0] && a.to[1] === b.to[1]) collisions.push(a.to);
      else if (a.to[0] === b.from[0] && a.to[1] === b.from[1] && b.to[0] === a.from[0] && b.to[1] === a.from[1]) collisions.push(a.to, b.to);
    }
    if (bad.length) {
      const cells = [...new Map([...bad, ...collisions].map(p => [cellKey(...p), p])).values()];
      return fail('broken', '轨道未接通或汇口方向不对', cells, tick, attempts);
    }
    if (collisions.length) {
      const rearEnd = attempts.some(a => a.wait && collisions.some(p => p[0] === a.to[0] && p[1] === a.to[1]));
      return fail('collision', rearEnd ? '前车停一拍，后车追上啦。' : '小艇在同一时刻相遇', collisions, tick, attempts);
    }
    const arriving = attempts.filter(a => cellKey(...a.to) === info.exitKey);
    if (arriving.some((a, i) => level.order[arrivals.length + i] !== a.id)) return fail('order', '归队顺序不对', arriving.map(a => a.to), tick, attempts);
    const byId = new Map(attempts.map(a => [a.id, a]));
    boats = boats.map(b => {
      const a = byId.get(b.id);
      return a ? { id: b.id, x: a.to[0], y: a.to[1], dir: a.dir, arrived: cellKey(...a.to) === info.exitKey, ...(hasStops ? { wait: !a.wait && own(level.stops, cellKey(...a.to)) ? 1 : 0 } : {}) } : { ...b };
    });
    arrivals = [...arrivals, ...arriving.map(a => a.id)];
    frames.push({ tick, boats: boats.map(b => ({ ...b })), arrivals: [...arrivals] });
    if (arrivals.length === boats.length) return { status: 'success', frames, error: null, arrivals, ticks: tick };
  }
}
