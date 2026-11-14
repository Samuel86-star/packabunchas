import test from 'node:test';
import assert from 'node:assert/strict';
import { PANELS } from '../tools/star-chart-puzzle-planning/planning-panels.mjs';
import { buildExportData } from '../tools/star-chart-puzzle-planning/export-data.mjs';

const expectedFiles = [
  'board-states/board-master-lowfi.png',
  'board-states/board-states-lowfi.png',
  'board-states/capacity-lowfi.png',
  'piece-controls/piece-controls-lowfi.png',
  'hint-drawer/hint-drawer-lowfi.png',
  'hint-drawer/hint-monetization-lowfi.png',
  'onboarding/onboarding-lowfi.png',
  'session-menu/gameplay-guide-lowfi.png',
  'completion/completion-lowfi.png',
  'session-menu/session-menu-lowfi.png',
];

test('export contains exactly ten panels with only real states and explicit viewports', async () => {
  const data = await buildExportData();
  assert.deepEqual(PANELS.map(panel => panel.file), expectedFiles);
  assert.deepEqual(data.panels.map(panel => panel.file), expectedFiles);
  const ids = new Set();
  for (const panel of data.panels) {
    assert.ok(panel.frames.length > 0);
    for (const frame of panel.frames) {
      assert.ok(frame.id && !ids.has(frame.id), frame.id);
      ids.add(frame.id);
      assert.ok(frame.stateId ? data.states[frame.stateId] : data.transactions[frame.transactionId], frame.id);
      assert.ok([[320, 568], [390, 844], [430, 932]].some(size => size[0] === frame.viewport[0] && size[1] === frame.viewport[1]));
      assert.ok(frame.region && frame.caption);
      const source = data.sources[frame.stateId ? data.states[frame.stateId].puzzle : data.transactions[frame.transactionId].puzzle];
      assert.match(source.sha256, /^[0-9a-f]{64}$/);
      assert.equal(source.version, data.version);
    }
  }
});

test('required gameplay, failure, recovery and completion states are represented', async () => {
  const data = await buildExportData();
  const frames = data.panels.flatMap(panel => panel.frames);
  const stateIds = new Set(frames.map(frame => frame.stateId).filter(Boolean));
  for (const id of [
    'j04-initial', 'j04-placed', 'j04-selected', 'j04-fixed', 'complete-reveal',
    'j21-initial', 'j21-last', 'j21-place20', 'j21-index-open', 'j21-index-five', 'j21-index-four',
    'drag-wrong-slot', 'drag-wrong-turn', 'drag-occupied', 'drag-outside', 'drag-equidistant',
    'hint-locate', 'hint-arrived', 'hint-revealed', 'hint-turn-3', 'hint-turn-2', 'hint-turn-1', 'hint-turn-0',
    'system-menu', 'system-restart', 'save-failed-error', 'complete-route',
  ]) assert.ok(stateIds.has(id), id);
  assert.deepEqual(data.panels[0].frames.map(frame => frame.viewport), [[320, 568], [390, 844], [430, 932]]);
  for (const frame of frames.filter(frame => frame.stateId)) {
    const state = data.states[frame.stateId];
    if (state.phase === 'playing') assert.ok(state.placed.length < data.puzzles[state.puzzle].pieces.length);
    if (state.derived.pageIds.length === 0) assert.notEqual(state.phase, 'playing', frame.id);
  }
});

test('commercial scenes cover gates, cancellation, reissue, review, changed board and unavailable hosts', async () => {
  const data = await buildExportData();
  const scenes = Object.values(data.transactions).filter(scene => scene.kind === 'hint');
  const statuses = new Set(scenes.map(scene => scene.status));
  for (const status of ['free', 'share', 'ad', 'pending', 'reissued', 'cancelled', 'host-unavailable', 'review', 'changed-board-review', 'no-valid-step']) {
    assert.ok(statuses.has(status), status);
  }
  for (const scene of scenes) {
    assert.ok(Array.isArray(scene.actions));
    assert.ok(scene.ledger.revealedKeys.length <= 3);
    if (scene.status === 'cancelled' || scene.status === 'host-unavailable' || scene.status === 'no-valid-step') assert.equal(scene.ledger.pending, null);
    if (scene.shareCard) {
      assert.equal(scene.shareCard.includesAnswer, false);
      assert.ok(!scene.shareCard.text.includes(scene.targetId));
      assert.ok(!/正确朝向|目标槽|r\d+c\d+|\d+°/.test(scene.shareCard.text));
    }
  }
});

test('recovery scenes keep completion, save receipt, raw archive and exit recovery point separate', async () => {
  const data = await buildExportData();
  const scenes = data.transactions;
  assert.equal(scenes['completion-pending'].flow.completionVisible, true);
  assert.equal(scenes['completion-pending'].flow.unlocked, false);
  assert.equal(scenes['completion-unknown'].flow.resultStatus, 'unknown');
  assert.equal(scenes['completion-exit-unknown'].flow.exit.recoveryPoint.board, '11/12');
  assert.equal(scenes['completion-late'].flow.registrationCount, 1);
  assert.equal(scenes['session-restart-failed'].flow.board, 'initial');
  assert.equal(scenes['session-restart-failed'].flow.previous.board, '7/12');
  assert.equal(scenes['session-corrupt'].flow.rawArchive, '{broken-json');
  assert.equal(scenes['session-corrupt'].flow.phase, 'recovery');
});

test('all buttons are short and every guide page has synchronized pagination and a return action', async () => {
  const data = await buildExportData();
  for (const panel of data.panels) {
    for (const label of panel.buttons ?? []) assert.ok([...label].length <= 4, label);
    for (const frame of panel.frames) for (const label of frame.buttons ?? []) assert.ok([...label].length <= 4, label);
  }
  const guide = data.panels.find(panel => panel.file === 'session-menu/gameplay-guide-lowfi.png');
  assert.equal(guide.frames.length, 5);
  guide.frames.forEach((frame, index) => {
    assert.equal(frame.guide.page, index + 1);
    assert.equal(frame.guide.total, 5);
    assert.equal(frame.guide.pageLabel, `${index + 1}/5`);
    assert.deepEqual(frame.guide.dots, Array.from({ length: 5 }, (_, i) => i === index));
    assert.ok(data.states[frame.stateId] && data.states[frame.guide.closeStateId]);
    assert.deepEqual(frame.guide.returnActions, [{ type: 'open', overlay: 'guide' }, { type: 'close' }]);
  });
});
