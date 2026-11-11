import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {runInNewContext} from 'node:vm';

const require = createRequire(import.meta.url);
const {createPreview} = require('./preview/runtime.js');
const {SIGNAL_LEVELS, SIGNAL_HINTS} = require('./preview/dist/phase-one/signal-levels.js');
const {createSignalGame} = require('./preview/dist/phase-one/signal.js');
const {selectHint} = require('./preview/presentation.js');

async function boot({storage = new Map(), width = 320, height = 568, screenTop = 0, fail = () => false,
  readSave = key => storage.get(key), writeSave = (key, value) => storage.set(key, value)} = {}) {
  const listeners = new Map();
  const copy = [];
  const ctx = new Proxy({measureText: value => ({width: String(value).length * 8}), fillText: value => copy.push(value)}, {
    get: (target, key) => target[key] ?? (() => {}),
  });
  const wx = new Proxy({
    getWindowInfo: () => ({windowWidth: width, windowHeight: height - screenTop, screenHeight: height, screenTop,
      statusBarHeight: 20, safeArea: {top: 20, bottom: height, left: 0, right: width}, pixelRatio: 2}),
    getMenuButtonBoundingClientRect: () => ({bottom: 60}),
    getStorageSync: readSave,
    setStorageSync: (key, value) => {
      if (fail(key)) throw Error('injected storage failure');
      writeSave(key, value);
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
  function drag(from, to, {back = false, cancel = false, end = back ? from : to} = {}) {
    emit('TouchStart', from);
    emit('TouchMove', to);
    if (back) emit('TouchMove', from);
    const preview = state().ui.preview;
    if (cancel) listeners.get('TouchCancel')();
    else emit('TouchEnd', end);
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

test('contextual hints cover every level and follow the actual S03 groups', () => {
  for (const level of SIGNAL_LEVELS) {
    const rules = createSignalGame(level.id);
    const game = {level,rules};
    for (const phase of ['observe','relation']) {
      assert.ok(Array.from(SIGNAL_HINTS[level.localId][phase]).length <= 15,level.id);
      assert.ok(selectHint(game,rules.create(),phase).copy,level.id);
    }
  }
  const rules = createSignalGame('signal:03');
  const game = {level:rules.level,rules};
  const start = rules.create();
  assert.equal(selectHint(game,start,'observe').copy,'先接一张，对齐两对图案');
  const split = rules.level.counterexamples[0].actions.reduce((state,action)=>rules.reduce(state,action).state,start);
  assert.equal(selectHint(game,split,'relation').copy,'还有 2 组没接通');
  const three = [{type:'place',id:'G',x:30,y:30},{type:'read'}].reduce((state,action)=>rules.reduce(state,action).state,split);
  assert.equal(selectHint(game,three,'relation').copy,'还有 3 组没接通');
});

test('panning preserves a hint target, while moving or returning it uses current-board guidance', () => {
  const rules = createSignalGame('signal:04');
  const game = {level:rules.level,rules};
  const start = rules.create();
  assert.equal(selectHint(game,start,'observe').card,'A');
  const panned = rules.reduce(start,{type:'pan',dx:30,dy:0}).state;
  assert.deepEqual(selectHint(game,panned,'observe'),selectHint(game,start,'observe'));
  for (const action of [{type:'place',id:'A',x:20,y:20},{type:'return',id:'A'}]) {
    assert.notEqual(selectHint(game,rules.reduce(start,action).state,'observe').card,'A');
  }
});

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

const SAVE_CASES = [
  {kind:'exit', menu:'exit', controls:['retry','keep-playing'], copy:['这次排布还没存好','保存尚未确认'], view:'route'},
  {kind:'reset', menu:'reset-confirm', controls:['retry','restore-reset'], copy:['新局还没存好','重玩尚未确认'], view:'play'},
  {kind:'result', controls:['retry'], copy:['来信还没存好','来信保存未确认'], view:'result'},
  {kind:'acknowledge', controls:['retry'], copy:['来信已存好','来信已存好'], view:'route'},
];

test('external changes found during confirmation keep the board visible without recovery writes',async()=>{
  const storage=new Map();
  let foreign;
  const h=await boot({storage,writeSave(key,value){
    if(foreign&&!key.endsWith('.guide')){
      storage.set(key,foreign);
      throw Error('external save');
    }
    storage.set(key,value);
  }});
  await h.open('signal:01');
  h.drop('E',0,12);
  h.tap('menu');
  foreign=JSON.stringify({...h.state().data,view:'route',current:null});
  h.tap('exit');
  assert.equal(h.state().saveIssue.status,'protected');
  assert.deepEqual(h.state().painted.hits,[]);
  assert.equal(h.state().painted.board,undefined);
  h.copy.length=0;
  h.listeners.get('WindowResize')();
  assert.ok(h.copy.includes('存档已变化'));
  assert.ok(h.copy.includes('纸面 5/7 · 待选 4 张'));
  h.runtime.destroy();
  assert.equal([...storage.entries()].find(([key])=>!key.endsWith('.guide'))[1],foreign);
});

test('a resumed board keeps its camera, and a fresh replay does not report restoration',async()=>{
  const h=await boot();
  await h.open('signal:01');
  const {grid}=h.state().painted.board;
  h.drag({x:200,y:130},{x:200-4*grid.u,y:130-2*grid.u});
  const camera=h.state().session.state.camera;
  assert.deepEqual(camera,{x:0,y:2});
  h.tap('menu'); h.tap('exit');
  const resumed=await boot({storage:h.storage});
  await resumed.open('signal:01');
  assert.deepEqual(resumed.state().session.state.camera,camera);
  assert.equal(resumed.state().ui.feedback.copy,'已找回上次排布');
  resumed.drop('E',0,12); resumed.drop('F',0,15); resumed.drop('G',0,18);
  resumed.tap('read'); resumed.tap('result-exit');
  await resumed.open('signal:01');
  assert.equal(resumed.state().ui.feedback,null);
  assert.deepEqual(resumed.state().session.state.camera,{x:-4,y:0});
  resumed.runtime.destroy();
});

for (const scenario of SAVE_CASES) for (const [index,status] of ['unsaved','unknown'].entries()) {
  test(`${scenario.kind}: ${status} keeps the current context, blocks background input and retries once`, async () => {
    const storage = new Map();
    let fault = null, unreadable = false, writes = 0;
    const isGame = key => !key.endsWith('.guide');
    const h = await boot({storage,
      readSave(key) {
        if (isGame(key) && unreadable) throw Error('readback');
        return storage.get(key);
      },
      writeSave(key,value) {
        if (isGame(key) && fault === 'unsaved') throw Error('quota');
        storage.set(key,value);
        if (isGame(key)) {
          writes++;
          if (fault === 'unknown') unreadable = true;
        }
      },
    });
    await h.open('signal:01');
    h.drop('E',0,12);
    if (scenario.menu) {
      h.tap('menu');
      if (scenario.kind === 'reset') h.tap('reset');
    } else {
      h.drop('F',0,15);
      h.drop('G',0,18);
      if (scenario.kind === 'acknowledge') h.tap('read');
    }
    const key = [...storage.keys()].find(isGame);
    const baseline = storage.get(key);
    fault = status;
    h.tap(scenario.menu ?? (scenario.kind === 'result' ? 'read' : 'result-exit'));
    assert.equal(h.state().saveIssue.kind,scenario.kind);
    assert.equal(h.state().saveIssue.status,status);
    assert.deepEqual(h.state().painted.hits.map(hit=>hit.id),scenario.controls);
    assert.equal(h.state().painted.board,undefined);
    h.copy.length = 0;
    h.listeners.get('WindowResize')();
    assert.ok(h.copy.includes(scenario.copy[index]));
    assert.ok(h.copy.includes(scenario.menu
      ? scenario.kind === 'reset' ? '纸面 4/7 · 待选 5 张 · 1/2 页' : '纸面 5/7 · 待选 4 张'
      : '守望台来信'));
    if (scenario.kind === 'result') assert.ok(!h.copy.includes('来信已存好'));
    const poses = h.state().session.state.poses;
    h.drag({x:30,y:100},{x:70,y:175});
    assert.deepEqual(h.state().session.state.poses,poses);
    const saved = storage.get(key);
    if (status === 'unsaved') assert.equal(saved,baseline);
    else assert.notEqual(saved,baseline);
    const cold = await boot({storage:new Map(storage)});
    assert.deepEqual(cold.state().data,JSON.parse(saved));
    cold.runtime.destroy();
    fault = null;
    unreadable = false;
    const beforeRetry = writes;
    h.tap('retry');
    assert.equal(h.state().saveIssue,null);
    assert.equal(h.state().view,scenario.view);
    assert.equal(writes-beforeRetry,status === 'unsaved' ? 1 : 0);
    if (scenario.kind === 'reset') {
      assert.equal(Object.keys(h.state().session.state.poses).length,4);
      assert.equal(h.state().session.state.camera.x,-4);
    }
    if (scenario.kind === 'acknowledge') assert.equal(h.state().data.pendingResult,null);
    h.runtime.destroy();
  });
}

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
  assert.equal(h.state().ui.feedback.copy, '这里会重叠\n换个空位再放');
  const beforeOutside=h.state().session;
  const outside=h.drop('E',0,0,{end:{x:19,y:100}});
  assert.equal(outside.valid,false);
  assert.equal(h.state().ui.feedback.copy,'超出纸面了\n拖回纸面再放');
  assert.deepEqual(h.state().session,beforeOutside);
  assert.equal(Object.keys(h.state().session.state.poses).length, 4);
  h.drop('E', 6, 10, {cancel: true});
  assert.equal(h.state().session.state.poses.E, undefined);
  h.drop('E', 6, 10);
  assert.equal(h.state().ui.feedback.copy, '还没接上\n拖卡贴上去');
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
    assert.ok(h.copy.includes('刚才没算出来'));
    assert.equal(h.state().session.signalHint.receipt, undefined);
    h.tap('hint-more');
    for (let i = 0; i < 100 && h.state().ui.offer.status === 'eligible'; i++) await wait(5);
    assert.equal(h.state().ui.offer.status, 'available');
    assert.ok(h.copy.includes('看一步'));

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
