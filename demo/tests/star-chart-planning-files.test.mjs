import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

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

test('planning has a state atlas linking every generated panel and the reproducible generator', () => {
  const atlas = fs.readFileSync(path.join(planning, 'ui-states.md'), 'utf8');
  for (const file of expectedFiles) assert.ok(atlas.includes(`(${file})`), file);
  assert.ok(atlas.includes('j04-initial'));
  assert.ok(atlas.includes('hint-turn-3'));
  assert.ok(atlas.includes('commercial-host-unavailable'));
  assert.ok(atlas.includes('completion-exit-unknown'));
  const index = fs.readFileSync(path.join(planning, 'README.md'), 'utf8');
  assert.ok(index.includes('(ui-states.md)'));
  assert.ok(index.includes('demo/tools/star-chart-puzzle-planning/README.md'));
});

test('current planning and entry documents contain no broken local Markdown links', () => {
  const files = [
    ...markdownFiles(planning),
    'docs/game-design/gameplay/star-chart-puzzle/README.md',
    'docs/dev/gameplay/star-chart-puzzle/README.md',
    'assets/art/journal-source/play/star-chart-puzzle/README.md',
    'demo/tools/star-chart-puzzle-planning/README.md',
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

test('a planning export preserves existing art, runtime and historical worktree files', () => {
  const protectedPaths = [
    'docs/game-design/gameplay/star-chart-puzzle/ui-art',
    'demo/phase-one', 'docs/review', 'docs/game-design/gameplay/bridge-workshop',
    'spikes/wechat-minigame', '.playwright-mcp',
  ];
  function gitOutput(args) {
    const result = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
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
  const output = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-planning-protected-'));
  try {
    const result = spawnSync(process.env.PYTHON ?? 'python', ['-B', 'demo/tools/star-chart-puzzle-planning/render.py', '--output', output], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.deepEqual(snapshot(), before);
  } finally {
    fs.rmSync(output, { recursive: true, force: true });
  }
});
