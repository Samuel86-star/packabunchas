import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const expectedFiles = [
  'board-states/board-master-lowfi.png', 'board-states/board-states-lowfi.png', 'board-states/capacity-lowfi.png',
  'piece-controls/piece-controls-lowfi.png', 'hint-drawer/hint-drawer-lowfi.png', 'hint-drawer/hint-monetization-lowfi.png',
  'onboarding/onboarding-lowfi.png', 'session-menu/gameplay-guide-lowfi.png', 'completion/completion-lowfi.png',
  'session-menu/session-menu-lowfi.png',
];
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-planning-render-test-'));
const outputs = [path.join(temp, 'one'), path.join(temp, 'two')];
let manifests = [];

function run(output) {
  const result = spawnSync(process.env.PYTHON ?? 'python', ['-B', 'demo/tools/star-chart-puzzle-planning/render.py', '--output', output], { cwd: process.cwd(), encoding: 'utf8' });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  return JSON.parse(fs.readFileSync(path.join(output, 'lowfi-manifest.json'), 'utf8'));
}
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const right = rect => rect[0] + rect[2];
const bottom = rect => rect[1] + rect[3];
const gap = (a, b) => Math.max(0, Math.max(a[0], b[0]) - Math.min(right(a), right(b)), Math.max(a[1], b[1]) - Math.min(bottom(a), bottom(b)));

before(() => { manifests = outputs.map(run); });
after(() => { fs.rmSync(temp, { recursive: true, force: true }); });

test('generator writes ten non-empty PNGs with reproducible per-frame evidence', () => {
  const manifest = manifests[0];
  assert.equal(manifest.kind, 'star-chart-planning-lowfi');
  assert.equal(manifest.designOnly, true);
  assert.equal(manifest.deviceRun, false);
  assert.equal(manifest.hostVerified, false);
  assert.deepEqual(manifest.files.map(file => file.file).sort(), [...expectedFiles].sort());
  for (const file of manifest.files) {
    const bytes = fs.readFileSync(path.join(outputs[0], file.file));
    assert.ok(bytes.length > 1000, file.file);
    assert.equal(sha(bytes), file.sha256);
    assert.equal(bytes.readUInt32BE(16), file.width);
    assert.equal(bytes.readUInt32BE(20), file.height);
    assert.ok(file.frames.length > 0);
    for (const frame of file.frames) {
      assert.ok(frame.id && frame.sourceSha256 && Array.isArray(frame.actions));
      assert.ok(frame.stateId || frame.transactionId);
      assert.ok(frame.viewport[0] > 0 && frame.viewport[1] > 0);
      assert.ok(frame.regions && frame.checks);
    }
  }
});

test('scene geometry preserves touch targets, gaps, board centering, fixed tray slots and text bounds', () => {
  const frames = manifests[0].files.flatMap(file => file.frames);
  const slots = new Map();
  for (const frame of frames) {
    const regions = frame.regions;
    assert.ok(frame.checks.textOverflow === 0, `${frame.id}: ${frame.checks.overflows?.join(', ')}`);
    assert.equal(frame.checks.hostCapabilityClaimed, false);
    for (const [name, rect] of Object.entries(regions)) {
      if (name.startsWith('touch:')) {
        assert.ok(rect[2] >= 44 && rect[3] >= 44, `${frame.id}/${name}: ${rect}`);
        assert.ok(bottom(rect) + frame.checks.safeBottom <= frame.viewport[1], `${frame.id}/${name}`);
      }
    }
    if (frame.checks.standaloneRoute) {
      assert.ok(regions['touch:enter-J04'], frame.id);
      continue;
    }
    const board = regions.board;
    assert.ok(Math.abs(board[0] + board[2] / 2 - frame.viewport[0] / 2) < 0.01, frame.id);
    for (const [a, b] of [['touch:back', 'touch:menu'], ['touch:rotate', 'touch:undo'], ['touch:undo', 'touch:hint'], ['touch:hint-next', 'touch:hint-hide']]) {
      if (regions[a] && regions[b]) assert.ok(gap(regions[a], regions[b]) >= 8, `${frame.id}: ${a}/${b}`);
    }
    if (regions['touch:reference']) assert.ok(bottom(regions['touch:reference']) <= bottom(regions.goal), frame.id);
    assert.ok(regions.capsule[2] > 0 && regions.capsule[3] > 0);
    assert.ok(bottom(regions.bottom) + frame.checks.safeBottom <= frame.viewport[1], frame.id);
    if (frame.viewport[0] === 320) assert.equal(frame.checks.safeBottom, 34);
    if (frame.checks.toolsRetired) continue;
    const key = frame.viewport.join('x');
    const current = [0, 1, 2].map(index => regions[`touch:tray-${index}`]);
    if (slots.has(key)) assert.deepEqual(current, slots.get(key), frame.id);
    else slots.set(key, current);
  }
});

test('visual review constraints keep labels textual, hints legible, teaching visible and tray titles clear', () => {
  const frames = manifests[0].files.flatMap(file => file.frames);
  const controls = frames.filter(frame => !frame.checks.standaloneRoute).flatMap(frame => frame.checks.controls ?? []);
  const labels = new Set(controls.map(control => control.label));
  for (const label of ['返回', '菜单', '查看']) assert.ok(labels.has(label), label);
  for (const label of ['☰', '‹', '›']) assert.ok(!labels.has(label), label);
  for (const control of controls) assert.ok([...control.label].length <= 4, control.label);
  for (const frame of frames) {
    if (!frame.checks.toolsRetired && !frame.checks.standaloneRoute) {
      const [x, , width] = frame.regions.trayTitle;
      assert.ok(Math.abs(x + width / 2 - frame.viewport[0] / 2) < 0.01, frame.id);
    }
    if (frame.checks.topHint) {
      assert.deepEqual(frame.regions.hint, frame.regions.goal, frame.id);
      assert.equal(frame.regions['touch:reference'], undefined, frame.id);
    }
    if (frame.stateId?.startsWith('j04-hint-') && frame.viewport[0] === 320) assert.ok(frame.checks.hintFontSize >= 10, frame.id);
    if (['teaching-j01', 'teaching-j03', 'teaching-j07', 'teaching-review'].includes(frame.stateId)) assert.equal(frame.checks.teachingVisible, true, frame.id);
    if (['teaching-collapsed', 'teaching-skipped'].includes(frame.stateId)) assert.equal(frame.checks.teachingVisible, false, frame.id);
    if ((frame.transactionId && !frame.checks.nonBlockingSession && !frame.checks.completionReceipt && !frame.checks.standaloneRoute)
        || ['modal', 'guide'].includes(frame.region)) assert.equal(frame.checks.modalKeepsContext, true, frame.id);
  }
  for (const [suffix, opening, labelSize, countSize] of [['', 'master-j04-320', 9, 20], ['-390', 'master-j04-390', 10, 24]]) {
    const find = id => frames.find(frame => frame.id === id);
    for (const [id, value] of [[opening, '6/12'], ['session-restarted' + suffix, '6/12'], ['complete-confirmed' + suffix, '12/12']]) {
      assert.deepEqual(find(id).checks.topProgress, {font: 'storybook-display.ttf', labelSize, countSize, value}, id);
    }
    const confirmed = find('complete-confirmed' + suffix);
    assert.deepEqual(confirmed.checks.completionReceipt, {title: '成果已确认', copy: '第一张航图 · 已拼合 12/12', exit: '返回航线'});
    assert.ok(confirmed.regions.completionReceipt[1] > bottom(confirmed.regions.board));
    assert.ok(confirmed.regions['touch:completion-exit'][1] > bottom(confirmed.regions.completionReceipt));
    for (const id of ['complete-pending', 'complete-unknown', 'complete-failed']) {
      const frame = find(id + suffix);
      assert.equal(frame.checks.completionReceipt.exit, '离开');
      assert.ok(!frame.checks.controls.some(control => control.label === '收起' || control.label === '重试'));
    }
    assert.ok(find('session-restart-failed' + suffix).regions['touch:restart-previous']);
    assert.ok(find('session-save-failed' + suffix).regions['touch:restart-retry']);
    assert.equal(find('session-save-failed' + suffix).regions['touch:restart-previous'], undefined);
  }
});

test('tray paging uses horizontal swipe and read-only dots, while guide dots are touch targets', () => {
  const frames = manifests[0].files.flatMap(file => file.frames);
  for (const frame of frames) {
    for (const key of ['touch:index', 'touch:page-previous', 'touch:page-next']) {
      assert.equal(frame.regions[key], undefined, frame.id);
    }
    assert.ok(frame.checks.controls.every(control => !['索引', '前页', '后页'].includes(control.label)), frame.id);
  }
  for (const [id, page] of [['capacity-j21-320', 1], ['capacity-page-two', 2], ['capacity-last', 7],
                           ['capacity-j21-390', 1], ['capacity-page-two-390', 2], ['capacity-last-390', 7]]) {
    const frame = frames.find(entry => entry.id === id);
    assert.deepEqual(frame.checks.trayPage, { page, count: 7, dots: 7, input: 'horizontal-swipe' });
    assert.deepEqual(frame.regions['gesture:tray-swipe'], frame.regions.tray);
  }
  for (const frame of frames.filter(frame => frame.region === 'guide')) {
    for (let page = 1; page <= 5; page++) {
      const region = frame.regions[`touch:guide-page-${page}`];
      assert.ok(region && region[2] >= 44 && region[3] >= 44, `${frame.id} page ${page}`);
      assert.ok(frame.checks.controls.some(control => control.action?.type === 'guide-page' && control.action.page === page), `${frame.id} action ${page}`);
    }
  }
});

test('a dragged piece is a neutral tray placeholder, never a second full image', () => {
  const frames = manifests[0].files.flatMap(file => file.frames);
  for (const id of ['board-j04-lift', 'board-j04-valid']) {
    const frame = frames.find(item => item.id === id);
    assert.ok(frame.checks.placeholderIds.includes('J04-r2c1'), id);
    assert.equal(frame.checks.trayImageIds.includes('J04-r2c1'), false, id);
  }
});

test('protected output paths are rejected without opening the renderer', () => {
  const result = spawnSync(process.env.PYTHON ?? 'python', ['-I', '-c', "import runpy; ns=runpy.run_path('demo/tools/star-chart-puzzle-planning/render.py'); ns['validate_output'](ns['ROOT'] / 'docs/game-design/gameplay/star-chart-puzzle/ui-art')"], { cwd: process.cwd(), encoding: 'utf8' });
  assert.notEqual(result.status, 0);
});

test('an injected mid-render failure leaves the previous formal output untouched', () => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-planning-atomic-'));
  const sentinel = path.join(output, 'board-states/board-master-lowfi.png');
  fs.mkdirSync(path.dirname(sentinel), { recursive: true });
  fs.writeFileSync(sentinel, 'previous formal image');
  fs.writeFileSync(path.join(output, 'lowfi-manifest.json'), '{"previous":true}\n');
  const before = [sha(fs.readFileSync(sentinel)), sha(fs.readFileSync(path.join(output, 'lowfi-manifest.json')))];
  const result = spawnSync(process.env.PYTHON ?? 'python', ['-B', 'demo/tools/star-chart-puzzle-planning/render.py', '--output', output], { cwd: process.cwd(), encoding: 'utf8', env: { ...process.env, SC_LOFI_TEST_FAIL_AFTER: '2' } });
  assert.notEqual(result.status, 0, result.stdout + result.stderr);
  assert.deepEqual([sha(fs.readFileSync(sentinel)), sha(fs.readFileSync(path.join(output, 'lowfi-manifest.json')))], before);
});

test('a missing explicit font and an overflowing frame fail closed', () => {
  for (const env of [{ SC_LOFI_FONT: 'Z:/missing/font.ttf', SC_LOFI_FONT_BOLD: 'Z:/missing/font.ttf' }, { SC_LOFI_TEST_LONG_COPY: '1' }]) {
    const output = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-planning-fail-'));
    const result = spawnSync(process.env.PYTHON ?? 'python', ['-B', 'demo/tools/star-chart-puzzle-planning/render.py', '--output', output], { cwd: process.cwd(), encoding: 'utf8', env: { ...process.env, ...env } });
    assert.notEqual(result.status, 0, `${JSON.stringify(env)}: ${result.stdout}${result.stderr}`);
  }
});

test('publication preserves non-generated Markdown and succeeds without replacing the directory', () => {
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-planning-preserve-docs-'));
  const document = path.join(output, 'README.md');
  const nested = path.join(output, 'board-states/board-states.md');
  fs.mkdirSync(path.dirname(nested), { recursive: true });
  fs.writeFileSync(document, '# 保留此策划文档\n');
  fs.writeFileSync(nested, '# 保留此专项文档\n');
  const result = spawnSync(process.env.PYTHON ?? 'python', ['-B', 'demo/tools/star-chart-puzzle-planning/render.py', '--output', output], { cwd: process.cwd(), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(fs.readFileSync(document, 'utf8'), '# 保留此策划文档\n');
  assert.equal(fs.readFileSync(nested, 'utf8'), '# 保留此专项文档\n');
});

test('two independent renders are byte-identical including their manifests', () => {
  for (const file of expectedFiles) {
    const one = fs.readFileSync(path.join(outputs[0], file));
    const two = fs.readFileSync(path.join(outputs[1], file));
    assert.equal(sha(one), sha(two), file);
  }
  assert.equal(sha(fs.readFileSync(path.join(outputs[0], 'lowfi-manifest.json'))), sha(fs.readFileSync(path.join(outputs[1], 'lowfi-manifest.json'))));
});
