import assert from 'node:assert/strict';
import { open, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { renderCard } from '../../cards.mjs';
import {
  DIRS,
  applyStroke,
  cellKey,
  initialTracks,
  simulate,
  validateTracks,
} from '../../../../../godot/source/starport-convoy/model.js';
import {
  arrivalTicks,
  enumerateCombinations,
  enumeratePaths,
  modelLevel,
  normalizedResult,
} from './verify-convoy.mjs';

const ROOT = new URL('../', import.meta.url);
const DIRECTIONS = [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['W', -1, 0]];
const OPPOSITE = { N: 'S', E: 'W', S: 'N', W: 'E' };
const RULES_VERSION = 'godot/source/starport-convoy/model.js@d7a53219';
const BOUNDARY = 'Node真实模型功能证据；真人、视觉与Godot原生验收未运行。';

const path = (id, cells) => ({ id, cells });
const erase = (id, cells) => ({ id, cells, erase: true });
const point = (x, y) => [x, y];
const ship = (id, x, y) => ({ id, x, y });
const junction = (inputs, output) => ({ inputs, output });

function apply(level, tracks, operation) {
  const result = applyStroke(level, tracks, operation.cells, { erase: operation.erase === true });
  if (!result.ok && result.code === 'fixed') {
    for (let index = 1; index < operation.cells.length; index += 1) {
      const a = operation.cells[index - 1];
      const b = operation.cells[index];
      const d = DIRECTIONS.find(([, dx, dy]) => a[0] + dx === b[0] && a[1] + dy === b[1]);
      for (const [p, name] of [[a, d[0]], [b, OPPOSITE[d[0]]]]) {
        const key = cellKey(...p);
        const mask = level.fixed[key] ?? (level.junctions[key] ? [...level.junctions[key].inputs, level.junctions[key].output].reduce((sum, n) => sum | DIRS[n], 0) : null);
        if (mask != null && !(mask & DIRS[name])) console.error('fixed mismatch', key, name, mask);
      }
    }
  }
  assert.ok(result.ok, `${level.localId}/${operation.id || 'operation'} rejected: ${result.code}; cells=${JSON.stringify(operation.cells)}; fixed=${JSON.stringify(level.fixed)}`);
  return result.tracks;
}

function applyAll(level, routes, tracks = {}) {
  return routes.reduce((current, operation) => apply(level, current, operation), tracks);
}

function masksForPaths(paths, junctions) {
  const fixed = {};
  const degree = (mask) => DIRECTIONS.reduce((sum, [name]) => sum + ((mask & DIRS[name]) ? 1 : 0), 0);
  for (const cells of paths) {
    for (let index = 0; index < cells.length - 1; index += 1) {
      const a = cells[index];
      const b = cells[index + 1];
      const direction = DIRECTIONS.find(([, dx, dy]) => a[0] + dx === b[0] && a[1] + dy === b[1]);
      assert.ok(direction, `non-adjacent fixed path ${JSON.stringify([a, b])}`);
      for (const [p, name] of [[a, direction[0]], [b, OPPOSITE[direction[0]]]]) {
        const key = cellKey(...p);
        if (junctions[key]) continue;
        fixed[key] = (fixed[key] || 0) | DIRS[name];
      }
    }
  }
  for (const [key, mask] of Object.entries(fixed)) assert.ok(degree(mask) <= 2, `fixed degree exceeded at ${key}`);
  return fixed;
}

function differenceOperations(level, current, target, solutionRoutes) {
  const operations = [];
  for (const [key, mask] of Object.entries(current)) {
    if (target[key] === mask) continue;
    operations.push({
      id: `remove-${key}`,
      cells: [key.split(',').map(Number)],
      erase: true,
    });
  }
  operations.push(...solutionRoutes.map((route) => ({ ...route, id: `recover-${route.id}` })));
  return operations;
}

function hasSwap(result) {
  const attempts = result.error?.attempts || [];
  return attempts.some((a, index) => attempts.slice(index + 1).some((b) =>
    a.to[0] === b.from[0] && a.to[1] === b.from[1] && b.to[0] === a.from[0] && b.to[1] === a.from[1]));
}

function resultSummary(result) {
  if (!result) return '';
  const error = result.error || {};
  return `code=${error.code || result.code}; tick=${error.tick ?? null}; cells=${JSON.stringify(error.cells || [])}; attempts=${JSON.stringify(error.attempts || [])}; frames=${result.frames?.length || 0}; arrivals=${JSON.stringify(result.arrivals || [])}`;
}

function createCard(level, spec, solution) {
  const prefix = level.localId;
  const order = level.order.join(' → ');
  const arrivals = level.order.map((id) => `${id}=t${level.arrivalTicks[id]}`).join('，');
  const paths = Object.entries(level.evidence.pathCounts).map(([id, count]) => `${id}: ${count} 条 / ${level.evidence.pathLengths[id].join('/')} 拍`).join('；');
  const caseLines = level.counterexamples.map((entry) => {
    const r = entry.result;
    const extra = entry.phase === 'budget'
      ? `无预算时端口合法，实际占格 **${entry.evidence.greedyUsedCells} = budget${entry.evidence.greedyUsedCells - level.budget > 0 ? '+' + (entry.evidence.greedyUsedCells - level.budget) : ''}**；预算拒绝为 tick0/0帧。`
      : entry.phase === 'edit'
        ? '这是编辑阶段原子拒绝，tick=null，不伪造仿真拍。'
        : `最后合法帧后冻结于 **t${r.tick}**，完整 attempts 已存入 JSON。`;
    return `**${entry.id}**：\`${r.code}\`，tick=${r.tick === null ? 'null' : 't' + r.tick}，cells=${JSON.stringify(r.cells)}，frames=${r.frames}，arrivals=${JSON.stringify(r.arrivals)}。${extra} 从失败盘或拒绝所保留的轨执行 ${entry.recovery.operations.length} 笔局部拆接，恢复到作者成功轨并再次实跑成功。`;
  });
  const proof = level.evidence.budgetProof
    ? `穷举 ${level.evidence.budgetProof.combinations} 个简单路径组合，${spec.unrestrictedBudgetProof ? '无预算端口有效' : '预算内有效'} ${level.evidence.budgetProof.validConfigurations}，成功 ${level.evidence.budgetProof.successfulConfigurations}，成功成本 ${JSON.stringify(level.evidence.budgetProof.successfulCosts)}；因此仅就当前模型证明 **B_min=${level.evidence.budgetProof.minimumEditableCells}**。这不是路线最优或唯一解认证。`
    : level.budget == null
      ? '本题无占格预算。路径枚举用于反旷野与证据复核，不构成路线最优或唯一解认证。'
      : `预算见证实际 ${level.evidence.solutionUsedCells}/${level.budget} 格；最少占格标记 **unproven**，未把较少用轨见证冒充 B_min。`;
  const section = (heading, ...blocks) => ({heading, blocks});
  return {
    id: prefix,
    title: `${prefix.slice(4).toUpperCase()} · ${level.title}`,
    objective: section('1. 核心命题', spec.core),
    prerequisites: section('2. 前置与非同构', `${spec.nonIsomorphic} 难度标签 **${spec.difficulty}** 是设计档位，不是真人实测。规范化去重同时比较旋转/镜像、平移、艇身份、固定轨、汇口、初轨、目标队列和预算。`),
    configuration: section('3. 配置索引', {items: [
      `题面：\`levels/${prefix}.json\`，${level.w}×${level.h}；起点 ${level.ships.map((s) => `${s.id}=(${s.x},${s.y})`).join('，')}；出口 (${level.exit.x},${level.exit.y})；目标 ${order}。`,
      `汇口：${Object.entries(level.junctions).map(([key, j]) => `${key}: ${j.inputs.join('/')}→${j.output}`).join('；') || '无'}；固定设施 ${Object.keys(level.fixed).length} 格，初轨 ${Object.keys(level.initial).length} 格；预算 ${level.budget == null ? '无' : level.budget + ' 个可编辑格'}。`,
      `作者路线逐格存于 \`routes\`：${level.routes.map((r) => `${r.id}${r.erase ? '(erase)' : ''}=${JSON.stringify(r.cells)}`).join('；')}。`,
    ]}),
    witness: section('4. 合法见证与到达拍', `真实 \`applyStroke\` 逐笔重建后 \`validateTracks.ok=true\`、\`simulate=success\`。首次归队帧派生：**${arrivals}**；总 ${solution.ticks} 拍，arrivals=[${solution.arrivals.join(',')}]。作者解使用 ${level.evidence.solutionUsedCells} 个可编辑格，其它合法路线同样接受，\`optimality=unproven\`。`),
    failures: section('5. 直觉翻车反例与精确冻结拍/恢复', {items: caseLines}),
    evidence: section('6. 证据与反逃课', `简单路径枚举：${paths}。${proof}`,
      `${spec.antiSkip} 所有错误 code/tick/cells/attempts 与恢复轨由共用 verifier 对真实模型逐字段复核；真人、视觉、Godot 原生和实体触控均未运行。`),
    hints: section('7. L1观察/L2关系/L3动作', {items: [
      `**L1 观察：** ${level.hints[0].replace(/^L1[：:]\s*/, '')}`,
      `**L2 关系：** ${level.hints[1].replace(/^L2[：:]\s*/, '')}`,
      `**L3 动作：** ${level.hints[2].replace(/^L3[：:]\s*/, '')}`,
    ]}),
    viewport: section('8. 320×568全图直编自检', `按 44 px 正方格，${level.w}×${level.h} 净棋盘为 **${level.w * 44}×${level.h * 44} px**；所有起点、汇口、障碍和出口同屏。编辑、超额拒绝、失败定位和恢复共用相同格尺，无缩放、平移或移图。此项只是配置尺寸自检，不冒充真实运行截图或实体触控通过。`),
  };
}

function buildLevel(spec) {
  const junctions = spec.junctions || {};
  const fixedPaths = spec.fixedPaths || [];
  const fixed = { ...masksForPaths(fixedPaths, junctions), ...(spec.fixed || {}) };
  for (const id of spec.freeSources || []) {
    const source = spec.ships.find((entry) => entry.id === id);
    delete fixed[cellKey(source.x, source.y)];
  }
  for (const key of spec.freeCells || []) delete fixed[key];
  const allowed = new Set();
  const addCells = (cells) => cells.forEach((p) => allowed.add(cellKey(...p)));
  fixedPaths.forEach(addCells);
  addCells(spec.openCells || []);
  Object.keys(fixed).forEach((key) => allowed.add(key));
  Object.keys(junctions).forEach((key) => allowed.add(key));
  spec.solution.forEach((route) => addCells(route.cells));
  for (const item of spec.cases) {
    if (item.phase !== 'edit') (item.routes || []).forEach((route) => addCells(route.cells));
    (item.priorRoutes || []).forEach((route) => addCells(route.cells));
  }
  (spec.initialRoutes || []).forEach((route) => addCells(route.cells));
  spec.ships.forEach((s) => allowed.add(cellKey(s.x, s.y)));
  allowed.add(cellKey(spec.exit.x, spec.exit.y));
  const extraBlocks = new Set((spec.extraBlocks || []).map((p) => cellKey(...p)));
  const blocks = [];
  for (let y = 0; y < spec.h; y += 1) for (let x = 0; x < spec.w; x += 1) {
    const key = cellKey(x, y);
    if (!allowed.has(key) || extraBlocks.has(key)) blocks.push([x, y]);
  }
  const level = {
    localId: spec.id,
    title: spec.title,
    levelVersion: 1,
    rulesVersion: RULES_VERSION,
    evidenceBoundary: BOUNDARY,
    optimality: 'unproven',
    human: 'not-run',
    w: spec.w,
    h: spec.h,
    ships: spec.ships,
    order: spec.order,
    exit: spec.exit,
    blocks,
    fixed,
    junctions,
    initial: {},
    budget: spec.budget ?? null,
    routes: [],
    arrivalTicks: {},
    counterexamples: [],
    hints: spec.hints,
    evidence: {},
  };
  const target = modelLevel(level);
  const unlimited = { ...target, budget: null };
  level.initial = applyAll(unlimited, spec.initialRoutes || []);
  target.initial = level.initial;
  unlimited.initial = level.initial;
  assert.ok(validateTracks(target, level.initial).ok, `${spec.id} initial invalid`);

  const solutionTracks = applyAll(target, spec.solution, level.initial);
  level.routes = differenceOperations(target, level.initial, solutionTracks, spec.solution);
  const rebuiltSolution = applyAll(target, level.routes, initialTracks(target));
  assert.deepEqual(rebuiltSolution, solutionTracks, `${spec.id} solution reconstruction mismatch`);
  const solution = simulate(target, rebuiltSolution);
  assert.equal(solution.status, 'success', `${spec.id} solution: ${resultSummary(solution)}`);
  level.arrivalTicks = arrivalTicks(solution, level.ships);
  assert.deepEqual(solution.arrivals, level.order, `${spec.id} arrival order mismatch`);

  for (const item of spec.cases) {
    const entry = { id: item.id, phase: item.phase };
    let failedTracks;
    let preservedTracks;
    let observed;
    if (item.phase === 'simulate') {
      if (item.fromInitial) {
        entry.routes = [];
        failedTracks = initialTracks(target);
      } else {
        entry.routes = differenceOperations(target, level.initial, applyAll(unlimited, item.routes), item.routes);
        failedTracks = applyAll(target, entry.routes, initialTracks(target));
      }
      preservedTracks = failedTracks;
      observed = simulate(target, failedTracks);
      assert.equal(observed.status, 'failure', `${spec.id}/${item.id} unexpectedly succeeded`);
      assert.equal(observed.error.code, item.code, `${spec.id}/${item.id}: ${resultSummary(observed)}`);
      entry.result = normalizedResult(observed, item.phase);
    } else if (item.phase === 'edit') {
      const prior = differenceOperations(target, level.initial, applyAll(unlimited, item.priorRoutes || []), item.priorRoutes || []);
      entry.routes = [...prior, item.rejected];
      preservedTracks = applyAll(target, prior, initialTracks(target));
      const rejection = applyStroke(target, preservedTracks, item.rejected.cells, { erase: item.rejected.erase === true });
      assert.equal(rejection.ok, false, `${spec.id}/${item.id} edit unexpectedly accepted`);
      assert.equal(rejection.code, item.code, `${spec.id}/${item.id} wrong edit code`);
      assert.deepEqual(rejection.tracks, preservedTracks, `${spec.id}/${item.id} edit not atomic`);
      observed = rejection;
      entry.result = normalizedResult(rejection, item.phase);
    } else {
      entry.greedy = true;
      entry.routes = differenceOperations(unlimited, level.initial, applyAll(unlimited, item.routes), item.routes);
      const prior = entry.routes.slice(0, -1);
      const rejected = entry.routes.at(-1);
      preservedTracks = applyAll(target, prior, initialTracks(target));
      const rejection = applyStroke(target, preservedTracks, rejected.cells, { erase: rejected.erase === true });
      assert.equal(rejection.ok, false, `${spec.id}/${item.id} final greedy stroke unexpectedly accepted`);
      assert.equal(rejection.code, 'budget', `${spec.id}/${item.id} wrong greedy rejection ${rejection.code}`);
      assert.deepEqual(rejection.tracks, preservedTracks, `${spec.id}/${item.id} budget rejection not atomic`);
      failedTracks = applyAll(unlimited, entry.routes, initialTracks(unlimited));
      assert.ok(validateTracks(unlimited, failedTracks).ok, `${spec.id}/${item.id} greedy geometry invalid`);
      assert.equal(validateTracks(target, failedTracks).code, 'budget');
      const cost = Object.keys(failedTracks).length;
      assert.ok([level.budget + 1, level.budget + 2].includes(cost), `${spec.id}/${item.id} greedy cost ${cost}, budget ${level.budget}`);
      observed = simulate(target, failedTracks);
      entry.result = normalizedResult(observed, item.phase);
      entry.evidence = { greedyUsedCells: cost };
    }
    if (item.assert) item.assert(observed, level);
    const recovery = differenceOperations(target, preservedTracks, solutionTracks, spec.solution);
    const recoveredTracks = applyAll(target, recovery, preservedTracks);
    assert.deepEqual(recoveredTracks, solutionTracks, `${spec.id}/${item.id} recovery mismatch`);
    const recovered = simulate(target, recoveredTracks);
    assert.equal(recovered.status, 'success', `${spec.id}/${item.id} recovery failed`);
    entry.recovery = { operations: recovery, arrivalTicks: arrivalTicks(recovered, level.ships) };
    level.counterexamples.push(entry);
  }

  const enumeration = enumerateCombinations(spec.unrestrictedBudgetProof ? unlimited : target);
  level.evidence = {
    solutionUsedCells: Object.keys(solutionTracks).length,
    minimum: spec.proveBudget ? 'proven' : 'unproven',
    pathCounts: enumeration.pathCounts,
    pathLengths: enumeration.pathLengths,
    ...(spec.evidence ? spec.evidence({ level, solution, enumeration, cases: level.counterexamples }) : {}),
    antiSkip: spec.antiSkip,
    viewport: {
      width: 320,
      height: 568,
      cell: 44,
      boardWidth: level.w * 44,
      boardHeight: level.h * 44,
      scaling: 'none',
      panning: 'none',
      status: 'self-check',
    },
  };
  if (spec.proveBudget) {
    assert.ok(enumeration.minimumEditableCells != null, `${spec.id} has no enumerated success`);
    if (spec.unrestrictedBudgetProof) level.evidence.budgetOffset = level.budget - enumeration.minimumEditableCells;
    level.evidence.budgetProof = {
      combinations: enumeration.combinations,
      validConfigurations: enumeration.validConfigurations,
      successfulConfigurations: enumeration.successfulConfigurations,
      successfulCosts: enumeration.successfulCosts,
      minimumEditableCells: enumeration.minimumEditableCells,
      initialEditableCells: Object.keys(level.initial).length,
      proof: 'exhaustive-simple-path-combinations-no-extraneous-cells-in-a-minimal-layout',
    };
    assert.ok(level.budget === enumeration.minimumEditableCells || level.budget === enumeration.minimumEditableCells + 1, `${spec.id} budget does not match proved B_min`);
  }
  for (const s of level.ships) {
    if (spec.debug) console.log(spec.id, s.id, JSON.stringify(enumeratePaths(target, s)));
    const lengths = enumeration.pathLengths[s.id];
    assert.ok(lengths.length <= 3, `${spec.id}/${s.id} too many length tiers ${lengths}`);
    if (enumeration.pathCounts[s.id] > 1) assert.ok(lengths.length >= 2, `${spec.id}/${s.id} has paths but one length tier`);
  }
  if (spec.check) spec.check({ level, solution, enumeration });
  return { level, spec, enumeration, solution };
}

function standardTail(j, tail, exit) {
  return [[j, ...tail, exit]];
}

const CH2 = [
  {
    id: 'ch2-c07', title: '同格与换位都不行', difficulty: 'D2', w: 6, h: 5,
    ships: [ship('a', 0, 2), ship('b', 3, 1), ship('c', 5, 0)], order: ['c', 'b', 'a'], exit: { x: 5, y: 2 },
    junctions: { '2,2': junction(['W', 'N'], 'E'), '4,2': junction(['W', 'N'], 'E') },
    freeSources: ['a', 'c'],
    fixedPaths: [
      [[3,1],[2,1],[2,2],[3,2],[4,2],[5,2]],
      [[5,0],[5,1],[4,1],[4,2],[5,2]],
      [[0,2],[0,1],[0,0],[1,0],[2,0],[3,0],[4,0],[5,0]],
    ],
    solution: [
      path('a-plus2', [[0,2],[0,3],[1,3],[1,2],[2,2],[3,2],[4,2],[5,2]]),
      path('b-fixed', [[3,1],[2,1],[2,2],[3,2],[4,2],[5,2]]),
      path('c-fixed-window', [[5,0],[5,1],[4,1],[4,2],[5,2]]),
    ],
    cases: [
      { id: 'same-target-collision', phase: 'simulate', code: 'collision', routes: [
        path('a-direct', [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2]]),
        path('b-fixed', [[3,1],[2,1],[2,2],[3,2],[4,2],[5,2]]),
        path('c-window', [[5,0],[5,1],[4,1],[4,2],[5,2]]),
      ], assert: (r) => assert.deepEqual(r.error.cells, [[2,2]]) },
      { id: 'opposite-swap-collision', phase: 'simulate', code: 'collision', routes: [
        path('a-to-c-head-on', [[0,2],[0,1],[0,0],[1,0],[2,0],[3,0],[4,0],[5,0]]),
        path('b-fixed', [[3,1],[2,1],[2,2],[3,2],[4,2],[5,2]]),
      ], assert: (r) => {
        assert.ok(hasSwap(r));
      } },
    ],
    core: '三艇双汇口的高固定度题面中，同色艇对真实同拍进入第一汇口；另一异色艇对沿同边对向交换。两种空间事务都为 collision，但 attempts 的来去格不同。',
    nonIsomorphic: '前置 C03 的到达冲突。依据 2026-11-28 制作人例外，C07 从两艇改为三艇双汇口，用不同 checkerboard 奇偶色艇对分别证明同格与换位；其余轨道高度固定，不把第三艇变成新的全支路编排负担。',
    antiSkip: 'C07 例外已写入蓝图；verifier 分别断言同目标格和沿同边交换，不能只凭相同 collision 代码混过。',
    hints: ['L1：先看两艇下一拍要去的格，再看它们是否沿同一条边互换位置。', 'L2：同色艇对可同格相遇，异色艇对可对向交换；这不是两种可以随意混用的失败。', 'L3：给左侧艇保留下方小弯，第三艇沿既定窗口进第二口。'],
  },
  {
    id: 'ch2-c09', title: '两边都绕，还是同拍', difficulty: 'D3', w: 6, h: 6,
    ships: [ship('a', 1, 2), ship('b', 3, 0)], order: ['a', 'b'], exit: { x: 5, y: 2 },
    junctions: { '3,2': junction(['W', 'N'], 'E') },
    fixedPaths: standardTail([3,2], [[4,2]], [5,2]),
    solution: [
      path('a-direct', [[1,2],[2,2],[3,2],[4,2],[5,2]]),
      path('b-plus2', [[3,0],[4,0],[4,1],[3,1],[3,2],[4,2],[5,2]]),
    ],
    cases: [
      { id: 'direct-same-tick', phase: 'simulate', code: 'collision', routes: [
        path('a-direct', [[1,2],[2,2],[3,2],[4,2],[5,2]]),
        path('b-direct', [[3,0],[3,1],[3,2],[4,2],[5,2]]),
      ] },
      { id: 'both-plus2-still-same-tick', phase: 'simulate', code: 'collision', routes: [
        path('a-plus2', [[1,2],[1,3],[2,3],[2,2],[3,2],[4,2],[5,2]]),
        path('b-plus2', [[3,0],[4,0],[4,1],[3,1],[3,2],[4,2],[5,2]]),
      ] },
    ],
    core: '两条支路同时增加两格会把同拍冲突整体后移，相对拍差仍为零；只给上方艇加两格才形成安全先后。',
    nonIsomorphic: '前置 C03/C04 的单艇调时。本题两支路都可编辑，必须识别“同增保拍差”，而不是重复固定先到艇的三档教学。',
    antiSkip: 'verifier 要求 direct/direct 与 +2/+2 都是真实 collision，并检查成功只让指定艇净增 2 格。',
    hints: ['L1：分别数两艇到汇口的距离，再看同加两格后它们在哪一拍相遇。', 'L2：两边同增不会改相对间隔；只改关键一侧才会错拍。', 'L3：左艇保持直达，上艇向右绕一小弯再回北口。'],
  },
  {
    id: 'ch2-c10', title: '跟着前艇走', difficulty: 'D1', w: 5, h: 5,
    ships: [ship('a', 0, 2), ship('b', 1, 0)], order: ['a', 'b'], exit: { x: 4, y: 2 },
    junctions: { '2,2': junction(['W', 'N'], 'E') },
    freeSources: ['a', 'b'], freeCells: ['2,0', '2,1'], openCells: [[3,0],[3,1]],
    fixedPaths: [
      [[0,2],[1,2],[2,2],[3,2],[4,2]],
      [[1,0],[2,0],[2,1],[2,2],[3,2],[4,2]],
      [[0,2],[0,1],[1,1],[1,0]],
    ],
    solution: [
      path('a-short', [[0,2],[1,2],[2,2],[3,2],[4,2]]),
      path('b-follow', [[1,0],[2,0],[2,1],[2,2],[3,2],[4,2]]),
    ],
    cases: [
      { id: 'same-tick-swap-control', phase: 'simulate', code: 'collision', routes: [
        path('head-on-control', [[0,2],[0,1],[1,1],[1,0]]),
      ], assert: (r) => {
        assert.ok(hasSwap(r));
      } },
    ],
    core: '前艇四拍、后艇五拍归队；一拍差足以让后艇在前艇离格时同向进入，不必再画平行路。独立反例用同一对异色艇证明同拍对向交换仍会冲突。',
    nonIsomorphic: '前置 C08 的一拍跟车。本题保持 5×5，放开上侧两格连接并提供一处 +2 小弯，B 可选五拍或七拍到达；五拍已能安全跟车，无需额外绕路。正解直接复用窄轨；与 C07 的三艇双反例和 C08 的错序修复均不同。',
    antiSkip: 'verifier 枚举 B 的 5/7 两档并验证均有合法成功配置；检查作者短路成功帧确有同向一拍跟车，反例 attempts 确有对向交换；没有伪造同格奇偶。',
    hints: ['L1：看前艇离开共享格的同一拍，后艇是否已经能进入该格。', 'L2：一拍差足够同向跟车；对向进入同一条边仍不行。', 'L3：上艇向右再向下接北口，不再加弯。'],
  },
  {
    id: 'ch2-c11', title: '不撞，还要按序', difficulty: 'D4', w: 6, h: 6,
    ships: [ship('a', 0, 2), ship('b', 4, 2)], order: ['a', 'b'], exit: { x: 2, y: 5 },
    junctions: { '2,2': junction(['W', 'E'], 'S') },
    fixedPaths: [[[2,2],[2,3],[2,4],[2,5]]],
    solution: [
      path('a-direct', [[0,2],[1,2],[2,2],[2,3],[2,4],[2,5]]),
      path('b-upper-bend', [[4,2],[4,1],[3,1],[3,2],[2,2],[2,3],[2,4],[2,5]]),
    ],
    cases: [
      { id: 'space-collision', phase: 'simulate', code: 'collision', routes: [
        path('a-direct', [[0,2],[1,2],[2,2],[2,3],[2,4],[2,5]]),
        path('b-direct', [[4,2],[3,2],[2,2],[2,3],[2,4],[2,5]]),
      ] },
      { id: 'no-collision-but-order', phase: 'simulate', code: 'order', routes: [
        path('a-lower-bend', [[0,2],[0,3],[1,3],[1,2],[2,2],[2,3],[2,4],[2,5]]),
        path('b-direct', [[4,2],[3,2],[2,2],[2,3],[2,4],[2,5]]),
      ] },
    ],
    core: '左右两艇相向接入同一汇口，再共同向下出港。双直路同拍相撞；只绕左艇虽避开相撞，却让右艇抢先。只给右艇上弯才同时满足空间与队序。',
    nonIsomorphic: '保留 C09 后的双条件 D4 命题，但改为 W/E 对向入口、向南长尾线和上下分置的两个弯；不是 C09 的直角来路平移或换固定轨。',
    antiSkip: '真实双直路 collision、只延迟 A 的 order、只延迟 B 的成功分别回放，成功为 A:t5、B:t7。',
    hints: ['L1：先看左右艇是否同拍到汇口，再看向下出口要求谁先到。', 'L2：给左艇绕弯能避开相撞，却会让右艇抢先；避碰和归队次序需要同时满足。', 'L3：左艇直接进西口，右艇先向上绕两格，再从东口进入。'],
  },  {
    id: 'ch2-c12', title: '先改方向，再调拍差', difficulty: 'D4', w: 6, h: 6,
    ships: [ship('a', 0, 4), ship('b', 3, 0)], order: ['a', 'b'], exit: { x: 5, y: 3 },
    junctions: { '4,3': junction(['W', 'N'], 'E') },
    freeSources: ['a'],
    fixed: { '0,3': 5, '0,0': 6, '1,0': 10, '1,2': 9, '1,1': 12, '2,1': 3, '3,1': 9 },
    fixedPaths: [
      [[4,3],[5,3]],
      [[0,4],[1,4],[2,4],[2,3],[3,3],[4,3],[5,3]],
    ],
    solution: [
      path('a-west-input', [[0,4],[1,4],[2,4],[2,3],[3,3],[4,3],[5,3]]),
      path('b-north-plus2', [[3,0],[4,0],[5,0],[5,1],[4,1],[4,2],[4,3],[5,3]]),
    ],
    cases: [
      { id: 'old-head-on-swap', phase: 'simulate', code: 'collision', routes: [
        path('head-on-direct', [[0,4],[0,3],[0,2],[0,1],[0,0],[1,0],[2,0],[3,0]]),
      ], assert: (r) => {
        assert.ok(hasSwap(r));
      } },
      { id: 'both-longer-still-head-on', phase: 'simulate', code: 'collision', routes: [
        path('head-on-both-plus2', [[0,4],[0,3],[0,2],[1,2],[1,1],[0,1],[0,0],[1,0],[2,0],[2,1],[3,1],[3,0]]),
      ], assert: (r) => {
        assert.ok(hasSwap(r));
      } },
      { id: 'right-input-wrong-order', phase: 'simulate', code: 'order', routes: [
        path('a-west-input', [[0,4],[1,4],[2,4],[2,3],[3,3],[4,3],[5,3]]),
        path('b-north-direct', [[3,0],[4,0],[4,1],[4,2],[4,3],[5,3]]),
      ] },
    ],
    core: '旧窄道的对向交换不能靠两边一起加弯解决；先改成合法汇口输入，再处理直达错序，最后只给后艇加两格形成同向跟车。',
    nonIsomorphic: '综合 C07/C09/C11，但按“方向→次序→拍差”串联三个真实失败盘。它与 C06 的逆向 broken 不同，这里先冻结对向 collision。',
    antiSkip: 'verifier 要求两个换位 attempts 都是真实对向交换，第三盘必须实际为 order；最终成功到达一拍相隔。',
    hints: ['L1：先看旧廊两艇是否正沿同边对向交换，不要急着数总长。', 'L2：同加两格保留对向关系；换入口后还要另查归队次序。', 'L3：左艇接西口，上艇向右下绕两格后接北口。'],
  },
];

const CH3 = [
  {
    id: 'ch3-c13', title: '两次汇合，两道判断', difficulty: 'D1', w: 6, h: 5,
    ships: [ship('a', 0, 2), ship('b', 2, 0), ship('c', 5, 4)], order: ['a', 'c', 'b'], exit: { x: 5, y: 2 },
    junctions: { '2,2': junction(['W', 'N'], 'E'), '4,2': junction(['W', 'S'], 'E') },
    fixedPaths: [
      [[0,2],[0,3],[1,3],[1,2],[2,2],[3,2],[4,2],[5,2]],
      [[5,4],[4,4],[3,4],[2,4],[2,3],[3,3],[4,3],[4,2],[5,2]],
    ],
    solution: [
      path('a-fixed', [[0,2],[0,3],[1,3],[1,2],[2,2],[3,2],[4,2],[5,2]]),
      path('b-plus4', [[2,0],[3,0],[4,0],[4,1],[3,1],[2,1],[2,2],[3,2],[4,2],[5,2]]),
      path('c-fixed', [[5,4],[4,4],[3,4],[2,4],[2,3],[3,3],[4,3],[4,2],[5,2]]),
    ],
    cases: [
      { id: 'first-junction-same-tick', phase: 'simulate', code: 'collision', routes: [
        path('a-fixed', [[0,2],[0,3],[1,3],[1,2],[2,2],[3,2],[4,2],[5,2]]),
        path('b-plus2', [[2,0],[3,0],[3,1],[2,1],[2,2],[3,2],[4,2],[5,2]]),
        path('c-fixed', [[5,4],[4,4],[3,4],[2,4],[2,3],[3,3],[4,3],[4,2],[5,2]]),
      ], assert: (r) => assert.deepEqual(r.error.cells, [[2,2]]) },
      { id: 'downstream-order', phase: 'simulate', code: 'order', routes: [
        path('a-fixed', [[0,2],[0,3],[1,3],[1,2],[2,2],[3,2],[4,2],[5,2]]),
        path('b-direct', [[2,0],[2,1],[2,2],[3,2],[4,2],[5,2]]),
        path('c-fixed', [[5,4],[4,4],[3,4],[2,4],[2,3],[3,3],[4,3],[4,2],[5,2]]),
      ] },
    ],
    core: 'A/C 与共用尾线全固定，只读 B 的三档支路。+2 盘在第一汇口与 A 同拍；直达盘在最终出口抢先；+4 才形成 A、C、B。',
    nonIsomorphic: '前置 Ch2 的两艇冲突。首次三艇双汇口采用高固定度局部编辑，与 C14 的共用段群体延迟和 C18 的全支路自主编排不同。',
    antiSkip: 'verifier 要求第一口同目标格 collision 与最终出口 order 分别出现，并锁定 A/C 各一条固定来路。',
    hints: ['L1：先定位失败发生在第一汇口还是最终出口。', 'L2：B 的小弯只解决一种关系；还要检查下游 C 的插入窗口。', 'L3：B 沿顶排走到最右，再折回北口，保留其它固定轨。'],
  },
  {
    id: 'ch3-c15', title: '尾线空地救不了错序', difficulty: 'D2', w: 6, h: 6,
    ships: [ship('a', 0, 2), ship('b', 0, 0), ship('c', 0, 5)], order: ['a', 'c', 'b'], exit: { x: 5, y: 2 },
    junctions: { '1,2': junction(['W', 'N'], 'E'), '4,2': junction(['W', 'S'], 'N') },
    fixedPaths: [
      [[0,2],[1,2]],
      [[0,0],[0,1],[1,1],[1,2]],
      [[0,5],[1,5],[2,5],[3,5],[4,5],[4,4],[4,3],[4,2]],
    ],
    initialRoutes: [path('direct-shared-and-tail', [[1,2],[2,2],[3,2],[4,2],[4,1],[5,1],[5,2]])],
    solution: [
      erase('detach-direct-shared', [[2,2],[3,2]]),
      path('a-upstream-plus2', [[0,2],[1,2],[2,2],[2,3],[3,3],[3,2],[4,2],[4,1],[5,1],[5,2]]),
      path('b-upstream-plus2', [[0,0],[0,1],[1,1],[1,2],[2,2],[2,3],[3,3],[3,2],[4,2],[4,1],[5,1],[5,2]]),
      path('c-direct-tail', [[0,5],[1,5],[2,5],[3,5],[4,5],[4,4],[4,3],[4,2],[4,1],[5,1],[5,2]]),
    ],
    cases: [
      { id: 'initial-order', phase: 'simulate', code: 'order', fromInitial: true, routes: [] },
      { id: 'tail-plus2-still-order', phase: 'simulate', code: 'order', routes: [
        path('a-tail-plus2', [[0,2],[1,2],[2,2],[3,2],[4,2],[4,1],[4,0],[5,0],[5,1],[5,2]]),
        path('b-tail-plus2', [[0,0],[0,1],[1,1],[1,2],[2,2],[3,2],[4,2],[4,1],[4,0],[5,0],[5,1],[5,2]]),
        path('c-tail-plus2', [[0,5],[1,5],[2,5],[3,5],[4,5],[4,4],[4,3],[4,2],[4,1],[4,0],[5,0],[5,1],[5,2]]),
      ] },
    ],
    evidence: ({ level }) => ({
      tailExtension: {
        initialErrorTick: level.counterexamples[0].result.tick,
        tailOnlyErrorTick: level.counterexamples[1].result.tick,
        initialArrivals: level.counterexamples[0].result.arrivals,
        tailOnlyArrivals: level.counterexamples[1].result.arrivals,
        after: level.arrivalTicks,
      },
    }),
    core: '初局 B 已抢在 C 前归队。最终尾线加两格只让全体晚两拍，仍是 order；把两格花在上游共用段，才让 C 插到 A/B 之间。',
    nonIsomorphic: '与 C14 同样使用 +2，但新增最终尾线的真实空地诱饵；不同于 C14 只比较共用段前后，本题要求两盘 order 的失败拍与归队记录共同证明尾线平移无效。',
    antiSkip: 'verifier 实跑初局与尾线 +2 两盘 order，要求后者冻结恰晚两拍且先到艇也仅平移两拍；成功只能来自上游共用段调整。',
    hints: ['L1：比较初局和尾线绕长后的失败拍，看相对先后是否改变。', 'L2：最终尾线属于三艇，整体晚到不能让 C 插队；两汇口之间的段落才只属于 A/B。', 'L3：拆掉两汇口间的直轨并向下绕两格，最终尾线保持短接。'],
  },
  {
    id: 'ch3-c16', title: '上游就绪，绕过尾箱', difficulty: 'D1', w: 6, h: 5,
    ships: [ship('a', 0, 0), ship('b', 4, 0), ship('c', 0, 3)], order: ['a', 'c', 'b'], exit: { x: 5, y: 2 },
    junctions: { '1,0': junction(['W', 'E'], 'S'), '1,2': junction(['N', 'S'], 'E') },
    fixedPaths: [
      [[0,0],[1,0],[1,1],[1,2]],
      [[4,0],[3,0],[2,0],[1,0],[1,1],[1,2]],
      [[0,3],[0,4],[1,4],[1,3],[1,2]],
    ],
    extraBlocks: [[4,2]],
    solution: [
      path('a-tail-detour', [[0,0],[1,0],[1,1],[1,2],[2,2],[3,2],[3,1],[4,1],[5,1],[5,2]]),
      path('b-tail-detour', [[4,0],[3,0],[2,0],[1,0],[1,1],[1,2],[2,2],[3,2],[3,1],[4,1],[5,1],[5,2]]),
      path('c-tail-detour', [[0,3],[0,4],[1,4],[1,3],[1,2],[2,2],[3,2],[3,1],[4,1],[5,1],[5,2]]),
    ],
    cases: [
      { id: 'straight-tail-blocked', phase: 'edit', code: 'blocked', priorRoutes: [], rejected: path('blocked-tail', [[1,2],[2,2],[3,2],[4,2],[5,2]]) },
      { id: 'half-tail-broken', phase: 'simulate', code: 'broken', routes: [path('partial-tail', [[1,2],[2,2],[3,2]])] },
    ],
    core: '上游 A/C/B 的拍序和两座汇口全固定，只需把最终尾线绕过货箱。直穿在编辑阶段 blocked，半接在试跑阶段 broken，完整绕障后按既有队列完成。',
    nonIsomorphic: '前置 C15 的上游调时，但撤掉全部拍差分配；三艇来路各一条且固定，唯一可编辑命题是尾线空间绕障。',
    antiSkip: 'verifier 分别核验 blocked 原子拒绝、半接 broken 的真实冻结拍和三艇固定上游；成功拍只由完整尾线产生。',
    hints: ['L1：上游三艇已经按 A/C/B 排好，只需看第二汇口右侧的货箱。', 'L2：穿箱会被拒绝，停在箱前会断路；两种失败都不需要改上游。', 'L3：尾线先向右两格，再向上绕过箱子，最后接到右侧出口。'],
  },
  {
    id: 'ch3-c17', title: '同样两格，位置决定后果', difficulty: 'D4', w: 6, h: 6,
    ships: [ship('a', 1, 4), ship('b', 2, 1), ship('c', 5, 5)], order: ['c', 'a', 'b'], exit: { x: 4, y: 1 },
    junctions: { '0,3': junction(['N', 'S'], 'E'), '3,3': junction(['W', 'S'], 'E') },
    fixed: {
      '1,2': 6, '2,2': 12,
      '4,5': 10, '3,5': 10, '2,5': 3, '2,4': 6,
      '4,4': 9, '5,4': 5, '5,2': 5, '5,1': 12, '4,2': 5,
    },
    fixedPaths: [
      [[1,4],[0,4],[0,3]],
      [[2,1],[1,1],[0,1],[0,2],[0,3]],
    ],
    initialRoutes: [path('direct-shared-and-tail', [[0,3],[1,3],[2,3],[3,3],[4,3],[4,2],[4,1]])],
    solution: [
      erase('detach-direct-shared', [[1,3],[2,3]]),
      path('a-upstream-plus2', [[1,4],[0,4],[0,3],[1,3],[1,2],[2,2],[2,3],[3,3],[4,3],[4,2],[4,1]]),
      path('b-upstream-plus2', [[2,1],[1,1],[0,1],[0,2],[0,3],[1,3],[1,2],[2,2],[2,3],[3,3],[4,3],[4,2],[4,1]]),
      path('c-normal', [[5,5],[4,5],[3,5],[2,5],[2,4],[3,4],[3,3],[4,3],[4,2],[4,1]]),
    ],
    cases: [
      { id: 'tail-plus2-still-order', phase: 'simulate', code: 'order', routes: [
        path('a-tail-plus2', [[1,4],[0,4],[0,3],[1,3],[2,3],[3,3],[4,3],[5,3],[5,2],[5,1],[4,1]]),
        path('b-tail-plus2', [[2,1],[1,1],[0,1],[0,2],[0,3],[1,3],[2,3],[3,3],[4,3],[5,3],[5,2],[5,1],[4,1]]),
        path('c-tail-plus2', [[5,5],[4,5],[3,5],[2,5],[2,4],[3,4],[3,3],[4,3],[5,3],[5,2],[5,1],[4,1]]),
      ] },
      { id: 'tail-closed-loop-cycle', phase: 'simulate', code: 'cycle', routes: [
        path('a-direct-to-loop', [[1,4],[0,4],[0,3],[1,3],[2,3],[3,3]]),
        path('b-direct-to-loop', [[2,1],[1,1],[0,1],[0,2],[0,3],[1,3],[2,3],[3,3]]),
        path('c-bypass-exit', [[5,5],[5,4],[5,3],[5,2],[5,1],[4,1]]),
        path('tail-loop-a', [[3,3],[4,3],[4,4]]),
        path('tail-loop-b', [[4,4],[3,4],[3,3]]),
      ], assert: (r) => assert.deepEqual(r.arrivals, ['c']) },
    ],
    evidence: ({ level }) => ({
      cycleArrivals: level.counterexamples[1].result.arrivals,
      cycleErrorTick: level.counterexamples[1].result.tick,
      after: level.arrivalTicks,
    }),
    core: '同一笔 +2 放在上游共用段会让 C 先到、A/B 随后；放在最终尾线只会整体平移并继续 order。另一个真实控制盘让 C 先归队，再把尾线接回第二汇口形成闭环，由引擎报 cycle。',
    nonIsomorphic: '把 C14/C15 的段落归属放进同题直接对照，并增加真实 cycle。闭环控制明确让 C 走独立短路过口，避免用断路或错序冒充循环。',
    antiSkip: 'verifier 要求尾线 +2 为 order、闭环盘为 cycle 且 C 已合法首归队；成功帧必须证明 C/A/B，而非仅比较路径外观。',
    hints: ['L1：同样两格分别位于两汇口间和第二汇口后，标出它们各属于谁。', 'L2：上游只拖慢 A/B，尾线拖慢全部；闭环没有出口也不是可用绕路。', 'L3：从第一汇口向上绕到第二口西口，最终尾线保持直达。'],
  },
  {
    id: 'ch3-c18', title: '三艇，分两次排好', difficulty: 'D3', w: 6, h: 6,
    ships: [ship('a', 0, 2), ship('b', 2, 0), ship('c', 5, 4)], order: ['a', 'c', 'b'], exit: { x: 5, y: 2 },
    junctions: { '2,2': junction(['W', 'N'], 'E'), '4,2': junction(['W', 'S'], 'E') },
    fixedPaths: [],
    solution: [
      path('a-direct', [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2]]),
      path('b-plus2', [[2,0],[3,0],[3,1],[2,1],[2,2],[3,2],[4,2],[5,2]]),
      path('c-plus2', [[5,4],[5,5],[4,5],[4,4],[4,3],[4,2],[5,2]]),
    ],
    cases: [
      { id: 'upstream-same-tick', phase: 'simulate', code: 'collision', routes: [
        path('a-direct', [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2]]),
        path('b-direct', [[2,0],[2,1],[2,2],[3,2],[4,2],[5,2]]),
        path('c-plus2', [[5,4],[5,5],[4,5],[4,4],[4,3],[4,2],[5,2]]),
      ], assert: (r) => assert.deepEqual(r.error.cells, [[2,2]]) },
      { id: 'downstream-insertion-order', phase: 'simulate', code: 'order', routes: [
        path('a-direct', [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2]]),
        path('b-plus2', [[2,0],[3,0],[3,1],[2,1],[2,2],[3,2],[4,2],[5,2]]),
        path('c-direct', [[5,4],[4,4],[4,3],[4,2],[5,2]]),
      ] },
    ],
    core: '三艇全支路可编辑且无预算。先给 B 加两格修第一口同拍，再给 C 加两格，使它从抢在 A 前改为插到 A/B 之间。',
    nonIsomorphic: '不同于 C13–C17 的高固定度局部编辑，本题没有普通固定轨，B/C 都有真实两档支路；这是首次三艇全支路自主编排。',
    antiSkip: 'verifier 要求普通 fixed 为空、上游 collision 与下游 order 分开实跑，最终 A/C/B 到达拍全部从成功帧派生。',
    hints: ['L1：先只看 A/B 的第一汇口，再看 C 到第二汇口时目标队列轮到谁。', 'L2：先修上游同拍，再安排下游插入；两个两格属于不同艇。', 'L3：B 向右下绕一小弯，C 先向下再向左绕到南口。'],
  },
];

const CH4 = [
  {
    id: 'ch4-c19', title: '固定轨不计额度', difficulty: 'D2', w: 5, h: 5, budget: 3,
    ships: [ship('a', 0, 2)], order: ['a'], exit: { x: 3, y: 2 }, junctions: {},
    fixed: { '1,2': 10, '1,3': 10 }, fixedPaths: [],
    solution: [path('borrow-fixed', [[0,2],[1,2],[2,2],[3,2]])],
    cases: [
      { id: 'greedy-independent-detour', phase: 'budget', routes: [
        path('independent-detour', [[0,2],[0,3],[1,3],[2,3],[3,3],[3,2]]),
      ] },
    ],
    core: '预算只数可编辑占格。正解借免费固定横轨用 3/3 格；独立绕开主固定廊的几何合法路线为 5 格，恰超预算 2 格并由 validateTracks 拒绝。',
    nonIsomorphic: '前置 Ch2 的纯时序。首次引入单艇占格预算，不叠加冲突；两条不同固定横轨和 5×5 单出口结构与既有预算题不同。',
    antiSkip: 'verifier 在无预算副本验证贪心几何和端口，再用真实预算得到 tick0/0帧 budget；正解 3 格实跑成功，minimum 保持 unproven。',
    hints: ['L1：逐格数可编辑轨，固定横轨不占额度。', 'L2：独立绕路看似可行，但会多花两个可编辑格。', 'L3：从起点沿上排直走，借固定轨接到出口。'],
  },
  {
    id: 'ch4-c20', title: '共用免费段，省两份路', difficulty: 'D2', w: 6, h: 5, budget: 2,
    ships: [ship('a', 0, 2), ship('b', 3, 0)], order: ['b', 'a'], exit: { x: 5, y: 2 },
    junctions: { '3,2': junction(['W', 'N'], 'E') },
    fixed: { '1,2': 10, '1,3': 10 },
    fixedPaths: [[[3,0],[3,1],[3,2],[4,2],[5,2]]],
    solution: [
      path('a-short-shared', [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2]]),
      path('b-fixed-shared', [[3,0],[3,1],[3,2],[4,2],[5,2]]),
    ],
    cases: [
      { id: 'greedy-independent-branches', phase: 'budget', routes: [
        path('b-fixed-shared', [[3,0],[3,1],[3,2],[4,2],[5,2]]),
        path('a-independent-plus2', [[0,2],[0,3],[1,3],[2,3],[2,2],[3,2],[4,2],[5,2]]),
      ] },
    ],
    core: 'B 的全轨和共享尾线固定免费，A 只需 2/2 个可编辑格短接。A 的独立长支路在无预算时端口合法，却使总数到 4 格，恰超 2 格。',
    nonIsomorphic: '前置 C19 的单艇免费轨。本题新增第二艇与固定汇口，重点是两艇读取同一免费设施，且 B/A 到达拍仍由 simulate 判定。',
    antiSkip: '预算反例最后一笔真实原子拒绝并保留 B 的既有布局；正解 B:t4、A:t5 同向跟车，固定尾线只计一次且为零额度。',
    hints: ['L1：看两艇经过的固定尾线，它不需要重复铺也不花额度。', 'L2：A 的长弯会独立多花两格；先读共享设施再决定支路。', 'L3：A 沿固定横轨短接西口，B 保持旧轨。'],
  },
  {
    id: 'ch4-c22', title: '多一格，也买不到绕弯', difficulty: 'D1', w: 5, h: 5, budget: 4,
    ships: [ship('a', 0, 2), ship('b', 1, 0)], order: ['a', 'b'], exit: { x: 4, y: 2 },
    junctions: { '2,2': junction(['W', 'N'], 'E') },
    fixedPaths: [[[0,2],[1,2],[2,2],[3,2],[4,2]]],
    solution: [
      path('a-fixed', [[0,2],[1,2],[2,2],[3,2],[4,2]]),
      path('b-direct-follow', [[1,0],[2,0],[2,1],[2,2],[3,2],[4,2]]),
    ],
    cases: [
      { id: 'one-extra-cell-broken', phase: 'simulate', code: 'broken', routes: [
        path('a-fixed', [[0,2],[1,2],[2,2],[3,2],[4,2]]),
        path('b-one-cell-stub', [[1,0],[2,0],[2,1],[3,1]]),
      ] },
      { id: 'greedy-independent-branch', phase: 'budget', routes: [
        path('a-fixed', [[0,2],[1,2],[2,2],[3,2],[4,2]]),
        path('b-independent-plus2', [[1,0],[0,0],[0,1],[1,1],[2,1],[2,2],[3,2],[4,2]]),
      ] },
    ],
    core: '正解只用 3/4 格，留下 1 格仍合法。网格有效绕行至少 +2；把多出的一格硬接到侧巷会真实 broken，独立长支路则为 5 格，恰超预算 1 格。',
    nonIsomorphic: '预算章的呼吸题。固定 A 与 B 的一拍跟车不引入新时序负担，专门区分“额度上限”与“必须用满”；不同于 C19/C20 的借固定轨教学。',
    antiSkip: 'verifier 断言成功成本严格等于 budget-1；一格侧巷在 4/4 内 broken，独立长路 5 格 budget 拒绝，三类结果不可互相替代。',
    hints: ['L1：先数正解实际占格，再注意预算只是上限。', 'L2：有效绕弯成对增加格数；单独一格侧巷不能改变奇偶，只会断路。', 'L3：B 向右再向下接北口，剩下的一格不用花。'],
  },
  {
    id: 'ch4-c23', title: '共用段的位置也值钱', difficulty: 'D4', w: 6, h: 6, budget: 9, proveBudget: true, unrestrictedBudgetProof: true,
    ships: [ship('a', 1, 0), ship('b', 5, 0), ship('c', 0, 4)], order: ['a', 'c', 'b'], exit: { x: 5, y: 3 },
    junctions: { '2,0': junction(['W', 'E'], 'S'), '2,3': junction(['N', 'S'], 'E') },
    freeSources: ['c'], freeCells: ['1,4'],
    fixedPaths: [
      [[1,0],[2,0]], [[5,0],[4,0],[3,0],[2,0]],
      [[0,4],[1,4],[1,5],[2,5],[3,5],[3,4],[2,4],[2,3]],
    ],
    solution: [
      path('a-upstream-plus2', [[1,0],[2,0],[2,1],[3,1],[3,2],[2,2],[2,3],[3,3],[4,3],[5,3]]),
      path('b-upstream-plus2', [[5,0],[4,0],[3,0],[2,0],[2,1],[3,1],[3,2],[2,2],[2,3],[3,3],[4,3],[5,3]]),
      path('c-short', [[0,4],[1,4],[1,5],[2,5],[3,5],[3,4],[2,4],[2,3],[3,3],[4,3],[5,3]]),
    ],
    cases: [
      { id: 'tail-spend-still-order', phase: 'simulate', code: 'order', routes: [
        path('a-tail-plus2', [[1,0],[2,0],[2,1],[2,2],[2,3],[3,3],[4,3],[4,2],[5,2],[5,3]]),
        path('b-tail-plus2', [[5,0],[4,0],[3,0],[2,0],[2,1],[2,2],[2,3],[3,3],[4,3],[4,2],[5,2],[5,3]]),
        path('c-tail-plus2', [[0,4],[1,4],[1,5],[2,5],[3,5],[3,4],[2,4],[2,3],[3,3],[4,3],[4,2],[5,2],[5,3]]),
      ] },
      { id: 'greedy-independent-c', phase: 'budget', routes: [
        path('a-upstream-plus2', [[1,0],[2,0],[2,1],[3,1],[3,2],[2,2],[2,3],[3,3],[4,3],[5,3]]),
        path('b-upstream-plus2', [[5,0],[4,0],[3,0],[2,0],[2,1],[3,1],[3,2],[2,2],[2,3],[3,3],[4,3],[5,3]]),
        path('c-independent-plus2', [[0,4],[0,3],[1,3],[1,4],[1,5],[2,5],[3,5],[3,4],[2,4],[2,3],[3,3],[4,3],[5,3]]),
      ] },
    ],
    core: '上口先把左右来艇折向下，下口再接从底部回来的 C。9 格额度用于两口间右绕才让 C 插入；同样两格花在右侧尾线仍错序。C 独立加绕则要 11 格。',
    nonIsomorphic: '保留共用段位置与预算分配的 D4 命题；两口纵向排列，分别 W/E→S 与 N/S→E，A/B 对向来自顶排、C 绕底部回接。不同于 C15 的同侧起点与横向双口。',
    antiSkip: '尾线与上游两版均 9 格，前者 order 后者 success；C 贪心 11 格被原子 budget 拒绝。最少占格由无预算完整路径组合穷举核验。',
    hints: ['L1：分清上口到下口的共用段、下口右侧的尾线和 C 的底部回路。', 'L2：尾线一起拖慢三艇，不会调整相对队列；两口之间绕行只拖慢 A/B。', 'L3：两口间向右绕两格，尾线向右直达，C 保持底部回路。'],
  },  {
    id: 'ch4-c24', title: '省在哪里，就调在哪里', difficulty: 'D4', w: 6, h: 6, budget: 12, proveBudget: true, unrestrictedBudgetProof: true,
    ships: [ship('a', 0, 3), ship('b', 2, 5), ship('c', 5, 1)], order: ['a', 'c', 'b'], exit: { x: 0, y: 1 },
    junctions: { '2,3': junction(['W', 'S'], 'N'), '2,1': junction(['S', 'E'], 'W') },
    fixedPaths: [[[2,3],[2,2],[2,1],[1,1],[0,1]]],
    solution: [
      path('a-short-shared', [[0,3],[1,3],[2,3],[2,2],[2,1],[1,1],[0,1]]),
      path('b-plus2', [[2,5],[3,5],[3,4],[2,4],[2,3],[2,2],[2,1],[1,1],[0,1]]),
      path('c-plus2', [[5,1],[5,2],[4,2],[4,1],[3,1],[2,1],[1,1],[0,1]]),
    ],
    cases: [
      { id: 'wrong-shared-order', phase: 'simulate', code: 'order', routes: [
        path('a-short-shared', [[0,3],[1,3],[2,3],[2,2],[2,1],[1,1],[0,1]]),
        path('b-plus2', [[2,5],[3,5],[3,4],[2,4],[2,3],[2,2],[2,1],[1,1],[0,1]]),
        path('c-direct', [[5,1],[4,1],[3,1],[2,1],[1,1],[0,1]]),
      ] },
      { id: 'greedy-independent-a', phase: 'budget', routes: [
        path('b-plus2', [[2,5],[3,5],[3,4],[2,4],[2,3],[2,2],[2,1],[1,1],[0,1]]),
        path('c-plus2', [[5,1],[5,2],[4,2],[4,1],[3,1],[2,1],[1,1],[0,1]]),
        path('a-independent-plus2', [[0,3],[0,4],[1,4],[1,3],[2,3],[2,2],[2,1],[1,1],[0,1]]),
      ] },
    ],
    core: '借免费竖轨上行后转向左侧出口，把省出的格留给底部 B 与右侧 C 调时。C 不绕会先到；A 也绕则从 11 格升到 13 格，超出 12 格额度。',
    nonIsomorphic: '保留双支路调时与共享省格 D4 命题；两口改为 W/S→N 与 S/E→W，尾线左转，起点在左、下、右三侧，弯道分别位于左下、右下和右侧，区别于 C18 的水平直通双口。',
    antiSkip: '成功 11/12，预算内短接 C 的反例 order，A 独立长路 13 格 budget。完整组合搜索证明 B_min 与公开预算的真实差额。',
    hints: ['L1：先看免费竖轨和左转尾线，再看底部 B 与右侧 C 的支路。', 'L2：省格和排队分别判断；C 要绕开抢先窗口，A 不必一起加长。', 'L3：A 直进西口，B 从右侧绕回南口，C 向下绕两格再进东口。'],
  },];

const c27A = [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2]];
const c27B = [[2,0],[3,0],[3,1],[2,1],[2,2],[3,2],[4,2],[5,2]];
const c27C = [[5,4],[5,5],[4,5],[4,4],[4,3],[5,3],[5,2]];
const c27ShortTail = [[5,1],[6,1],[6,0]];
const c27LongTail = [[5,1],[4,1],[4,0],[5,0],[6,0]];

const CH5 = [
  {
    id: 'ch5-c25', title: '一拍窗口里的插队', difficulty: 'D2', w: 7, h: 7,
    ships: [ship('a', 0, 2), ship('b', 2, 0), ship('c', 1, 4)], order: ['a', 'c', 'b'], exit: { x: 6, y: 2 },
    junctions: { '1,2': junction(['W', 'N'], 'E'), '5,2': junction(['W', 'S'], 'E') },
    freeSources: ['a'],
    fixedPaths: [
      [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]],
      [[2,0],[2,1],[1,1],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]],
      [[0,2],[0,3],[0,4]],
    ],
    fixed: { '0,4': DIRS.N | DIRS.E },
    solution: [
      path('a-fixed', [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]]),
      path('b-fixed', [[2,0],[2,1],[1,1],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]]),
      path('c-middle-window', [[1,4],[2,4],[3,4],[4,4],[5,4],[5,3],[5,2],[6,2]]),
    ],
    cases: [
      { id: 'old-link-head-on', phase: 'simulate', code: 'collision', routes: [
        path('head-on-old-link', [[0,2],[0,3],[0,4],[1,4]]),
        path('b-fixed', [[2,0],[2,1],[1,1],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]]),
      ] },
      { id: 'extra-bend-misses-window', phase: 'simulate', code: 'order', routes: [
        path('a-fixed', [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]]),
        path('b-fixed', [[2,0],[2,1],[1,1],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]]),
        path('c-too-late', [[1,4],[1,5],[2,5],[2,4],[3,4],[4,4],[5,4],[5,3],[5,2],[6,2]]),
      ] },
    ],
    core: '固定 A/B 留出 t6 与 t8 之间唯一一拍；C 接下方短廊恰在 t7 归队。沿旧左廊让 A/C 相向会换位相撞；额外绕两格又错过窗口，让 B 抢先。',
    nonIsomorphic: 'D2 保持高固定度读窗：A/B 各一条出港路径，C 只在 7/9 拍两档中判断。C 改在下侧近端，目标确为 A/C/B，与 C28 的末尾跟车不同。',
    antiSkip: '奇偶色不同的 A/C 用真实对向换位证明 collision，不能伪造同格相撞；另有 +2 错序对照。成功帧严格为 A:t6、C:t7、B:t8。',
    hints: ['L1：A 在第六拍、B 在第八拍归队，中间只留一拍给 C。', 'L2：沿旧廊相向会撞；继续加弯又会错过窗口。先读方向，再选正好到达的支路。', 'L3：A 向右接固定主轨，C 沿下方短廊向右，再向上接第二口。'],
  },  {
    id: 'ch5-c26', title: '换入口，队列大反转', difficulty: 'D2', w: 7, h: 7,
    ships: [ship('a', 2, 1), ship('b', 1, 3), ship('c', 5, 6)], order: ['a', 'c', 'b'], exit: { x: 6, y: 4 },
    junctions: { '3,3': junction(['W', 'N'], 'E'), '5,3': junction(['W', 'S'], 'E') },
    freeSources: ['a', 'b'], freeCells: ['2,3', '3,1', '3,2'],
    fixed: { '2,4': 6, '2,5': 5, '2,6': 3, '3,6': 10, '3,4': 10, '4,5': 5, '5,4': 9 },
    fixedPaths: [
      [[1,3],[1,2],[1,1],[1,0],[2,0],[3,0],[3,1],[3,2],[3,3],[4,3],[5,3],[6,3],[6,4]],
      [[2,1],[2,2],[2,3],[3,3],[4,3],[5,3],[6,3],[6,4]],
    ],
    solution: [
      path('a-west-input', [[2,1],[2,2],[2,3],[3,3],[4,3],[5,3],[6,3],[6,4]]),
      path('b-north-input', [[1,3],[1,2],[1,1],[1,0],[2,0],[3,0],[3,1],[3,2],[3,3],[4,3],[5,3],[6,3],[6,4]]),
      path('c-long-window', [[5,6],[4,6],[3,6],[2,6],[2,5],[2,4],[3,4],[4,4],[5,4],[5,3],[6,3],[6,4]]),
    ],
    cases: [
      { id: 'original-inputs-order', phase: 'simulate', code: 'order', routes: [
        path('a-north-input', [[2,1],[3,1],[4,1],[4,2],[3,2],[3,3],[4,3],[5,3],[6,3],[6,4]]),
        path('b-west-input', [[1,3],[2,3],[3,3],[4,3],[5,3],[6,3],[6,4]]),
        path('c-long-window', [[5,6],[4,6],[3,6],[2,6],[2,5],[2,4],[3,4],[4,4],[5,4],[5,3],[6,3],[6,4]]),
      ] },
      { id: 'same-tick-candidate', phase: 'simulate', code: 'collision', routes: [
        path('a-west-input', [[2,1],[2,2],[2,3],[3,3],[4,3],[5,3],[6,3],[6,4]]),
        path('b-north-input', [[1,3],[1,2],[1,1],[1,0],[2,0],[3,0],[3,1],[3,2],[3,3],[4,3],[5,3],[6,3],[6,4]]),
        path('c-short-candidate', [[5,6],[4,6],[4,5],[4,4],[5,4],[5,3],[6,3],[6,4]]),
      ] },
    ],
    core: '原入口分配让 B 抢先 order。交换 A/B 的 W/N 入口后，A 先到、B 最后；C 的短候选另与 A 同拍 collision，长窗口才得到 A/C/B。',
    nonIsomorphic: '前置 C05 的两艇入口交换，但现在还要安排第三艇在第二口的窗口。固定廊、双汇口、7×7 和真实到达拍使其不同于单纯换皮。',
    antiSkip: 'verifier 要求原分配 order、交换后 A/C/B success、短候选真实同格 collision；所有支路重新枚举，禁止只交换名称。',
    hints: ['L1：先比较 A/B 各自接最近入口时谁抢先，再读 C 到第二口的拍数。', 'L2：交换入口会反转 A/B；C 的短路仍可能与 A 同拍，需要另选窗口。', 'L3：A 走西口，B 沿固定旧廊到北口，C 走左侧长窗口。'],
  },
  {
    id: 'ch5-c27', title: '两个汇口，只铺一套尾线', difficulty: 'D3', w: 7, h: 7, budget: 12, proveBudget: true,
    ships: [ship('a', 0, 2), ship('b', 2, 0), ship('c', 5, 4)], order: ['a', 'c', 'b'], exit: { x: 6, y: 0 },
    junctions: { '2,2': junction(['W', 'N'], 'E'), '5,2': junction(['W', 'S'], 'N') },
    fixedPaths: [[[2,2],[3,2],[4,2],[5,2]]],
    fixed: { '3,0': DIRS.W | DIRS.S, '3,1': DIRS.N | DIRS.W, '5,0': DIRS.E | DIRS.W, '5,3': DIRS.W | DIRS.N },
    solution: [
      path('a-short-shared', [...c27A, ...c27ShortTail]),
      path('b-plus2', [...c27B, ...c27ShortTail]),
      path('c-window-plus2', [...c27C, ...c27ShortTail]),
    ],
    cases: [
      { id: 'shared-tail-no-window', phase: 'simulate', code: 'order', routes: [
        path('a-short-shared', [...c27A, ...c27ShortTail]),
        path('b-plus2', [...c27B, ...c27ShortTail]),
        path('c-direct', [[5,4],[4,4],[4,3],[5,3],[5,2], ...c27ShortTail]),
      ] },
      { id: 'greedy-independent-a', phase: 'budget', routes: [
        path('b-plus2', [...c27B, ...c27ShortTail]),
        path('c-window-plus2', [...c27C, ...c27ShortTail]),
        path('a-independent-plus2', [[0,2],[0,3],[1,3],[1,2],[2,2],[3,2],[4,2],[5,2], ...c27ShortTail]),
      ] },
      { id: 'long-shared-tail-exceeds-budget', phase: 'budget', routes: [
        path('a-short-shared', c27A),
        path('b-plus2', c27B),
        path('c-window-plus2', c27C),
        path('connect-long-shared-tail', [[5,2], ...c27LongTail]),
      ] },
    ],
    core: '三个归队窗口排好之后，第二口至出口的尾线只需铺一套。短尾线与长尾线都保住 A/C/B，但只剩三格额度，长尾线多花一格。',
    nonIsomorphic: 'C24 的尾线固定且免费。C27 要在两条都保持队序的共用尾线之间选择，把省出的一格留给上游调时，预算会改变可完成的布局。',
    antiSkip: '穷举确认 B_min=12。C 短接错序，A 独立绕长花 14 格。长共用尾线花 13 格，放开预算真能完成，三个归队拍各晚两拍。路线 optimality 仍 unproven。',
    hints: ['L1：先找第二口后两条能通向出口的路线，再数各要铺几格。', 'L2：改变共用尾线只会让三个归队拍一起早晚。要给 B 和 C 错开窗口，尾线应少花一格。', 'L3：A 短接西口，B 向右绕，C 向下左绕后接南口。第二口向上出发后走右侧短接。'],
  },
  {
    id: 'ch5-c28', title: '三艇接连跟车', difficulty: 'D2', w: 7, h: 7,
    ships: [ship('a', 0, 2), ship('b', 1, 0), ship('c', 4, 6)], order: ['a', 'b', 'c'], exit: { x: 6, y: 2 },
    junctions: { '1,2': junction(['W', 'N'], 'E'), '5,2': junction(['W', 'S'], 'E') },
    fixed: { '3,6': 3, '3,5': 5, '3,4': 6, '4,4': 10, '4,5': 6, '5,5': 9, '5,3': 5 },
    fixedPaths: [
      [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]],
      [[1,0],[1,1],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]],
    ],
    solution: [
      path('a-fixed', [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]]),
      path('b-fixed', [[1,0],[1,1],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]]),
      path('c-follow-window', [[4,6],[3,6],[3,5],[3,4],[4,4],[5,4],[5,3],[5,2],[6,2]]),
    ],
    cases: [
      { id: 'same-tick-insert', phase: 'simulate', code: 'collision', routes: [
        path('a-fixed', [[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]]),
        path('b-fixed', [[1,0],[1,1],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]]),
        path('c-short-insert', [[4,6],[4,5],[5,5],[5,4],[5,3],[5,2],[6,2]]),
      ] },
    ],
    core: '固定 A/B 与 C 的成功窗口形成 t6/t7/t8 连续三拍归队；三艇在共享段保持一拍间隔。C 的短插入与 A 同拍，真实 collision。',
    nonIsomorphic: '本章呼吸题，撤掉预算和入口交换。A/B 固定、C 两档即可读清三艇跟车，区别于 C25 的两拍窗口与 C30 的全可编辑开放收束。',
    antiSkip: 'verifier 检查三次到达严格连续，并从成功帧找到真实同向逐格跟车；同拍插入另为 collision。',
    hints: ['L1：看共享段中三艇是否每拍依次前进一格。', 'L2：连续一拍就足够安全；短插入同拍不行，也不必继续加长。', 'L3：C 经左侧两格绕弯后在 B 的后一拍进入南口。'],
  },
  {
    id: 'ch5-c30', title: '三艇一流，依次归港', difficulty: 'D3', w: 7, h: 7,
    ships: [ship('a', 0, 4), ship('b', 4, 5), ship('c', 6, 2)], order: ['a', 'b', 'c'], exit: { x: 2, y: 0 },
    junctions: { '2,4': junction(['W', 'E'], 'N'), '2,2': junction(['S', 'E'], 'N') },
    fixedPaths: [],
    solution: [
      path('a-clean', [[0,4],[1,4],[2,4],[2,3],[2,2],[2,1],[2,0]]),
      path('b-clean', [[4,5],[3,5],[3,4],[2,4],[2,3],[2,2],[2,1],[2,0]]),
      path('c-clean-plus2', [[6,2],[6,3],[5,3],[5,2],[4,2],[3,2],[2,2],[2,1],[2,0]]),
    ],
    cases: [
      { id: 'intuitive-same-tick', phase: 'simulate', code: 'collision', routes: [
        path('a-clean', [[0,4],[1,4],[2,4],[2,3],[2,2],[2,1],[2,0]]),
        path('b-clean', [[4,5],[3,5],[3,4],[2,4],[2,3],[2,2],[2,1],[2,0]]),
        path('c-short', [[6,2],[5,2],[4,2],[3,2],[2,2],[2,1],[2,0]]),
      ] },
    ],
    core: '无预算、无普通固定轨。左侧 A 与右下方 B 从相对两侧先汇入向上主干，右侧 C 加一次两格弯后从上口加入，形成 t6/t7/t8 连续归队。',
    nonIsomorphic: '保留 D3 连续流收束，改成上下双汇口与顶部出口：下口 W/E→N，上口 S/E→N。A/B 对向进入下口，C 从右进入上口，区别于 C28 的左上下注入水平主干；不是仅撤固定轨。',
    antiSkip: '无预算、无普通固定轨；连续三拍与共享段真实跟车逐帧核验。C 短接会在上口同拍撞 A，恢复只改 C 的两格弯。',
    hints: ['L1：沿向上的主干看三艇先后进入两座汇口的拍数。', 'L2：右侧 C 直达会与 A 同拍；加一次两格弯就能跟在 B 后。', 'L3：A 从左直入下口，B 从右下方折回下口东侧，C 在右侧向下绕两格后接上口东侧。'],
  },];

const CHAPTERS = { ch2: CH2, ch3: CH3, ch4: CH4, ch5: CH5 };
const [chapter, levelId] = process.argv.slice(2);
assert.ok(CHAPTERS[chapter], `usage: node build-batch2.mjs ${Object.keys(CHAPTERS).join('|')} [level-id]`);
const specs = CHAPTERS[chapter].filter((spec) => !levelId || spec.id === levelId);
assert.ok(specs.length > 0, `no level ${levelId} in ${chapter}`);
// Batch 2 only owns its twenty entries. Keep the ten calibration cards and
// other chapters intact. Validate the full selection before publishing a file.
const index = new URL('cards.json', ROOT);
// Claim the index before reading it. Renaming publishes the new contents
// and releases the claim atomically, even when chapters run concurrently.
const temporary = new URL('cards.json.tmp', ROOT);
const output = await open(temporary, 'wx').catch(error => {
  if (error.code !== 'EEXIST') throw error;
  throw new Error('星港题卡写入被占用，请稍后重试。若上次进程异常退出，确认没有生成任务后再检查并移走 cards.json.tmp。');
});
let selected;
try {
  const cards = JSON.parse(await readFile(index, 'utf8'));
  const byId = new Map(cards.map((card, i) => [card.id, i]));
  assert.equal(byId.size, cards.length, 'duplicate card ID');
  selected = specs.map(spec => {
    assert.ok(byId.has(spec.id), `missing card ${spec.id}`);
    const built = buildLevel(spec);
    const card = createCard(built.level, spec, built.solution);
    renderCard(card);
    cards[byId.get(spec.id)] = card;
    return built.level;
  });
  for (const level of selected) {
    await writeFile(new URL(`levels/${level.localId}.json`, ROOT), JSON.stringify(level, null, 2) + '\n');
  }
  await output.writeFile(JSON.stringify(cards, null, 2) + '\n');
  await output.close();
  await rename(temporary, index);
} catch (error) {
  await output.close();
  await unlink(temporary);
  throw error;
}
for (const level of selected) {
  console.log(`${level.localId} generated | arrivals=${JSON.stringify(level.arrivalTicks)}; cases=${level.counterexamples.map((c) => c.result.code).join(',')}; paths=${JSON.stringify(level.evidence.pathCounts)}; lengths=${JSON.stringify(level.evidence.pathLengths)}`);
}
