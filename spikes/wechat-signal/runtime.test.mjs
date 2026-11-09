import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {runInNewContext} from 'node:vm';

const require = createRequire(import.meta.url);
const {createPreview} = require('./preview/runtime.js');
const {SIGNAL_LEVELS} = require('./preview/dist/phase-one/signal-levels.js');

async function boot({storage = new Map(), width = 320, height = 568, screenTop = 0, fail = () => false} = {}) {
  const listeners = new Map();
  const copy = [];
  const ctx = new Proxy({measureText: value => ({width: String(value).length * 8}), fillText: value => copy.push(value)}, {
    get: (target, key) => target[key] ?? (() => {}),
  });
  const wx = new Proxy({
    getWindowInfo: () => ({windowWidth: width, windowHeight: height - screenTop, screenHeight: height, screenTop,
      statusBarHeight: 20, safeArea: {top: 20, bottom: height, left: 0, right: width}, pixelRatio: 2}),
    getMenuButtonBoundingClientRect: () => ({bottom: 60}),
    getStorageSync: key => storage.get(key),
    setStorageSync: (key, value) => {
      if (fail(key)) throw Error('injected storage failure');
      storage.set(key, value);
    },
  }, {get: (target, key) => target[key] ?? (key.startsWith('on') ? listener => listeners.set(key.slice(2), listener) : undefined)});
  const runtime = await createPreview(wx, {getContext: () => ctx});
  const state = runtime.state;
  const center = ({x, y, w, h}) => ({x: x + w / 2, y: y + h / 2});
  const emit = (type, p) => {
    const {frame} = state();
    const t = {identifier: 1, clientX: frame.x + p.x * frame.scale, clientY: frame.y + p.y * frame.scale};
    listeners.get(type)(type === 'TouchEnd' ? {changedTouches: [t]} : {touches: [t]});
  };
  const tapAt = p => { emit('TouchStart', p); emit('TouchEnd', p); };
  const tap = id => {
    const hit = state().painted.hits.find(hit => hit.id === id);
    assert.ok(hit, 'Missing button ' + id);
    tapAt(center(hit));
  };
  const piece = id => state().painted.board.hits.find(hit => hit.type === 'piece' && hit.id === id);
  function drag(from, to, {back = false, cancel = false} = {}) {
    emit('TouchStart', from);
    emit('TouchMove', to);
    if (back) emit('TouchMove', from);
    const preview = state().ui.preview;
    if (cancel) listeners.get('TouchCancel')();
    else emit('TouchEnd', back ? from : to);
    return preview;
  }
  function select(id) {
    for (let page = 0; page < 4; page++) {
      const hit = piece(id);
      if (hit) return hit;
      if (!state().painted.hits.some(item => item.id === 'next')) break;
      tap('next');
    }
    const back = piece(id);
    assert.ok(back, 'Missing card ' + id);
    return back;
  }
  // The paper only shows part of the board; pan the sheet before a drop that
  // would land outside the visible window, exactly as a player would.
  function ensureVisible(y, r) {
    const {grid} = state().painted.board;
    const camera = state().session.state.camera;
    const height = 3 - r % 2;
    if (y >= camera.y && y + height <= camera.y + grid.rows) return;
    const target = Math.round(y - grid.rows / 2 + height / 2);
    const from = {x: grid.x + 6, y: grid.y + 6};
    const to = {x: from.x, y: from.y - (target - camera.y) * grid.u};
    emit('TouchStart', from);
    emit('TouchMove', to);
    emit('TouchEnd', to);
  }
  function drop(id, x, y, options) {
    const hit = select(id);
    const from = center(hit.card ?? hit);
    const r = state().session.state.turns[id];
    ensureVisible(y, r);
    const {grid} = state().painted.board;
    const to = {x: grid.x + (x - grid.camera.x + (2 + r % 2) / 2) * grid.u,
      y: grid.y + (y - grid.camera.y + (3 - r % 2) / 2) * grid.u};
    return drag(from, to, options);
  }
  async function open(id) { tap(id); await wait(0); assert.equal(state().currentGame.id, id); }
  return {runtime, state, storage, listeners, tap, tapAt, open, drag, drop, select, copy};
}

const BASELINE = ['signal:01', 'signal:02', 'signal:03', 'signal:04'];

test('the native touch adapter progresses from S01 to S04, with rotation, pagination and a persisted result', async () => {
  for (const [width, height, screenTop] of [[320, 568, 0], [320, 568, 68], [390, 844, 0]]) {
    const h = await boot({width, height, screenTop});
    // The registry now holds twenty-two levels; the baseline four stay first.
    assert.deepEqual(h.state().data.ids.slice(0, 4), BASELINE);
    assert.equal(h.state().data.ids.length, 22);
    assert.deepEqual(h.state().painted.hits.map(hit => hit.id), ['signal:01', 'route-next']);
    for (const [i, level] of SIGNAL_LEVELS.filter(level => BASELINE.includes(level.id)).entries()) {
      await h.open(level.id);
      assert.equal(h.state().painted.board.grid.w, 280);
      assert.equal(h.state().painted.board.grid.h, 254);
      if (width === 320) assert.equal(h.state().frame.scale, 1);
      for (const action of level.witness) {
        if (action.type === 'rotate') {
          const hit = h.select(action.id);
          h.tapAt({x: hit.cx, y: hit.cy});
          h.tap('rotate');
        }
        if (action.type === 'place') {
          const preview = h.drop(action.id, action.x, action.y);
          assert.equal(preview?.valid, true, JSON.stringify({level: level.id, action, preview}));
          assert.deepEqual(h.state().session.state.poses[action.id], {x: preview.x, y: preview.y, r: preview.r});
          if (i === 0) assert.equal(h.state().ui.guide?.node, ['five', 'six', 'seven'][Object.keys(h.state().session.state.poses).length - 5]);
        }
        if (action.type === 'read') h.tap('read');
      }
      assert.equal(h.state().view, 'result');
      assert.equal(h.state().data.pendingResult.id, level.id);
      assert.equal(h.state().data.pendingResult.independent, i !== 0);
      h.tap('result-exit');
      assert.equal(h.state().view, 'route');
    }
    assert.equal(h.state().data.ids.length, 22);
    assert.equal(Object.keys(h.state().data.cleared).length, 4);
    h.runtime.destroy();
  }
});

test('the route list paginates so every level stays reachable on a 320 by 568 screen', async () => {
  const h = await boot();
  assert.equal(h.state().data.ids.length, 22);
  // A fresh preview offers the first level; the rest wait behind it.
  assert.deepEqual(h.state().painted.hits.map(hit => hit.id), ['signal:01', 'route-next']);
  assert.ok(h.copy.some(line => line.includes('待开启')), 'locked levels are marked');
  const seen = new Set();
  for (let page = 0; page < 6; page++) {
    const before = h.copy.length;
    if (page > 0) h.tap('route-next');
    for (const match of h.copy.slice(before).join('|').matchAll(/S\d\d/g)) seen.add(match[0]);
  }
  assert.equal(seen.size, 22, 'every level can be found on the route');
  assert.ok(h.copy.some(line => line.includes('6/6')));
  h.runtime.destroy();
});

test('finishing S04 opens S05 and the route finds the current level again', async () => {
  const h = await boot();
  for (const level of SIGNAL_LEVELS.filter(level => BASELINE.includes(level.id))) {
    await h.open(level.id);
    for (const action of level.witness) {
      if (action.type === 'rotate') { const hit = h.select(action.id); h.tapAt({x: hit.cx, y: hit.cy}); h.tap('rotate'); }
      if (action.type === 'place') { const preview = h.drop(action.id, action.x, action.y); assert.equal(preview?.valid, true); }
      if (action.type === 'read') h.tap('read');
    }
    h.tap('result-exit');
  }
  // The route comes back to the level the player was working on.
  assert.equal(h.state().view, 'route');
  const hits = h.state().painted.hits.map(hit => hit.id);
  assert.ok(hits.includes('signal:05'), 'the route returns to the first unfinished level');
  assert.ok(h.copy.some(line => line.includes('开始')), 'the next level offers a fresh start');
  assert.ok(h.copy.some(line => line.includes('S05')), 'the route names the level to play');
  await h.open('signal:05');
  assert.equal(h.state().currentGame.id, 'signal:05');
  h.runtime.destroy();
});

test('the last level hands over its own letter and returns to the route', async () => {
  const storage = new Map([['packabunchas.wechat.signal-preview.v1',
    readFileSync(new URL('../../demo/tests/fixtures/signal-preview-s22-ready.json', import.meta.url), 'utf8')]]);
  const h = await boot({storage});
  await h.open('signal:22');
  const level = SIGNAL_LEVELS.find(item => item.id === 'signal:22');
  for (const action of level.witness) {
    if (action.type === 'rotate') { const hit = h.select(action.id); h.tapAt({x: hit.cx, y: hit.cy}); h.tap('rotate'); }
    if (action.type === 'place') { const preview = h.drop(action.id, action.x, action.y); assert.equal(preview?.valid, true, JSON.stringify(action)); }
    if (action.type === 'read') h.tap('read');
  }
  assert.equal(h.state().view, 'result');
  assert.equal(h.state().data.pendingResult.id, 'signal:22');
  assert.ok(h.copy.some(line => line.includes('终章来信')), 'the level shows its own letter');
  h.tap('result-exit');
  assert.equal(h.state().view, 'route');
  assert.equal(h.state().data.pendingResult, null);
  h.runtime.destroy();
});

test('an old four-level save upgrades in place and continues into S05', async () => {
  const storage = new Map([['packabunchas.wechat.signal-preview.v1',
    readFileSync(new URL('../../demo/tests/fixtures/signal-preview-v1-s04-collected.json', import.meta.url), 'utf8')]]);
  const h = await boot({storage});
  assert.equal(h.state().data.ids.length, 22);
  assert.equal(h.state().view, 'route');
  assert.equal(h.state().data.cleared['signal:04'], true, 'the old progress survives');
  assert.equal(h.state().data.cleared['signal:05'], undefined);
  const hits = h.state().painted.hits.map(hit => hit.id);
  assert.ok(hits.includes('signal:05'), 'the route lists the next level to play');
  await h.open('signal:05');
  assert.equal(h.state().currentGame.id, 'signal:05');
  h.runtime.destroy();
});

test('a late level still verifies a concrete step and records how long it took', async () => {
  const storage = new Map([['packabunchas.wechat.signal-preview.v1',
    readFileSync(new URL('../../demo/tests/fixtures/signal-preview-s22-ready.json', import.meta.url), 'utf8')]]);
  const h = await boot({storage});
  await h.open('signal:22');
  const level = SIGNAL_LEVELS.find(item => item.id === 'signal:22');
  // Six connected cards make the concrete step eligible for verification.
  for (const action of level.witness.filter(item => item.type === 'place').slice(0, 6)) {
    if (action.type === 'rotate') continue;
    const preview = h.drop(action.id, action.x, action.y);
    assert.equal(preview?.valid, true, JSON.stringify(action));
  }
  assert.equal(Object.keys(h.state().session.state.poses).length, 6);
  h.tap('hint');
  await wait(175);
  const started = performance.now();
  h.tap('hint-more');
  for (let i = 0; i < 200 && h.state().ui.offer.status === 'eligible'; i++) await wait(5);
  const elapsed = performance.now() - started;
  console.log(`S22 concrete step: ${h.state().ui.offer.status} in ${Math.round(elapsed)}ms`);
  assert.ok(['available', 'relation', 'timeout'].includes(h.state().ui.offer.status));
  assert.ok(elapsed < 30000, `the step request settled in ${Math.round(elapsed)}ms`);
  if (h.state().ui.offer.status === 'available') {
    h.tap('hint-more');
    assert.equal(h.state().ui.hint, 'step');
    assert.ok(h.state().session.signalHint.receipt);
  } else {
    assert.equal(h.state().session.signalHint?.receipt, undefined, 'no step is charged without a verified one');
  }
  h.runtime.destroy();
});

test('first-guide miss, card-edge start, cancelled drop and blank drag all remain recoverable', async () => {
  const h = await boot();
  await h.open('signal:01');
  assert.equal(h.state().ui.guide.node, 'first');
  assert.equal(h.drop('E', 0, 8)?.valid, false);
  assert.equal(h.state().ui.feedback.copy, '这里放不下，再拖一次。');
  assert.equal(Object.keys(h.state().session.state.poses).length, 4);
  h.drop('E', 6, 10, {cancel: true});
  assert.equal(h.state().session.state.poses.E, undefined);
  h.drop('E', 6, 10);
  assert.equal(h.state().ui.feedback.copy, '还没贴上，拖这张卡再试。');
  const p = h.select('E');
  const from = {x: p.x + .1, y: p.y + .1};
  const preview = h.drag(from, {x: from.x - 6 * 16, y: from.y + 2 * 16});
  assert.deepEqual(preview, {id: 'E', x: 0, y: 12, r: 0, valid: true});
  assert.equal(h.state().ui.guide.node, 'five');
  h.tap('hint');
  await wait(175);
  const {grid} = h.state().painted.board;
  h.drag({x: grid.x + 180, y: grid.y + 40}, {x: grid.x + 212, y: grid.y + 40}, {back: true});
  assert.equal(h.state().ui.hint, 'observe');
  assert.equal(h.drop('F', 0, 15).valid, true);
  assert.equal(h.state().ui.hint, 'observe');
  h.tapAt({x: grid.x + 180, y: grid.y + 40});
  assert.equal(h.state().ui.hint, null);
  h.runtime.destroy();
});

test('S01 at six cards offers a verified step with the native clock and explains a cleared replay', async () => {
  const hostPerformance = globalThis.performance;
  let jumpMs = 0;
  const sandbox = {
    wx: {
      getPerformance: () => ({now: () => Math.round((hostPerformance.now() + jumpMs) * 1000)}),
      createCanvas: () => ({}),
    },
    require: () => ({createPreview: async () => {}}),
  };
  runInNewContext(readFileSync(new URL('./preview/game.js', import.meta.url), 'utf8'), sandbox);
  globalThis.performance = sandbox.performance;
  let h;
  try {
    h = await boot();
    await h.open('signal:01');
    h.drop('E', 0, 12);
    h.drop('F', 0, 15);
    h.tap('hint');
    await wait(175);
    h.tap('hint-more');
    jumpMs += 600;
    for (let i = 0; i < 100 && h.state().ui.offer.status === 'eligible'; i++) await wait(5);
    assert.equal(h.state().ui.offer.status, 'timeout');
    assert.ok(h.copy.some(line => line.startsWith('核对超时')));
    assert.equal(h.state().session.signalHint.receipt, undefined);
    h.tap('hint-more');
    for (let i = 0; i < 100 && h.state().ui.offer.status === 'eligible'; i++) await wait(5);
    assert.equal(h.state().ui.offer.status, 'available');
    assert.ok(h.copy.includes('下一步免费'));

    h.drop('G', 0, 18);
    h.tap('read');
    h.tap('result-exit');
    await h.open('signal:01');
    h.drop('E', 0, 12);
    h.drop('F', 0, 15);
    h.tap('hint');
    await wait(175);
    h.tap('hint-more');
    assert.ok(h.copy.includes('关系 2/3 · 本关已通关'));
    assert.ok(!h.state().painted.hits.some(hit => hit.id === 'hint-more'));
  } finally {
    h?.runtime.destroy();
    globalThis.performance = hostPerformance;
  }
});

test('pity deduplication, local hint receipt and failed exit survive a cold reopen', async () => {
  let failing = false;
  const fail = key => failing && !key.endsWith('.guide');
  const h = await boot({fail});
  await h.open('signal:01');
  h.drop('E', 0, 12);
  h.drop('F', 0, 15);
  for (const x of [3, 4, 5, 6, 7]) {
    h.drop('G', x, 15);
    h.tap('read');
  }
  h.tap('read');
  assert.equal(h.state().session.signalHint.failures.length, 5);
  h.tap('hint');
  await wait(175);
  h.tap('hint-more');
  for (let i = 0; i < 75 && h.state().ui.offer.status === 'eligible'; i++) await wait(10);
  assert.equal(h.state().ui.offer.status, 'available');
  assert.equal(h.state().ui.offer.notify, true);
  h.tap('hint-more');
  assert.equal(h.state().ui.hint, 'step');
  assert.ok(h.state().session.signalHint.receipt);
  h.tap('hint-close');
  h.tap('menu');
  failing = true;
  h.tap('exit');
  assert.equal(h.state().saveIssue.kind, 'exit');
  h.tap('keep-playing');
  assert.equal(h.state().view, 'play');
  assert.equal(h.state().session.state.poses.G.x, 7);
  failing = false;
  h.tap('menu');
  h.tap('exit');
  const saved = h.state().session;
  h.runtime.destroy();
  const restarted = await boot({storage: h.storage});
  await restarted.open('signal:01');
  assert.deepEqual(restarted.state().session, saved);
  restarted.tap('menu');
  restarted.tap('reset');
  restarted.tap('back-menu');
  restarted.tap('continue');
  assert.deepEqual(restarted.state().session, saved);
  restarted.runtime.destroy();
});
