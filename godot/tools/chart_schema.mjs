// Shared deterministic staging -> candidate rule mapping. No disk writes or release side effects.
import assert from 'node:assert/strict';
import {createPuzzle} from '../../demo/phase-one/jigsaw.js';
import {PHASE_ONE_ROUTE as planningRoute} from '../../demo/phase-one/route-data.js';
const pick = (obj, keys) => Object.fromEntries(keys.split(' ').filter(k => Object.hasOwn(obj, k)).map(k => [k, obj[k]]));

export function convertChart(raw) {
  assert.match(raw.id, /^jigsaw:(0[1-9]|[12][0-9]|30)$/);
  const number = Number(raw.id.split(':')[1]);
  const localId = 'J' + String(number).padStart(2, '0');
  const chapterId = Math.ceil(number / 6);
  const key = raw.id;
  const meta = {number, localId, key, chapterId, title: raw.title};
  assert([localId, 'ch' + chapterId + '-' + localId.toLowerCase()].includes(raw.localId), key + ': mismatched local ID');
  assert.equal(raw.pageSize, 3);
  assert(raw.edges && typeof raw.edges === 'object', localId + ': explicit authored cuts required');
  const puzzle = createPuzzle(raw);
  const ids = puzzle.pieces.map(p => p.id);
  const sameIds = (actual, expected, label) => assert.deepEqual([...actual].sort(), [...expected].sort(), localId + ': ' + label);
  sameIds(Object.keys(raw.initialTurns), ids, 'explicit initial turns');
  sameIds([...raw.preplaced, ...raw.trayOrder], ids, 'preset/tray exact coverage');
  sameIds(raw.composition.map(p => p.id), ids, 'composition exact coverage');
  sameIds(Object.keys(raw.hints), raw.trayOrder, 'loose-piece hints exact coverage');
  assert.equal(raw.openingAnchors.length, 2, localId + ': two openings');
  assert.equal(new Set(raw.openingAnchors.map(p => p.id)).size, 2, localId + ': distinct openings');
  assert(raw.openingAnchors.some(p => p.page === 1), localId + ': first-page opening');
  for (const anchor of raw.openingAnchors) {
    assert(raw.trayOrder.includes(anchor.id), localId + ': opening must be loose');
    assert([1, 2].includes(anchor.page), localId + ': opening within first two pages');
    assert.equal(anchor.page, Math.floor(raw.trayOrder.indexOf(anchor.id) / 3) + 1, localId + ': opening page');
  }
  assert(raw.confusionGroups.some(group => group.pieces.length >= 2 && group.pieces.every(id => raw.trayOrder.includes(id))), localId + ': recoverable confusion pair');
  for (const [id, hints] of Object.entries(raw.hints)) {
    sameIds(Object.keys(hints), ['observe', 'compare', 'step'], id + ': three named clue layers');
    for (const clue of Object.values(hints)) {
      assert.equal(typeof clue, 'string');
      assert.match(clue, /\p{Script=Han}/u, localId + '/' + id);
      assert.match(clue, /^[\p{Script=Han}，。！？；、：『』「」“”（）《》…\s]+$/u, localId + '/' + id + ': Chinese player text, no code');
    }
  }
  const pieceId = id => localId + '-' + id;
  // The legacy display ordinal and the route-local number are independent.
  const planned = planningRoute.find(row => row.id === key);
  // J23–J30 did not exist in the old mixed route; do not invent old ordinals.
  const level = {...meta, id: localId, version: raw.version, globalNo: planned?.globalNo ?? null, image: null, rows: raw.rows, cols: raw.cols, pageSize: 3,
    preset: raw.preplaced.map(pieceId), trayOrder: raw.trayOrder.map(pieceId), hintOrder: raw.trayOrder.map(pieceId),
    pieces: puzzle.pieces.map(p => ({id: pieceId(p.id), row: p.row, col: p.col, initialTurn: p.initialTurn,
      edges: Object.fromEntries(Object.entries(p.edges).map(([side, edge]) => [side, edge.polarity])),
      clues: raw.hints[p.id] ? Object.values(pick(raw.hints[p.id], 'observe compare step')) : []}))};
  return level;
}
