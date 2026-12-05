#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, copyFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const godot = path.resolve(here, '../..');
const destination = process.argv[2];
const template = process.argv[3] || '';
const textureProfile = process.env.WECHAT_SMOKE_TEXTURE_PROFILE || 'lossy';
const dockModes = { lossy: 1, etc2: 2, basis: 4 };
const etc2Textures = new Set([
  'assets/dock.png', 'assets/surround.png',
  'assets/packing-ramp.png', 'assets/packing-ramp-backfill.png',
  'assets/packing-doorframe-occlusion.png', 'assets/packing-actor-backfill.png',
  'assets/platform-clean.png',
]);
if (!Object.hasOwn(dockModes, textureProfile)) throw new Error('Expected lossy, etc2, or basis smoke texture profile');
if (!destination || !path.isAbsolute(destination)) throw new Error('Usage: node prepare-project.mjs <absolute-empty-directory> [absolute-web-release-template.zip]');
if (template && (!path.isAbsolute(template) || !existsSync(template))) throw new Error('Custom Web template must be an existing absolute path');
if (path.resolve(destination).startsWith(godot + path.sep) || path.resolve(destination) === godot) throw new Error('The isolated project must be outside godot/');
if (existsSync(destination) && readdirSync(destination).length) throw new Error('Destination must be empty; refusing to overwrite files');
mkdirSync(destination, { recursive: true });

const textExtensions = new Set(['.gd', '.tscn', '.tres', '.gdshader']);
const files = new Map();
function collect(relative) {
  if (files.has(relative)) return;
  if (relative.includes('..') || path.isAbsolute(relative)) throw new Error(`Unsafe resource: ${relative}`);
  if (relative === 'smoke/boot_progress.gdshaderinc') {
    files.set(relative, { bytes: Buffer.from(require('./host/progress-shader')) });
    return;
  }
  const source = relative === 'smoke/startup.jpg.bin' ? path.join(here, 'host/startup.jpg')
    : relative.startsWith('smoke/') ? path.join(here, 'source', relative.slice(6)) : path.join(godot, relative);
  const bytes = readFileSync(source);
  if (relative === 'smoke/startup.jpg.bin' && bytes.length > 120_000) throw new Error('Startup JPEG exceeds 120 KB');
  files.set(relative, { source, bytes });
  if (textExtensions.has(path.extname(relative))) {
    for (const match of bytes.toString().matchAll(/res:\/\/([^"'\s)]+)/g)) collect(match[1]);
  }
}
collect('smoke/smoke.tscn');
collect('smoke/smoke_test.gd');
collect('smoke/startup_profile.gd');
// Home and PortraitLayout refer to this global class by name, without a res:// path.
collect('shared/platform.gd');
for (const [relative, { source, bytes }] of files) {
  const target = path.join(destination, relative);
  mkdirSync(path.dirname(target), { recursive: true });
  if (!source) {
    writeFileSync(target, bytes);
  } else if (relative === 'scenes/home/home.tscn') {
    const scene = readFileSync(source, 'utf8');
    const lateMotion = '[ext_resource type="PackedScene" path="res://scenes/home/home_motion.tscn" id="10"]';
    const exportedMotion = 'motion_scene = ExtResource("10")';
    if (!scene.includes(lateMotion + '\n') || !scene.includes(exportedMotion + '\n')) throw new Error('Home motion dependency changed');
    writeFileSync(target, scene.replace(lateMotion + '\n', '').replace(exportedMotion + '\n', ''));
  } else {
    copyFileSync(source, target);
  }
  // Copy importer settings, never workstation-specific imported caches.
  if (source && existsSync(source + '.import')) {
    let options = readFileSync(source + '.import', 'utf8');
    if (relative === 'assets/dock.png' || relative === 'assets/surround.png') {
      const mode = relative === 'assets/dock.png' ? dockModes[textureProfile] : 1;
      options = options.replace(/^compress\/mode=.*/m, `compress/mode=${mode}`)
        .replace(/^compress\/lossy_quality=.*/m, 'compress/lossy_quality=0.84')
        .replace(/^process\/size_limit=.*/m, 'process/size_limit=2208')
        .replace(/^mipmaps\/generate=.*/m, 'mipmaps/generate=false');
    }
    if (relative === 'assets/water-mask.png' || relative === 'assets/warm-reflections.png') {
      // Both shaders use normalized UVs and linear sampling of the red mask channel.
      options = options.replace(/^process\/size_limit=.*/m, 'process/size_limit=1920')
        .replace(/^mipmaps\/generate=.*/m, 'mipmaps/generate=false');
    }
    if (/^assets\/(?:sky-opening|cloud-opening|water-mask|warm-reflections|skiff-return-water|sky-extension-opening)\.png$/.test(relative)) {
      // Scalar data must retain every gray value in every texture profile.
      options = options.replace(/^compress\/mode=.*/m, 'compress/mode=0')
        .replace(/^mipmaps\/generate=.*/m, 'mipmaps/generate=false');
    }
    if (textureProfile === 'etc2' && etc2Textures.has(relative)) {
      options = options.replace(/^compress\/mode=.*/m, 'compress/mode=2')
        .replace(/^mipmaps\/generate=.*/m, 'mipmaps/generate=false');
    }
    writeFileSync(target + '.import', options);
  }
}
const project = `[application]
config/name="Wechat Smoke Isolated"
run/main_scene="res://smoke/smoke.tscn"
config/features=PackedStringArray("4.7", "GL Compatibility")
config/use_custom_user_dir=true
config/custom_user_dir_name="packabunchas-wechat-smoke"
boot_splash/show_image=false
[autoload]
SmokeStartupProfile="*res://smoke/startup_profile.gd"
[display]
window/size/viewport_width=720
window/size/viewport_height=1280
window/size/window_width_override=390
window/size/window_height_override=844
window/stretch/mode="canvas_items"
window/stretch/aspect="expand"
window/handheld/orientation=1
[importer_defaults]
texture={"mipmaps/generate": true}
[rendering]
renderer/rendering_method="gl_compatibility"
renderer/rendering_method.mobile="gl_compatibility"
textures/vram_compression/import_etc2_astc=${textureProfile === 'etc2'}
textures/vram_compression/import_s3tc_bptc=${textureProfile !== 'etc2'}
textures/default_filters/use_nearest_mipmap_filter=false
environment/defaults/default_clear_color=Color(0.145, 0.247, 0.259, 1)
`;
writeFileSync(path.join(destination, 'project.godot'), 'config_version=5\n\n' + project);
writeFileSync(path.join(destination, 'export_presets.cfg'), `[preset.0]
name="Web"
platform="Web"
runnable=true
advanced_options=true
export_filter="all_resources"
include_filter="smoke/startup.jpg.bin"
exclude_filter="smoke/smoke_test.gd,source-manifest.json,*.md"
export_path="web/index.html"
script_export_mode=2
[preset.0.options]
custom_template/debug=""
custom_template/release=${JSON.stringify(template)}
variant/extensions_support=false
variant/thread_support=false
vram_texture_compression/for_desktop=${textureProfile !== 'etc2'}
vram_texture_compression/for_mobile=${textureProfile === 'etc2'}
html/export_icon=false
html/canvas_resize_policy=2
html/focus_canvas_on_start=true
progressive_web_app/enabled=false
`);
const manifest = [...files.keys()].map(relative => {
  const bytes = readFileSync(path.join(destination, relative));
  return { path: relative, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
});
const result = { schemaVersion: 1, project: destination, renderer: 'gl_compatibility', threads: false, textureProfile,
  sourceBytes: manifest.reduce((n, f) => n + f.bytes, 0), sourceCount: manifest.length,
  audioCount: manifest.filter(f => /\.(mp3|wav|ogg)$/.test(f.path)).length, files: manifest };
if (result.audioCount !== 1 || manifest.some(f => /scenes\/(packing|route|guides|star-letter-weaving|star-chart-puzzle|bridge-workshop|starport-convoy)\//.test(f.path))) throw new Error('Smoke dependency boundary violated');
writeFileSync(path.join(destination, 'source-manifest.json'), JSON.stringify(result, null, 2) + '\n');
mkdirSync(path.join(destination, 'web'), { recursive: true });
console.log(JSON.stringify({ ...result, files: undefined }, null, 2));
