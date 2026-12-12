// The book is a disposable view of the native resources, not a runtime input.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {PACKING_CAMPAIGN} from '../../../godot/source/packing-campaign.js';
import {SIGNAL_LEVELS} from '../../../godot/source/phase-one/signal-levels.js';
import {BRIDGE_LEVELS} from '../../../godot/source/phase-one/bridge-levels.js';
import {LEVELS as CONVOY} from '../../../godot/source/starport-convoy/levels.js';
import {applyStroke, initialTracks, simulate} from '../../../godot/source/starport-convoy/model.js';
import {cabinsFor, occupied, orient} from '../../../demo/core.js';
import {createSignalRules} from '../../../demo/fusion-lab/signal-rules.js';
import {createBridge} from '../../../demo/phase-one/bridge.js';
import {renderBook} from './level-book.mjs';

const here = new URL('./', import.meta.url);
const read = path => readFileSync(new URL(path, here), 'utf8');
const godot = path => read('../../../godot/' + path);
const asset = path => godot('assets/' + path + '.tres').split('\ndata = ')[1];
const stations = {
  P: ['船舱拼装', 'packing', 'packing', 'packing-route/catalog', PACKING_CAMPAIGN.levels],
  S: ['星讯编织', 'star-letter-weaving', 'signal', 'signal-play/levels', SIGNAL_LEVELS],
  J: ['拼合星图', 'star-chart-puzzle', 'chart', 'chart-play/catalog'],
  C: ['星港编队', 'starport-convoy', 'convoy', 'convoy-play/levels', CONVOY],
  B: ['陨石立交', 'bridge-workshop', 'bridge', 'bridge-play/levels', BRIDGE_LEVELS],
};
const pad = n => String(n).padStart(2, '0');
const coord = ([x, y, z]) => '(' + [x, y, z].filter(n => n != null).join(',') + ')';
const at = ({x, y, z}) => coord([x, y, z]);
const cells = items => items.map(coord).join(' ');
const box = (w, h, initial = '·') => Array.from({length:h}, () => Array(w).fill(initial));
const axis = '坐标从左上角 (0,0) 起，先向右数列，再向下数行。';
const placement = '落点取转向后外接框的左上角。';
function action(a) {
  switch (a.type) {
    case 'place': return a.id + ' 放到 ' + at(a);
    case 'return': return a.id + ' 收回托盘';
    case 'rotate': return a.id + (a.axis ? ' 绕 ' + a.axis + ' 轴正转 90°' : ' 顺转 90°');
    case 'turnCabin': return '顺转第 ' + ((a.index ?? 0) + 1) + ' 舱';
    case 'holdCabin': return '切换第 ' + (a.index + 1) + ' 舱的锁扣';
    case 'trial': return '试跑两条路线';
    case 'read': return '点译读';
    default: throw new Error('未识别的参考动作 ' + a.type);
  }
}

function packing(l, f) {
  assert.equal(l.saveId, f.saveId);
  assert.deepEqual(l.hintActions, f.witness.map(({accepted, ...step}) => step));
  const grid = box(l.width, l.height, '×');
  for (const [x, y] of l.board) grid[y][x] = '·';
  const layout = l.pieces.map(piece => {
    const pos = l.initialPlacements?.[piece.id];
    if (pos) for (const [x, y] of occupied(piece, pos)) grid[y][x] = piece.id;
    const r = pos?.r ?? piece.initialRotation;
    const kind = piece.locked ? '固定' : piece.heavy ? '重型' : '普通';
    return `${piece.id} · ${kind} · ${pos ? at(pos) : '袋内'}　${cells(orient(piece.cells, r))}`;
  });
  const cabins = cabinsFor(l).map(({x,y,size}, i) => `第 ${i+1} 舱 ${coord([x,y])} 起 ${size}×${size}${l.initialHeldCabin === i ? '，开局锁定' : ''}`);
  return {
    goal: '所有伙伴完整入舱，不重叠、不越界。转舱后的朝向和锁态可保留。',
    rule: [l.instruction, cabins.join('，'), l.gears && '双舱反向联动', l.clutch && '可锁定一舱'].filter(Boolean).join('　'),
    grids: [grid], legend: '字母为已登船伙伴，· 为空格，× 为舱外。' + axis,
    layout: ['伙伴形状按开局朝向列出相对格坐标。' + placement, ...layout],
    steps: l.hintActions.length, unit: '参考动作',
    gesture: '手型和纸影演示一步，跨页先翻页。两步关留最后一步，其余保留最后两步。',
    solution: f.witness.map(action),
  };
}

function signal(l, f) {
  assert.deepEqual(l.hintActions, f.witness.filter(a => a.type !== 'read'));
  const rules = createSignalRules(l), base = rules.create();
  const layout = [], grids = [];
  for (const id of Object.keys(l.deck)) {
    const pos = base.poses[id], turn = base.turns[id];
    const grid = box(turn % 2 ? 3 : 2, turn % 2 ? 2 : 3);
    for (const {x,y,v} of rules.shape(id, turn)) grid[y][x] = String(v);
    grids.push(grid);
    layout.push(id + ' · ' + (pos ? '纸面 ' + at(pos) : '托盘') + ' · 初向 ' + turn * 90 + '°');
  }
  const merged = l.hintActions.filter((a, i, all) =>
    !(a.type === 'rotate' && all[i-1]?.type === 'rotate' && all[i-1].id === a.id));
  const anchors = (l.opening.anchorIds ?? []).filter(id => !base.poses[id]);
  const placed = Object.keys(base.poses).length;
  // Empty-sheet lamp guidance combines the first two placements into one grant.
  // Tray priority (anchorIds) is independent of that pair, notably on S23.
  let opening = '';
  if (!placed) {
    const turns = {}, pair = [];
    for (const step of l.hintActions) {
      if (step.type === 'rotate') turns[step.id] = (turns[step.id] ?? 0) + 1;
      if (step.type === 'place') {
        pair.push(step.id + (turns[step.id] ? ' 顺转 ' + turns[step.id] + ' 次' : ' 原向'));
        if (pair.length === 2) break;
      }
    }
    assert.equal(pair.length, 2, l.localId);
    opening = '空纸首次演示 ' + pair.join('、') + '，两张合计只扣一次。';
  }
  return {
    goal: '九张选七张，连成一组。每条接缝恰好接触两格，两对图案都相同，再点译读。',
    rule: '开局已放 ' + placed + ' 张。' + (anchors.length ? '托盘优先展示 ' + anchors.join('、') + '。' : '') + '参考解可整体换原点，摆卡时逐张移动。',
    grids, labels: Object.keys(l.deck),
    legend: '数字代表图案种类，相同数字为同一图案。按各卡开局朝向排列。',
    layout: ['纸面可向任意方向延伸。坐标为列、行，向右下递增。' + placement, ...layout],
    steps: merged.length, unit: '合并后动作',
    gesture: opening + (l.number === 1 ? '首次开局的自动首教不扣次。' : '') + '同卡连续转向合并计一次，译读不计入。手势依现场可行路径给出。',
    solution: f.witness.map(action),
  };
}

function chart(l, f) {
  const grid = box(l.cols, l.rows);
  const byId = new Map(l.pieces.map(p => [p.id,p]));
  const names = new Map(f.composition.map(item => [l.id+'-'+item.id,item.landmark]));
  assert.deepEqual([...l.preset,...l.trayOrder].sort(), [...byId.keys()].sort());
  for (const id of l.preset) {
    const p = byId.get(id);
    grid[p.row][p.col] = '定';
  }
  const solution = [], layout = [];
  for (const [i,id] of l.trayOrder.entries()) {
    const p = byId.get(id), turns = (4 - p.initialTurn) % 4;
    assert.ok(names.get(id), id);
    const tag = (i+1) + ' · ' + names.get(id);
    layout.push(`第 ${1+Math.floor(i/l.pageSize)} 页 · ${tag} · 初向 ${p.initialTurn*90}°`);
    solution.push(`${tag}，${turns ? '顺转 '+turns+' 次' : '不转'}，放到第 ${p.row+1} 行第 ${p.col+1} 列`);
  }
  return {
    goal: '将每片转正后放入自己的空槽，拼完整幅画。落位顺序可选，已落位的拼片固定。',
    rule: `${l.rows} 行 × ${l.cols} 列，预置 ${l.preset.length} 片，待拼 ${l.trayOrder.length} 片。托盘每页 ${l.pageSize} 片，落位后顺次补位。`,
    grids: [grid], legend: '定为预置片，· 为待拼槽。行列均从 1 数起。',
    layout: ['按开局托盘顺序编号，初向按相对正向顺时针角度标注。', ...layout],
    steps: l.trayOrder.length, unit: '待拼片',
    gesture: '优先演示选中片，未选时优先找已放片的邻片。转正与拖入合计一次，剩最后一片时不新揭示。',
    solution,
  };
}

function bridge(l, f) {
  const rules = createBridge(l);
  const [w,h] = l.bounds, grids = [box(w,h),box(w,h)];
  const layout = Object.keys(l.pieces).map(id => {
    const pose = l.initial.poses[id], shape = rules.ORIENTATIONS[id][l.initial.turns[id]];
    if (pose) for (const [x,y,z] of shape) grids[z+pose.z][y+pose.y][x+pose.x] = id;
    return id + ' · ' + (pose ? at(pose) : '托盘') + '　' + cells(shape);
  });
  const solved = f.witness.reduce((state, a) => rules.reduce(state,a).state, rules.create());
  assert.ok(rules.complete(solved), l.localId + ' 试跑未完成');
  return {
    goal: '装齐全部构件，不能越界或重叠。下层留空路，上层铺实体桥，同层沿共边格连通，试跑时两路同时通过。',
    rule: l.routes.map(r => (r.solid ? '上层实体' : '下层空格') + ' ' + coord(r.start) + ' → ' + coord(r.end)).join('　'),
    grids, labels: ['下层','上层'], legend: axis + '第三个数为高度，下层 0，上层 1。',
    layout: ['构件按开局朝向列出相对格坐标。落点是外接框的最小坐标。', ...layout],
    gesture: '本地两层免费提示。先诊断，再点「看下一步」看落位或移件虚影。搜索上限 2500 个节点，超限时可能无解答。给出具体一步才标记辅助，写入失败仍可能显示。',
    solution: f.witness.map(action),
  };
}

const directions = [[0,-1],[1,0],[0,1],[-1,0]];
const number = id => '①②③'['abc'.indexOf(id)];
const rails = '·╵╶└╷│┌├╴┘─┴┐┤┬┼';

// Match convoy_hint_solver.gd: remove stray cells first, then count only
// strokes that change the board. Shared trunks and fixed rails are not double-counted.
function repairs(level) {
  let board = initialTracks(level), count = 0;
  function edit(cells, erase) {
    const result = applyStroke(level, board, cells, {erase});
    assert.ok(result.ok, level.localId + ' ' + result.code);
    if (JSON.stringify(result.tracks) !== JSON.stringify(board)) count++;
    board = result.tracks;
  }
  for (const key of Object.keys(board)) {
    if (board[key] & ~level.hintTracks[key]) edit([key.split(',').map(Number)], true);
  }
  for (const [key, mask] of Object.entries(level.hintTracks)) {
    const [x,y] = key.split(',').map(Number);
    directions.forEach(([dx,dy],i) => {
      if (mask & (1 << i)) edit([[x,y],[x+dx,y+dy]], false);
    });
  }
  assert.deepEqual(board, level.hintTracks, level.localId);
  return count;
}

function convoy(l, f) {
  const grid = box(l.w, l.h);
  const layout = [l.ships.map(ship => number(ship.id) + ' ' + at(ship)).join('　') + '　出口 ' + at(l.exit)];
  for (const [x,y] of l.blocks) grid[y][x] = '×';
  for (const [kind, tracks] of [['初轨',l.initial],['固定轨',l.fixed],['停靠台',l.stops]]) {
    if (!tracks || !Object.keys(tracks).length) continue;
    const positions = Object.entries(tracks).map(([key,mask]) => {
      const [x,y] = key.split(',');
      grid[y][x] = kind === '停靠台' ? '停' : rails[mask];
      return '('+key+')'+rails[mask];
    });
    layout.push(kind+'　'+positions.join(' '));
  }
  const port = {N:'北',E:'东',S:'南',W:'西'};
  for (const [key, j] of Object.entries(l.junctions)) {
    const [x,y] = key.split(',');
    grid[y][x] = {N:'↑', E:'→', S:'↓', W:'←'}[j.output];
    layout.push(`汇口 (${key})　${j.inputs.map(d => port[d]).join('、')}入，${port[j.output]}出`);
  }
  for (const ship of l.ships) grid[ship.y][ship.x] = number(ship.id);
  grid[l.exit.y][l.exit.x] = '出';
  let board = initialTracks(l);
  const solution = f.routes.map(op => {
    const result = applyStroke(l, board, op.cells, {erase:!!op.erase});
    assert.ok(result.ok, l.localId);
    board = result.tracks;
    return (op.erase ? '擦除 ' : '铺轨 ') + op.cells.map(coord).join(' → ');
  });
  assert.deepEqual(board, l.hintTracks, l.localId);
  const run = simulate(l, board);
  assert.equal(run.status, 'success', l.localId);
  assert.deepEqual(run.arrivals, l.order);
  const arrivals = l.order.map(id => {
    const tick = run.frames.find(frame => frame.arrivals.includes(id)).tick;
    assert.equal(tick, f.arrivalTicks[id]);
    return number(id) + ' 第 ' + tick + ' 拍';
  });
  solution.push('试运行　' + arrivals.join('，'));
  const budget = l.budget == null ? '不限轨量' : `可编辑轨道最多占 ${l.budget} 格，含初轨，共用格只计一次`;
  return {
    goal: '同时出发，按 ' + l.order.map(number).join(' → ') + ' 依次到站，避免断轨、碰撞和错序。',
    rule: budget + '。' + (Object.keys(l.stops ?? {}).length ? '经过停靠台时原地多占一拍。' : ''),
    grids: [grid], legend: '圈号为起点，箭头为汇口出向，× 为障碍。' + axis,
    layout, steps: repairs(l), unit: '单段修复',
    gesture: '按初盘修到参考解的单段铺轨、单格擦轨计。一次示范同支路一至两段。只剩最后一步时不新揭示，事故诊断免费。',
    solution,
  };
}

export function quota(prefix, steps) {
  if (prefix === 'B') return null;
  const short = prefix === 'P' || prefix === 'S';
  const limit = short ? Math.min(steps < 4 ? 1 : 3, Math.max(0,steps - (steps < 4 ? 1 : 2)))
                      : Math.min(5, Math.floor(steps * 0.4));
  const free = Math.min(short ? 1 : 2, limit), share = Number(limit > free);
  return {limit, free, share, video: limit - free - share};
}

export function validateNotes(notes, ids) {
  assert.deepEqual(Object.keys(notes).sort(), [...ids].sort(), '策划说明须按原题标识一一对应');
  for (const id of ids) {
    assert.deepEqual(Object.keys(notes[id]).sort(), ['challenge','focus','progression','trap'], id);
    for (const value of Object.values(notes[id])) assert.ok(typeof value === 'string' && value.trim(), id + ' 缺少策划判断');
  }
}

export function stationCards(prefix) {
  const [station, folder, mode, path, source] = stations[prefix];
  const data = JSON.parse(asset(path));
  const levels = data.boards ?? data.levels ?? Object.values(data.puzzles);
  // Station maps embed ExtResource references beside their JSON levels array.
  const route = prefix === 'P' ? data.levels :
    JSON.parse(asset('stations/' + mode).replace(/ExtResource\("\d+"\)/g, 'null')).levels;
  const replay = JSON.parse(godot('tests/fixtures/stage1-' + mode + '.json'));
  const cases = prefix === 'J' ? replay.isolated : replay.levels;
  const notes = JSON.parse(read(folder + '/level-design.json'));
  const hiddenIds = godot('scenes/home/home.gd').match(/^const HIDDEN_ROUTES := (\[.*\])$/m);
  assert.ok(hiddenIds, '请复核大厅入口');
  const hidden = JSON.parse(hiddenIds[1].replaceAll('&"', '"')).includes(mode);
  assert.equal(levels.length, route.length, station);
  assert.equal(levels.length, cases.length, station);
  if (source) assert.equal(levels.length, source.length, station);
  validateNotes(notes, levels.map(l => l.localId));
  return levels.map((l,i) => {
    const code = prefix + pad(i+1);
    const key = (prefix === 'J' ? 'jigsaw' : mode) + ':' + pad(i+1);
    const entry = route[i], f = prefix === 'J' ? cases[i].fixture : cases[i];
    assert.equal(l.number, i+1, code);
    assert.equal(l.key, key, code);
    assert.equal(l.localId, prefix === 'P' ? 'P' + pad(l.saveId) : code, code);
    assert.equal(f.id, i+1, code);
    assert.equal(entry.id, i+1, code);
    assert.equal(entry.chapter, l.chapterId, code);
    assert.equal(entry.title, l.title, code);
    if (prefix !== 'P') assert.equal(entry.key, key, code);
    const expected = prefix === 'J' ? {...cases[i].level, image: code.toLowerCase()+'.png'} : {...source[i]};
    if ('BS'.includes(prefix)) expected.id = key; // sync_assets.mjs nativeKeyedLevels
    for (const k of Object.keys(expected)) {
      assert.deepEqual(l[k], expected[k], code + ' ' + k + ' 与正式数据不符，请核对资源同步');
    }
    const body = {P:packing, S:signal, J:chart, C:convoy, B:bridge}[prefix](l, f);
    const budget = quota(prefix, body.steps);
    const hint = budget ? `正式上限 ${budget.limit} 次，免费 ${budget.free}、自愿分享 ${budget.share}、激励视频 ${budget.video}。渠道未配置时可能更少。只演不代走。` : '';
    const fingerprint = createHash('sha256').update(JSON.stringify(l)).digest('hex');
    return {code, station, hidden, chapter:l.chapterId, title:l.title, key, source:l.localId,
      saveId:l.saveId, revision:l.revision ?? l.levelVersion ?? l.version, asset:path, fingerprint,
      ...notes[l.localId], ...body, budget, hint};
  });
}

export function getCard(input) {
  assert.match(input ?? '', /^[PSCJB]\d\d$/i, '用法：node cards.mjs P03|S30|C60|B01|J01');
  const code = input.toUpperCase(), card = stationCards(code[0]).find(item => item.code === code);
  assert.ok(card, '无此正式关卡 ' + code);
  return card;
}

export function textCard(c) {
  const grids = c.grids.map((grid,i) =>
    [c.labels?.[i], ...grid.map(row => row.join(' '))].filter(Boolean).join('\n')).join('\n\n');
  return [
    '# ' + c.code + ' · ' + c.title,
    `${c.station} · 第 ${c.chapter} 章 · ${c.hidden ? '大厅隐藏' : '大厅开放'} · ${c.key} · 原题 ${c.source}` +
      (c.saveId ? ' · saveId ' + c.saveId : ''),
    '## 通关条件', c.goal, c.rule,
    '## 初始布局', '~~~text\n' + grids + '\n~~~', c.legend, ...c.layout,
    '## 策划解读（难度未经真人标定）', '核心发现　' + c.focus, '难度判断　' + c.challenge, '关卡递进　' + c.progression,
    '## 误区与恢复', c.trap,
    '## 当前提示', c.budget && `${c.steps} 个${c.unit}。${c.hint}`, c.gesture,
    '## 一条参考解（未认证最优）', c.solution.map((s,i) => (i+1)+'. '+s).join('\n'),
    '来源　godot/assets/' + c.asset + '.tres · ' + c.key,
  ].filter(Boolean).join('\n\n') + '\n';
}

export function allCards() {
  return Object.keys(stations).flatMap(stationCards);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const option = process.argv[2];
  assert.equal(process.argv.length, 3, '用法：node level-cards.mjs 关号|--check|--write');
  if (option === '--check' || option === '--write') {
    const cards = allCards(), html = renderBook(cards);
    const file = new URL('level-book.html', here);
    if (option === '--write') writeFileSync(file, html);
    else assert.ok(readFileSync(file,'utf8') === html, '关卡图册过期。复核关卡考点、提示与前后衔接，再运行 node docs/game-design/gameplay/level-cards.mjs --write');
    console.log(cards.length + ' 关，开放 ' + cards.filter(c => !c.hidden).length + ' 关。' + (option === '--check' ? '逐关图册同步。' : '已更新逐关图册。'));
  } else process.stdout.write(textCard(getCard(option)));
}
