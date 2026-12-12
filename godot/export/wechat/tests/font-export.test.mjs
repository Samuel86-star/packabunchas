import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { installWechatFonts, verifyScriptCompilation } from '../font-export.mjs';

test('exported gesture static layout and canvas drawing retain working font and geometry owners', () => {
  const source = path.resolve(import.meta.dirname, '../../..');
  const project = mkdtempSync(path.join(os.tmpdir(), 'wechat-gesture-font-'));
  try {
    for (const name of ['scenes/packing/packing_board_art.gd', 'scenes/packing/packing_gesture_paint.gd',
      'scenes/star-chart-puzzle/chart_wallpaper.gd', 'shared/gesture_paint.gd', 'shared/canvas_text.gd', 'shared/platform.gd',
      'assets/star-journal.ttf', 'assets/storybook-display.ttf',
      'assets/guides/warm-paper.jpg', 'assets/guides/warm-paper.jpg.import']) {
      mkdirSync(path.dirname(path.join(project, name)), { recursive: true });
      copyFileSync(path.join(source, name), path.join(project, name));
    }
    mkdirSync(path.join(project, 'wechat'));
    copyFileSync(path.join(source, 'export/wechat/source/fonts.gd'), path.join(project, 'wechat/fonts.gd'));
    writeFileSync(path.join(project, 'project.godot'), '[application]\nconfig/name="Exported gesture font regression"\n');
    installWechatFonts(project);
    for (const name of ['star-journal.ttf', 'storybook-display.ttf']) {
      const sidecar = readFileSync(path.join(project, 'assets', name + '.import'), 'utf8');
      assert.match(sidecar, /^importer="font_data_dynamic"$/m);
      assert.match(sidecar, /^type="FontFile"$/m);
      assert.match(sidecar, /^allow_system_fallback=false$/m);
    }
    const gesture = readFileSync(path.join(project, 'shared/gesture_paint.gd'), 'utf8');
    assert.match(gesture, /^const FONT := preload\(/m);
    assert(!/^var FONT/m.test(gesture), 'static painters cannot access an instance font');
    assert.match(gesture, /CanvasText\.width\(FONT,/);
    assert.match(gesture, /ink_bounds\(WechatFonts\.for_canvas\(canvas, FONT\),/);
    assert.match(gesture, /draw_string\(WechatFonts\.for_canvas\(canvas, FONT\),/);
    writeFileSync(path.join(project, 'test.gd'), `extends SceneTree
const Art := preload("res://scenes/packing/packing_board_art.gd")
const Gesture := preload("res://scenes/packing/packing_gesture_paint.gd")
const Wallpaper := preload("res://scenes/star-chart-puzzle/chart_wallpaper.gd")
var canvas: Control
var painted := false

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	canvas = Control.new()
	root.add_child(canvas)
	canvas.draw.connect(_paint)
	canvas.queue_redraw()
	await process_frame
	await process_frame
	assert(painted, "Exported toolbar painter must execute")
	assert(not canvas.get_meta_list().is_empty(), "Drawable font must belong to canvas")
	print("Exported gesture font and geometry passed")
	quit()

func _paint() -> void:
	var cells: Array[Vector2i] = [Vector2i.ZERO, Vector2i.RIGHT, Vector2i.DOWN]
	var geometry: Dictionary = Art._shape_geometry(cells)
	assert(geometry.extent == Vector2(2, 2))
	assert(not Art._positioned(geometry.corners[0], Vector2.ZERO, 20).is_empty())
	Art.draw_hint_contour(canvas, Vector2(20, 20), cells, 20, 1)
	Gesture.draw_dashes(canvas, geometry.outlines[0], Color.WHITE, 1, 2, 1)
	Gesture.draw_source_pulse(canvas, Rect2(20, 20, 40, 40), cells, 1, 1)
	for state in ["free", "replay", "share", "video", "claim", "empty"]:
		var box: Rect2 = Gesture.bubble_rect(state, Vector2(120, 100), 1, 300)
		Gesture.draw_toolbar_mark(canvas, state, Vector2(120, 100), box, 1)
	painted = true
`);
    const run = args => {
      const result = spawnSync(process.env.GODOT_BIN || 'godot', ['--headless', '--path', project,
        '--log-file', path.join(project, 'engine.log'), ...args], { encoding: 'utf8', timeout: 30000 });
      const output = (result.stdout || '') + (result.stderr || '');
      assert(!result.error && result.status === 0 && !/SCRIPT ERROR:|Parse Error:/.test(output), output);
      return output;
    };
    run(['--editor', '--import']);
    for (const name of ['star-journal.ttf', 'storybook-display.ttf']) {
      assert.match(readFileSync(path.join(project, 'assets', name + '.import'), 'utf8'), /^allow_system_fallback=false$/m,
        'Godot import must retain the disabled host fallback');
    }
    assert(verifyScriptCompilation(project) >= 4, 'Every staged GDScript must load, including dynamic wallpaper code');
    assert.match(run(['--script', 'test.gd']), /Exported gesture font and geometry passed/);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test('exported chart pixel fonts configure the scene-owned WeChat face without a second duplicate', () => {
  const source = path.resolve(import.meta.dirname, '../../..');
  const project = mkdtempSync(path.join(os.tmpdir(), 'wechat-chart-font-'));
  try {
    for (const name of ['scenes/star-chart-puzzle/chart_art.gd', 'shared/platform.gd',
      'assets/star-journal.ttf', 'assets/star-journal.ttf.import', 'assets/storybook-display.ttf',
      'assets/storybook-display.ttf.import']) {
      mkdirSync(path.dirname(path.join(project, name)), { recursive: true });
      copyFileSync(path.join(source, name), path.join(project, name));
    }
    mkdirSync(path.join(project, 'wechat'));
    copyFileSync(path.join(source, 'export/wechat/source/fonts.gd'), path.join(project, 'wechat/fonts.gd'));
    writeFileSync(path.join(project, 'project.godot'), '[application]\nconfig/name="Exported chart font regression"\n');
    installWechatFonts(project);
    const chart = readFileSync(path.join(project, 'scenes/star-chart-puzzle/chart_art.gd'), 'utf8');
    assert.match(chart, /var font := source if WechatPlatform\.is_wechat\(\) else source\.duplicate\(\) as FontFile/);
    assert.match(chart, /_pixel_font\(WechatFonts\.create\(preload\("res:\/\/assets\/star-journal\.ttf"\)\)\)/);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});
