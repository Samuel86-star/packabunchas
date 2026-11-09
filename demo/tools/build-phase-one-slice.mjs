import {readFile, writeFile, mkdir, mkdtemp, readdir, lstat, realpath, rename, rm, chmod, utimes} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {dirname, basename, extname, resolve, relative, join, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {OPENING_IDS, PRACTICE_IDS} from '../phase-one/opening.js';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const ENTRY = 'demo/phase-one/index.html';
const OPENING_ENTRY = 'demo/phase-one/opening.html';
const OWNER = '.phase-one-build.json';
const MANIFEST = 'release-manifest.json';
const BUILDER = 'packabunchas-phase-one-static-v1';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const json = value => JSON.stringify(value, null, 2) + '\n';
const inside = (parent, path) => path === parent || path.startsWith(parent + sep);
const portable = path => path.split(sep).join('/');
const assert = (ok, message) => {if (!ok) throw Error(message);};

// Keep rules, complete level signatures and legacy-save validation unchanged.
// These eager UI imports are unused by the slice and pull in the formal renderer.
function projectCampaign(source) {
  const edits = [
    ["import {linkedUI} from './linked-ui.js';\n", ''],
    ["import {linkedFeel} from './linked-feel.js';\n", ''],
    ["import {linkedGuide,learnCabin} from './linked-guide.js';\n", ''],
    ['...CAMPAIGN,levels,chapters,ui:linkedUI,feel:linkedFeel,cabinLessons:true,', '...CAMPAIGN,levels,chapters,cabinLessons:true,'],
    ['level.cabin?linkedGuide(level,a,save):null', 'null'],
    [' learn:learnCabin,hint:nextLinkedHint,', ' hint:nextLinkedHint,'],
  ];
  for (const [from, to] of edits) {
    assert(source.split(from).length === 2, 'Production campaign changed; review the slice packaging projection');
    source = source.replace(from, to);
  }
  return source;
}

function localReference(file, reference, rootAsset = false) {
  assert(!/[?#\\\n\r]/.test(reference), `Unsupported local reference in ${file}: ${reference}`);
  assert(!/^(?:[a-z]+:|\/)/i.test(reference), `External or absolute dependency in ${file}: ${reference}`);
  const absolute = resolve('/runtime', rootAsset ? '' : dirname(file), reference);
  assert(inside('/runtime', absolute), `Dependency escapes package in ${file}: ${reference}`);
  const path = portable(relative('/runtime', absolute));
  assert(path && !path.startsWith('../') && (path.startsWith('demo/') || path.startsWith('assets/')), `Dependency outside runtime roots in ${file}: ${reference}`);
  return path;
}

// This deliberately supports the literal import/URL forms used by this source
// tree. Computed imports fail closed instead of silently producing a partial ZIP.
export function runtimeDependencies(file, source) {
  const found = new Set();
  if (/\.m?js$/.test(file)) {
    for (const match of source.matchAll(/\b(?:from\s*|import\s*\(\s*|import\s*)['"]([^'"\n]+)['"]/g)) {
      assert(match[1].startsWith('.'), `Non-relative module in ${file}: ${match[1]}`);
      found.add(localReference(file, match[1]));
    }
    for (const match of source.matchAll(/\bimport\s*\(([^)]*)\)/g))
      assert(/^\s*(['"])[^'"\n]+\1\s*$/.test(match[1]), `Computed import is not supported in ${file}`);
    for (const match of source.matchAll(/['"]((?:\.\.\/|\.\/)*assets\/[^'"\n]+)['"]/g))
      found.add(localReference(file, match[1], match[1].startsWith('assets/')));
  }
  if (extname(file) === '.html') {
    for (const match of source.matchAll(/\b(?:src|href)\s*=\s*['"]([^'"]+)['"]/g))
      found.add(localReference(file, match[1]));
  }
  if (extname(file) === '.css') {
    for (const match of source.matchAll(/url\(\s*['"]?([^'"\s)]+)['"]?\s*\)/g))
      found.add(localReference(file, match[1]));
  }
  return [...found].sort();
}

async function readSource(root, file) {
  const path = resolve(root, file);
  assert(inside(root, path) && inside(root, await realpath(path)), `Source escapes repository: ${file}`);
  assert((await lstat(path)).isFile(), `Source is not a regular file: ${file}`);
  return readFile(path);
}

async function collect(root) {
  const files = new Map(), todo = [ENTRY, OPENING_ENTRY];
  while (todo.length) {
    const file = todo.pop();
    if (files.has(file)) continue;
    let bytes = await readSource(root, file);
    if (file === 'demo/production-campaign.js') bytes = Buffer.from(projectCampaign(bytes.toString()));
    files.set(file, bytes);
    if (/\.(?:m?js|css|html)$/.test(file)) todo.push(...runtimeDependencies(file, bytes.toString()));
  }
  files.set('LICENSE', await readSource(root, 'LICENSE'));
  // Only deployed records, not unused art or production source images/prompts.
  const provenance = [];
  for (const file of [...files.keys()].filter(name => name.startsWith('assets/')).sort()) {
    const manifestPath = `${dirname(file)}/manifest.json`;
    const manifest = JSON.parse(await readSource(root, manifestPath));
    const item = manifest.assets.find(asset => asset.file === basename(file));
    assert(item && item.sha256 === hash(files.get(file)), `Missing or stale asset provenance: ${file}`);
    provenance.push({repositoryManifest: manifestPath, ...item, file});
  }
  files.set('asset-sources.json', Buffer.from(json({note: 'Source/prompt paths identify repository provenance; they are not runtime dependencies or included source artwork.', assets: provenance})));
  return files;
}

async function exists(path) {
  try {return await lstat(path);} catch (error) {if (error.code === 'ENOENT') return null; throw error;}
}
async function listTree(path, prefix = '') {
  const files = [];
  for (const item of await readdir(path, {withFileTypes: true})) {
    assert(!item.isSymbolicLink(), `Refusing symlink in output: ${join(path, item.name)}`);
    const name = prefix + item.name;
    if (item.isDirectory()) files.push(...await listTree(join(path, item.name), name + '/'));
    else {assert(item.isFile(), `Unexpected output entry: ${name}`); files.push(name);}
  }
  return files.sort();
}
async function verifyPrevious(output, archive) {
  const previous = await exists(output), previousZip = await exists(archive);
  if (!previous) {assert(!previousZip, `Refusing to overwrite unowned archive: ${archive}`); return false;}
  assert(previous.isDirectory() && !previous.isSymbolicLink(), 'Output must be a regular directory');
  const tree = await listTree(output);
  if (!tree.length) {assert(!previousZip, 'Empty output has an unowned archive'); return true;}
  assert(tree.includes(OWNER), `Refusing to replace unowned output: ${output}`);
  const owner = JSON.parse(await readFile(join(output, OWNER)));
  const manifestBytes = await readFile(join(output, MANIFEST));
  assert(owner.builder === BUILDER && owner.manifestSha256 === hash(manifestBytes), 'Output ownership or manifest changed');
  const manifest = JSON.parse(manifestBytes);
  assert(JSON.stringify(tree) === JSON.stringify([...manifest.files.map(item => item.file), OWNER, MANIFEST].sort()), 'Output contains unknown files; preserve them before rebuilding');
  for (const item of manifest.files) {
    assert(!item.file.startsWith('/') && !item.file.split('/').includes('..'), 'Unsafe manifest path');
    assert(hash(await readFile(join(output, item.file))) === item.sha256, `Output was modified: ${item.file}`);
  }
  if (previousZip) assert(previousZip.isFile() && !previousZip.isSymbolicLink() && hash(await readFile(archive)) === owner.archiveSha256, 'Archive was modified or is unowned');
  return true;
}

export async function buildPhaseOneSlice({outputDir = '/tmp/packabunchas-phase-one', sourceRoot = REPO} = {}) {
  const root = await realpath(sourceRoot), requested = resolve(outputDir);
  // Require an existing parent; never create or clean arbitrary ancestor paths.
  const parent = await realpath(dirname(requested)), output = join(parent, basename(requested)), archive = output + '.zip';
  assert(!inside(root, output) && !inside(output, root) && ![sep, parent].includes(output), 'Unsafe output path: use a dedicated directory outside the source tree');
  const replace = await verifyPrevious(output, archive);
  const files = await collect(root);
  files.set('index.html', Buffer.from('<!doctype html>\n<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>星际拼客 · 五站试航</title><script>location.replace("./demo/phase-one/"+location.search+location.hash)</script><a href="./demo/phase-one/">打开五站试航</a></html>\n'));
  // Node verification imports use the same modules; browsers ignore this file.
  files.set('package.json', Buffer.from('{"private":true,"type":"module"}\n'));
  files.set('DEPLOY.txt', Buffer.from(`星际拼客 · 五站与开场开发切片\n\n将整个目录部署到静态 HTTP(S) 站点；支持子目录。\n兼容入口 index.html 仍打开五站试航，不替换原五站存档。\n开场${OPENING_IDS.length}站请直接打开 <站点或部署子目录>/demo/phase-one/opening.html。\n专项验证在开场地址追加 ?practice=<题ID>，例如 opening.html?practice=jigsaw:04；支持${PRACTICE_IDS.length}项开发配置。\n不要以 file:// 双击运行 ES modules。可本地执行 python3 -m http.server --directory <本目录>。\n这些是开发入口，不是正式150关；拼图仍使用规则夹具与测试净图，没有正式逐题美术、平台广告 SDK、原生或微信实机验收声明。\n浏览器 localStorage 的五站、开场与各专项使用隔离键；换域名/清站点数据不会自动迁移；没有 Service Worker。\n代码依赖与六项实际画面素材按相对路径保留；使用设备系统字体，没有打包字体。\n移除的仅为 production-campaign 的切片未用 UI/feel/guide 依赖；所有关卡对象完整保留。\n作者见证与其他配置字段仍参与现有存档签名，不能声称已剥离。\n资产来源记录见 asset-sources.json；源图与提示在仓库留存，不是部署依赖。\nrelease-manifest.json 列出内容文件 SHA-256/字节；它自身及构建所有权文件不自校验。\nZIP 包含清单与全部内容，不含本地构建所有权文件。相同源输入在同一 zip 工具下可复现。\n部署建议启用 gzip/brotli；HTML/JS 建议 no-cache。构建与自动检查不替代真人体验或手机验收。\n`));
  const entries = [...files].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([file, bytes]) => ({file, bytes: bytes.length, sha256: hash(bytes), group: file.startsWith('assets/') ? 'assets' : /\.(?:js|mjs|css|html)$/.test(file) ? 'code' : 'metadata'}));
  const groups = Object.fromEntries(['code', 'assets', 'metadata'].map(group => [group, {files: entries.filter(item => item.group === group).length, bytes: entries.filter(item => item.group === group).reduce((sum, item) => sum + item.bytes, 0)}]));
  const manifest = {schema: 1, scope: 'phase-one-development-slice', entry: ENTRY, stations: 5,
    openingEntry: OPENING_ENTRY, openingStations: OPENING_IDS.length, practiceStations: PRACTICE_IDS.length,
    groups, bytes: entries.reduce((sum, item) => sum + item.bytes, 0), files: entries};
  files.set(MANIFEST, Buffer.from(json(manifest)));
  const work = await mkdtemp(join(parent, '.phase-one-build-')), staged = join(work, 'site'), stagedZip = join(work, 'site.zip');
  let movedPrevious = false, installed = false, preserveWork = false;
  try {
    await mkdir(staged);
    const fixedTime = new Date('2000-01-01T00:00:00Z');
    for (const [file, bytes] of files) {
      const path = join(staged, file);
      await mkdir(dirname(path), {recursive: true}); await writeFile(path, bytes); await chmod(path, 0o644); await utimes(path, fixedTime, fixedTime);
    }
    execFileSync('/usr/bin/zip', ['-X', '-q', stagedZip, '-@'], {cwd: staged, input: [...files.keys()].sort().join('\n') + '\n', env: {...process.env, TZ: 'UTC'}});
    const archiveBytes = await readFile(stagedZip);
    await writeFile(join(staged, OWNER), json({builder: BUILDER, manifestSha256: hash(files.get(MANIFEST)), archiveSha256: hash(archiveBytes)}));
    // Recheck immediately before replacement, including any local edits.
    assert(replace === await verifyPrevious(output, archive), 'Output changed during build');
    if (replace) {await rename(output, join(work, 'previous')); movedPrevious = true;}
    try {await rename(staged, output); installed = true; await rename(stagedZip, archive);}
    catch (error) {
      try {
        if (installed) await rename(output, staged);
        if (movedPrevious) {await rename(join(work, 'previous'), output); movedPrevious = false;}
      } catch (restoreError) {
        preserveWork = true;
        throw new Error(`Install failed and rollback needs recovery; preserved files at ${work}`, {cause: new AggregateError([error, restoreError])});
      }
      throw error;
    }
    return {output, archive, entry: join(output, ENTRY), stations: 5, openingEntry: join(output, OPENING_ENTRY),
      openingStations: OPENING_IDS.length, practiceStations: PRACTICE_IDS.length,
      groups, contentBytes: manifest.bytes, zipBytes: archiveBytes.length, archiveSha256: hash(archiveBytes)};
  } finally {
    // Only our random staging directory (and a verified previous build) is removed.
    if (!preserveWork) await rm(work, {recursive: true, force: true});
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length && !(args.length === 2 && args[0] === '--output' && args[1])) throw Error('Usage: node demo/tools/build-phase-one-slice.mjs [--output /absolute/output-directory]');
  console.log(json(await buildPhaseOneSlice(args.length ? {outputDir: args[1]} : {})));
}
