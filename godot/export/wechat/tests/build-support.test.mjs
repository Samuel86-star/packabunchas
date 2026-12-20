import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, linkSync, mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { readGitSource, runWithSingleThreadedImport, validatePreparedProject } from '../build-support.mjs';

function temporaryProject(source) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'packabunchas-build-support-'));
  const file = path.join(root, 'project.godot');
  writeFileSync(file, source);
  return { root, file };
}

test('single-threaded import adds the editor setting only inside staging and restores exact bytes', () => {
  const original = '[application]\nconfig/name="星际拼客"\n\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n';
  const { root, file } = temporaryProject(original);
  try {
    const result = runWithSingleThreadedImport(root, () => {
      const staged = readFileSync(file, 'utf8');
      assert.match(staged, /^\[editor\]\nimport\/use_multiple_threads=false$/m);
      assert.equal(staged.includes('editor/import/use_multiple_threads'), false);
      return 'import-complete';
    });
    assert.equal(result, 'import-complete');
    assert.equal(readFileSync(file, 'utf8'), original);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('single-threaded import replaces an existing staging setting without duplicating it', () => {
  const original = '[editor]\nimport/use_multiple_threads=true\n\n[application]\nconfig/name="星际拼客"\n';
  const { root, file } = temporaryProject(original);
  try {
    runWithSingleThreadedImport(root, () => {
      const staged = readFileSync(file, 'utf8');
      assert.equal(staged.match(/^import\/use_multiple_threads=false$/gm).length, 1);
      assert.doesNotMatch(staged, /^import\/use_multiple_threads=true$/m);
    });
    assert.equal(readFileSync(file, 'utf8'), original);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('failed imports restore project.godot before propagating the error', () => {
  const original = '[application]\nconfig/name="星际拼客"\n';
  const { root, file } = temporaryProject(original);
  try {
    assert.throws(() => runWithSingleThreadedImport(root, () => {
      assert.match(readFileSync(file, 'utf8'), /^import\/use_multiple_threads=false$/m);
      throw new Error('import failed');
    }), /import failed/);
    assert.equal(readFileSync(file, 'utf8'), original);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function stagingMarkers(project) {
  mkdirSync(project, { recursive: true });
  mkdirSync(path.join(project, 'wechat'));
  writeFileSync(path.join(project, 'owners.json'), '{}');
}

test('WeChat checks the actual native project before creating output for a prepared build', () => {
  const native = path.resolve(import.meta.dirname, '../../..');
  assert.throws(() => validatePreparedProject(native), /Refusing to import the native Godot project:/);
  const source = readFileSync(new URL('../build.mjs', import.meta.url), 'utf8');
  const guard = source.indexOf('if (prepared) validatePreparedProject(project);');
  assert(guard >= 0 && guard < source.indexOf('mkdirSync(out,'));
});

test('prepared and import guards reject native directory aliases and project.godot links before writing', t => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'packabunchas-native-link-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const nativeProject = path.join(root, 'Godot');
  const file = path.join(nativeProject, 'project.godot');
  const original = Buffer.from('[application]\nconfig/name="Protected"\n');
  stagingMarkers(nativeProject);
  writeFileSync(file, original);
  const link = path.join(root, 'godot-link');
  symlinkSync(nativeProject, link, 'dir');
  const directories = [nativeProject, link];
  const alias = path.join(root, 'godot');
  if (existsSync(alias)) directories.push(alias);
  const files = [];
  for (const [name, create] of [['symlink', symlinkSync], ['hardlink', linkSync]]) {
    const staging = path.join(root, name);
    stagingMarkers(staging);
    create(file, path.join(staging, 'project.godot'));
    files.push(staging);
  }
  const before = statSync(file, { bigint: true }).mtimeNs;
  for (const project of [...directories, ...files]) {
    const expected = directories.includes(project) ? /Refusing to import the native Godot project:/
      : /Refusing to import the native Godot project through a project\.godot alias/;
    assert.throws(() => validatePreparedProject(project, { nativeProject }), expected, project);
    assert.throws(() => runWithSingleThreadedImport(project, () => assert.fail('native import must not run'),
      { nativeProject }), expected, project);
    assert.deepEqual(readFileSync(file), original);
    assert.equal(statSync(file, { bigint: true }).mtimeNs, before, project);
  }
});

test('external prepared projects require a regular owners.json and a wechat directory', t => {
  const { root } = temporaryProject('[application]\n');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const owners = path.join(root, 'owners.json');
  const wechat = path.join(root, 'wechat');
  const reject = () => assert.throws(() => validatePreparedProject(root), /staging markers/);
  reject();
  writeFileSync(owners, '{}');
  reject();
  writeFileSync(wechat, '');
  reject();
  rmSync(wechat);
  mkdirSync(wechat);
  mkdirSync(path.join(root, 'shared'));
  writeFileSync(path.join(root, 'shared/platform.gd'), readFileSync(new URL('../source/platform.gd', import.meta.url)));
  for (const name of ['packing/packing_attempt.gd', 'star-letter-weaving/signal_attempt.gd',
    'star-chart-puzzle/chart_attempt.gd', 'starport-convoy/convoy_attempt.gd']) {
    const target = path.join(root, 'scenes', name);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, readFileSync(new URL('../../../scenes/' + name, import.meta.url)));
  }
  validatePreparedProject(root);
  writeFileSync(path.join(root, 'scenes/packing/packing_attempt.gd'), 'stale');
  assert.throws(() => validatePreparedProject(root), /outdated hint rules.*packing_attempt/);
  rmSync(owners);
  mkdirSync(owners);
  reject();
});

test('a prepared project cannot pair an old image bridge with the share-only host', t => {
  const { root } = temporaryProject('[application]\n');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  stagingMarkers(root);
  const reject = () => assert.throws(() => validatePreparedProject(root), /platform\.gd.*prepare\.mjs/);
  reject();
  mkdirSync(path.join(root, 'shared'));
  writeFileSync(path.join(root, 'shared/platform.gd'), 'host().requestChartImage(action, data, callback)\n');
  reject();
});

test('INI editing is editor-scoped, duplicate-free and CRLF-safe', () => {
  const original = '[application]\r\nimport/use_multiple_threads=true\r\n\r\n[editor]   \r\n'
    + 'import/use_multiple_threads=true\r\n  import/use_multiple_threads = true  \r\neditor/other=true\r\n'
    + '[rendering]\r\nimport/use_multiple_threads=true\r\n';
  const { root, file } = temporaryProject(original);
  try {
    runWithSingleThreadedImport(root, () => {
      const staged = readFileSync(file, 'utf8');
      assert.equal(staged.split('import/use_multiple_threads=false').length - 1, 1);
      assert.equal(staged.split('import/use_multiple_threads=true').length - 1, 2);
      assert.match(staged, /^\[application\]\r\nimport\/use_multiple_threads=true\r$/m);
      assert.match(staged, /^\[editor\]   \r$/m);
      assert.match(staged, /^editor\/other=true\r$/m);
      assert.match(staged, /^\[rendering\]\r\nimport\/use_multiple_threads=true\r$/m);
      assert.doesNotMatch(staged, /  import\/use_multiple_threads = true/);
      assert.doesNotMatch(staged, /(?<!\r)\n/);
    });
    assert(readFileSync(file).equals(Buffer.from(original)));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('repeated editor sections cannot re-enable threaded import across commented section headers', t => {
  const original = '[editor]\r\nimport/use_multiple_threads=true\r\n'
    + '  [rendering] ; note\r\nimport/use_multiple_threads=true\r\n'
    + '[editor] ; again\r\n  import/use_multiple_threads = true\r\neditor/other=true\r\n'
    + '[editor]\r\nimport/use_multiple_threads=true';
  const expected = '[editor]\r\nimport/use_multiple_threads=false\r\n'
    + '  [rendering] ; note\r\nimport/use_multiple_threads=true\r\n'
    + '[editor] ; again\r\neditor/other=true\r\n[editor]\r\n';
  const { root, file } = temporaryProject(original);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const check = () => assert.equal(readFileSync(file, 'utf8'), expected);
  assert.throws(() => runWithSingleThreadedImport(root, () => {
    check();
    throw new Error('import failed');
  }), /import failed/);
  assert.deepEqual(readFileSync(file), Buffer.from(original));
  runWithSingleThreadedImport(root, check);
  assert.deepEqual(readFileSync(file), Buffer.from(original));
});

test('a final editor header without a newline gets a separate setting line', t => {
  for (const original of ['[editor]', '[application]\r\n[editor]', '[application]\r\n[editor] ; note']) {
    const { root, file } = temporaryProject(original);
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const eol = original.includes('\r\n') ? '\r\n' : '\n';
    runWithSingleThreadedImport(root, () => {
      assert.equal(readFileSync(file, 'utf8'), original + eol + 'import/use_multiple_threads=false' + eol);
    });
    assert.deepEqual(readFileSync(file), Buffer.from(original));
  }
});

test('Git source metadata reports a short commit and porcelain dirty state', () => {
  const execute = (command, args) => {
    assert.equal(command, 'git');
    if (args.includes('rev-parse')) return { status: 0, stdout: 'abc123def456\n', stderr: '' };
    assert(args.includes('--untracked-files=all'));
    return { status: 0, stdout: ' M godot/export/wechat/build.mjs\n', stderr: '' };
  };
  assert.deepEqual(readGitSource('/repo', execute), { commit: 'abc123def456', dirty: true });
  const clean = (command, args) => ({ status: 0, stdout: args.includes('rev-parse') ? 'abc123def456\n' : '', stderr: '' });
  assert.deepEqual(readGitSource('/repo', clean), { commit: 'abc123def456', dirty: false });
});

test('Git metadata degrades safely outside a repository or without Git', () => {
  const unavailable = () => ({ status: 128, stdout: '', stderr: 'fatal: not a git repository' });
  assert.deepEqual(readGitSource('/not-a-repository', unavailable), { commit: null, dirty: null });
  const missing = () => { throw new Error('git unavailable'); };
  assert.deepEqual(readGitSource('/not-a-repository', missing), { commit: null, dirty: null });
});

test('build metadata stays outside the content hash and reaches both output manifests', () => {
  const source = readFileSync(new URL('../build.mjs', import.meta.url), 'utf8');
  const hash = source.match(/const buildId = sha256\(Buffer\.concat\(\[([\s\S]*?)\]\)\)\.slice\(0, 12\)/);
  assert(hash, 'buildId keeps its existing content-hash expression');
  assert.doesNotMatch(hash[1], /\bsource\b|gitCommit|gitDirty/);
  assert.match(hash[1], /readFileSync\(path\.join\(hosted, 'boot-status\.js'\)\)/);
  assert.match(source, /preparedExternal: Boolean\(prepared\)/);
  assert.match(source, /const manifest = \{ buildId, source,/);
  assert.match(source, /const result = \{ buildId, source,/);
});

test('Web build reuses single-threaded staging import', () => {
  const source = readFileSync(new URL('../../web/build.mjs', import.meta.url), 'utf8');
  assert.match(source, /import \{ runWithSingleThreadedImport \} from '\.\.\/wechat\/build-support\.mjs'/);
  assert.match(source, /runWithSingleThreadedImport\(staging, \(\) => \{/);
  const imported = source.indexOf('runWithSingleThreadedImport(staging, () => {');
  const exported = source.indexOf("'--export-release'");
  assert(imported >= 0 && exported > imported);
});

test('web flow fixture reports structured ENOENT for absent paths', () => {
  const source = readFileSync(new URL('web-flow.cjs', import.meta.url), 'utf8');
  assert.match(source, /error\.code='ENOENT'/);
  assert.match(source, /error\.errno=1300002/);
  assert.match(source, /accessSync:fail no such file or directory/);
});

test('build splice restores saves after initFS and before Godot callMain', () => {
  const build = readFileSync(new URL('../build.mjs', import.meta.url), 'utf8');
  const adapter = readFileSync(new URL('../../wechat-smoke/host/runtime-adapter.js', import.meta.url), 'utf8');
  const anchor = 'await engine.initFS([]);';
  const injected = 'await engine.initFS([]);\n    config.configureEngine(engine);';
  assert.match(build, /readFileSync\(adapter,\s*'utf8'\)\.replace\(\s*'await engine\.initFS\(\[\]\);',\s*'await engine\.initFS\(\[\]\);\\n\s*config\.configureEngine\(engine\);'\s*\)/);
  assert.equal(adapter.split(anchor).length, 2, 'The runtime adapter must expose one initFS anchor');
  const built = adapter.replace(anchor, injected);
  const init = built.indexOf(anchor);
  const restore = built.indexOf('config.configureEngine(engine);');
  const callMain = built.indexOf('engine.callMain(');
  assert(init >= 0 && restore > init && callMain > restore,
    'A restore exception must occur before Godot callMain');
});

test('built runtime adapter reports restore failure and never calls Godot main', async () => {
  const adapter = readFileSync(new URL('../../wechat-smoke/host/runtime-adapter.js', import.meta.url), 'utf8');
  const built = adapter.replace('await engine.initFS([]);',
    'await engine.initFS([]);\n    config.configureEngine(engine);');
  const context = {
    module: { exports: {} }, exports: {}, console, setTimeout, clearTimeout,
    require(name) {
      assert.equal(name, './startup-screen');
      return { backingSize: () => [320, 568], contextAttributes: () => ({}) };
    },
  };
  vm.runInNewContext(`(function(require,module,exports){${built}\n})(require,module,exports);`, context,
    { filename: 'built-runtime-adapter.js' });
  const events = [];
  let mainCalls = 0;
  const engine = { async initFS() {}, callMain() { mainCalls++; } };
  const factory = () => Promise.resolve(engine);
  factory.setSmokeClock = () => 'test';
  factory.setSmokeNavigator = () => 'test';
  factory.setSmokeDocument = () => {};
  const host = {
    getWindowInfo: () => ({ windowWidth: 320, windowHeight: 568, pixelRatio: 1 }),
    getFileSystemManager: () => ({ readFileSync() { assert.fail('pack read must not follow restore failure'); } }),
  };
  const canvas = { style: {}, getContext: () => null };
  const bridge = {
    report(event, payload) { events.push([event, payload]); },
    isSceneReady: () => false,
  };
  await context.module.exports.startRuntime(host, {}, {
    godotWasmPath: 'unused',
    loadOfficialModule: () => factory,
    configureEngine() {
      const error = Error('Save restore failed during integration test');
      error.code = 'SAVE_RESTORE_FAILED';
      throw error;
    },
  }, canvas, bridge, () => 0, { pack: Promise.resolve({ path: 'core/game.zip' }) });
  assert.equal(mainCalls, 0);
  const failure = events.find(([event]) => event === 'runtime_start_failed');
  assert(failure);
  assert.equal(failure[1].stage, 'read_pack');
  assert.match(failure[1].message, /Save restore failed during integration test/);
  assert.equal(failure[1].godotStarted, false);
});
