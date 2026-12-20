import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runWithSingleThreadedImport } from '../wechat/build-support.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const repository = path.resolve(root, '../../..');
const godotProject = path.resolve(root, '../..');
const godot = process.env.GODOT_BIN || '/Applications/Godot.app/Contents/MacOS/Godot';
const template = path.resolve(process.env.WEB_TEMPLATE || path.join(os.homedir(),
  'Library/Application Support/Godot/export_templates/4.7.2.stable/web_nothreads_release.zip'));
const defaultOut = path.join(root, 'generated');
const out = path.resolve(process.env.WEB_BUILD_OUT || defaultOut);
const staging = mkdtempSync(path.join(os.tmpdir(), 'packabunchas-web-build.'));
const chartSizeLimits = { '1024x1536': 768, '1200x1200': 768, '1200x1600': 960, '1200x1500': 960 };
// Full-canvas backdrops only. Fixed sprites, nine-patches and atlases keep their dimensions.
const backdropLimits = {
  'assets/dock.png': 1960,
  'scenes/home/baked/lobby-grade-premult.png': 960,
  'assets/packing-route/scene_tile.png': 1400,
  'assets/packing-play/hangar.png': 1400,
  'assets/packing-play/hangar-hull.png': 720,
  'assets/packing-play/sky_breakout.png': 960,
  'assets/chart-play/observatory_desk_clean.png': 1600,
  'assets/bridge-play/bridge_canyon_workshop.png': 1600,
  'assets/convoy-play/convoy_yard_workshop@2x.png': 1600,
  'assets/signal-play/workbench_clean.png': 1600,
  'assets/bridge-play/canal_water_shimmer.png': 779,
  'assets/bridge-play/bridge_lantern_glow.png': 779,
  'assets/convoy-play/convoy_water_shimmer@2x.png': 779,
  'assets/convoy-play/convoy_lantern_glow@2x.png': 779,
};

function quote(value) {
  return '"' + value.replaceAll('\\', '\\\\').replaceAll('"', '\\"') + '"';
}

function files(directory, prefix = '') {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const relative = prefix + entry.name;
    return entry.isDirectory() ? files(path.join(directory, entry.name), relative + '/') : [relative];
  });
}

function edit(relative, transform) {
  const name = path.join(staging, relative);
  const updated = transform(readFileSync(name, 'utf8'));
  writeFileSync(name, updated);
  return updated;
}

function editImport(relative, values) {
  const name = relative + '.import';
  if (!existsSync(path.join(staging, name))) {
    writeFileSync(path.join(staging, name), '[remap]\n\nimporter="texture"\ntype="CompressedTexture2D"\n\n[params]\n');
  }
  return edit(name, original => {
    let source = original;
    if (!/^\[params\]$/m.test(source)) source += '\n[params]\n';
    for (const [key, value] of Object.entries(values)) {
      const setting = new RegExp('^' + key + '=.*$', 'm');
      source = setting.test(source) ? source.replace(setting, key + '=' + value)
        : source.replace(/^\[params\]$/m, '[params]\n' + key + '=' + value);
    }
    return source;
  });
}

function run(args, logName) {
  const result = spawnSync(godot, args, { maxBuffer: 64 * 1024 * 1024 });
  const transcript = Buffer.concat([result.stdout || Buffer.alloc(0), result.stderr || Buffer.alloc(0)]);
  writeFileSync(path.join(out, logName), transcript);
  const text = transcript.toString();
  if (result.error || result.status !== 0 || /ERROR:|Shader compilation failed/.test(text)) {
    throw new Error('Godot failed: ' + (result.error || result.signal || text.slice(-6000)));
  }
}

try {
  if (!existsSync(godot)) throw new Error('Godot binary not found: ' + godot);
  if (!existsSync(template) || !statSync(template).isFile()) {
    throw new Error('Single-thread Web template file not found: ' + template +
      '\nSet WEB_TEMPLATE to the Godot 4.7.2 web_nothreads_release.zip file.');
  }
  const version = spawnSync(godot, ['--version'], { encoding: 'utf8' });
  if (version.error || version.status !== 0 || !version.stdout.trim().startsWith('4.7.2.')) {
    throw new Error('Expected Godot 4.7.2, got: ' + (version.stdout || version.stderr || version.error));
  }
  if (out === path.parse(out).root || out === repository || out === godotProject || out === root) {
    throw new Error('Unsafe WEB_BUILD_OUT: ' + out);
  }
  if (out !== defaultOut && out.startsWith(repository + path.sep)) {
    throw new Error('WEB_BUILD_OUT must use the default ignored directory or a directory outside the repository');
  }
  if (out === defaultOut) {
    rmSync(out, { recursive: true, force: true });
  } else if (existsSync(out) && readdirSync(out).length !== 0) {
    throw new Error('External WEB_BUILD_OUT must be empty: ' + out);
  }
  mkdirSync(out, { recursive: true });

  for (const item of ['app', 'assets', 'scenes', 'shared', 'default_bus_layout.tres', 'project.godot']) {
    cpSync(path.join(godotProject, item), path.join(staging, item), { recursive: true });
  }
  // JPG paper and letter artwork keeps its source dimensions, but does not
  // need the default lossless mip chain in this 2D export.
  const textureFiles = files(staging).filter(name => /\.(png|jpg)$/.test(name));
  for (const relative of textureFiles) {
    const name = relative + '.import';
    let size = backdropLimits[relative] || 0;
    if (/^assets\/chart-play\/j(?:0[1-9]|[12]\d|30)\.png$/.test(relative)) {
      const input = readFileSync(path.join(staging, relative));
      const dimensions = input.readUInt32BE(16) + 'x' + input.readUInt32BE(20);
      if (!chartSizeLimits[dimensions]) throw new Error('Unbudgeted chart dimensions: ' + relative);
      size = chartSizeLimits[dimensions];
    }
    const updated = editImport(relative, {
      'compress/mode': 1,
      'compress/lossy_quality': 0.82,
      'mipmaps/generate': false,
      'process/size_limit': size,
    });
    if (!/^compress\/mode=1$/m.test(updated) || !/^compress\/lossy_quality=0\.82$/m.test(updated)
        || !/^mipmaps\/generate=false$/m.test(updated) || !new RegExp('^process/size_limit=' + size + '$', 'm').test(updated)) {
      throw new Error('Texture import contract changed: ' + name);
    }
  }
  writeFileSync(path.join(staging, 'export_presets.cfg'), `[preset.0]\n\n` +
    `name="Web"\nplatform="Web"\nrunnable=true\nexport_filter="all_resources"\n` +
    `include_filter=""\nexclude_filter="*.md,*.py"\nscript_export_mode=2\n\n[preset.0.options]\n\n` +
    `custom_template/release=${quote(template)}\n` +
    `variant/extensions_support=false\nvariant/thread_support=false\n` +
    `vram_texture_compression/for_desktop=false\nvram_texture_compression/for_mobile=false\n` +
    `html/custom_html_shell=${quote(path.join(root, 'shell.html'))}\n` +
    `html/export_icon=false\nprogressive_web_app/enabled=false\n`);

  runWithSingleThreadedImport(staging, () => {
    run(['--headless', '--path', staging, '--log-file', path.join(out, 'import-engine.log'), '--import'], 'import.log');
  });
  run(['--headless', '--path', staging, '--log-file', path.join(out, 'export-engine.log'),
    '--export-release', 'Web', path.join(out, 'index.html')], 'export.log');

  for (const name of ['index.html', 'index.js', 'index.wasm', 'index.pck']) {
    if (!existsSync(path.join(out, name))) throw new Error('Missing Web export artifact: ' + name);
  }
  const pckBytes = statSync(path.join(out, 'index.pck')).size;
  if (pckBytes >= 50 * 1024 * 1024) throw new Error('Web PCK must be strictly below 50 MiB: ' + pckBytes);
  writeFileSync(path.join(out, '.nojekyll'), '');

  const sizes = files(out).sort().map(name => {
    const data = readFileSync(path.join(out, name));
    return { file: name, bytes: data.length, gzipBytes: gzipSync(data, { level: 9 }).length };
  });
  const totals = sizes.reduce((sum, row) => ({
    bytes: sum.bytes + row.bytes,
    gzipBytes: sum.gzipBytes + row.gzipBytes,
  }), { bytes: 0, gzipBytes: 0 });
  console.log(JSON.stringify({ godot: version.stdout.trim(), threadSupport: false, optimizedTextures: textureFiles.length, out, files: sizes, totals }, null, 2));
} finally {
  rmSync(staging, { recursive: true, force: true });
}
