const {drawSignalBoard} = require('./dist/phase-one/slice-view.js');
const {SIGNAL_LEVELS, SIGNAL_HINTS} = require('./dist/phase-one/signal-levels.js');
const {signalGroups} = require('./dist/fusion-lab/signal-rules.js');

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
    if (char === '\n') { result.push(row); row = ''; continue; }
    if (row && (Array.from(row).length >= 15 || c.measureText(row + char).width > width)) {
      result.push(row);
      row = '';
    }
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
  if (report.count !== 7) return {copy:feedback.message};
  if (report.bad.length) return {copy:feedback.message, point:feedback.contacts[0]};
  return {copy:feedback.message,groups:signalGroups(report,Object.keys(state.poses))};
}

function selectHint(game, state, phase, problem = readProblem(game,state)) {
  const report = game.rules.inspect(state);
  if (report.ok) return {copy:'已经接好了\n点「译读星讯」',ready:true};
  if (problem) return problem;

  const {initialPoses,localId} = game.level;
  const hints = SIGNAL_HINTS[localId];
  const {poses} = state;
  const good = report.edges.filter(edge=>edge.ok);
  const degree = id=>good.filter(edge=>edge.a===id || edge.b===id).length;
  const groups = hints.mode === 'groups' ? signalGroups(report,Object.keys(poses)) : [];
  const presetMatches = id=>{
    const actual=poses[id], initial=initialPoses[id];
    return actual && actual.x===initial.x && actual.y===initial.y && actual.r===initial.r;
  };
  const chain = report.connected && !report.bad.length && report.count > 1 &&
    good.length === report.count-1 && Object.keys(poses).every(id=>degree(id)<=2);
  const applicable = (hints.mode!=='chain' || chain) &&
    (hints.mode!=='groups' || groups.length>=2) &&
    (hints.mode!=='seams' || good.length>0) &&
    (!hints.preset || hints.preset.every(presetMatches)) &&
    (!hints.tray || hints.tray.every(id=>!poses[id])) &&
    (!hints.placed || hints.placed.every(id=>poses[id])) &&
    (!hints.branch || degree(hints.branch)>=3) &&
    (!hints.seam || good.some(({a,b})=>a===hints.seam[0] && b===hints.seam[1]));
  if (applicable) {
    const card = hints.target ?? (hints.mode==='chain' ? Object.keys(poses).findLast(id=>degree(id)===1)
      : hints.mode==='groups' ? groups.at(-1)[0] : undefined);
    return {copy:hints[phase].replace('{n}',groups.length),card,tray:hints.tray};
  }
  if (localId==='S03') return {copy:phase==='observe' ? '先接一张，对齐两对图案' : '新接缝要对上两对图案'};
  if (report.count>7) return {copy:'收回多出的纸卡'};
  if (!report.count) return {copy:'先拖一张纸卡到纸面'};
  if (report.bad.length) return {copy:'看看纸卡相贴的两格'};
  return {copy:phase==='observe' ? '找纸卡还能接的边' : '选张卡，对上两对图案'};
}

function saveNotice({kind,status}) {
  if (status === 'protected') return ['存档已变化', '原记录仍在'];
  if (kind === 'acknowledge') return ['来信已存好', '返回还没确认'];
  const unknown = status === 'unknown';
  switch (kind) {
    case 'exit': return unknown ? ['保存尚未确认', '重试不会清空排布'] : ['这次排布还没存好', '重试后再返回'];
    case 'reset': return unknown ? ['重玩尚未确认', '可重试或恢复旧局'] : ['新局还没存好', '上次排布仍在'];
    case 'restore-reset': return unknown ? ['恢复尚未确认', '重试仍会恢复旧局'] : ['旧局还没存好', '重试继续恢复'];
    case 'result': return unknown ? ['来信保存未确认', '请重试，先别退出'] : ['来信还没存好', '存好后可返回'];
    case 'hint': return unknown ? ['指引保存未确认', '核对后可回看同一步'] : ['指引还没存好', '可重试或继续玩'];
    default: return unknown ? ['保存尚未确认'] : ['这次排布还没存好'];
  }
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
  const issue = journey.saveIssue ?? (journey.saveStatus ? {kind:'board',status:journey.saveStatus} : null);
  const retryable = issue && issue.status !== 'protected';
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
      const y=119+64*i;
      key(id, '', 36, y, 248, 52, {accent:enterable(id) && !data.cleared[id],disabled:!enterable(id)});
      label(c,name,50,y+26,{align:'left',width:166});
      label(c,status,252,y+26,{size:12,width:52});
    });
    label(c, issue?.status === 'protected' ? '原存档仍在，暂不能打开' : warning || '九选七 · 找到两对相同的图案', 160, 393, {size: 13, width: 245});
    if (pages > 1) {
      key('route-previous', '‹', 24, 404, 30, 40, {hitOnly: true, size: 22, disabled: page === 0});
      label(c, `${page + 1}/${pages}`, 160, 430, {size: 12});
      key('route-next', '›', 266, 404, 30, 40, {hitOnly: true, size: 22, disabled: page >= pages - 1});
    }
    return {hits};
  }

  const notice = issue ? saveNotice(issue) : [];
  const showNotice = (x, y, width) => notice.forEach((row, index) =>
    label(c, row, x, y + index * 19, {size: 13, width}));
  if (pending) {
    pane(c, assets, 27, 107, 266, 299);
    label(c, '✧ 译读完成', 160, 145, {size: 16});
    label(c, LETTERS[levelIndex][1], 160, 188, {size: 24});
    label(c, LETTERS[levelIndex][2], 160, 223, {size: 14});
    label(c, LETTERS[levelIndex][3], 160, 245, {size: 14});
    label(c, pending.independent ? '独立完成' : '使用过指引', 160, 271, {size: 12});
    if (issue) {
      showNotice(160, 300, 230);
      if (retryable) key('retry', '重试', 45, 341, 230, 46, {accent:true});
    } else {
      label(c, '来信已存好', 160, 300, {size:13});
      key('result-exit', '返回选关', 45, 341, 230, 46, {accent:true});
    }
    return {hits};
  }

  pane(c, assets, 20, 0, 280, 44);
  label(c, `${game.level.localId}  ${game.level.title}`, 146, 22, {size: 17, width: 176});
  key('menu', '菜单', 244, 0, 56, 44, {disabled: !!pending});
  const problem = readProblem(game, session.state);
  const count = Object.keys(session.state.poses).length;
  const hint = ui.hint && !issue ? selectHint(game,session.state,ui.hint==='observe' ? 'observe' : 'relation',problem) : null;
  const step = hint?.ready ? null : ui.step;
  const guide = ui.hint ? null : ui.guide;
  const feedback = ui.feedback?.copy;
  const locator = problem?.point || problem?.groups;
  const subtitle = feedback || problem?.copy || guide?.copy ||
    (count === 7 ? '七张齐了，点「译读星讯」' : '每条接缝要对齐两对图案');
  pane(c, assets, 20, 45, 280, 34);
  const canCloseGuide = !!guide && !feedback && !problem && !warning;
  const split = locator || canCloseGuide;
  const subtitles = lines(c,subtitle,split ? 192 : 256,13);
  subtitles.forEach((row,index) => label(c,row,32,subtitles.length === 1 ? 62 : 54+index*16,
    {align:'left',size:13,width:split ? 192 : 256}));
  if (locator) key('locate', '定位', 238, 38, 60, 44);
  else if (canCloseGuide) key('guide-close', '×', 254, 44, 46, 34, {size: 22});

  const camera = session.state.camera;
  const displayed = ui.pan ? {...session, state: {...session.state, camera: {x: camera.x + ui.pan.dx, y: camera.y + ui.pan.dy}}} : session;
  board = drawSignalBoard(c, {game, session: displayed, assets, layout, ui: {
    selected: ui.selected, signalStep: step, signalPreview: ui.preview, guide: guide ?? {id: ui.feedback?.id ?? hint?.card}, guideContacts: ui.feedback?.contacts,
    groups: problem?.groups, focusGroup: ui.focusGroup,
  }});
  const target = step?.preview ?? guide?.preview;
  if (target && board.hintDirection) {
    label(c, `落位在${board.hintDirection}方，拖空白移纸`, 160, 322, {size: 12});
  } else if (problem?.groups || problem?.point || hint?.card) {
    const points = problem?.groups
      ? problem.groups.map((group, i) => ({...session.state.poses[group[0]], label: String(i + 1)}))
      : problem?.point ? [{x:(problem.point.a.x+problem.point.b.x)/2,y:(problem.point.a.y+problem.point.b.y)/2,label:'缝'}]
        : session.state.poses[hint.card] && !board.hits.some(hit=>hit.type==='piece' && hit.placed && hit.id===hint.card)
          ? [{...session.state.poses[hint.card],label:hint.card}] : [];
    for (const point of points) {
      const x = layout.paper.x + (point.x + .5 - displayed.state.camera.x) * layout.unit;
      const y = layout.paper.y + (point.y + .5 - displayed.state.camera.y) * layout.unit;
      const cx = Math.max(35, Math.min(285, x)), cy = Math.max(94, Math.min(324, y));
      const arrow = x < 20 ? '←' : x >= 300 ? '→' : y < 82 ? '↑' : y >= 336 ? '↓' : '';
      if (arrow) { pane(c, assets, cx - 13, cy - 9, 26, 18); label(c, point.label + arrow, cx, cy, {size: 10, width: 24}); }
    }
  }
  const trayTarget = !step && hint?.tray?.find(id=>!board.hits.some(hit=>hit.type==='piece' && hit.id===id));
  if (trayTarget) label(c,`翻待选找 ${trayTarget} 卡`,160,322,{size:12});
  pane(c, assets, 52, 403, 216, 17);
  label(c, `纸面 ${count}/7 · 待选 ${9 - count} 张${board.page.pageCount > 1 ? ` · ${board.page.page + 1}/${board.page.pageCount} 页` : ''}`, 160, 411.5, {size:12,width:208});
  if (board.page.pageCount > 1) {
    key('previous', '‹', 21, 344, 26, 54, {hitOnly: true, size: 23, disabled: !board.page.page});
    key('next', '›', 273, 344, 26, 54, {hitOnly: true, size: 23, disabled: board.page.page >= board.page.pageCount - 1});
  }
  pane(c, assets, 20, 422, 280, 76, {dark: true});
  key('rotate', '↻ 转向', 26, 422, 84, 37, {accent: guide?.node === 'turn', disabled: !ui.selected});
  key('undo', '撤销', 118, 422, 84, 37, {disabled: !session.moves});
  key('hint', '✧ 提示', 210, 422, 84, 37);
  key('read', '译读星讯', 47, 459, 226, 39, {accent: count === 7});

  if (ui.hint && !issue) {
    const slide = ui.hintProgress;
    c.save();
    c.translate(0, -80 * (1 - slide));
    pane(c, assets, 20, 0, 280, 79, {alpha: .9});
    const phase = ui.hint === 'observe' ? '观察 1/3' : ui.hint === 'relation' ? '关系 2/3' : '具体一步 3/3';
    const offer = ui.offer?.status === 'relation' && data.cleared[game.id] ? 'cleared' : ui.offer?.status;
    const more = !hint.ready && (ui.hint === 'observe' ? '再给一点'
      : ui.hint === 'relation' && ({available:'看一步',replay:'回看指引',timeout:'再试一次'})[offer]);
    const copy = step?.text ?? (hint.ready ? hint.copy : ({
      done:'这一步接好了',
      timeout:'刚才没算出来\n再试一次看看',
    })[offer] ?? hint.copy);
    const note = offer === 'cleared' ? ' · 本关已通关' : offer==='eligible' ? ' · 正在找下一步' : '';
    label(c, phase + note, 32, 20, {align: 'left', size: 11, width: more ? 115 : 204});
    const rows = lines(c, copy, more ? 112 : 202, 13);
    rows.forEach((row,i) => label(c,row,32,44+i*18,{align:'left',size:13,width:more ? 112 : 202}));
    hits.splice(0, hits.findIndex(item => item.y >= 90) < 0 ? hits.length : hits.findIndex(item => item.y >= 90));
    if (slide === 1) {
      if (more) key('hint-more', more, 156, 25, 76, 44, {accent: true, size: 12});
      // Main action ends at 232. The close hitbox begins at 248.
      label(c, '×', 274, 26, {size: 24});
      hits.push({id: 'hint-close', x: 248, y: 0, w: 52, h: 52});
    }
    c.restore();
  }

  if (issue) {
    hits.length = 0;
    if (issue.kind === 'reset' || issue.kind === 'restore-reset') {
      c.fillStyle = '#241a16a6';
      c.fillRect(0, 0, 320, HEIGHT);
      pane(c, assets, 27, 142, 266, 224);
      showNotice(160, 184, 232);
      if (retryable) {
        key('retry', '重试', 51, 232, 218, 46, {accent:true});
        if (issue.kind === 'reset') key('restore-reset', '恢复旧局', 51, 290, 218, 46);
      }
    } else if (issue.kind === 'hint' || issue.kind === 'hint-notice') {
      pane(c, assets, 20, 0, 280, 79);
      showNotice(160, 11, 244);
      if (retryable) {
        const canDiscard=issue.kind==='hint' && issue.status==='unsaved';
        key('retry','再试一次',canDiscard ? 45 : 107,35,106,44,{accent:true});
        if (canDiscard) key('discard-hint','继续玩',169,35,106,44);
      }
    } else {
      pane(c, assets, 20, 422, 280, 76);
      showNotice(98, 443, 145);
      if (retryable) {
        key('retry', '重试', 176, 438, 53, 44, {accent:true});
        if (issue.kind === 'exit') key('keep-playing', '继续玩', 233, 438, 58, 44);
      }
    }
    return {hits};
  }
  if (ui.panel) {
    hits.length = 0;
    c.fillStyle = '#241a16a6';
    c.fillRect(0, 0, 320, HEIGHT);
    if (ui.panel === 'reset') {
      pane(c, assets, 27, 142, 266, 224);
      label(c, '重玩本关？', 160, 171, {size: 19});
      label(c, '当前排布会清空', 160, 196, {size: 13});
      label(c, '成果保留，提示次数不重置', 160, 216, {size: 13});
      key('back-menu', '取消', 51, 232, 218, 46, {accent:true});
      key('reset-confirm', '重玩', 51, 290, 218, 46);
    } else if (ui.panel === 'rules') {
      pane(c, assets, 27, 108, 266, 311);
      label(c, '玩法说明', 160, 142, {size: 20});
      ['九张里挑七张上纸面','接缝贴两格，图案分别相同','七张连成一组，再点译读','拖空白移动纸面','纸卡可转向，也可收回'].forEach((row,i)=>label(c,row,160,178+28*i,{size:13}));
      key('back-menu', '返回菜单', 51, 346, 218, 46, {accent: true});
    } else {
      pane(c, assets, 27, 85, 266, 390);
      label(c, '暂停解题', 160, 122, {size: 20});
      key('continue', '继续解题', 51, 144, 218, 48, {accent: true});
      key('rules', '玩法说明', 51, 197, 218, 48);
      key('focus', locator ? '定位问题' : '找回纸卡', 51, 250, 218, 48);
      key('reset', '重玩本关', 51, 303, 218, 48);
      key('exit', '返回选关', 51, 405, 218, 48);
    }
    return {hits};
  }
  return {hits, board};
}

module.exports = {render, readProblem, selectHint, HEIGHT};
