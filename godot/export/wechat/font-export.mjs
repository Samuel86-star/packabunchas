import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { sourceFiles, validateFontCoverage } from './font-coverage.mjs';

export function installWechatFonts(project) {
  const wrappers = new Map();
  const fonts = new Set();
  for (const file of sourceFiles(project)) {
    if (/\/wechat\/(fonts|scene_font)\.gd$/.test(file)) continue;
    let source = readFileSync(file, 'utf8');
    if (file.endsWith('.gd')) {
      // The one static painter stores its face on the drawing canvas, not class state.
      if (file.endsWith('/packing_board_art.gd')) {
        source = source.replace('const FONT := preload("res://assets/star-journal.ttf")\n', '');
        source = source.replace('CanvasText.draw(canvas, FONT,', 'CanvasText.draw(canvas, WECHAT_CANVAS_FONT,');
      }
      // Static toolbar layout has no canvas owner. Keep the checked source
      // font constant for metrics; attach the drawing wrapper to its canvas.
      if (file.endsWith('/shared/gesture_paint.gd')) {
        source = source.replace('const FONT := preload("res://assets/star-journal.ttf")', 'WECHAT_GESTURE_FONT_DECLARATION');
        source = source.replace('CanvasText.ink_bounds(FONT,', 'CanvasText.ink_bounds(WECHAT_GESTURE_FONT,');
        source = source.replace('canvas.draw_string(FONT,', 'canvas.draw_string(WECHAT_GESTURE_FONT,');
      }
      // Wallpaper composition is static and must not retain a drawable font or
      // its atlas after returning. Keep the raw constant; create a local face.
      if (file.endsWith('/chart_wallpaper.gd')) {
        fonts.add('res://assets/storybook-display.ttf');
        const declaration = 'const CAPTION_FONT := preload("res://assets/storybook-display.ttf")';
        const duplicate = 'var font := CAPTION_FONT.duplicate() as FontFile';
        if (!source.includes(declaration) || !source.includes(duplicate)) {
          throw new Error('Wallpaper caption font anchors changed');
        }
        source = source.replace(declaration, 'WECHAT_CAPTION_FONT_DECLARATION');
        source = source.replace(duplicate, 'var font := WechatFonts.create(CAPTION_FONT)');
      }
      // Existing chains were incomplete and sometimes reached OS fonts. Replace
      // them with the one checked, acyclic, locally owned fallback policy.
      source = source.replace(/^\t+\w+(?:\.\w+)*\.fallbacks = .*\n/gm, '');
      source = source.replace(/\b(preload|load)\(("res:\/\/[^"]+\.ttf")\)/g, (_, loader, font) => {
        fonts.add(font);
        return `WechatFonts.create(${loader}(${font}))`;
      });
      source = source.replace(/^const (\w+) := WechatFonts.create\(/gm, 'var $1 := WechatFonts.create(');
      source = source.replace('WECHAT_CANVAS_FONT', 'WechatFonts.for_canvas(canvas, preload("res://assets/star-journal.ttf"))');
      source = source.replace('WECHAT_GESTURE_FONT_DECLARATION', 'const FONT := preload("res://assets/star-journal.ttf")');
      source = source.replace('WECHAT_CAPTION_FONT_DECLARATION', 'const CAPTION_FONT := preload("res://assets/storybook-display.ttf")');
      source = source.replaceAll('WECHAT_GESTURE_FONT', 'WechatFonts.for_canvas(canvas, FONT)');
    } else if (file.endsWith('.tscn')) {
      if (source.includes('[sub_resource type="FontVariation"')) {
        const fallback = 'res://assets/star-journal.ttf.wechat.tres';
        wrappers.set(fallback, 'res://assets/star-journal.ttf');
        source = source.replace(/(\[sub_resource )/, `[ext_resource type="FontVariation" path="${fallback}" id="WechatFallback"]\n\n$1`);
        source = source.replace(/^fallbacks = .*\n/gm, '');
        source = source.replace(/(\[sub_resource type="FontVariation"[^\n]*\]\n)/g, '$1resource_local_to_scene = true\nfallbacks = Array[Font]([ExtResource("WechatFallback")])\n');
      }
      source = source.replace(/\[ext_resource type="FontFile" path="(res:\/\/[^"\n]+\.ttf)" id="([^"]+)"\]/g, (_, font, id) => {
        fonts.add(font);
        const wrapper = font + '.wechat.tres';
        wrappers.set(wrapper, font);
        return `[ext_resource type="FontVariation" path="${wrapper}" id="${id}"]`;
      });
    }
    writeFileSync(file, source);
  }
  for (const [wrapper, font] of wrappers) {
    writeFileSync(path.join(project, wrapper.slice(6)), `[gd_resource type="FontVariation" script_class="" load_steps=3 format=3]\n\n[ext_resource type="Script" path="res://wechat/scene_font.gd" id="1"]\n[ext_resource type="FontFile" path="${font}" id="2"]\n\n[resource]\nresource_local_to_scene = true\nscript = ExtResource("1")\nsource_font = ExtResource("2")\n`);
  }
  // Explicitly disable host fallback even for the unused source resources.
  for (const font of [...new Set([...fonts, ...wrappers.values(), 'res://assets/star-journal.ttf'])]) {
    const file = path.join(project, font.slice(6) + '.import');
    let source = '[remap]\n\nimporter="font_data_dynamic"\ntype="FontFile"\n\n[params]\n';
    try {
      source = readFileSync(file, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    if (!/^\[params\]$/m.test(source)) source += '\n[params]\n';
    source = /^allow_system_fallback=.*$/m.test(source)
      ? source.replace(/^allow_system_fallback=.*$/m, 'allow_system_fallback=false')
      : source.replace(/^\[params\]$/m, '[params]\nallow_system_fallback=false');
    writeFileSync(file, source);
  }
  return validateFontCoverage(project);
}

export function verifyScriptCompilation(project, logFile = '') {
  const scripts = sourceFiles(project).filter(file => file.endsWith('.gd'))
    .map(file => path.relative(project, file).replaceAll(path.sep, '/')).sort();
  const cache = path.join(project, '.godot');
  const runner = path.join(cache, 'wechat-script-compile.gd');
  mkdirSync(cache, { recursive: true });
  const source = `extends SceneTree
const PATHS := [${scripts.map(name => JSON.stringify('res://' + name)).join(', ')}]

func _initialize() -> void:
	var broken := 0
	for path: String in PATHS:
		var script := load(path) as GDScript
		if script == null or not script.can_instantiate():
			broken += 1
			push_error("BROKEN " + path)
	print("WECHAT_SCRIPT_COMPILE total=%d broken=%d" % [PATHS.size(), broken])
	quit(1 if broken > 0 else 0)
`;
  try {
    writeFileSync(runner, source);
    const result = spawnSync(process.env.GODOT_BIN || 'godot', ['--headless', '--path', project,
      '--script', runner], { encoding: 'utf8', timeout: 120000, maxBuffer: 24 * 1024 * 1024 });
    const output = (result.stdout || '') + (result.stderr || '');
    if (logFile) writeFileSync(logFile, output);
    if (result.error || result.status !== 0 || /SCRIPT ERROR:|Parse Error:|Failed to load script/.test(output)) {
      throw new Error(`Prepared GDScript compilation failed: ${result.error || result.status}\n${output.slice(-12000)}`);
    }
    return scripts.length;
  } finally {
    rmSync(runner, { force: true });
    rmSync(runner + '.uid', { force: true });
  }
}
