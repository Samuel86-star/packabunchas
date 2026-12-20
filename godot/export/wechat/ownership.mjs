export const stations = {
  packing: 'packing', signal: 'star-letter-weaving', chart: 'star-chart-puzzle',
  bridge: 'bridge-workshop', convoy: 'starport-convoy',
};
// Product stations stay five; only Packing has a separate board download.
export const stationPacks = [...Object.keys(stations), 'packing-board'];

const coreDependencies = /(?:_attempt\.gd|_model\.gd)$/;
const sharedCelebration = new Set([
  'chart_sparkle.png', 'chart_star_glow.png', 'bridge_steam_puff.png',
]);
// These are loaded through station painters' dynamic path tables. A station
// can start with an empty mount table, including before Chart or Signal.
const sharedStationAssets = new Set([
  // Bridge also preloads this painter. Keep the same owner even when its board is omitted.
  'scenes/star-chart-puzzle/chart_art.gd',
  'assets/chart-play/art.tres',
  ...['goal_paper_card', 'tray_box_frame', 'tray_linen_inlay', 'tray_plaque_brass', 'paper_small_button',
    'return_teal_idle', 'return_teal_pressed', 'chart_sheen_sweep'].map(name => `assets/chart-play/${name}.png`),
  ...['leather-base', 'leather-tool', 'leather-tool-pressed', 'leather-tool-disabled', 'tool-undo',
    'tool-hint', 'star_envelope_back', 'star_envelope_front', 'star_envelope_flap'].map(name => `assets/signal-play/${name}.png`),
  'assets/bridge-play/trial_triangle.png',
]);

// Filtering delivery must never change ownership. A hidden board would
// otherwise fall through to the core pack, including its imported textures.
export function shippedStationPacks(qa) {
  return stationPacks.filter(id => qa || id !== 'bridge');
}

export function owner(pathname) {
  const name = pathname.replace(/\.(?:remap|uid)$/, '').replace(/\.gdc$/, '.gd').replace(/\.import$/, '');
  // The home journey restores these rule catalogs before any station mounts.
  if (/(?:\/catalog|\/levels)\.tres$/.test(name)) return 'core';
  if (sharedStationAssets.has(name) || sharedCelebration.has(name.split('/').at(-1))) return 'core';
  if (name.endsWith('/star-voyage.mp3') || name.endsWith('/quiet-orbit.mp3') || name.endsWith('/chart_select.mp3') || name.endsWith('/chart_page.mp3')) return 'core';
  if (name.startsWith('assets/packing-route/') || name.startsWith('assets/guides/packing')
      || name.startsWith('assets/stations/packing') || name === 'wechat/packing-route-rails.png'
      || /^scenes\/packing\/packing_route(?:[_.])/.test(name)) return 'packing';
  for (const [station, folder] of Object.entries(stations)) {
    const pack = station === 'packing' ? 'packing-board' : station;
    if (name.startsWith('scenes/' + folder + '/') && !coreDependencies.test(name)) return pack;
    if (name.startsWith('assets/' + station + '-play/')) return pack;
    if (name.startsWith('assets/stations/' + station) || name.startsWith('assets/guides/' + station)) return pack;
  }
  return 'core';
}
