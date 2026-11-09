// Three rigid open frames. XY / XZ are real 3-D planes, not display layers.
// Collision geometry is the union of capsules around the five frame segments.
const RAD = Math.PI / 180;
const IDS = ['A', 'B', 'C'];
export const FRAME = {
  A: { label: '琥珀环', plane: 'xy', radius: 1.4, tube: .14, gap: .42, color: '#bb9254', light: '#e3c78e' },
  B: { label: '青铜环', plane: 'xz', radius: 2.1, tube: .14, gap: .42, color: '#718778', light: '#b8c2a1' },
  C: { label: '陶红环', plane: 'xy', radius: 1.4, tube: .14, gap: .42, color: '#ab735e', light: '#dfaa89' },
};
export function createRelic() {
  return { objects: { A: { x: -2.1, y: 0, z: 0, angle: 90 }, B: { x: 0, y: 0, z: 0, angle: 90 }, C: { x: 2.1, y: 0, z: 0, angle: 180 } }, axis: 'x' };
}
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((v, x, i) => v + x * b[i], 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Closest points of two finite 3-D segments, including parallel/degenerate cases.
export function segmentDistance(p, q, a, b) {
  const u = sub(q, p), v = sub(b, a), w = sub(p, a);
  const aa = dot(u, u), bb = dot(u, v), cc = dot(v, v), dd = dot(u, w), ee = dot(v, w);
  let s = 0, t = 0;
  if (aa < 1e-16 && cc < 1e-16) return Math.hypot(...w);
  if (aa < 1e-16) t = clamp(ee / cc, 0, 1);
  else if (cc < 1e-16) s = clamp(-dd / aa, 0, 1);
  else {
    const den = aa * cc - bb * bb;
    s = den > 1e-16 ? clamp((bb * ee - cc * dd) / den, 0, 1) : 0;
    t = (bb * s + ee) / cc;
    if (t < 0) { t = 0; s = clamp(-dd / aa, 0, 1); }
    else if (t > 1) { t = 1; s = clamp((bb - dd) / aa, 0, 1); }
  }
  return Math.hypot(...w.map((x, i) => x + s * u[i] - t * v[i]));
}
export function geometry(state, id, definition = FRAME[id]) {
  const p = state.objects[id], { radius: r, gap: g, plane } = definition;
  const local = [[r, g], [r, r], [-r, r], [-r, -r], [r, -r], [r, -g]];
  const c = Math.cos(p.angle * RAD), s = Math.sin(p.angle * RAD);
  const points = local.map(([u, v]) => {
    const x = u * c - v * s, y = u * s + v * c;
    return [p.x + x, p.y + (plane === 'xy' ? y : 0), p.z + (plane === 'xz' ? y : 0)];
  });
  return points.slice(1).map((end, i) => [points[i], end]);
}
export function pairClearance(state, id, other, definitions = FRAME) {
  let distance = Infinity;
  for (const [a, b] of geometry(state, id, definitions[id])) for (const [c, d] of geometry(state, other, definitions[other]))
    distance = Math.min(distance, segmentDistance(a, b, c, d));
  return distance - definitions[id].tube - definitions[other].tube;
}
export function bounds(state, id) {
  const points = geometry(state, id).flat(), t = FRAME[id].tube;
  return [0, 1, 2].map(i => [Math.min(...points.map(p => p[i])) - t, Math.max(...points.map(p => p[i])) + t]);
}
// Strictly disjoint enclosing boxes are a conservative, directly visible goal:
// no remembered release flags and no win while one frame still threads another.
export function separated(state, a, b) {
  const x = bounds(state, a), y = bounds(state, b);
  return x.some((range, i) => range[1] + .06 < y[i][0] || y[i][1] + .06 < range[0]);
}
export function completeRelic(state) { return separated(state, 'A', 'B') && separated(state, 'A', 'C') && separated(state, 'B', 'C'); }
function poseAt(state, id, end, t) {
  const start = state.objects[id], pose = {};
  for (const key of ['x', 'y', 'z', 'angle']) pose[key] = start[key] + (end[key] - start[key]) * t;
  return { ...state, objects: { ...state.objects, [id]: pose } };
}
// Distance to a stationary capsule set is 1-Lipschitz in displacement. Each
// midpoint clearance must exceed an upper bound on every vertex's travel over
// its interval. Subdivision certifies the continuum, not a sample-only sweep.
export function sweptMotion(state, id, end, definitions = FRAME) {
  const p = state.objects[id], def = definitions[id];
  const speed = Math.hypot(end.x - p.x, end.y - p.y, end.z - p.z) + Math.SQRT2 * def.radius * Math.abs(end.angle - p.angle) * RAD;
  for (const other of IDS.filter(key => key !== id)) {
    const clearance = t => pairClearance(poseAt(state, id, end, t), id, other, definitions);
    if (clearance(0) < -1e-8 || clearance(1) < -1e-8) return { clear: false, blocker: other };
    const intervals = [[0, 1]];
    let certificates = 0;
    while (intervals.length) {
      // Near-contact parallel motions can require unbounded refinement. A
      // bounded conservative refusal keeps dragging responsive; never tunnel.
      if (++certificates > 8192) return { clear: false, blocker: other, uncertain: true };
      const [a, b] = intervals.pop(), mid = (a + b) / 2, distance = clearance(mid), bound = speed * (b - a) / 2;
      if (distance < 0) return { clear: false, blocker: other };
      if (distance > bound + 1e-8) continue;
      // Contacts narrower than the certification tolerance are rejected safely.
      if (bound < 1e-6) return { clear: false, blocker: other, uncertain: true };
      intervals.push([a, mid], [mid, b]);
    }
  }
  return { clear: true };
}
export function reduceRelic(state, action) {
  const reject = message => ({ state, message });
  if (action?.type === 'axis') {
    if (!['x', 'y', 'z'].includes(action.axis) || action.axis === state.axis) return reject('选择拖动轴');
    return { state: { ...state, axis: action.axis }, history: false, message: `拖动沿 ${action.axis.toUpperCase()} 轴；环的真实位置不变` };
  }
  const id = action?.id;
  if (!IDS.includes(id)) return reject('先点一件古物，或下方同色名签');
  const start = state.objects[id], end = { ...start };
  if (action.type === 'move') {
    if (!['x', 'y', 'z'].includes(action.axis) || !Number.isFinite(action.delta) || Math.abs(action.delta) < 1e-7 || Math.abs(action.delta) > 12)
      return reject('沿一个空间轴移动，不能瞬移或提取消失');
    end[action.axis] += action.delta;
  } else if (action.type === 'turn') {
    if (![45, -45].includes(action.delta)) return reject('每次在自身平面内转45°');
    end.angle += action.delta;
  } else return reject('只能平移或转动完整构件');
  if (Math.abs(end.x) > 6 || Math.abs(end.y) > 4 || Math.abs(end.z) > 3) return reject('请留在工作台的可操作范围内');
  const candidate = { ...state, objects: { ...state.objects, [id]: end } };
  if (geometry(candidate, id).flat().map(project).some(p => p.x < 28 || p.x > 332 || p.y < 90 || p.y > 364))
    return reject('请把整件古物留在可见工作台内');
  const result = sweptMotion(state, id, end);
  if (!result.clear) return reject(result.uncertain
    ? `${id} 经过 ${result.blocker} 处的间隙太小，无法确认整段安全；请多留一点空间`
    : `${id} 的实体环壁会撞到 ${result.blocker}；先腾挪或让缺口对准经过处`);
  end.angle = (end.angle % 360 + 360) % 360;
  const next = { ...state, objects: { ...state.objects, [id]: end } };
  return { state: next, message: completeRelic(next) ? '三件古物已完整分开；它们仍在台上，可以继续移动或撤销' : '整段路径畅通；所有构件仍保留在台面' };
}
const VIEW = { x: 162, y: 244, scale: 19 };
export function project(point) {
  const [x, y, z] = point;
  return { x: VIEW.x + VIEW.scale * (x + .4 * y), y: VIEW.y + VIEW.scale * (.15 * x + .45 * y - .9 * z), depth: -.36 * x + .9 * y + .39 * z };
}
function text(c, value, x, y, size = 13, color = '#634a35') {
  c.font = `${size}px Journal,serif`; c.textAlign = 'center'; c.fillStyle = color;
  const m = c.measureText(value);
  c.fillText(value, x, y + ((m.actualBoundingBoxAscent ?? size * .75) - (m.actualBoundingBoxDescent ?? size * .15)) / 2);
}
function paper(c, x, y, w, h, selected = false) {
  c.fillStyle = '#e7d1a9'; c.strokeStyle = selected ? '#735234' : '#b99b70'; c.lineWidth = selected ? 2 : 1;
  c.beginPath(); c.roundRect(x, y, w, h, 9); c.fill(); c.stroke();
}
function line(c, a, b, width, color) { c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.stroke(); }
export function draw(c, state, { selected } = {}) {
  const hits = [], pieces = [];
  text(c, '古物解环 · 三件都要留在眼前', 180, 28, 16);
  text(c, '缺口让实体穿过 · 前后遮挡就是空间关系', 180, 56, 12);
  paper(c, 20, 82, 320, 290);
  c.save(); c.beginPath(); c.roundRect(23, 85, 314, 284, 7); c.clip();
  // Each straight tube shares one cross-section gradient, painted in a single
  // stroke. Subdivision is only for depth ordering: unlike repeated border /
  // fill / highlight strokes, overlapping micro-caps have identical colour at
  // every shared pixel and cannot overwrite the tube interior with dark rims.
  // Collision still uses the exact unsplit 3-D segments.
  for (const id of IDS) for (const [a, b] of geometry(state, id)) {
    const def = FRAME[id], width = def.tube * 2 * VIEW.scale + (id === selected ? 2 : 0);
    const start = project(a), finish = project(b), dx = finish.x - start.x, dy = finish.y - start.y;
    const length = Math.hypot(dx, dy), nx = -dy / length, ny = dx / length;
    const ink = c.createLinearGradient?.(start.x - nx * width / 2, start.y - ny * width / 2,
      start.x + nx * width / 2, start.y + ny * width / 2);
    if (ink?.addColorStop) {
      const litSide = nx + ny < 0;
      ink.addColorStop(0, id === selected ? '#65553f' : '#8b7655');
      ink.addColorStop(.17, litSide ? def.color : def.light);
      ink.addColorStop(.5, def.color);
      ink.addColorStop(.83, litSide ? def.light : def.color);
      ink.addColorStop(1, id === selected ? '#65553f' : '#8b7655');
    }
    const n = Math.ceil(Math.hypot(...sub(b, a)) / .07);
    for (let i = 0; i < n; i++) {
      const p = project(a.map((v, j) => v + (b[j] - v) * i / n));
      const q = project(a.map((v, j) => v + (b[j] - v) * (i + 1) / n));
      pieces.push({ id, p, q, width, ink: ink?.addColorStop ? ink : def.color, depth: (p.depth + q.depth) / 2 });
    }
  }
  pieces.sort((a, b) => a.depth - b.depth);
  for (const { p, q, width, ink } of pieces) line(c, p, q, width, ink);
  c.restore();
  for (const id of IDS) {
    const segments = geometry(state, id).map(([a, b]) => [project(a), project(b)]);
    hits.push({ id, x: 20, y: 82, w: 320, h: 290, contains: (x, y) => x >= 20 && x <= 340 && y >= 82 && y <= 372 && segments.some(([a, b]) => segmentDistance([x, y, 0], [x, y, 0], [a.x, a.y, 0], [b.x, b.y, 0]) <= 22) });
  }
  // An explicit 44px+ name tag removes ambiguity where projected rings cross.
  IDS.forEach((id, i) => {
    const x = 22 + i * 108, pose = state.objects[id], def = FRAME[id];
    paper(c, x, 390, 100, 63, selected === id);
    c.fillStyle = def.color; c.beginPath(); c.arc(x + 16, 411, 5, 0, Math.PI * 2); c.fill();
    text(c, `${id} ${def.label}`, x + 57, 411, 13);
    text(c, `${def.plane.toUpperCase()}平面 · ${pose.angle}°`, x + 50, 435, 11);
    hits.push({ id, x, y: 390, w: 100, h: 63 });
  });
  const origin = { x: 49, y: 340 };
  for (const [key, vector] of [['X', [1.5, 0, 0]], ['Y', [0, 1.5, 0]], ['Z', [0, 0, 1.5]]]) {
    const p = project(vector), end = { x: origin.x + p.x - VIEW.x, y: origin.y + p.y - VIEW.y };
    line(c, origin, end, 1.5, '#987c54'); text(c, key, end.x + 8, end.y, 10);
  }
  text(c, '拖动轴（点选）', 180, 477, 12);
  ['x', 'y', 'z'].forEach((axis, i) => {
    const x = 42 + 94 * i; paper(c, x, 494, 88, 54, axis === state.axis);
    text(c, { x: 'X 横向 ↔', y: 'Y 前后 ↘', z: 'Z 上下 ↕' }[axis], x + 44, 521, 13);
    hits.push({ id: `axis:${axis}`, x, y: 494, w: 88, h: 54 });
  });
  const relation = [['A', 'B'], ['A', 'C'], ['B', 'C']].map(([a, b]) => `${a}·${b} ${separated(state, a, b) ? '已分开' : '仍交叠'}`).join('   ');
  text(c, relation, 180, 570, 11);
  text(c, '先让出经过的位置，再让实体从缺口穿过', 180, 596, 12);
  return hits;
}
export function pointer(state, { selected, hit, from, to, drag }) {
  if (hit?.startsWith('axis:')) return { selected, action: { type: 'axis', axis: hit.slice(5) } };
  const id = IDS.includes(hit) ? hit : selected;
  if (!IDS.includes(id)) return { selected };
  if (!drag) return { selected: id };
  const unit = project(['x', 'y', 'z'].map(axis => axis === state.axis ? 1 : 0));
  const vx = unit.x - VIEW.x, vy = unit.y - VIEW.y;
  const delta = Math.round(((to.x - from.x) * vx + (to.y - from.y) * vy) / (vx * vx + vy * vy) * 5) / 5;
  return { selected: id, ...(delta ? { action: { type: 'move', id, axis: state.axis, delta } } : {}) };
}
export const solution = [
  { type: 'move', id: 'C', axis: 'x', delta: 3.2 },
  { type: 'move', id: 'C', axis: 'y', delta: 3.2 },
  { type: 'turn', id: 'A', delta: -45 }, { type: 'turn', id: 'A', delta: -45 },
  { type: 'move', id: 'B', axis: 'x', delta: 3.2 },
];
export const game = {
  id: 'relic', title: '古物解环', kicker: '真实穿套 · 整段碰撞 · 先腾后抽', height: 620,
  goal: '把互相穿套的三件古物完整分开；拆下的每一件都留在工作台。',
  instructions: ['点环或同色名签选中，再沿所选 X / Y / Z 轴拖动；下方也可精确移动。', '三件都有真实厚度和缺口。A / C 在 XY 平面，B 在 XZ 平面；各自在原平面转动。', '一次长拖也检查整段经过处，不能穿过环壁。先腾挪，再让缺口对准实体。', '三件外廓两两分开才完成；可以免费撤销，分开后仍能移动。'],
  create: createRelic, reduce: reduceRelic, complete: completeRelic, draw, pointer, solution,
  controls: (state, id) => IDS.includes(id) ? [
    ...[-1, 1].map(sign => ({ id: `move-${sign}`, label: `${state.axis.toUpperCase()} ${sign < 0 ? '−' : '+'} 0.4`, quick: false, action: { type: 'move', id, axis: state.axis, delta: sign * .4 } })),
    ...[-45, 45].map(delta => ({ id: `turn-${delta}`, label: delta < 0 ? '逆转45°' : '顺转45°', quick: false, action: { type: 'turn', id, delta } })),
  ] : [],
  status: state => completeRelic(state) ? '三件古物都完整分开，仍可移动' : `两两分开 ${[['A', 'B'], ['A', 'C'], ['B', 'C']].filter(([a, b]) => separated(state, a, b)).length}/3 对`,
  hint: state => !separated(state, 'B', 'C') ? 'B向右走时，右边那条实体会遇到C的哪一面？先找C自己的出口，再给它一个不挡路的位置。' : !separated(state, 'A', 'B') ? 'B穿在A中。观察B要经过A的哪一边，把A的缺口转到那里。' : '每件古物都要离开另外两件的外廓；已经拆出的也可以继续腾挪。',
  finish: '三件互相穿套的古物完整分开了。每一件都留在眼前，记录着这次空间发现。',
  describe: state => ({ geometry: FRAME, segments: Object.fromEntries(IDS.map(id => [id, geometry(state, id)])), axis: state.axis, projection: VIEW,
    adaptation: '原创三构件3D胶囊刚体解环：保留互相穿套、缺口通行、前置腾挪和整段防穿透；固定XY/XZ平面，只支持三轴平移与平面内45°转动，省去自由倾斜、动力学和原作关卡。终点采用保守的外廓完全分离判据。' }),
};
