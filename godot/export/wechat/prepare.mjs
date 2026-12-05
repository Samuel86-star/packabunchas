import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { owner } from './ownership.mjs';
import { installWechatFonts } from './font-export.mjs';
import { bakePackingFabric } from './packing-export.mjs';
import { rewriteAudioScript } from './audio-export.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const godot = path.resolve(root, '../..');
const smoke = path.join(root, '../wechat-smoke');
const require = createRequire(import.meta.url);
const [project, template] = process.argv.slice(2);
if (!path.isAbsolute(project || '') || !path.isAbsolute(template || '') || readdirSync(project).length) {
  throw new Error('Expected an empty absolute staging directory and a Web template path');
}
const hullPath = 'assets/packing-play/hangar-hull.png';
// Long edges leave whole cells at 192, 240 or 256 px in the signed layouts.
const chartSizeLimits = { '1024x1536': 768, '1200x1200': 768, '1200x1600': 960, '1200x1500': 960 };

function files(directory, prefix = '') {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const relative = prefix + entry.name;
    return entry.isDirectory() ? files(path.join(directory, entry.name), relative + '/') : [relative];
  });
}
function edit(relative, transform) {
  const name = path.join(project, relative);
  writeFileSync(name, transform(readFileSync(name, 'utf8')));
}
function replace(source, from, to) {
  if (!source.includes(from)) throw new Error('Production source anchor changed: ' + from.slice(0, 110));
  return source.replace(from, to);
}

for (const item of ['app', 'assets', 'scenes', 'shared', 'default_bus_layout.tres', 'project.godot']) {
  cpSync(path.join(godot, item), path.join(project, item), { recursive: true });
}
rmSync(path.join(project, 'assets/manifest.json'), { force: true });

// Reproduce static HOME grading and plaque finishes inside the isolated export.
// Repository masters and art/ sources are never edited by this build step.
execFileSync('python3', ['-B', path.join(godot, 'scenes/home/bake_home.py'), '--godot', project], { stdio: 'inherit' });

// Bridge and convoy already share the core-owned steam sprite. Packing draws
// the identical source; redirect its dynamic warm list as well as both painters.
const packingSteam = 'assets/packing-play/steam_puff.png';
const sharedSteam = 'assets/bridge-play/bridge_steam_puff.png';
if (!readFileSync(path.join(project, packingSteam)).equals(readFileSync(path.join(project, sharedSteam)))) {
  throw new Error('The two steam sprites are no longer interchangeable');
}
for (const file of ['app/boot.gd', 'scenes/packing/packing_route.gd', 'scenes/packing/packing_takeoff_art.gd']) {
  edit(file, source => replace(source, packingSteam, sharedSteam));
}
for (const suffix of ['', '.import']) rmSync(path.join(project, packingSteam + suffix));

// Offline media transcoding, audio bridge typing, and WeChat .import budgets.
for (const name of files(project)) {
  if (/\.(wav|mp3|ogg)\.import$/.test(name)) rmSync(path.join(project, name));
  if (/\.(wav|mp3|ogg)$/.test(name)) {
    const src = path.join(project, name);
    const target = src.replace(/\.(wav|mp3|ogg)$/, '.mp3');
    const staged = target + '.converting.mp3';
    const music = /\/(?:star-voyage|quiet-orbit)\.mp3$/.test(name);
    // Smooth just the loop boundary without trimming samples or changing the
    // desktop masters. Reversing avoids guessing MP3 padding in its duration.
    const boundary = music ? ['-af', 'afade=t=in:d=0.008,areverse,afade=t=in:d=0.008,areverse'] : [];
    execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', '32000',
      ...boundary, '-codec:a', 'libmp3lame', '-b:a', music ? '64k' : '40k', staged]);
    rmSync(src);
    cpSync(staged, target);
    rmSync(staged);
  }
  if (/\.(gd|tscn|tres)$/.test(name)) {
    edit(name, source => {
      source = source.replaceAll('.wav', '.mp3').replaceAll('.ogg', '.mp3');
      return name.endsWith('.gd') ? rewriteAudioScript(name, source) : source;
    });
  }
  if (/\.(png|jpg)\.import$/.test(name)) {
    const relative = name.slice(0, -7);
    const input = readFileSync(path.join(project, relative));
    const png = relative.endsWith('.png');
    const dim = png ? Math.max(input.readUInt32BE(16), input.readUInt32BE(20)) : 0;
    const masks = /^assets\/(?:water-mask|warm-reflections|skiff-return-water|sky-opening|sky-extension-opening|cloud-(?:[1-4]|opening))\.png$/.test(relative);
    const alignedSprites = /^assets\/(?:packing-(?:actor-backfill|ramp-backfill|doorframe-occlusion)|platform-clean)\.png$/.test(relative);
    const backdropLimits = {
      'assets/dock.png': 1960,
      'scenes/home/baked/lobby-grade-premult.png': 960,
      'assets/packing-route/scene_tile.png': 1400,
      'assets/packing-play/hangar.png': 1400,
      [hullPath]: 720,
      'assets/packing-play/sky_breakout.png': 960,
      'assets/chart-play/observatory_desk_clean.png': 1600,
      'assets/bridge-play/bridge_canyon_workshop.png': 1600,
      'assets/convoy-play/convoy_yard_workshop@2x.png': 1600,
      'assets/signal-play/workbench_clean.png': 1600,
      // Exact quarter-scale of the registered 1440 × 3116 overlay canvas.
      'assets/bridge-play/canal_water_shimmer.png': 779,
      'assets/bridge-play/bridge_lantern_glow.png': 779,
      'assets/convoy-play/convoy_water_shimmer@2x.png': 779,
      'assets/convoy-play/convoy_lantern_glow@2x.png': 779,
    };
    if (/^assets\/chart-play\/j(?:0[1-9]|[12]\d|30)\.png$/.test(relative)) {
      const dimensions = input.readUInt32BE(16) + 'x' + input.readUInt32BE(20);
      if (!chartSizeLimits[dimensions]) throw new Error('Unbudgeted chart dimensions: ' + relative);
      backdropLimits[relative] = chartSizeLimits[dimensions];
    }
    const softWater = /^assets\/(?:water-mask|warm-reflections)\.png$/.test(relative);
    const size = softWater ? 640 : relative === 'assets/skiff-return-water.png' ? 0 : masks ? Math.floor(Math.min(dim, 1920) / 2)
      : backdropLimits[relative] || 0;
    const lossy = input.length > 60000 && !masks && !alignedSprites
      && relative !== 'scenes/home/baked/lobby-grade-premult.png' && !/settings-|badges|icon/.test(relative);
    edit(name, source => source
      .replace(/^compress\/mode=.*/m, 'compress/mode=' + (lossy ? 1 : 0))
      .replace(/^compress\/lossy_quality=.*/m, 'compress/lossy_quality=' + (relative === hullPath ? 0.90 : 0.84))
      .replace(/^process\/size_limit=.*/m, 'process/size_limit=' + size)
      .replace(/^mipmaps\/generate=.*/m, 'mipmaps/generate=false'));
  }
}

// Raw HOME masters are authoring inputs, not runtime dependencies after baking.
for (const name of ['star-letter.png', 'star-chart.png', 'meteor-bridge.png', 'cabin-packing.png', 'starport-convoy.png']) {
  for (const suffix of ['', '.import']) rmSync(path.join(project, 'assets', name + suffix), { force: true });
}
for (const name of ['assets/lobby-lighting.gdshader', 'assets/plaque-finish.gdshader',
  'scenes/home/home_actor_light.gdshader', 'scenes/home/home_actor_shadow.gdshader']) {
  for (const suffix of ['', '.uid']) rmSync(path.join(project, name + suffix), { force: true });
}

edit('scenes/star-letter-weaving/signal_board_art.gd', source => replace(source, 'clampf(96, 0, pixels.y - frame.y)',
  'clampf(96.0 * pixels.y / 3116.0, 0, pixels.y - frame.y)'));

edit('project.godot', source => replace(source, 'config/name=',
  'config/use_custom_user_dir=true\nconfig/custom_user_dir_name="packabunchas"\nconfig/name='));
if (process.env.WECHAT_TEST_THREE_FREE_HINTS === '1') {
  edit('project.godot', source => source + '\n[playtest]\n\nthree_free_hints=true\n');
}

// The shared generator already separates core rules from packing map textures.
// The native shape cache depends on attempt instance state. The extracted bake
// function is pure, so remove only those cache statements in this disposable copy.
const packingAttemptPath = path.join(project, 'scenes/packing/packing_attempt.gd');
const packingAttemptSource = readFileSync(packingAttemptPath, 'utf8');
let packingBakeSource = replace(packingAttemptSource, '\tvar key := index * 4 + posmod(rotation, 4)\n', '');
packingBakeSource = replace(packingBakeSource, '\tif _shape_cache.has(key):\n\t\treturn _shape_cache[key]\n', '');
packingBakeSource = replace(packingBakeSource, '\t_shape_cache[key] = result\n', '');
writeFileSync(packingAttemptPath, packingBakeSource);
try {
  bakePackingFabric(project);
} finally {
  writeFileSync(packingAttemptPath, packingAttemptSource);
}

// Install WeChat runtime helpers and swap the platform adapter cleanly in place.
const adapter = path.join(project, 'wechat');
mkdirSync(adapter);
for (const file of files(path.join(root, 'source'))) {
  if (file === 'platform.gd') {
    cpSync(path.join(root, 'source', file), path.join(project, 'shared/platform.gd'));
  } else {
    cpSync(path.join(root, 'source', file), path.join(adapter, file));
  }
}
if (process.env.WECHAT_QA_FLOW === '1') {
  const actions = {};
  for (const station of ['packing', 'signal', 'bridge', 'convoy']) {
    const { levels } = JSON.parse(readFileSync(path.join(godot, 'tests/fixtures/stage1-' + station + '.json')));
    actions[station] = levels.map(({ witness, routes }) => station === 'convoy' ? { routes } : { witness });
  }
  writeFileSync(path.join(adapter, 'ch1-qa.tres'), '[gd_resource type="JSON" format=3]\n\n[resource]\ndata = ' + JSON.stringify(actions) + '\n');
  cpSync(path.join(root, process.env.WECHAT_QA_PACKING === '1' ? 'tests/packing_perf_flow.gd' :
    process.env.WECHAT_QA_LONG === '1' ? 'tests/long_flow.gd' : 'tests/qa_flow.gd'), path.join(adapter, 'qa_flow.gd'));
  edit('project.godot', source => replace(source, '[display]', '[autoload]\n\nWechatQA="*res://wechat/qa_flow.gd"\n\n[display]'));
}
cpSync(path.join(smoke, 'host/startup.jpg'), path.join(adapter, 'startup.jpg.bin'));
const progress = require(path.join(smoke, 'host/progress-shader.js'))
  .replace('15.0 * float(digits + 1)', '12.0 * float(digits + 1)')
  .replaceAll('20.0 * float(digits + 1)', '16.0 * float(digits + 1)')
  .replace('int(label.x / 20.0)', 'int(label.x / 16.0)')
  .replace('mod(label.x, 20.0)', '2.0 + mod(label.x, 16.0)');
writeFileSync(path.join(adapter, 'boot_progress.gdshaderinc'), progress);
writeFileSync(path.join(adapter, 'boot_overlay.gdshader'),
  readFileSync(path.join(smoke, 'source/boot_overlay.gdshader'), 'utf8').replaceAll('res://smoke/', 'res://wechat/'));

// Strip desktop-only or deferred-load scene references from exported scenes.
edit('scenes/loading/loading.tscn', source => source
  .replace(/^.*path="res:\/\/assets\/surround.png".*\n/m, '')
  .replace(/^texture = ExtResource\("2"\)\n/m, ''));
for (const file of ['assets/surround.png', 'assets/surround.png.import']) rmSync(path.join(project, file));
edit('scenes/home/home.tscn', source => source
  .replace(/^.*path="res:\/\/scenes\/home\/home_motion.tscn".*\n/m, '')
  .replace(/^motion_scene = ExtResource\("10"\)\n/m, ''));
edit('app/boot.tscn', source => {
  source = replace(source, '[ext_resource type="Script" path="res://app/boot.gd" id="1"]',
    '[ext_resource type="Script" path="res://app/boot.gd" id="1"]\n[ext_resource type="Script" path="res://wechat/audio_player.gd" id="WechatAudio"]');
  for (const [id, audio] of [['4', 'packing-play/star-voyage'], ['5', 'packing-play/quiet-orbit'], ['6', 'chart-play/chart_select']]) {
    source = replace(source, `[ext_resource type="AudioStream" path="res://assets/${audio}.mp3" id="${id}"]\n`, '');
    source = replace(source, `stream = ExtResource("${id}")`, `audio_path = "res://assets/${audio}.mp3"`);
  }
  return source.replace(/(\[node name="(?:VoyageMusic|OrbitMusic|HomeClick)" type=")AudioStreamPlayer(" parent="\."\]\n)/g,
    '$1Node$2script = ExtResource("WechatAudio")\n');
});

const fontCoverage = installWechatFonts(project);
console.log('Font cmap coverage', fontCoverage);

// Promote synchronous dependencies used by more than one pack. Runtime load()
// calls are gated by station mounting and retain their station ownership.
const stagedFiles = files(project);
const providers = Object.fromEntries(stagedFiles.map(name => [name, owner(name)]));
const edges = new Map();
for (const name of stagedFiles.filter(name => /\.(gd|gdshader|tscn|tres)$/.test(name))) {
  const source = readFileSync(path.join(project, name), 'utf8');
  edges.set(name, [...source.matchAll(/(?:preload\(\s*|extends\s+|path=|#include\s+)"res:\/\/([^"]+)"/g)].map(match => match[1]));
}
let promoted;
do {
  promoted = false;
  for (const [name, dependencies] of edges) {
    for (const dep of dependencies) {
      if (providers[dep] && providers[dep] !== 'core' && providers[name] !== providers[dep]) {
        providers[dep] = 'core';
        promoted = true;
      }
    }
  }
} while (promoted);
if (providers['assets/packing-route/catalog.tres'] !== 'core' || providers['assets/packing-route/map.tres'] !== 'packing'
    || providers['scenes/packing/packing_route.tscn'] !== 'packing'
    || providers['scenes/packing/packing_board.tscn'] !== 'packing-board'
    || providers['assets/packing-play/partners/manifest.tres'] !== 'packing-board') {
  throw new Error('Packing rules, map and board must retain their separate package owners');
}
writeFileSync(path.join(project, 'owners.json'), JSON.stringify(providers));
writeFileSync(path.join(project, 'export_presets.cfg'), readFileSync(path.join(root, 'web-preset.cfg'), 'utf8')
  .replace('SMOKE_WEB_TEMPLATE', () => template)
  .replace('exclude_filter="owners.json,*.md"', 'exclude_filter="owners.json,*.md,*.mp3,*.wav,*.ogg,*.py,scenes/home/baked/manifest.json"'));
