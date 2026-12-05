import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(root, 'generated');
const web = path.join(output, 'web');
const godot = process.env.GODOT_BIN || 'godot';
const [command, templateArg, etc2Pack] = process.argv.slice(2);
const compatible = command === 'pack-compatible';
const wechat = path.join(output, command === 'host' ? 'wechat-probe' : compatible ? 'wechat-compatible' : 'wechat');
const compatibleArchiveHash = '19e4c1471f2b6001699b91194e1f4ed97a01fc1f74908250e9648bbaffcdf0d4';

function run(file, args, log) {
  const result = spawnSync(file, args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  const transcript = (result.stdout || '') + (result.stderr || '');
  if (log) writeFileSync(path.join(output, log), transcript);
  if (result.error || result.status !== 0 || (log === 'export.log' && /SCRIPT ERROR:|Shader compilation failed/.test(transcript))) {
    throw new Error(`${file} ${args.join(' ')} (${result.error || result.signal || result.status})\n${transcript.slice(-6000)}`);
  }
  return transcript.trim();
}

function bytesIn(dir) {
  return readdirSync(dir, { withFileTypes: true }).reduce((bytes, entry) => {
    const filename = path.join(dir, entry.name);
    return bytes + (entry.isDirectory() ? bytesIn(filename) : readFileSync(filename).length);
  }, 0);
}

function measure(filename) {
  const bytes = readFileSync(path.join(web, filename));
  const compressed = brotliCompressSync(bytes, {
    params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
  });
  const gzip = gzipSync(bytes, { level: 9 });
  writeFileSync(path.join(web, `${filename}.br`), compressed);
  writeFileSync(path.join(web, `${filename}.gz`), gzip);
  return {
    bytes: bytes.length,
    brotliBytes: compressed.length,
    gzipBytes: gzip.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  };
}

function loadCompatibleEngine(archivePath) {
  const archive = path.resolve(archivePath);
  if (createHash('sha256').update(readFileSync(archive)).digest('hex') !== compatibleArchiveHash) {
    throw new Error('The ZIP does not match the pinned Godot 4.7.2 WeChat r2 release');
  }
  const extract = (name) => {
    const result = spawnSync('unzip', ['-p', archive, name], { maxBuffer: 8 * 1024 * 1024 });
    if (result.error || result.status !== 0) throw new Error(`Cannot read ${name} from the verified template archive`);
    return result.stdout;
  };
  return { script: extract('godot.js').toString('utf8'), wasm: extract('godot.wasm.br'), notices: extract('GODOT_COPYRIGHT.txt') };
}

function stageEngine(staged, candidate) {
  const original = candidate ? candidate.script : readFileSync(path.join(web, 'game.js'), 'utf8');
  const patches = [
    ['GodotConfig.canvas.parentElement.appendChild(ime)', 'document.body.appendChild(ime)'],
    ['function _godot_js_display_window_icon_set(p_ptr,p_len){',
      'function _godot_js_display_window_icon_set(p_ptr,p_len){if(typeof Blob==="undefined")return;'],
  ];
  let glue = original;
  for (const [anchor, replacement] of patches) {
    if (glue.split(anchor).length !== 2) throw new Error(`Official 4.7.2 Web loader anchor changed: ${anchor}`);
    glue = glue.replace(anchor, replacement);
  }
  writeFileSync(path.join(staged, 'game.js'), `let document = globalThis.document;
let performance = globalThis.performance;
let navigator = globalThis.navigator;
let crypto = globalThis.crypto;
${glue}
module.exports = Godot;
module.exports.smokeEngine = Engine;
module.exports.setSmokeDocument = value => { document = value; };
module.exports.setSmokeCrypto = value => { crypto = value; };
module.exports.setSmokeClock = now => {
  if (typeof performance?.now === 'function') return 'performance.now';
  performance = { now };
  return 'Date.now-clamped';
};
module.exports.setSmokeNavigator = getFallback => {
  if (typeof navigator?.userAgent === 'string') return 'native';
  navigator = getFallback();
  return 'wx.getDeviceInfo';
};
`);
  if (candidate) {
    writeFileSync(path.join(staged, 'game.wasm.br'), candidate.wasm);
    writeFileSync(path.join(staged, 'GODOT_COPYRIGHT.txt'), candidate.notices);
  } else {
    cpSync(path.join(web, 'game.wasm.br'), path.join(staged, 'game.wasm.br'));
  }
  cpSync(path.resolve(root, '../../assets/packing-play/star-voyage.mp3'), path.join(staged, 'star-voyage.mp3'));
}

function installPacks(directory, staged, manifest, alternate) {
  // WeChat reads the local .zip asset extension. The embedded bytes are an ordinary PCK.
  const profiles = alternate ? {
    webp: { subpackage: 'smoke-webp', path: 'art-webp/game.zip' },
    etc2: { subpackage: 'smoke-etc2', path: 'art-etc2/game.zip' },
  } : null;
  for (const profile of ['webp', 'etc2']) {
    const name = `art-${profile}`;
    const target = path.join(directory, name);
    if (profiles) {
      mkdirSync(target, { recursive: true });
      cpSync(profile === 'etc2' ? alternate : path.join(web, 'game.pck'), path.join(target, 'game.zip'));
      writeFileSync(path.join(target, 'game.js'), "'use strict';\n");
      manifest.subpackages.push({ name: profiles[profile].subpackage, root: name + '/' });
    } else if (existsSync(target)) {
      for (const file of ['game.zip', 'game.js']) rmSync(path.join(target, file), { force: true });
      if (readdirSync(target).length === 0) rmdirSync(target);
    }
  }
  const previous = path.join(staged, 'game.zip');
  if (profiles) rmSync(previous, { force: true });
  else cpSync(path.join(web, 'game.pck'), previous);
  return profiles;
}

function installHost(includeEngine, candidate) {
  const source = path.join(root, 'host');
  mkdirSync(wechat, { recursive: true });
  for (const entry of readdirSync(source)) {
    if (['tests', 'README.md', 'project.config.template.json'].includes(entry)) continue;
    cpSync(path.join(source, entry), path.join(wechat, entry), { recursive: true });
  }
  const projectConfig = path.join(wechat, 'project.config.json');
  if (!existsSync(projectConfig)) {
    const config = JSON.parse(readFileSync(path.join(source, 'project.config.template.json'), 'utf8'));
    config.appid = process.env.WECHAT_SMOKE_APPID || 'touristappid';
    if (candidate) config.projectname += '-compatible-r2';
    writeFileSync(projectConfig, `${JSON.stringify(config, null, 2)}\n`);
  }
  const manifestPath = path.join(wechat, 'game.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (includeEngine) {
    const staged = path.join(wechat, 'runtime', 'godot');
    mkdirSync(staged, { recursive: true });
    stageEngine(staged, candidate);
    const packProfiles = installPacks(wechat, staged, manifest, candidate && etc2Pack);
    writeFileSync(path.join(wechat, 'probe.config.js'), `module.exports = {
  godotWasmPath: 'runtime/godot/game.wasm.br',
  engineVariant: ${JSON.stringify(candidate ? 'wechat-4.7.2-r2' : 'official-web-4.7.2')},
  packProfiles: ${JSON.stringify(packProfiles)},
  audioPath: 'runtime/godot/star-voyage.mp3',
  diagnoseOfficialShell: false,
  loadOfficialModule: () => require('./runtime/godot/game'),
};\n`);
  }

  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  const packages = manifest.subPackages || manifest.subpackages;
  const privateConfig = path.join(wechat, 'project.private.config.json');
  const privateBytes = existsSync(privateConfig) ? readFileSync(privateConfig).length : 0;
  const allBytes = bytesIn(wechat) - readFileSync(projectConfig).length - privateBytes;
  const subpackages = Object.fromEntries(packages.map(({ root: directory }) => [directory, bytesIn(path.join(wechat, directory))]));
  const mainBytes = allBytes - Object.values(subpackages).reduce((sum, value) => sum + value, 0);
  if (mainBytes >= 4_000_000) throw new Error(`Smoke main package exceeds 4 MB: ${mainBytes} bytes`);
  return { mainBytes, subpackages, totalBytes: allBytes };
}

if (!['host', 'build', 'pack', 'pack-compatible'].includes(command) || (compatible && !templateArg)) {
  throw new Error('Usage: node build.mjs host | build [web_nothreads_release.zip] | pack | pack-compatible <pinned-wechat-r2.zip> [etc2.pck]');
}

mkdirSync(output, { recursive: true });
if (command === 'host') {
  console.log(JSON.stringify(installHost(false), null, 2));
} else if (command === 'pack' || compatible) {
  const filename = path.join(output, 'measurements.json');
  const data = JSON.parse(readFileSync(filename, 'utf8'));
  const candidate = compatible ? loadCompatibleEngine(templateArg) : undefined;
  const size = installHost(true, candidate);
  if (candidate) {
    data.wechatCompatible = { ...size, archiveSha256: compatibleArchiveHash, wasmBrotliBytes: candidate.wasm.length };
  } else {
    data.wechat = size;
  }
  writeFileSync(filename, `${JSON.stringify(data, null, 2)}\n`);
  console.log(JSON.stringify(size, null, 2));
} else {
  const defaultTemplate = path.join(homedir(), 'Library/Application Support/Godot/export_templates/4.7.2.stable/web_nothreads_release.zip');
  const template = path.resolve(templateArg || defaultTemplate);
  if (!existsSync(template)) throw new Error(`Missing Godot 4.7.2 single-thread Web release template: ${template}`);
  const version = run(godot, ['--version']);
  if (!version.startsWith('4.7.2.stable.official.')) throw new Error(`Expected Godot 4.7.2.stable.official, got ${version}`);

  const project = mkdtempSync(path.join(tmpdir(), 'packabunchas-wechat-export-'));
  run(process.execPath, [path.join(root, 'prepare-project.mjs'), project, template], 'prepare.log');
  cpSync(path.join(project, 'source-manifest.json'), path.join(output, 'source-manifest.json'));
  mkdirSync(web, { recursive: true });
  run(godot, ['--headless', '--path', project, '--export-release', 'Web', path.join(web, 'game.html')], 'export.log');

  const artifacts = Object.fromEntries(['game.wasm', 'game.js', 'game.pck'].map(file => [file, measure(file)]));
  const data = { godot: version, artifacts, wechat: installHost(true) };
  writeFileSync(path.join(output, 'measurements.json'), `${JSON.stringify(data, null, 2)}\n`);
  console.log(JSON.stringify(data, null, 2));
}
