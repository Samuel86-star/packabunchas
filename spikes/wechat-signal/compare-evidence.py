#!/usr/bin/env python3
"""Compose the S01 4/7 evidence sheets: runtime capture, approved frame, board.png craft reference.

Usage: python3 spikes/wechat-signal/compare-evidence.py <capture-dir> <out-dir>
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
APPROVED = {
    320: 'docs/game-design/gameplay/star-letter-weaving/ui-art/s01-target/normal-320x568-2x.png',
    390: 'docs/game-design/gameplay/star-letter-weaving/ui-art/s01-target/normal-390x844-2x.png',
}
BOARD = 'docs/game-design/gameplay/star-letter-weaving/ui-art/board.png'
RUNTIME = {320: 's01-ordinary-safe34-4of7.png', 390: 's01-4of7-390x844.png'}
# Local comparison boxes: runtime/approved pixels, then the board.png master box.
REGIONS = {
    320: [
        ('目标纸签 已接入 4 / 7', (228, 48, 92, 50), (600, 150, 220, 150)),
        ('纸面卡缘 A 卡压边与接触阴影', (138, 108, 46, 54), (430, 380, 110, 130)),
        ('A/B 铜夹', (138, 154, 46, 34), (375, 578, 120, 52)),
        ('托盘 铭牌／四角铆钉／候选槽位', (0, 350, 320, 96), (40, 1080, 780, 244)),
        ('底栏 图文／端帽／安全区', (0, 438, 320, 100), (40, 1360, 780, 452)),
    ],
    390: [
        ('目标纸签 已接入 4 / 7', (295, 68, 95, 82), (600, 150, 220, 150)),
        ('纸面卡缘 A 卡压边与接触阴影', (160, 160, 70, 96), (430, 380, 160, 190)),
        ('A/B 铜夹', (160, 225, 70, 56), (375, 578, 175, 76)),
        ('托盘 铭牌／四角铆钉／候选槽位', (0, 522, 390, 155), (40, 1080, 950, 296)),
        ('底栏 图文／端帽／安全区', (0, 675, 390, 135), (40, 1360, 950, 520)),
    ],
}
PAGES = ['运行图（原尺寸像素）', '同尺寸认可稿', 'board.png 工艺参考（等比缩放）']
BACKGROUND = '#efe4cd'


def font(size):
    for path in ('/System/Library/Fonts/PingFang.ttc', '/System/Library/Fonts/STHeiti Light.ttc'):
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def fit_height(image, height):
    if image.height == height:
        return image
    return image.resize((max(1, round(image.width * height / image.height)), height), Image.LANCZOS)


def box_of(rect):
    x, y, w, h = rect
    return (x, y, x + w, y + h)


def crop_inside(image, rect):
    x0, y0, x1, y1 = box_of(rect)
    return image.crop((max(0, x0), max(0, y0), min(image.width, x1), min(image.height, y1)))


def mark_safety(image):
    marked = image.copy()
    draw = ImageDraw.Draw(marked)
    draw.line([(20, 534), (marked.width - 20, 534)], fill='#a4513f', width=1)
    draw.text((24, 538), 'y=534 安全线', fill='#8f4034', font=font(10))
    return marked


def annotate_small_tray(image):
    marked = image.copy()
    draw = ImageDraw.Draw(marked)
    draw.rounded_rectangle([4, 4, marked.width - 4, 25], radius=4, fill='#f4e2bd', outline='#8a5a33')
    draw.text((10, 7), '后续修正：上沿居中铭牌替代旧左上标题', fill='#593c27', font=font(10))
    return marked


def build(size, capture, out):
    runtime = Image.open(os.path.join(capture, RUNTIME[size])).convert('RGB')
    width, height = runtime.width, runtime.height
    approved = fit_height(Image.open(os.path.join(REPO, APPROVED[size])).convert('RGB'), height)
    board = Image.open(os.path.join(REPO, BOARD)).convert('RGB')
    board_page = fit_height(board, height)
    if size == 320:
        runtime = mark_safety(runtime)
        approved = mark_safety(approved)
    pad, head = 16, 34
    title_font, note_font = font(17), font(13)
    rows = []

    page_row = Image.new('RGB', (width * 3 + pad * 4, height + head + 8), BACKGROUND)
    draw = ImageDraw.Draw(page_row)
    for index, (image, name) in enumerate([(runtime, PAGES[0]), (approved, PAGES[1]), (board_page, PAGES[2])]):
        x = pad + index * (width + pad)
        draw.text((x, 4), name, fill='#3b2a18', font=title_font)
        draw.rectangle([x, head, x + image.width - 1, head + image.height - 1], outline='#b6a184')
        page_row.paste(image, (x, head))
    draw.text((pad + 2 * (width + pad), head + height - 26),
              f'board.png {board.width}×{board.height} → {board_page.width}×{board_page.height}（等比 ×{board_page.height / board.height:.3f}）',
              fill='#6b563c', font=note_font)
    rows.append(page_row)

    for name, box, master in REGIONS[size]:
        crops = [runtime.crop(box_of(box)), approved.crop(box_of(box)), fit_height(crop_inside(board, master), box[3])]
        row_height = max(crop.height for crop in crops)
        row = Image.new('RGB', (width * 3 + pad * 4, row_height + head + 24), BACKGROUND)
        draw = ImageDraw.Draw(row)
        draw.text((pad, 4), name, fill='#3b2a18', font=title_font)
        for index, crop in enumerate(crops):
            x = pad + index * (width + pad)
            draw.rectangle([x, head, x + crop.width - 1, head + crop.height - 1], outline='#b6a184')
            row.paste(crop, (x, head))
        draw.text((pad + 2 * (width + pad) + 4, head + box[3] + 2),
                  f'board.png 局部等比 ×{box[3] / master[3]:.2f}', fill='#6b563c', font=note_font)
        rows.append(row)

    sheet = Image.new('RGB', (rows[0].width, sum(row.height for row in rows)), BACKGROUND)
    y = 0
    for row in rows:
        sheet.paste(row, (0, y))
        y += row.height
    path = os.path.join(out, f'comparison-{size}.png')
    sheet.save(path)
    print(path, sheet.size)


def comparison_sheet(path, rows):
    pad, head = 16, 54
    rendered = []
    for title, entries, height in rows:
        images = [(label, fit_height(image, height)) for label, image in entries]
        width = sum(image.width for _, image in images) + pad * (len(images) + 1)
        row = Image.new('RGB', (width, height + head + 8), BACKGROUND)
        draw = ImageDraw.Draw(row)
        draw.text((pad, 4), title, fill='#3b2a18', font=font(16))
        x = pad
        for label, image in images:
            draw.text((x, head - 20), label, fill='#6b563c', font=font(11))
            draw.rectangle([x, head, x + image.width - 1, head + image.height - 1], outline='#b6a184')
            row.paste(image, (x, head))
            x += image.width + pad
        rendered.append(row)
    sheet = Image.new('RGB', (max(row.width for row in rendered), sum(row.height for row in rendered)), BACKGROUND)
    y = 0
    for row in rendered:
        sheet.paste(row, (0, y))
        y += row.height
    sheet.save(path)
    print(path, sheet.size)


def build_fix_sheets(capture, out):
    board = Image.open(os.path.join(REPO, BOARD)).convert('RGB')
    approved_note = fit_height(Image.open(os.path.join(REPO, 'docs/game-design/gameplay/star-letter-weaving/ui-art/s01-target/tutorial-4of7-320x568-2x.png')).convert('RGB'), 568)
    approved_five = fit_height(Image.open(os.path.join(REPO, 'docs/game-design/gameplay/star-letter-weaving/ui-art/s01-target/tutorial-5of7-320x568-2x.png')).convert('RGB'), 568)
    safe = Image.open(os.path.join(capture, 's01-safe34-4of7.png')).convert('RGB')
    five = Image.open(os.path.join(capture, 's01-safe34-5of7.png')).convert('RGB')
    onboard = Image.open(os.path.join(capture, 's01-onboard-4of7.png')).convert('RGB')
    ordinary_zero = Image.open(os.path.join(capture, 's01-4of7.png')).convert('RGB')
    approved_normal = fit_height(Image.open(os.path.join(REPO, APPROVED[320])).convert('RGB'), 568)
    craft_paper = crop_inside(board, (40, 350, 220, 150))
    comparison_sheet(os.path.join(out, 'comparison-note.png'), [
        ('首教 4/7 · 320×568 安全区 34', [('当前运行', mark_safety(safe)), ('同尺寸认可稿', mark_safety(approved_note)), ('board.png 工艺参考', board)], 568),
        ('信签局部 · 标题／计数／关闭键', [('当前运行', safe.crop(box_of((0, 42, 320, 64)))), ('同尺寸认可稿', approved_note.crop(box_of((0, 42, 320, 64)))), ('board.png 暖纸工艺（非同状态）', craft_paper)], 128),
        ('E 已接入 5/7 · 真实拖放', [('当前运行', mark_safety(five)), ('同尺寸认可稿', mark_safety(approved_five)), ('board.png 工艺参考', board)], 568),
        ('首教 4/7 · 320×568 安全区 0 补测', [('当前运行（0 px）', mark_safety(onboard)), ('同尺寸认可稿（34 px）', mark_safety(approved_note)), ('board.png 工艺参考', board)], 568),
    ])
    comparison_sheet(os.path.join(out, 'comparison-320-safe0.png'), [
        ('普通 4/7 · 320×568 安全区 0 补测', [('当前运行（0 px）', mark_safety(ordinary_zero)), ('同尺寸认可稿（34 px）', mark_safety(approved_normal)), ('board.png 工艺参考', board)], 568),
    ])
    mismatch = Image.open(os.path.join(capture, 's01-mismatch-paper.png')).convert('RGB')
    approved_mismatch = Image.open(os.path.join(REPO, 'docs/game-design/gameplay/star-letter-weaving/ui-art/board-and-feedback/frames-2x/feedback-mismatch.png')).convert('RGB')
    comparison_sheet(os.path.join(out, 'comparison-mismatch.png'), [
        ('符号错配 · 移纸后完整运行图', [('当前运行', mismatch), ('认可错配局部（等比）', approved_mismatch), ('board.png 工艺参考', board)], 568),
        ('真实接触格 · 赭红轮廓／×／引线', [('当前运行局部', mismatch.crop(box_of((130, 245, 160, 90)))), ('认可错格局部', approved_mismatch.crop(box_of((250, 220, 480, 140)))), ('board.png 铜夹工艺', crop_inside(board, (375, 578, 120, 52)))], 180),
    ])
    comparison_sheet(os.path.join(out, 'comparison-tray-safe34.png'), [
        ('托盘铭牌与候选 · 320×568 安全区 34', [('当前运行', safe.crop(box_of((0, 345, 320, 105)))), ('同尺寸认可稿', approved_note.crop(box_of((0, 345, 320, 105)))), ('board.png 托盘工艺', crop_inside(board, (40, 1080, 780, 244)))], 210),
    ])
    crop = safe.crop((0, 280, 320, 545))
    scale = 3
    detail = Image.new('RGB', (960, crop.height * scale + 36), BACKGROUND)
    detail.paste(crop.resize((960, crop.height * scale), Image.Resampling.NEAREST), (0, 0))
    draw = ImageDraw.Draw(detail)
    label_font = font(13)
    def point(x, y):
        return (round(x * scale), round((y - 280) * scale))
    def rect(box, color, text, at):
        x, y, w, h = box
        left, top = point(x, y)
        right, bottom = point(x + w, y + h)
        draw.rectangle([left, top, right, bottom], outline=color, width=2)
        draw.text(point(*at), text, fill=color, font=label_font)
    rect((144, 300, 32, 48), '#176b63', 'E 六格 · 32×48', (182, 294))
    rect((136, 372, 48, 11), '#315f77', '进度纸签 · y=372', (190, 370))
    rect((101.5, 358, 117, 14), '#8a5a33', '居中铭牌', (24, 342))
    draw.line([point(20, 355), point(300, 355)], fill='#9a633c', width=2)
    draw.text(point(182, 348), '纸面底边 y=355', fill='#9a633c', font=label_font)
    draw.line([point(20, 534), point(300, 534)], fill='#a4513f', width=2)
    draw.text((20, crop.height * scale + 8), '底部安全线 y=534', fill='#a4513f', font=label_font)
    detail.save(os.path.join(out, 'detail-tutorial-annotated.png'))
    crop.resize((960, crop.height * scale), Image.Resampling.NEAREST).save(os.path.join(out, 'detail-tutorial-320.png'))
    ghost = Image.open(os.path.join(capture, 's01-safe34-legal-ghost.png')).convert('RGB')
    sequence = [
        ('目标六格', safe.crop(box_of((20, 285, 280, 180)))),
        ('拖放中 · 合法虚影', ghost.crop(box_of((20, 285, 280, 180)))),
        ('落下后 · E 已接入', five.crop(box_of((20, 285, 280, 180)))),
    ]
    comparison_sheet(os.path.join(out, 'detail-e-sequence.png'), [('目标六格 → 合法虚影 → E 已接入 · 320×568／34 px', sequence, 360)])



def main():
    capture, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    for size in (320, 390):
        build(size, capture, out)
    build_fix_sheets(capture, out)


if __name__ == '__main__':
    main()
