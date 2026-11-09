const {drawSignalBoard} = require('./dist/phase-one/slice-view.js');
const {SIGNAL_LEVELS} = require('./dist/phase-one/signal-levels.js');

const ink = '#593c27';
const cream = '#f3e0ba';
const HEIGHT = 498;
const layout = Object.freeze({paper: {x: 20, y: 82, w: 280, h: 254}, unit: 16, dots: .65, glyphScale: .76,
  tray: {x: 20, y: 339, w: 280, h: 64}});
const LEVELS = new Map(SIGNAL_LEVELS.map(level => [level.id, level]));
const LETTERS = [
  ['第一道缝', '守望台来信', '两枚相同的印记在纸边相遇。', '失散的讯号已接上，守望台亮起灯。'],
  ['旋转读信', '转角来信', '沿着转弯的讯号，我们收到了回音。', '下一座灯塔已为你照亮。'],
  ['七张成组', '星港来信', '两段航线终于连成一线。', '灯塔已经点亮，欢迎靠岸。'],
  ['分支的选择', '群星来信', '支线都找到了归处。', '这封星讯已经送达，星灯为你保留。'],
  ['相同第一格', '双面来信', '第一枚印记相同，第二枚却不是。', '再看一眼第二枚，路就清楚了。'],
  ['留在手里的两张', '余量来信', '两张留在手里，也是一种选择。', '九张之中，七张上路。'],
  ['一条长链', '长线来信', '一环扣一环，末端也留了位置。', '长线那头，灯已经亮了。'],
  ['双枝争边', '双枝来信', '两条枝都够得着同一处边。', '先接哪一支，决定了后面留谁。'],
  ['桥接两组', '合流来信', '两段航线，隔着一段空白的夜。', '桥接卡落下，两边同时认出了你。'],
  ['三格不是好缝', '贴边来信', '贴得再近也不是接缝。', '恰好两格，才是真正的相遇。'],
  ['交叉的余边', '交叉来信', '同一处中心，牵着好几条边。', '一端先定，另一端才有位置。'],
  ['近似替身', '替身来信', '两个几乎一样的替身。', '差的不是脸，是后面那张卡。'],
  ['意外的侧缝', '侧缝来信', '接对了目标，却碰到了旁人。', '多出来的那条旁接也要算清。'],
  ['闭环还是树', '环与树来信', '围成环，或者长成树。', '两种收信方式，都算数。'],
  ['换掉中枢', '换位来信', '中枢换人，路也换了。', '拆开再装上，未必更差。'],
  ['两头同时延长', '两端来信', '两头都想要同一张卡。', '一头让出，另一头才有信。'],
  ['接得上却走不远', '尽头来信', '接上了，却走不远。', '退回一步，路才重新打开。'],
  ['分组合流', '双群来信', '两群之间，桥也压到了旁人。', '让开那一处，两边才真的合流。'],
  ['稀有符号', '稀有印记来信', '最少的印记，只有一种配法。', '把它留给唯一认得它的地方。'],
  ['对称陷阱', '倒影来信', '同样的格子，反过来的顺序。', '转向不等于翻面，看清左右。'],
  ['三路合流', '三路来信', '三条路从同一张卡分出。', '每一路都要避开多余的触碰。'],
  ['星讯终章', '终章来信', '两种拓扑，同一套牌。', '织到这里，星讯已经全部送达。'],
];

function rounded(c, x, y, w, h, radius) {
  c.beginPath();
  c.moveTo(x + radius, y);
  c.arcTo(x + w, y, x + w, y + h, radius);
  c.arcTo(x + w, y + h, x, y + h, radius);
  c.arcTo(x, y + h, x, y, radius);
  c.arcTo(x, y, x + w, y, radius);
  c.closePath();
}

function label(c, value, x, y, {size = 14, color = ink, width = 280, align = 'center'} = {}) {
  c.font = `${size}px serif`;
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  let copy = String(value), shortened = false;
  while (copy && c.measureText(copy + (shortened ? '…' : '')).width > width) {
    copy = copy.slice(0, -1);
    shortened = true;
  }
  if (shortened) copy += '…';
  const metrics = c.measureText(copy);
  const offset = metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent;
  c.fillStyle = color;
  c.fillText(copy, x, y + (Number.isFinite(offset) ? offset / 2 : size * .33));
}

function lines(c, value, width, size) {
  c.font = `${size}px serif`;
  let row = '';
  const result = [];
  for (const char of value) {
    if (row && c.measureText(row + char).width > width) { result.push(row); row = ''; }
    row += char;
  }
  if (row) result.push(row);
  return result;
}

function pane(c, assets, x, y, w, h, {dark = false, alpha = 1, accent = false} = {}) {
  c.save();
  c.globalAlpha = alpha;
  rounded(c, x, y, w, h, 9);
  c.fillStyle = dark ? '#795338' : accent ? '#e2b477' : cream;
  c.fill();
  c.save();
  c.clip();
  const paper = assets.get('paper');
  if (paper) {
    c.globalAlpha *= dark ? .14 : .45;
    c.drawImage(paper, x, y, w, h);
  }
  c.restore();
  c.strokeStyle = dark ? '#c8a16c' : '#977248';
  c.lineWidth = 1;
  c.stroke();
  c.restore();
}

function readProblem(game, state) {
  const report = state.report;
  if (!report || report.ok) return null;
  const feedback = game.rules.readFeedback(report);
  if (report.count !== 7) return {copy: feedback.message};
  const edge = report.bad.find(item => item.contacts.length !== 2) ?? report.bad[0];
  if (edge) return {copy: feedback.message, point: feedback.contacts[0]};
  const groups = [];
  const remaining = new Set(Object.keys(state.poses).sort());
  for (const id of remaining) {
    remaining.delete(id);
    const group = [id];
    for (const member of group) for (const e of report.edges) {
      if (!e.ok) continue;
      const other = e.a === member ? e.b : e.b === member ? e.a : null;
      if (remaining.delete(other)) group.push(other);
    }
    groups.push(group.sort());
  }
  groups.sort((a, b) => b.length - a.length || a[0].localeCompare(b[0]));
  return {copy: `还有${groups.length}组，分别有${groups.map(group => group.length).join('、')}张。`, groups};
}

function render(c, frame, journey, ui, assets, enterable) {
  const {width, height, scale, x, y, ratio} = frame;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.fillStyle = '#294a4b';
  c.fillRect(0, 0, width, height);
  const sky = assets.get('sky');
  if (sky?.width && sky.height) {
    const crop = Math.max(width / sky.width, height / sky.height);
    c.drawImage(sky, (width - sky.width * crop) / 2, (height - sky.height * crop) / 2, sky.width * crop, sky.height * crop);
  }
  c.setTransform(scale * ratio, 0, 0, scale * ratio, x * ratio, y * ratio);

  const hits = [];
  let board;
  const key = (id, copy, x, y, w, h, {accent, dark, disabled, hitOnly, size} = {}) => {
    if (!hitOnly) pane(c, assets, x, y + 2, w, h - 4, {dark, accent});
    c.save();
    if (disabled) c.globalAlpha = .55;
    label(c, copy, x + w / 2, y + h / 2, {size, width: w - 8, color: dark || hitOnly ? '#fff0ce' : ink});
    c.restore();
    if (!disabled) hits.push({id, x, y, w, h});
  };
  const data = journey.data;
  const issue = journey.saveIssue;
  const game = journey.currentGame;
  const session = journey.session;
  const levelIndex = game ? Number(game.id.slice(-2)) - 1 : 0;
  const pending = data.pendingResult;
  const route = journey.view === 'route';
  const warning = journey.warning;

  if (route) {
    pane(c, assets, 20, 32, 280, 426);
    label(c, '星讯编织台', 160, 67, {size: 24});
    label(c, 'S01–S22 微信实机试玩', 160, 95, {size: 13});
    // Twenty-two levels do not fit one screen, so the route list paginates.
    const perPage = 4;
    const pages = Math.max(1, Math.ceil(data.ids.length / perPage));
    const page = Math.max(0, Math.min(ui.routePage ?? 0, pages - 1));
    data.ids.slice(page * perPage, page * perPage + perPage).forEach((id, i) => {
      const level = LEVELS.get(id);
      const status = data.cleared[id] ? '回看' : data.sessions[id] ? '续局' : enterable(id) ? '开始' : '待开启';
      const name = level ? `${level.localId}  ${level.title}` : id;
      key(id, `${name} · ${status}`, 36, 119 + 64 * i, 248, 52, {accent: enterable(id) && !data.cleared[id], disabled: !enterable(id)});
    });
    label(c, warning || '九选七 · 找到两对相同的图案', 160, 393, {size: 13, width: 245});
    if (pages > 1) {
      key('route-previous', '‹', 24, 404, 30, 40, {hitOnly: true, size: 22, disabled: page === 0});
      label(c, `${page + 1}/${pages}`, 160, 430, {size: 12});
      key('route-next', '›', 266, 404, 30, 40, {hitOnly: true, size: 22, disabled: page >= pages - 1});
    }
    return {hits};
  }

  pane(c, assets, 20, 0, 280, 44);
  label(c, `${game.level.localId}  ${game.level.title}`, 146, 22, {size: 17, width: 176});
  key('menu', '菜单', 244, 0, 56, 44, {disabled: !!pending});
  const problem = readProblem(game, session.state);
  const count = Object.keys(session.state.poses).length;
  const guide = ui.hint ? null : ui.guide;
  const feedback = ui.feedback?.copy;
  const locator = problem?.point || problem?.groups;
  const subtitle = warning && !issue ? '保存尚未确认，可在菜单重试。'
    : feedback || problem?.copy || guide?.copy || '每条接缝，两对图案分别相同。';
  pane(c, assets, 20, 45, 280, 34);
  const canCloseGuide = !!guide && !feedback && !problem && !warning;
  const split = locator || canCloseGuide;
  label(c, subtitle, 32, 62, {align: 'left', size: 13, width: split ? 192 : 256});
  if (locator) key('locate', '定位', 238, 38, 60, 44);
  else if (canCloseGuide) key('guide-close', '×', 254, 44, 46, 34, {size: 22});

  const camera = session.state.camera;
  const displayed = ui.pan ? {...session, state: {...session.state, camera: {x: camera.x + ui.pan.dx, y: camera.y + ui.pan.dy}}} : session;
  board = drawSignalBoard(c, {game, session: displayed, assets, layout, ui: {
    selected: ui.selected, signalStep: ui.step, signalPreview: ui.preview, guide: guide ?? {id: ui.feedback?.id}, guideContacts: ui.feedback?.contacts,
    groups: problem?.groups, focusGroup: ui.focusGroup,
  }});
  const target = ui.step?.preview ?? guide?.preview;
  if (target && board.hintDirection) {
    label(c, `落位在${board.hintDirection}方，拖空白移纸`, 160, 322, {size: 12});
  } else if (problem?.groups || problem?.point) {
    const points = problem.groups
      ? problem.groups.map((group, i) => ({...session.state.poses[group[0]], label: String(i + 1)}))
      : [{x: (problem.point.a.x + problem.point.b.x) / 2, y: (problem.point.a.y + problem.point.b.y) / 2, label: '缝'}];
    for (const point of points) {
      const x = layout.paper.x + (point.x + .5 - displayed.state.camera.x) * layout.unit;
      const y = layout.paper.y + (point.y + .5 - displayed.state.camera.y) * layout.unit;
      const cx = Math.max(35, Math.min(285, x)), cy = Math.max(94, Math.min(324, y));
      const arrow = x < 20 ? '←' : x >= 300 ? '→' : y < 82 ? '↑' : y >= 336 ? '↓' : '';
      if (arrow) { pane(c, assets, cx - 13, cy - 9, 26, 18); label(c, point.label + arrow, cx, cy, {size: 10, width: 24}); }
    }
  }
  pane(c, assets, 74, 403, 172, 17);
  label(c, `${count}/7 已摆 · 待选 ${9 - count} 张${board.page.pageCount > 1 ? ` · ${board.page.page + 1}/${board.page.pageCount} 页` : ''}`, 160, 411.5, {size: 12});
  if (board.page.pageCount > 1) {
    key('previous', '‹', 21, 344, 26, 54, {hitOnly: true, size: 23, disabled: !board.page.page});
    key('next', '›', 273, 344, 26, 54, {hitOnly: true, size: 23, disabled: board.page.page >= board.page.pageCount - 1});
  }
  pane(c, assets, 20, 422, 280, 76, {dark: true});
  key('rotate', '↻ 转向', 26, 422, 84, 37, {accent: guide?.node === 'turn', disabled: !ui.selected});
  key('undo', '撤销', 118, 422, 84, 37, {disabled: !session.moves});
  key('hint', '✧ 提示', 210, 422, 84, 37);
  key('read', '译读星讯', 47, 459, 226, 39, {accent: count === 7});

  if (ui.hint) {
    const slide = ui.hintProgress;
    c.save();
    c.translate(0, -80 * (1 - slide));
    pane(c, assets, 20, 0, 280, 79, {alpha: .9});
    const phase = ui.hint === 'observe' ? '观察 1/3' : ui.hint === 'relation' ? '关系 2/3' : '具体一步 3/3';
    const offer = ui.offer?.status === 'relation' && data.cleared[game.id] ? 'cleared' : ui.offer?.status;
    const more = ui.hint === 'observe' ? '再给一点'
      : ui.hint === 'relation' && ({available: '下一步免费', replay: '回看指引', timeout: '再试一次', 'save-failed': '重试'})[offer];
    const copy = ui.hint === 'observe' ? '看看纸卡上还空着的边。' : ui.hint === 'step' ? ui.step.text
      : ({
        read: '七张已接好，现在可以译读。',
        done: '这一步已完成，继续比对两对图案。',
        eligible: '正在核对下一步。',
        timeout: '核对超时。先比对两对图案。',
        used: '已领取的指引不适用于当前排布。继续比对两对图案。',
        'save-failed': '指引暂未保存，可以再试一次。',
      })[offer]
        ?? (problem?.groups ? game.level.hints.relation : '同一条缝的两对图案都要相同。');
    const note = offer === 'cleared' ? ' · 本关已通关' : ui.offer?.notify ? ' · 有一步指引可查看' : '';
    label(c, phase + note, 32, 20, {align: 'left', size: 11, width: more ? 115 : 204});
    const rows = lines(c, copy, more ? 112 : 202, 13);
    rows.slice(0, 2).forEach((row, i) => label(c, i === 1 && rows.length > 2 ? row + '…' : row, 32, 44 + i * 20, {align: 'left', size: 13, width: more ? 112 : 202}));
    hits.splice(0, hits.findIndex(item => item.y >= 90) < 0 ? hits.length : hits.findIndex(item => item.y >= 90));
    if (slide === 1) {
      if (more) key('hint-more', more, 156, 25, 76, 44, {accent: true, size: 12});
      // Main action ends at 232. The close hitbox begins at 248.
      label(c, '×', 274, 26, {size: 24});
      hits.push({id: 'hint-close', x: 248, y: 0, w: 52, h: 52});
    }
    c.restore();
  }

  if (ui.panel || pending || issue) {
    hits.length = 0;
    c.fillStyle = '#241a16a6';
    c.fillRect(0, 0, 320, HEIGHT);
    if (issue) {
      pane(c, assets, 27, 143, 266, 223);
      label(c, '保存尚未确认', 160, 176, {size: 20});
      const description = {reset: '可以重试重玩，或恢复上次保存。', exit: '当前摆卡仍在，可以接着解题。', result: '译读已通过，请重试保存来信。', acknowledge: '来信仍在，请重试返回。'}[issue.kind];
      label(c, description, 160, 212, {size: 13, width: 232});
      key('retry', '重试保存', 51, 232, 218, 46, {accent: true});
      if (issue.kind === 'exit') key('keep-playing', '继续解题', 51, 290, 218, 46);
      if (issue.kind === 'reset') key('restore-reset', '恢复上次保存', 51, 290, 218, 46);
    } else if (pending) {
      pane(c, assets, 27, 114, 266, 271);
      label(c, '✧ 译读完成', 160, 148, {size: 16});
      label(c, LETTERS[levelIndex][1], 160, 193, {size: 24});
      label(c, LETTERS[levelIndex][2], 160, 229, {size: 14});
      label(c, LETTERS[levelIndex][3], 160, 251, {size: 14});
      label(c, pending.independent ? '独立完成 · 七张星讯已保存' : '使用过指引 · 七张星讯已保存', 160, 285, {size: 12});
      key('result-exit', '收好来信，返回选关', 45, 316, 230, 48, {accent: true});
    } else if (ui.panel === 'reset') {
      pane(c, assets, 27, 142, 266, 224);
      label(c, '从头再织这一关？', 160, 176, {size: 19});
      label(c, '本局摆卡将清空，提示记录保留。', 160, 211, {size: 13});
      key('reset-confirm', '确认重玩', 51, 232, 218, 46, {accent: true});
      key('back-menu', '取消', 51, 290, 218, 46);
    } else if (ui.panel === 'rules') {
      pane(c, assets, 27, 108, 266, 311);
      label(c, '玩法说明', 160, 142, {size: 20});
      ['从九张纸卡中选七张。', '每条接缝恰好两格，两对图案相同。', '七张接成一组后，点「译读星讯」。', '拖卡片摆放，拖空白移动纸面。', '卡片可以转向，也可以拖回待选区。'].forEach((row, i) => label(c, row, 160, 178 + 28 * i, {size: 13}));
      key('back-menu', '返回菜单', 51, 346, 218, 46, {accent: true});
    } else {
      pane(c, assets, 27, 85, 266, 390);
      label(c, '暂停解题', 160, 122, {size: 20});
      key('continue', '继续解题', 51, 144, 218, 48, {accent: true});
      key('rules', '玩法说明', 51, 197, 218, 48);
      key('focus', locator ? '定位问题' : '找回纸卡', 51, 250, 218, 48);
      key(warning ? 'retry' : 'reset', warning ? '重试保存' : '重玩本关', 51, 303, 218, 48);
      key('exit', '保存并返回选关', 51, 405, 218, 48);
    }
    return {hits};
  }
  return {hits, board};
}

module.exports = {render, readProblem, HEIGHT};
