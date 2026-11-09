// Original finite-stock order turnover: axis rails preserve every object's position.
export const BOARD = { x: 72, y: 280, cell: 54, cols: 4, rows: 4 };
export const CARGO = {
  H: { name: '暖炉', axis: 'x', w: 2, h: 1, lane: 1, fill: '#c48f71' },
  T: { name: '茶箱', axis: 'x', w: 2, h: 1, lane: 2, fill: '#baa06f' },
  C: { name: '软毯', axis: 'x', w: 2, h: 1, lane: 1, fill: '#a6ab85' },
  V: { name: '竖箱', axis: 'y', w: 1, h: 2, lane: 2, fill: '#b7a28b' },
  W: { name: '长箱', axis: 'y', w: 1, h: 2, lane: 3, fill: '#ba997e' },
  P: { name: '补给', axis: 'y', w: 1, h: 2, lane: 1, fill: '#c9b27b' },
};
export const ORDERS = [
  { id: 'A', name: '温室', cargo: 'H', replenish: 'C' },
  { id: 'B', name: '茶室', cargo: 'T', replenish: 'P' },
  { id: 'C', name: '休息舱', cargo: 'C', replenish: null },
];
export function create() {
  return { poses: { H: { x: 0, y: 1 }, T: { x: 0, y: 2 }, V: { x: 2, y: 0 }, W: { x: 3, y: 2 } },
    scheduled: ['C', 'P'], pending: null, delivered: [], active: null };
}
function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
function obstacle(s, id, p) {
  return Object.entries(s.poses).find(([other, q]) => other !== id && overlap({ ...p, ...CARGO[id] }, { ...q, ...CARGO[other] }));
}
function failMotion(message) { return { clear: false, message }; }
export function slidePath(s, id, delta, axis) {
  const c = Object.hasOwn(CARGO, id) ? CARGO[id] : null, start = Object.hasOwn(s.poses, id) ? s.poses[id] : null;
  if (!c || !start || !Number.isInteger(delta) || !delta || Math.abs(delta) > 6) return failMotion('选择货箱，按整格沿箭头滑动。');
  if (axis && axis !== c.axis) return failMotion('横箱只能横滑，竖箱只能竖滑；不能抬起换轨。');
  const order = ORDERS.find(o => o.id === s.active);
  let end;
  for (let n = 1; n <= Math.abs(delta); n++) {
    const p = { ...start, [c.axis]: start[c.axis] + Math.sign(delta) * n };
    if (p.x < 0 || p.y < 0 || p.y + c.h > 4) return failMotion('边墙封闭；补货入口不能倒退出库。');
    if (p.x + c.w > 4) {
      if (c.axis !== 'x' || p.x > 4 || p.y !== c.lane || order?.cargo !== id || s.pending) return failMotion('只有当前订单的货箱能从匹配的右侧口出货。');
    }
    const blocker = obstacle(s, id, p);
    if (blocker) return failMotion(`${CARGO[blocker[0]].name}挡住整段轨道，不能穿过。`);
    end = p;
  }
  return { clear: true, position: end, exits: end.x === 4 };
}
export function entryPath(s, id, depth) {
  const c = Object.hasOwn(CARGO, id) ? CARGO[id] : null;
  if (!c || s.pending !== id || !s.scheduled.includes(id) || !Number.isInteger(depth) || depth < 0 || depth > 2) return failMotion('先选择待入库的这件补货，再决定推进深度。');
  // Start completely outside; inspect every crossed grid boundary, including the mouth.
  for (let n = -1; n <= depth; n++) {
    const p = c.axis === 'x' ? { x: n, y: c.lane } : { x: c.lane, y: n };
    const blocker = obstacle(s, id, p);
    if (blocker) return failMotion(`${CARGO[blocker[0]].name}堵住补货入口或推进路径。`);
  }
  return { clear: true, position: c.axis === 'x' ? { x: depth, y: c.lane } : { x: c.lane, y: depth } };
}
export function complete(s) { return ORDERS.every(o => s.delivered.includes(o.id)) && !s.pending && !s.scheduled.length; }
export function inventory(s) {
  return { shelf: Object.keys(s.poses), scheduled: [...s.scheduled], shipped: s.delivered.map(id => ORDERS.find(o => o.id === id).cargo) };
}
export function reduce(s, a) {
  const reject = message => ({ state: s, message });
  if (!a || complete(s)) return reject('三站已送达；可免费撤销回看每次周转。');
  if (a.type === 'choose') {
    const o = ORDERS.find(o => o.id === a.id);
    if (!o || s.delivered.includes(o.id)) return reject('这张订单已完成，或不存在。');
    if (s.pending) return reject('先把本次补货沿入口推进货架，再接下一单。');
    if (!s.poses[o.cargo]) return reject('软毯要等温室回程送来；补货清单已写在订单上。');
    if (s.active === a.id) return reject('当前已经在处理这张订单。');
    return { state: { ...s, active: a.id }, message: `接下${o.name}订单；仍须亲手疏通轨道，把${CARGO[o.cargo].name}完整推出。` };
  }
  if (a.type === 'insert') {
    const path = entryPath(s, a.id, a.depth);
    if (!path.clear) return reject(path.message);
    return { state: { ...s, poses: { ...s.poses, [a.id]: path.position }, scheduled: s.scheduled.filter(id => id !== a.id), pending: null },
      message: `${CARGO[a.id].name}从入口推至第${a.depth + 1}格；其余货物保持原位，可以自选下一单。` };
  }
  if (a.type === 'slide') {
    const path = slidePath(s, a.id, a.delta, a.axis);
    if (!path.clear) return reject(path.message);
    const next = { ...s, poses: { ...s.poses, [a.id]: path.position } };
    if (!path.exits) return { state: next, message: '沿原导轨滑动；经过的每一格都须留空。' };
    const order = ORDERS.find(o => o.id === s.active);
    delete next.poses[a.id]; next.delivered = [...s.delivered, order.id]; next.active = null; next.pending = order.replenish;
    return { state: next, message: order.replenish ? `${order.name}签收了这件实物；回程${CARGO[order.replenish].name}到站，先安排入库。` : '休息舱收到软毯；三张订单的成果都留下了。' };
  }
  return reject('订单只负责选定目标；货箱必须沿实体轨道移动。');
}
function text(c, t, x, y, size = 13, color = '#634832') {
  c.font = `${size}px Journal, serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = color;
  const m = c.measureText(t); c.fillText(t, x, y + ((m.actualBoundingBoxAscent ?? size * .75) - (m.actualBoundingBoxDescent ?? size * .15)) / 2);
}
function rect(c, x, y, w, h, fill, stroke = '#a08661', r = 8) {
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); c.strokeStyle = stroke; c.lineWidth = 1.4; c.stroke();
}
export function draw(c, s, { selected }) {
  const hits = [];
  text(c, '三站订单 · 先后由你安排', 180, 25, 17);
  ORDERS.forEach((o, i) => {
    const x = 24 + i * 106, done = s.delivered.includes(o.id);
    rect(c, x, 55, 100, 84, done ? '#dfd5b2' : '#efe0c0', s.active === o.id ? '#855234' : '#b4976f');
    text(c, `${done ? '✓ ' : ''}${o.name}`, x + 50, 74, 14);
    text(c, CARGO[o.cargo].name + ' ×1', x + 50, 99, 14);
    text(c, o.replenish ? `回程：${CARGO[o.replenish].name}` : '回程：无', x + 50, 122, 11);
    hits.push({ id: 'order:' + o.id, x, y: 55, w: 100, h: 84 });
  });
  ['C', 'P'].forEach((id, i) => {
    const x = 26 + i * 160, pending = s.pending === id, still = s.scheduled.includes(id);
    rect(c, x, 157, 148, 62, pending ? '#dbc393' : '#e8d9ba', pending ? '#825433' : '#b59d77');
    text(c, `${CARGO[id].name} ×1 · ${pending ? '待推入' : still ? '回程预告' : '已入库'}`, x + 74, 176, 12);
    text(c, id === 'C' ? '左入口 → 第2行' : '顶入口 ↓ 第2列', x + 74, 201, 12);
    hits.push({ id, x, y: 157, w: 148, h: 62 });
  });
  text(c, complete(s) ? '三站均已签收；可以撤销回看周转过程' : s.pending ? '先安排补货深度；可移动架内货物让路' : s.active ? `当前：${ORDERS.find(o => o.id === s.active).name} · 亲手滑出实物` : '点一张订单开工，架内位置会一直保留', 180, 240, 12);
  text(c, '入 ↓', BOARD.x + 81, 265, 12);
  rect(c, 65, 273, 230, 230, '#aa8966', '#826244', 9);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) rect(c, BOARD.x + x * 54, BOARD.y + y * 54, 54, 54, '#ead9b7', '#c2a984', 2);
  text(c, '入 →', 39, BOARD.y + 81, 12);
  for (const row of [1, 2]) {
    rect(c, 290, BOARD.y + row * 54 + 3, 46, 48, '#e6cfa8', '#a17b54', 4);
    text(c, '出 →', 313, BOARD.y + row * 54 + 27, 12);
  }
  c.save(); c.beginPath(); c.rect(BOARD.x, BOARD.y, 216, 216); c.clip();
  for (const [id, p] of Object.entries(s.poses)) {
    const cargo = CARGO[id], x = BOARD.x + p.x * 54, y = BOARD.y + p.y * 54, w = cargo.w * 54, h = cargo.h * 54;
    c.save(); c.shadowColor = '#61442d38'; c.shadowBlur = 3; c.shadowOffsetY = 2;
    rect(c, x + 3, y + 3, w - 6, h - 6, cargo.fill, selected === id ? '#704024' : '#8f704e', 7); c.restore();
    c.save(); c.setLineDash([3, 3]); c.strokeStyle = '#eee0bc'; c.strokeRect(x + 7, y + 7, w - 14, h - 14); c.restore();
    text(c, cargo.name, x + w / 2, y + h / 2 - 9, 14);
    text(c, cargo.axis === 'x' ? '↔' : '↕', x + w / 2, y + h / 2 + 12, 18);
    hits.push({ id, x, y, w: Math.min(w, 288 - x), h });
  }
  c.restore();
  text(c, '横箱只横滑 ↔   竖箱只竖滑 ↕', 180, 529, 14);
  text(c, '跨出右口不等于交货；整箱离架才签收', 180, 556, 12);
  rect(c, 32, 582, 296, 88, '#e6d2ac', '#ad8d65', 7);
  text(c, complete(s) ? '三站都收到物资了' : `已签收 ${s.delivered.length}/3 单 · 补货剩 ${s.scheduled.length}/2 件`, 180, 604, 14);
  text(c, '补货须经过入口，不能提起塞入空格', 180, 631, 12);
  text(c, '先留通道，再决定深度；堵住可免费撤销', 180, 653, 12);
  return hits;
}
export function pointer(s, { selected, hit, from, to, drag }) {
  if (!drag && hit?.startsWith('order:')) return { selected: null, action: { type: 'choose', id: hit.slice(6) } };
  const id = hit && CARGO[hit] ? hit : selected;
  if (!CARGO[id]) return { selected };
  if (!drag) return { selected: id };
  const c = CARGO[id], dx = to.x - from.x, dy = to.y - from.y;
  if (s.pending === id) {
    // The manifest is a handle, not a teleport: the reducer pushes from the fixed entrance.
    const cross = Math.floor((c.axis === 'x' ? to.y - BOARD.y : to.x - BOARD.x) / 54);
    if (cross !== c.lane) return { selected: id };
    const depth = Math.floor((c.axis === 'x' ? to.x - BOARD.x : to.y - BOARD.y) / 54);
    return { selected: id, action: { type: 'insert', id, depth } };
  }
  if (c.axis === 'x' ? Math.abs(dy) > Math.abs(dx) : Math.abs(dx) > Math.abs(dy)) return { selected: id };
  if (s.poses[id]) return { selected: id, action: { type: 'slide', id, delta: Math.round((c.axis === 'x' ? dx : dy) / 54), axis: c.axis } };
  return { selected: id };
}
export function controls(s, selected) {
  if (complete(s)) return [];
  const out = ORDERS.map(o => ({ id: 'choose-' + o.id, label: `接${o.name}单`, quick: false, disabled: !!s.pending || s.delivered.includes(o.id) || !s.poses[o.cargo] || s.active === o.id, action: { type: 'choose', id: o.id } }));
  const c = CARGO[selected];
  if (c && s.poses[selected]) out.push(...[-1, 1].map(delta => ({ id: 'slide-' + delta, label: c.axis === 'x' ? delta < 0 ? '← 左移一格' : '右移一格 →' : delta < 0 ? '↑ 上移一格' : '下移一格 ↓', quick: false, action: { type: 'slide', id: selected, delta, axis: c.axis } })));
  if (c && s.pending === selected) out.push(...[0, 1, 2].map(depth => ({ id: 'insert-' + depth, label: `推至第${depth + 1}${c.axis === 'x' ? '列' : '行'}`, quick: false, action: { type: 'insert', id: selected, depth } })));
  return out;
}
export const solution = [
  { type: 'choose', id: 'A' }, { type: 'slide', id: 'V', delta: 2 }, { type: 'slide', id: 'H', delta: 4 },
  { type: 'insert', id: 'C', depth: 0 }, { type: 'slide', id: 'V', delta: -2 }, { type: 'slide', id: 'W', delta: -2 },
  { type: 'choose', id: 'B' }, { type: 'slide', id: 'T', delta: 4 },
  { type: 'slide', id: 'V', delta: 2 }, { type: 'slide', id: 'W', delta: 2 }, { type: 'slide', id: 'C', delta: 2 },
  { type: 'insert', id: 'P', depth: 0 }, { type: 'choose', id: 'C' }, { type: 'slide', id: 'C', delta: 2 },
];
export const alternateSolution = [
  { type: 'choose', id: 'B' }, { type: 'slide', id: 'W', delta: -2 }, { type: 'slide', id: 'T', delta: 4 },
  { type: 'slide', id: 'V', delta: 2 }, { type: 'slide', id: 'W', delta: 2 }, { type: 'slide', id: 'H', delta: 2 },
  { type: 'insert', id: 'P', depth: 0 }, { type: 'choose', id: 'A' }, { type: 'slide', id: 'H', delta: 2 },
  { type: 'slide', id: 'P', delta: 2 }, { type: 'insert', id: 'C', depth: 0 }, { type: 'choose', id: 'C' }, { type: 'slide', id: 'C', delta: 4 },
];
export const game = { id: 'picking', title: '星港拣货站', kicker: '有限库存 · 轴向通路 · 自选订单', height: 692,
  goal: '在同一座货架周转三站订单；亲手滑出货箱，再安排回程补货。',
  instructions: ['三张订单和两件回程补货始终可见，温室、茶室可自选先后。', '点选货箱沿箭头拖动，或用下方按钮逐格移动；不能抬起、转向或穿过其他箱。', '先接订单，再让对应实物完整穿过右侧匹配出口；点订单不会传送货物。', '签收后先补货；选补货卡并决定入库深度。全程检查入口与路径，架内位置不重置。', '补货也占空间：塞进空位可能挡住下一条通路；免费撤销恢复完整库存、订单和位置。'],
  create, reduce, complete, draw, pointer, controls, solution,
  status: s => complete(s) ? '三站全部签收，货架留下真实周转结果' : s.pending ? `${CARGO[s.pending].name}待入库；先疏通入口再接下一单` : `已签收${s.delivered.length}/3单 · ${s.active ? '当前' + ORDERS.find(o => o.id === s.active).name : '自选一张订单'}`,
  hint: s => s.pending === 'P' ? '顶入口在第二列；横箱占着第二列时，补给不能穿过它。先观察横箱能否推得更深。' : s.pending === 'C' ? '软毯从第二行左侧进入；第二列补给若停得太浅，会封住这个入口。' : '竖箱移开一条横向出口，也可能挡住另一行。先看交货之后会从哪个入口回补。',
  finish: '暖炉、茶箱和软毯都送到了。每次出货与回程，都保留了你亲手安排的货架。',
  describe: s => ({ board: BOARD, cargo: CARGO, orders: ORDERS, inventory: inventory(s), pending: s.pending, active: s.active, poses: s.poses, exits: [{ side: 'right', row: 1 }, { side: 'right', row: 2 }], entries: { C: { side: 'left', row: 1 }, P: { side: 'top', column: 1 } }, adaptation: '有限独立库存整理＋Unblock轴向滑轨；订单与回程周转为原创组合。没有自由提起、自动出货或隐藏关卡阶段。' }) };
