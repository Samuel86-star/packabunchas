// Run from any directory. Only a fully verified batch replaces the sibling report.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, renameSync, writeFileSync} from 'node:fs';
import {
  createPuzzle, create, candidatePage, reduce, status, piecePath, serialize, restore,
} from '../../../../../demo/phase-one/jigsaw.js';

const root = new URL('../', import.meta.url);
const approved = [1, 2, 3, 4, 5, 6, 7, 15, 21, 29];
const fullRoute = Array.from({length: 30}, (_, i) => i + 1);
const args = process.argv.slice(2);
assert.ok(args.length === 0 || (args.length === 1 && /^--through-chapter=[2-5]$/.test(args[0])),
  '用法：node verify-chart.mjs [--through-chapter=2|3|4|5]');
const chapter = args.length ? Number(args[0].at(-1)) : 5;
const scope = end => fullRoute.filter(n => approved.includes(n) || n <= 6 * end);
const numbers = scope(chapter);
const textFile = path => readFileSync(new URL(path, root), 'utf8');
const pad = number => String(number).padStart(2, '0');
const stem = number => `ch${Math.ceil(number / 6)}-j${pad(number)}`;
const hash = text => createHash('sha256').update(text).digest('hex');
const assertIDs = (actual, expected, message) =>
  assert.deepEqual([...actual].sort(), [...expected].sort(), message);

// Scheme 1 is separately registered; historical composition approval remains
// in the blueprint and is not reissued by this mechanical rule replay.
const contract = JSON.parse(textFile('verify/recut-contract.json'));
function checkInventory() {
  for (const [dir, extension] of [['levels', 'json'], ['cards', 'md']]) {
    const file = n => stem(n) + '.' + extension;
    const names = readdirSync(new URL(dir + '/', root)).filter(name => name.endsWith('.' + extension));
    assertIDs(names, fullRoute.map(file), dir + ' exact route coverage');
    for (const n of numbers) {
      const path = dir + '/' + file(n);
      assert.equal(hash(textFile(path)), contract.files[path], '方案一登记文件发生变更：' + path);
    }
  }
}

function checkBlueprint() {
  const blueprint = textFile('00-blueprint-30.md');
  const rows = blueprint.split('\n').filter(line => /^\| J\d{2} ·/.test(line)).map(line =>
    line.split('|').slice(1, -1).map(cell => cell.trim()));
  assert.equal(rows.length, 30);
  const beats = ['121122', '223133', '223134', '233144', '334142'];
  for (const [index, beat] of beats.entries()) {
    const chapter = rows.slice(index * 6, index * 6 + 6);
    const ratings = chapter.map(row => row[2].slice(1)).join('');
    assert.equal(ratings, beat, '蓝图六拍');
    const counts = [1, 2, 3, 4, 5].map(d => [...ratings].filter(v => +v === d).length);
    assert.ok(blueprint.includes(`| Ch${index + 1} | ${[...beat].join('、')} | ${counts.join(' | ')} |`));
  }
  assert.deepEqual([1, 2, 3, 4, 5].map(d => rows.filter(row => row[2] === 'D' + d).length), [7, 9, 9, 5, 0]);
  assert.equal(new Set(rows.map(row => row[6])).size, 30);
  rows.forEach((row, index) => assert.ok(row[0].startsWith('J' + pad(index + 1) + ' · ')));
  return rows;
}

// Enumerate the board first, then remove the pinned cells exactly as the tray does.
function checkTray(config, level) {
  const order = level.trayOrder;
  const loose = new Set(order);
  const canonical = new Set();
  const allCorners = new Set();
  for (const byColumn of [false, true]) {
    const main = Array.from({length: byColumn ? level.cols : level.rows}, (_, i) => i);
    const cross = Array.from({length: byColumn ? level.rows : level.cols}, (_, i) => i);
    for (const flipMain of [false, true]) for (const flipCross of [false, true]) for (const snake of [false, true]) {
      const scan = [];
      for (const [i, a] of (flipMain ? [...main].reverse() : main).entries()) {
        const backwards = snake && i % 2 === 1 ? !flipCross : flipCross;
        for (const b of (backwards ? [...cross].reverse() : cross)) {
          const id = byColumn ? `r${b}c${a}` : `r${a}c${b}`;
          if (loose.has(id)) scan.push(id);
        }
      }
      allCorners.add(scan.join(','));
      if (!flipMain && !flipCross) {
        canonical.add(scan.join(','));
        canonical.add([...scan].reverse().join(','));
      }
    }
  }
  assert.ok(!canonical.has(order.join(',')), '托盘等于常规行列／蛇形或逆序');
  assert.ok(!allCorners.has(order.join(',')), '托盘等于某一角起的行列／蛇形');
}

const schemaSample = JSON.parse(textFile('levels/ch1-j01.json'));
function checkDesign(number, config, level, row, card) {
  assertIDs(Object.keys(config), Object.keys(schemaSample), '配置字段须与校准批一致');
  for (const key of ['openingAnchors', 'composition', 'confusionGroups']) {
    for (const entry of config[key]) assertIDs(Object.keys(entry), Object.keys(schemaSample[key][0]), key + ' 字段');
  }
  assertIDs(Object.keys(config.suLimits), ['S', 'U'], '面积上限字段');
  const {preplaced, trayOrder, composition, initialTurns, openingAnchors, hints, confusionGroups, suLimits} = config;
  const cardLines = card.split('\n');
  const ids = level.pieces.map(p => p.id);
  const loose = level.pieces.filter(p => !p.preplaced).map(p => p.id);
  assert.equal(config.id, 'jigsaw:' + pad(number));
  assert.equal(config.localId, stem(number));
  assert.equal(config.version, contract.versions[config.id]);
  assert.equal(level.pageSize, 3);
  assert.equal(config.difficulty, row[2]);
  assert.equal(config.title, row[0].split(' · ')[1]);
  assert.equal(`${level.cols}×${level.rows}`, row[3]);
  const pages = candidatePage(level, create(level)).pageCount;
  assert.equal([ids.length, preplaced.length, loose.length, pages].join('/'), row[4]);
  assert.equal(level.pieces.filter(p => p.initialTurn !== 0).length, parseInt(row[5]));
  assertIDs(Object.keys(initialTurns), ids, '每一片均须显式给出初向');
  preplaced.forEach(id => assert.equal(initialTurns[id], 0));
  assertIDs(trayOrder, loose, '托盘无重且全覆盖');
  checkTray(config, level);
  assert.equal(config.artStatus, 'pending-net-art');
  for (const key of ['pixelReconstruction', 'suMeasured', 'humanPlaytest']) assert.equal(config[key], 'not-run');
  assert.equal(config.optimal, 'unproven');
  assert.deepEqual([suLimits.S, suLimits.U], row[9].split('/').map(Number));
  assert.ok(config.scene?.trim());
  assertIDs(composition.map(cell => cell.id), ids, '构图漏格或重格');
  assert.equal(new Set(composition.map(cell => cell.landmark)).size, ids.length);
  assert.deepEqual([...card.matchAll(/^##\s+(\d+)[.．、]/gm)].map(m => +m[1]), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.ok(card.includes('../levels/' + config.localId + '.json'));
  for (const {id, landmark, cue} of composition) {
    assert.ok(landmark?.trim() && cue?.trim(), id + ' 缺少画面指令');
    const gridRow = cardLines.find(line => line.startsWith('| ' + id + ' |') && line.includes(landmark));
    assert.ok(gridRow?.includes(cue), id + ' 题卡缺少对应构图');
  }
  assertIDs(Object.keys(hints), loose, '每一待拼片均有三级提示');
  for (const id of loose) {
    const layers = ['observe', 'compare', 'step'].map(key => hints[id][key]);
    assert.equal(new Set(layers).size, 3);
    for (const layer of layers) {
      assert.equal(typeof layer, 'string');
      assert.match(layer, /\p{Script=Han}/u);
      assert.match(layer, /^[\p{Script=Han}，。！？；、：『』「」“”（）《》…\s]+$/u, id + ' 玩家提示含代码或非中文字符');
    }
    const hintRow = cardLines.find(line => line.startsWith('| ' + id + ' |') && line.includes(layers[0]));
    assert.ok(hintRow && layers.every(layer => hintRow.includes(layer)), id + ' 题卡与逐片提示不符');
  }
  assert.ok(confusionGroups.length >= 1);
  for (const {pieces, confusion, evidence} of confusionGroups) {
    assert.ok(pieces.length >= 2 && pieces.every(id => ids.includes(id)));
    assert.equal(new Set(pieces).size, pieces.length);
    assert.ok(confusion?.trim() && evidence?.trim());
  }
  assert.equal(openingAnchors.length, 2);
  assert.equal(new Set(openingAnchors.map(a => a.id)).size, 2);
  assert.deepEqual(openingAnchors.map(a => a.page), [1, Math.min(2, pages)]);
  for (const {id, label, page} of openingAnchors) {
    assert.ok(label?.trim() && trayOrder.slice(0, Math.min(6, loose.length)).includes(id));
    const state = page === 1 ? create(level) : act(level, create(level), {type: 'page', page: page - 1});
    assert.ok(candidatePage(level, state).ids.includes(id), '开局抓手与真实候选页不符');
  }
  const [first, second] = openingAnchors.map(a => a.id);
  if (number === 1) assertIDs(preplaced, ['r1c0', 'r2c0']);
  if (number === 3) {
    assert.deepEqual(preplaced, ['r1c1']);
    const flatEdges = id => Object.values(level.pieces.find(p => p.id === id).edges).filter(e => e.seam === null).length;
    assert.deepEqual([flatEdges(first), flatEdges(second)], [2, 1], '锁舌角片、铰链边片');
  }
  if (number === 7) {
    assert.match(composition.find(p => p.id === first).landmark, /灯帽/);
    assert.equal(level.pieces.find(p => p.id === first).initialTurn, 3);
    assert.equal(Object.values(initialTurns).filter(Boolean).length, 3);
    assert(Object.values(initialTurns).includes(2), '灯塔保留半圈迁移');
  }
  if (number === 9) assert(Object.values(initialTurns).includes(2), '钟楼仍须判断半圈方向');
  if (number === 15) {
    const arch = composition.find(cell => cell.id === first);
    assert.match(arch.landmark, /窄拱窗/);
    assert.match(arch.cue, /碎石/);
    assert.match(composition.find(cell => cell.id === second).landmark, /直堤.*出水口/);
    assert.ok(composition.some(cell => cell.landmark.includes('圆窗') && /直堤|平直石堤/.test(cell.cue)));
  }
  if (number === 21) {
    assertIDs(preplaced, ['r0c0', 'r4c3']);
    assert.deepEqual([first, second], ['r1c1', 'r3c1']);
  }
  if (number === 19) {
    const [left, right] = [...preplaced].map(id => level.pieces.find(p => p.id === id)).sort((a, b) => a.col - b.col);
    assert.deepEqual([left.col, right.col], [0, level.cols - 1], '双岸各固定一端');
    for (const [anchor, fixed] of [[first, left], [second, right]]) {
      const p = level.pieces.find(p => p.id === anchor);
      assert.equal(Math.abs(p.row - fixed.row) + Math.abs(p.col - fixed.col), 1, '起手抓手须与本岸端点共边');
    }
  }
  if (number === 16) {
    const fixedRows = [...new Set(level.pieces.filter(p => p.preplaced).map(p => p.row))];
    assert.deepEqual(fixedRows, [2, 3], '半成品的下两排是完整椅架与毯身');
  }
  if (number === 28) {
    assert.match(composition.find(c => c.id === second).landmark, /穗/);
    assert.notEqual(initialTurns[second], 0, '午睡舱唯一转向片应为垂穗');
  }
  if (number === 29) {
    assert.deepEqual([first, second], ['r0c0', 'r4c3']);
    assert.deepEqual([initialTurns[first], initialTurns[second]], [0, 0]);
  }
}

// Compare actual Bézier paths in source coordinates, without a texture or rasterizer.
function checkGeometry(level) {
  const parts = new Map();
  for (const p of level.pieces) {
    const path = piecePath(level, p.id, 0);
    assert.deepEqual(path[0], ['moveTo', p.col, p.row]);
    assert.deepEqual(path.at(-1), ['closePath']);
    for (let turn = 1; turn < 4; turn++) {
      const rotated = piecePath(level, p.id, turn);
      assert.equal(rotated.length, path.length);
      path.forEach(([method, ...coords], i) => {
        assert.equal(rotated[i][0], method);
        assert.equal(rotated[i].length, coords.length + 1);
        for (let j = 0; j < coords.length; j += 2) {
          let x = coords[j] - p.col - .5, y = coords[j + 1] - p.row - .5;
          for (let k = 0; k < turn; k++) [x, y] = [-y, x];
          assert.ok(Math.abs(rotated[i][j + 1] - (x + p.col + .5)) < 1e-9);
          assert.ok(Math.abs(rotated[i][j + 2] - (y + p.row + .5)) < 1e-9);
        }
      });
    }
    let pos = 1, start = path[0].slice(1);
    for (const [side, dr, dc] of [['top', -1, 0], ['right', 0, 1], ['bottom', 1, 0], ['left', 0, -1]]) {
      const edge = p.edges[side];
      const exterior = p.row + dr < 0 || p.row + dr >= level.rows || p.col + dc < 0 || p.col + dc >= level.cols;
      assert.equal(edge.seam === null, exterior);
      const n = exterior ? 1 : level.seams[edge.seam].commands.length;
      const segments = [];
      for (const [method, ...coords] of path.slice(pos, pos + n)) {
        if (exterior) assert.equal(method, 'lineTo');
        const points = [start];
        for (let j = 0; j < coords.length; j += 2) points.push(coords.slice(j, j + 2));
        start = points.at(-1);
        segments.push(points);
      }
      const endX = p.col + Number(side === 'top' || side === 'right');
      const endY = p.row + Number(side === 'bottom' || side === 'right');
      assert.deepEqual(start, [endX, endY], '每条边必须在本格对应的顶点结束');
      if (!exterior) {
        if (!parts.has(edge.seam)) parts.set(edge.seam, []);
        parts.get(edge.seam).push({segments, polarity: edge.polarity});
      }
      pos += n;
    }
    assert.equal(pos, path.length - 1);
    assert.deepEqual(start, [p.col, p.row]);
  }
  assert.equal(parts.size, (level.rows - 1) * level.cols + (level.cols - 1) * level.rows);
  for (const owners of parts.values()) {
    assert.equal(owners.length, 2);
    const [a, b] = owners;
    assert.equal(a.polarity, -b.polarity);
    assert.deepEqual(a.segments, [...b.segments].reverse().map(segment => [...segment].reverse()));
  }
}

function act(level, state, action) {
  const result = reduce(level, state, action);
  assert.equal(result.ok, true, JSON.stringify(action) + ' ' + result.reason);
  return result.state;
}

function reject(level, state, action, reason) {
  const before = structuredClone(state);
  const result = reduce(level, state, action);
  assert.equal(result.ok, false);
  assert.equal(result.reason, reason);
  assert.equal(result.state, state);
  assert.deepEqual(result.state, before);
  return result.state;
}

function browse(level, state, page) {
  assert.ok(page >= 0 && page < candidatePage(level, state).pageCount);
  if (page === state.page) return state;
  if (state.selected !== null) state = act(level, state, {type: 'select', id: null});
  const direction = Math.sign(page - state.page);
  const distance = Math.abs(page - state.page);
  for (let i = 0; i < distance; i++) {
    const nextPage = state.page + direction;
    state = act(level, state, {type: 'page', page: nextPage});
    assert.equal(state.page, nextPage);
    checkPage(level, state);
  }
  return state;
}

function selectVisible(level, state, id) {
  const loose = level.trayOrder.filter(key => !state.pieces[key].placed);
  state = browse(level, state, Math.floor(loose.indexOf(id) / level.pageSize));
  assert.ok(candidatePage(level, state).ids.includes(id));
  return state.selected === id ? state : act(level, state, {type: 'select', id});
}

// "point" is the centre of the piece at release, in a synthetic square-cell frame.
function release(level, id) {
  const {row, col} = level.pieces.find(p => p.id === id);
  return {type: 'release', point: {x: 50 * col + 25, y: 50 * row + 25},
    frame: {x: 0, y: 0, width: 50 * level.cols, height: 50 * level.rows}, tolerance: 8};
}

function turnUpright(level, state) {
  const id = state.selected;
  const count = (4 - state.pieces[id].turn) % 4;
  for (let i = 0; i < count; i++) state = act(level, state, {type: 'rotate'});
  assert.equal(state.pieces[id].turn, 0);
  return state;
}

function roundtrip(level, state) {
  const saved = restore(level, serialize(level, state));
  assert.equal(saved.ok, true);
  assert.deepEqual(saved.state, state);
  return saved.state;
}

function checkPage(level, state) {
  const loose = level.trayOrder.filter(id => !state.pieces[id].placed);
  const count = Math.max(1, Math.ceil(loose.length / 3));
  assert.ok(state.page >= 0 && state.page < count);
  assert.deepEqual(candidatePage(level, state), {
    page: state.page, pageCount: count, ids: loose.slice(3 * state.page, 3 * state.page + 3),
  });
}

function replay(level, order, state = create(level)) {
  const committed = state.history.length;
  let flips = 0, rotations = 0;
  for (const [index, id] of order.entries()) {
    const previousPage = state.page;
    state = selectVisible(level, state, id);
    flips += Math.abs(state.page - previousPage);
    rotations += (4 - state.pieces[id].turn) % 4;
    state = turnUpright(level, state);
    if (index === Math.floor(order.length / 2)) state = roundtrip(level, state);
    state = act(level, state, release(level, id));
    assert.equal(status(level, state).complete, index === order.length - 1);
    assert.equal(status(level, state).placed, level.pieces.length - order.length + index + 1);
    assert.equal(state.history.length, committed + index + 1);
    checkPage(level, state);
  }
  assert.deepEqual(status(level, state), {total: level.pieces.length, placed: level.pieces.length, complete: true});
  roundtrip(level, state);
  return {flips, rotations};
}

function checkRejections(level, config) {
  const group = config.confusionGroups.find(g => g.pieces.every(id => level.trayOrder.includes(id)));
  assert.ok(group, '须有两枚待拼片可真实演练易混错接');
  const [id, other] = group.pieces;
  let state = create(level);
  reject(level, state, {type: 'undo'}, 'initial-state');
  for (const key of config.preplaced) reject(level, state, {type: 'rotate', id: key}, 'locked-piece');
  state = selectVisible(level, state, id);
  state = reject(level, state, release(level, other), 'wrong-slot');
  if (state.pieces[id].turn === 0) state = act(level, state, {type: 'rotate'});
  state = reject(level, state, release(level, id), 'wrong-turn');
  assert.deepEqual(restore(level, '{'), {ok: false, state: null, reason: 'incompatible-or-corrupt-save'});
  state = turnUpright(level, roundtrip(level, state));
  const before = structuredClone(state);
  state = act(level, state, release(level, id));
  reject(level, state, {type: 'select', id}, 'locked-piece');
  reject(level, state, {type: 'rotate', id}, 'locked-piece');
  state = selectVisible(level, state, other);
  reject(level, state, release(level, id), 'occupied-slot');
  state = act(level, roundtrip(level, state), {type: 'undo'});
  assert.deepEqual(state, before, '单片撤销应还原落位前的选片、朝向、页码和历史');
  reject(level, state, {type: 'undo'}, 'initial-state');
  state = act(level, state, release(level, id));
  assert.equal(state.pieces[id].placed, true);
  replay(level, level.trayOrder.filter(key => key !== id), state);
  return [id, other];
}

function checkLastPage(level) {
  let state = create(level);
  const lastPage = candidatePage(level, state).pageCount - 1;
  state = browse(level, state, lastPage);
  const tail = candidatePage(level, state).ids;
  for (const id of tail) {
    state = turnUpright(level, selectVisible(level, state, id));
    const before = structuredClone(state);
    state = act(level, state, release(level, id));
    checkPage(level, state);
    if (id !== tail.at(-1)) assert.equal(state.page, lastPage);
    else {
      assert.equal(state.page, Math.max(0, lastPage - 1));
      assert.deepEqual(act(level, roundtrip(level, state), {type: 'undo'}), before);
    }
  }
  return lastPage ? `${lastPage + 1}→${lastPage}` : '唯一页，收空后仍为 1';
}

function compareTopics(results) {
  let pairs = 0;
  const shared = [];
  for (const [i, a] of results.entries()) for (const b of results.slice(i + 1)) {
    pairs++;
    assert.notEqual(a.config.title, b.config.title, '重名场景');
    assert.notEqual(a.config.scene.trim(), b.config.scene.trim(), '取景描述重复');
    const landmarks = r => r.config.composition.map(cell => cell.landmark.trim()).sort();
    assert.notDeepEqual(landmarks(a), landmarks(b), '地标集合完全重复');
    // Strip IDs, titles and design prose from the comparison of actual rule parameters.
    const profile = r => [r.level.cols, r.level.rows, r.level.pageSize, r.config.preplaced.length,
      r.level.trayOrder.length, r.pages, r.rotated];
    if (JSON.stringify(profile(a)) === JSON.stringify(profile(b))) shared.push([a.code, b.code]);
    const ruleKey = r => [r.level.cols, r.level.rows, r.level.pageSize,
      r.level.pieces.map(p => [p.preplaced, p.initialTurn]), r.level.trayOrder];
    assert.notDeepEqual(ruleKey(a), ruleKey(b), '含托盘的规则配置重复');
    const anchors = r => r.config.openingAnchors.map(anchor => anchor.label.trim()).sort();
    assert.notDeepEqual(anchors(a), anchors(b), '两个起手地标同时重复');
  }
  assert.equal(pairs, results.length * (results.length - 1) / 2);
  return {pairs, shared};
}

function checkHintLibrary(results) {
  const seen = new Map();
  const steps = new Map();
  const normalize = line => line.normalize('NFKC').replace(/[^\p{Script=Han}]/gu, '');
  function unique(index, key, owner) {
    assert.ok(key.length > 0, owner + ' 没有可见线索');
    assert.ok(!index.has(key), owner + ' 与 ' + index.get(key) + ' 提示重文');
    index.set(key, owner);
  }
  for (const {code, config} of results) {
    for (const [id, hint] of Object.entries(config.hints)) {
      assertIDs(Object.keys(hint), ['observe', 'compare', 'step'], '三级提示字段');
      for (const [layer, line] of Object.entries(hint)) {
        const owner = [code, id, layer].join('/');
        unique(seen, normalize(line), owner);
        if (layer === 'step') {
          const visual = line.replace(/(?:从[上下左右]数)?第[一二三四五六]+[排行列格个]|[上中下底顶]排[左中右]?[边央侧]?/gu, '');
          unique(steps, normalize(visual), owner);
        }
      }
    }
  }
  return seen.size;
}

function run(number, row) {
  const name = stem(number);
  const raw = textFile('levels/' + name + '.json');
  const card = textFile('cards/' + name + '.md');
  const config = JSON.parse(raw);
  const level = createPuzzle(config);
  checkDesign(number, config, level, row, card);
  checkGeometry(level);
  const orders = config.openingAnchors.map(({id}, i) => [
    id, ...(i === 0 ? level.trayOrder : [...level.trayOrder].reverse()).filter(key => key !== id),
  ]);
  const traversals = orders.map(order => replay(level, order));
  for (const order of orders) {
    assert.ok(card.replaceAll('`', '').includes(order.join(' → ')), '题卡通关见证与实跑顺序不符');
  }
  if (number === 7) {
    const cap = orders[0][0];
    let state = selectVisible(level, create(level), cap);
    state = reject(level, state, release(level, cap), 'wrong-turn');
    state = act(level, state, {type: 'rotate'});
    assert.equal(state.pieces[cap].turn, 0);
    assert.equal(act(level, state, release(level, cap)).pieces[cap].placed, true);
  }
  return {name, code: 'J' + pad(number), config, level, orders, traversals, wrong: checkRejections(level, config),
    clamp: checkLastPage(level), pages: candidatePage(level, create(level)).pageCount,
    rotated: level.pieces.filter(p => p.initialTurn !== 0).length, raw};
}

function buildReport(results, {pairs, shared}, hintLines) {
  const source = new URL('../../../../../demo/phase-one/jigsaw.js', import.meta.url);
  const counts = results.reduce((n, r) => [n[0] + r.level.pieces.length, n[1] + r.level.trayOrder.length], [0, 0]);
  const seamCount = results.reduce((sum, r) => sum + Object.keys(r.level.seams).length, 0);
  const report = [
    '# 拼合星图 · J01–J30 全线终审验算',
    '',
    '**方案一重切规则回放（30/30）。** 本报告只登记当前题面、切分、提示与回放；历史构图签批不等于本次新规则与净图再次获批。原签批指纹见[蓝图终审记录](../00-blueprint-30.md#制作人终审)，本次逐文件指纹见 [recut-contract.json](recut-contract.json)。',
    '',
    `本次规则回放通过 ${results.length}/30 关。每关从两个不同地标起手，各自完成整幅画，共 ${results.length * 2} 条见证。另有 ${results.length} 条从错槽、错向、纠正、撤销后继续到末片的回放。构图任务覆盖 ${counts[0]} 格，三级提示绑定 ${counts[1]} 枚待拼片，共 ${hintLines} 条提示。净图与 320px 真人辨识待验。`,
    '',
    '## 一、逐关实跑',
    '',
    '首、次抓手页码从一数起。转向数只计开局非零的待拼片。末页栏记录实际放尽该页后，页码回到哪里。S/U 是制作上限。',
    '',
    '| 题卡 | 评级 | 列×行 | 预置／待拼／页 | 转向数 | 两个起手地标（开局页） | 错槽演练（片→错槽） | 末页 | S/U ≤ |',
    '| --- | --- | --- | --- | ---: | --- | --- | --- | --- |',
  ];
  for (const {config: c, name, code, level, pages, rotated, wrong, clamp} of results) {
    const anchors = c.openingAnchors.map(a => a.label + '（' + a.page + '）').join('／');
    report.push(`| [${code} · ${c.title}](../cards/${name}.md) | ${c.difficulty} | ${level.cols}×${level.rows} | ${c.preplaced.length}／${level.trayOrder.length}／${pages} | ${rotated} | ${anchors} | ${wrong.join('→')} | ${clamp} | ${c.suLimits.S}%／${c.suLimits.U}% |`);
  }
  report.push('', '## 二、两条完整见证', '',
    '下列片号按实际成功落位顺序记录。每次都按压紧后的托盘重算目标页，翻到可见页、选片、按当前朝向顺转，再把片心松到来源槽。在半程保存、恢复后继续，末片落定才完成。两次回放均核对每步页内容、完成计数以及终局存档。换页数逐次统计相邻两页之间的主动翻页。自然补位和末页回夹分别核验。', '',
    '| 题面 | 甲 · 从第一处开始 | 乙 · 从另一处开始 | 主动换页（甲／乙） | 顺转次数（甲／乙） |', '| --- | --- | --- | --- | --- |');
  for (const {code, name, orders, traversals} of results) {
    report.push(`| [${code}](../levels/${name}.json) | ${orders[0].join(' → ')} | ${orders[1].join(' → ')} | ${traversals.map(t => t.flips).join('／')} | ${traversals.map(t => t.rotations).join('／')} |`);
  }
  report.push('', '## 三、规则边界与构图复核', '',
    '- **起手与托盘。** 每关的两枚开局抓手均在前六枚或更短的完整托盘中。每关首页至少一枚，J04 两枚同页。托盘只含待拼片，各一枚。三十关均避开左上起逐行、逐列、两种蛇形和它们的逆序。另从四角、两个主轴、直行和蛇形共十六种扫描过滤预置，三十关均无匹配。J04 保留三预置、一页三待拼，预置从左下盘沿移到左上炉拱，待拼按月牙、左下盘沿、布角排列，解除旧排列不可去序的限制。',
    '- **错误与恢复。** 每关把一枚实际易混片拖向另一枚的空槽得到 wrong-slot；朝向错误时回到自己的槽得到 wrong-turn。两次均核对返回原因、盘面、选片、页码、历史完全一致。原地转正落位后尝试移动锁片、占用同槽；再读档、撤销一片并重放直到完成。有预置的题另验预置锁定。J04 只有一页，实际验到末片收空后仍为第一页以及撤销复原；其余二十九关均触发真实页码回夹。',
    `- **几何。** ${counts[0]} 格均调用真实 piecePath，四向共比对 ${4 * counts[0]} 份路径。${seamCount} 条内缝的两侧端点与贝塞尔控制点反向重合，外框为直线，边的端点与格顶点吻合。释放测试使用合成槽位中心，真实触控、图像透明边以及纹理解码留待原生采集。`,
    '- **四道代表题。** J07 的首页灯帽在正确槽先因朝向被拒，顺转一次即可落位。J15 设计为同色两屋，圆窗接直堤、窄拱窗接石滩，需要窗形与岸位相互印证。J21 左上梁榫和右下齿堰锁定，全盘正向，在六页中从叉绳或宽叶接起。J29 的左上铰座和右下木柄均为正向待拼，两条见证分别从这两端入画，在七页中归正十枚片。',
    '- **逐片提示。** 逐片核对观察、关系、具体一步与题卡文本。逐句检查中文字符，再统一全半角、去标点和空白，在所有关卡及层级间查重。具体一步另剥离常见排、列、格位词复查。两次均无重文。指向正确场景的画面线索仍需用净图做盲辨。',
    '', '## 四、场景与参数去重', '',
    `逐对检查 ${pairs} 对。题名、取景描述、成对起手地标与全套地标集合分别比较，完全重复各为零。参数去掉题号、文案与版本，只比较列行、页容量、逐格预置及朝向、清单次序，完整重复为零。按片数、预置数、页数与转向数单独看，共有 ${shared.length} 对同规格：${shared.map(pair => pair.join('／')).join('、') || '无'}。`,
    '',
    'J03 起引入轻转向；J05、J06 的铜弧与绳线在兼容外形下比较画面。J12 的石岸与桅轴、J18 的两处遮挡保留各自判断。J21 保留二十片零转向的检索隔离，J29 保留空框与双端起手。各关实际转向配额和见证见上表；不得沿用旧版的全正向或同负荷结论。',
    '',
    '| 终审时可对读的题 | 两种画面各要判断什么 |',
    '| --- | --- |',
    '| J09／J11／J12 方向 | 钟楼混合三个非零初向，靠缺齿与悬链定正。船台要求海面水平、铅锤竖直而滑轨仍斜。白石海门的石岸与船各有一套方向参照。 |',
    '| J13／J14／J15 消歧 | 奶灰云汽靠月缘或锯齿矿脊分家；通信山口靠宽、窄两道流光各自的出缝方向；河汊双屋须合看窗形与岸位。 |',
    '| J17／J18／J24 遮挡 | 芦苇截断船舷。冰洞的同一根皮带先被冰柱挡住，又遮住矿脉。月镜画面还要排除框内偏移的梁影。 |',
    '| J19／J21／J25 跨区 | 两岸分岩面与木跳板；温室从卷轮和池沿向篮耳靠拢；山渠要沿逐级加宽的湿痕把泉眼接到田脚。 |',
    '| J23／J27 辨弧 | 盐田用实体阶角厚度和水波断点识别暗部倒影；无地平线的转台用壳内铆钉与轨外方齿确定两段弧。 |',
    '| J26／J28／J30 收放 | 乐队从管、鼓与箱的组合辨认铜环；吊床只借一束垂穗定向；回航窗用尾迹分岔和推杯动作重建窗外与桌边。 |',
    '', '### 逐章累计验算', '',
    '每个阶段包含已批准的十关，以及截至该章补入的题。下表从最终题面按同一阶段范围复算；部分章节复验只输出结果，完整验算更新本报告。', '',
    '| 阶段 | 累计关数 | 构图格 | 待拼片 | 通关见证 | 恢复至完成 | 关卡对数 |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...[2, 3, 4, 5].map(ch => {
      const stage = results.filter(r => scope(ch).includes(Number(r.code.slice(1))));
      const total = stage.reduce((n, r) => n + r.level.pieces.length, 0);
      const loose = stage.reduce((n, r) => n + r.level.trayOrder.length, 0);
      const n = stage.length;
      return `| Ch${ch} | ${n} | ${total} | ${loose} | ${2*n} | ${n} | ${n*(n-1)/2} |`;
    }),
    '', '## 五、美术与真人待验', '',
    '上游保留早期任务书状态 artStatus = pending-net-art、pixelReconstruction = not-run、suMeasured = not-run、humanPlaytest = not-run、optimal = unproven；这些字段不覆盖当前生产原画的真实状态。此验算器只执行 JS 规则，Godot 导入、真实切片和运行画面由本轮生产报告单独记录，实体手机与真人试玩仍待验证。',
    '',
    '1. 每题提交可追溯的独立净图与许可，保留同源参考图。检查每格的地标、遮挡、跨缝证据与各组可信错接能否在实际裁片中辨认。用正式纹理重建整图，对非抗锯齿带逐像素比对，边带宽度、误差和差异图另记。',
    '2. 在 320×568 实际托盘、正常亮度下由两人独立圈出易混色和低信息区，再把每一待拼格分成十六个等面积样格；S、U 分别用命中数除以十六倍待拼数。按原始比例对本关上限，分歧超过五个百分点或涉及关键片则逐格复核。',
    '3. 逐片盲辨覆盖预置片。保留免费全图，隐藏片号、答案与吸附反馈，随机给出正确与可信错误的落点或朝向。首轮核心与碎片玩家各五人，分别记录口述证据、首次吸附、求助、自愿继续和误触。任一片只能逐槽试插即退回重构，再复查标准屏和大屏。首十五秒仅用于观察。',
    '', '## 六、复验入口', '',
    '`node docs/review/level-design-staging/star-chart-puzzle/verify/verify-chart.mjs`',
    '',
    `规则来源为 [demo/phase-one/jigsaw.js](../../../../../demo/phase-one/jigsaw.js)，SHA-256 为 \`${hash(readFileSync(source))}\`。按题号顺序串接三十份配置原文的 SHA-256 为 \`${hash(results.map(r => r.raw).join(''))}\`。脚本全部断言成功后才更新本报告。`,
    '', '产品宪章中的确定性推理、错误可恢复与自主提示，分别落实为每格可指出的可见证据、错放后的同盘续解、由粗到细的三级求助。玩家能否说出依据、愿否接着拼，由真人记录判定。[产品宣言](../../../../game-design/product/brainstorm/product-manifesto.md)', '');
  return report.join('\n');
}

const blueprint = checkBlueprint();
checkInventory();
const results = numbers.map(number => {
  try {
    return run(number, blueprint[number - 1]);
  } catch (error) {
    throw new Error(stem(number) + ' 校验失败', {cause: error});
  }
});
const comparisons = compareTopics(results);
const hintLines = checkHintLibrary(results);
const cells = results.reduce((sum, r) => sum + r.level.pieces.length, 0);
const loose = results.reduce((sum, r) => sum + r.level.trayOrder.length, 0);
assert.equal(hintLines, 3 * loose);
if (chapter === 5) {
  assert.deepEqual([results.length, cells, loose, comparisons.pairs, hintLines], [30, 368, contract.statistics.loose, 435, contract.statistics.clues]);
  assert.equal(results.reduce((sum, r) => sum + r.rotated, 0), contract.statistics.rotated);
  assert.equal(results.reduce((sum, r) => sum + r.config.preplaced.length, 0), contract.statistics.preset);
  const report = buildReport(results, comparisons, hintLines);
  const temporary = new URL(`verification-report.${process.pid}.tmp`, import.meta.url);
  writeFileSync(temporary, report);
  renameSync(temporary, new URL('verification-report.md', import.meta.url));
}
console.log(`PASS · Ch${chapter} · ${results.length} 关 · ${cells} 格 · ${loose} 枚待拼 · ${hintLines} 条独立提示 · ${results.length * 2} 条双起手见证 · ${results.length} 条错误恢复至完成 · ${comparisons.pairs} 对去重`);
