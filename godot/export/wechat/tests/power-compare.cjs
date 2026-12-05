'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const [baselinePath, currentPath] = process.argv.slice(2);

function load(file) {
  const { events } = JSON.parse(readFileSync(file, 'utf8'));
  const windows = [];
  const phases = events.filter(row => row.event === 'qa_bench_start');
  for (const row of events.filter(row => row.event === 'perf_window')) {
    const phase = phases.findLast(marker => marker.elapsedMs <= row.elapsedMs - row.payload.seconds * 1000);
    const next = phases[phases.indexOf(phase) + 1];
    if (phase && (!next || row.elapsedMs < next.elapsedMs) &&
        row.elapsedMs < phase.elapsedMs + (phase.payload.phase.endsWith('-drag') ? 10600 : 10100)) {
      windows.push({ phase: phase.payload.phase, ...row.payload });
    }
  }
  return { windows, keep: events.find(row => row.event === 'engine_gl_context').payload.preserveDrawingBuffer };
}
const baseline = load(baselinePath);
const current = load(currentPath);
assert.equal(baseline.keep, true);
assert.equal(current.keep, false);
const oldHome = baseline.windows.find(row => row.phase === 'home');
const home = current.windows.find(row => row.phase === 'home');
const idle = current.windows.find(row => row.phase === 'packing-idle');
const drag = current.windows.find(row => row.phase === 'packing-drag');
const glCalls = row => row.avgRenderFps * row.avgDrawCalls;
const reduction = 1 - glCalls(home) / glCalls(oldHome);
assert(reduction >= 0.70, 'steady Home draw calls fell by only ' + reduction);
assert(idle.engineFps >= 6 && idle.engineFps <= 10 && idle.avgRenderFps === 0, 'Packing idle drew GL frames');
assert(drag.avgRenderFps >= 50 && drag.idleRatio < 0.01, 'active Packing missed the frame target');
console.log(JSON.stringify({ homeDrawCallsReduction: reduction, home, idle, drag }, null, 2));
