import { segmentDistance } from './relic.js';
// A fixture test, not free-body physics: the two frames are clamped during a
// public straight +X pull. Every visible solid uses finite 3-D capsules.
export const PARTS = {
  A: { label: '固定挂架', radius: 1.4, gap: .7, tube: .14, color: '#b48c50' },
  B: { label: '开口扣环', radius: 1.4, gap: .7, tube: .14, color: '#a36c54' },
  P: { label: '限转销', tube: .17, color: '#7b8270' },
  L: { label: '独立载荷', tube: .16, color: '#73583f' },
};
const IDS = Object.keys(PARTS), KEYS = ['x', 'y', 'z', 'angle'];
export function createAssembly() {
  return { objects: { A: { x: 0, y: 0, z: 0, angle: 0 }, B: { x: -4, y: 0, z: .7, angle: 0 },
    P: { x: 1.8, y: .25, z: 3, angle: 0 }, L: { x: 4, y: -.3, z: .4, angle: 0 } }, axis: 'x', proof: null, report: null };
}
export function geometry(state, id) {
  const p = state.objects[id], d = PARTS[id];
  if (id === 'P' || id === 'L') { const half = id === 'P' ? .45 : 1; return [[[p.x, p.y, p.z - half], [p.x, p.y, p.z + half]]]; }
  const r = d.radius, g = d.gap, a = p.angle * Math.PI / 180;
  const points = [[r, g], [r, r], [-r, r], [-r, -r], [r, -r], [r, -g]].map(([x, y]) =>
    [p.x + x * Math.cos(a) - y * Math.sin(a), p.y + x * Math.sin(a) + y * Math.cos(a), p.z]);
  return points.slice(1).map((q, i) => [points[i], q]);
}
export function clearance(state, a, b) {
  return Math.min(...geometry(state, a).flatMap(s => geometry(state, b).map(t => segmentDistance(...s, ...t)))) - PARTS[a].tube - PARTS[b].tube;
}
export function bounds(state, id) {
  const points = geometry(state, id).flat(), t = PARTS[id].tube;
  return [0, 1, 2].map(i => [Math.min(...points.map(p => p[i])) - t, Math.max(...points.map(p => p[i])) + t]);
}
export function separated(state, a, b) {
  const aa = bounds(state, a), bb = bounds(state, b);
  return aa.some((range, i) => range[1] + .06 < bb[i][0] || bb[i][1] + .06 < range[0]);
}
function poseAt(state, id, end, t) {
  const start = state.objects[id], pose = Object.fromEntries(KEYS.map(k => [k, start[k] + (end[k] - start[k]) * t]));
  return { ...state, objects: { ...state.objects, [id]: pose } };
}
// Midpoint clearance exceeds the maximum capsule displacement on each accepted
// interval. This Lipschitz certificate covers the continuum, including turns.
export function sweptMotion(state, id, end) {
  const p = state.objects[id], def = PARTS[id];
  const speed = Math.hypot(end.x - p.x, end.y - p.y, end.z - p.z) + (def.radius || 0) * Math.SQRT2 * Math.abs(end.angle - p.angle) * Math.PI / 180;
  for (const other of IDS.filter(k => k !== id)) {
    const distance = t => clearance(poseAt(state, id, end, t), id, other);
    if (distance(0) < -1e-8 || distance(1) < -1e-8) return { clear: false, blocker: other };
    const intervals = [[0, 1]]; let count = 0;
    while (intervals.length) {
      if (++count > 8192) return { clear: false, blocker: other, uncertain: true };
      const [a, b] = intervals.pop(), m = (a + b) / 2, c = distance(m), bound = speed * (b - a) / 2;
      if (c < 0) return { clear: false, blocker: other };
      if (c > bound + 1e-8) continue;
      if (bound < 1e-6) return { clear: false, blocker: other, uncertain: true };
      intervals.push([a, m], [m, b]);
    }
  }
  return { clear: true };
}
const near = (a, b) => Math.abs(a - b) < 1e-6;
export function inFixture(state) {
  const b = state.objects.B, l = state.objects.L, p = state.objects.P;
  return near(b.x, 0) && near(b.y, 0) && near(b.z, .7) && near(l.y, -.3) && near(l.z, .4) && near(p.x, 1.8) && near(p.y, .25);
}
export function pinEngaged(state) {
  return [-45, 45].every(delta => {
    const result = sweptMotion(state, 'B', { ...state.objects.B, angle: state.objects.B.angle + delta });
    return !result.clear && result.blocker === 'P';
  });
}
export function pullTest(state) {
  const end = { ...state.objects.L, x: 4 };
  return { ...sweptMotion(state, 'L', end), end };
}
export function completeAssembly(state) {
  if (!state.proof || !inFixture(state) || !near(state.objects.L.x, 4)) return false;
  const source = { ...state, objects: state.proof.objects };
  return inFixture(source) && near(source.objects.L.x, 0) && !pullTest(source).clear && pinEngaged(source) &&
    ['A', 'B', 'P'].every(id => separated(state, 'L', id));
}
export function reduceAssembly(state, action) {
  const reject = message => ({ state, message });
  if (action?.type === 'axis') {
    if (!['x', 'y', 'z'].includes(action.axis) || state.axis === action.axis) return reject('请选择另一个空间轴');
    return { state: { ...state, axis: action.axis }, history: false, message: `拖动沿 ${action.axis.toUpperCase()} 轴` };
  }
  if (action?.type === 'test') {
    if (!inFixture(state) || !near(state.objects.L.x, 0)) return reject('先让扣环回到挂架中心，载荷回到 X=0；销的横向位置对准标记');
    const result = pullTest(state);
    if (result.clear) return { state: { ...state, objects: { ...state.objects, L: result.end }, proof: null, report: 'slip' }, message: '沿公开 +X 路径整件滑脱了；当前缺口没有保持载荷。免费撤销后换一种装法。' };
    if (!pinEngaged(state)) return { state: { ...state, proof: null, report: 'unlatched' }, message: '+X虽被扣环挡住，但销未限制双向转动；沿Z插入限转销，再检验可维护的连接器。' };
    const proof = { objects: structuredClone(state.objects) };
    return { state: { ...state, proof, report: 'hold' }, message: `+X 拉出被 ${result.blocker} 实体挡住，保持成立。现在亲手解锁，再沿同方向完整取下。` };
  }
  const id = action?.id;
  if (!IDS.includes(id) || id === 'A') return reject('挂架固定在夹具上；选择扣环、销或载荷');
  const start = state.objects[id], end = { ...start };
  if (action.type === 'move') {
    if (!['x', 'y', 'z'].includes(action.axis) || !Number.isFinite(action.delta) || Math.abs(action.delta) < 1e-7 || Math.abs(action.delta) > 8) return reject('一次沿一根轴平移，整段都要安全');
    end[action.axis] += action.delta;
  } else if (action.type === 'turn' && id === 'B' && [-45, 45].includes(action.delta)) end.angle += action.delta;
  else return reject('只有扣环可以在 XY 平面转动45°');
  if (Math.abs(end.x) > 4 || Math.abs(end.y) > 2 || end.z < -.5 || end.z > 3.5) return reject('请留在夹具工作范围内');
  const result = sweptMotion(state, id, end);
  if (!result.clear) return reject(`${id} 的整段路径会遇到 ${result.blocker}${result.uncertain ? '，间隙不足以确认安全' : ' 实体'}；先腾挪，不能穿过去`);
  end.angle = (end.angle % 360 + 360) % 360;
  // A receipt certifies the actual old pull, not a reusable success flag. Any
  // change to the dock/rail/load plane discards it; only service motions retain it.
  const service = action.type === 'turn' || (id === 'P' && action.axis === 'z') || (id === 'L' && action.axis === 'x');
  const next = { ...state, objects: { ...state.objects, [id]: end }, proof: service ? state.proof : null, report: null };
  return { state: next, message: completeAssembly(next) ? '先保持、再解锁、同向完整取下：连接器检验完成。' : `整段路径畅通；${id} 仍是台上的实体构件` };
}
export const VIEW = { x: 180, y: 215, scale: 22 };
export function project([x, y, z]) { return { x: VIEW.x + VIEW.scale * (x + .35 * y), y: VIEW.y + VIEW.scale * (.65 * y - .85 * z), depth: y + .3 * z }; }
function text(c, value, x, y, size = 13, color = '#634a35') {
  c.font = `${size}px Journal,serif`; c.textAlign = 'center'; c.fillStyle = color;
  const m = c.measureText(value); c.fillText(value, x, y + ((m.actualBoundingBoxAscent ?? size * .75) - (m.actualBoundingBoxDescent ?? size * .15)) / 2);
}
function paper(c, x, y, w, h, active = false) {
  c.fillStyle = active ? '#ead5b0' : '#e7d1a9'; c.strokeStyle = active ? '#765337' : '#b89a70'; c.lineWidth = active ? 2 : 1;
  c.beginPath(); c.roundRect(x, y, w, h, 9); c.fill(); c.stroke();
  c.strokeStyle = '#ccb58e'; c.lineWidth = .4;
  for (let yy = y + 9; yy < y + h - 5; yy += 13) { c.beginPath(); c.moveTo(x + 6, yy); c.lineTo(x + w - 6, yy + 1); c.stroke(); }
}
export function draw(c, state, { selected } = {}) {
  const hits = [];
  text(c, '环链装配所 · 先扣得住，再解得开', 180, 26, 16);
  text(c, '夹具固定两环 · 只检验公开的 +X 方向', 180, 53, 12);
  paper(c, 20, 74, 320, 250);
  text(c, 'A：Z=0　 B就位：X=0 / Z=0.7', 180, 95, 12);
  text(c, `扣环 B：X=${state.objects.B.x.toFixed(1)}　朝向 ${state.objects.B.angle}°`, 180, 119, 12);
  const segments = [];
  for (const id of IDS) for (const [a, b] of geometry(state, id)) {
    const n = Math.ceil(Math.hypot(...a.map((v, i) => b[i] - v)) / .08);
    for (let i = 0; i < n; i++) {
      const p = project(a.map((v, j) => v + (b[j] - v) * i / n)), q = project(a.map((v, j) => v + (b[j] - v) * (i + 1) / n));
      segments.push({ id, p, q, depth: (p.depth + q.depth) / 2 });
    }
  }
  segments.sort((a, b) => a.depth - b.depth);
  for (const { id, p, q } of segments) {
    c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.lineCap = 'round'; c.strokeStyle = PARTS[id].color; c.lineWidth = PARTS[id].tube * 44 + (selected === id ? 2 : 0); c.stroke();
  }
  // The visible cross at the load's lower end identifies the same finite rod,
  // not a decorative load whose mass/collision is secretly ignored.
  const load = project(geometry(state, 'L')[0][0]); text(c, 'L', load.x, load.y + 15, 13);
  c.strokeStyle = '#9e7049'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(95, 273); c.lineTo(270, 273); c.lineTo(260, 267); c.moveTo(270, 273); c.lineTo(260, 279); c.stroke();
  text(c, '公开拉出方向 +X → 完整走到 X=4', 180, 298, 12);
  IDS.forEach((id, i) => {
    const x = 26 + (i % 2) * 158, y = 342 + Math.floor(i / 2) * 72, p = state.objects[id];
    paper(c, x, y, 148, 62, selected === id);
    text(c, `${id} ${PARTS[id].label}`, x + 74, y + 20, 13, PARTS[id].color);
    text(c, id === 'A' ? '固定 · 缺口向 +X' : id === 'B' ? `Z ${p.z.toFixed(1)} · 缺口 ${p.angle}°` : id === 'P' ? `Z ${p.z.toFixed(1)} · 沿Z拔销` : `X ${p.x.toFixed(1)} · Y −0.3`, x + 74, y + 43, 11);
    hits.push({ id, x, y, w: 148, h: 62 });
  });
  ['x', 'y', 'z'].forEach((axis, i) => { const x = 26 + i * 106; paper(c, x, 496, 96, 54, state.axis === axis); text(c, `${axis.toUpperCase()} ${axis === 'z' ? '上下' : axis === 'x' ? '左右' : '前后'}`, x + 48, 523, 13); hits.push({ id: `axis:${axis}`, x, y: 496, w: 96, h: 54 }); });
  text(c, completeAssembly(state) ? '✓ 保持与同向完整取下均已通过' : state.proof ? '✓ 已记录保持检验；下一步亲手解锁' : '未记录保持检验；装好后点「试拉 +X」', 180, 576, 12);
  text(c, completeAssembly(state) ? '载荷已完全离开；可撤销比较另一种装法' : '销在扣环旁会挡转动；拔销不等于取下载荷', 180, 603, 11);
  return hits;
}
export function pointer(state, { selected, hit, from, to, drag }) {
  if (hit?.startsWith('axis:')) return { selected, action: { type: 'axis', axis: hit.slice(5) } };
  const id = IDS.includes(hit) ? hit : selected;
  if (!IDS.includes(id)) return { selected };
  if (!drag || id === 'A') return { selected: id };
  const a = project([0, 0, 0]), b = project(['x', 'y', 'z'].map(k => k === state.axis ? 1 : 0)), vx = b.x - a.x, vy = b.y - a.y;
  const delta = Math.round(((to.x - from.x) * vx + (to.y - from.y) * vy) / (vx * vx + vy * vy) * 5) / 5;
  return { selected: id, ...(delta ? { action: { type: 'move', id, axis: state.axis, delta } } : {}) };
}
const move = (id, axis, delta) => ({ type: 'move', id, axis, delta });
export const solution = [move('B', 'x', 4), move('L', 'x', -4), { type: 'turn', id: 'B', delta: 45 }, { type: 'turn', id: 'B', delta: 45 }, move('P', 'z', -2.4), { type: 'test' }, move('P', 'z', 2.4), { type: 'turn', id: 'B', delta: -45 }, { type: 'turn', id: 'B', delta: -45 }, move('L', 'x', 4)];
export const game = {
  id: 'assembly', title: '环链装配所', kicker: '真实穿装 · 定向保持 · 可维护释放', height: 626,
  goal: '把分开的扣环、销和载荷装入挂架，试验 +X 拉不脱；再亲手解锁，让载荷沿同方向完整取下。',
  instructions: ['A固定在夹具；先把B沿X移到0，再让L沿缺口进入X=0。两环都是真实有厚度的开口构件。', '选名签与空间轴，拖动或用精确移动键；B可在XY平面转45°，缺口方向始终可见。', '试拉把两环固定在夹具上，只检验L沿+X走到4的整段几何路径；不模拟重力、摩擦或材料强度。', '销沿Z插入后会挡扣环转动；免费撤销与重来。保持检验后仍须拔销、转开缺口并亲手完整取下。'],
  create: createAssembly, reduce: reduceAssembly, complete: completeAssembly, draw, pointer, solution,
  controls: (state, id) => [
    ...(IDS.includes(id) && id !== 'A' ? [-1, 1].map(sign => ({ id: `move-${sign}`, label: `${state.axis.toUpperCase()} ${sign < 0 ? '−' : '+'} 0.4`, quick: false, action: move(id, state.axis, sign * .4) })) : []),
    ...(id === 'B' ? [-45, 45].map(delta => ({ id: `turn-${delta}`, label: `${delta < 0 ? '逆' : '顺'}转45°`, quick: false, action: { type: 'turn', id, delta } })) : []),
    { id: 'test-pull', label: '试拉 +X', quick: false, action: { type: 'test' } },
  ],
  status: state => completeAssembly(state) ? '保持、解锁与同向完整取下均完成' : state.report === 'slip' ? '缺口直通：载荷已滑脱' : state.report === 'unlatched' ? '能保持，但还没有上销限转' : state.proof ? '保持已证明；还需亲手解锁并取下' : '从分开的构件开始，装出可检验的连接器',
  hint: state => state.proof ? '销的实体挡住了扣环的转动路。能先沿哪个方向把销移离扣环所在的平面？' : '对着+X的缺口方便装入，也方便滑脱。让扣环缺口错开后再试拉，比较两条真实路径。',
  finish: '这件连接器经过了方向明确的保持检验，也亲手完成了释放。可以随时撤销、再装一种。',
  describe: state => ({ parts: PARTS, segments: Object.fromEntries(IDS.map(id => [id, geometry(state, id)])), fixture: inFixture(state), pinEngaged: pinEngaged(state), pull: pullTest(state), proof: state.proof ? 'actual prior blocked +X sweep' : null, projection: VIEW,
    adaptation: '原创双开口构件、独立销与有限Z杆载荷。夹具固定A/B，公开+X直线拉出只检验方向几何保持；不宣称任意方向安全、重力、摩擦或完整力学。销靠实体挡转，沿Z拔出后可转开B。保留真实缺口、厚度与连续碰撞；不复刻原作特殊环型。' }),
};
