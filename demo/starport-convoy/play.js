import { loadArt } from './art.js';
import { LEVELS, CHAPTERS, getLevel } from './levels.js';
import { applyStroke, initialTracks, simulate } from './model.js';
import { drawBoard, drawQueue, drawHarbor } from './renderer.js';
import { createSave, SAVE_KEY, HISTORY_LIMIT } from './storage.js';
import { createPreferences } from './preferences.js';
import { createAudio } from './audio.js';
const $ = (id) => document.getElementById(id);
const canvas = $('board'),
  ctx = canvas.getContext('2d'),
  wrap = $('board-wrap'),
  content = $('game-content');
const query = new URLSearchParams(location.search);
let localStore;
try {
  localStore = localStorage;
} catch {
  localStore = {
    getItem() {
      throw Error();
    },
    setItem() {
      throw Error();
    },
  };
}
const save = createSave(
  LEVELS,
  localStore,
  SAVE_KEY +
    (query.has('test')
      ? ':test:' +
        query
          .get('test')
          .replace(/[^\w-]/g, '')
          .slice(0, 60)
      : ''),
);
const preferenceKey =
  'packabunchas-starport-convoy:preferences:1' +
  (query.has('test')
    ? ':test:' +
      query
        .get('test')
        .replace(/[^\w-]/g, '')
        .slice(0, 60)
    : '');
const preferences = createPreferences(localStore, preferenceKey, {
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
});
const audio = createAudio();
let screen = 'game',
  overview = false,
  hoverCell = null;
let level =
  getLevel(Number(query.get('level'))) ||
  getLevel(save.data.current) ||
  LEVELS[0];
let board,
  mode = 'editing',
  tool = 'draw',
  selected = null,
  gesture = null,
  preview = null,
  result = null,
  elapsed = 0,
  hintIndex = 0;
let layout,
  raf = 0,
  lastTime = 0,
  saveTimer = 0,
  repairMode = false;
const pointers = new Map();
let pan = null;
const STEP = 550;
const queueCtx = $('arrival-strip').getContext('2d');
queueCtx.scale(2, 2);
let errorMarks = [];
const equal = (a, b) =>
  JSON.stringify(Object.entries(a).sort()) ===
  JSON.stringify(Object.entries(b).sort());
function saveNow() {
  clearTimeout(saveTimer);
  save.write();
  $('save-status').textContent = save.issue;
  $('save-repair').hidden = !save.blocked;
  const warning = $('home-save-status');
  if (warning) warning.textContent = save.issue;
}
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 180);
}
function status(title, detail = '') {
  $('status').textContent = title;
  $('status-detail').textContent = detail;
  if (board) updateCoach();
}
function editingStatus() {
  status(
    tool === 'erase' ? '划过要拆除的轨道' : '沿相邻格划动铺轨',
    tool === 'erase'
      ? '固定的铜色轨道与汇口不能拆除。'
      : '也可先点起点，再逐格点选相邻格。',
  );
}
function ui() {
  $('control-deck').dataset.mode = mode;
  const editing = mode === 'editing' && !overview;
  for (const id of ['tool-draw', 'tool-erase', 'undo'])
    $(id).disabled = !editing || (id === 'undo' && !board.history.length);
  $('tool-draw').setAttribute('aria-pressed', tool === 'draw');
  $('tool-erase').setAttribute('aria-pressed', tool === 'erase');
  $('run').textContent =
    mode === 'running'
      ? 'Ⅱ　暂停'
      : mode === 'paused'
        ? '▶　继续'
        : '▶　试运行';
  $('run').hidden = mode === 'success' || mode === 'failure';
  $('step').hidden = mode !== 'paused';
  $('edit').hidden = mode === 'editing' || mode === 'success';
  $('victory').hidden = mode !== 'success';
  document.querySelector('.toolbox').hidden = mode === 'success';
  updateCoach();
  $('budget').textContent =
    level.budget == null
      ? ''
      : `轨道 ${Object.keys(board.tracks).length} / ${level.budget}`;
}
function currentFrame() {
  return (
    result?.frames[
      Math.min(Math.floor(elapsed / STEP), result.frames.length - 1)
    ] || {
      boats: level.ships.map((s) => ({ ...s, arrived: false })),
      arrivals: [],
      tick: 0,
    }
  );
}
function paint() {
  if (screen !== 'game' || !board || !layout) return;
  const frame = currentFrame();
  let boats = frame.boats;
  const next = result?.frames[frame.tick + 1];
  if (
    next &&
    !preferences.data.reducedMotion &&
    (mode === 'running' || mode === 'paused')
  ) {
    const f = elapsed / STEP - Math.floor(elapsed / STEP);
    boats = boats.map((b) => {
      const n = next.boats.find((n) => n.id === b.id);
      return b.arrived || !n
        ? b
        : {
            ...b,
            x: b.x + (n.x - b.x) * f,
            y: b.y + (n.y - b.y) * f,
            dir: n.dir || b.dir,
          };
    });
  }
  const sourceDir = (s) => {
    const mask =
      level.fixed?.[`${s.x},${s.y}`] || board.tracks[`${s.x},${s.y}`] || 0;
    return (
      [
        [1, 'N'],
        [2, 'E'],
        [4, 'S'],
        [8, 'W'],
      ].find(([bit]) => mask & bit)?.[1] || 'E'
    );
  };
  if (mode === 'editing')
    boats = level.ships.map((s) => ({ ...s, dir: sourceDir(s) }));
  drawBoard(
    ctx,
    level,
    {
      guideCells: coachCells(),
      hoverCell,
      tracks: board.tracks,
      previewTracks: preview?.ok ? preview.tracks : null,
      previewInvalid: !!gesture && (!preview?.ok || gesture.invalid),
      cursorPath: gesture?.cells || [],
      boats,
      arrivals: frame.arrivals,
      errorCells: mode === 'failure' ? result.error?.cells || [] : errorMarks,
      errorAttempts: mode === 'failure' ? result.error?.attempts || [] : [],
      mode,
      selectedCell: selected,
    },
    layout,
  );
  drawQueue(queueCtx, level, frame.arrivals);
  $('arrival-count').textContent =
    `已归队 ${frame.arrivals.length} / ${level.ships.length}`;
}
function requestPaint() {
  if (!raf)
    raf = requestAnimationFrame((t) => {
      raf = 0;
      if (mode === 'running') {
        if (lastTime) advance(Math.min(t - lastTime, 80));
        lastTime = t;
      }
      paint();
      if (mode === 'running') requestPaint();
    });
}
function fitCell(next = level) {
  return Math.min(
    82,
    Math.floor((Math.min(560, innerWidth - 24) - 20) / next.w),
  );
}
function resize() {
  // Browsers can briefly report zero width during navigation; retain the last valid layout.
  if (!board || innerWidth < 240) return;
  const fitting = fitCell();
  const fits = fitting >= 44;
  if (fits) overview = false;
  // A read-only overview must fit the middle pane vertically as well as horizontally.
  const overviewCell = Math.max(
    20,
    Math.min(
      fitting,
      Math.floor(
        (content.clientHeight -
          document.querySelector('.mission-heading').offsetHeight -
          90) /
          level.h,
      ),
    ),
  );
  const cell = overview ? overviewCell : Math.max(44, fitting);
  layout = {
    width: level.w * cell + 20,
    height: level.h * cell + 20,
    cell,
    ox: 10,
    oy: 10,
  };
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = layout.width * dpr;
  canvas.height = layout.height * dpr;
  canvas.style.touchAction = overview ? 'pan-y' : 'none';
  canvas.style.width = layout.width + 'px';
  canvas.style.height = layout.height + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  $('view-tools').hidden = fits;
  $('view-toggle').textContent = overview ? '放大铺轨' : '查看全图';
  $('view-label').textContent = overview
    ? '全图 · 只观察，不会误铺'
    : '编辑 · 双指移动画面';
  $('board-note').textContent = overview
    ? '看清整张航图，再放大动手'
    : !fits
      ? '双指移动画面 · 单指铺轨'
      : '沿相邻格铺轨 · 铜色旧轨不能拆除';
  requestPaint();
}
function cancelGesture() {
  gesture = null;
  preview = null;
  pan = null;
  const ids = [...pointers.keys()];
  pointers.clear();
  for (const id of ids)
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  requestPaint();
}
function load(next) {
  cancelGesture();
  tool = 'draw';
  hoverCell = null;
  overview = fitCell(next) < 44;
  level = next;
  board = save.board(level);
  save.data.current = level.id;
  mode = 'editing';
  result = null;
  elapsed = 0;
  selected = null;
  hintIndex = 0;
  lastTime = 0;
  errorMarks = [];
  $('hint-panel').hidden = true;
  $('chapter-name').textContent =
    `第 ${level.chapter} 章 · ${level.chapterTitle}`;
  $('level-title').textContent =
    `${String(level.id).padStart(2, '0')}　${level.title}`;
  $('level-brief').textContent = level.brief;
  $('goal-order').textContent = level.order
    .map((id) => ` ${level.ships.findIndex((s) => s.id === id) + 1} `)
    .join(' → ');
  $('next').textContent =
    level.id === LEVELS.at(-1).id ? '返回关卡册' : '继续下一关';
  wrap.scrollLeft = 0;
  content.scrollTop = 0;
  editingStatus();
  resize();
  ui();
  scheduleSave();
}
function commit(next) {
  if (equal(next, board.tracks)) return;
  audio.play(tool === 'erase' ? 'erase' : 'place');
  errorMarks = [];
  board.history.push({ ...board.tracks });
  if (board.history.length > HISTORY_LIMIT) board.history.shift();
  board.tracks = { ...next };
  scheduleSave();
  ui();
}
function advance(ms) {
  if (mode !== 'running') return;
  const previousArrivals = currentFrame().arrivals.length;
  elapsed = Math.min(
    elapsed + Math.max(0, ms),
    (result.status === 'success' ? result.ticks : result.error.tick) * STEP,
  );
  if (currentFrame().arrivals.length > previousArrivals) audio.play('arrival');
  const end =
    (result.status === 'success' ? result.ticks : result.error.tick) * STEP;
  if (elapsed >= end) {
    mode = result.status;
    lastTime = 0;
    if (mode === 'success') {
      if (!save.data.completed.includes(level.id)) {
        save.data.completed.push(level.id);
        scheduleSave();
      }
      presentVictory();
      requestAnimationFrame(() =>
        $('victory').scrollIntoView({ block: 'nearest' }),
      );
      audio.play('success');
      if (level.id === 1)
        preferences.set('introSeen', true, { automatic: true });
      status('归队完成', '每艘小艇都按约定到达。');
    } else {
      audio.play('reject');
      status(result.error.message, failureDetail());
    }
    ui();
  }
}
function pause() {
  cancelGesture();
  if (mode === 'running') {
    mode = 'paused';
    elapsed = Math.floor(elapsed / STEP) * STEP;
    lastTime = 0;
    status('航行已暂停', '可以单步看下一拍，或回去改路线。');
    ui();
    requestPaint();
  }
}
function edit() {
  errorMarks = mode === 'failure' ? result?.error?.cells || [] : [];
  cancelGesture();
  mode = 'editing';
  result = null;
  elapsed = 0;
  lastTime = 0;
  selected = null;
  editingStatus();
  ui();
  requestPaint();
}
function run() {
  cancelGesture();
  selected = null;
  errorMarks = [];
  hoverCell = null;
  if (mode === 'running') {
    pause();
    return;
  }
  if (mode === 'paused') {
    mode = 'running';
    lastTime = 0;
  } else {
    result = simulate(level, board.tracks);
    elapsed = 0;
    mode = 'running';
    lastTime = 0;
  }
  if (fitCell() < 44) {
    overview = true;
    resize();
  }
  audio.play('launch');
  status('伙伴正在出发', '所有小艇同时行动，每一步前进一格。');
  advance(0);
  ui();
  requestPaint();
}
function point(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left - layout.ox) / layout.cell,
    y: (e.clientY - r.top - layout.oy) / layout.cell,
  };
}
function cellAt(p) {
  const c = [Math.floor(p.x), Math.floor(p.y)];
  return c[0] >= 0 && c[1] >= 0 && c[0] < level.w && c[1] < level.h ? c : null;
}
function same(a, b) {
  return a && b && a[0] === b[0] && a[1] === b[1];
}
function appendCell(c) {
  if (!c) {
    gesture.invalid = true;
    return;
  }
  const path = gesture.cells,
    last = path.at(-1);
  if (same(last, c)) return;
  if (path.length > 1 && same(path.at(-2), c)) {
    path.pop();
    return;
  }
  if (
    path.some((p) => same(p, c)) ||
    Math.abs(last[0] - c[0]) + Math.abs(last[1] - c[1]) !== 1
  ) {
    gesture.invalid = true;
    return;
  }
  path.push(c);
}
function previewStroke() {
  preview = applyStroke(level, board.tracks, gesture.cells, {
    erase: tool === 'erase',
  });
  requestPaint();
}
canvas.addEventListener('pointerdown', (e) => {
  if (
    screen !== 'game' ||
    mode !== 'editing' ||
    overview ||
    (e.pointerType === 'mouse' && e.button !== 0)
  )
    return;
  e.preventDefault();
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  canvas.setPointerCapture(e.pointerId);
  if (pointers.size > 1) {
    gesture = null;
    preview = null;
    pan = panOrigin();
    requestPaint();
    return;
  }
  const p = point(e),
    c = cellAt(p);
  if (!c) return;
  gesture = {
    id: e.pointerId,
    cells: [c],
    start: c,
    last: p,
    invalid: false,
    moved: false,
  };
  previewStroke();
});
canvas.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) {
    if (e.pointerType === 'mouse' && mode === 'editing' && !overview) {
      hoverCell = cellAt(point(e));
      requestPaint();
    }
    return;
  }
  e.preventDefault();
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pan) {
    if (pointers.size > 1) {
      const center = pointerCenter();
      wrap.scrollLeft = pan.scroll + pan.center - center.x;
      content.scrollTop = pan.pageY + pan.centerY - center.y;
    }
    return;
  }
  consumePoint(e);
});
function pointerCenter() {
  const contacts = [...pointers.values()];
  return {
    x: contacts.reduce((sum, p) => sum + p.x, 0) / contacts.length,
    y: contacts.reduce((sum, p) => sum + p.y, 0) / contacts.length,
  };
}
function panOrigin() {
  const center = pointerCenter();
  return {
    center: center.x,
    centerY: center.y,
    scroll: wrap.scrollLeft,
    pageY: content.scrollTop,
  };
}
function consumePoint(e) {
  if (!gesture || gesture.id !== e.pointerId) return;
  const p = point(e),
    old = gesture.last;
  // Once outside the board the stroke is invalid; avoid unbounded off-screen sampling.
  if (!cellAt(p)) {
    gesture.invalid = true;
    gesture.last = p;
    requestPaint();
    return;
  }
  if (gesture.invalid) return;
  const n = Math.max(
    1,
    Math.ceil(Math.max(Math.abs(p.x - old.x), Math.abs(p.y - old.y)) * 8),
  );
  for (let i = 1; i <= n; i++)
    appendCell(
      cellAt({
        x: old.x + ((p.x - old.x) * i) / n,
        y: old.y + ((p.y - old.y) * i) / n,
      }),
    );
  gesture.last = p;
  gesture.moved ||= !same(cellAt(p), gesture.start);
  previewStroke();
}
function release(e, cancel = false) {
  pointers.delete(e.pointerId);
  if (pan) {
    if (!pointers.size) pan = null;
    else if (pointers.size > 1) pan = panOrigin();
    return;
  }
  if (!gesture || gesture.id !== e.pointerId) return;
  if (!cancel) consumePoint(e);
  const g = gesture;
  gesture = null;
  if (!cancel && !g.invalid && cellAt(point(e))) {
    if (!g.moved && tool === 'draw') {
      const c = g.cells[0];
      if (
        selected &&
        !same(selected, c) &&
        Math.abs(selected[0] - c[0]) + Math.abs(selected[1] - c[1]) === 1
      ) {
        const r = applyStroke(level, board.tracks, [selected, c]);
        if (r.ok) {
          commit(r.tracks);
          editingStatus();
        } else {
          audio.play('reject');
          status(r.reason, '这一步没有改变路线。');
        }
      }
      selected = c;
    } else if (preview?.ok) {
      commit(preview.tracks);
      selected = tool === 'draw' ? g.cells.at(-1) : null;
      editingStatus();
    } else {
      audio.play('reject');
      status(preview?.reason || '这段轨道无法放置', '这次操作没有改变路线。');
    }
  } else if (!cancel)
    status('这次划动未铺下轨道', '请沿相邻格移动；移出棋盘后会取消本次铺设。');
  preview = null;
  requestPaint();
}
canvas.addEventListener('pointerup', (e) => release(e));
canvas.addEventListener('pointercancel', (e) => release(e, true));
canvas.addEventListener('lostpointercapture', (e) => release(e, true));
for (const name of ['draw', 'erase'])
  $('tool-' + name).onclick = () => {
    cancelGesture();
    tool = name;
    selected = null;
    editingStatus();
    ui();
    requestPaint();
  };
$('undo').onclick = () => {
  if (mode !== 'editing' || overview) return;
  cancelGesture();
  const previous = board.history.pop();
  if (previous) {
    audio.play('undo');
    board.tracks = previous;
    selected = null;
    errorMarks = [];
    scheduleSave();
    editingStatus();
    ui();
    requestPaint();
  }
};
$('run').onclick = run;
$('edit').onclick = edit;
$('step').onclick = () => {
  if (mode !== 'paused') return;
  mode = 'running';
  advance(STEP - (elapsed % STEP));
  if (mode === 'running') mode = 'paused';
  ui();
  requestPaint();
};
function revealHint() {
  $('hint-panel').hidden = false;
  const index = Math.min(hintIndex++, level.hints.length - 1);
  $('hint-title').textContent =
    `旅途提示 · ${index + 1} / ${level.hints.length}`;
  $('hint-text').textContent = level.hints[index];
  $('hint-more').hidden = index === level.hints.length - 1;
  requestAnimationFrame(() =>
    $('hint-panel').scrollIntoView({ block: 'nearest' }),
  );
}
$('hint').onclick = revealHint;
$('hint-more').onclick = revealHint;
$('hint-close').onclick = () => {
  $('hint-panel').hidden = true;
};
function levelList() {
  const list = $('level-list');
  list.replaceChildren();
  for (const chapter of CHAPTERS) {
    const levels = LEVELS.filter((l) => l.chapter === chapter.id);
    const count = levels.filter((l) =>
      save.data.completed.includes(l.id),
    ).length;
    const section = document.createElement('section');
    section.className = 'chapter-card';
    const header = document.createElement('header');
    const title = document.createElement('h3');
    title.textContent = `${chapter.id} · ${chapter.title}`;
    const progress = document.createElement('span');
    progress.textContent = count === 4 ? '已留印章' : `${count} / 4 归队`;
    header.append(title, progress);
    section.append(header);
    const description = document.createElement('p');
    description.textContent = chapter.description;
    section.append(description);
    const grid = document.createElement('div');
    grid.className = 'chapter-levels';
    for (const l of levels) {
      const b = document.createElement('button'),
        number = document.createElement('span'),
        label = document.createElement('small');
      const done = save.data.completed.includes(l.id);
      number.textContent = done ? '✓' : String(l.id).padStart(2, '0');
      label.textContent = l.title;
      b.classList.toggle('done', done);
      b.append(number, label);
      b.setAttribute(
        'aria-label',
        `第${l.id}关 ${l.title}${done ? ' 已完成' : ''}`,
      );
      b.setAttribute('aria-current', l.id === level.id ? 'true' : 'false');
      b.onclick = () => {
        $('level-dialog').close();
        startGame(l);
      };
      grid.append(b);
    }
    section.append(grid);
    list.append(section);
  }
}
function showDialog(id) {
  pause();
  if (id === 'level-dialog') levelList();
  if (id === 'settings-dialog') {
    $('restart').hidden = screen !== 'game';
    $('restart-confirm').hidden = true;
    applyPreferences();
  }
  $(id).showModal();
}
for (const [name, id] of [
  ['levels', 'level'],
  ['rules', 'rules'],
  ['settings', 'settings'],
]) {
  $(name + '-open').onclick = () => showDialog(id + '-dialog');
  $(id + '-close').onclick = () => $(id + '-dialog').close();
}
$('exit').onclick = (e) => {
  e.preventDefault();
  showDialog('level-dialog');
};
$('victory-levels').onclick = showHome;
$('next').onclick = () => {
  const next = LEVELS[LEVELS.indexOf(level) + 1];
  if (next) startGame(next);
  else showDialog('level-dialog');
};
$('replay').onclick = edit;
$('restart').onclick = () => {
  repairMode = false;
  $('restart-confirm').querySelector('p').textContent =
    '清除本关路线，重新开始？';
  $('restart-confirm').hidden = false;
};
$('restart-no').onclick = () => {
  $('restart-confirm').hidden = true;
};
$('restart-yes').onclick = () => {
  if (repairMode) {
    save.repair();
    saveNow();
  } else {
    board.tracks = initialTracks(level);
    board.history = [];
    load(level);
  }
  $('restart-confirm').hidden = true;
  $('settings-dialog').close();
};
$('save-repair').onclick = () => {
  repairMode = true;
  showDialog('settings-dialog');
  $('restart-confirm').hidden = false;
  $('restart-confirm').querySelector('p').textContent =
    '用当前试玩进度替换无法读取的旧存档？旧内容将被覆盖。';
};
window.addEventListener('blur', () => {
  pause();
  audio.suspend();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    audio.suspend();
    saveNow();
  }
});
window.addEventListener('pagehide', () => {
  saveNow();
  audio.suspend();
});
window.addEventListener('resize', () => {
  if (!board) return;
  cancelGesture();
  resize();
  ui();
});
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || screen !== 'game') return;
  if (e.key === 'Escape') pause();
  if (e.key === 'f') {
    if (document.fullscreenElement) document.exitFullscreen();
    else
      $('game')
        .requestFullscreen?.()
        .catch(() => {});
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
    e.preventDefault();
    $('undo').click();
  }
});
window.render_game_to_text = () =>
  JSON.stringify({
    coordinates: 'top-left; x right, y down; one move per 550 ms',
    screen,
    overview,
    preferences: preferences.data,
    audio: audio.status,
    level: level.id,
    total: LEVELS.length,
    mode,
    tool,
    ships: level.ships,
    order: level.order,
    exit: level.exit,
    blocks: level.blocks,
    fixed: level.fixed,
    junctions: level.junctions,
    budget: level.budget,
    tracks: board.tracks,
    history: board.history.length,
    completed: save.data.completed,
    frame: currentFrame(),
    error: mode === 'failure' ? result.error : null,
    gesture: gesture?.cells || null,
    layout,
    canvasRect: canvas.getBoundingClientRect().toJSON(),
    contentRect: content.getBoundingClientRect().toJSON(),
    contentScroll: content.scrollTop,
    saveIssue: save.issue,
  });
window.advanceTime = (ms) => {
  advance(ms);
  lastTime = 0;
  paint();
};

function resumeLevel() {
  if (!hasRouteProgress()) return LEVELS[0];
  return save.data.completed.includes(level.id)
    ? LEVELS.find((l) => !save.data.completed.includes(l.id)) || level
    : level;
}
function hasRouteProgress() {
  return (
    save.data.completed.length > 0 ||
    Object.values(save.data.boards).some((b) => b.history.length > 0)
  );
}
function startGame(next) {
  screen = 'game';
  $('home').hidden = true;
  $('game').hidden = false;
  load(next);
  $('game').classList.remove('entering');
  requestAnimationFrame(() => $('game').classList.add('entering'));
  scrollTo(0, 0);
}
function paintHarbor() {
  const harbor = $('harbor'),
    hctx = harbor.getContext('2d');
  hctx.setTransform(2, 0, 0, 2, 0, 0);
  drawHarbor(hctx, {
    width: 340,
    height: 260,
    completed: save.data.completed.length,
    total: LEVELS.length,
  });
}
function showHome() {
  pause();
  screen = 'home';
  $('game').hidden = true;
  $('home').hidden = false;
  const done = save.data.completed.length,
    started = hasRouteProgress();
  const resume = resumeLevel();
  $('home-chapter').textContent =
    done === LEVELS.length
      ? '旅程已经留下星光'
      : `第 ${resume.chapter} 站 · ${resume.chapterTitle}`;
  $('home-summary').textContent =
    done === LEVELS.length
      ? '伙伴们，都找到了一起出发的路。'
      : started
        ? `下一趟，${resume.title}。`
        : '第一盏引航灯，等你点亮。';
  $('home-continue').textContent =
    done === LEVELS.length
      ? '回看这趟旅程'
      : started
        ? `继续第 ${resume.id} 关`
        : '开始第一趟航行';
  $('home-progress').textContent = `已完成 ${done} / ${LEVELS.length} 趟编队`;
  const stamps = $('home-stamps');
  stamps.replaceChildren();
  for (const chapter of CHAPTERS) {
    const badge = document.createElement('span');
    const earned = LEVELS.filter((l) => l.chapter === chapter.id).every((l) =>
      save.data.completed.includes(l.id),
    );
    badge.textContent = String(chapter.id);
    badge.className = earned ? 'earned' : '';
    badge.title = `${chapter.title} · ${earned ? '已完成' : '未完成'}`;
    stamps.append(badge);
  }
  paintHarbor();
  saveNow();
  scrollTo(0, 0);
}
function updateCoach() {
  const generic = ['沿相邻格划动铺轨', '划过要拆除的轨道'].includes(
    $('status').textContent,
  );
  const visible =
    level.id === 1 &&
    !preferences.data.introSeen &&
    mode === 'editing' &&
    generic;
  $('coach').hidden = !visible;
  $('status').parentElement.hidden = visible;
  if (!visible) return;
  const changed = !equal(board.tracks, initialTracks(level));
  const exitConnected = !!board.tracks[`${level.exit.x},${level.exit.y}`];
  $('coach-step').textContent = exitConnected
    ? '最后，验证你的想法'
    : changed
      ? '现在，试着接到出口'
      : '第一趟航行 · 从短轨开始';
  $('coach-text').textContent = exitConnected
    ? '点「试运行」让伙伴出发。接错了可以回来改。'
    : changed
      ? '绕过货箱，接向标着「出口」的格子。路径由你决定。'
      : '从小艇旁的短轨往相邻格划动，松手铺下一笔。';
}
function coachCells() {
  if (level.id !== 1 || preferences.data.introSeen || mode !== 'editing')
    return [];
  return equal(board.tracks, initialTracks(level))
    ? [[1, 2]]
    : [[level.exit.x, level.exit.y]];
}
function presentVictory() {
  const chapter = CHAPTERS.find((c) => c.id === level.chapter);
  const chapterDone = LEVELS.filter((l) => l.chapter === level.chapter).every(
    (l) => save.data.completed.includes(l.id),
  );
  const allDone = save.data.completed.length === LEVELS.length;
  $('victory-seal').textContent = allDone
    ? '六站同行'
    : chapterDone
      ? '航站留印'
      : '顺利归队';
  $('victory-title').textContent = allDone
    ? '这一趟，大家都到齐了'
    : chapterDone
      ? `${chapter.title} · 完成`
      : '伙伴们归队啦！';
  const names = level.order
    .map((id) => level.ships.find((s) => s.id === id).name)
    .join('、');
  $('victory-detail').textContent = `${names}沿着你铺的路，按约定次序会合了。`;
  $('victory-chapter').textContent = chapterDone
    ? '这站的印章已留在手帐。可以继续，也可以在这里歇一会。'
    : `${level.lesson}`;
}
function failureDetail() {
  const prefix = `第 ${result.error.tick} 拍停靠。`;
  if (result.error.code === 'order') {
    const id = level.order[result.arrivals.length],
      number = level.ships.findIndex((s) => s.id === id) + 1;
    return `${prefix}现在应该先让 ${number} 号艇归队。路线保留着，可以回去调整。`;
  }
  if (result.error.code === 'collision')
    return `${prefix}小艇在标记处同时碰面了。虚线是它们原本要走的那一步。`;
  return `${prefix}查看标记处的接口和箭头，再点「改路线」。`;
}
function applyPreferences() {
  const options = preferences.data;
  document.body.classList.toggle('reduced-motion', options.reducedMotion);
  audio.setOptions(options);
  for (const [id, key] of [
    ['sound', 'sound'],
    ['music', 'music'],
    ['motion', 'reducedMotion'],
  ]) {
    $('setting-' + id).setAttribute('aria-pressed', options[key]);
    $('setting-' + id).textContent = options[key] ? '开' : '关';
  }
  $('preferences-status').textContent = preferences.issue;
  requestPaint();
}
for (const [id, key] of [
  ['sound', 'sound'],
  ['music', 'music'],
  ['motion', 'reducedMotion'],
])
  $('setting-' + id).onclick = () => {
    preferences.set(key, !preferences.data[key]);
    applyPreferences();
  };
// Unlock from direct interaction; coming back to a tab alone never starts music.
function activateAudio() {
  audio.resume();
  void audio.unlock();
}
document.addEventListener('pointerdown', activateAudio, { passive: true });
document.addEventListener('keydown', activateAudio);
$('home-continue').onclick = () => {
  if (save.data.completed.length === LEVELS.length) showDialog('level-dialog');
  else startGame(resumeLevel());
};
$('home-chapters').onclick = () => showDialog('level-dialog');
$('home-settings').onclick = () => showDialog('settings-dialog');
$('home-rules').onclick = () => showDialog('rules-dialog');
$('book-home').onclick = () => {
  $('level-dialog').close();
  showHome();
};
$('rules-done').onclick = () => $('rules-dialog').close();
$('coach-close').onclick = () => {
  preferences.set('introSeen', true);
  updateCoach();
  requestPaint();
};
$('view-toggle').onclick = () => {
  cancelGesture();
  overview = !overview;
  resize();
  ui();
};
canvas.addEventListener('pointerleave', () => {
  hoverCell = null;
  requestPaint();
});
// Roving keyboard cursor shares exactly the same editing API and history as pointer input.
canvas.addEventListener('keydown', (e) => {
  if (mode !== 'editing' || overview) return;
  const moves = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  if (moves[e.key]) {
    e.preventDefault();
    const [dx, dy] = moves[e.key];
    const p = hoverCell || selected || [level.ships[0].x, level.ships[0].y];
    hoverCell = [
      Math.max(0, Math.min(level.w - 1, p[0] + dx)),
      Math.max(0, Math.min(level.h - 1, p[1] + dy)),
    ];
    requestPaint();
  }
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    const c = hoverCell || [level.ships[0].x, level.ships[0].y];
    const cells = tool === 'erase' ? [c] : selected ? [selected, c] : [c];
    const edit = applyStroke(level, board.tracks, cells, {
      erase: tool === 'erase',
    });
    if (edit.ok) {
      commit(edit.tracks);
      selected = tool === 'draw' ? c : null;
      editingStatus();
    } else status(edit.reason, '选择相邻格连接，或重新点选起点。');
    requestPaint();
  }
});

await loadArt();
applyPreferences();
load(level);
if (query.has('level')) startGame(level);
else showHome();
if (query.has('chapters')) showDialog('level-dialog');
new ResizeObserver(() => {
  if (board && screen === 'game' && overview) resize();
}).observe(content);
document.fonts.ready.then(() => {
  if (screen === 'game') resize();
  requestPaint();
  paintHarbor();
});
