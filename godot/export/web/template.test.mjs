import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Exercise the real build entry point with an engine double: this checks path
// selection and preset serialization, not the contents of a Godot template ZIP.
function fixture(t) {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'packabunchas-web-template-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, 'source/godot');
  const build = path.join(project, 'export/web/build.mjs');
  for (const directory of ['app', 'assets', 'scenes', 'shared', 'export/web', 'export/wechat']) {
    mkdirSync(path.join(project, directory), { recursive: true });
  }
  copyFileSync(path.join(import.meta.dirname, 'build.mjs'), build);
  copyFileSync(path.join(import.meta.dirname, '../wechat/build-support.mjs'), path.join(project, 'export/wechat/build-support.mjs'));
  for (const name of ['project.godot', 'default_bus_layout.tres', 'export/web/shell.html']) {
    writeFileSync(path.join(project, name), '');
  }
  const home = path.join(root, 'home');
  const temp = path.join(root, 'tmp');
  mkdirSync(home);
  mkdirSync(temp);
  const engine = path.join(root, 'godot-double.mjs');
  writeFileSync(engine, `#!${process.execPath}
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const args = process.argv.slice(2);
if (args.includes('--version')) console.log('4.7.2.stable.fixture');
const project = args[args.indexOf('--path') + 1];
if (args.includes('--import')) process.stdout.write(readFileSync(path.join(project, 'project.godot')));
if (args.includes('--export-release')) {
  const out = path.dirname(args.at(-1));
  assert.equal(readFileSync(path.join(project, 'project.godot'), 'utf8'), '', 'Import settings must be restored before export');
  const preset = readFileSync(path.join(project, 'export_presets.cfg'));
  for (const name of ['index.html', 'index.js', 'index.wasm', 'index.pck']) {
    writeFileSync(path.join(out, name), name === 'index.pck' ? preset : 'fixture');
  }
}
`, { mode: 0o700 });
  const env = { ...process.env, HOME: home, CFFIXED_USER_HOME: home, TMPDIR: temp, GODOT_BIN: engine };
  delete env.WEB_TEMPLATE;
  delete env.WEB_BUILD_OUT;
  const standard = path.join(home,
    'Library/Application Support/Godot/export_templates/4.7.2.stable/web_nothreads_release.zip');
  const template = file => {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from('504b05060000000000000000000000000000000000000000', 'hex'));
    return file;
  };
  const run = overrides => spawnSync(process.execPath, [build], {
    cwd: root, env: { ...env, ...overrides }, encoding: 'utf8', timeout: 5000,
  });
  return { root, standard, template, run, defaultOut: path.join(project, 'export/web/generated') };
}

test('Web uses the standard single-thread template and default output without overrides', { timeout: 10000 }, t => {
  const f = fixture(t);
  f.template(f.standard);
  const result = f.run({});
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).out, f.defaultOut);
  assert.match(readFileSync(path.join(f.defaultOut, 'import.log'), 'utf8'), /^\[editor\]\r?\nimport\/use_multiple_threads=false$/m);
  assert(readFileSync(path.join(f.defaultOut, 'index.pck'), 'utf8')
    .includes(`custom_template/release=${JSON.stringify(f.standard)}`));
});

test('WEB_TEMPLATE overrides the standard template and resolves relative paths with spaces', { timeout: 10000 }, t => {
  const f = fixture(t);
  f.template(f.standard);
  const custom = f.template(path.join(f.root, 'custom templates/release "single".zip'));
  const out = path.join(f.root, 'web output');
  const result = f.run({ WEB_TEMPLATE: path.relative(f.root, custom), WEB_BUILD_OUT: out });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).out, out);
  assert(readFileSync(path.join(out, 'index.pck'), 'utf8')
    .includes(`custom_template/release=${JSON.stringify(custom)}`));
  assert(!existsSync(f.defaultOut));
});

for (const invalid of ['missing default', 'missing override', 'directory override']) {
  test(`Web rejects ${invalid} before creating output`, { timeout: 10000 }, t => {
    const f = fixture(t);
    const attempted = invalid === 'missing default' ? f.standard : path.join(f.root, 'custom.zip');
    if (invalid !== 'missing default') f.template(f.standard);
    if (invalid === 'directory override') mkdirSync(attempted);
    const result = f.run(invalid === 'missing default' ? {} : { WEB_TEMPLATE: attempted });
    assert.equal(result.error, undefined);
    assert.notEqual(result.status, 0);
    assert(result.stderr.includes('Single-thread Web template file not found: ' + attempted));
    assert(result.stderr.includes('Set WEB_TEMPLATE to the Godot 4.7.2 web_nothreads_release.zip file.'));
    assert(!existsSync(f.defaultOut));
  });
}
