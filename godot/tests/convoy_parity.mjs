import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {LEVELS} from '../source/starport-convoy/levels.js';
import {applyStroke, initialTracks, simulate} from '../source/starport-convoy/model.js';

const project = fileURLToPath(new URL('../', import.meta.url));
const dir = mkdtempSync(path.join(tmpdir(), 'convoy-parity-'));
const output = path.join(dir, 'frames.json');
execFileSync(process.env.GODOT_BIN || '/Applications/Godot.app/Contents/MacOS/Godot', [
  '--headless', '--path', project, '--log-file', path.join(dir, 'godot.log'),
  '--script', 'res://tests/convoy_attempt_test.gd', '--', `--parity-out=${output}`,
], {stdio: 'inherit', timeout: 90000});
const actual = JSON.parse(readFileSync(output, 'utf8'));
assert.equal(LEVELS.length, 60, 'The released catalog includes all ten chapters');
const levels = new Set(actual.map(entry => entry.level.id));
assert.deepEqual([...levels].sort((a, b) => a - b), LEVELS.map(level => level.id));
let frames = 0, edits = 0, occupiedWaits = 0, stopCollisions = 0;
for (const native of actual) {
  const level = native.level;
  let tracks = initialTracks(level);
  const play = (operations, checkEvents) => {
    for (const [index, op] of operations.entries()) {
      const edit = applyStroke(level, tracks, op.cells, {erase: Boolean(op.erase)});
      if (checkEvents) {
        const event = native.events[index];
        assert.equal(event.ok, edit.ok);
        assert.equal(event.changed, !isDeepStrictEqual(tracks, edit.tracks));
        assert.equal(event.code, edit.code || '');
        assert.deepEqual(event.tracks, edit.tracks);
        edits++;
      }
      if (!edit.ok) break;
      tracks = edit.tracks;
    }
  };
  if (native.prefix) play(native.prefix, false);
  play(native.operations, Boolean(native.events));
  assert.deepEqual(native.tracks, tracks);
  if (!native.sim) continue;
  const web = simulate(level, tracks);
  if (web.error) {
    const {message, ...shared} = web.error;
    for (const [key, value] of Object.entries(shared)) assert.deepEqual(native.sim.error[key], value);
  } else assert.equal(native.sim.error, null);
  for (const key of ['frames', 'arrivals', 'ticks', 'status']) assert.deepEqual(native.sim[key], web[key]);
  frames += web.frames.length;
  if (level.id >= 43) {
    occupiedWaits += web.frames.filter(frame => frame.boats.some(boat => boat.wait > 0)).length;
    stopCollisions += Number(web.error?.code === 'collision' && web.error.attempts.some(step => step.wait));
  }
}
assert(occupiedWaits > 0, 'Production parity includes occupied stop beats');
assert(stopCollisions > 0, 'Production parity includes stop rear-end failures');
console.log(`PASS JS ↔ Godot: ${levels.size}/${LEVELS.length} production levels, ${actual.length} scenarios, ${edits} atomic edits, ${frames} exact legal frames, failure and recovery parity; ${occupiedWaits} occupied stop frames, ${stopCollisions} rear-end runs`);

// Keep isolated stop edge cases alongside the released stop chapters.
await import('./convoy_stop_parity.mjs');
