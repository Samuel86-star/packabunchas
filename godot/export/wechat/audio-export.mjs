// WeChat plays local MP3s through the host. Keep paths, not AudioStream
// resources, in its scripts so excluding engine audio never leaves a preload.
export function rewriteAudioScript(name, source) {
  const players = {
    'app/boot.gd': ['_voyage', '_orbit', '_home_click'],
    'scenes/packing/packing_board.gd': ['_sfx', '_takeoff_audio'],
    'scenes/star-letter-weaving/signal_board.gd': ['player'],
    'scenes/bridge-workshop/bridge_ceremony.gd': ['voice'],
    'scenes/star-chart-puzzle/chart_ceremony.gd': ['voice'],
    'scenes/star-chart-puzzle/chart_album.gd': ['_voice'],
    'scenes/starport-convoy/convoy_board.gd': ['voice'],
  }[name];
  if (!players) {
    if (/\bAudioStream\w*\b|\.(?:mp3|wav|ogg)\b/.test(source)) {
      throw new Error('Unaudited audio caller: ' + name);
    }
    return source;
  }
  source = source.replace(/\bAudioStreamPlayer\b/g, 'WechatAudioPlayer')
    .replace(/preload\("(res:\/\/assets\/[^"\n]+\.mp3)"\)/g, '"$1"')
    .replace(/\bAudioStream\b/g, 'String');
  for (const player of players) {
    source = source.replace(new RegExp('\\b' + player + '\\.stream\\b', 'g'), player + '.audio_path');
  }
  if (name === 'app/boot.gd') {
    source = source.replace(/\((_voyage|_orbit)\.audio_path as AudioStreamMP3\)\.loop/g, '$1.loop');
  }
  if (name === 'scenes/star-chart-puzzle/chart_album.gd') {
    source = source.replace('_voice.audio_path = load(Art.PLAY + cue + ".mp3")',
      '_voice.audio_path = Art.PLAY + cue + ".mp3"');
  }
  const dynamic = {
    'scenes/bridge-workshop/bridge_ceremony.gd': '\t\tif ResourceLoader.exists(path):\n\t\t\t_streams[id] = load(path)',
    'scenes/star-chart-puzzle/chart_ceremony.gd': '\t\tif ResourceLoader.exists(path):\n\t\t\t_streams[id] = load(path)',
    'scenes/starport-convoy/convoy_board.gd': '\t\t_sounds[id] = load(file) if ResourceLoader.exists(file) else null',
  };
  if (dynamic[name]) {
    if (!source.includes(dynamic[name])) throw new Error('Audio loading anchor changed: ' + name);
    source = source.replace(dynamic[name], name.includes('convoy_board')
      ? '\t\t_sounds[id] = file' : '\t\t_streams[id] = path');
  }
  // The remaining null check belongs to the original optional AudioStream.
  if (name === 'scenes/starport-convoy/convoy_board.gd') {
    source = source.replace('if stream == null:', 'if stream.is_empty():');
  }
  if (/\bAudioStream(?:MP3|WAV|OggVorbis)?\b/.test(source)) {
    throw new Error('Unconverted engine audio dependency: ' + name);
  }
  return source;
}
