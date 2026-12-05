import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { sourceFiles, validateFontCoverage } from './font-coverage.mjs';

export function installWechatFonts(project) {
  const wrappers = new Map();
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
      if (file.endsWith('/packing_gesture_paint.gd')) {
        source = source.replace('const FONT := preload("res://assets/star-journal.ttf")', 'WECHAT_GESTURE_FONT_DECLARATION');
        source = source.replace('CanvasText.ink_bounds(FONT,', 'CanvasText.ink_bounds(WECHAT_GESTURE_FONT,');
        source = source.replace('canvas.draw_string(FONT,', 'canvas.draw_string(WECHAT_GESTURE_FONT,');
      }
      // Existing chains were incomplete and sometimes reached OS fonts. Replace
      // them with the one checked, acyclic, locally owned fallback policy.
      source = source.replace(/^\t+\w+(?:\.\w+)*\.fallbacks = .*\n/gm, '');
      source = source.replace(/\b(preload|load)\(("res:\/\/[^"]+\.ttf")\)/g, 'WechatFonts.create($1($2))');
      source = source.replace(/^const (\w+) := WechatFonts.create\(/gm, 'var $1 := WechatFonts.create(');
      source = source.replace('WECHAT_CANVAS_FONT', 'WechatFonts.for_canvas(canvas, preload("res://assets/star-journal.ttf"))');
      source = source.replace('WECHAT_GESTURE_FONT_DECLARATION', 'const FONT := preload("res://assets/star-journal.ttf")');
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
  for (const font of [...new Set([...wrappers.values(), 'res://assets/star-journal.ttf'])]) {
    const file = path.join(project, font.slice(6) + '.import');
    writeFileSync(file, readFileSync(file, 'utf8').replace('allow_system_fallback=true', 'allow_system_fallback=false'));
  }
  return validateFontCoverage(project);
}
