import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {applyStroke, initialTracks, simulate} from '../source/starport-convoy/model.js';
import {LEVELS as releasedConvoy} from '../source/starport-convoy/levels.js';
import {convertChart} from './chart_schema.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const staging = resolve(project, '../docs/review/level-design-staging');
const {values} = parseArgs({options: {
  slice: {type: 'string', default: 'full'}, out: {type: 'string'}, check: {type: 'boolean'},
  'chart-only': {type: 'boolean'}, 'chart-review': {type: 'string'},
}});
assert(['ch1', 'full'].includes(values.slice), 'Expected --slice ch1 or --slice full');
const destination = resolve(values.out ?? project);
const count = values.slice === 'ch1' ? 6 : 30;
const outputs = new Map();
// Presentation order may change; approved source IDs and save identities may not.
const packingOrder = [1, 2, 4, 3, 5, 6];

const specs = [
  ['packing', 'packing', 'P', 'packing-campaign.js', 'PACKING_CAMPAIGN', [29]],
  ['convoy', 'starport-convoy', 'C', 'starport-convoy/levels.js', 'LEVELS', [7]],
  ['bridge', 'bridge-workshop', 'B', 'phase-one/bridge-levels.js', 'BRIDGE_LEVELS', [22]],
  ['signal', 'star-letter-weaving', 'S', 'phase-one/signal-levels.js', 'SIGNAL_LEVELS', [20, 30]],
  ['chart', 'star-chart-puzzle', 'J', '', '', []],
];

const pick = (obj, keys) => Object.fromEntries(keys.split(' ').filter(k => Object.hasOwn(obj, k)).map(k => [k, obj[k]]));
// Keyed by approved source identity, before the presentation-order remap.
const packingObservations = {
  7: '黄色伙伴三格排成直线，侧面伸出一格。它能整个待在方框里吗？',
  8: '看看船舱下方跨着边线的伙伴。它有几格在框外？',
  10: '米色重型伙伴一头有拐角。沿着它的长边看，哪边还能连出空位？',
  13: '左舱上角已经坐着一位伙伴。边框圈住了它的哪些格？',
  16: '右舱上边的伙伴旁缺了一格。看看另一边的空隙是什么形状。',
  19: '左右舱各坐着一位伙伴。看看它们露在外侧的长边。',
  20: '看口袋里重型伙伴的三格长边，再看右舱方形空位缺了哪一角。',
  21: '比较重型伙伴的长边和右舱顶边，转向后它们会怎样对齐？',
  24: '右边的乘客转过后，留给重型伙伴的空位会换到哪里？',
  25: '右舱顶边的三格长条已经对齐。齿轮转动时，它会被带到哪里？',
  27: '两个舱大小不同。看看重型伙伴在哪边能整个装进去。',
};
const packingRelations = [
  '两个方块并在一起占满两行，长条需要一条连续的空行。',
  '五格伙伴转个方向，突出的那一格就会换边。',
  '只有完全在方框里的伙伴才会跟着旋转。',
  '固定伙伴随舱转过后，围出的空隙也会转向。',
  '重型伙伴要借舱转身，边框得容得下它的整副身形。',
  '转区里的朝向可以带到框外，框外还能平移。',
  '转动船舱时，跨在边线上的伙伴会挡住这一转。',
  '有伙伴跨着方框时，转动船舱就会卡住。',
  '转动船舱能替重型伙伴换方向，先看看框里够不够宽。',
  '转动船舱会改变长边的方向，也会改变下边空位的形状。',
  '顶边的伙伴挪开后，转动船舱时，重型伙伴就有地方转身。',
  '转动船舱会带走固定伙伴，空位也会跟着换边。',
  '左舱内的伙伴跟框转，右舱的空隙还留在原处。',
  '左舱能帮重型伙伴换方向，右舱需要容得下它转过后的宽边。',
  '左舱和右舱各转各的，跨在两舱之间的伙伴会卡住边框。',
  '右舱缺口限制了转向，左舱空位的形状还能改变。',
  '重型伙伴可以跨缝停靠，在左舱转身时却要整个待在框内。',
  '左舱给重型伙伴转身，右舱留下的空间要能接住它的长边。',
  '齿轮咬合着，左舱和右舱会朝相反方向转。',
  '左舱改变重型伙伴朝向时，右舱的空角也会换边。',
  '左舱和右舱反向转动，借哪一侧转身会改变长边的方向。',
  '框外长条停在原地，左舱和右舱里的伙伴才会跟着齿轮转。',
  '左舱一动，右舱里的普通伙伴也会挪到新的格子。',
  '右舱里的乘客随齿轮换位，旁边要给重型伙伴留出空间。',
  '锁扣能让右舱保持朝向，即使另一边的齿轮正在转。',
  '锁扣只管跟转，锁住的右舱依然能接送伙伴。',
  '左舱和右舱大小不同，重型伙伴转身时不能跨出边框。',
  '右舱的锁扣已经扣好，左舱转动时两边的空位变化不同。',
  '左舱和右舱轮流当转盘，锁扣的位置决定哪边保持原样。',
  '右舱的锁只管转动，伙伴在锁着的舱里也能填满空位。',
];

function packingHint(raw, number) {
  const L1 = packingObservations[number] ?? raw.hints.L1;
  const L2 = packingRelations[number - 1];
  for (const note of [L1, L2]) {
    assert(note && note.length <= 48 && !/[A-Za-z]|[（(]-?\d+[,，]/u.test(note), raw.localId + ': ' + note);
  }
  return {L1, L2};
}

const signalNotes = {
  2: {relation: '转一下纸卡，两枚图案会换边。沿着贴住的边，按顺序一对一对看。'},
  3: {observe: '看看纸上的三张卡，哪些边还能往外接？', relation: '每处接缝都对，还要让七张纸卡连成一组。', action: '把待选的I卡顺转一次。'},
  4: {relation: '末端接上新卡后，还得留一条能再接下一张的边。'},
  6: {observe: '从两张纸卡开始，找沿边相邻、顺序也对得上的两个图案。', relation: '对齐一条边，再看看旁边还有没有能接下一张的空边。'},
  7: {relation: '纸卡也能从中间往旁边接。看看哪条侧边还空着。'},
  8: {relation: '两条支路若都用得上同一张卡，先看看哪边还有别的选择。'},
  9: {relation: '一张卡可以往三边接。留意每条支路还能不能往外延伸。', action: '顺转G，把它接在I旁，保留两格相合的接缝。再放A，补上B与C、D与E。'},
  11: {observe: '从纸上已接好的边往外看，哪里能再接出一枝？', relation: '两张卡都能接住同一条边，它们朝外的图案却可能不同。'},
  12: {observe: '看看F和H露出的边。哪张卡转过来能和两边都贴齐？', relation: '在中间接一张卡，要给旁边的支路留出拐弯的空处。'},
  13: {relation: '一条接缝只能碰两格。贴住三格时，图案全同也要错开些。', action: '把待选的D卡顺转一次。'},
  17: {relation: '一边接好了，也要看看新卡侧面有没有擦到另一支。'},
  20: {relation: '接好桥的两端，还要看旁边。新卡蹭到第三张的一格也得挪开。'},
  21: {relation: '从上方或下方接入，下一张卡能伸出去的方向也会改变。'},
  23: {observe: '空纸上比一比，哪两张卡的边能贴齐两对图案？', relation: '接得整齐的一对卡也可能挡路，看看剩下的纸卡能从哪里接进来。', action: '把待选的D卡顺转一次。'},
  24: {relation: '桥的两端若都接好，再沿侧边看一遍有没有碰到别的卡。'},
  27: {relation: 'C和E的图案种类一样；沿着底边看，两枚图案的先后可能不同。'},
  28: {relation: '中间的卡一转，旁边两条边上的图案都会换位置。'},
  29: {observe: 'F和A之间有空隙，看看哪张卡的两条边能分别贴住它们。', relation: '两端都能接上的卡，侧边还得给第三枝留下能继续接的图案。'},
  30: {
    observe: '看已放好的两张卡：哪些边缘符号能接上手里的卡？',
    relation: '每条接缝的符号都要相同；连成分支或围成一圈，都能译读。',
    action: '把B接在D上方，或接在A与C之间；接缝都相合时，再点译读。',
  },
};

// Keep these paper-note texts within the two-line slot on the 320px bridge board.
const bridgeNotes = {
  13: {relation: '桥脚旁须留出一侧完整弯道；挪走脚，上面的桥檐也会离开。'},
  18: {relation: '双脚要连着放；单脚占侧腰，可能挤掉双脚的位置。'},
  19: {stepText: '西桥头厚肘侧翻四分之一圈，长边朝上、短脚留西侧，再放回原处。'},
  24: {stepText: '厚肩朝南的一面翻到上方，接起两枚短檐之间的外侧桥段。'},
  29: {relation: '厚件能上下咬合，薄扣能接两檐；六格件的偏脚须让开一侧弯口。',
    stepText: '拿起六格厚件，朝南的一面向上翻四分之一圈，先不落位。'},
};

function playerText(value) {
  const text = value.replace(/\s+/gu, '');
  assert(!/turnCabin|holdCabin|r[0-3]|[（(]-?\d+[,，]-?\d+[）)]|W\/N|L[123]/u.test(text), text);
  return text;
}

function convert(mode, raw, number, localId, chapterId, sourceSha256) {
  const key = (mode === 'chart' ? 'jigsaw' : mode) + ':' + String(number).padStart(2, '0');
  const meta = {number, localId, key, chapterId, title: raw.title};
  const fixture = {id: number, sourceSha256};
  let level;
  if (mode === 'packing') {
    const hintActions = path => path.map(step => pick(step, 'type id index x y'));
    level = {...meta, id: number, version: raw.version + 1,
      ...pick(raw,'instruction width height board pieces cabin cabins gears clutch initialPlacements'),
      initialHeldCabin: raw.initialHeldCabin ?? null, hints: packingHint(raw, number),
      hintStep: pick(raw.witness[0], 'type id index x y'),
      hintActions: hintActions(raw.witness)};
    if (raw.alternateWitnesses) level.hintAlternatives = raw.alternateWitnesses.map(hintActions);
    Object.assign(fixture, pick(raw, 'solution witness counterexamples'));
  } else if (mode === 'convoy') {
    let tracks = initialTracks(raw);
    for (const action of raw.routes) {
      const edit = applyStroke(raw, tracks, action.cells, {erase: action.erase ?? false});
      assert(edit.ok, localId + ' ' + edit.code);
      tracks = edit.tracks;
    }
    assert.equal(simulate(raw, tracks).status, 'success', localId);
    level = {...meta, id: number, ...pick(raw, 'w h ships order exit blocks fixed junctions initial budget levelVersion rulesVersion'),
      revision: raw.revision ?? raw.levelVersion, hintTracks: tracks,
      hints: raw.hints.map(s => s.replace(/^L[123][：:]\s*/, '').replace(/\s*W\/N\s*/g, '西侧和北侧').replaceAll(' E ', '东侧'))};
    Object.assign(fixture, pick(raw, 'routes arrivalTicks counterexamples'));
  } else if (mode === 'bridge') {
    level = {...meta, id: key, ...pick(raw, 'rulesVersion revision bounds routes pieces initial hintScope'), hints: {...raw.hints, ...bridgeNotes[number]}};
    Object.assign(fixture, pick(raw, 'witness counterexample'));
  } else if (mode === 'signal') {
    level = {...meta, id: key, ...pick(raw, 'rulesVersion levelVersion deck initialPoses opening hints'),
      hints: {...raw.hints, ...signalNotes[number]},
      initialTurns: raw.initialTurns ?? {}, hintActions: raw.witness.filter(a => a.type !== 'read')};
    Object.assign(fixture, pick(raw, 'witness extraReplays counterexamples expectedTopology discards'));
  } else {
    assert.equal(raw.id, key, localId + ': mismatched route key');
    level = convertChart(raw);
    const ids = level.pieces.map(p => p.id);
    Object.assign(fixture, pick(raw, 'openingAnchors composition confusionGroups suLimits artStatus'));
    fixture.statistics = {total: ids.length, preset: raw.preplaced.length, loose: raw.trayOrder.length,
      pages: Math.ceil(raw.trayOrder.length / 3), rotated: level.pieces.filter(p => p.initialTurn !== 0).length,
      clues: raw.trayOrder.length * 3};
  }
  if (mode !== 'chart') {
    level.title = playerText(level.title);
    if (level.instruction) level.instruction = playerText(level.instruction);
    for (const [key, hint] of Object.entries(level.hints)) {
      if (typeof hint === 'string') level.hints[key] = playerText(hint);
    }
  }
  return {level, fixture};
}

// The signed receipt pins the producer-selected bytes and the native cut-input hash.
// Recheck a fresh chart_art_batch.py run with --chart-review <batch output directory>.
function emitChartRelease(entries) {
  const releaseDir = 'art/source/star-chart-puzzle';
  const approvalFile = 'art/concepts/star-chart-puzzle/board/manifest.json';
  const repo = resolve(project, '..');
  const read = file => readFileSync(join(repo, file));
  const signed = JSON.parse(read(releaseDir + '/signed-sources.json'));
  const hash = bytes => createHash('sha256').update(bytes).digest('hex');
  const json = value => JSON.stringify(value, null, 2) + '\n';
  const outputFile = file => destination === resolve(project) ? '../' + file : 'chart-release/' + file;
  const puzzles = {}, paintings = {}, sourcePaintings = [];
  assert.deepEqual(Object.keys(signed.paintings), entries.map(({level}) => level.id));
  for (const {level, fixture} of entries) {
    const {source, candidate, imageSha256, cutSha256, stagingSha256} = signed.paintings[level.id];
    assert.equal(fixture.sourceSha256, stagingSha256, level.id + ': staging differs from reviewed rules');
    const image = level.id.toLowerCase() + '.png';
    const file = releaseDir + '/' + image;
    assert.equal(source, file);
    assert.equal(signed.paths[candidate], source);
    const bytes = read(file);
    assert.equal(hash(bytes), imageSha256, file);
    // The reviewed candidate was promoted byte-for-byte; its historical path is provenance only.
    assert.match(cutSha256, /^[0-9a-f]{64}$/);
    if (values['chart-review']) {
      const dir = resolve(values['chart-review'], level.id);
      const proof = JSON.parse(readFileSync(join(dir, 'candidate-config.json')));
      assert.deepEqual(proof, {...level, image, imageSha256, cutSha256});
      assert.equal(hash(readFileSync(join(dir, 'cut-input.json'))), cutSha256, level.id + ': native geometry');
    }
    const painting = {file, bytes: bytes.length, sha256: imageSha256,
      width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20)};
    sourcePaintings.push(painting);
    paintings[level.id] = {...painting, cutSha256};
    puzzles[level.id] = {...level, image, imageSha256, cutSha256};
  }
  const cutFile = releaseDir + '/cut-config.json';
  const contents = json({kind: 'production-chart-cuts', sourcePaintings, puzzles});
  outputs.set(outputFile(cutFile), contents);
  const approval = JSON.parse(read(approvalFile));
  Object.assign(approval, signed.review, {paintings,
    cutSource: {file: cutFile, bytes: Buffer.byteLength(contents), sha256: hash(contents)}});
  const approvalContents = json(approval);
  outputs.set(outputFile(approvalFile), approvalContents);
  const sumsFile = 'art/concepts/star-chart-puzzle/board/SHA256SUMS';
  const sums = read(sumsFile).toString().replace(/^[0-9a-f]{64}  manifest\.json$/m,
    hash(approvalContents) + '  manifest.json');
  outputs.set(outputFile(sumsFile), sums);
}

const stagingManifest = JSON.parse(readFileSync(join(staging, 'manifest.json'), 'utf8'));
for (const [mode, folder, prefix, file, name, probes] of specs) {
  if (values['chart-only'] && mode !== 'chart') continue;
  const dir = join(staging, folder, 'levels');
  const names = readdirSync(dir).filter(f => f.endsWith('.json')).sort();
  assert.equal(names.length, 30, folder);
  const digest = createHash('sha256');
  const levels = [], fixtures = [], isolated = [];
  const releasedCases = mode === 'convoy'
    ? JSON.parse(readFileSync(join(project, 'tests/fixtures/stage1-convoy.json'))).levels : [];
  for (const [index, filename] of names.entries()) {
    const number = index + 1;
    const chapter = Math.ceil(number / 6);
    const localId = prefix + String(number).padStart(2, '0');
    assert.equal(filename, 'ch' + chapter + '-' + localId.toLowerCase() + '.json');
    const bytes = readFileSync(join(dir, filename));
    digest.update(filename + '\n').update(bytes).update('\n');
    if (mode !== 'chart' && number > count && !probes.includes(number)) continue;
    const raw = JSON.parse(bytes);
    assert([localId, filename.slice(0, -5)].includes(raw.localId));
    let entry = convert(mode, raw, number, localId, chapter, createHash('sha256').update(bytes).digest('hex'));
    // The signed migration inputs describe revision one. Later authored convoy
    // boards and their recovery replays are maintained in the production catalog.
    if (mode === 'convoy' && releasedConvoy[index]?.revision > entry.level.revision) {
      assert.equal(releasedConvoy[index].id, number);
      assert.equal(releasedCases[index]?.id, number);
      entry = {level: releasedConvoy[index], fixture: releasedCases[index]};
    }
    if (mode === 'chart' || number > count) isolated.push(entry);
    else {
      const display = mode === 'packing' && number <= packingOrder.length ? packingOrder.indexOf(number) + 1 : number;
      levels.push({...entry.level, id: display, number: display,
        key: mode + ':' + String(display).padStart(2, '0'),
        ...(mode === 'packing' ? {saveId: number} : {})});
      fixtures.push({...entry.fixture, id: display, ...(mode === 'packing' ? {saveId: number} : {})});
    }
  }
  // The reviewed migration has thirty inputs; later convoy releases are authored
  // directly in production. A full rebuild must retain that append-only tail.
  if (mode === 'convoy' && values.slice === 'full') {
    assert.equal(releasedCases.length, releasedConvoy.length, 'convoy replay catalog length');
    for (let index = names.length; index < releasedConvoy.length; index++) {
      const level = releasedConvoy[index], fixture = releasedCases[index];
      assert.equal(level.id, index + 1, 'convoy appended numbering');
      assert.equal(level.number, level.id);
      assert.equal(level.key, 'convoy:' + String(level.id).padStart(2, '0'));
      assert.equal(level.chapterId, Math.ceil(level.id / 6));
      assert.equal(fixture.id, level.id);
      assert.equal(fixture.source, 'production-level-json');
      assert.equal(fixture.sourceSha256, createHash('sha256').update(JSON.stringify(level)).digest('hex'));
      levels.push(level);
      fixtures.push(fixture);
    }
  }
  const fingerprint = digest.digest('hex');
  assert.equal(fingerprint, stagingManifest.stations?.[folder], folder + ': input differs from the registered review');
  levels.sort((a, b) => a.id - b.id);
  fixtures.sort((a, b) => a.id - b.id);
  if (mode !== 'chart') {
    const data = mode === 'packing' ? {levels} : levels;
    outputs.set('source/' + file, '// Generated by tools/import_staging_levels.mjs from the approved level inputs.\nexport const ' + name + ' = ' + JSON.stringify(data, null, 2) + ';\n');
  }
  let statistics, routes;
  if (mode === 'chart') {
    emitChartRelease(isolated);
    statistics = {levels: isolated.length, total: 0, preset: 0, loose: 0, rotated: 0, clues: 0};
    for (const {fixture} of isolated) for (const key of ['total', 'preset', 'loose', 'rotated', 'clues']) statistics[key] += fixture.statistics[key];
    const contract = JSON.parse(readFileSync(join(staging, 'star-chart-puzzle/verify/recut-contract.json'), 'utf8'));
    assert.equal(contract.levelsFingerprint, fingerprint, 'chart: recut registration differs from input');
    assert.deepEqual(statistics, contract.statistics, 'chart: registered recut statistics');
    assert.equal(statistics.levels, 30);
    assert.equal(statistics.total, 368);
    assert.equal(statistics.preset + statistics.loose, statistics.total);
    assert.equal(statistics.clues, statistics.loose * 3);
    if (values['chart-only'] && values.out && destination !== resolve(project)) {
      const puzzles = Object.fromEntries(isolated.map(({level}) => [level.id, level]));
      outputs.set('chart-rules/catalog.json', JSON.stringify({puzzles}, null, 2) + '\n');
    }
    routes = Object.fromEntries([['ch1', 6], ['full', 30]].map(([slice, size]) => {
      const entries = isolated.slice(0, size).map(({level}, index, all) => ({id: level.number, chapter: level.chapterId,
        title: level.title, key: level.key, checkpoint: all[index + 1]?.level.chapterId !== level.chapterId}));
      return [slice, entries];
    }));
  }
  outputs.set('tests/fixtures/stage1-' + mode + '.json', JSON.stringify({levels: fixtures, isolated, ...(statistics ? {statistics, routes} : {})}, null, 2) + '\n');
}

const tiers = Object.fromEntries(Array.from({length: count / 6}, (_, i) => [(i + 1) * 6, 'grand']));
if (!values['chart-only']) outputs.set('tools/packing_takeoff_tiers.json', JSON.stringify(tiers, null, 2) + '\n');
for (const [name, contents] of outputs) {
  const target = join(destination, name);
  if (values.check) { assert.equal(readFileSync(target, 'utf8'), contents, name + ' is stale'); continue; }
  try {
    if (readFileSync(target, 'utf8') === contents) continue;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  mkdirSync(dirname(target), {recursive: true});
  const temp = target + '.' + process.pid + '.tmp';
  writeFileSync(temp, contents); renameSync(temp, target);
}
console.log((values.check ? 'Verified' : 'Compiled') + (values['chart-only'] ? ' 30 production charts and their replay fixtures' : ' packing/bridge/signal × ' + count + ', convoy × ' + (values.slice === 'full' ? releasedConvoy.length : count) + ' and 30 production charts with their replay fixtures') + ' in ' + destination);
