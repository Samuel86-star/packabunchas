// Run from any working directory. Optional argument: repository root.
// Reads authored data only; stdout is CSV, stderr is the validation summary.
import {fileURLToPath, pathToFileURL} from 'node:url';
import {dirname, resolve} from 'node:path';
import assert from 'node:assert/strict';

const root = process.argv[2] ? resolve(process.argv[2]) : resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const {PRODUCTION_CAMPAIGN: campaign} = await import(pathToFileURL(resolve(root, 'demo/production-campaign.js')));
const {solve, orient, validPlacement} = await import(pathToFileURL(resolve(root, 'demo/core.js')));
assert.equal(campaign.levels.length, 60, 'This planning baseline requires 60 authored levels; revise it when content changes.');
assert.deepEqual(campaign.levels.map(level => level.id), Array.from({length: 60}, (_, i) => i + 1));

const roles = new Map();
for (const [role, ids] of Object.entries({
  I: [1, 2, 4, 5, 6, 14, 15, 16, 25, 31, 33, 35, 36, 37, 42, 52, 53],
  Br: [13, 19, 28, 41, 45, 51, 55],
  T: [8, 10, 17, 20, 22, 23, 27, 29, 34, 38, 46, 48, 49, 54, 57, 58],
  R: [18, 39, 59],
  E: [12, 24, 30, 40, 50, 60],
})) for (const id of ids) {assert(!roles.has(id)); roles.set(id, role);}

const questions = `第二块能否自行抓取和落位；不强制错误
能否在不重复提示下旋转另一块
已有错误起手；玩家是否自主比较剩余空缺
角落形状是否可读；相遇不打断推理
允许一次成功；需要时知道如何撤销或回收
轮廓而非颜色能否指导选择；优先验证难度跨度
120秒是否遮蔽组合洞察；与同配方无计时对照
长条稀缺空间是否可见；错误能否局部恢复
是否理解区域划分；本关没有可旋转双舱
同船换乘能否迁移方法而非记答案
6步是否惩罚探索；不要把参考解当唯一解
只考预留和组合；检查与下一关的难度落差
三块不等于呼吸；需验证锚点是否明显
是否自行识别候选位置最少的伙伴
放下一块后是否看剩余形状
能否保持连续空间；相遇不掩盖教学
150秒与相似轮廓是否叠加压力
前关保留挑战时本关减少前瞻负担
凹口是否能带来短局掌握感
换方向后能否复用嵌合方法
是否把稀缺边带留给难放伙伴
7步与新配方是否同时制造尖峰
曲折轮廓是否有清晰的起手线索
综合已有嵌合与预留；不新增规则
新环形拓扑不默认简单；检查空间分区理解
150秒是否遮蔽外侧连续边带判断
错位缺口是否改变推理而非只变外观
呼吸候选需用时与独立完成验证
7步是否容许合理转角试错
基础拼装收束；多解与提示恢复可靠
第一次转舱是否明确改变空缺的因果
普通伙伴随舱移动的理解是否成立
重型不能普通旋转但能随舱转是否清楚
腾开装载口是否能通过局部回收理解
独立双舱是否只增加一个关系维度
齿轮反向联动是否可预测；不同时扩大空间难度
固定一侧是否被误解为锁死其中所有伙伴
桥块为何最后上船；跨缝阻挡能否理解
7x3和2x2尾舱是变化；移交预演是否足够
串联已学动作；不能在考试首教新规则
呼吸候选；固定侧与单重型是否确实缩短判断链
双重型只增加对象数；别同时引入换锁
装载位开启顺序是否清晰
同舱两位的共乘价值是否被理解
一转补满能否形成真实恢复点
接缝阻挡与调头是否分别可解释
固定一边是否帮助保留成果而非增加记忆
卡点是换舱意图还是落位操作；重点观察
分批接力是否有清楚中间成果
双重型综合；零新规则并能提示恢复
初始固定应帮助恢复节奏；不要默认容易
直接换锁与先解后锁的区别是否清楚
恢复联动与换锁能否分别理解
借舱后移交是否有明确目标位置
一转补满是否真正降低前瞻负担
让路与保留成果能否顺序连接
临时下船是否被理解为策略而非失败
若57至59过陡优先简化空间；保留解锁接上洞察
临时停靠能否解释为服务最终归位
换班综合只考已学；完成后61应复位`.split('\n');
assert.equal(questions.length, 60);

const columns = ['level_id', 'level_version', 'chapter_id', 'title', 'width', 'height', 'board_cells', 'piece_cells', 'pieces_total', 'pieces_movable', 'pieces_fixed', 'heavy_ids', 'cabin_sizes', 'gears', 'clutch', 'initial_held_cabin', 'challenge_kind', 'challenge_limit', 'authored_lesson', 'proposed_role', 'review_question', 'opening_candidates', 'extendible_openings', 'nonextendible_openings', 'opening_search_timeouts'];
const csv = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
console.log(columns.map(csv).join(','));
let totalTimeouts = 0;
for (const level of campaign.levels) {
  const area = level.pieces.reduce((sum, piece) => sum + piece.cells.length, 0);
  assert.equal(area, level.board.length, `L${level.id}: area mismatch`);
  assert.equal(new Set(level.board.map(cell => cell.join(','))).size, level.board.length);
  let openings = ['', '', '', ''];
  if (level.id <= 20) {
    let yes = 0, no = 0, timeout = 0;
    for (const piece of level.pieces) {
      const seen = new Set();
      for (let r = 0; r < 4; r++) {
        const signature = orient(piece.cells, r).map(cell => cell.join(',')).sort().join(';');
        if (seen.has(signature)) continue;
        seen.add(signature);
        for (let y = 0; y < level.height; y++) for (let x = 0; x < level.width; x++) {
          const pose = {x, y, r};
          if (!validPlacement(level, {}, piece.id, pose)) continue;
          const result = solve(level, {[piece.id]: pose}, 150000);
          if (result.status === 'solved') yes++;
          else if (result.status === 'unsolvable') no++;
          else if (result.status === 'timeout') timeout++;
          else throw new Error(`Unexpected solver status L${level.id}: ${result.status}`);
        }
      }
    }
    openings = [yes + no + timeout, yes, no, timeout];
    totalTimeouts += timeout;
  }
  const fixed = level.pieces.filter(piece => piece.locked).length;
  const row = [level.id, level.version, level.chapterId, level.title, level.width, level.height,
    level.board.length, area, level.pieces.length, level.pieces.length - fixed, fixed,
    level.pieces.filter(piece => piece.heavy).map(piece => piece.id).join('|'),
    (level.cabins ?? (level.cabin ? [level.cabin] : [])).map(cabin => cabin.size).join('|'),
    !!level.gears, !!level.clutch, level.initialHeldCabin ?? '', level.challenge?.kind ?? '', level.challenge?.limit ?? '',
    level.lesson, roles.get(level.id) ?? 'P', questions[level.id - 1], ...openings];
  assert.equal(row.length, columns.length);
  console.log(row.map(csv).join(','));
}
console.error(`Validated 60 ordered levels and area invariants; opening extension checked for L1–20; timeouts=${totalTimeouts}. No player saves accessed.`);
