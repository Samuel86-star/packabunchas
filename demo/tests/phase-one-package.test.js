import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readFile, writeFile, copyFile, readdir, rm, symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {buildPhaseOneSlice, runtimeDependencies} from '../tools/build-phase-one-slice.mjs';
import {loadGame as sourceGame} from '../phase-one/games.js';
import {DEFAULT_SLICE_IDS, importLegacySlice as sourceImport} from '../phase-one/journey-storage.js';
import {OPENING_IDS, OPENING_SAVE_KEY, PRACTICE_IDS} from '../phase-one/opening.js';
import {PRODUCTION_CAMPAIGN} from '../production-campaign.js';
import {freshSave} from '../storage.js';
import {newAttempt} from '../core.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const cabinReferences = JSON.parse(await readFile(new URL('./fixtures/levels-31-40.json', import.meta.url)));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const readJSON = async path => JSON.parse(await readFile(path));
const importFrom = (directory, file) => import(pathToFileURL(join(directory, file)).href);

test('five-station and opening static package is closed, portable, reproducible and preserves save contracts', async t => {
  const scratch = await mkdtemp(join(tmpdir(), 'phase-one-package-test-'));
  t.after(() => rm(scratch, {recursive: true, force: true}));
  const before = await readFile(join(root, 'demo/production-campaign.js'));
  const first = await buildPhaseOneSlice({outputDir: join(scratch, 'first')});
  const manifest = await readJSON(join(first.output, 'release-manifest.json'));
  const names = new Set(manifest.files.map(item => item.file));

  await t.test('all literal modules, HTML/CSS links and loaded assets exist in the artifact', async () => {
    for (const item of manifest.files) {
      const bytes = await readFile(join(first.output, item.file));
      assert.equal(bytes.length, item.bytes, item.file);
      assert.equal(sha(bytes), item.sha256, item.file);
      if (/\.(?:js|css|html)$/.test(item.file) && item.file !== 'index.html') {
        for (const dependency of runtimeDependencies(item.file, bytes.toString())) assert.ok(names.has(dependency), `${item.file} missing ${dependency}`);
      }
    }
    assert.equal(manifest.groups.assets.files, 6);
    assert.equal(manifest.bytes, manifest.files.reduce((sum, item) => sum + item.bytes, 0));
    assert.ok(names.has('LICENSE'));
    assert.equal(manifest.entry, 'demo/phase-one/index.html');
    assert.equal(manifest.stations, DEFAULT_SLICE_IDS.length);
    assert.equal(manifest.openingEntry, 'demo/phase-one/opening.html');
    assert.equal(manifest.openingStations, OPENING_IDS.length);
    assert.equal(manifest.practiceStations, PRACTICE_IDS.length);
    for (const file of ['demo/phase-one/index.html', 'demo/phase-one/opening.html', 'demo/phase-one/opening.js']) assert(names.has(file));
    assert.match(await readFile(join(first.output, manifest.openingEntry), 'utf8'), /data-route="opening"/);
    const deploy = await readFile(join(first.output, 'DEPLOY.txt'), 'utf8');
    assert.match(deploy, /\/demo\/phase-one\/opening\.html/);
    assert.match(deploy, /opening\.html\?practice=jigsaw:04/);
    assert.ok(names.has('assets/art/journal-native/play-sky.jpg'));
    assert.ok(names.has('assets/art/journal-source/starport-convoy/runtime/boat-hull.webp'));
    assert.ok(![...names].some(name => /(?:^|\/)(?:docs|tests|tools|node_modules)\//.test(name)));
    assert.ok(!names.has('demo/render.js'));
    assert.ok(!names.has('demo/linked-ui.js'));
    assert.ok(!names.has('demo/linked-feel.js'));
    assert.ok(!names.has('demo/linked-guide.js'));
    assert.ok(![...names].some(name => /\.(?:ttf|woff2?)$/.test(name)), 'device fonts do not require unrelated bundled fonts');
    const sources = await readJSON(join(first.output, 'asset-sources.json'));
    assert.deepEqual(sources.assets.map(item => item.file).sort(), [...names].filter(name => name.startsWith('assets/')).sort());
    const index = await readFile(join(first.output, 'index.html'), 'utf8');
    assert.match(index, /\.\/demo\/phase-one\//);
    assert.match(index, /location.search\+location.hash/);
  });

  await t.test('opening and each practice entry preserve route identities, codecs and source game signatures', async () => {
    const {loadGame} = await importFrom(first.output, 'demo/phase-one/games.js');
    const opening = await importFrom(first.output, 'demo/phase-one/opening.js');
    const storage = await importFrom(first.output, 'demo/phase-one/journey-storage.js');
    assert.deepEqual(opening.OPENING_IDS, OPENING_IDS);
    assert.deepEqual(opening.PRACTICE_IDS, PRACTICE_IDS);
    assert.equal(opening.OPENING_SAVE_KEY, OPENING_SAVE_KEY);
    assert.notEqual(opening.OPENING_SAVE_KEY, storage.SLICE_SAVE_KEY);
    assert.deepEqual(storage.DEFAULT_SLICE_IDS, DEFAULT_SLICE_IDS);
    for (const id of new Set([...OPENING_IDS, ...PRACTICE_IDS])) {
      const source = await sourceGame(id), packaged = await loadGame(id);
      assert.deepEqual(packaged.level, source.level, id);
      let a = source.createSession(), b = packaged.createSession();
      const cabinStep = source.kind === 'packing' && source.level.cabin
        ? cabinReferences.candidates.find(item => item.id === source.level.id).referenceSteps[0] : null;
      const action = cabinStep ? cabinStep.type === 'turn' ? {type: 'turnCabin', index: cabinStep.index}
        : cabinStep.type === 'remove' ? {type: 'return', id: cabinStep.id} : {type: 'move', id: cabinStep.id, pose: cabinStep.pose}
        : source.kind === 'packing' ? Object.entries(source.level.solution)
        .filter(([piece]) => !source.level.pieces.find(p => p.id === piece).locked)
        .map(([piece, pose]) => ({type: 'move', id: piece, pose}))[0]
        : source.kind === 'jigsaw' ? {type: 'select', id: source.level.trayOrder[0]}
        : source.kind === 'convoy' ? {type: 'run'} : source.level.witness[0];
      assert.equal(packaged.encode(b), source.encode(a));
      const previousA = a, previousB = b;
      a = source.applyAction(a, action).session;
      b = packaged.applyAction(b, action).session;
      assert.notEqual(a, previousA, `${id}: source action must exercise a real change`);
      assert.notEqual(b, previousB, `${id}: packaged action must exercise a real change`);
      assert.equal(packaged.encode(b), source.encode(a), id);
      assert.deepEqual(packaged.decode(source.encode(a)), a, id);
      assert.deepEqual(packaged.undoSession(b), source.undoSession(a), id);
    }
    for (const ids of [OPENING_IDS, ...PRACTICE_IDS.map(id => [id])]) {
      const data = storage.freshSlice(ids), game = await loadGame(ids[0]);
      data.sessions[ids[0]] = game.encode(game.createSession());
      data.current = ids[0]; data.view = 'play';
      assert.deepEqual((await storage.validateSliceSave(JSON.parse(JSON.stringify(data)), ids)).data, data);
      await assert.rejects(storage.validateSliceSave(data), /Incompatible slice save or route/);
    }
  });

  await t.test('five dynamically imported games preserve signatures, action state and serialized sessions', async () => {
    const {loadGame} = await importFrom(first.output, 'demo/phase-one/games.js');
    const actions = {
      packing: [{type: 'move', id: 'A', pose: {x: 0, y: 0, r: 0}}],
      jigsaw: [{type: 'select', id: 'r2c1'}, {type: 'rotate', id: 'r2c1'}],
      convoy: [{type: 'run'}],
      bridge: [{type: 'place', id: 'B', x: 2, y: 1, z: 0}, {type: 'trial'}],
      signal: [{type: 'place', id: 'E', x: 0, y: 12}, {type: 'read'}],
    };
    for (const id of DEFAULT_SLICE_IDS) {
      const source = await sourceGame(id), packaged = await loadGame(id);
      assert.deepEqual(packaged.level, source.level, id);
      let a = source.createSession(), b = packaged.createSession();
      for (const action of [{type: 'assist'}, ...actions[source.kind]]) {
        assert.equal(packaged.encode(b), source.encode(a), id);
        a = source.applyAction(a, action).session;
        b = packaged.applyAction(b, action).session;
        assert.equal(packaged.encode(b), source.encode(a), id);
        assert.deepEqual(packaged.decode(source.encode(a)), a, id);
        assert.equal(packaged.complete(b), source.complete(a), id);
      }
      assert.deepEqual(packaged.undoSession(b), source.undoSession(a), id);
    }
  });

  await t.test('explicit legacy migration retains full source archive and out-of-slice continuation', async () => {
    const {importLegacySlice} = await importFrom(first.output, 'demo/phase-one/journey-storage.js');
    for (const currentId of [1, 31]) {
      const old = freshSave(PRODUCTION_CAMPAIGN);
      for (let id = 1; id < currentId; id++) old.cleared[id] = true;
      old.current = newAttempt(PRODUCTION_CAMPAIGN.levels.find(level => level.id === currentId));
      const raw = JSON.stringify(old);
      assert.deepEqual(await importLegacySlice(raw), await sourceImport(raw));
    }
  });

  await t.test('archive has exact manifest contents and identical builds reproduce ZIP hashes', async () => {
    const archiveEntries = execFileSync('/usr/bin/unzip', ['-Z1', first.archive], {encoding: 'utf8'}).trim().split('\n');
    assert.deepEqual(archiveEntries, [...names, 'release-manifest.json'].sort());
    for (const file of ['demo/phase-one/slice.js', 'demo/production-campaign.js', 'assets/art/journal-native/play-sky.jpg']) {
      assert.deepEqual(execFileSync('/usr/bin/unzip', ['-p', first.archive, file]), await readFile(join(first.output, file)));
    }
    const second = await buildPhaseOneSlice({outputDir: join(scratch, 'second')});
    assert.equal(second.archiveSha256, first.archiveSha256);
    assert.deepEqual(await readFile(join(second.output, 'release-manifest.json')), await readFile(join(first.output, 'release-manifest.json')));
    assert.equal((await buildPhaseOneSlice({outputDir: first.output})).archiveSha256, first.archiveSha256);
    assert.deepEqual(await readFile(join(root, 'demo/production-campaign.js')), before, 'source campaign must never be rewritten');
  });

  await t.test('unowned or changed output, archives, symlinks and source-tree destinations are refused', async () => {
    const unowned = join(scratch, 'unowned');
    await mkdir(unowned); await writeFile(join(unowned, 'keep.txt'), 'keep');
    await assert.rejects(buildPhaseOneSlice({outputDir: unowned}), /unowned/);
    assert.equal(await readFile(join(unowned, 'keep.txt'), 'utf8'), 'keep');
    await writeFile(join(first.output, 'notes.txt'), 'user notes');
    await assert.rejects(buildPhaseOneSlice({outputDir: first.output}), /unknown files/);
    await rm(join(first.output, 'notes.txt'));
    const original = await readFile(join(first.output, 'index.html'));
    await writeFile(join(first.output, 'index.html'), 'edited');
    await assert.rejects(buildPhaseOneSlice({outputDir: first.output}), /modified/);
    await writeFile(join(first.output, 'index.html'), original);
    const zip = await readFile(first.archive); await writeFile(first.archive, 'unrelated');
    await assert.rejects(buildPhaseOneSlice({outputDir: first.output}), /Archive was modified/);
    await writeFile(first.archive, zip);
    await symlink(unowned, join(scratch, 'symlink'));
    await assert.rejects(buildPhaseOneSlice({outputDir: join(scratch, 'symlink')}), /regular directory/);
    await assert.rejects(buildPhaseOneSlice({outputDir: root}), /Unsafe output path/);
    await assert.rejects(buildPhaseOneSlice({outputDir: join(root, 'demo/should-not-exist')}), /Unsafe output path/);
    const foreignZip = join(scratch, 'foreign.zip'); await writeFile(foreignZip, 'keep archive');
    await assert.rejects(buildPhaseOneSlice({outputDir: join(scratch, 'foreign')}), /unowned archive/);
    assert.equal(await readFile(foreignZip, 'utf8'), 'keep archive');
  });

  await t.test('missing modules/assets and drifted projection fail before creating output', async () => {
    const fixture = join(scratch, 'source'); await mkdir(fixture);
    const sources = await readJSON(join(first.output, 'asset-sources.json'));
    const required = [...names].filter(name => name.startsWith('demo/') || name.startsWith('assets/') || name === 'LICENSE');
    required.push(...new Set(sources.assets.map(item => item.repositoryManifest)));
    for (const file of required) {
      await mkdir(dirname(join(fixture, file)), {recursive: true});
      await copyFile(join(root, file), join(fixture, file));
    }
    const outputDir = join(scratch, 'invalid');
    for (const file of ['demo/phase-one/opening.html', 'demo/phase-one/opening.js', 'demo/fusion-lab/session.js', 'assets/art/journal-native/play-sky.jpg']) {
      const bytes = await readFile(join(fixture, file)); await rm(join(fixture, file));
      await assert.rejects(buildPhaseOneSlice({outputDir, sourceRoot: fixture}), /ENOENT/);
      await writeFile(join(fixture, file), bytes);
    }
    await writeFile(join(fixture, 'demo/production-campaign.js'), before.toString().replace('ui:linkedUI', 'ui:changedUI'));
    await assert.rejects(buildPhaseOneSlice({outputDir, sourceRoot: fixture}), /review the slice packaging projection/);
    assert.ok(!(await readdir(scratch)).includes('invalid'));
    assert.ok(!(await readdir(scratch)).some(name => name.startsWith('.phase-one-build-')));
  });
});

test('dependency scanner rejects computed imports and paths outside the package', () => {
  assert.throws(() => runtimeDependencies('demo/phase-one/x.js', "import('./' + kind + '.js')"), /Computed import/);
  assert.throws(() => runtimeDependencies('demo/phase-one/x.js', "import('https://example.com/app.js')"), /Non-relative/);
  assert.throws(() => runtimeDependencies('demo/phase-one/x.js', "import('../../../demo/outside.js')"), /escapes package/);
  assert.throws(() => runtimeDependencies('demo/phase-one/x.js', "import('../../docs/data.js')"), /outside runtime roots/);
});
