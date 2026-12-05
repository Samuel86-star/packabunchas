// Traditional fixed-frame jigsaw rules. No renderer, image assets or storage I/O.
export const RULES_VERSION = 1;
export const SAVE_VERSION = 1;
const clone = value => JSON.parse(JSON.stringify(value));
function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const turnOK = value => Number.isInteger(value) && value >= 0 && value < 4;
const pieceID = (row, col) => `r${row}c${col}`;
const sameIDs = (a, b) => Array.isArray(a) && a.length === b.length && new Set(a).size === b.length && a.every(id => b.includes(id));

// All points are in source-image grid units (one cell = one unit). Internal
// seams use the same modest bulb profile, not unique mechanical answer keys.
function seam(id, x, y, vertical, sign) {
  const point = (along, normal) => vertical ? [x + normal * sign, y + along] : [x + along, y + normal * sign];
  return {
    id, sign, start: point(0, 0),
    commands: [
      ['lineTo', ...point(.35, 0)],
      ['bezierCurveTo', ...point(.43, 0), ...point(.43, .03), ...point(.40, .07)],
      ['bezierCurveTo', ...point(.28, .23), ...point(.72, .23), ...point(.60, .07)],
      ['bezierCurveTo', ...point(.57, .03), ...point(.57, 0), ...point(.65, 0)],
      ['lineTo', ...point(1, 0)],
    ],
  };
}

export function createPuzzle(config) {
  if (!record(config) || !/^jigsaw:\d{2}$/.test(config.id) || !Number.isInteger(config.version) || config.version < 1 ||
      !Number.isInteger(config.rows) || !Number.isInteger(config.cols) || config.rows < 1 || config.cols < 1 ||
      config.rows * config.cols < 2 || config.rows * config.cols > 100 ||
      !Number.isInteger(config.pageSize) || config.pageSize < 1) throw Error('Invalid jigsaw configuration');
  const {id, version, rows, cols, pageSize} = config;
  const ids = Array.from({length: rows * cols}, (_, i) => pieceID(Math.floor(i / cols), i % cols));
  const preplaced = config.preplaced ?? [];
  const initialTurns = config.initialTurns ?? {};
  if (!Array.isArray(preplaced) || new Set(preplaced).size !== preplaced.length || preplaced.length >= ids.length ||
      preplaced.some(p => !ids.includes(p)) || !record(initialTurns) ||
      Object.entries(initialTurns).some(([p, t]) => !ids.includes(p) || !turnOK(t) || (preplaced.includes(p) && t !== 0))) throw Error('Invalid jigsaw initial pieces');
  const trayIDs = ids.filter(p => !preplaced.includes(p));
  if (!sameIDs(config.trayOrder, trayIDs)) throw Error('Tray order must contain every loose piece exactly once');
  // Authored cuts are complete per-piece polarity maps. Validate both owners
  // before constructing the one shared curve; never repair inconsistent input.
  const cuts = config.edges;
  if (cuts !== undefined) {
    if (!record(cuts) || !sameIDs(Object.keys(cuts), ids)) throw Error('Invalid jigsaw cut coverage');
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const cut = cuts[pieceID(row, col)];
      if (!record(cut) || !sameIDs(Object.keys(cut), ['top', 'right', 'bottom', 'left'])) throw Error('Invalid jigsaw cut sides');
      for (const [side, boundary] of [['top', row === 0], ['right', col === cols - 1], ['bottom', row === rows - 1], ['left', col === 0]]) {
        if (boundary ? cut[side] !== 0 : ![-1, 1].includes(cut[side])) throw Error('Invalid jigsaw cut boundary');
      }
      if (col > 0 && cuts[pieceID(row, col - 1)].right !== -cut.left) throw Error('Noncomplementary jigsaw cut');
      if (row > 0 && cuts[pieceID(row - 1, col)].bottom !== -cut.top) throw Error('Noncomplementary jigsaw cut');
    }
  }
  const seams = {};
  for (let row = 1; row < rows; row++) for (let col = 0; col < cols; col++) {
    const key = `h:${row}:${col}`;
    seams[key] = seam(key, col, row, false, cuts ? -cuts[pieceID(row, col)].top : (row + col) % 2 ? 1 : -1);
  }
  for (let row = 0; row < rows; row++) for (let col = 1; col < cols; col++) {
    const key = `v:${row}:${col}`;
    seams[key] = seam(key, col, row, true, cuts ? -cuts[pieceID(row, col)].left : (row + col) % 2 ? -1 : 1);
  }
  const pieces = ids.map((piece, i) => {
    const row = Math.floor(i / cols), col = i % cols;
    const edge = (key, reverse, outward) => key ? {seam: key, reverse, polarity: seams[key].sign * outward} : {seam: null, reverse: false, polarity: 0};
    return {
      id: piece, row, col, preplaced: preplaced.includes(piece), initialTurn: initialTurns[piece] ?? 0,
      edges: {
        top: edge(row > 0 ? `h:${row}:${col}` : null, false, -1),
        right: edge(col + 1 < cols ? `v:${row}:${col + 1}` : null, false, 1),
        bottom: edge(row + 1 < rows ? `h:${row + 1}:${col}` : null, true, 1),
        left: edge(col > 0 ? `v:${row}:${col}` : null, true, -1),
      },
    };
  });
  const level = {id, version, rulesVersion: RULES_VERSION, rows, cols, pageSize, pieces, seams, trayOrder: [...config.trayOrder]};
  // Full normalized identity, rather than a lossy hash, also detects an author
  // changing a frozen layout without bumping its declared version.
  level.signature = JSON.stringify(level);
  return freeze(level);
}

function reversedCommands(edge) {
  let from = edge.start;
  const segments = edge.commands.map(command => {
    const segment = {from, command};
    from = command.slice(-2);
    return segment;
  });
  return segments.reverse().map(({from: start, command}) => command[0] === 'lineTo' ? ['lineTo', ...start] :
    ['bezierCurveTo', ...command.slice(3, 5), ...command.slice(1, 3), ...start]);
}

// Canvas-compatible commands in the complete source image's coordinate system.
// At turn 0, clip with this path and draw the SAME full image at (0, 0).
// Nonzero turns rotate about the source cell centre. The renderer must apply
// that same rotation to the image, or use turn 0 under one shared Canvas
// transform for both path and image; rotating only the clipping path is wrong.
export function piecePath(level, id, turn = 0) {
  const p = level.pieces.find(piece => piece.id === id);
  if (!p || !turnOK(turn)) throw Error('Invalid piece or turn');
  const {row: r, col: c} = p;
  const commands = [['moveTo', c, r]];
  for (const [side, end] of [['top', [c + 1, r]], ['right', [c + 1, r + 1]], ['bottom', [c, r + 1]], ['left', [c, r]]]) {
    const edge = p.edges[side];
    commands.push(...(edge.seam ? edge.reverse ? reversedCommands(level.seams[edge.seam]) : clone(level.seams[edge.seam].commands) : [['lineTo', ...end]]));
  }
  commands.push(['closePath']);
  return commands.map(([method, ...coordinates]) => {
    const transformed = [];
    for (let i = 0; i < coordinates.length; i += 2) {
      let x = coordinates[i] - c - .5, y = coordinates[i + 1] - r - .5;
      for (let t = 0; t < turn; t++) [x, y] = [-y, x];
      transformed.push(x + c + .5, y + r + .5);
    }
    return [method, ...transformed];
  });
}

export function create(level) {
  return {
    pieces: Object.fromEntries(level.pieces.map(p => [p.id, {turn: p.initialTurn, placed: p.preplaced}])),
    page: 0, selected: null, history: [],
  };
}
function snapshot(state) {
  return {pieces: clone(state.pieces), page: state.page, selected: state.selected};
}
export function candidatePage(level, state) {
  const ids = level.trayOrder.filter(id => !state.pieces[id].placed);
  const pageCount = Math.max(1, Math.ceil(ids.length / level.pageSize));
  return {page: state.page, pageCount, ids: ids.slice(state.page * level.pageSize, (state.page + 1) * level.pageSize)};
}
export function status(level, state) {
  const placed = level.pieces.filter(p => state.pieces[p.id].placed).length;
  return {placed, total: level.pieces.length, complete: placed === level.pieces.length};
}

// Pointer position means dragged PIECE CENTRE, not the finger position; the UI
// must subtract the initial grab offset. Distances/tolerance are display pixels.
// Search ALL slots before rule validation, including occupied and wrong slots.
export function nearestSlot(level, point, frame, tolerance) {
  if (!record(point) || !record(frame) || ![point.x, point.y, frame.x, frame.y, frame.width, frame.height, tolerance].every(Number.isFinite) ||
      frame.width <= 0 || frame.height <= 0 || tolerance < 0) return {ok: false, reason: 'invalid-release'};
  const candidates = level.pieces.map(p => ({row: p.row, col: p.col,
    distance: Math.hypot(point.x - (frame.x + (p.col + .5) * frame.width / level.cols), point.y - (frame.y + (p.row + .5) * frame.height / level.rows))})).sort((a, b) => a.distance - b.distance);
  if (candidates[0].distance > tolerance) return {ok: false, reason: 'outside-tolerance'};
  if (Math.abs(candidates[0].distance - candidates[1].distance) <= 1e-9) return {ok: false, reason: 'ambiguous-slot'};
  return {ok: true, row: candidates[0].row, col: candidates[0].col};
}

export function reduce(level, state, action) {
  const no = reason => ({state, ok: false, reason});
  if (!record(action)) return no('invalid-action');
  if (action.type === 'undo') {
    if (!state.history.length) return no('initial-state');
    return {state: {...clone(state.history.at(-1)), history: state.history.slice(0, -1)}, ok: true};
  }
  if (action.type === 'page') {
    if (!Number.isInteger(action.page) || action.page < 0 || action.page >= candidatePage(level, state).pageCount) return no('invalid-page');
    return action.page === state.page ? no('unchanged') : {state: {...state, page: action.page}, ok: true};
  }
  if (action.type === 'select' && action.id === null) return state.selected === null ? no('unchanged') : {state: {...state, selected: null}, ok: true};
  const id = action.id ?? state.selected, piece = level.pieces.find(p => p.id === id);
  if (!piece) return no('unknown-piece');
  if (state.pieces[id].placed) return no('locked-piece');
  if (action.type === 'select') return state.selected === id ? no('unchanged') : {state: {...state, selected: id}, ok: true};
  if (action.type === 'rotate') return {state: {...state, pieces: {...state.pieces, [id]: {...state.pieces[id], turn: (state.pieces[id].turn + 1) % 4}}}, ok: true};
  let row = action.row, col = action.col;
  if (action.type === 'release') {
    const target = nearestSlot(level, action.point, action.frame, action.tolerance);
    if (!target.ok) return no(target.reason);
    ({row, col} = target);
  } else if (action.type !== 'place') return no('invalid-action');
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row >= level.rows || col < 0 || col >= level.cols) return no('invalid-slot');
  if (state.pieces[pieceID(row, col)].placed) return no('occupied-slot');
  if (piece.row !== row || piece.col !== col) return no('wrong-slot');
  if (state.pieces[id].turn !== 0) return no('wrong-turn');
  const next = {...state, pieces: {...state.pieces, [id]: {turn: 0, placed: true}}, selected: state.selected === id ? null : state.selected, history: [...state.history, snapshot(state)]};
  next.page = Math.min(next.page, candidatePage(level, next).pageCount - 1);
  return {state: next, ok: true};
}

function validSnapshot(level, state) {
  if (!record(state) || !record(state.pieces) || !sameIDs(Object.keys(state.pieces), level.pieces.map(p => p.id))) return false;
  for (const p of level.pieces) {
    const value = state.pieces[p.id];
    if (!record(value) || !sameIDs(Object.keys(value), ['turn', 'placed']) || !turnOK(value.turn) || typeof value.placed !== 'boolean' ||
        (p.preplaced && !value.placed) || (value.placed && value.turn !== 0)) return false;
  }
  return Number.isInteger(state.page) && state.page >= 0 && state.page < candidatePage(level, state).pageCount &&
    (state.selected === null || (typeof state.selected === 'string' && Object.hasOwn(state.pieces, state.selected) && !state.pieces[state.selected].placed));
}
export function validateState(level, state) {
  if (!validSnapshot(level, state) || !sameIDs(Object.keys(state), ['pieces', 'page', 'selected', 'history']) || !Array.isArray(state.history) ||
      state.history.length !== status(level, state).placed - level.pieces.filter(p => p.preplaced).length) return false;
  const chain = [...state.history, state];
  for (let i = 0; i < state.history.length; i++) {
    const before = chain[i], after = chain[i + 1];
    if (!validSnapshot(level, before) || !sameIDs(Object.keys(before), ['pieces', 'page', 'selected']) ||
        (i === 0 && level.pieces.some(p => before.pieces[p.id].placed !== p.preplaced))) return false;
    const added = level.pieces.filter(p => !before.pieces[p.id].placed && after?.pieces?.[p.id]?.placed);
    if (added.length !== 1 || before.pieces[added[0].id].turn !== 0 ||
        level.pieces.some(p => before.pieces[p.id].placed && !after?.pieces?.[p.id]?.placed)) return false;
  }
  return true;
}
export function serialize(level, state) {
  if (!validateState(level, state)) throw Error('Invalid jigsaw state');
  return JSON.stringify({version: SAVE_VERSION, rulesVersion: RULES_VERSION, levelId: level.id, levelVersion: level.version, signature: level.signature, state});
}
// A failed read returns no replacement state and never writes/deletes raw data.
// The host owns persistence, failure feedback and protection of the original.
export function restore(level, raw) {
  try {
    const saved = JSON.parse(raw);
    if (!record(saved) || saved.version !== SAVE_VERSION || saved.rulesVersion !== RULES_VERSION || saved.levelId !== level.id ||
        saved.levelVersion !== level.version || saved.signature !== level.signature || !validateState(level, saved.state)) return {ok: false, state: null, reason: 'incompatible-or-corrupt-save'};
    return {ok: true, state: saved.state};
  } catch {
    return {ok: false, state: null, reason: 'incompatible-or-corrupt-save'};
  }
}
