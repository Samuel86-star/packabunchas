import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';

test('并发重建星港章节不能覆盖其他章节，失败后可安全重试', async t => {
  const root = mkdtempSync(join(tmpdir(), 'convoy-batch-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const repo = new URL('../../../../../', import.meta.url);
  const staging = 'docs/review/level-design-staging';
  const station = staging + '/starport-convoy';
  for (const name of ['godot/source/package.json', 'godot/source/starport-convoy/model.js',
    staging + '/cards.mjs', station + '/verify/build-batch2.mjs', station + '/verify/verify-convoy.mjs',
    station + '/levels', station + '/cards.json']) {
    cpSync(new URL(name, repo), join(root, name), { recursive: true });
  }
  const cwd = join(root, station);
  const run = chapter => promisify(execFile)(process.execPath, ['verify/build-batch2.mjs', chapter], { cwd, timeout: 15000 });
  const index = join(cwd, 'cards.json');
  const lock = index + '.tmp';
  const original = readFileSync(index, 'utf8');
  const busy = /星港题卡写入被占用/;

  writeFileSync(lock, 'other writer');
  await assert.rejects(run('ch2'), busy);
  assert.equal(readFileSync(lock, 'utf8'), 'other writer');
  assert.equal(readFileSync(index, 'utf8'), original);
  unlinkSync(lock);
  writeFileSync(index, '[]');
  await assert.rejects(run('ch2'), /missing card/);
  assert.ok(!existsSync(lock));

  const cards = JSON.parse(original);
  for (const id of ['ch2-c07', 'ch3-c13']) cards.find(card => card.id === id).objective.blocks = ['STALE'];
  writeFileSync(index, JSON.stringify(cards));
  const chapters = ['ch2', 'ch3'];
  const results = await Promise.allSettled(chapters.map(run));
  assert.ok(results.some(result => result.status === 'fulfilled'));
  for (const [i, result] of results.entries()) {
    if (result.status === 'rejected') {
      assert.match(result.reason.message, busy);
      await run(chapters[i]);
    }
  }
  assert.equal(readFileSync(index, 'utf8'), original);
  assert.ok(!existsSync(lock));
  for (const card of cards) {
    const path = station + '/levels/' + card.id + '.json';
    assert.deepEqual(readFileSync(join(root, path)), readFileSync(new URL(path, repo)), card.id);
  }
});
