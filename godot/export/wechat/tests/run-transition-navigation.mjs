import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const tests = path.dirname(fileURLToPath(import.meta.url));
const exportRoot = path.resolve(tests, '..');
const godot = path.resolve(exportRoot, '../..');
const smoke = path.resolve(exportRoot, '../wechat-smoke');
const capture = process.argv[2] || '';
if (capture && !path.resolve(capture).startsWith('/tmp/')) {
  throw new Error('Capture output must stay under /tmp/');
}
const fixture = mkdtempSync('/tmp/packabunchas-nav-transition-');
const godotBin = process.env.GODOT_BIN || '/Applications/Godot.app/Contents/MacOS/Godot';
const require = createRequire(import.meta.url);

function copy(relative, destination = relative) {
  const target = path.join(fixture, destination);
  mkdirSync(path.dirname(target), { recursive: true });
  cpSync(path.join(godot, relative), target);
}

function run(args, log) {
  const result = spawnSync(godotBin, args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 90000 });
  const transcript = `${result.stdout || ''}${result.stderr || ''}`;
  writeFileSync(log, transcript);
  process.stdout.write(transcript);
  if (result.status !== 0 || result.error || /SCRIPT ERROR:|^ERROR:/m.test(transcript)) {
    throw new Error(`Godot failed; see ${log}`);
  }
}

try {
  writeFileSync(path.join(fixture, 'project.godot'), `config_version=5

[application]
config/name="NavigationTransitionTest"
config/features=PackedStringArray("4.7", "GL Compatibility")

[display]
window/size/viewport_width=720
window/size/viewport_height=1280
window/stretch/mode="canvas_items"
window/stretch/aspect="expand"

[rendering]
renderer/rendering_method="gl_compatibility"
renderer/rendering_method.mobile="gl_compatibility"
`);
  for (const file of ['route_nav_keys.gd', 'touch_target.gd', 'canvas_text.gd', 'paper_dialog.gd', 'portrait_layout.gd']) {
    copy(`shared/${file}`);
  }
  const platform = readFileSync(path.join(exportRoot, 'source/platform.gd'), 'utf8');
  writeFileSync(path.join(fixture, 'shared/platform.gd'), platform.replace(
    'static func window_data() -> Dictionary:',
    'static var fixture_window := {}\n\nstatic func window_data() -> Dictionary:\n\tif not fixture_window.is_empty():\n\t\treturn fixture_window'));
  for (const file of ['transition.gd', 'boot_plate.gd']) {
    copy(`export/wechat/source/${file}`, `wechat/${file}`);
  }
  copy('export/wechat/tests/transition_navigation_test.gd', 'tests/transition_navigation_test.gd');
  copy('export/wechat-smoke/host/startup.jpg', 'wechat/startup.jpg.bin');
  for (const file of ['assets/packing-route/back.png', 'assets/settings.png', 'assets/star-journal.ttf',
    'assets/storybook-display.ttf', 'assets/guides/warm-paper.jpg', 'assets/packing-play/leather.png']) {
    copy(file);
  }
  const progress = require(path.join(smoke, 'host/progress-shader.js'))
    .replace('15.0 * float(digits + 1)', '12.0 * float(digits + 1)')
    .replaceAll('20.0 * float(digits + 1)', '16.0 * float(digits + 1)')
    .replace('int(label.x / 20.0)', 'int(label.x / 16.0)')
    .replace('mod(label.x, 20.0)', 'mod(label.x, 16.0)');
  writeFileSync(path.join(fixture, 'wechat/boot_progress.gdshaderinc'), progress);
  const overlay = readFileSync(path.join(smoke, 'source/boot_overlay.gdshader'), 'utf8')
    .replaceAll('res://smoke/', 'res://wechat/');
  writeFileSync(path.join(fixture, 'wechat/boot_overlay.gdshader'), overlay);
  run(['--headless', '--path', fixture, '--import'], path.join(fixture, 'import.log'));
  run([...(capture ? ['--fixed-fps', '60'] : ['--headless']), '--path', fixture, '--script', 'res://tests/transition_navigation_test.gd',
    ...(capture ? ['--', `--capture-dir=${path.resolve(capture)}`] : [])], path.join(fixture, 'test.log'));
} finally {
  rmSync(fixture, { recursive: true, force: true });
}
