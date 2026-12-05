#!/usr/bin/env python3
"""Isolated star-chart candidate cuts and review evidence; never a release command."""
import argparse
import hashlib
import html
import json
import re
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

from PIL import Image, ImageChops, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
PROFILE = 'godot-chart-art-polygon-8-steps-v1'


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2) + '\n').encode()


def write_json(path, value):
    path.write_bytes(json_bytes(value))


def safe_output(path, sources):
    """New temporary directory only; resolve symlinks before the containment checks."""
    target = Path(path).expanduser().resolve()
    roots = {Path('/tmp').resolve(), Path(tempfile.gettempdir()).resolve()}
    if target == ROOT or ROOT in target.parents:
        raise ValueError('Output must be outside the repository')
    if not any(root in target.parents for root in roots):
        raise ValueError('Output must be a new child of the OS temporary directory or /tmp')
    if target.exists():
        raise ValueError('Output already exists; use a fresh temporary directory')
    for source in sources:
        source = Path(source).resolve()
        if target == source or target in source.parents or source in target.parents:
            raise ValueError('Output must not contain or overlap any input')
    return target


def convert(raws):
    # Shared with import_staging_levels.mjs, including all thirty route-local IDs.
    script = f'''import {{convertChart}} from {json.dumps((ROOT / 'godot/tools/chart_schema.mjs').as_uri())};
let input=''; for await (const chunk of process.stdin) input+=chunk;
console.log(JSON.stringify(JSON.parse(input).map(convertChart)));'''
    result = subprocess.run(['node', '--input-type=module', '-e', script], input=json.dumps(raws),
                            text=True, capture_output=True, timeout=30, check=True)
    return json.loads(result.stdout)


def validate_raw(raw):
    if (raw.get('cols'), raw.get('rows')) not in {(2, 3), (3, 3), (3, 4), (4, 4), (4, 5)}:
        raise ValueError('Unsupported staging grid')
    ids = {f'r{r}c{c}' for r in range(raw['rows']) for c in range(raw['cols'])}
    if set(raw.get('initialTurns', {})) != ids:
        raise ValueError('Every cell needs an explicit initial turn')
    if not isinstance(raw.get('suLimits'), dict) or any(
            type(raw['suLimits'].get(k)) not in (float, int) or not 0 <= raw['suLimits'][k] <= 100 for k in ('S', 'U')):
        raise ValueError('Missing numeric S/U targets')
    for piece in raw.get('trayOrder', []):
        hints = raw.get('hints', {}).get(piece, {})
        if any(not isinstance(hints.get(k), str) or not hints[k].strip() for k in ('observe', 'compare', 'step')):
            raise ValueError('Each loose piece needs observe/compare/step clues')


def discover_batch(images, levels):
    """An arbitrary nonempty subset, each PNG with exactly one same-number staging JSON."""
    found = {}
    for path in sorted(levels.iterdir()):
        if path.suffix.lower() != '.json':
            continue
        raw = json.loads(path.read_text())
        key = raw.get('id')
        if key in found:
            raise ValueError('Duplicate staging level: ' + str(key))
        found[key] = path
    entries, seen = [], set()
    for path in sorted(images.iterdir()):
        if path.name.startswith('.'):
            continue
        match = re.fullmatch(r'(?:ch[1-5]-)?j(0[1-9]|[12][0-9]|30)\.png', path.name, re.IGNORECASE)
        if not path.is_file() or not match:
            raise ValueError('Unknown file in image batch: ' + path.name)
        key = 'jigsaw:' + match.group(1)
        if key in seen:
            raise ValueError('Duplicate painting: ' + key)
        if key not in found:
            raise ValueError('Painting has no matching staging JSON: ' + key)
        seen.add(key)
        entries.append({'image': str(path.resolve()), 'staging': str(found[key].resolve())})
    return {'entries': entries}


def load_batch(path=None, images=None, levels=None):
    batch = json.loads(path.read_text()) if path else discover_batch(images, levels)
    base = path.parent if path else ROOT
    if not isinstance(batch, dict) or not isinstance(batch.get('entries'), list) or not batch['entries']:
        raise ValueError('Batch must contain a nonempty entries array')
    entries, seen = [], set()
    for entry in batch['entries']:
        staging = (base / entry['staging']).resolve()
        painting = (base / entry['image']).resolve()
        raw = json.loads(staging.read_text())
        validate_raw(raw)
        if raw['id'] in seen:
            raise ValueError('Duplicate level in batch')
        seen.add(raw['id'])
        with Image.open(painting) as source:
            if source.format != 'PNG':
                raise ValueError('Net artwork must be a lossless PNG')
            image = source.convert('RGBA')
            if image.getchannel('A').getextrema() != (255, 255):
                raise ValueError('Net artwork must be opaque; transparent cuts are outputs')
        entries.append({'raw': raw, 'staging': staging, 'image': painting,
                        'size': image.size, 'imageSha256': sha(painting), 'stagingSha256': sha(staging)})
    return entries


def stage_renderer(output, entries):
    project = output / '_renderer'
    project.mkdir()
    files = ['scenes/star-chart-puzzle/chart_art.gd', 'scenes/star-chart-puzzle/chart_layout.gd',
             'shared/canvas_text.gd', 'shared/nine_patch.gd', 'assets/star-journal.ttf', 'assets/storybook-display.ttf',
             'assets/chart-play/art.tres']
    files += ['assets/chart-play/' + name + '.png' for name in
              ('goal_paper_card', 'tray_linen_inlay', 'tray_box_frame')]
    identities = []
    for name in files:
        src, dst = ROOT / 'godot' / name, project / name
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)
        # Reuse read-only runtime imports. No editor process or editor-settings write.
        metadata = Path(str(src) + '.import')
        if metadata.exists():
            shutil.copyfile(metadata, Path(str(dst) + '.import'))
            for cache in set(re.findall(r'res://(\.godot/imported/[^"\n]+)', metadata.read_text())):
                cache_dst = project / cache
                cache_dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(ROOT / 'godot' / cache, cache_dst)
        identities.append({'file': 'godot/' + name, 'sha256': sha(src)})
    shutil.copyfile(Path(__file__).with_name('chart_art_review.gd'), project / 'review.gd')
    (project / 'project.godot').write_text('''config_version=5
[application]
config/name="WP5AChartReviewIsolated"
[display]
window/size/viewport_width=320
window/size/viewport_height=568
window/size/window_width_override=320
window/size/window_height_override=568
[rendering]
renderer/rendering_method="gl_compatibility"
''')
    jobs = []
    for entry in entries:
        puzzle, target = entry['puzzle'], output / entry['puzzle']['id']
        target.mkdir()
        (target / 'blind').mkdir()
        shutil.copyfile(entry['image'], project / 'assets/chart-play' / puzzle['image'])
        shutil.copyfile(entry['image'], target / 'net.png')
        # Shuffle all N pieces, including presets, with an explicit deterministic hash key.
        ids = sorted((p['id'] for p in puzzle['pieces']),
                     key=lambda key: hashlib.sha256((entry['imageSha256'] + key).encode()).hexdigest())
        pages = [{'ids': ids[i:i+3], 'file': str(target / 'blind' / f'page-{i//3+1:02}.png')}
                 for i in range(0, len(ids), 3)]
        jobs.append({'puzzle': puzzle, 'pages': pages})
        entry['pages'] = pages
    write_json(project / 'job.json', {'entries': jobs, 'geometryFile': str(output / 'native-geometry.json')})
    return project, identities


def render(project, executable):
    logs = []
    for step, args in [('render', ['--audio-driver', 'Dummy', '--resolution', '320x568', '--script', 'res://review.gd'])]:
        log = project / f'{step}.log'
        command = [executable, '--path', str(project), '--log-file', str(project / f'{step}-engine.log'), *args]
        with log.open('w') as stream:
            result = subprocess.run(command, stdout=stream, stderr=subprocess.STDOUT, timeout=180)
        text = log.read_text()
        if result.returncode or 'SCRIPT ERROR:' in text or 'ERROR:' in text:
            raise RuntimeError(f'Godot {step} failed; see {log}')
        logs.append({'step': step, 'exitCode': result.returncode, 'log': str(log.relative_to(project.parent))})
    return logs


def cut_and_reconstruct(image, pieces, paths, target, cols, rows):
    """Native outline masks partition pixels once; never fill gaps from the source."""
    covered = Image.new('L', image.size, 0)
    rebuilt = Image.new('RGBA', image.size)
    overlaps = 0
    records = []
    (target / 'pieces').mkdir()
    for piece in pieces:
        mask = Image.new('L', image.size, 0)
        vertices = [(round((x + piece['col'] + .5) * image.width / cols, 3),
                     round((y + piece['row'] + .5) * image.height / rows, 3)) for x, y in paths[piece['id']]]
        ImageDraw.Draw(mask).polygon(vertices, fill=255)
        overlap = ImageChops.multiply(mask, covered)
        overlaps += overlap.histogram()[255]
        owned = ImageChops.subtract(mask, covered)
        covered = ImageChops.lighter(covered, mask)
        box = owned.getbbox()
        if box is None:
            raise ValueError('Empty native piece mask')
        tile = image.crop(box)
        tile.putalpha(owned.crop(box))
        name = piece['id'] + '.png'
        tile.save(target / 'pieces' / name)
        # Reopen the actual exported PNG, so proof covers exported files too.
        with Image.open(target / 'pieces' / name) as exported:
            rebuilt.paste(exported, box[:2], exported.getchannel('A'))
        records.append({'id': piece['id'], 'file': 'pieces/' + name, 'sourceBoxLTRB': list(box),
                        'sha256': sha(target / 'pieces' / name)})
    missing = covered.histogram()[0]
    if missing:
        raise ValueError(f'Native outline masks left {missing} source pixels uncovered')
    difference = ImageChops.difference(image, rebuilt)
    maximum = max(high for low, high in difference.getextrema())
    if maximum != 0:
        raise ValueError(f'Exported pieces do not reconstruct the source: {maximum}')
    rebuilt.save(target / 'reconstructed.png')
    difference.save(target / 'difference.png')
    return {'maxChannelError': maximum, 'uncoveredPixels': missing, 'sharedBoundaryPixels': overlaps,
            'boundaryOwnership': 'first row-major native polygon owns shared raster boundary pixels',
            'vertexQuantizationPixels': 0.001,
            'pieceFiles': records}


def cut_identity(puzzle, size, paths):
    # Save identity binds geometry, never wording, paths, timestamps or review status.
    return {'profile': PROFILE, 'vertexQuantizationPixels': 0.001, 'imageSize': list(size), 'rows': puzzle['rows'], 'cols': puzzle['cols'],
            'pieces': [{'id': p['id'], 'row': p['row'], 'col': p['col'], 'edges': p['edges']}
                       for p in puzzle['pieces']], 'nativePaths': paths}


def review_forms(entry, target, geometry):
    raw, puzzle = entry['raw'], entry['puzzle']
    denominator = 16 * len(raw['trayOrder'])
    (target / 'grids').mkdir()
    with Image.open(entry['image']) as image:
        for piece in puzzle['pieces']:
            if piece['id'] in puzzle['preset']:
                continue
            x, y = piece['col'], piece['row']
            box = (round(x * image.width / raw['cols']), round(y * image.height / raw['rows']),
                   round((x+1) * image.width / raw['cols']), round((y+1) * image.height / raw['rows']))
            tile = image.crop(box).convert('RGB')
            draw = ImageDraw.Draw(tile)
            for n in range(1, 4):
                xx, yy = round(n * tile.width / 4), round(n * tile.height / 4)
                draw.line([(xx, 0), (xx, tile.height-1)], fill='white', width=3)
                draw.line([(xx, 0), (xx, tile.height-1)], fill='black', width=1)
                draw.line([(0, yy), (tile.width-1, yy)], fill='white', width=3)
                draw.line([(0, yy), (tile.width-1, yy)], fill='black', width=1)
            for r in range(4):
                for c in range(4):
                    at = (round(c*tile.width/4)+3, round(r*tile.height/4)+3)
                    draw.rectangle([at, (at[0]+25, at[1]+13)], fill='white')
                    draw.text(at, f'{r+1},{c+1}', fill='black')
            tile.save(target / 'grids' / (piece['id'] + '.png'))
    base = {'status': 'not-run', 'imageSha256': entry['imageSha256'], 'cutSha256': entry['cutSha256'],
            'view': [320, 568], 'pieceUnit': geometry['pieceUnit'], 'slots': geometry['slots'],
            'targetPercentMax': raw['suLimits'], 'denominator': denominator,
            'rule': 'Each hit needs more than half of a 4x4 sample. S/U may overlap. Presets excluded.',
            'comparison': 'Use unrounded hitCount/denominator*100; reconcile >5 percentage points or key confusion.',
            'reviewer': '', 'brightness': '', 'pieces': [{'id': p, 'S': None, 'U': None,
                'sampleIds': [f'{r+1},{c+1}' for r in range(4) for c in range(4)],
                'confusionEvidence': '', 'lowInformationEvidence': ''} for p in puzzle['trayOrder']]}
    for reviewer in ('a', 'b'):
        write_json(target / f'su-reviewer-{reviewer}.json', base)
    mapping = [{'page': i+1, 'slots': page['ids']} for i, page in enumerate(entry['pages'])]
    write_json(target / 'facilitator-only.json', {'blindPages': mapping,
        'allPiecesIncludingPresets': True, 'reviews': [{'reviewer': reviewer, 'status': 'not-run',
        'pieces': [{'id': p['id'], 'locationAnswer': None, 'visibleCue': '', 'excludedPlausibleWrongSlot': '',
                    'blindInsertionOnly': None, 'seconds': None, 'verdict': None} for p in puzzle['pieces']]}
        for reviewer in ('a', 'b')], 'veto': 'Any individual piece requiring blind trial placement rejects the puzzle.'})
    lines = [f'# {puzzle["id"]} S/U target sheet — unmeasured', '',
             f'S ≤ {raw["suLimits"]["S"]}%; U ≤ {raw["suLimits"]["U"]}%; denominator = 16 × {len(raw["trayOrder"])} = {denominator}.', '',
             '| Loose piece | 4×4 grid | Reviewer A S/U | Reviewer B S/U |', '| --- | --- | --- | --- |']
    lines += [f'| {p} | [grid](grids/{p}.png) | not-run | not-run |' for p in puzzle['trayOrder']]
    lines += ['', 'S and U are independent human annotations, not automated color statistics.',
              'Resolve >5 percentage-point disagreement and every key confusing piece. Presets do not enter the denominator but must pass the blind test.',
              'The native plates use the actual ChartArt path/UV/rotation and ChartLayout slots; they are review instruments, not full game captures or human approval.']
    (target / 'targets.md').write_text('\n'.join(lines)+'\n')
    plates = ''.join(f'<img width="320" height="568" src="blind/page-{i+1:02}.png" alt="unlabelled blind plate">' for i in range(len(mapping)))
    (target / 'blind.html').write_text('<!doctype html><meta charset="utf-8"><title>Blind review</title>'
        '<style>body{background:#eee;margin:12px}img{max-width:none;margin:4px;vertical-align:top}</style>'
        '<p>Display at 100%. Full reference is free to open. No piece IDs or answer overlays.</p>'
        '<p><a href="net.png" target="_blank">Open full reference</a></p>'+plates)


def run(batch_path, output_path, godot, legacy_smoke=False, images=None, levels=None):
    entries = load_batch(batch_path, images, levels)
    sources = ([batch_path] if batch_path else []) + [entry[k] for entry in entries for k in ('image', 'staging')]
    output = safe_output(output_path, sources + ([images, levels] if images else []))
    originals = {str(path): sha(path) for path in sources}
    puzzles = convert([entry['raw'] for entry in entries])
    for entry, puzzle in zip(entries, puzzles):
        puzzle['image'] = puzzle['id'].lower() + '.png'
        entry['puzzle'] = puzzle
        w, h = entry['size']
        # Less than one source pixel of aspect error permits ordinary odd-dimension exports.
        aspect_error = abs(w / puzzle['cols'] - h / puzzle['rows'])
        if aspect_error > 1 and not legacy_smoke:
            raise ValueError(f'{puzzle["id"]}: square logical cells require matching image aspect; got {w}x{h}')
        entry['aspectErrorPixels'] = aspect_error
    output.mkdir(parents=True)
    project, identities = stage_renderer(output, entries)
    logs = render(project, godot)
    geometry = json.loads((output / 'native-geometry.json').read_text())
    manifest = {'kind': 'unsigned-chart-art-review-draft', 'approved': False,
                'purpose': 'legacy-pipeline-smoke-only' if legacy_smoke else 'candidate-review-only',
                'artStatus': 'pending-review', 'suMeasured': 'not-run', 'humanPlaytest': 'not-run',
                'wechatCompressedTextures': 'not-run', 'nativeRendererInputs': identities,
                'rendererVersion': subprocess.check_output([godot, '--version'], text=True, timeout=15).strip(),
                'rendererLogs': logs, 'toolInputs': [{'file': str(path.relative_to(ROOT)), 'sha256': sha(path)}
                    for path in (Path(__file__), Path(__file__).with_name('chart_art_review.gd'),
                                 Path(__file__).with_name('chart_schema.mjs'))], 'puzzles': []}
    for entry in entries:
        puzzle = entry['puzzle']
        target = output / puzzle['id']
        native = geometry[puzzle['id']]
        puzzle['imageSha256'] = entry['imageSha256']
        cut = cut_identity(puzzle, entry['size'], native['paths'])
        write_json(target / 'cut-input.json', cut)
        entry['cutSha256'] = sha(target / 'cut-input.json')
        candidate = {**puzzle, 'cutSha256': entry['cutSha256']}
        write_json(target / 'candidate-config.json', candidate)
        with Image.open(entry['image']) as source:
            proof = cut_and_reconstruct(source.convert('RGBA'), puzzle['pieces'], native['paths'], target,
                                        puzzle['cols'], puzzle['rows'])
        review_forms(entry, target, native)
        record = {'id': puzzle['id'], 'sourceStaging': str(entry['staging']), 'sourceImage': str(entry['image']),
                  'stagingSha256': entry['stagingSha256'], 'imageSha256': entry['imageSha256'],
                  'cutSha256': entry['cutSha256'], 'squareCellAspectErrorPixels': entry['aspectErrorPixels'],
                  'sourceMatchesStagingScene': 'not-reviewed', 'approval': 'not-requested',
                  'pixelReconstruction': proof, 'looseGridCount': len(puzzle['trayOrder']),
                  'blindPieceCount': len(puzzle['pieces']), 'blindPageCount': len(entry['pages']),
                  'candidateFile': puzzle['id']+'/candidate-config.json', 'suMeasured': 'not-run', 'humanPlaytest': 'not-run'}
        manifest['puzzles'].append(record)
    if any(sha(path) != digest for path, digest in originals.items()):
        raise RuntimeError('An input changed during the batch; evidence is not consistent')
    manifest['inputsUnchanged'] = True
    write_json(output / 'manifest-draft.json', manifest)
    links = ''.join(f'<li>{html.escape(p["id"])}: <a href="{p["id"]}/blind.html">blind plates</a> | '
                    f'<a href="{p["id"]}/targets.md">S/U targets</a> | '
                    f'<a href="{p["id"]}/reconstructed.png">pixel reconstruction</a></li>' for p in manifest['puzzles'])
    (output / 'index.html').write_text('<!doctype html><meta charset="utf-8"><h1>Unsigned chart review</h1>'
        '<p>Pipeline evidence only. S/U, scene compliance, independent human review and device textures remain unverified.</p><ul>'+links+'</ul>')
    print(json.dumps({'output': str(output), 'puzzles': len(entries), 'maxChannelError': 0,
                      'approval': False, 'purpose': manifest['purpose']}, ensure_ascii=False))
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--batch', type=Path, help='JSON entries: [{staging, image}], relative to batch file')
    parser.add_argument('--images', type=Path, help='Directory containing any nonempty batch of jNN.png files')
    parser.add_argument('--levels', type=Path, help='Directory containing matching staging JSON files')
    parser.add_argument('--out', type=Path, required=True, help='Fresh temporary directory outside the repository')
    parser.add_argument('--godot', default=shutil.which('godot') or 'godot')
    parser.add_argument('--legacy-smoke', action='store_true', help='Explicit old-art plumbing test; allows mismatched cell aspect, never approval')
    args = parser.parse_args()
    try:
        if bool(args.batch) == bool(args.images or args.levels) or bool(args.images) != bool(args.levels):
            raise ValueError('Choose --batch OR both --images and --levels')
        run(args.batch.resolve() if args.batch else None, args.out, args.godot, args.legacy_smoke, args.images, args.levels)
    except (ValueError, OSError, RuntimeError, subprocess.SubprocessError) as error:
        print(f'chart art review failed: {error}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
