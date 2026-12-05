import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { rewriteAudioScript } from '../audio-export.mjs';

const godot = fileURLToPath(new URL('../../../', import.meta.url));
const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
  entry.isDirectory() ? files(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);

test('all current station callers use paths without loading engine audio', () => {
  for (const file of ['app', 'scenes', 'shared'].flatMap(name => files(path.join(godot, name)))
    .filter(name => name.endsWith('.gd'))) {
    const name = path.relative(godot, file);
    const source = readFileSync(file, 'utf8').replaceAll('.wav', '.mp3').replaceAll('.ogg', '.mp3');
    const converted = rewriteAudioScript(name, source);
    assert(!/\bAudioStream\w*\b|\.stream\b/.test(converted), name);
    assert(!/(?:preload|load)\("res:\/\/[^"\n]+\.mp3"\)/.test(converted), name);
    if (name === 'app/boot.gd') {
      assert(converted.includes('_voyage.loop = true'));
      assert(converted.includes('_orbit.loop = true'));
      assert(converted.includes('_home_click.audio_path = cue'));
      assert(converted.includes('_play_home_click.bind("res://assets/chart-play/chart_page.mp3")'));
    }
    if (name === 'scenes/star-chart-puzzle/chart_album.gd') {
      assert(converted.includes('_voice.audio_path = Art.PLAY + cue + ".mp3"'));
    }
  }
});

test('dynamic audio loads convert only their audio loop, preserving texture loads', () => {
  for (const name of ['scenes/bridge-workshop/bridge_ceremony.gd', 'scenes/star-chart-puzzle/chart_ceremony.gd']) {
    const converted = rewriteAudioScript(name, readFileSync(path.join(godot, name), 'utf8'));
    assert(converted.includes('_streams[id] = path'));
    assert(!converted.includes('_streams[id] = load(path)'));
    assert(converted.includes('_textures[id] = load(path)'));
  }
  assert.throws(() => rewriteAudioScript('app/boot.gd', 'var unexpected: AudioStreamWAV'), /Unconverted/);
  assert.throws(() => rewriteAudioScript('scenes/bridge-workshop/bridge_ceremony.gd', ''), /anchor changed/);
  assert.equal(rewriteAudioScript('app/boot.gd', 'var data = response.stream'), 'var data = response.stream');
  assert.equal(rewriteAudioScript('shared/unrelated.gd', 'var data = response.stream'), 'var data = response.stream');
  assert.throws(() => rewriteAudioScript('shared/new_audio.gd', 'var player: AudioStreamPlayer'), /Unaudited/);
});
