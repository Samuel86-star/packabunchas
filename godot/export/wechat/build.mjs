import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPack, partition } from './split-pck.mjs';
import { owner, stationPacks, shippedStationPacks } from './ownership.mjs';
import { validateFontCoverage } from './font-coverage.mjs';
import { verifyScriptCompilation } from './font-export.mjs';
import { checkHintSettings, hintConfig } from './hint-config.mjs';
import { prepareRuntime } from './engine/prepare-runtime.mjs';
import { readGitSource, runWithSingleThreadedImport, validatePreparedProject } from './build-support.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const smoke = path.join(root, '../wechat-smoke');
const out = path.resolve(process.env.WECHAT_BUILD_OUT || path.join(root, 'generated'));
const [webZip, wechatZip, prepared] = process.argv.slice(2);
if (!webZip || !wechatZip) throw new Error('Usage: build.mjs official-web.zip compatible-r2.zip [prepared-project]');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const pinned = '19e4c1471f2b6001699b91194e1f4ed97a01fc1f74908250e9648bbaffcdf0d4';
if (sha256(readFileSync(wechatZip)) !== pinned) throw new Error('Expected pinned compatible r2 ZIP');
const godot = process.env.GODOT_BIN || 'godot';
const project = prepared || mkdtempSync('/private/tmp/packabunchas-wechat-build.');
if (prepared) validatePreparedProject(project);
const qa = process.env.WECHAT_QA_FLOW === '1';
const shipped = shippedStationPacks(qa);
const perfTrace = process.env.WECHAT_PERF_TRACE === '1';
const baseline = process.env.WECHAT_BENCH_BASELINE === '1';
const hints = hintConfig(process.env);
const source = { ...readGitSource(path.resolve(root, '../../..')), preparedExternal: Boolean(prepared) };
if (baseline && !qa) throw new Error('The baseline is available only for QA profiling');
if (qa && out === path.join(root, 'generated')) throw new Error('QA must build to a separate WECHAT_BUILD_OUT');
mkdirSync(out, { recursive: true });

function run(command, args, log) {
  const result = spawnSync(command, args, { maxBuffer: 24 * 1024 * 1024 });
  const transcript = Buffer.concat([result.stdout || Buffer.alloc(0), result.stderr || Buffer.alloc(0)]);
  if (log) writeFileSync(path.join(out, log), transcript);
  if (result.status !== 0 || result.error || (log === 'export.log' && /SCRIPT ERROR:|Shader compilation failed/.test(transcript.toString()))) {
    throw new Error(command + ' failed: ' + (result.error || result.signal || transcript.toString().slice(-2500)));
  }
  return result.stdout;
}
if (!prepared) run(process.execPath, [path.join(root, 'prepare.mjs'), project, path.resolve(webZip)], 'prepare.log');
else console.log('Font cmap coverage', validateFontCoverage(project));
if (existsSync(path.join(project, 'wechat/qa_flow.gd')) !== qa) {
  throw new Error('Staged QA autoload does not match the requested build mode');
}
const providers = JSON.parse(readFileSync(path.join(project, 'owners.json')));
if (existsSync(path.join(project, 'wechat/ad_bridge.gd')) !== qa
    || (!qa && Object.entries(providers).some(([name, group]) => group === 'bridge' || owner(name) === 'bridge'))) {
  throw new Error('Staged station or mock assets do not match the build mode. Run prepare.mjs again.');
}
checkHintSettings(readFileSync(path.join(project, 'project.godot'), 'utf8'), process.env);
const whole = path.join(out, 'whole.pck');
// Finish editor imports before rendering/export visits the staged font resources.
// On a cold project the combined export-and-import can race font notifications.
runWithSingleThreadedImport(project, () => {
  run(godot, ['--headless', '--path', project, '--log-file', path.join(out, 'import-engine.log'), '--import'], 'import.log');
});
console.log('Prepared GDScripts', verifyScriptCompilation(project, path.join(out, 'compile.log')));
run(godot, ['--headless', '--path', project, '--log-file', path.join(out, 'engine.log'), '--export-pack', 'Web', whole], 'export.log');

const route = name => providers[name.replace(/\.remap$/, '').replace(/\.gdc$/, '.gd').replace(/\.import$/, '')] || owner(name);
const wholePack = readPack(readFileSync(whole));
for (const name of wholePack.entries.keys()) {
  if (!qa && (owner(name) === 'bridge' || /^wechat\/ad_bridge\./.test(name))) {
    throw new Error('Unexpected QA-only entry in production export: ' + name);
  }
  if (/\.(?:mp3str|sample|oggstr|mp3|wav|ogg)(?:\.import)?$/.test(name)) {
    throw new Error('Engine audio must not duplicate host audio: ' + name);
  }
}
const packs = partition(wholePack, route);
if (packs.size !== shipped.length + 1 || !['core', ...shipped].every(id => packs.has(id))) {
  throw new Error('Station pack set does not match the build mode. Run prepare.mjs again.');
}
const gameDirectory = process.env.WECHAT_GAME_DIR || 'project';
if (!/^[a-z][a-z0-9-]*$/.test(gameDirectory)) throw new Error('Invalid WECHAT_GAME_DIR');
const hosted = path.join(out, gameDirectory);
mkdirSync(hosted, { recursive: true });
for (const group of ['runtime', 'core', ...stationPacks.map(id => 'pack-' + id)]) {
  rmSync(path.join(hosted, group), { recursive: true, force: true });
}
for (const group of ['runtime', 'core', ...shipped.map(id => 'pack-' + id)]) {
  mkdirSync(path.join(hosted, group));
  writeFileSync(path.join(hosted, group, 'game.js'), "'use strict';\n");
}
const bridgeFiles = qa ? ['bridge.js', 'bridge-core.js', 'rewarded-ad-mock.js'] : ['bridge.js'];
if (!qa) {
  // An explicitly reused output may previously have been a QA or CDN build.
  rmSync(path.join(out, 'pack-bridge.pck'), { force: true });
  for (const file of ['bridge-core.js', 'rewarded-ad-mock.js']) rmSync(path.join(hosted, file), { force: true });
}
for (const file of bridgeFiles) {
  cpSync(path.join(smoke, 'host', qa ? file : 'bridge-core.js'), path.join(hosted, file));
}
for (const file of ['boot-status.js', 'bootstrap.js', 'entropy.js', 'runtime-adapter.js', 'startup-screen.js', 'startup.jpg']) {
  cpSync(path.join(smoke, 'host', file), path.join(hosted, file));
}
for (const file of readdirSync(path.join(root, 'host'))) cpSync(path.join(root, 'host', file), path.join(hosted, file));
const bootstrap = path.join(hosted, 'bootstrap.js');
const bootstrapSource = readFileSync(bootstrap, 'utf8');
writeFileSync(bootstrap, bootstrapSource.slice(0, bootstrapSource.indexOf('function probeEtc2'))
  .replace("'smoke-runtime'", "'runtime'") + 'module.exports = { loadSubpackage, probeLocalWasm };\n');
const status = path.join(hosted, 'boot-status.js');
writeFileSync(status, readFileSync(status, 'utf8')
  .replace('冒烟启动失败', '启动失败').replace("ready(true)", "ready(false)"));
writeFileSync(path.join(hosted, 'progress-shader.js'),
  'module.exports = ' + JSON.stringify(readFileSync(path.join(project, 'wechat/boot_progress.gdshaderinc'), 'utf8')) + ';\n');
const adapter = path.join(hosted, 'runtime-adapter.js');
writeFileSync(adapter, readFileSync(adapter, 'utf8').replace('await engine.initFS([]);', 'await engine.initFS([]);\n    config.configureEngine(engine);'));

const runtime = path.join(hosted, 'runtime/godot');
mkdirSync(runtime);
const extract = member => run('unzip', ['-p', wechatZip, member]);
cpSync(path.join(smoke, 'host/runtime/probe.wasm'), path.join(hosted, 'runtime/probe.wasm'));
const wasm = prepareRuntime(extract('godot.wasm.br'), path.join(root, 'generated/engine-cache'));
writeFileSync(path.join(runtime, 'game.wasm.br'), wasm);
writeFileSync(path.join(runtime, 'GODOT_COPYRIGHT.txt'), extract('GODOT_COPYRIGHT.txt'));
let glue = extract('godot.js').toString();
for (const [old, replacement] of [
  ['requestAnimationFrame(func){if(typeof requestAnimationFrame',
    'requestAnimationFrame(func){if(wechatMainLoopRequest){wechatMainLoopRequest(func);return}if(typeof requestAnimationFrame'],
  ['GodotConfig.canvas.parentElement.appendChild(ime)', 'document.body.appendChild(ime)'],
  ['function _godot_js_display_window_icon_set(p_ptr,p_len){', 'function _godot_js_display_window_icon_set(p_ptr,p_len){if(typeof Blob==="undefined")return;'],
]) {
  if (glue.split(old).length !== 2) throw new Error('Engine glue anchor changed');
  glue = glue.replace(old, replacement);
}
writeFileSync(path.join(runtime, 'game.js'), `let wechatMainLoopRequest;
let document=globalThis.document, performance=globalThis.performance,
navigator=globalThis.navigator, crypto=globalThis.crypto;
${glue}
module.exports=Godot;
Godot.setWechatMainLoopRequest=value=>{wechatMainLoopRequest=value;};
Godot.setSmokeDocument=value=>{document=value;};
Godot.setSmokeCrypto=value=>{crypto=value;};
Godot.setSmokeClock=now=>{
  if(typeof performance?.now==='function')return 'performance.now';
  performance={now};return 'Date.now-clamped';
};
Godot.setSmokeNavigator=fallback=>{
  if(typeof navigator?.userAgent==='string')return 'native';
  navigator=fallback();return 'wx.getDeviceInfo';
};
`);
// Keep a main-package factory for iOS hosts that fail to register nested
// subpackage JS modules. The runtime copy stays beside its WASM assets.
cpSync(path.join(runtime, 'game.js'), path.join(hosted, 'godot-engine.js'));

const cdn = process.env.WECHAT_CDN_MANIFEST ? JSON.parse(readFileSync(process.env.WECHAT_CDN_MANIFEST)) : {};
if (!qa) delete cdn.bridge;
const fontLicenses = ['OFL.txt', 'storybook-OFL.txt', 'runtime-symbols-OFL.txt'];
const audioFiles = Object.keys(providers).filter(name => name.endsWith('.mp3')).sort();
const buildId = sha256(Buffer.concat([
  ...packs.values(),
  ...bridgeFiles.map(file => readFileSync(path.join(hosted, file))),
  Buffer.from(sha256(wasm)),
  readFileSync(path.join(hosted, 'runtime-adapter.js')),
  readFileSync(path.join(hosted, 'boot-status.js')),
  readFileSync(path.join(hosted, 'entropy.js')),
  readFileSync(path.join(hosted, 'godot-engine.js')),
  ...readdirSync(path.join(root, 'host')).sort().flatMap(name => [Buffer.from(name + '\0'), readFileSync(path.join(root, 'host', name))]),
  Buffer.from(JSON.stringify(hints)),
  // Host audio is intentionally absent from the PCKs, but is still part of
  // the release identity. Include both its path and content digest.
  ...audioFiles.map(name => Buffer.from(name + '\0' + sha256(readFileSync(path.join(project, name))))),
  ...fontLicenses.map(name => readFileSync(path.join(project, 'assets', name))), Buffer.from(JSON.stringify(cdn)),
])).slice(0, 12);
const manifest = { buildId, source, qa, perfTrace, stations: {}, audio: {}, baseline,
  hints, quietPreview: (qa || perfTrace) ? process.env.WECHAT_QUIET_PREVIEW === '1' : process.env.WECHAT_QUIET_PREVIEW !== '0' };
for (const [group, bytes] of packs) {
  const folder = group === 'core' ? group : 'pack-' + group;
  if (group !== 'core') {
    manifest.stations[group] = { subpackage: folder, path: folder + '/game.zip', bytes: bytes.length, sha256: sha256(bytes) };
    if (cdn[group]) {
      if (!/^https:\/\//.test(cdn[group])) throw new Error('Expected HTTPS CDN URL for ' + group);
      Object.assign(manifest.stations[group], { url: cdn[group], audioLocal: true });
      writeFileSync(path.join(out, folder + '.pck'), bytes);
      continue;
    }
  }
  writeFileSync(path.join(hosted, folder, 'game.zip'), bytes);
}
const licenses = path.join(hosted, 'core/font-licenses');
mkdirSync(licenses);
for (const filename of fontLicenses) {
  cpSync(path.join(project, 'assets', filename), path.join(licenses, filename));
}
for (const filename of audioFiles) {
  const group = providers[filename];
  const target = (group === 'core' ? group : 'pack-' + group) + '/audio/' + filename.slice(7);
  mkdirSync(path.dirname(path.join(hosted, target)), { recursive: true });
  cpSync(path.join(project, filename), path.join(hosted, target));
  manifest.audio['res://' + filename] = target;
}
writeFileSync(path.join(hosted, 'production-manifest.js'), 'module.exports = ' + JSON.stringify(manifest) + ';\n');
const subpackages = [{ name: 'runtime', root: 'runtime/' }, { name: 'core', root: 'core/' },
  ...shipped.map(id => ({ name: 'pack-' + id, root: 'pack-' + id + '/' }))];
writeFileSync(path.join(hosted, 'game.json'), JSON.stringify({ deviceOrientation: 'portrait', subpackages }));
const configPath = path.join(hosted, 'project.config.json');
if (!existsSync(configPath)) {
  const config = JSON.parse(readFileSync(path.join(smoke, 'host/project.config.template.json')));
  config.appid = process.env.WECHAT_APPID || 'touristappid';
  config.description = qa ? '星际拼客 Godot 微信小游戏五站验证' : '星际拼客 Godot 微信小游戏';
  config.projectname = 'packabunchas-wechat-production';
  writeFileSync(configPath, JSON.stringify(config, null, 2));
}
function size(directory) {
  return readdirSync(directory, { withFileTypes: true }).reduce((total, entry) => {
    if (/^project\..*config\.json$/.test(entry.name)) return total;
    const name = path.join(directory, entry.name);
    return total + (entry.isDirectory() ? size(name) : readFileSync(name).length);
  }, 0);
}
const packageBytes = Object.fromEntries(subpackages.map(row => [row.root, size(path.join(hosted, row.root))]));
const totalBytes = size(hosted);
const mainBytes = totalBytes - Object.values(packageBytes).reduce((a, b) => a + b, 0);
const result = { buildId, source, mainBytes, packageBytes, totalBytes, stationPacks: manifest.stations, corePck: packs.get('core').length };
writeFileSync(path.join(out, 'measurements.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
if (mainBytes >= 4_000_000 || totalBytes > 30_000_000) process.exitCode = 2;
