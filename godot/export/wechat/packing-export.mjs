import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const folder = 'scenes/packing/';
const filename = 'packing_board_art.gd';
const imageName = `static func _fabric_path(cells: Array[Vector2i], pigment: Color) -> String:
	var ordered := cells.duplicate()
	ordered.sort()
	var parts := PackedStringArray()
	for point in ordered:
		parts.append("%d-%d" % [point.x, point.y])
	return "_".join(parts) + "_" + pigment.to_html(false) + ".png"


static func _pigment(piece: Dictionary, first_level: bool) -> Color:
	var pigments: Array = piece.get("color", ["#a1d28d"])
	if first_level:
		return Color(pigments[0]).lerp(Color("#cabba0"), 0.12)
	return Color(PIGMENTS.get(str(piece.get("id", "")), pigments[0]))
`;

function section(source, from, to) {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start + from.length);
  if (start < 0 || end < 0) throw new Error('Packing bake source changed: ' + from);
  return source.slice(start, end);
}

// Runs only against prepare.mjs's disposable export copy. Native resources and
// drawing code remain untouched; the bake reuses those drawing functions.
export function bakePackingFabric(project) {
  const read = name => readFileSync(path.join(project, folder, name), 'utf8');
  const art = read(filename);
  const attempt = read('packing_attempt.gd');
  const catalog = readFileSync(path.join(project, 'assets/packing-route/catalog.tres'), 'utf8');
  const output = path.join(project, 'assets/packing-play/partners');
  rmSync(output, { recursive: true, force: true });
  // Remove the superseded body-only export cache, including imported sidecars.
  rmSync(path.join(project, 'assets/packing-play/fabric'), { recursive: true, force: true });
  mkdirSync(output);
  const tool = mkdtempSync('/private/tmp/wechat-packing-partner.');
  try {
    const paint = readFileSync(path.join(project, 'shared/gesture_paint.gd'), 'utf8');
    const geometry = art.slice(art.indexOf('static func _shape_geometry')) + '\n' +
      section(paint, 'static func draw_dashes', 'static func bubble_text');
    // Only the extracted painter is stateless. Never edit the staged attempt
    // or require callers to strip the live board's shape cache first.
    const shape = section(attempt, 'func shape', 'func _valid_layout')
      .replace('index: int', 'piece: Dictionary').replace('level.pieces[index].cells', 'piece.cells')
      .replace('\tvar key := index * 4 + posmod(rotation, 4)\n', '')
      .replace('\tif _shape_cache.has(key):\n\t\treturn _shape_cache[key]\n', '')
      .replace('\t_shape_cache[key] = result\n', '');
    assert(!/\b(?:index|_shape_cache)\b/.test(shape) && shape.includes('piece.cells'),
      'Packing bake shape must be independent of attempt state');
    const drawing = section(art, 'static func _draw_fabric', 'static func _draw_marker')
      .replaceAll('canvas: CanvasItem', 'canvas: RefCounted')
      .replace('if alpha >= 0.99:', 'if canvas.shadows:')
      .replace('\tif _cloth_image == null:\n\t\t_cloth_image = CLOTH.get_image()\n', '');
    // Stop at the next function: live hint contours inserted after the partner
    // painter are not part of its baked selection state.
    const selection = section(art, '\tif selected:', '\n\nstatic func ')
      .replace('\tif selected:\n', '').replace(/^\t/gm, '')
      .replaceAll('alpha', '1.0');
    const declarations = section(art, 'const PIGMENTS', 'static var _geometry');
    const native = declarations + '\nstatic var _geometry: Dictionary = {}\nstatic var _cloth_image: Image\n\n' +
      imageName + '\n' + shape + '\n' + drawing + '\n' + geometry.replaceAll('canvas: CanvasItem', 'canvas: RefCounted') +
      '\nstatic func _draw_selection(canvas: RefCounted, origin: Vector2, cell: float, geometry: Dictionary, first_level: bool) -> void:\n' + selection;
    const script = readFileSync(new URL('./packing-partner-bake.gd', import.meta.url), 'utf8')
      .replace('@@NATIVE@@', native.replaceAll('GesturePaint.draw_dashes(', 'draw_dashes('));
    writeFileSync(path.join(tool, 'project.godot'), '[application]\nconfig/name="Packing partner atlas bake"\n');
    writeFileSync(path.join(tool, 'levels.json'), JSON.stringify(JSON.parse(catalog.split('data = ')[1]).boards));
    writeFileSync(path.join(tool, 'bake.gd'), script);
    const args = ['--headless', '--path', tool, '--log-file', path.join(tool, 'engine.log'), '--script', 'bake.gd', '--',
      path.join(project, 'assets/packing-play/cloth.png'), path.join(tool, 'levels.json'), output];
    const result = spawnSync(process.env.GODOT_BIN || 'godot', args,
      { encoding: 'utf8', timeout: 180000, stdio: ['ignore', 'pipe', 'pipe'] });
    const log = (result.stdout || '') + (result.stderr || '');
    if (result.error || result.status !== 0 || /SCRIPT ERROR:/.test(log)
        || !/Baked \d+ lossless packing partner/.test(log)) {
      throw new Error('Packing partner bake failed: ' + (result.error || result.signal || result.status) + '\n' + log);
    }
    process.stdout.write(log);
  } finally {
    rmSync(tool, { recursive: true, force: true });
  }

  // Godot's defaults generate lossless mip chains (~20 MB for these tiny
  // sprites). Keep the 80 px/cell source, alpha and all four states, but use
  // high-quality WebP for exported fabric RGB. Faces remain lossless.
  const manifest = readFileSync(path.join(output, 'manifest.tres'), 'utf8');
  const poses = Object.keys(JSON.parse(manifest.split('data = ')[1]));
  const images = readdirSync(output).filter(name => name.endsWith('.png')).sort();
  assert.deepEqual(images, [...poses, 'face-0.png', 'face-1.png'].sort(), 'Packing atlas files must match the live manifest');
  for (const name of images) {
    const resource = 'res://assets/packing-play/partners/' + name;
    const imported = 'res://.godot/imported/' + name + '-' + createHash('md5').update(resource).digest('hex') + '.ctex';
    writeFileSync(path.join(output, name + '.import'), `[remap]
importer="texture"
type="CompressedTexture2D"
path="${imported}"

[deps]
source_file="${resource}"
dest_files=["${imported}"]

[params]
compress/mode=${name.startsWith('face-') ? 0 : 1}
compress/lossy_quality=0.84
mipmaps/generate=false
process/fix_alpha_border=true
process/premult_alpha=false
`);
  }
}
