// Authored planar, layered pin-and-gap mechanism, not a full 3D physics replica.
import { createSound } from '../sound.js';
const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const INK = '#654735';
export const WORKBENCH = { x: 40, y: 65, cell: 22, cols: 5, rows: 3 };
export const BOARD = { x: 38, y: 292, cell: 44, cols: 6, rows: 4 };
export const RING_GEOMETRY = {
  x: 250, y: 126, travel: 130,
  outer: { radius: 50, tube: 6, halfGap: 42 * RAD },
  inner: { radius: 26, tube: 5, halfGap: 38 * RAD },
};
const KEY = [[0, 0], [1, 0], [1, 1], [2, 1]];
export const KEY_TARGET = [[2, 1], [3, 1], [1, 2], [2, 2]];
const FIXED_SHAFT = { x: 0, y: 6, radius: 3, label: '固定轴' };
const LATCH = { x: 50, y: 0, radius: 4, label: '待修锁舌' };
const CARRIER_PINS = [
  { x: 0, y: -6, radius: 3, label: '外扣穿销' },
  { x: 38, y: 0, radius: 4, label: '外扣前销' },
];
const BOXES = {
  H: { w: 2, h: 1, axis: 'x', label: '暖炉', fill: '#bc7558' },
  V: { w: 1, h: 2, axis: 'y', label: '竖箱', fill: '#bda47d' },
  B: { w: 2, h: 1, axis: 'x', label: '横箱', fill: '#b69672' },
};

export function createWarehouse() {
  return {
    key: { x: 0, y: 0, angle: 0, flipped: false, installed: false },
    rings: { outer: { angle: 0, removed: false }, inner: { angle: 90, removed: false } },
    boxes: { H: { x: 0, y: 1 }, V: { x: 2, y: 0 }, B: { x: 2, y: 3 } },
  };
}

function normalize(cells) {
  const x = Math.min(...cells.map(p => p[0]));
  const y = Math.min(...cells.map(p => p[1]));
  return cells.map(p => [p[0] - x, p[1] - y]);
}

export function keyCells(key) {
  let cells = KEY.map(([x, y]) => [key.flipped ? -x : x, y]);
  for (let n = 0; n < key.angle / 90; n++) cells = cells.map(([x, y]) => [-y, x]);
  return normalize(cells).map(([x, y]) => [x + key.x, y + key.y]);
}

function cellSignature(cells) {
  return cells.map(p => p.join(',')).sort().join(';');
}

export function keyFits(key) {
  return cellSignature(keyCells(key)) === cellSignature(KEY_TARGET);
}

function inWorkbench(key) {
  return keyCells(key).every(([x, y]) => x >= 0 && x < 5 && y >= 0 && y < 3);
}

function angleDistance(a, b) {
  return Math.abs(((a - b + Math.PI) % TAU + TAU) % TAU - Math.PI);
}

// Exact distance to the C-ring's centerline arc, including its two rounded ends.
export function distanceToRing(point, id, angle, offset = 0) {
  const g = RING_GEOMETRY[id];
  const x = point.x - offset, y = point.y;
  const direction = Math.atan2(y, x), gap = angle * RAD;
  if (angleDistance(direction, gap) >= g.halfGap) return Math.abs(Math.hypot(x, y) - g.radius);
  return Math.min(...[-1, 1].map(side => {
    const a = gap + side * g.halfGap;
    return Math.hypot(x - Math.cos(a) * g.radius, y - Math.sin(a) * g.radius);
  }));
}

function clearanceAt(state, id, angle, offset) {
  const obstacles = [FIXED_SHAFT];
  if (id === 'outer' && !state.key.installed) obstacles.push(LATCH);
  if (id === 'inner' && !state.rings.outer.removed) obstacles.push(...CARRIER_PINS);
  const checks = obstacles.map(pin => ({
    clearance: distanceToRing(pin, id, angle, offset) - RING_GEOMETRY[id].tube - pin.radius,
    label: pin.label,
  }));
  if (id === 'outer' && !state.rings.inner.removed) {
    for (const pin of CARRIER_PINS) checks.push({
      clearance: distanceToRing({ x: pin.x + offset, y: pin.y }, 'inner', state.rings.inner.angle)
        - RING_GEOMETRY.inner.tube - pin.radius,
      label: '内扣实心环壁挡住外扣穿销',
    });
  }
  return checks.reduce((a, b) => a.clearance < b.clearance ? a : b);
}

// A distance function is Lipschitz: certify whole intervals rather than sample
// endpoints (which would let a pin tunnel through a ring). Ambiguous contact is blocked.
function sweptClearance(evaluate, maxTravel) {
  const stack = [[0, 1]];
  while (stack.length) {
    const [a, b] = stack.pop(), mid = (a + b) / 2;
    const result = evaluate(mid);
    if (result.clearance < -1e-7) return { clear: false, blocker: result.label };
    const bound = maxTravel * (b - a) / 2;
    if (result.clearance > bound + 1e-7) continue;
    if (bound < 1e-5) return { clear: false, blocker: result.label };
    stack.push([a, mid], [mid, b]);
  }
  return { clear: true };
}

export function ringMotion(state, id, kind, delta = 0) {
  if (!Object.hasOwn(state.rings, id) || state.rings[id].removed) return { clear: false, blocker: '锁件已取下' };
  const angle = state.rings[id].angle;
  if (kind === 'turn') {
    if (Math.abs(delta) !== 45) return { clear: false, blocker: '每次转动45°' };
    return sweptClearance(t => clearanceAt(state, id, angle + delta * t, 0),
      RING_GEOMETRY[id].radius * Math.abs(delta) * RAD);
  }
  if (kind === 'pull') {
    if (id === 'inner') {
      const sweptStopper = { x: 4, y: 3, w: 1 + RING_GEOMETRY.travel / BOARD.cell, h: 1 };
      const blocker = Object.entries(state.boxes).find(([box, position]) => overlaps(sweptStopper, { ...position, ...BOXES[box] }));
      if (blocker) return { clear: false, blocker: `${BOXES[blocker[0]].label}挡住止挡的退出轨道` };
    }
    return sweptClearance(t => clearanceAt(state, id, angle, RING_GEOMETRY.travel * t), RING_GEOMETRY.travel);
  }
  return { clear: false, blocker: '未知动作' };
}

export function stopperPosition(state) {  return { x: 4 + (state.rings.inner.removed ? RING_GEOMETRY.travel / BOARD.cell : 0), y: 3, w: 1, h: 1, label: '内扣止挡' };
}

export function railObstacles(state) {
  const obstacles = [{ x: 1, y: 3, w: 1, h: 1, label: '固定货架' }];
  const stopper = stopperPosition(state);
  if (stopper.x < BOARD.cols) obstacles.push(stopper);
  return obstacles;
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function slidePath(state, id, delta) {
  const box = Object.hasOwn(BOXES, id) ? BOXES[id] : null;
  if (!box || !Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 6) return { clear: false, blocker: '选择箱体沿导轨滑动' };
  const start = state.boxes[id];
  for (let n = 1; n <= Math.abs(delta); n++) {
    const position = { ...start, [box.axis]: start[box.axis] + Math.sign(delta) * n };
    if (position.x < 0 || position.y < 0 || position.y + box.h > BOARD.rows
      || position.x + box.w > BOARD.cols && (id !== 'H' || position.x > BOARD.cols || position.y !== 1)) {
      return { clear: false, blocker: '仓库边界；只有暖炉能从右侧出口离开' };
    }
    const moving = { ...position, w: box.w, h: box.h };
    const obstacles = railObstacles(state).concat(Object.entries(state.boxes)
      .filter(([other]) => other !== id).map(([other, p]) => ({ ...p, ...BOXES[other] })));
    const blocker = obstacles.find(item => overlaps(moving, item));
    if (blocker) return { clear: false, blocker: blocker.label };
  }
  return { clear: true, position: { ...start, [box.axis]: start[box.axis] + delta } };
}

// Furthest legal slide in each direction, for the range highlight and the
// clamped landing marker. Pure reads of the same path check the reducer uses.
export function slideRange(state, id) {
  if (!Object.hasOwn(BOXES, id)) return { min: 0, max: 0 };
  let min = 0, max = 0;
  for (let d = -1; d >= -6; d--) { if (slidePath(state, id, d).clear) min = d; else break; }
  for (let d = 1; d <= 6; d++) { if (slidePath(state, id, d).clear) max = d; else break; }
  return { min, max };
}

export function reduceWarehouse(state, action) {
  const reject = message => ({ state, message });
  if (!action || completeWarehouse(state)) return reject('暖炉已经送达；可撤销回看');
  if (['moveKey', 'turnKey', 'flipKey', 'installKey'].includes(action.type)) {
    if (state.key.installed) return reject('修理片已嵌入接口');
    const key = { ...state.key };
    if (action.type === 'moveKey') {
      if (!Number.isInteger(action.dx) || !Number.isInteger(action.dy) || (!action.dx && !action.dy)) return reject('修理片按格平移');
      key.x += action.dx; key.y += action.dy;
    } else if (action.type === 'turnKey') {
      if (Math.abs(action.delta) !== 90) return reject('修理片每次转90°');
      key.angle = (key.angle + action.delta + 360) % 360;
    } else if (action.type === 'flipKey') key.flipped = !key.flipped;
    else {
      if (!keyFits(key)) return reject('轮廓未贴合：镜像接口需要翻面');
      key.installed = true;
    }
    if (!inWorkbench(key)) return reject('修理片不能越出工作台');
    return { state: { ...state, key }, message: key.installed ? '接点贴合，外扣锁舌缩回' : '修理片已调整' };
  }
  if (action.type === 'turnRing' || action.type === 'pullRing') {
    const motion = ringMotion(state, action.id, action.type === 'turnRing' ? 'turn' : 'pull', action.delta);
    if (!motion.clear) return reject(`${motion.blocker}，不能穿过`);
    const ring = { ...state.rings[action.id] };
    if (action.type === 'turnRing') ring.angle = (ring.angle + action.delta + 360) % 360;
    else ring.removed = true;
    return { state: { ...state, rings: { ...state.rings, [action.id]: ring } },
      message: ring.removed ? (action.id === 'outer' ? '外扣连同穿销退出，内扣可抽出' : '内扣止挡退出了横箱导轨') : '缺口已转动；抽出时全程检查碰撞' };
  }
  if (action.type === 'slide') {
    if (action.axis && action.axis !== BOXES[action.id]?.axis) return reject('横箱只横滑，竖箱只竖滑');
    const path = slidePath(state, action.id, action.delta);
    if (!path.clear) return reject(`${path.blocker}挡住了通道`);
    const next = { ...state, boxes: { ...state.boxes, [action.id]: path.position } };
    return { state: next, message: completeWarehouse(next) ? '暖炉送进温室，伙伴有暖意了' : '箱体沿原导轨滑动' };
  }
  return reject('此物件不支持这个动作');
}

export function completeWarehouse(state) { return state.boxes.H.x === BOARD.cols; }

function controls(state, selected) {
  if (completeWarehouse(state)) return [];
  if (!selected || selected === 'key' || selected === 'socket') {
    if (state.key.installed) return [];
    return [
      ...[[ -1, 0, '左移' ], [1, 0, '右移'], [0, -1, '上移'], [0, 1, '下移']].map(([dx, dy, label]) =>
        ({ id: `key-${dx}-${dy}`, label, action: { type: 'moveKey', dx, dy } })),
      { id: 'key-turn', label: '转90°', action: { type: 'turnKey', delta: 90 } },
      { id: 'key-flip', label: '翻面 ↔', action: { type: 'flipKey' } },
      { id: 'key-install', label: '嵌入接口', action: { type: 'installKey' } },
    ];
  }
  if (Object.hasOwn(state.rings, selected)) {
    if (state.rings[selected].removed) return [];
    return [
      { id: 'ring-left', label: '逆转45°', action: { type: 'turnRing', id: selected, delta: -45 } },
      { id: 'ring-right', label: '顺转45°', action: { type: 'turnRing', id: selected, delta: 45 } },
      { id: 'ring-pull', label: '向右抽出 →', action: { type: 'pullRing', id: selected } },
    ];
  }
  if (Object.hasOwn(BOXES, selected)) return [-1, 1].map(delta => ({
    id: `slide-${delta}`, label: BOXES[selected].axis === 'x' ? (delta < 0 ? '向左滑' : '向右滑') : (delta < 0 ? '向上滑' : '向下滑'),
    action: { type: 'slide', id: selected, delta },
  }));
  return [];
}

// One active area at a time: repair bench, then the interlocked rings, then
// the box rail. Inactive areas stay visible but veiled; touching them explains
// what comes first instead of silently doing nothing.
export function stageOf(state) {
  if (completeWarehouse(state)) return 'done';
  if (!state.key.installed) return 'key';
  if (!state.rings.inner.removed) return 'rings';
  return 'boxes';
}
const STAGE_GUIDE = {
  key: '先修好左上角的接口：点铜色修理片，用底部按钮翻面、移动、嵌入',
  rings: '接口修好了；现在转动双层锁件，把两个扣都向右抽出',
  boxes: '锁件解开了；现在按住箱子沿导轨拖动，送暖炉出库',
};
function regionOf(state, id) {
  if (id === 'key' || id === 'socket') return 'key';
  if (Object.hasOwn(state.rings, id)) return 'rings';
  if (Object.hasOwn(BOXES, id)) return 'boxes';
  return null;
}
const STAGE_FIRST = {
  key: '先修好左上角的修理片接口，锁件随后才能动',
  rings: '先解开上面的相扣锁件，仓内止挡还卡着横箱',
  boxes: '锁件已解开，上面的机关不用动了',
};

function pointer(state, { selected, hit, from, to, drag }) {
  const id = hit || selected;
  if (!id) return { selected };
  const stage = stageOf(state), region = hit ? regionOf(state, hit) : null;
  if (region && stage !== 'done' && region !== stage)
    return { selected: null, message: STAGE_FIRST[stage] };
  const result = { selected: id === 'socket' ? 'key' : id };
  if (!drag) return result;
  const dx = to.x - from.x, dy = to.y - from.y;
  if (id === 'key' || id === 'socket') result.action = { type: 'moveKey', dx: Math.round(dx / WORKBENCH.cell), dy: Math.round(dy / WORKBENCH.cell) };
  else if (Object.hasOwn(BOXES, id)) {
    const axis = BOXES[id].axis;
    // A perpendicular drag is rejected, not silently projected into a legal move.
    if (axis === 'x' ? Math.abs(dy) > Math.abs(dx) : Math.abs(dx) > Math.abs(dy))
      return { ...result, message: `${BOXES[id].label}只能${axis === 'x' ? '横向' : '纵向'}滑动` };
    result.action = { type: 'slide', id, delta: Math.round((axis === 'x' ? dx : dy) / BOARD.cell) };
  } else if (Object.hasOwn(state.rings, id) && !state.rings[id].removed) {
    if (dx > 32 && Math.abs(dy) < 28) result.action = { type: 'pullRing', id };
    else {
      const a = Math.atan2(from.y - RING_GEOMETRY.y, from.x - RING_GEOMETRY.x);
      const b = Math.atan2(to.y - RING_GEOMETRY.y, to.x - RING_GEOMETRY.x);
      const change = Math.atan2(Math.sin(b - a), Math.cos(b - a));
      if (Math.abs(change) > 0.2) result.action = { type: 'turnRing', id, delta: Math.sign(change) * 45 };
    }
  }
  return result;
}

function text(ctx, value, x, y, size = 13, color = INK) {
  ctx.font = `${size}px Journal, serif`; ctx.textAlign = 'center'; ctx.fillStyle = color;
  const metrics = ctx.measureText(value);
  const ascent = metrics.actualBoundingBoxAscent ?? size * 0.75;
  const descent = metrics.actualBoundingBoxDescent ?? size * 0.15;
  ctx.fillText(value, x, y + (ascent - descent) / 2);
}

function rect(ctx, x, y, w, h, fill, stroke = '#987858', radius = 7) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke();
}

function draw(ctx, state, { selected }) {
  const hits = [];
  rect(ctx, 23, 16, 314, 239, '#e8d7b5', '#967254', 12);
  ctx.save(); ctx.setLineDash([3, 4]); ctx.strokeStyle = '#bb9c74';
  ctx.strokeRect(30, 23, 300, 225); ctx.restore();
  text(ctx, '修理片工作台', 100, 40, 15);
  for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) rect(ctx, WORKBENCH.x + x * 22, WORKBENCH.y + y * 22, 21, 21, '#dfccaa', '#c3ad86', 2);
  KEY_TARGET.forEach(([x, y]) => {
    const px = WORKBENCH.x + x * 22, py = WORKBENCH.y + y * 22;
    rect(ctx, px + 2, py + 2, 17, 17, '#7c6650', '#69523c', 2);
  });
  hits.push({ id: 'socket', x: WORKBENCH.x, y: WORKBENCH.y, w: 110, h: 66 });
  keyCells(state.key).forEach(([x, y]) => {
    const px = WORKBENCH.x + x * 22, py = WORKBENCH.y + y * 22;
    rect(ctx, px + 1, py + 1, 19, 19, state.key.installed ? '#b99b61' : '#d0aa63', selected === 'key' ? '#7b4c2f' : '#ad8146', 3);
    ctx.beginPath(); ctx.arc(px + 11, py + 11, 2, 0, TAU); ctx.fillStyle = '#735239'; ctx.fill();
  });
  if (!state.key.installed) hits.push({ id: 'key', x: WORKBENCH.x, y: WORKBENCH.y, w: 110, h: 66,
    contains: (x, y) => keyCells(state.key).some(([cx, cy]) => x >= WORKBENCH.x + cx * 22 && x < WORKBENCH.x + (cx + 1) * 22 && y >= WORKBENCH.y + cy * 22 && y < WORKBENCH.y + (cy + 1) * 22) });
  text(ctx, state.key.installed ? '接点已修复' : 'Z → S · 允许翻面', 100, 153, 12);
  text(ctx, state.key.installed ? '锁舌已缩回' : '深色凹槽是目标', 100, 176, 12);
  if (completeWarehouse(state)) {
    rect(ctx, 35, 55, 130, 132, '#e7d5b2', '#b49a70', 5);
    ctx.beginPath(); ctx.moveTo(48, 97); ctx.lineTo(100, 66); ctx.lineTo(152, 97);
    ctx.lineTo(152, 159); ctx.lineTo(48, 159); ctx.closePath(); ctx.fillStyle = '#f0dfbd'; ctx.fill();
    ctx.strokeStyle = '#a88b62'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(100, 67); ctx.lineTo(100, 159); ctx.moveTo(49, 98); ctx.lineTo(151, 98); ctx.stroke();
    rect(ctx, 68, 120, 64, 34, BOXES.H.fill, '#8b593e', 5);
    text(ctx, '暖炉', 100, 134, 13); text(ctx, '送达温室', 100, 173, 13);
    for (const x of [83, 100, 117]) {
      ctx.beginPath(); ctx.moveTo(x, 114); ctx.bezierCurveTo(x - 7, 108, x + 7, 104, x, 99);
      ctx.strokeStyle = '#bd8658'; ctx.lineWidth = 2; ctx.stroke();
    }
  }

  const { x: cx, y: cy } = RING_GEOMETRY;
  text(ctx, '双层相扣锁件', cx, 40, 15);
  if (!state.rings.inner.removed) text(ctx, '黑点：固定轴与穿销', cx, 60, 10);
  // Different depth layers overlap in projection; only their cross-layer pins collide.
  for (const id of ['outer', 'inner']) {
    const ring = state.rings[id], g = RING_GEOMETRY[id];
    if (ring.removed) continue;
    const a = ring.angle * RAD;
    ctx.beginPath(); ctx.arc(cx, cy, g.radius, a + g.halfGap, a + TAU - g.halfGap);
    ctx.lineWidth = g.tube * 2 + (selected === id ? 4 : 0); ctx.lineCap = 'round';
    ctx.strokeStyle = selected === id ? '#785036' : '#8d6f47'; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy - 1, g.radius, a + g.halfGap, a + TAU - g.halfGap);
    ctx.lineWidth = g.tube * 2 - 3; ctx.strokeStyle = id === 'outer' ? '#c6a067' : '#b98461'; ctx.stroke();
    hits.push({ id, x: cx - g.radius - 14, y: cy - g.radius - 14, w: (g.radius + 14) * 2, h: (g.radius + 14) * 2,
      contains: (x, y) => distanceToRing({ x: x - cx, y: y - cy }, id, ring.angle) <= g.tube + 10 });
  }
  if (!state.rings.outer.removed) {
    ctx.beginPath(); ctx.moveTo(cx, cy - 6); ctx.lineTo(cx + 38, cy); ctx.lineWidth = 2; ctx.strokeStyle = '#795e48'; ctx.stroke();
  }
  for (const pin of [FIXED_SHAFT, ...(!state.key.installed ? [LATCH] : []), ...(!state.rings.outer.removed ? CARRIER_PINS : [])]) {
    ctx.beginPath(); ctx.arc(cx + pin.x, cy + pin.y, pin.radius, 0, TAU);
    ctx.fillStyle = pin === LATCH ? '#8b4935' : '#625142'; ctx.fill();
  }
  if (!state.key.installed) text(ctx, '锁舌', 312, 150, 10, '#8b4935');
  text(ctx, state.rings.outer.removed ? '外扣 · 已取下' : '外扣：大环＋两销', cx, 195, 12);
  text(ctx, state.rings.inner.removed ? '内扣 · 止挡已退' : '内扣：小环连止挡', cx, 216, 12);
  text(ctx, '转环对缺口，再沿右侧抽出 →', 180, 239, 12);
  text(ctx, '暖炉仓 · 横箱横滑，竖箱竖滑', 174, 274, 14);

  rect(ctx, BOARD.x - 8, BOARD.y - 8, 280, 192, '#b09270', '#76583f', 10);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) rect(ctx, BOARD.x + x * 44, BOARD.y + y * 44, 44, 44, '#e5d2ae', '#c5ac83', 1);
  // The exit is an open channel as wide as the heater needs: the two-cell heater
  // has to visibly fit through it, not jam against a narrow slot.
  const exitX = BOARD.x + 264, exitY = BOARD.y + 44;
  ctx.fillStyle = '#ead9b6'; ctx.fillRect(exitX, exitY, 52, 44);
  ctx.strokeStyle = '#c5ac83'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(exitX, exitY); ctx.lineTo(exitX + 52, exitY); ctx.moveTo(exitX, exitY + 44); ctx.lineTo(exitX + 52, exitY + 44); ctx.stroke();
  ctx.save(); ctx.setLineDash([2, 3]); ctx.strokeStyle = '#b09468'; ctx.lineWidth = 1;
  ctx.strokeRect(exitX - 36, exitY + 11, 32, 22); ctx.restore();
  text(ctx, '出口', exitX - 20, exitY + 22, 11, '#9c7f52');
  railObstacles(state).forEach(obstacle => {
    const x = BOARD.x + obstacle.x * 44, y = BOARD.y + obstacle.y * 44;
    if (obstacle.label === '固定货架') {
      rect(ctx, x + 3, y + 3, 38, 38, '#8d7961', '#78634e', 3);
      ctx.beginPath(); ctx.moveTo(x + 6, y + 6); ctx.lineTo(x + 38, y + 38); ctx.moveTo(x + 38, y + 6); ctx.lineTo(x + 6, y + 38); ctx.strokeStyle = '#d0b58e'; ctx.stroke();
      text(ctx, '固定', x + 22, y + 22, 11, '#f5e6c8');
    } else {
      rect(ctx, x + 7, y + 4, 30, 36, '#9e7455', '#725339', 5);
      text(ctx, '内扣', x + 22, y + 15, 9, '#f8e7c8');
      text(ctx, '止挡', x + 22, y + 28, 9, '#f8e7c8');
      // The stop leaves along this rail once the inner ring is drawn out. It
      // stops at the wall so it never crosses the heater's exit channel.
      ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = '#8a6f4c'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x + 38, y + 22); ctx.lineTo(BOARD.x + 264 - 6, y + 22); ctx.stroke();
      ctx.beginPath(); ctx.arc(BOARD.x + 264 - 6, y + 22, 3, 0, TAU); ctx.stroke(); ctx.restore();
    }
  });
  // Reachable range along the box's own rail, shown whenever a box is selected.
  if (Object.hasOwn(BOXES, selected) && !completeWarehouse(state)) {
    const { min, max } = slideRange(state, selected), box = BOXES[selected], start = state.boxes[selected];
    ctx.save(); ctx.setLineDash([2, 4]); ctx.strokeStyle = '#b09a68'; ctx.globalAlpha = .55; ctx.lineWidth = 1.2;
    for (let d = min; d <= max; d++) {
      if (!d) continue;
      const px = BOARD.x + (start.x + (box.axis === 'x' ? d : 0)) * 44 + 5, py = BOARD.y + (start.y + (box.axis === 'y' ? d : 0)) * 44 + 5;
      ctx.strokeRect(px, py, box.w * 44 - 10, box.h * 44 - 10);
    }
    ctx.restore();
  }
  for (const [id, box] of Object.entries(BOXES)) {
    const p = state.boxes[id];
    if (id === 'H' && p.x >= 6) continue;
    const x = BOARD.x + p.x * 44 + 3, y = BOARD.y + p.y * 44 + 3;
    const w = box.w * 44 - 6, h = box.h * 44 - 6;
    // The clip reaches through the exit channel: the heater must visibly slide
    // out of the wall instead of looking jammed inside it.
    ctx.save(); ctx.beginPath(); ctx.rect(BOARD.x, BOARD.y, 322, 176); ctx.clip();
    rect(ctx, x, y, w, h, box.fill, selected === id ? '#704329' : '#927153', 6);
    ctx.setLineDash([2, 3]); ctx.strokeStyle = '#e0c39a'; ctx.strokeRect(x + 4, y + 4, w - 8, h - 8); ctx.setLineDash([]);
    text(ctx, box.label, x + w / 2, y + h / 2 - 6, 13, '#573b2d');
    text(ctx, box.axis === 'x' ? '↔' : '↕', x + w / 2, y + h / 2 + 12, 15, '#6c4c36'); ctx.restore();
    hits.push({ id, x, y, w: Math.min(w, BOARD.x + 294 - x), h });
  }
  // Chevrons sit above the crates so the way out stays readable while the
  // heater is halfway out of the wall.
  ctx.save(); ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const dx of [0, 9]) { ctx.beginPath(); ctx.moveTo(344 + dx, 351); ctx.lineTo(350 + dx, 358); ctx.lineTo(344 + dx, 365); ctx.stroke(); }
  ctx.restore();
  const caption = completeWarehouse(state) ? '温室的暖炉亮起来了'
    : !state.key.installed ? '锁舌卡着外扣：先修好接口'
    : !state.rings.outer.removed ? '外扣的缺口要对准，再向右抽出'
    : !state.rings.inner.removed ? '内扣还牵着仓内止挡'
    : '止挡退了，箱子可以挪动了';
  text(ctx, caption, 180, 498, 13);
  drawHintFocus(ctx, state);
  // Veil the areas that are not actionable yet. The board keeps a lighter veil
  // so the heater, the exit channel and the stopper chain stay readable.
  const stage = stageOf(state);
  if (stage !== 'done') {
    const veil = (x, y, w, h, alpha, label) => {
      ctx.save(); ctx.fillStyle = `rgba(240, 226, 196, ${alpha})`;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.restore();
      if (label) {
        ctx.save(); ctx.globalAlpha = .85;
        text(ctx, label, x + w / 2, y + h / 2, 13, '#6b4f38');
        ctx.restore();
      }
    };
    if (stage === 'key') { veil(176, 20, 158, 232, .68, '② 随后解环'); veil(30, 276, 330, 204, .42, '③ 最后挪箱'); }
    else if (stage === 'rings') { veil(26, 20, 146, 232, .68, '① 接口已修好'); veil(30, 276, 330, 204, .42, '③ 随后挪箱'); }
    else veil(23, 16, 314, 239, .62, '① ② 锁件已解开');
  }
  return hits;
}

// Drag landing marker drawn over the shell preview: a dashed frame at the cell
// the piece would actually land in (clamped to its legal range), green when the
// release commits, red when the reducer would reject it. Returns true so the
// shell skips its generic pointer circle.
function marker(ctx, { state, hit, from, to, action, legal }) {
  if (!hit || !from || !to) return false;
  const color = legal ? '#6f6a42' : '#b4785e';
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.setLineDash([5, 3]);
  if (Object.hasOwn(BOXES, hit)) {
    const box = BOXES[hit], start = state.boxes[hit], axis = box.axis;
    const dx = to.x - from.x, dy = to.y - from.y;
    const perpendicular = axis === 'x' ? Math.abs(dy) > Math.abs(dx) : Math.abs(dx) > Math.abs(dy);
    const raw = perpendicular ? 0 : Math.round((axis === 'x' ? dx : dy) / BOARD.cell);
    const { min, max } = slideRange(state, hit);
    const shown = Math.max(-6, Math.min(6, raw)), d = Math.max(min, Math.min(max, shown));
    const w = box.w * 44 - 4, h = box.h * 44 - 4;
    const px = Math.max(4, Math.min(356 - w, BOARD.x + (start.x + (axis === 'x' ? shown : 0)) * 44 + 2));
    const py = Math.max(4, Math.min(516 - h, BOARD.y + (start.y + (axis === 'y' ? shown : 0)) * 44 + 2));
    if (raw || perpendicular) {
      // Red when the requested cell is beyond the legal rail: it names the block.
      if (perpendicular || shown !== d) ctx.strokeStyle = '#b4785e';
      ctx.strokeRect(px, py, w, h);
    }
  } else if (hit === 'key' || hit === 'socket') {
    if (!state.key.installed) {
      const dx = Math.round((to.x - from.x) / WORKBENCH.cell), dy = Math.round((to.y - from.y) / WORKBENCH.cell);
      if (dx || dy) for (const [cx, cy] of keyCells({ ...state.key, x: state.key.x + dx, y: state.key.y + dy }))
        ctx.strokeRect(WORKBENCH.x + cx * 22 + 1, WORKBENCH.y + cy * 22 + 1, 20, 20);
    }
  } else if (Object.hasOwn(state.rings, hit) && !state.rings[hit].removed) {
    const dx = to.x - from.x, dy = to.y - from.y, { x: cx, y: cy } = RING_GEOMETRY, g = RING_GEOMETRY[hit];
    if (dx > 32 && Math.abs(dy) < 28) {
      ctx.beginPath(); ctx.moveTo(cx + g.radius + 10, cy); ctx.lineTo(cx + g.radius + 36, cy);
      ctx.moveTo(cx + g.radius + 28, cy - 6); ctx.lineTo(cx + g.radius + 36, cy); ctx.lineTo(cx + g.radius + 28, cy + 6); ctx.stroke();
    } else {
      const a = Math.atan2(from.y - cy, from.x - cx), b = Math.atan2(to.y - cy, to.x - cx);
      const change = Math.atan2(Math.sin(b - a), Math.cos(b - a));
      if (Math.abs(change) > 0.2) {
        const dir = Math.sign(change), end = a + dir * Math.min(Math.abs(change), .9);
        ctx.beginPath(); ctx.arc(cx, cy, g.radius + g.tube + 6, a, end, dir < 0); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx + Math.cos(end) * (g.radius + g.tube + 6), cy + Math.sin(end) * (g.radius + g.tube + 6), 3.5, 0, TAU);
        ctx.fillStyle = color; ctx.fill();
      }
    }
  }
  ctx.restore();
  return true;
}

// Material sound from the shared engine; created lazily on the first gesture,
// fully guarded so Node tests and hosts without WebAudio stay silent.
let soundEngine = null, soundDead = false;
function sound() {
  if (soundDead) return null;
  if (soundEngine) return soundEngine;
  try {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    const context = new AC();
    soundEngine = createSound({ createContext: () => context, onError: () => { soundDead = true; } });
    soundEngine.setEnabled(true);
  } catch { soundDead = true; soundEngine = null; }
  return soundEngine;
}
function tick(kind, buzz) {
  const s = sound(); if (!s) return;
  try { s.setHidden(false); s.activate(); s.play(kind); } catch { /* silent host */ }
  try { if (buzz) navigator.vibrate?.(buzz); } catch { /* no haptics */ }
}
function beginGesture() { sound()?.activate(); }
function suspendFeedback() { try { soundEngine?.setHidden(true); } catch { /* not started */ } }
function feedback(before, after) {
  if (before === after) { tick('reject', [12, 40, 12]); return; }
  if (completeWarehouse(after) && !completeWarehouse(before)) { tick('win', [18, 55, 18]); return; }
  if (after.key !== before.key) {
    tick(after.key.installed !== before.key.installed ? 'cabin-seat'
      : after.key.flipped !== before.key.flipped ? 'page'
      : after.key.angle !== before.key.angle ? 'rotate' : 'pick', 8);
  } else if (after.rings !== before.rings) {
    tick(after.rings.outer.removed !== before.rings.outer.removed
      || after.rings.inner.removed !== before.rings.inner.removed ? 'drop' : 'rotate', 10);
  } else tick('board', 10);
}

// Two-stage hint: first an observation about the current blocker, then — if the
// player is still stuck and presses again — the concrete operation for this one
// step, with the object ringed on the canvas. It never performs the move itself
// and never enters history. hintFocus is display-only module state.
let hintLevel = 0, hintFocus = null, hintSignature = '';
function hintSignatureOf(state) {
  return [state.key.installed, state.rings.outer.removed, state.rings.inner.removed,
    JSON.stringify(state.boxes)].join('|');
}
function hintStage(state) {
  if (!state.key.installed) return 'key';
  if (!state.rings.outer.removed) return 'outer';
  if (!state.rings.inner.removed) return 'inner';
  return 'boxes';
}
function boxHint(state) {
  if (state.boxes.B.x === 2 && slidePath(state, 'B', 1).clear)
    return { id: 'B', text: '按住横箱向右拖一格（或选中后点「向右滑」），竖箱下方就空出来了。' };
  if (state.boxes.V.y < 2 && slidePath(state, 'V', 2).clear)
    return { id: 'V', text: '按住竖箱向下拖到底（或选中后点「向下滑」两次），暖炉右侧就通了。' };
  return { id: 'H', text: '按住暖炉沿第二行一直向右拖，从出口送出温室。' };
}
const HINTS = {
  key: ['左边这组铜色四格修理片，和深色凹槽互为镜像：只转方向永远对不上。点它一下，底部会出现「转90°」「翻面 ↔」——先翻面再比一比。（再点一次「提示」给出具体步骤）',
    '点选修理片，先点「翻面 ↔」，再「右移」一格、「下移」一格，对准深色凹槽后点「嵌入接口」。'],
  outer: ['大环外扣要向右抽出才算解开；黑点固定轴和两个穿销会卡住它。点大环，用「顺转45°／逆转45°」转动缺口，让黑点能从缺口里通过。（再点一次「提示」给出具体步骤）',
    '先点内扣小环，「逆转45°」两次让出穿销通道；再点外扣大环，「顺转45°」四次让缺口朝右，最后「向右抽出 →」。'],
  inner: ['小环内扣同样要向右抽出，它的缺口得转到左边，让黑点固定轴从缺口通过；抽出时仓内止挡会一起退出。（再点一次「提示」给出具体步骤）',
    '点内扣小环，「顺转45°」四次让缺口朝左避开固定轴，再「向右抽出 →」，仓内止挡随之退出导轨。'],
  boxes: ['横箱只能横滑、竖箱只能竖滑，按住直接拖。止挡退出后，先给竖箱腾出下方的空位。（再点一次「提示」给出具体步骤）', null],
};
function hint(state) {
  if (completeWarehouse(state)) { hintFocus = null; hintLevel = 0; return '暖炉已送达温室；可以撤销回看自己的每一步。'; }
  const sig = hintSignatureOf(state), stage = hintStage(state);
  if (sig !== hintSignature) { hintLevel = 0; hintFocus = null; }
  const concrete = hintLevel > 0;
  hintLevel = concrete ? 0 : 1;
  hintSignature = sig;
  hintFocus = stage === 'boxes' ? boxHint(state).id : stage;
  return concrete ? (stage === 'boxes' ? boxHint(state).text : HINTS[stage][1]) : HINTS[stage][0];
}
function drawHintFocus(ctx, state) {
  if (!hintFocus || completeWarehouse(state)) return;
  ctx.save(); ctx.strokeStyle = '#a3522f'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
  if (hintFocus === 'key' && !state.key.installed) {
    const cells = keyCells(state.key);
    const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
    const x = WORKBENCH.x + Math.min(...xs) * 22 - 3, y = WORKBENCH.y + Math.min(...ys) * 22 - 3;
    const w = (Math.max(...xs) - Math.min(...xs) + 1) * 22 + 6, h = (Math.max(...ys) - Math.min(...ys) + 1) * 22 + 6;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.stroke();
  } else if (hintFocus === 'outer' || hintFocus === 'inner') {
    const ring = state.rings[hintFocus], g = RING_GEOMETRY[hintFocus];
    if (!ring.removed) { ctx.beginPath(); ctx.arc(RING_GEOMETRY.x, RING_GEOMETRY.y, g.radius + g.tube + 9, 0, TAU); ctx.stroke(); }
  } else if (Object.hasOwn(BOXES, hintFocus)) {
    const box = BOXES[hintFocus], p = state.boxes[hintFocus];
    if (!(hintFocus === 'H' && p.x >= 6)) {
      ctx.beginPath();
      ctx.roundRect(BOARD.x + p.x * 44 - 2, BOARD.y + p.y * 44 - 2, box.w * 44 + 4, box.h * 44 + 4, 8);
      ctx.stroke();
    }
  }
  ctx.restore();
}

const solution = [
  { type: 'flipKey' }, { type: 'moveKey', dx: 1, dy: 1 }, { type: 'installKey' },
  ...Array.from({ length: 2 }, () => ({ type: 'turnRing', id: 'inner', delta: -45 })),
  ...Array.from({ length: 4 }, () => ({ type: 'turnRing', id: 'outer', delta: 45 })),
  { type: 'pullRing', id: 'outer' },
  ...Array.from({ length: 4 }, () => ({ type: 'turnRing', id: 'inner', delta: 45 })),
  { type: 'pullRing', id: 'inner' },
  { type: 'slide', id: 'B', delta: 1 }, { type: 'slide', id: 'V', delta: 2 }, { type: 'slide', id: 'H', delta: 6 },
];

export const game = {
  id: 'warehouse', title: '暖炉仓', kicker: '翻面修复 · 相扣解环 · 轴向滑动',
  goal: '修好接口、解开双扣，让暖炉沿右侧出口送入温室。', height: 524,
  instructions: ['一次只操作亮起的区域：先修接口，再解锁件，最后挪箱子。点选物件后用底部按钮，也可直接拖动。', '外扣穿销不随转动；抽出时要穿过小环缺口。', '抽扣仅向右；小环连着仓内止挡。箱体不能提起。'],
  create: createWarehouse, reduce: reduceWarehouse, complete: completeWarehouse,
  beginGesture, feedback, suspendFeedback, marker,
  status: state => completeWarehouse(state) ? '暖炉已送达温室' : !state.key.installed ? '观察镜像接口与待修锁舌' : !state.rings.outer.removed ? '观察大小环、缺口和穿销的关系' : !state.rings.inner.removed ? '外扣已退出；内扣还牵住止挡' : '止挡已退，腾挪箱体疏通出口',
  hint,
  controls, draw, pointer, solution,
  describe: state => ({ keyCells: keyCells(state.key), keyTarget: KEY_TARGET, rings: state.rings,
    ringGeometry: RING_GEOMETRY, pins: { fixed: FIXED_SHAFT, latch: state.key.installed ? null : LATCH, carrier: state.rings.outer.removed ? [] : CARRIER_PINS },
    boxes: state.boxes, obstacles: railObstacles(state), stopper: stopperPosition(state), exit: { side: 'right', row: 1 },
    adaptation: '原创二维分层销环；环体位于不同深度，只在穿销处相扣。固定货架防止绕过解扣。' }),
};
