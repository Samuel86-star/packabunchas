import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { DATA_VERSION, puzzles, states as designStates } from '../../art/source/star-chart-puzzle/design-data.mjs';
import { validateDesign } from '../../art/source/star-chart-puzzle/design-validation.mjs';
import { PANELS } from '../tools/star-chart-puzzle-planning/planning-panels.mjs';

const planning = 'docs/game-design/gameplay/star-chart-puzzle/planning';
const manifestPath = path.join(planning, 'lowfi-manifest.json');
const expectedFiles = [
  'board-states/board-master-lowfi.png', 'board-states/board-states-lowfi.png', 'board-states/capacity-lowfi.png',
  'piece-controls/piece-controls-lowfi.png', 'hint-drawer/hint-drawer-lowfi.png', 'hint-drawer/hint-monetization-lowfi.png',
  'onboarding/onboarding-lowfi.png', 'session-menu/gameplay-guide-lowfi.png', 'completion/completion-lowfi.png',
  'session-menu/session-menu-lowfi.png',
];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

function markdownFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? markdownFiles(file) : entry.name.endsWith('.md') ? [file] : [];
  });
}

test('planning has a state atlas linking every generated panel and its provenance', () => {
  const guide = fs.readFileSync(path.join(planning, '../README.md'), 'utf8');
  for (const file of expectedFiles) assert.ok(guide.includes(`(planning/${file})`), file);
  assert.ok(guide.includes('(planning/lowfi-manifest.json)'));
  const states = new Set(JSON.parse(fs.readFileSync(manifestPath, 'utf8')).files
    .flatMap(file => file.frames.flatMap(frame => [frame.id, frame.stateId, frame.transactionId])));
  for (const id of ['j04-initial', 'hint-turn-3', 'commercial-host-unavailable', 'completion-exit-unknown']) {
    assert.ok(states.has(id), id);
  }
  assert.ok(guide.includes('demo/README.md#星图原型'));
  assert.ok(fs.readFileSync('demo/README.md', 'utf8').includes('(tools/star-chart-puzzle-planning/export-data.mjs)'));
});

test('current planning and entry documents contain no broken local Markdown links', () => {
  const files = [
    ...markdownFiles(planning),
    'docs/game-design/gameplay/star-chart-puzzle/README.md',
    'docs/review/README.md',
    'art/README.md',
    'demo/README.md',
  ];
  const broken = [];
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    for (const match of source.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
      let target = match[1].trim();
      if (/^(https?:|mailto:|#)/.test(target)) continue;
      target = decodeURIComponent(target.split('#')[0]);
      if (!target) continue;
      const resolved = path.resolve(path.dirname(file), target);
      if (!fs.existsSync(resolved)) broken.push(`${file} -> ${target}`);
    }
  }
  assert.deepEqual(broken, []);
});

test('formal manifest matches all ten PNGs and retains static evidence boundaries', () => {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.deviceRun, false);
  assert.equal(manifest.hostVerified, false);
  assert.equal(manifest.userArtApproval, false);
  assert.deepEqual(manifest.files.map(file => file.file).sort(), [...expectedFiles].sort());
  for (const file of manifest.files) {
    const bytes = fs.readFileSync(path.join(planning, file.file));
    assert.equal(sha(bytes), file.sha256, file.file);
    assert.equal(bytes.readUInt32BE(16), file.width);
    assert.equal(bytes.readUInt32BE(20), file.height);
    for (const frame of file.frames) {
      assert.equal(frame.checks.textOverflow, 0, frame.id);
      assert.equal(frame.checks.hostCapabilityClaimed, false, frame.id);
      assert.ok(Array.isArray(frame.actions), frame.id);
    }
  }
});

test('the archived frames match the migrated design and the original five puzzle cuts', () => {
  // 1dddbce is the last storyboard revision. Its paintings and receipt font were retired.
  const bytes = fs.readFileSync(manifestPath);
  assert.equal(sha(bytes), 'ecceb8d9ae80eda60760d579ebf5142ccb5c3caa25e98d15fcc09d8925684b62');
  const manifest = JSON.parse(bytes);
  assert.equal(manifest.version, DATA_VERSION);
  const { puzzles: cuts } = JSON.parse(fs.readFileSync('godot/tests/fixtures/legacy/chart-five-rules.json'));
  for (const contract of manifest.sourceContracts) {
    if (contract.file.endsWith('/cut-config.json')) {
      // The migration fixture retains only the puzzles object from f715bc2's cut-config.json.
      assert.equal(sha(JSON.stringify(cuts)), 'f4c6b215c85efc5b3963e59cd9f63d2a86754b265f2135be689f7c329191547f');
    } else {
      const file = contract.file.replace('assets/art/journal-source/play/', 'art/source/');
      assert.equal(sha(fs.readFileSync(file)), contract.sha256, file);
    }
  }
  const validation = validateDesign(puzzles, designStates);
  assert.ok(validation.passed, validation.failures.join('\n'));
  const pieces = puzzle => puzzle.pieces.map(({ id, initialTurn, edges }) => [id, initialTurn, edges]);
  for (const [id, puzzle] of Object.entries(puzzles)) {
    for (const key of ['version', 'cols', 'rows', 'preset', 'trayOrder']) {
      assert.deepEqual(cuts[id][key], puzzle[key], `${id}: ${key}`);
    }
    assert.deepEqual(pieces(cuts[id]), pieces(puzzle), id);
  }
  const statePuzzle = new Map(designStates.map(state => [state.id, state.puzzle]));
  for (const panel of PANELS) {
    const { frames } = manifest.files.find(file => file.file === panel.file);
    assert.equal(frames.length, panel.frames.length, panel.file);
    for (const [i, frame] of frames.entries()) {
      const planned = panel.frames[i];
      assert.equal(frame.id, planned.id);
      assert.deepEqual(frame.viewport, planned.viewport, frame.id);
      assert.equal(frame.transactionId, planned.transactionId, frame.id);
      if (planned.stateId) assert.equal(frame.stateId, planned.stateId, frame.id);
      assert.equal(frame.sourceSha256, cuts[statePuzzle.get(frame.stateId)].sourceSha256, frame.id);
      assert.deepEqual(frame.actions, [...frame.stateActions, ...frame.transactionActions], frame.id);
    }
  }
});

test('publishing the archived panels rolls back on failure and preserves protected worktree files', () => {
  const protectedPaths = [
    planning, 'docs/game-design/gameplay/star-chart-puzzle/ui-art',
    'demo/phase-one', 'docs/review', 'docs/game-design/gameplay/bridge-workshop',
    'spikes/wechat-minigame', '.playwright-mcp',
  ];
  function gitOutput(args) {
    const result = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 15000 });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  }

  function snapshot() {
    const status = gitOutput(['status', '--porcelain', '-z', '--untracked-files=all', '--', ...protectedPaths]);
    const diff = gitOutput(['diff', '--binary', 'HEAD', '--', ...protectedPaths]);
    const untracked = status.split('\0').filter(entry => entry.startsWith('?? ')).map(entry => {
      const file = entry.slice(3);
      return [file, sha(fs.readFileSync(file))];
    });
    return { status, diff, untracked };
  }

  const before = snapshot();
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-planning-protected-'));
  const staging = path.join(temp, 'staging');
  const output = path.join(temp, 'output');
  const artifacts = [...expectedFiles, 'lowfi-manifest.json'];
  const python = process.env.PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3');
  function publish() {
    const result = spawnSync(python, ['-B', '-c', `
import runpy, sys
from pathlib import Path
renderer = runpy.run_path('demo/tools/star-chart-puzzle-planning/render.py')
try:
    renderer['validate_output'](renderer['PLANNING_OUTPUT'].parent / 'ui-art')
except ValueError:
    pass
else:
    raise AssertionError('ui-art must be protected')
output = renderer['validate_output'](Path(sys.argv[2]))
renderer['publish'](Path(sys.argv[1]), output, sys.argv[3:])
`, staging, output, ...artifacts], { encoding: 'utf8', timeout: 15000 });
    assert.ifError(result.error);
    return result;
  }
  try {
    // Missing the final manifest forces rollback after all ten PNGs have been replaced.
    for (const file of artifacts) {
      const previous = path.join(output, file);
      fs.mkdirSync(path.dirname(previous), { recursive: true });
      fs.writeFileSync(previous, 'previous ' + file);
    }
    for (const file of expectedFiles) fs.cpSync(path.join(planning, file), path.join(staging, file));
    const failed = publish();
    assert.notEqual(failed.status, 0);
    assert.match(failed.stderr, /FileNotFoundError: .*lowfi-manifest\.json/);
    for (const file of artifacts) assert.equal(fs.readFileSync(path.join(output, file), 'utf8'), 'previous ' + file);

    for (const file of artifacts) fs.cpSync(path.join(planning, file), path.join(staging, file));
    const result = publish();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const published = fs.readFileSync(path.join(output, 'lowfi-manifest.json'));
    assert.equal(sha(published), sha(fs.readFileSync(manifestPath)));
    for (const file of JSON.parse(published).files) {
      assert.equal(sha(fs.readFileSync(path.join(output, file.file))), file.sha256, file.file);
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
    assert.deepEqual(snapshot(), before);
  }
});
