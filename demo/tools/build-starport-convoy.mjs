import {
  mkdir,
  readFile,
  writeFile,
  copyFile,
  readdir,
  stat,
  rename,
  rm,
} from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { LEVELS, CHAPTERS } from '../starport-convoy/levels.js';
const root = fileURLToPath(new URL('../../', import.meta.url));
const parent = join(root, 'demo/validation');
const output = join(parent, 'starport-convoy-web');
const staging = join(parent, `.starport-convoy-build-${process.pid}`);
await mkdir(join(staging, 'assets'), { recursive: true });
try {
  const modules = [
    'index.html',
    'style.css',
    'boot.js',
    'play.js',
    'model.js',
    'renderer.js',
    'storage.js',
    'preferences.js',
    'audio.js',
    'art.js',
    'icon.svg',
  ];
  const replacements = {
    '../../assets/fonts/starport-convoy/starport-journal.ttf':
      'assets/starport-journal.ttf',
    '../../assets/art/journal-native/play-sky.jpg': 'assets/play-sky.jpg',
    '../../assets/art/journal-native/crumpled-paper.jpg':
      'assets/crumpled-paper.jpg',
  };
  for (const name of [
    'play-single',
    'home-ui',
    'friends-ui',
    'settings-panel',
    'cabin-complete',
    'washes',
    'boat-hull',
    'cargo-crate',
  ])
    replacements[
      `../../assets/art/journal-source/starport-convoy/runtime/${name}.webp`
    ] = `assets/${name}.webp`;
  for (const file of modules) {
    let content = await readFile(
      join(root, 'demo/starport-convoy', file),
      'utf8',
    );
    for (const [from, to] of Object.entries(replacements))
      content = content.replaceAll(from, to);
    await writeFile(join(staging, file), content);
  }
  // Ship only player-facing level data, not author witnesses, counterexamples or sampling metadata.
  const levels = LEVELS.map(
    ({ solution, counterexamples, design, ...level }) => level,
  );
  await writeFile(
    join(staging, 'levels.js'),
    `export const CHAPTERS=${JSON.stringify(CHAPTERS)};\nexport const LEVELS=${JSON.stringify(levels)};\nexport const getLevel=id=>LEVELS.find(level=>level.id===id);\n`,
  );
  for (const [from, to] of Object.entries(replacements))
    await copyFile(
      resolve(root, 'demo/starport-convoy', from),
      join(staging, to),
    );
  await copyFile(
    join(
      root,
      'assets/art/journal-source/starport-convoy/runtime/manifest.json',
    ),
    join(staging, 'assets/runtime-art-manifest.json'),
  );
  await copyFile(
    join(root, 'assets/fonts/starport-convoy/OFL.txt'),
    join(staging, 'assets/OFL.txt'),
  );
  await copyFile(
    join(root, 'assets/fonts/starport-convoy/manifest.json'),
    join(staging, 'assets/font-source.json'),
  );
  await copyFile(join(root, 'LICENSE'), join(staging, 'LICENSE'));
  const sources = JSON.parse(
    await readFile(
      join(root, 'demo/starport-convoy/assets-manifest.json'),
      'utf8',
    ),
  );
  await writeFile(
    join(staging, 'asset-sources.json'),
    JSON.stringify(sources, null, 2) + '\n',
  );
  const manifest = [];
  async function walk(dir, prefix = '') {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const relative = join(prefix, entry.name),
        path = join(dir, entry.name);
      if (entry.isDirectory()) await walk(path, relative);
      else {
        const bytes = await readFile(path);
        manifest.push({
          file: relative,
          bytes: bytes.length,
          sha256: createHash('sha256').update(bytes).digest('hex'),
        });
      }
    }
  }
  await walk(staging);
  manifest.sort((a, b) => a.file.localeCompare(b.file));
  const total = manifest.reduce((sum, f) => sum + f.bytes, 0);
  if (total > 2 * 1024 * 1024)
    throw Error(`Release exceeds the 2 MiB static asset budget: ${total}`);
  await writeFile(
    join(staging, 'release-manifest.json'),
    JSON.stringify(
      { game: '星港编队', levels: 24, bytes: total, files: manifest },
      null,
      2,
    ) + '\n',
  );
  await writeFile(
    join(staging, 'DEPLOY.txt'),
    `星港编队 · 网页视觉验收包\n\n将本目录全部文件部署到静态 HTTPS 站点的同一目录，入口 index.html。支持根目录或子目录。\n没有远程脚本、分析追踪、账号、支付或广告服务。音效由用户手势解锁。\n进度与偏好仅保存在当前浏览器 localStorage。清除网站数据或更换域名不会自动迁移进度。\n更新时先上传资源与脚本，最后更新 index.html；HTML与JS建议 Cache-Control: no-cache。\n不要直接双击 file:// 打开，ES modules 需要 HTTP(S)。建议启用 gzip/brotli。\n不含 Service Worker，不宣称离线安装或自动更新。\n运行输入与浏览器检查不替代 Safari/Android 实机和真人体验验收。\n`,
  );
  // This fixed directory contains generated output only; unrelated workspace files are untouched.
  await rm(output, { recursive: true, force: true });
  await rename(staging, output);
  const archive = join(parent, 'starport-convoy-web.zip');
  await rm(archive, { force: true });
  execFileSync('/usr/bin/zip', ['-qr', archive, '.'], { cwd: output });
  console.log(
    JSON.stringify(
      {
        output,
        archive,
        assetsBytes: total,
        zipBytes: (await stat(archive)).size,
        levels: levels.length,
      },
      null,
      2,
    ),
  );
} finally {
  await rm(staging, { recursive: true, force: true });
}
