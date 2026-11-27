import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { LEVELS } from '../../demo/starport-convoy/levels.js';
import { applyStroke, initialTracks, simulate } from '../../demo/starport-convoy/model.js';
import { exportConvoyCatalog } from '../tools/export_convoy_catalog.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const fixture = mkdtempSync(path.join(tmpdir(), 'convoy-parity-'));
const output = path.join(fixture, 'frames.json');
assert.equal(readFileSync(path.join(project, 'assets/convoy-play/levels.tres'), 'utf8'), exportConvoyCatalog());
execFileSync(process.env.GODOT_BIN || 'godot', [
  '--headless', '--path', project, '--log-file', path.join(fixture, 'godot.log'),
  '--script', 'res://tests/convoy_attempt_test.gd', '--', `--parity-out=${output}`,
], { stdio: 'inherit' });
const actual = JSON.parse(readFileSync(output, 'utf8'));
let index = 0;
let checkedFrames = 0;
for (const level of LEVELS) {
  for (const paths of [level.solution, ...level.counterexamples.map(c => c.paths)]) {
    let tracks = initialTracks(level);
    let reject;
    for (const cells of paths) {
      const edit = applyStroke(level, tracks, cells);
      if (!edit.ok) {
        reject = edit.code;
        break;
      }
      tracks = edit.tracks;
    }
    const native = actual[index++];
    assert.deepEqual(native.tracks, tracks);
    if (reject) {
      assert.equal(native.reject, reject);
      continue;
    }
    const web = simulate(level, tracks);
    if (web.error) {
      // Native diagnostics additionally identify swaps, reverse entries, boats
      // and verified independent approaches. Compare all shared rule fields.
      const { message, ...shared } = web.error;
      for (const [key, value] of Object.entries(shared)) assert.deepEqual(native.sim.error[key], value);
    } else {
      assert.equal(native.sim.error, null);
    }
    for (const key of ['frames', 'arrivals', 'ticks', 'status']) assert.deepEqual(native.sim[key], web[key]);
    checkedFrames += web.frames.length;
  }
}
assert.equal(actual.length, index);
console.log(`PASS JS ↔ Godot: ${index} fixtures, ${checkedFrames} legal frames, tracks, failures, attempted moves and real arrivals`);
