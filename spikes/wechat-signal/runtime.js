const {openJourney, isSliceUnlocked} = require('./dist/phase-one/journey.js');
const {upgradeSignalPreviewSave} = require('./dist/phase-one/journey-storage.js');
const {SIGNAL_LEVELS} = require('./dist/phase-one/signal-levels.js');
const {signalHitAt, beginSignalGesture, updateSignalGesture, finishSignalGesture, paperPan} = require('./dist/phase-one/slice-input.js');
const {render, readProblem, HEIGHT} = require('./presentation.js');
const {tutorialNode, tutorialCard, placementFeedback, guidePan} = require('./tutorial.js');

const SAVE = 'packabunchas.wechat.signal-preview.v1';
const GUIDE = SAVE + '.guide';
const IDS = SIGNAL_LEVELS.map(level => level.id);
const inside = (p, r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
const now = () => performance.now();

async function createPreview(wx, canvas) {
  const c = canvas.getContext('2d');
  if (!c.roundRect) c.roundRect = function (x, y, w, h, r) {
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
  };
  if (!c.setLineDash) c.setLineDash = () => {};
  const storage = {getItem: key => wx.getStorageSync(key) || null, setItem: (key, value) => wx.setStorageSync(key, value)};
  // The preview owns its isolated save key. Only the old four-level list is
  // recognised for an upgrade; every other byte still fails the normal check.
  const journey = await openJourney({storage, key: SAVE, ids: IDS, clock: now, upgradeSave: upgradeSignalPreviewSave});
  const assets = new Map();
  const ui = {selected: null, preview: null, panel: null, hint: null, offer: null, step: null,
    guide: null, feedback: null, focusGroup: null, hintProgress: 1, routePage: 0};
  let frame, painted, snapshot, active, guideRecords = {}, hidden = false, entering = false, closed = false, lastView = null;
  let hintRequest = 0, hintStarted = null, frameRequested = null, feedbackTimer = null;
  const requestFrame = callback => typeof requestAnimationFrame === 'function' ? requestAnimationFrame(callback) : setTimeout(callback, 16);
  try { guideRecords = JSON.parse(storage.getItem(GUIDE) ?? '{}'); }
  catch { /* A presentation record cannot prevent recovery of the game save. */ }
  if (!guideRecords || typeof guideRecords !== 'object' || Array.isArray(guideRecords)) guideRecords = {};

  function draw() {
    if (closed || hidden) return;
    if (hintStarted !== null) {
      ui.hintProgress = Math.min(1, (now() - hintStarted) / 155);
      if (ui.hintProgress === 1) hintStarted = null;
    }
    painted = render(c, frame, snapshot, ui, assets, id => !journey.blocked && isSliceUnlocked(snapshot.data, id));
    if (hintStarted !== null) invalidate();
  }
  function invalidate() {
    if (hidden || closed || frameRequested !== null) return;
    frameRequested = requestFrame(() => { frameRequested = null; draw(); });
  }
  // The route list paginates; arriving from a level shows that level again.
  function focusPage() {
    const ids = journey.data.ids;
    const next = ids.find(id => journey.data.cleared[id] !== true) ?? journey.data.current ?? ids[ids.length - 1];
    const index = Math.max(0, ids.indexOf(next));
    return Math.floor(index / 4);
  }
  function refresh() {
    const {data, currentGame, session, saveIssue, saveStatus, view, warning} = journey;
    if (view === 'route' && lastView !== 'route') ui.routePage = focusPage();
    lastView = view;
    snapshot = {data, currentGame, session, saveIssue, saveStatus, view, warning};
    draw();
  }
  function resize() {
    const info = wx.getWindowInfo?.() ?? wx.getSystemInfoSync();
    const {windowWidth: width, windowHeight: height, safeArea} = info;
    let capsule;
    try { capsule = wx.getMenuButtonBoundingClientRect?.(); } catch { /* Use the safe-area fallback. */ }
    const screenTop = Math.max(0, info.screenTop ?? 0);
    const safeTop = Math.max(safeArea?.top ?? 0, info.statusBarHeight ?? 0);
    const navBottom = capsule?.bottom > safeTop && capsule.bottom < (info.screenHeight ?? height) / 4 ? capsule.bottom + 4 : safeTop + 40;
    // The canvas can start below the native header. Safe area and capsule
    // coordinates are screen-relative, unlike the canvas and touch events.
    const top = Math.max(0, navBottom - screenTop);
    const bottom = Math.max(0, screenTop + height - (safeArea?.bottom ?? screenTop + height));
    const availableWidth = (safeArea?.right ?? width) - (safeArea?.left ?? 0);
    const availableHeight = height - top - bottom;
    const scale = Math.min(1.25, availableWidth / 320, availableHeight / HEIGHT);
    const ratio = Math.min(3, info.pixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    frame = {width, height, ratio, scale, x: (safeArea?.left ?? 0) + (availableWidth - 320 * scale) / 2,
      y: top + (availableHeight - HEIGHT * scale) / 2};
    refresh();
  }

  function guideRecord() {
    const saved = guideRecords[journey.currentGame.id];
    return saved && Array.isArray(saved.seen) ? saved : {seen: [], current: null};
  }
  function storeGuide(record) {
    guideRecords[journey.currentGame.id] = record;
    try { storage.setItem(GUIDE, JSON.stringify(guideRecords)); }
    catch { /* The same scene still works while its guide state is in memory. */ }
  }
  function updateGuide({reset = false} = {}) {
    if (journey.view !== 'play') return;
    const game = journey.currentGame, session = journey.session;
    let record = guideRecord();
    const node = tutorialNode(game, session, {...record, seen: record.seen.filter(item => item !== record.current)});
    if (record.current && (reset || node !== record.current || ui.hint)) {
      record = {seen: record.seen, current: null};
      storeGuide(record);
    }
    if (!node || reset || ui.hint || journey.warning) {
      ui.guide = null;
      if (node && ui.hint && !record.seen.includes(node)) storeGuide({seen: [...record.seen, node], current: null});
      return;
    }
    if (node === record.current) {
      ui.guide = tutorialCard(node);
      return;
    }
    if (record.seen.includes(node)) { ui.guide = null; return; }
    if (node === 'first' && !session.assisted) {
      const result = journey.action({type: 'assist'});
      if (!result.ok || !result.saved) { ui.guide = null; return; }
    }
    storeGuide({seen: [...record.seen, node], current: node});
    ui.guide = tutorialCard(node);
  }
  function dismissGuide() {
    const record = guideRecord();
    if (record.current) storeGuide({...record, current: null});
    ui.guide = null;
  }
  function feedback(value) {
    clearTimeout(feedbackTimer);
    ui.feedback = value;
    if (value && !value.id) feedbackTimer = setTimeout(() => { ui.feedback = null; draw(); }, value.copy ? 2500 : 850);
  }
  function closeHint() {
    ++hintRequest;
    journey.cancelSignalHint();
    hintStarted = null;
    ui.hint = ui.step = ui.offer = null;
  }
  function syncHint() {
    if (ui.hint !== 'relation' || hidden || ui.panel || journey.view !== 'play') return;
    const request = ++hintRequest;
    ui.offer = journey.signalHintStatus();
    if (ui.offer.status !== 'eligible') return;
    void journey.prepareSignalHint().then(result => {
      if (request !== hintRequest || ui.hint !== 'relation' || hidden || ui.panel) return;
      ui.offer = result;
      refresh();
    });
  }
  function apply(action) {
    const game = journey.currentGame;
    const before = journey.session?.state;
    const grid = painted.board?.grid;
    const result = action.type === 'undo' ? journey.undo() : journey.action(action);
    if (!result.ok) {
      if (action.type === 'rotate' && result.reason && result.reason !== 'save-pending') feedback({copy: result.reason.replace('，','\n')});
      refresh();
      return;
    }
    if (journey.view !== 'play') { closeHint(); ui.guide = null; refresh(); return; }
    const after = journey.session.state;
    const edited = game.rules.hintPositionKey(before) !== game.rules.hintPositionKey(after);
    if (edited) {
      ui.focusGroup = null;
      if (action.type === 'place') {
        const response = placementFeedback(game, before, after, action);
        feedback(response);
        if (response?.advance && grid) journey.action(guidePan(game, after, action.id, grid, response.contacts));
      } else feedback(null);
      if (ui.hint === 'step') {
        const status = journey.signalHintStatus().status;
        if (status !== 'replay') { ui.step = null; ui.hint = 'relation'; }
      }
    }
    if (action.type === 'rotate' && ui.guide?.node === 'turn') dismissGuide();
    updateGuide({reset: action.type === 'reset'});
    if (edited || action.type === 'read') syncHint();
    refresh();
  }
  function locate() {
    const {state} = journey.session, problem = readProblem(journey.currentGame, state), grid = painted.board?.grid;
    let x, y;
    if (problem?.groups) {
      const i = ui.focusGroup === null ? problem.groups.length - 1 : (ui.focusGroup + 1) % problem.groups.length;
      ui.focusGroup = i;
      ({x, y} = state.poses[problem.groups[i][0]]);
    } else if (problem?.point) {
      x = (problem.point.a.x + problem.point.b.x) / 2;
      y = (problem.point.a.y + problem.point.b.y) / 2;
    } else {
      const poses = Object.values(state.poses);
      if (!poses.length) return;
      ({x, y} = poses[0]);
    }
    const dx = Math.round(x - state.camera.x - (grid?.cols ?? 17.5) / 2);
    const dy = Math.round(y - state.camera.y - (grid?.rows ?? 15.875) / 2);
    apply({type: 'pan', dx, dy});
  }
  async function enter(id) {
    if (entering) return;
    entering = true;
    try {
      const result = await journey.enter(id);
      if (!result.ok) return;
      ui.selected = ui.panel = ui.focusGroup = null;
      feedback(null);
      if (!result.resumed) {
        journey.action({type: 'pan', dx: -4, dy: 0});
      }
      updateGuide();
      if (result.resumed) feedback({copy:'已找回上次排布'});
    } finally { entering = false; refresh(); }
  }
  function action(id) {
    if (IDS.includes(id)) { void enter(id); return; }
    const issue = journey.saveIssue;
    switch (id) {
      case 'guide-close': dismissGuide(); break;
      case 'menu': journey.pauseSignalHint(); ui.panel = 'menu'; break;
      case 'rules': ui.panel = 'rules'; break;
      case 'reset': ui.panel = 'reset'; break;
      case 'back-menu': ui.panel = 'menu'; break;
      case 'continue': ui.panel = null; syncHint(); break;
      case 'reset-confirm':
        ui.panel = ui.selected = ui.focusGroup = null;
        closeHint();
        dismissGuide();
        feedback(null);
        apply({type: 'reset', pan: {dx: -4, dy: 0}});
        break;
      case 'exit':
        journey.exit(); ui.panel = null;
        if (journey.view === 'route') closeHint();
        break;
      case 'retry':
        if (journey.retrySave(issue?.id ?? null)) {
          if (journey.view === 'route') closeHint();
          if (issue?.kind === 'restore-reset') feedback({copy:'已找回上次排布'});
          if (issue?.kind === 'hint') {
            ui.step = journey.revealSignalHint();
            ui.hint = 'step';
            ui.offer = null;
          } else syncHint();
          updateGuide();
        }
        break;
      case 'keep-playing': journey.continueAfterFailedExit(issue.id); syncHint(); break;
      case 'restore-reset':
        if (journey.restoreBeforeFailedReset(issue.id)) feedback({copy:'已找回上次排布'});
        updateGuide();
        break;
      case 'discard-hint':
        if (journey.continueAfterFailedHint(issue.id)) { closeHint(); updateGuide(); }
        else if (!journey.saveIssue) {
          ui.step = journey.revealSignalHint();
          ui.hint = 'step';
          ui.offer = null;
        }
        break;
      case 'result-exit': journey.acknowledgeResult(); break;
      case 'focus': ui.panel = null; locate(); break;
      case 'locate': locate(); break;
      case 'rotate': apply({type: 'rotate', id: ui.selected}); break;
      case 'undo': apply({type: 'undo'}); break;
      case 'read': feedback(null); apply({type: 'read'}); break;
      case 'previous': case 'next':
        apply({type: 'signal-page', page: painted.board.page.page + (id === 'previous' ? -1 : 1)}); break;
      case 'route-previous': ui.routePage = Math.max(0, (ui.routePage ?? 0) - 1); break;
      case 'route-next': ui.routePage = (ui.routePage ?? 0) + 1; break;
      case 'hint':
        if (!ui.hint) {
          ui.hint = 'observe';
          hintStarted = now();
          updateGuide();
        }
        break;
      case 'hint-close': closeHint(); break;
      case 'hint-more': {
        if (ui.hint === 'observe') { ui.hint = 'relation'; syncHint(); break; }
        if (ui.offer?.status === 'timeout') { syncHint(); break; }
        const result = journey.revealSignalHint();
        if (result.status === 'step') { ui.hint = 'step'; ui.step = result; ui.offer = null; }
        else ui.offer = result;
        break;
      }
    }
    refresh();
  }

  const point = touch => ({x: ((touch.clientX ?? touch.x ?? touch.pageX) - frame.x) / frame.scale,
    y: ((touch.clientY ?? touch.y ?? touch.pageY) - frame.y) / frame.scale});
  const touchOf = (event, id, end = false) => {
    const matches = touch => id === undefined || touch.identifier === id;
    return Array.from(event.changedTouches ?? []).find(matches)
      ?? (end ? undefined : Array.from(event.touches ?? []).find(matches));
  };
  function cancel() {
    active = null;
    ui.preview = ui.pan = null;
    draw();
  }
  const listeners = {
    TouchStart(event) {
      if (hidden || event.touches?.length !== 1) { cancel(); return; }
      if (active) {
        if (touchOf({touches: event.touches}, active.id)) return;
        cancel();
      }
      const touch = touchOf(event);
      if (!touch) return;
      const p = point(touch), control = painted.hits.findLast(hit => inside(p, hit));
      const board = painted.board;
      const hit = board && signalHitAt(board, p);
      const gesture = !control && hit && beginSignalGesture(hit, p, board.grid, snapshot.session.state, 8 / frame.scale);
      if (!control && !gesture) return;
      if (gesture?.mode === 'card') {
        ui.selected = gesture.id;
        if (ui.feedback?.id === gesture.id || ui.feedback?.contacts?.length) feedback(null);
      }
      active = {id: touch.identifier, start: p, control, gesture, board, started: now(),
        fits: (id, pose) => snapshot.currentGame.rules.fits(snapshot.session.state, id, pose)};
      draw();
    },
    TouchMove(event) {
      if (hidden || !active) return;
      if (event.touches?.length > 1) { cancel(); return; }
      const touch = touchOf(event, active.id);
      if (!touch) return;
      const p = point(touch);
      if (active.control) { active.moved ||= Math.hypot(p.x - active.start.x, p.y - active.start.y) * frame.scale >= 8; return; }
      updateSignalGesture(active.gesture, p, active.board.grid, active.fits);
      ui.preview = active.gesture.preview;
      if (active.gesture.mode === 'pan' && active.gesture.drag) {
        ui.pan = paperPan(active.board.grid, active.gesture.from, p);
      }
      invalidate();
    },
    TouchEnd(event) {
      if (hidden || !active) return;
      const touch = touchOf(event, active.id, true);
      if (!touch) return;
      const current = active, p = point(touch);
      active = null;
      ui.preview = ui.pan = null;
      if (current.control) {
        const latest = painted.hits.find(hit => hit.id === current.control.id);
        if (latest && !current.moved && Math.hypot(p.x - current.start.x, p.y - current.start.y) * frame.scale < 8 && inside(p, latest)) action(latest.id);
        return;
      }
      const {board} = current;
      const release = finishSignalGesture(current.gesture, p, {paper: board.grid, tray: board.tray, hit: signalHitAt(board, p),
        elapsed: now() - current.started, fits: current.fits});
      if (release.action) apply(release.action);
      else {
        if (release.blankTap && ui.hint) closeHint();
        if (release.reason === 'overlap') feedback({copy: '这里会重叠\n换个空位再放'});
        if (release.reason === 'outside-paper') feedback({copy: '超出纸面了\n拖回纸面再放'});
        draw();
      }
    },
    TouchCancel: cancel,
    Hide() {
      hidden = true;
      cancel();
      if (ui.panel === 'reset') ui.panel = null;
      journey.suspend();
    },
    Show() {
      hidden = false;
      resize();
      syncHint();
    },
    WindowResize() { cancel(); resize(); },
  };
  for (const [name, listener] of Object.entries(listeners)) wx['on' + name]?.(listener);
  for (const [key, file] of [['sky', 'play-sky.jpg'], ['paper', 'crumpled-paper.jpg']]) {
    const image = wx.createImage?.() ?? canvas.createImage?.();
    if (!image) continue;
    image.onload = () => { assets.set(key, image); invalidate(); };
    image.src = 'assets/' + file;
  }
  updateGuide();
  resize();
  return {
    state: () => ({...snapshot, ui: {...ui}, painted, frame}),
    destroy() {
      closed = true;
      clearTimeout(feedbackTimer);
      journey.destroy();
      for (const [name, listener] of Object.entries(listeners)) wx['off' + name]?.(listener);
    },
  };
}
module.exports = {createPreview};
