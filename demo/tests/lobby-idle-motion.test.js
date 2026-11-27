import assert from 'node:assert/strict';
import test from 'node:test';
import {DEFAULT_MIX, gustAt, idleFrame, MIXER} from '../tools/lobby-idle/motion.js';

test('islands travel at different phases and the arc star reverses smoothly', () => {
  const initial = idleFrame(0, 'first');
  const next = idleFrame(1, 'first');
  assert.ok(next.offsets.main > initial.offsets.main);
  assert.ok(next.offsets.signal > initial.offsets.signal);
  assert.ok(next.offsets.chart < initial.offsets.chart);
  assert.notEqual(next.offsets.far, next.offsets.distantLeft);
  assert.equal(initial.orbit, .25);
  assert.equal(idleFrame(12, 'first').orbit, .75);
  assert.equal(idleFrame(24, 'first').orbit, .25);
  assert.ok(Math.abs(idleFrame(32, 'first').offsets.main - initial.offsets.main) < 1e-10);
});

test('the default and maximum mixer settings keep islands within their drift limits', () => {
  const maxMix = {...DEFAULT_MIX, floatPixels: MIXER.floatPixels.max};
  for (let time = 0; time <= 60; time += .25) {
    assert.ok(Object.values(idleFrame(time, 'first').offsets).every(offset => Math.abs(offset) < 1.5));
    assert.ok(Object.values(idleFrame(time, 'first', maxMix).offsets).every(offset => Math.abs(offset) < 3));
  }
});

test('only the current entrance owns the notice and secondary tag', () => {
  const first = idleFrame(3.6, 'first');
  const returning = idleFrame(9.4, 'return');
  assert.equal(first.focus, 'packing');
  assert.equal(returning.focus, 'convoy');
  assert.ok(first.notice > 0 && first.tag > 0);
  assert.ok(returning.notice > 0 && returning.tag > 0);
  assert.equal(idleFrame(4, 'return').notice, 0);
});

test('cart buddies wave in separate time windows even at the shortest interval', () => {
  const mix = {...DEFAULT_MIX, residentPeriod: MIXER.residentPeriod.min};
  assert.ok(idleFrame(9.5, 'first', mix).yellow > 0);
  assert.ok(idleFrame(13.5, 'first', mix).purple > 0);
  for (let time = 0; time < 32; time += .1) {
    const frame = idleFrame(time, 'first', mix);
    assert.equal(frame.yellow * frame.purple, 0);
  }
});

test('reduced motion holds a single frame while retaining the focus identity', () => {
  const reduced = idleFrame(5, 'return', DEFAULT_MIX, false);
  assert.deepEqual(reduced, idleFrame(15, 'return', DEFAULT_MIX, false));
  assert.ok(Object.values(reduced.offsets).every(offset => offset === 0));
  assert.equal(reduced.notice, 0);
  assert.equal(reduced.focus, 'convoy');
});

test('background rubble drifts slower than the foreground islands', () => {
  const initial = idleFrame(0, 'first');
  const after = idleFrame(32, 'first');
  assert.ok(Math.abs(after.offsets.main - initial.offsets.main) < 1e-10);
  for (const name of ['far', 'distantLeft', 'signal', 'chart']) {
    assert.ok(Math.abs(after.offsets[name] - initial.offsets[name]) > .05, name);
  }
});

test('the cabin resident leaves the hatch only while it greets the player', () => {
  assert.equal(idleFrame(0, 'first').shipPeek.rise, 0);
  assert.ok(idleFrame(5, 'first').shipPeek.rise > .9);
  assert.equal(idleFrame(5, 'first', DEFAULT_MIX, false).shipPeek.rise, 0);
  assert.equal(idleFrame(5, 'first', {...DEFAULT_MIX, peek: 0}).shipPeek.rise, 0);
});

test('a gust crosses an island instead of every plant ticking alone', () => {
  const peak = x => {
    let best = 0, bestTime = 0;
    for (let time = 0; time <= 20; time += .1) {
      const value = gustAt(idleFrame(time, 'first').t, 'main', x);
      if (value > best) { best = value; bestTime = time; }
    }
    return bestTime;
  };
  const west = peak(109), east = peak(720);
  assert.ok(west > 0);
  assert.ok(east > west, 'the wind front reaches the far side of the island later');
  assert.ok(east - west < 12, 'the front crosses the island instead of starting over');
});
