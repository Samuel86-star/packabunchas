import {createHash} from 'node:crypto';
import {mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {PACKING_CAMPAIGN} from '../source/packing-campaign.js';
import {PHASE_ONE_ROUTE} from '../source/phase-one/route-data.js';
import {exportConvoyCatalog} from './export_convoy_catalog.mjs';
import {BRIDGE_LEVELS} from '../source/phase-one/bridge-levels.js';
import {SIGNAL_LEVELS} from '../source/phase-one/signal-levels.js';
import {STAR_CHART_FINISH_MARKS} from '../source/star-chart-puzzle/art.js';

const project = fileURLToPath(new URL('../', import.meta.url));
const repository = path.join(project, '..');
const plates = ['star-letter', 'star-chart', 'meteor-bridge', 'cabin-packing', 'starport-convoy', 'settings'];
const motionSource = 'art/motion/home/';
const takeoffSource = 'art/source/packing/takeoff/';
const takeoffTiersSource = 'godot/tools/packing_takeoff_tiers.json';
const takeoffTiers = JSON.parse(await readFile(path.join(repository, takeoffTiersSource), 'utf8'));
const packingCheckpoints = new Set(PACKING_CAMPAIGN.levels.filter((level, i, all) => level.chapterId !== all[i + 1]?.chapterId).map(level => level.id));
const hd = ['sky-opening', 'cloud-opening', 'cloud-1', 'cloud-2', 'cloud-3', 'cloud-4',
  'water-mask', 'warm-reflections', 'skiff-return-water', 'cargo-skiff', 'skiff-empty',
  'platform-clean', 'cart-red', 'cart-gold'];
const alphaMasks = new Set(['sky-opening.png', 'cloud-opening.png', 'water-mask.png',
  'warm-reflections.png', 'skiff-return-water.png']);
const berth = ['packing', 'packing-actor-backfill', 'packing-doorframe-occlusion', 'packing-ramp', 'packing-ramp-backfill'];
const settings = ['saddle-track', 'green-track', 'compass-thumb', 'rules', 'restart', 'resume'];
const packingLayersSource = 'art/backgrounds/route/packing/recompose-layers.json';
const packingLayers = JSON.parse(await readFile(path.join(repository, packingLayersSource), 'utf8')).layers;
const stationArt = {
  bridge: ['bridge/culvert-traverse.png', '陨石立交'],
  signal: ['signal/letter-boardwalk-subdued.png', '星讯编织'],
  chart: ['chart/observatory-terrace.png', '拼合星图'],
  convoy: ['starport-repeat-perimeter.png', '星港编队'],
};
const routeArt = 'art/concepts/route/';
const guideArt = 'art/ui/guides/';
const chartSource = 'art/source/star-chart-puzzle/';
const {paths: signedPaths, recipes: signedRecipes} = JSON.parse(
  await readFile(path.join(repository, chartSource + 'signed-sources.json'), 'utf8'),
);
const chartBackgroundSource = 'art/backgrounds/star-chart-puzzle/manifest.json';
const chartUISource = 'art/ui/star-chart-puzzle/manifest.json';
const chartApprovalSource = 'art/concepts/star-chart-puzzle/board/manifest.json';
const chartAudioSource = 'art/motion/star-chart-puzzle/audio/';
const chartApproval = JSON.parse(await readFile(path.join(repository, chartApprovalSource), 'utf8'));
const chartBackground = JSON.parse(await readFile(path.join(repository, chartBackgroundSource), 'utf8'));
const chartUI = JSON.parse(await readFile(path.join(repository, chartUISource), 'utf8'));
const chartCuts = JSON.parse(await readFile(path.join(repository, chartSource + 'cut-config.json'), 'utf8'));
const chartAudio = JSON.parse(await readFile(path.join(repository, chartAudioSource + 'manifest.json'), 'utf8'));
const verifiedChartHashes = new Map();
// Signed catalogs retain their original provenance text. Open only the
// current artwork source, including when a signed entry named a runtime copy.
function artSource(file, sha256) {
  const recipe = signedRecipes[file];
  const source = recipe && recipe.sha256 === sha256 ? recipe.file : signedPaths[file] ?? file;
  if (!source.startsWith('art/') || path.posix.normalize(source) !== source) {
    throw new Error(`Signed input has no canonical art source: ${file}`);
  }
  return source;
}
// Fail before writing any outputs when signed inputs have drifted. Only the
// approved inputs are traversed, never the historical recomposition outputs.
async function verifyChartInputs(value) {
  if (!value || typeof value !== 'object') return;
  if (value.file && value.sha256) {
    const source = artSource(value.file, value.sha256);
    const bytes = await readFile(path.join(repository, source));
    if (createHash('sha256').update(bytes).digest('hex') !== value.sha256 ||
        (value.bytes !== undefined && bytes.length !== value.bytes)) {
      throw new Error(`Signed input differs: ${source}`);
    }
    verifiedChartHashes.set(source, value.sha256);
  }
  for (const child of Object.values(value)) await verifyChartInputs(child);
}
await verifyChartInputs([
  chartApproval.backgroundAssetManifest, chartApproval.uiAssetManifest, chartApproval.cutSource,
  chartApproval.paintings, chartApproval.fonts, chartApproval.sharedArt, chartBackground, chartUI, chartCuts.sourcePaintings,
  {file: chartAudioSource + chartAudio.source, sha256: chartAudio.sourceSha256},
  chartAudio.assets.map(asset => ({...asset, file: chartAudioSource + asset.file})),
]);
// Keep the signed master for design reproductions; the in-board reference uses the live board frame.
const chartRuntimeUI = {...chartUI, assets: chartUI.assets.filter(asset => asset.id !== 'reference_frame')};
const chartBackgroundFiles = [chartBackground.master, chartBackground.lamp.body,
  chartBackground.lamp.wick, chartBackground.lamp.woodLight];
const bridgeArtSources = ['art/backgrounds/bridge-workshop/manifest.json', 'art/ui/bridge-workshop/manifest.json'];
const bridgeAudioSource = 'art/motion/bridge-workshop/audio/';
const bridgeAudio = JSON.parse(await readFile(path.join(repository, bridgeAudioSource + 'manifest.json'), 'utf8'));
// Keep the two earlier button faces in the art archive. The live tray draws its pill.
const retiredBridgeFaces = ['straighten_enamel_idle', 'straighten_enamel_pressed'];
const bridgeArt = (await Promise.all(bridgeArtSources.map(async file =>
  JSON.parse(await readFile(path.join(repository, file), 'utf8'))))).flatMap(manifest => manifest.assets)
  .filter(asset => !retiredBridgeFaces.includes(asset.id));
const bridgeInputs = [
  ...bridgeArt,
  {file: bridgeAudioSource + bridgeAudio.source, sha256: bridgeAudio.sourceSha256},
  ...bridgeAudio.assets.map(asset => ({...asset, file: bridgeAudioSource + asset.file})),
];
const verifiedBridgeHashes = new Map();
for (const {file, sha256} of bridgeInputs) {
  const bytes = await readFile(path.join(repository, file));
  if (createHash('sha256').update(bytes).digest('hex') !== sha256) {
    throw new Error(`Bridge input differs: ${file}`);
  }
  verifiedBridgeHashes.set(file, sha256);
}
const convoyManifests = ['art/backgrounds/starport-convoy/manifest.json', 'art/ui/starport-convoy/manifest.json'];
const convoyArtManifests = await Promise.all(convoyManifests.map(async file =>
  JSON.parse(await readFile(path.join(repository, file), 'utf8'))));
const convoyArt = convoyArtManifests.flatMap(manifest => manifest.assets);
const convoyAudioSource = 'art/motion/starport-convoy/audio/';
const convoyAudio = JSON.parse(await readFile(path.join(repository, convoyAudioSource + 'manifest.json'), 'utf8'));
await verifyChartInputs([
  convoyArtManifests,
  {file: convoyAudioSource + convoyAudio.source, sha256: convoyAudio.sourceSha256},
  convoyAudio.buildSources,
  convoyAudio.assets.map(asset => ({...asset, file: convoyAudioSource + asset.file})),
]);
const signalFinish = 'art/source/star-letter-weaving/finish-components/';
const signalComponents = ['copper-clip', 'tool-undo', 'tool-hint', 'tool-read', 'symbol-0-moon', 'symbol-1-sun',
  'symbol-2-star', 'symbol-3-waves', 'symbol-4-leaf', 'symbol-5-diamond',
  'leather-tool', 'leather-tool-pressed', 'leather-tool-disabled'];
const signalBackground = ['workbench_clean', 'lamp_body', 'lamp_wick', 'lamp_wood_light'];
const signalUI = ['turn_tab_idle', 'turn_tab_pressed', 'read_teal_idle', 'read_teal_pressed',
  'signal_card_face', 'signal_card_back', 'signal_card_edge', 'letter_blank', 'tool_leather',
  'star_envelope_back', 'star_envelope_front', 'star_envelope_flap', 'star_envelope_seal',
  'read_star_ring', 'read_star_compass', 'read_night_vignette', 'read_glow', 'read_ink_band'];
const signalReadCues = ['seam_chime', 'gather_breath', 'seal_resonance', 'paper_foley'];
const guideSteps = {
  packing: [1, 2, 3].map(page => `${guideArt}packing/step-${page}.png`),
  bridge: [1, 2, 3].map(page => `art/source/bridge-workshop/production/guide-0${page}-320.png`),
  signal: [1, 2, 3].map(page => `${guideArt}signal/step-${page}.png`),
  chart: [chartSource + 'j04.png', ...[2, 3, 4, 5].map(page => `${guideArt}chart/step-${page}.png`)],
};
const guideTexture = (station, index) => station === 'chart' && index === 0
  ? 'chart-play/j04.png' : `guides/${station}-${index + 1}.png`;
const resources = {
  'dock.png': 'art/backgrounds/home/lobby-master.png',
  'lobby-lighting.gdshader': 'art/backgrounds/home/lobby-lighting.gdshader',
  'plaque-finish.gdshader': 'art/ui/home/lobby-plaques/plaque-finish.gdshader',
  'surround.png': 'art/backgrounds/loading/arrival-surround.png',
  'retry.png': 'art/ui/loading/retry.png',
  'arrival.ttf': 'art/fonts/arrival.ttf',
  'star-journal.ttf': 'art/fonts/star-journal.ttf',
  'storybook-display.ttf': 'art/fonts/storybook-display-runtime.ttf',
  'storybook-OFL.txt': 'art/fonts/storybook-OFL.txt',
  'runtime-symbols-OFL.txt': 'art/fonts/runtime-symbols-OFL.txt',
  'dock-display.ttf': 'art/fonts/dock-display.ttf',
  'OFL.txt': 'art/fonts/OFL.txt',
  ...Object.fromEntries(plates.map(id => [id + '.png', 'art/ui/home/lobby-plaques/' + id + '.png'])),
  ...Object.fromEntries(hd.map(id => [id + '.png', motionSource + 'lobby/hd/' + id + '.png'])),
  ...Object.fromEntries(berth.map(id => [id + '.png', motionSource + id + '.png'])),
  ...Object.fromEntries(settings.map(id => ['settings-' + id + '.png', 'art/ui/settings/settings-' + id + '.png'])),
  'packing-play/hangar.png': 'art/backgrounds/packing/hangar-master.png',
  'packing-play/hangar-hull.png': 'art/concepts/packing/p04-harbor-cabin.png',
  'packing-play/wide-shell.png': 'art/source/packing/exports/cabin/wide-shell.png',
  'packing-play/paper.png': 'art/source/packing/exports/ui/paper-panel.png',
  'packing-play/pocket.png': 'art/source/packing/exports/ui/pocket-panel.png',
  'packing-play/leather.png': 'art/source/packing/exports/ui/leather-button.png',
  'packing-play/cloth.png': 'art/source/packing/exports/partners/cloth.png',
  'packing-play/star-voyage.mp3': 'art/audio/star-voyage.mp3',
  'packing-play/quiet-orbit.mp3': 'art/audio/quiet-orbit.mp3',
  'packing-play/level-complete.mp3': 'art/audio/level-complete.mp3',
  'packing-play/cloth.wav': 'art/audio/packing/cloth.wav',
  ...Object.fromEntries(['steam_puff.png', 'sky_breakout.png', 'ship_distant_single.png', 'ship_distant_wide.png']
    .map(name => ['packing-play/' + name, takeoffSource + name])),
  'packing-play/takeoff.wav': 'art/audio/packing/takeoff.wav',
  'packing-route/trim.png': 'art/ui/route/packing/godot/trim.png',
  'packing-route/milestone_pipes_lamp.png': 'art/ui/route/packing/godot/milestone_pipes_lamp.png',
  'packing-route/berth_bunting.png': 'art/ui/route/packing/godot/berth_bunting.png',
  ...Object.fromEntries(['berth_wide_ship', 'wide_window_warm', 'near_quay_awning', 'near_quay_backfill']
    .map(name => [`packing-route/${name}.png`, `art/backgrounds/route/packing/${name}.png`])),
  'packing-route/back.png': 'art/ui/route/starport/back.png',
  'packing-route/berth_warm.png': 'art/motion/route/packing/images/berth_warm.png',
  'packing-route/window_warm.png': 'art/motion/route/packing/images/window_warm.png',
  ...Object.fromEntries(packingLayers.map(layer => ['packing-route/' + path.basename(layer.export_file), layer.export_file])),
  'stations/bridge-cover.png': routeArt + 'bridge/culvert-traverse-cover.png',
  'guides/warm-paper.jpg': 'art/source/star-letter-weaving/exports/warm-paper.jpg',
  'signal-play/envelope-emblem.jpg': 'art/source/star-letter-weaving/exports/envelope-emblem.jpg',
  'signal-play/read-night-stars.jpg': 'art/source/star-letter-weaving/exports/card-back-stars.jpg',
  ...Object.fromEntries(signalReadCues.map(name => [`signal-play/${name}.wav`,
    `art/motion/star-letter-weaving/audio/${name}.wav`])),
  'signal-play/leather-base.png': 'art/ui/star-letter-weaving/workbench_leather@2x.png',
  ...Object.fromEntries(signalComponents.map(name => [`signal-play/${name}.png`, `${signalFinish}${name}.png`])),
  ...Object.fromEntries(signalBackground.map(name => [`signal-play/${name}.png`,
    `art/backgrounds/star-letter-weaving/${name}@2x.png`])),
  ...Object.fromEntries(signalUI.map(name => [`signal-play/${name}.png`,
    `art/ui/star-letter-weaving/${name}@2x.png`])),
  ...Object.fromEntries([...chartBackgroundFiles, ...chartRuntimeUI.assets].map(asset =>
    [`chart-play/${path.basename(asset.file).replace('@2x', '')}`, artSource(asset.file)])),
  ...Object.fromEntries(chartCuts.sourcePaintings.map(asset =>
    [`chart-play/${path.basename(asset.file)}`, artSource(asset.file)])),
  ...Object.fromEntries(chartAudio.assets.map(asset => [`chart-play/${asset.file}`, chartAudioSource + asset.file])),
  ...Object.fromEntries(bridgeArt.map(asset => [`bridge-play/${asset.id}.png`, asset.file])),
  ...Object.fromEntries(bridgeAudio.assets.map(asset => [`bridge-play/${asset.file}`, bridgeAudioSource + asset.file])),
  ...Object.fromEntries(convoyArt.map(asset => [`convoy-play/${path.basename(asset.file)}`, asset.file])),
  ...Object.fromEntries(convoyAudio.assets.map(asset => [`convoy-play/${asset.file}`, convoyAudioSource + asset.file])),
  'bridge-play/bridge_steam_puff.png': takeoffSource + 'steam_puff.png',
  ...Object.fromEntries(Object.entries(guideSteps).flatMap(([station, pages]) =>
    pages.map((source, index) => [guideTexture(station, index), source]))),
  ...Object.fromEntries(Object.keys(stationArt).map(key => [
    `stations/${key}-badges.png`, `art/ui/route/${key === 'convoy' ? 'starport' : key}/godot-badges.png`,
  ])),
};
const output = path.join(project, 'assets');
await mkdir(output, {recursive: true});
const manifest = {};
const liningSource = 'art/ui/loading/window-lining.png';
for (const [name, source] of Object.entries(resources)) {
  // Preserve the editable overlay and ship one texture in the cold-start scene.
  const bytes = name === 'surround.png'
    ? execFileSync('python3', ['-B', path.join(project, 'tools/export_loading_lining.py'), '--compose'],
      {maxBuffer: 16 * 1024 * 1024})
    : alphaMasks.has(name)
      ? execFileSync('python3', ['-B', '-c',
        "from PIL import Image; import sys; Image.open(sys.argv[1]).getchannel('A').save(sys.stdout.buffer, format='PNG', optimize=True)",
        path.join(repository, source)], {maxBuffer: 16 * 1024 * 1024})
      : await readFile(path.join(repository, source));
  const target = path.join(output, name);
  const expectedHash = verifiedChartHashes.get(source) ?? verifiedBridgeHashes.get(source);
  if (expectedHash && createHash('sha256').update(bytes).digest('hex') !== expectedHash) {
    throw new Error(`Input changed during sync: ${source}`);
  }
  await mkdir(path.dirname(target), {recursive: true});
  const existing = await readFile(target).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (!existing?.equals(bytes)) await writeFile(target, bytes);
  if ((/^(chart|bridge|convoy)-play\//.test(name)) && !(await readFile(target)).equals(bytes)) {
    throw new Error(`Output differs from source: ${name}`);
  }
  manifest[name] = {source, ...(alphaMasks.has(name) ? {derived: 'Lossless L8 from source alpha'} : {}),
    sha256: createHash('sha256').update(bytes).digest('hex')};
}
manifest['surround.png'].liningSource = liningSource;
manifest['surround.png'].liningSha256 = createHash('sha256')
  .update(await readFile(path.join(repository, liningSource))).digest('hex');
// The bitmap-guided stations share their example textures across both viewports. The convoy guide uses live track and cart art.
for (const [station, pages] of Object.entries(guideSteps)) {
  const paths = pages.map((_, index) => guideTexture(station, index));
  const resource = [
    '[gd_resource type="JSON" format=3]', '',
    ...paths.map((name, index) => `[ext_resource type="Texture2D" path="res://assets/${name}" id="${index + 1}"]`),
    '', '[resource]', `data = [${paths.map((_, index) => `ExtResource("${index + 1}")`).join(',')}]`, '',
  ].join('\n');
  const name = `guides/${station}.tres`;
  await writeFile(path.join(output, name), resource);
  manifest[name] = {source: 'godot/tools/sync_assets.mjs', illustrations: paths,
    sha256: createHash('sha256').update(resource).digest('hex')};
}
const packingBoards = PACKING_CAMPAIGN.levels.map(level => ({
  ...level, takeoff_tier: takeoffTiers[level.id] ?? 'standard',
}));
const packingLevels = packingBoards.map(level => ({
    id: level.id, chapter: level.chapterId, title: level.title,
    checkpoint: packingCheckpoints.has(level.id),
    takeoff_tier: level.takeoff_tier,
}));
if (packingLevels.some((level, index) => level.id !== index + 1)) {
  throw new Error('The packing route requires ordered, contiguous numeric level IDs');
}
for (const [id, tier] of Object.entries(takeoffTiers)) {
  if (String(packingLevels[Number(id) - 1]?.id) !== id || !['standard', 'grand'].includes(tier)) {
    throw new Error(`Invalid packing takeoff tier for level ${id}: ${tier}`);
  }
}
// Rules stay texture-free for Home scans; only the map owns route artwork.
const packRefs = packingLayers.map((layer, i) =>
  `[ext_resource type="Texture2D" path="res://assets/packing-route/${path.basename(layer.export_file)}" id="${i + 1}"]`);
const packData = packingLayers.map((layer, i) =>
  `{"key":${JSON.stringify(layer.key)},"rect":[${layer.recompose_rect_px.join(',')}],"texture":ExtResource("${i + 1}")}`);
const packingResource = [
  '[gd_resource type="JSON" format=3]', '', '[resource]',
  `data = ${JSON.stringify({levels: packingLevels, p01: packingBoards[0], boards: packingBoards})}`, '',
].join('\n');
await writeFile(path.join(output, 'packing-route/catalog.tres'), packingResource);
manifest['packing-route/catalog.tres'] = {
  source: 'godot/source/packing-campaign.js', takeoffTiers: takeoffTiersSource,
  sha256: createHash('sha256').update(packingResource).digest('hex'),
};
const packingMap = [
  '[gd_resource type="JSON" format=3]', '', ...packRefs, '', '[resource]',
  `data = {"levels":${JSON.stringify(packingLevels)},"layers":[${packData.join(',')}]}`, '',
].join('\n');
await writeFile(path.join(output, 'packing-route/map.tres'), packingMap);
manifest['packing-route/map.tres'] = {
  source: 'godot/source/packing-campaign.js', geometry: packingLayersSource, takeoffTiers: takeoffTiersSource,
  sha256: createHash('sha256').update(packingMap).digest('hex'),
};
// These two native attempt types persist the station key in their receipt and signature.
const nativeKeyedLevels = levels => levels.map(level => ({...level, id: level.key}));
const signalLevel = {levels: nativeKeyedLevels(SIGNAL_LEVELS)};
const signalCatalog = ['[gd_resource type="JSON" format=3]', '', '[resource]',
  `data = ${JSON.stringify(signalLevel)}`, ''].join('\n');
await writeFile(path.join(output, 'signal-play/levels.tres'), signalCatalog);
manifest['signal-play/levels.tres'] = {
  source: 'godot/source/phase-one/signal-levels.js',
  sha256: createHash('sha256').update(signalCatalog).digest('hex'),
};
const bridgeSource = 'godot/source/phase-one/bridge-levels.js';
const bridgeCatalog = ['[gd_resource type="JSON" format=3]', '', '[resource]',
  `data = ${JSON.stringify({levels: nativeKeyedLevels(BRIDGE_LEVELS)})}`, ''].join('\n');
const bridgeCatalogPath = path.join(output, 'bridge-play/levels.tres');
await writeFile(bridgeCatalogPath, bridgeCatalog);
if (await readFile(bridgeCatalogPath, 'utf8') !== bridgeCatalog) throw new Error('Bridge rules catalog differs');
manifest['bridge-play/levels.tres'] = {
  source: bridgeSource,
  sourceSha256: createHash('sha256').update(await readFile(path.join(repository, bridgeSource))).digest('hex'),
  sha256: createHash('sha256').update(bridgeCatalog).digest('hex'),
};
const convoyCatalog = exportConvoyCatalog();
const convoyCatalogPath = path.join(output, 'convoy-play/levels.tres');
await writeFile(convoyCatalogPath, convoyCatalog);
if (await readFile(convoyCatalogPath, 'utf8') !== convoyCatalog) throw new Error('Convoy rules catalog differs');
const convoyRulesSources = [
  'godot/source/starport-convoy/levels.js', 'godot/source/starport-convoy/model.js', 'godot/source/starport-convoy/storage.js',
  'godot/tools/export_convoy_catalog.mjs', 'godot/scenes/starport-convoy/convoy_model.gd',
  'godot/scenes/starport-convoy/convoy_attempt.gd',
];
manifest['convoy-play/levels.tres'] = {
  sources: convoyRulesSources,
  sourceHashes: Object.fromEntries(await Promise.all(convoyRulesSources.map(async source => [source,
    createHash('sha256').update(await readFile(path.join(repository, source))).digest('hex')]))),
  sha256: createHash('sha256').update(convoyCatalog).digest('hex'),
};
for (const [name, data, sources] of [
  ['catalog', {...chartCuts, finishMarks: STAR_CHART_FINISH_MARKS},
    [chartSource + 'cut-config.json', 'godot/source/star-chart-puzzle/art.js']],
  ['art', {background: chartBackground, ui: chartRuntimeUI}, [chartBackgroundSource, chartUISource]],
]) {
  const resource = ['[gd_resource type="JSON" format=3]', '', '[resource]',
    `data = ${JSON.stringify(data)}`, ''].join('\n');
  const target = path.join(output, `chart-play/${name}.tres`);
  const existing = await readFile(target, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (existing !== resource) await writeFile(target, resource);
  if (await readFile(target, 'utf8') !== resource) throw new Error(`Chart ${name} resource differs`);
  manifest[`chart-play/${name}.tres`] = {source: 'godot/tools/sync_assets.mjs', sources,
    sourceHashes: Object.fromEntries(await Promise.all(sources.map(async source => [source,
      createHash('sha256').update(await readFile(path.join(repository, source))).digest('hex')]))),
    sha256: createHash('sha256').update(resource).digest('hex')};
}
for (const [key, [tile, title]] of Object.entries(stationArt)) {
  const source = routeArt + tile;
  const patch = key === 'bridge' ? routeArt + 'bridge/observation/meteor-no-cable.png' : null;
  const file = `stations/${key}-tile.png`;
  const bytes = patch || key === 'convoy' ? execFileSync('python3', [
    '-B', path.join(project, 'tools/station_tiles.py'), key, path.join(repository, source),
    ...(patch ? [path.join(repository, patch)] : []),
  ], {maxBuffer: 6 * 1024 * 1024}) : await readFile(path.join(repository, source));
  const before = await readFile(path.join(output, file)).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (!before?.equals(bytes)) await writeFile(path.join(output, file), bytes);
  manifest[file] = {...(patch ? {patch} : {}), source, sha256: createHash('sha256').update(bytes).digest('hex')};
  const kind = key === 'chart' ? 'jigsaw' : key;
  const entries = PHASE_ONE_ROUTE.filter(level => level.kind === kind).sort((a, b) => a.id.localeCompare(b.id));
  const levels = entries.map((level, index) => {
    const id = level.number ?? Number(level.localId.slice(1));
    if (id !== index + 1) throw new Error(`Invalid local numbering for ${key}: ${level.localId}`);
    return {id, chapter: level.chapterId, title: level.title, key: level.id,
      checkpoint: level.chapterId !== entries[index + 1]?.chapterId};
  });
  const catalog = [
    '[gd_resource type="JSON" format=3]', '',
    `[ext_resource type="Texture2D" path="res://assets/${file}" id="1"]`,
    `[ext_resource type="Texture2D" path="res://assets/stations/${key}-badges.png" id="2"]`,
    ...(key === 'bridge' ? ['[ext_resource type="Texture2D" path="res://assets/stations/bridge-cover.png" id="3"]'] : []),
    '', '[resource]',
    `data = {"title":${JSON.stringify(title)},"levels":${JSON.stringify(levels)},"tile":ExtResource("1"),"badges":ExtResource("2")${key === 'bridge' ? ',"cover":ExtResource("3")' : ''}}`, '',
  ].join('\n');
  await writeFile(path.join(output, `stations/${key}.tres`), catalog);
  manifest[`stations/${key}.tres`] = {
    source: 'godot/source/phase-one/route-data.js',
    sha256: createHash('sha256').update(catalog).digest('hex'),
  };
}
// Same sky selection as spikes/working-dock-static/outdoor-build.mjs. The
// approved upper illustration stays intact while it masks front/back depth.
const upperSource = resources['dock.png'];
const layout = JSON.parse(await readFile(path.join(repository, 'art/backgrounds/home/lobby-master.json'), 'utf8'));
const upperMask = execFileSync('python3', ['-B', '-c', `
from PIL import Image
import sys
image=Image.open(sys.argv[1]).convert('RGB')
width,height,rows=map(int,sys.argv[2:])
if image.size!=(width,height) or not 0<rows<height:
    raise ValueError('Sky mask dimensions differ from the approved master')
def clamp(value):
    return max(0,min(1,value))
rgb=image.crop((0,0,width,rows)).tobytes()
alpha=bytes(round(255*min(clamp((82-r)/35),clamp((b-g-44)/22),clamp((b-r-90)/45)))
            for r,g,b in zip(rgb[0::3],rgb[1::3],rgb[2::3]))
mask=Image.frombytes('L',(width,rows),alpha)
mask.save(sys.stdout.buffer,format='PNG',optimize=True)
`,path.join(repository, upperSource), ...[layout.canvas.width, layout.canvas.height, layout.core.y].map(String)]);
const upperTarget = path.join(output, 'sky-extension-opening.png');
const previousMask = await readFile(upperTarget).catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return null;
});
if (!previousMask?.equals(upperMask)) await writeFile(upperTarget, upperMask);
manifest['sky-extension-opening.png'] = {
  source: upperSource, sourceSha256: manifest['dock.png'].sha256,
  derived: 'Lossless L8 upper sky mask cut from the current master', sha256: createHash('sha256').update(upperMask).digest('hex'),
};
// Import sidecars are ignored by Git. Seed these data-texture settings before
// the first editor import; otherwise project defaults would generate mipmaps.
for (const name of [...alphaMasks, 'sky-extension-opening.png']) {
  const target = path.join(output, name + '.import');
  const existing = await readFile(target, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  // Godot fills UID, imported-cache paths and remaining defaults on first import.
  let options = existing ?? '[remap]\n\nimporter="texture"\ntype="CompressedTexture2D"\n\n[params]\n';
  if (!/^\[params\]$/m.test(options)) options += '\n[params]\n';
  for (const [key, value] of [['compress/mode', '0'], ['mipmaps/generate', 'false']]) {
    const setting = new RegExp('^' + key + '=.*$', 'm');
    options = setting.test(options) ? options.replace(setting, key + '=' + value)
      : options.replace('[params]', '[params]\n' + key + '=' + value);
  }
  // Preserve existing UID, import path and every unrelated importer setting.
  if (options !== existing) await writeFile(target, options);
}
// The chart catalog.tres contains the full cut config used by the engine.
for (const file of ['signal-play/s01.tres', 'signal-play/s01.tres.import', 'chart-play/cut-config.json']) {
  await rm(path.join(output, file), {force: true});
}
// Retire generated subsets and skins now served by shared runtime resources.
for (const file of [
  ...retiredBridgeFaces.map(id => `bridge-play/${id}.png`),
  'packing-play/journal.ttf', 'chart-play/journal.ttf', 'convoy-play/starport-journal.ttf',
  'chart-play/reference_frame.png', 'retry-disabled.png', 'convoy-play/convoy_receipt_paper@2x.png',
  'convoy-play/tool_rail@2x.png', 'convoy-play/tool_erase@2x.png',
]) {
  const target = path.join(output, file);
  const sidecar = await readFile(target + '.import', 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return '';
  });
  const caches = new Set([...sidecar.matchAll(/res:\/\/(\.godot\/imported\/[^"/\n]+\.(?:fontdata|ctex))/g)].map(match => match[1]));
  for (const cache of caches) {
    if (!path.basename(cache).startsWith(path.basename(file) + '-')) continue;
    await rm(path.join(project, cache), {force: true});
    await rm(path.join(project, cache.replace(/\.(?:fontdata|ctex)$/, '.md5')), {force: true});
  }
  await rm(target + '.import', {force: true});
  await rm(target, {force: true});
}
await writeFile(path.join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Godot runtime assets ready (${Object.keys(manifest).length} files)`);
