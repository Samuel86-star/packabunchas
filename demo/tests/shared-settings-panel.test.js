import test from 'node:test';
import assert from 'node:assert/strict';
import {createSettingsPanel, settingsPanelPosition} from '../settings-panel.js';

test('the lobby and all play menus send preferences to one owner, and actions to the opening scene', () => {
  const values = {music: false, sound: true, reducedMotion: false};
  const preferences = {
    read: () => values,
    toggle(key) { values[key] = !values[key]; },
  };
  const events = [];
  const open = (scene, mode, restartLabel) => createSettingsPanel(320, {
    mode, restartLabel, preferences, onAction: id => events.push([scene, id]),
  });
  const lobby = open('船坞', 'browse');
  lobby.activate('music');
  lobby.activate('backdrop');
  lobby.activate('restart');
  assert.deepEqual(events, [['船坞', 'close']]);
  const rows = panel => panel.layout.controls.filter(c => c.kind === 'preference');
  const games = ['船舱拼装', '星讯编织', '陨石立交', '拼合星图', '星港编队'];
  for (const scene of games) {
    const menu = open(scene, 'play', scene === '星讯编织' ? '重玩' : '重玩本关');
    assert.deepEqual(rows(menu), rows(lobby));
    assert.equal(menu.layout.title, '菜单');
    assert.equal(values.music, true);
    events.length = 0;
    menu.activate('backdrop');
    menu.activate('close');
    assert.deepEqual(events, []);
    menu.activate('rules');
    menu.activate('restart');
    menu.activate('back');
    assert.deepEqual(events, [[scene, 'rules'], [scene, 'restart'], [scene, 'resume']]);
  }
  open('船舱拼装', 'play').activate('music');
  assert.deepEqual(values, {music: false, sound: true, reducedMotion: false});
});

test('a stage with restart unavailable gives the row to help and ignores a stale restart intent', () => {
  const actions = [];
  const panel = createSettingsPanel(272, {
    mode: 'play', restartLabel: null, preferences: {}, onAction: id => actions.push(id),
  });
  const {controls, w} = panel.layout;
  const rules = controls.find(c => c.id === 'rules');
  const resume = controls.find(c => c.id === 'resume');
  assert.equal(w, 240);
  assert.equal(rules.w, controls[0].w);
  assert(panel.layout.h >= resume.y + resume.h + 16, 'narrow cards keep the full resume key above the lower rim');
  assert.equal(controls.find(c => c.id === 'restart'), undefined);
  panel.activate('restart');
  panel.activate('resume');
  assert.deepEqual(actions, ['resume']);
});

const panelFor = (width, options = {}) => createSettingsPanel(width, {
  preferences: {read: () => ({music: false, sound: true, reducedMotion: false})},
  onAction() {}, ...options,
});
const near = (actual, expected) => assert(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`);

test('lobby scales the approved card with side space, a desktop cap and safe short-height fitting', () => {
  const reference = panelFor(320).layout;
  assert.deepEqual([reference.w, reference.h], [260, 245]);
  for (const [width, height, expectedWidth] of [[320, 568, 288], [390, 844, 358], [430, 932, 398], [768, 1024, 420], [1440, 900, 420], [390, 280, 208]]) {
    const viewport = {width, height, insetTop: 20, insetBottom: 20, navigation: {bottom: 48}};
    const availableHeight = height - 48 - 20 - 16;
    const {layout} = panelFor(width, {mode: 'lobby', availableHeight});
    const scale = expectedWidth / reference.w;
    near(layout.w, expectedWidth);
    near(layout.h, reference.h * scale);
    const position = settingsPanelPosition(layout, viewport);
    assert(position.x >= 16);
    assert(position.y >= 56);
    assert(position.y + layout.h <= height - 28 + 1e-9);
    assert.equal(layout.title, reference.title);
    assert.equal(layout.dismissOutside, true);
    for (const [index, control] of layout.controls.entries()) {
      for (const key of ['x', 'y', 'w', 'h']) near(control[key], reference.controls[index][key] * scale);
      assert(control.x >= 0 && control.y >= 0);
      assert(control.x + control.w <= layout.w && control.y + control.h <= layout.h);
      if (height >= 568) assert(control.h >= 44, 'normal portrait retains minimum touch size');
    }
  }
  assert.deepEqual(panelFor(390, {mode: 'browse', availableHeight: 100}).layout, reference, 'browse geometry remains compact');
  assert.deepEqual(panelFor(390, {mode: 'play', availableHeight: 100}).layout, panelFor(390, {mode: 'play'}).layout, 'play geometry is unchanged');
});

test('lobby keeps browsing actions and a custom play return caption keeps the resume action', () => {
  const actions = [];
  const lobby = panelFor(390, {mode: 'lobby', onAction: id => actions.push(id)});
  for (const id of ['close', 'backdrop', 'back', 'resume']) lobby.activate(id);
  assert.deepEqual(actions, ['close', 'close', 'close']);
  const play = panelFor(390, {mode: 'play', resumeLabel: '返回游戏', onAction: id => actions.push(id)});
  assert.equal(play.layout.controls.find(c => c.id === 'resume').label, '返回游戏');
  assert.equal(panelFor(390, {mode: 'play'}).layout.controls.find(c => c.id === 'resume').label, '继续游戏');
  play.activate('resume');
  assert.equal(actions.at(-1), 'resume');
});

function paintedPanel(panel) {
  const calls = [], stack = [];
  let transform = {a: 1, d: 1, e: 0, f: 0};
  const rect = (x, y, w, h) => ({x: transform.e + x * transform.a, y: transform.f + y * transform.d, w: w * transform.a, h: h * transform.d});
  const ctx = {
    save() { stack.push({...transform}); },
    restore() { transform = stack.pop(); },
    scale(x, y) { transform.a *= x; transform.d *= y; },
    translate(x, y) { transform.e += x * transform.a; transform.f += y * transform.d; },
    getTransform() { return transform; },
    createLinearGradient() { return {addColorStop() {}}; },
    measureText(text) { const size = parseFloat(this.font); return {width: text.length * size * .6, actualBoundingBoxAscent: size * .8, actualBoundingBoxDescent: size * .2}; },
    drawImage(image, ...args) { calls.push({kind: image.id, ...rect(...args.slice(-4))}); },
    fillRect(...args) { calls.push({kind: 'separator', ...rect(...args)}); },
    fillText(text, x, y) { calls.push({kind: text, ...rect(x, y, this.measureText(text).width, parseFloat(this.font))}); },
  };
  const art = Object.fromEntries(Object.entries({frame: [780, 1040], plaque: [544, 248], saddleTrack: [520, 230], greenTrack: [520, 230], compassThumb: [240, 240], close: [120, 120]})
    .map(([id, [width, height]]) => [id, {id, width, height}]));
  panel.paint(ctx, art, {body: 'Journal', title: 'Display'});
  assert.deepEqual(transform, {a: 1, d: 1, e: 0, f: 0}, 'painting restores the host transform');
  return calls;
}

test('lobby paint scales every material and text by exactly the touch-target ratio', () => {
  const reference = panelFor(320), original = paintedPanel(reference);
  for (const width of [320, 390, 430, 768]) {
    const panel = panelFor(width, {mode: 'lobby'}), painted = paintedPanel(panel);
    const ratio = panel.layout.controls[0].w / reference.layout.controls[0].w;
    assert.equal(painted.length, original.length);
    for (const [index, call] of painted.entries()) {
      assert.equal(call.kind, original[index].kind);
      for (const key of ['x', 'y', 'w', 'h']) near(call[key], original[index][key] * ratio);
      assert(call.x >= 0 && call.y >= 0 && call.x + call.w <= panel.layout.w + 1e-9, call.kind + ' stays inside the card');
      if (!['航行设置', '音乐', '音效', '减少动态效果', '开启', '关闭'].includes(call.kind)) {
        assert(call.y + call.h <= panel.layout.h + 1e-9, call.kind + ' stays above the lower rim');
      }
    }
  }
});
