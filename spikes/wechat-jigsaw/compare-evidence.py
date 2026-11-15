import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = Path('/tmp/star-chart-puzzle-runtime')
APPROVED = ROOT / 'docs/game-design/gameplay/star-chart-puzzle/ui-art/approved'
FONT = ROOT / 'assets/art/journal-source/play/star-chart-puzzle/ui/journal.ttf'

def approved(size, scene):
    suffix = f'{size}x{568 if size == 320 else 844}.png'
    direct = {
        'j04-opening': f'opening/j04-{suffix}', 'j04-undo': f'opening/j04-{suffix}', 'j04-unconfirmed-cold': f'opening/j04-{suffix}', 'j04-confirmed-cold': f'session-and-completion/frames/menu-replay-06-{suffix}',
        'j01-teaching': f'teaching-and-rotation/frames/j01-01-{suffix}',
        'j01-observe': f'teaching-and-rotation/frames/j01-03-{suffix}',
        'j01-relation': f'teaching-and-rotation/frames/j01-04-{suffix}',
        'j01-step-pending': f'teaching-and-rotation/frames/j01-05-{suffix}',
        'j01-step-revealed': f'teaching-and-rotation/frames/j01-06-{suffix}',
        'j07-selected': f'teaching-and-rotation/frames/j07-01-{suffix}',
        'j07-wrong-preview': f'teaching-and-rotation/frames/j07-02-{suffix}',
        'j07-rebound': f'teaching-and-rotation/frames/j07-03-{suffix}',
        'j07-correct-preview': f'teaching-and-rotation/frames/j07-05-{suffix}',
        'j07-placed': f'teaching-and-rotation/frames/j07-06-{suffix}',
        'j04-menu': f'session-and-completion/frames/menu-replay-01-{suffix}',
        'j04-restarted': f'session-and-completion/frames/menu-replay-02-{suffix}',
        'j04-restart-undone': f'session-and-completion/frames/menu-replay-03-{suffix}',
        'j04-write-failed': f'session-and-completion/frames/menu-replay-04-{suffix}',
        'j04-restored-old': f'session-and-completion/frames/menu-replay-05-{suffix}',
        'j04-cold-resume': f'session-and-completion/frames/menu-replay-06-{suffix}',
        'j04-final-preview': f'session-and-completion/frames/completion-02-{suffix}',
        'j04-complete-chart': f'session-and-completion/frames/completion-03-{suffix}',
        'j04-save-pending': f'session-and-completion/frames/completion-04-{suffix}',
        'j04-completion-confirmed': f'session-and-completion/frames/completion-05-{suffix}',
    }
    if scene.startswith('guide-page-'):
        return APPROVED / f'session-and-completion/frames/five-step-guide-0{scene[-1]}-{suffix}'
    if size == 320:
        small = {
            'j21-page-01': 'navigation/j21-capacity-01-320x568.png',
            'j21-page-02': 'navigation/j21-capacity-02-320x568.png',
            'j21-page-07': 'navigation/j21-capacity-03-320x568.png',
            'j04-reference': 'navigation/j04-reference-02-320x568.png',
        }
        if scene in small:
            return APPROVED / small[scene]
    path = direct.get(scene)
    return APPROVED / path if path else None

def font(size):
    return ImageFont.truetype(str(FONT), size)

def compare(runtime, master, destination, adapted=False):
    image = Image.open(runtime).convert('RGB')
    width, height = image.size
    header = 34
    sheet = Image.new('RGB', (width * 2 + 36, height + header + 12), '#efe5cf')
    draw = ImageDraw.Draw(sheet)
    draw.text((12, 7), '当前构建 · 实际运行', fill='#503820', font=font(14))
    sheet.paste(image, (12, header))
    if master and master.exists():
        other = Image.open(master).convert('RGB')
        assert other.size == image.size, (master, other.size, image.size)
        draw.text((width + 24, 7), '同尺寸 · 同状态认可稿', fill='#503820', font=font(14))
        sheet.paste(other, (width + 24, header))
    else:
        draw.text((width + 24, 7), '标准屏适配 · 无独立同尺寸认可整页', fill='#8a5a36', font=font(12))
        draw.rectangle((width + 24, header, width * 2 + 23, header + height - 1), outline='#b9a17c')
    destination.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(destination)

def details(size, scene, runtime, master, destination):
    if not master or not master.exists():
        return []
    boxes = {
        'top': (0, 38, 320, 102) if size == 320 else (0, 62, 390, 138),
        'tray': (0, 390, 320, 478) if size == 320 else (0, 608, 390, 748),
        'tools': (0, 475, 320, 538) if size == 320 else (0, 748, 390, 814),
        'receipt': (0, 399, 320, 533) if size == 320 else (0, 624, 390, 794),
        'receipt-corner': (155, 481, 263, 527) if size == 320 else (195, 737, 315, 785),
        'receipt-bottom': (57, 512, 263, 528) if size == 320 else (75, 774, 315, 788),
        'receipt-paper-corners': (17, 400, 303, 477) if size == 320 else (32, 627, 358, 720),
        'count': (232, 43, 305, 96) if size == 320 else (282, 69, 369, 130),
        'receipt-title': (85, 411, 235, 438) if size == 320 else (105, 638, 285, 674),
        'receipt-copy': (65, 437, 255, 462) if size == 320 else (80, 672, 310, 703),
        'receipt-text': (20, 405, 298, 515) if size == 320 else (35, 632, 353, 785),
    }
    if scene == 'j04-opening':
        names = ['top', 'count', 'tray', 'tools']
    elif scene.startswith('j01'):
        names = ['top', 'tray', 'tools']
    elif scene.startswith('j21'):
        names = ['top', 'tray', 'tools']
    elif scene == 'j04-completion-confirmed':
        names = ['top', 'count', 'receipt', 'receipt-corner', 'receipt-bottom', 'receipt-paper-corners', 'receipt-title', 'receipt-copy', 'receipt-text']
    elif 'completion' in scene or 'pending' in scene or 'complete-chart' in scene:
        names = ['top', 'receipt', 'receipt-corner', 'receipt-text']
    else:
        names = ['top', 'tray', 'tools']
    a, b = Image.open(runtime).convert('RGB'), Image.open(master).convert('RGB')
    outputs = []
    for name in names:
        box = boxes[name]
        crops = [a.crop(box), b.crop(box)]
        w, h = crops[0].size
        sheet = Image.new('RGB', (w * 2 + 24, h + 30), '#efe5cf')
        draw = ImageDraw.Draw(sheet)
        draw.text((8, 5), f'运行原尺寸 · {name}', fill='#503820', font=font(12))
        draw.text((w + 16, 5), f'认可稿原尺寸 · {name}', fill='#503820', font=font(12))
        sheet.paste(crops[0], (8, 26)); sheet.paste(crops[1], (w + 16, 26))
        target = destination / f'{scene}-{name}.png'
        target.parent.mkdir(parents=True, exist_ok=True); sheet.save(target); outputs.append(str(target))
    return outputs

def contact(size, scenes):
    thumbs = []
    for scene in scenes:
        image = Image.open(OUT / f'states/{size}/{scene}.png').convert('RGB')
        image.thumbnail((160, 422), Image.Resampling.LANCZOS)
        thumbs.append((scene, image.copy()))
    columns = 4
    cell_w, cell_h = 172, (440 if size == 320 else 450)
    rows = (len(thumbs) + columns - 1) // columns
    sheet = Image.new('RGB', (columns * cell_w, rows * cell_h), '#e8dcc2')
    draw = ImageDraw.Draw(sheet)
    for index, (scene, image) in enumerate(thumbs):
        x, y = (index % columns) * cell_w, (index // columns) * cell_h
        draw.text((x + 6, y + 4), scene, fill='#503820', font=font(10))
        sheet.paste(image, (x + 6, y + 22))
    target = OUT / f'contacts/runtime-{size}.png'; target.parent.mkdir(parents=True, exist_ok=True); sheet.save(target)

index = []
for size in (320, 390):
    scenes = sorted(path.stem for path in (OUT / f'states/{size}').glob('*.png'))
    contact(size, scenes)
    for scene in scenes:
        runtime = OUT / f'states/{size}/{scene}.png'
        master = approved(size, scene)
        comparison = OUT / f'comparisons/{size}/{scene}.png'
        compare(runtime, master, comparison, not master)
        index.append({'size': size, 'scene': scene, 'runtime': str(runtime), 'approved': str(master) if master else None, 'comparison': str(comparison), 'details': details(size, scene, runtime, master, OUT / f'details/{size}')})
(OUT / 'comparison-index.json').write_text(json.dumps(index, ensure_ascii=False, indent=2), encoding='utf-8')
print(f'{len(index)} comparison rows; contacts and original-size details in {OUT}')
