#!/usr/bin/env python3
"""Rebuild the two-size selected-piece detail with the existing low-fi renderer."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.dont_write_bytecode = True
from star_chart_board_draft import (  # noqa: E402
    DraftRenderer, EXPORTER, SHEET_BG, SHEET_INK, SHEET_MUTED,
    Image, ImageDraw, bottom, build_layout, draw_text, rect,
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "docs/game-design/gameplay/star-chart-puzzle/planning/piece-controls/rotate-above-lowfi.png")
    output = parser.parse_args().output
    data = json.loads(subprocess.check_output(["node", str(EXPORTER)], cwd=ROOT, timeout=30))
    renderer = DraftRenderer(data)
    state = data["states"]["j07-selected"]
    puzzle = data["puzzles"][state["puzzle"]]
    panels = []
    for width, height in ((320, 568), (390, 844)):
        layout = build_layout(puzzle, width, height)
        image = renderer.make_desk_bg(width, height, layout["safe_bottom"])
        renderer.draw_tray(image, state, puzzle, layout, show_touch_guides=True)
        top = int(layout["plaque"][1]) - 6
        end = int(bottom(layout["tray"])) + 4
        assert top <= min(touch[1] for touch in layout["rot_touches"])
        assert end >= bottom(layout["note_box"])
        panels.append(image.crop((0, top, width, end)))

    margin, gap, panel_y = 18, 20, 82
    width = margin * 2 + 320 + gap + 390
    height = panel_y + max(panel.height for panel in panels) + 44
    sheet = Image.new("RGB", (width, height), SHEET_BG)
    draw = ImageDraw.Draw(sheet)
    draw_text(draw, "拼合星图 · 选中片正上方旋钮", rect(margin, 10, width - 36, 24), 17, fill=SHEET_INK, bold=True, align="left")
    draw_text(draw, "点选后显钮 · 再点片或点钮顺转 90° · 连转锚点不跳 · 拖起收钮", rect(margin, 36, width - 36, 18), 12, fill=SHEET_MUTED, align="left")
    for x, panel, label in zip((margin, margin + 320 + gap), panels, ("320 × 568 · 钮径 28 px", "390 × 844 · 钮径 32 px")):
        draw_text(draw, label, rect(x, 60, panel.width, 18), 12, fill=SHEET_INK, align="left")
        sheet.paste(panel, (x, panel_y))
    draw_text(draw, "虚线为触区：旋钮 44×44 px，与抓片区净距 8 px。J07 旧设计夹具，仅示布局。", rect(margin, height - 30, width - 36, 20), 12, fill=SHEET_MUTED, align="left")
    output.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(output, optimize=True)
    print(f"Wrote {output} ({width}x{height}); both source layouts passed tray assertions")


if __name__ == "__main__":
    main()
