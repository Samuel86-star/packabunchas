import {readFileSync, writeFileSync, copyFileSync, existsSync, mkdirSync, rmSync, renameSync} from 'node:fs';
import {dirname, join, posix} from 'node:path';
import {fileURLToPath} from 'node:url';
import {PHASE_ONE_ROUTE} from '../../demo/phase-one/route-data.js';
import {SETTINGS_ART_ASSETS,settingsResourceIds} from '../../demo/settings-art.js';
import {SIGNAL_LEVELS} from '../../demo/phase-one/signal-levels.js';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '../..');
const output = join(here, 'preview');
const staging = output + '.building';
const files = [
  'phase-one/catalog.js', 'phase-one/games.js', 'phase-one/journey-storage.js', 'phase-one/journey.js',
  'phase-one/signal.js', 'phase-one/signal-hint.js', 'phase-one/signal-levels.js',
  'phase-one/signal-levels/s05-s07.js', 'phase-one/signal-levels/s08-s11.js',
  'phase-one/signal-levels/s12-s14.js', 'phase-one/signal-levels/s15-s18.js',
  'phase-one/signal-levels/s19-s22.js',
  'phase-one/slice-input.js', 'phase-one/slice-view.js', 'fusion-lab/signal-rules.js', 'fusion-lab/session.js',
  'audio.js', 'music.js', 'sound.js', 'canvas-path.js', 'settings-panel.js', 'settings-art.js',
];
const ids = SIGNAL_LEVELS.map(level => level.id);
const finishRoot = 'assets/art/journal-source/play/star-letter-weaving/finish-components';
const finishManifest = JSON.parse(readFileSync(join(repo, finishRoot, 'manifest.json'), 'utf8'));
const expected = Array.from({length: 22}, (_, index) => `signal:${String(index + 1).padStart(2, '0')}`).join();
if (ids.join() !== expected) throw Error('This preview only accepts S01–S22');
const route = ids.map((id, i) => ({...PHASE_ONE_ROUTE.find(entry => entry.id === id), globalNo: i + 1}));
const outputFiles = new Map([
  ['dist/phase-one/route-data.js', 'module.exports.PHASE_ONE_ROUTE = ' + JSON.stringify(route) + ';\n'],
]);

// Same named-import CommonJS approach as the main native build. Deliberately
// leave out unreachable loaders, assets, and route entries for other stations.
for (const file of files) {
  let source = readFileSync(join(repo, 'demo', file), 'utf8');
  const names = [...source.matchAll(/^export (?:async )?(?:const|function) (\w+)/gm)].map(match => match[1]);
  const reexports = [];
  source = source.replace(/^export \{([^}]+)\} from '([^']+)';$/gm, (_, names, path) => {
    for (const name of names.split(',').map(item => item.trim())) reexports.push(`exports.${name} = require('${path}').${name};`);
    return '';
  }).replace(/^import \{([^}]+)\} from '([^']+)';$/gm, (_, bindings, path) => {
    return `const {${bindings.replace(/\s+as\s+/g, ': ')}} = require('${path}');`;
  }).replace(/\bimport\('([^']+)'\)/g, (_, path) => {
    const target = posix.normalize(posix.join(posix.dirname(file), path));
    return files.includes(target)
      ? `Promise.resolve().then(() => require('${path}'))`
      : "Promise.reject(Error('Station outside S01–S22 preview'))";
  }).replace(/^export /gm, '');
  if (file === 'phase-one/slice-view.js') names.push('HEIGHT');
  if (/^\s*(import|export)\b/m.test(source)) throw Error('Unsupported native module syntax: ' + file);
  outputFiles.set('dist/' + file, source + '\nObject.assign(module.exports, {' + names.join(',') + '});\n' + reexports.join('\n'));
}
const config = JSON.parse(readFileSync(join(repo, 'spikes/wechat-minigame/project.config.json'), 'utf8'));
outputFiles.set('project.config.json', JSON.stringify({
  appid: process.argv.includes('--local-app') ? config.appid : 'touristappid',
  projectname: '星讯编织台 S01–S22 试玩',
  compileType: 'game',
  libVersion: config.libVersion,
  setting: {es6: false, minified: false},
}, null, 2));
outputFiles.set('game.json', JSON.stringify({deviceOrientation: 'portrait', showStatusBar: false, subpackages: [{name:'settings',root:'settings-assets/'}]}, null, 2));

mkdirSync(staging, {recursive: true});
for (const [path, source] of outputFiles) {
  const target = join(staging, path);
  mkdirSync(dirname(target), {recursive: true});
  writeFileSync(target, source);
}
for (const file of ['game.js', 'runtime.js', 'presentation.js', 'tutorial.js', 'layout.js', 'art.js', 'board.js', 'framing.js', 'finish-components.js']) copyFileSync(join(here, file), join(staging, file));
const assetMappings = [
  ['assets/art/journal-native/play-sky.jpg', 'play-sky.jpg'],
  ['demo/assets/star-letter-weaving/warm-paper.jpg', 'warm-paper.jpg'],
  ['demo/assets/star-letter-weaving/leather.jpg', 'leather.jpg'],
  ['demo/assets/star-letter-weaving/card-back-stars.jpg', 'card-back-stars.jpg'],
  ['demo/assets/star-letter-weaving/envelope-emblem.jpg', 'envelope-emblem.jpg'],
  ['assets/fonts/star-journal.ttf', 'star-journal.ttf'],
  ['assets/fonts/storybook-display.ttf', 'storybook-display.ttf'],
  ['assets/fonts/OFL.txt', 'OFL.txt'],
  ['assets/fonts/storybook-OFL.txt', 'storybook-OFL.txt'],
  ['assets/audio/star-voyage.mp3', 'audio/star-voyage.mp3'],
  ['assets/audio/quiet-orbit.mp3', 'audio/quiet-orbit.mp3'],
  ['assets/audio/level-complete.mp3', 'audio/level-complete.mp3'],
  ...finishManifest.assets.map(asset => [`${finishRoot}/${asset.file}`, `finish-components/${asset.file}`]),
];
for (const [source, target] of assetMappings) {
  const destination = join(staging, 'assets', target);
  mkdirSync(dirname(destination), {recursive: true});
  copyFileSync(join(repo, source), destination);
}
for (const asset of SETTINGS_ART_ASSETS.filter(asset => settingsResourceIds('play').includes(asset.id))) {
  const destination = join(staging, 'settings-assets', asset.file);
  mkdirSync(dirname(destination), {recursive:true});
  copyFileSync(join(repo, 'assets/art/journal-native', asset.file), destination);
}
writeFileSync(join(staging, 'settings-assets/game.js'), '// Shared menu textures only.\n');
copyFileSync(join(repo, 'LICENSE'), join(staging, 'LICENSE.txt'));
const preferences = 'project.private.config.json';
if (existsSync(join(output, preferences))) copyFileSync(join(output, preferences), join(staging, preferences));
rmSync(output, {recursive: true, force: true});
renameSync(staging, output);
console.log('S01–S22 微信小游戏导入目录: ' + output);
