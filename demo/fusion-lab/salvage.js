// Authored layered planar pin-and-gap recovery rig; no free 3D rotation is claimed.
const RAD = Math.PI / 180, TAU = Math.PI * 2, INK = '#624634';
export const BOARD = { x: 28, y: 286, cell: 44, cols: 6, rows: 5 };
export const RING = { radius: 13, tube: 3, pin: 2, halfGap: 42 * RAD };
export const CARRIERS = {
  A: { w: 2, h: 1, axis: 'x', label: '横环架', fill: '#bc8c61', home: { x: 0, y: 1 }, release: 2 },
  B: { w: 1, h: 2, axis: 'y', label: '竖环架', fill: '#b69674', home: { x: 3, y: 2 }, release: -2 },
  H: { w: 2, h: 1, axis: 'x', label: '晶匣', fill: '#c07659' },
};
export function createSalvage() {
  return { objects: { A: { x: 0, y: 1, angle: 90, released: false },
    B: { x: 3, y: 2, angle: 180, released: false }, H: { x: 0, y: 3 } } };
}
const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
function angleDistance(a, b) { return Math.abs(((a - b + Math.PI) % TAU + TAU) % TAU - Math.PI); }
// Distance to the actual open arc, including rounded endpoints. The fixed pin
// starts at the ring centre; translation must carry the gap past it continuously.
export function distanceToArc(point, angle) {
  const a = angle * RAD;
  if (angleDistance(Math.atan2(point.y, point.x), a) >= RING.halfGap) return Math.abs(Math.hypot(point.x, point.y) - RING.radius);
  return Math.min(...[-1, 1].map(side => {
    const edge = a + side * RING.halfGap;
    return Math.hypot(point.x - Math.cos(edge) * RING.radius, point.y - Math.sin(edge) * RING.radius);
  }));
}
// Lipschitz interval bounds certify all intermediate positions; near contact is
// rejected rather than permitting a large gesture to tunnel through a wall.
function certify(evaluate, speed) {
  const stack = [[0, 1]];
  while (stack.length) {
    const [a, b] = stack.pop(), mid = (a + b) / 2, clearance = evaluate(mid);
    if (clearance < -1e-7) return false;
    const bound = speed * (b - a) / 2;
    if (clearance > bound + 1e-7) continue;
    if (bound < 1e-5) return false;
    stack.push([a, mid], [mid, b]);
  }
  return true;
}
export function pinMotion(state, id, destination, angle = state.objects[id]?.angle) {
  if (!Object.hasOwn(CARRIERS, id)) return false;
  const def = CARRIERS[id], start = state.objects[id];
  if (!def?.home || !start) return false;
  const x0 = (start.x - def.home.x) * BOARD.cell, y0 = (start.y - def.home.y) * BOARD.cell;
  const dx = (destination.x - start.x) * BOARD.cell, dy = (destination.y - start.y) * BOARD.cell;
  return certify(t => distanceToArc({ x: -x0 - dx * t, y: -y0 - dy * t }, angle) - RING.tube - RING.pin, Math.hypot(dx, dy));
}
export function railPath(state, id, delta) {
  if (!Object.hasOwn(CARRIERS, id)) return { clear: false, blocker: '请选择台面上的真实物件' };
  const def = CARRIERS[id], start = state.objects[id];
  if (!def || !start || !Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 6) return { clear: false, blocker: '沿物件导轨按格移动' };
  const destination = { ...start, [def.axis]: start[def.axis] + delta };
  if (destination.x < 0 || destination.y < 0 || destination.y + def.h > BOARD.rows ||
    destination.x + def.w > BOARD.cols && (id !== 'H' || destination.x > BOARD.cols || destination.y !== 3)) {
    return { clear: false, blocker: '有限暂存台边界；只有晶匣能从右舱口送出' };
  }
  // The union of the translating rectangles is exactly this swept rectangle.
  const sweep = { x: Math.min(start.x, destination.x), y: Math.min(start.y, destination.y),
    w: def.w + Math.abs(destination.x - start.x), h: def.h + Math.abs(destination.y - start.y) };
  const other = Object.entries(state.objects).find(([otherId, p]) => otherId !== id && overlaps(sweep, { ...p, ...CARRIERS[otherId] }));
  if (other) return { clear: false, blocker: `${other[0]}·${CARRIERS[other[0]].label}占住了经过的导轨` };
  if (def.home && !pinMotion(state, id, destination)) return { clear: false, blocker: `${id}环的实心弧壁会撞上留在原座的固定销` };
  return { clear: true, destination };
}
export function completeSalvage(state) {
  const { A, B, H } = state.objects;
  return A.released && B.released && A.x === 4 && B.y === 0 && H.x === 6;
}
export function reduceSalvage(state, action) {
  const reject = message => ({ state, message });
  if (!action || completeSalvage(state)) return reject('已完成保管；可以免费撤销回看');
  const id = action.id;
  if (!Object.hasOwn(CARRIERS, id)) return reject('请先选择环架或晶匣');
  const def = CARRIERS[id], object = state.objects[id];
  if (!def || !object) return reject('请先选择环架或晶匣');
  if (action.type === 'turnRing') {
    if (!def.home || object.released) return reject('脱销后环架只沿导轨移动；不能提起或转向');
    if (Math.abs(action.delta) !== 45) return reject('环片每次转45°');
    const x = (def.home.x - object.x) * BOARD.cell, y = (def.home.y - object.y) * BOARD.cell;
    const clear = certify(t => distanceToArc({ x, y }, object.angle + action.delta * t) - RING.tube - RING.pin,
      RING.radius * Math.abs(action.delta) * RAD);
    if (!clear) return reject('固定销挡住转动，不能穿过实心环壁');
    const next = { ...object, angle: (object.angle + action.delta + 360) % 360 };
    return { state: { ...state, objects: { ...state.objects, [id]: next } }, message: `${id}缺口已转动；脱销还要检查全程通道` };
  }
  if (action.type !== 'release' && action.type !== 'slide') return reject('此物件不支持这个动作');
  if (action.type === 'release' && (!def.home || object.released)) return reject('这个环架已经脱销');
  if (action.type === 'slide' && def.home && !object.released) return reject('先转缺口、沿箭头脱销，再沿导轨腾挪');
  if (action.axis && action.axis !== def.axis) return reject('横架只横滑，竖架只竖滑');
  const delta = action.type === 'release' ? def.release : action.delta;
  const path = railPath(state, id, delta);
  if (!path.clear) return reject(path.blocker);
  const next = { ...path.destination, ...(def.home ? { released: true } : {}) };
  const result = { ...state, objects: { ...state.objects, [id]: next } };
  return { state: result, message: completeSalvage(result) ? '双环留存于保管位，晶匣完整送出' : action.type === 'release' ? `${id}已脱销，整个环架留在暂存台上` : '物件沿原轴移动；没有删除或自动收纳' };
}
function controls(state, selected) {
  if (!Object.hasOwn(CARRIERS, selected)) return [];
  const def = CARRIERS[selected], object = state.objects[selected];
  if (!def || !object || completeSalvage(state)) return [];
  if (def.home && !object.released) return [
    { id: 'ring-left', label: '逆转45°', quick: true, action: { type: 'turnRing', id: selected, delta: -45 } },
    { id: 'ring-right', label: '顺转45°', quick: true, action: { type: 'turnRing', id: selected, delta: 45 } },
    { id: 'ring-release', label: selected === 'A' ? '向右脱销 →' : '向上脱销 ↑', quick: true, action: { type: 'release', id: selected } },
  ];
  return [-1, 1].map(delta => ({ id: `slide-${delta}`, quick: true,
    label: def.axis === 'x' ? delta < 0 ? '左滑一格' : '右滑一格' : delta < 0 ? '上滑一格' : '下滑一格',
    action: { type: 'slide', id: selected, delta } }));
}
function pointer(state, { selected, hit, from, to, drag }) {
  const id = hit || selected;
  if (!Object.hasOwn(CARRIERS, id)) return { selected };
  const def = CARRIERS[id];
  if (!def) return { selected };
  const result = { selected: id };
  if (!drag) return result;
  const dx = to.x - from.x, dy = to.y - from.y;
  if (def.axis === 'x' ? Math.abs(dy) > Math.abs(dx) : Math.abs(dx) > Math.abs(dy)) return result;
  const change = def.axis === 'x' ? dx : dy;
  if (def.home && !state.objects[id].released) {
    if (Math.sign(change) === Math.sign(def.release) && Math.abs(change) >= BOARD.cell / 2) result.action = { type: 'release', id };
  } else result.action = { type: 'slide', id, delta: Math.round(change / BOARD.cell) };
  return result;
}
function text(ctx, value, x, y, size = 13, color = INK) {
  ctx.font = `${size}px Journal, serif`; ctx.textAlign = 'center'; ctx.fillStyle = color;
  const m = ctx.measureText(value);
  ctx.fillText(value, x, y + ((m.actualBoundingBoxAscent ?? size * 0.75) - (m.actualBoundingBoxDescent ?? size * 0.15)) / 2);
}
function rect(ctx, x, y, w, h, fill, stroke = '#a18561', radius = 6) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke();
}
function arc(ctx, x, y, angle, scale = 1, selected = false) {
  const a = angle * RAD;
  ctx.beginPath(); ctx.arc(x, y, RING.radius * scale, a + RING.halfGap, a + TAU - RING.halfGap);
  ctx.lineWidth = RING.tube * 2 * scale + (selected ? 2 : 0); ctx.lineCap = 'round';
  ctx.strokeStyle = selected ? '#775035' : '#a67749'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y - scale, RING.radius * scale, a + RING.halfGap, a + TAU - RING.halfGap);
  ctx.lineWidth = RING.tube * 1.8 * scale; ctx.strokeStyle = '#d1b17a'; ctx.stroke();
}
function draw(ctx, state, { selected }) {
  const hits = [];
  rect(ctx, 20, 12, 320, 230, '#e8d6b3', '#a1835f', 11);
  ctx.save(); ctx.setLineDash([2, 4]); ctx.strokeStyle = '#c1a47c'; ctx.strokeRect(27, 19, 306, 216); ctx.restore();
  text(ctx, '遗迹拆解 · 留出下一步的空间', 180, 33, 16);
  for (const [id, x] of [['A', 99], ['B', 260]]) {
    const p = state.objects[id], def = CARRIERS[id];
    text(ctx, `${id} · ${def.label}`, x, 63, 14);
    rect(ctx, x - 59, 80, 118, 89, '#dfcba5', selected === id ? '#795136' : '#b49a72', 8);
    if (!p.released) arc(ctx, x, 121, p.angle, 2.1, selected === id);
    ctx.beginPath(); ctx.arc(x, 121, RING.pin * 2.1, 0, TAU); ctx.fillStyle = '#635143'; ctx.fill();
    if (p.released) text(ctx, '固定销留在原座', x, 151, 11);
    else text(ctx, id === 'A' ? '脱销 → 两格' : '脱销 ↑ 两格', x, 184, 12);
    if (p.released) text(ctx, '环架仍在下方台面', x, 184, 12);
    hits.push({ id, x: x - 59, y: 79, w: 118, h: 112 });
  }
  text(ctx, '缺口要让固定销经过；放大图与下方是同一环架', 180, 210, 11);
  text(ctx, '横架只横滑 · 竖架只竖滑 · 拆下也占空间', 180, 228, 12);
  text(ctx, '有限暂存台 · 虚线为最终保管位', 180, 263, 14);
  rect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.cols * 44 + 12, BOARD.rows * 44 + 12, '#b49773', '#856343', 9);
  for (let y = 0; y < BOARD.rows; y++) for (let x = 0; x < BOARD.cols; x++)
    rect(ctx, BOARD.x + x * 44, BOARD.y + y * 44, 44, 44, y === 3 ? '#eedbb8' : '#e2ceaa', '#c1a67e', 1);
  ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#967151'; ctx.lineWidth = 2;
  ctx.strokeRect(BOARD.x + 4 * 44 + 3, BOARD.y + 44 + 3, 82, 38);
  ctx.strokeRect(BOARD.x + 3 * 44 + 3, BOARD.y + 3, 38, 82); ctx.restore();
  text(ctx, 'A', BOARD.x + 5 * 44, BOARD.y + 1.5 * 44, 17, '#a58b64');
  text(ctx, 'B', BOARD.x + 3.5 * 44, BOARD.y + 44, 17, '#a58b64');
  ctx.fillStyle = '#e4cc9e'; ctx.fillRect(BOARD.x + BOARD.cols * 44, BOARD.y + 3 * 44, 47, 44);
  text(ctx, '舱口', 322, BOARD.y + 3.5 * 44 - 9, 11); text(ctx, '→', 322, BOARD.y + 3.5 * 44 + 9, 21);
  // Rear-plane pin seats only interact with their own rings; foreground carriers
  // and the crystal case run on the rail layer. Show the seats after movement.
  for (const id of ['A', 'B']) {
    const def = CARRIERS[id], x = BOARD.x + (def.home.x + def.w / 2) * 44, y = BOARD.y + (def.home.y + def.h / 2) * 44;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fillStyle = '#6f5843'; ctx.fill();
    if (state.objects[id].released) text(ctx, '销', x, y + 12, 9);
  }
  for (const id of ['A', 'B', 'H']) {
    const p = state.objects[id], def = CARRIERS[id];
    const x = BOARD.x + p.x * 44 + 3, y = BOARD.y + p.y * 44 + 3, w = def.w * 44 - 6, h = def.h * 44 - 6;
    ctx.save(); ctx.beginPath(); ctx.rect(22, BOARD.y - 3, 322, 226); ctx.clip();
    rect(ctx, x, y, w, h, def.fill, selected === id ? '#70452d' : '#977151', 6);
    ctx.setLineDash([2, 3]); ctx.strokeStyle = '#e7cc9f'; ctx.strokeRect(x + 4, y + 4, w - 8, h - 8); ctx.setLineDash([]);
    if (def.home) {
      const cx = x + w / 2, cy = y + h / 2;
      arc(ctx, cx, cy, p.angle, 0.8, selected === id);
      if (!p.released) { ctx.beginPath(); ctx.arc(cx, cy, 2, 0, TAU); ctx.fillStyle = '#5c4939'; ctx.fill(); }
      text(ctx, `${id} ${p.released ? (def.axis === 'x' ? '↔' : '↕') : (id === 'A' ? '→' : '↑')}`, def.axis === 'x' ? x + 17 : cx, def.axis === 'x' ? cy : y + 14, 12);
    } else { text(ctx, '晶匣', Math.min(x + w / 2, 321), y + h / 2 - 7, 14); text(ctx, '↔', Math.min(x + w / 2, 321), y + h / 2 + 11, 16); }
    ctx.restore();
    hits.push({ id, x, y, w: Math.max(0, Math.min(w, 344 - x)), h });
  }
  text(ctx, completeSalvage(state) ? '双环妥善留存 · 晶匣已送出遗迹' : '保管：A 到右端，B 到上端；晶匣从右舱口送出', 180, 539, 12);
  text(ctx, '销环为分层平面改编；没有提起、消除或自动归位', 180, 560, 11);
  return hits;
}
const turn = (id, delta) => ({ type: 'turnRing', id, delta });
const release = id => ({ type: 'release', id });
const slide = (id, delta) => ({ type: 'slide', id, delta });
export const solutionA = [turn('A', 45), turn('A', 45), release('A'), slide('A', 2),
  turn('B', -45), turn('B', -45), release('B'), slide('H', 6)];
export const solutionB = [turn('B', -45), turn('B', -45), release('B'), slide('B', 2),
  turn('A', 45), turn('A', 45), release('A'), slide('A', 2), slide('B', -2), slide('H', 6)];
export const game = {
  id: 'salvage', title: '遗迹拆解', kicker: '缺口脱销 · 留存腾挪 · 双入口', height: 578,
  goal: '拆下双环架并留在虚线保管位，再把晶匣沿右舱口完整送出。',
  instructions: ['点选A或B，转缺口后沿箭头脱销；两处都可以先开。', '脱销整架移动两格，并留在有限暂存台；横架横滑，竖架竖滑。', '先拆的架子可能挡住另一条抽出路径；可移回让路、免费撤销。'],
  create: createSalvage, reduce: reduceSalvage, complete: completeSalvage,
  status: state => completeSalvage(state) ? '双环保管妥当，晶匣完整送出' : `已脱销 ${['A', 'B'].filter(id => state.objects[id].released).length}/2 · 已拆环架仍占格`,
  hint: state => !state.objects.A.released && !state.objects.B.released ? '脱销时固定销会经过缺口；同时观察两个箭头最后落在哪些格。' :
    state.objects.A.x !== 4 ? 'A的右端保管位会让出第4列；B在上端时却挡住A经过这一列。' :
      state.objects.B.y !== 0 ? 'B回到上方保管位会空出晶匣的横向通道。' : '晶匣要整个离开台面；只靠近舱口还未送达。',
  controls, draw, pointer, solution: solutionA, solutions: [solutionA, solutionB],
  finish: '双环安稳地保留在暂存架上，遗迹晶匣送回了飞船。',
  describe: state => ({ objects: state.objects, board: BOARD, ring: RING,
    pins: Object.fromEntries(['A', 'B'].map(id => [id, { x: CARRIERS[id].home.x + CARRIERS[id].w / 2,
      y: CARRIERS[id].home.y + CARRIERS[id].h / 2, radiusPixels: RING.pin }])),
    parking: { A: { x: 4, y: 1, w: 2, h: 1 }, B: { x: 3, y: 0, w: 1, h: 2 } },
    exit: { side: 'right', row: 3, fullExtractionX: 6 },
    adaptation: '原创分层平面销环：后层固定销仅穿过对应环；前层完整环架按矩形外廓沿轴碰撞。保留开口避销、滑块轴约束；不含原作完整3D套环、自由提起或关卡复刻。' }),
};
