import assert from 'node:assert/strict';
import test from 'node:test';

import { canonicalGeometry, reviewChoices } from '../tools/starport-convoy-quality.mjs';

import { CHAPTERS, LEVELS, getLevel } from '../starport-convoy/levels.js';
import { applyStroke, initialTracks, simulate, validateTracks } from '../starport-convoy/model.js';

function draw(level, paths) {
  let tracks = initialTracks(level);
  for (const path of paths) {
    const edit = applyStroke(level, tracks, path);
    if (!edit.ok) return { edit, tracks };
    tracks = edit.tracks;
  }
  return { tracks };
}

test('星港编队有六章各四关，题面独立索引', () => {
  assert.deepEqual(CHAPTERS.map(({ id }) => id), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(LEVELS.map(({ id }) => id), Array.from({ length: 24 }, (_, i) => i + 1));
  assert.equal(new Set(LEVELS.map(({ design }) => design.decision)).size, LEVELS.length);
  for (const chapter of CHAPTERS) {
    assert.equal(LEVELS.filter(({ chapter: id }) => id === chapter.id).length, 4);
  }
  assert.equal(getLevel(25), undefined);
});

test('去掉身份、预算和起始轨后，24 张棋盘仍各不相同', () => {
  assert.equal(new Set(LEVELS.map(canonicalGeometry)).size, LEVELS.length);
});

test('限定范围的路线采样能找到可行替代，也能暴露真实约束', () => {
  const reviews = LEVELS.map(reviewChoices);
  for (const [index, { routes, outcomes }] of reviews.entries()) {
    assert.ok(routes.some((count) => count > 1), `第${index + 1}关至少有一艇面临路线选择`);
    assert.ok(outcomes.success > 0, `第${index + 1}关可通过`);
  }
  assert.ok(reviews.filter(({ outcomes }) => outcomes.success > 1).length >= 14);
  const { outcomes } = reviews[1];
  assert.ok(outcomes.order > 0 && outcomes.collision > 0);
});

for (const level of LEVELS) {
  test(`第${level.id}关 ${level.title}｜从真实初始布局铺出见证`, () => {
    assert.equal(getLevel(level.id), level);
    assert.ok(level.w <= 7 && level.h <= 7);
    assert.equal(level.hints.length, 3);
    assert.equal(level.solution.length, level.ships.length);
    for (const [index, path] of level.solution.entries()) {
      const { x, y } = level.ships[index];
      assert.deepEqual(path[0], [x, y]);
      assert.deepEqual(path.at(-1), [level.exit.x, level.exit.y]);
    }
    const initial = initialTracks(level);
    assert.equal(validateTracks(level, initial).ok, true);
    assert.equal(simulate(level, initial).status, 'failure', '初始题面尚未通关');
    const { edit, tracks } = draw(level, level.solution);
    assert.equal(edit, undefined, edit?.reason);
    assert.equal(validateTracks(level, tracks).ok, true);
    const replay = simulate(level, tracks);
    assert.equal(replay.status, 'success', replay.error?.message);
    assert.deepEqual(replay.arrivals, level.order);
    assert.deepEqual(
      replay.frames.filter((frame, index) => index > 0 &&
        frame.arrivals.length !== replay.frames[index - 1].arrivals.length).map(({ tick }) => tick),
      level.design.arrivalTicks,
    );
    if (level.budget != null) {
      assert.equal(Object.keys(tracks).length, level.budget, '见证用尽公开轨道额度');
    }
  });

  test(`第${level.id}关 ${level.title}｜关键反例触发预期的规则`, () => {
    assert.ok(level.counterexamples.length > 0);
    for (const counterexample of level.counterexamples) {
      const { paths, expect, name, tick, cell } = counterexample;
      const { edit, tracks } = draw(level, paths);
      if (tick == null) {
        assert.equal(edit?.code, expect, name);
        if (expect === 'budget') {
          const unlimited = { ...level, budget: null };
          const alternative = draw(unlimited, paths);
          assert.equal(alternative.edit, undefined, alternative.edit?.reason);
          assert.equal(simulate(unlimited, alternative.tracks).status, 'success', name);
        }
      } else {
        assert.equal(edit, undefined, edit?.reason);
        const replay = simulate(level, tracks);
        assert.equal(replay.status, 'failure', name);
        assert.equal(replay.error.code, expect, name);
        assert.equal(replay.error.tick, tick, name);
        if (cell) assert.ok(replay.error.cells.some(([x, y]) => x === cell[0] && y === cell[1]), name);
      }
    }
  });
}
