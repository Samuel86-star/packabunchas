import {createPuzzle} from './jigsaw.js';

// RULE TEST FIXTURES ONLY: J01–04/J07/J21 dimensions and initial-state counts.
// These are not authored image cuts or playable production levels. In J07 the
// anchor is a provisional test coordinate, not a claimed lighthouse image crop.
export const JIGSAW_FIXTURES = Object.freeze([
  createPuzzle({id: 'jigsaw:01', version: 1, rows: 3, cols: 2, pageSize: 3,
    preplaced: ['r0c0', 'r1c0', 'r2c0'], trayOrder: ['r2c1', 'r0c1', 'r1c1']}),
  createPuzzle({id: 'jigsaw:02', version: 1, rows: 3, cols: 2, pageSize: 3,
    trayOrder: ['r1c1', 'r2c0', 'r0c1', 'r2c1', 'r0c0', 'r1c0']}),
  createPuzzle({id: 'jigsaw:03', version: 1, rows: 3, cols: 3, pageSize: 3,
    preplaced: ['r1c1'], trayOrder: ['r2c1', 'r0c0', 'r1c2', 'r2c2', 'r0c1', 'r2c0', 'r1c0', 'r0c2']}),
  createPuzzle({id: 'jigsaw:04', version: 1, rows: 4, cols: 3, pageSize: 3,
    preplaced: ['r0c0', 'r0c1', 'r0c2', 'r1c0', 'r1c1', 'r1c2'],
    trayOrder: ['r3c1', 'r2c0', 'r3c2', 'r2c2', 'r3c0', 'r2c1']}),
  createPuzzle({id: 'jigsaw:07', version: 1, rows: 4, cols: 3, pageSize: 4,
    preplaced: ['r3c1'], initialTurns: {r0c1: 1, r1c2: 2, r2c0: 1},
    trayOrder: ['r2c1', 'r0c2', 'r3c0', 'r1c2', 'r0c0', 'r2c2', 'r1c0', 'r3c2', 'r0c1', 'r2c0', 'r1c1']}),
  createPuzzle({id: 'jigsaw:21', version: 1, rows: 5, cols: 4, pageSize: 4,
    initialTurns: {r0c0: 1, r0c2: 2, r1c0: 3, r1c2: 1, r2c0: 2, r2c2: 3, r3c0: 1, r3c2: 2, r4c0: 3, r4c2: 1},
    trayOrder: ['r3c2', 'r0c3', 'r2c0', 'r4c1', 'r1c2', 'r3c0', 'r0c1', 'r2c2', 'r4c3', 'r1c0', 'r3c3', 'r0c0', 'r2c1', 'r4c2', 'r1c3', 'r3c1', 'r0c2', 'r2c3', 'r4c0', 'r1c1']}),
]);
