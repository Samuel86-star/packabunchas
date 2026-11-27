"""Package native Starport Convoy screenshots, 30 fps recordings and ten-fps contact sheets."""
import argparse
from hashlib import sha256
import json
import math
from pathlib import Path
import shutil
import subprocess

import numpy as np
from PIL import Image, ImageChops, ImageDraw
from package_bridge_capture import contact_sheet


ROOT = Path(__file__).resolve().parents[2]
AUDIO = ROOT / "art/motion/starport-convoy/audio"
SIZES = {320: (640, 1136), 390: (780, 1688)}
DURATIONS = {"a": 2.95, "b": 3.55, "c": 1.45}
STILLS = (
    "c01-opening c02-opening c24-opening c24-rail-preview c24-route-interfaces "
    "c24-erase c24-trial-running c24-single-step c17-budget c01-hint-1 c01-hint-2 "
    "c01-hint-3 c02-trial-running c02-failure c02-find-problem c02-check-approaches "
    "c02-previous-trial c01-menu c01-guide c01-guide-2 c01-guide-3 c01-reduced-result c01-return-signal c01-return-route"
).split()


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def verify_audio():
    manifest = read_json(AUDIO / "manifest.json")
    assets = {Path(row["file"]).stem: row for row in manifest["assets"]}
    expected = {"convoy_" + id for id in ("lay_rail", "erase", "reject", "tick_step", "arrive_one",
                "trial_fail", "signal_green", "couple", "dispatch_whistle", "seal_stamp")}
    if set(assets) != expected or len(manifest["assets"]) != 10:
        raise ValueError("Audio manifest must contain exactly the ten approved convoy cues")
    for name, digest in [(manifest["source"], manifest["sourceSha256"])] + [
            (row["file"], row["sha256"]) for row in assets.values()]:
        if sha256((AUDIO / name).read_bytes()).hexdigest() != digest:
            raise ValueError(f"Source or cue digest mismatch: {name}")
    return {id: row["sha256"] for id, row in assets.items()}


def audit_frame(path, size):
    with Image.open(path) as image:
        if image.size != size:
            raise ValueError(f"{path}: expected native image dimensions {size}, got {image.size}")
        red, green, blue = image.convert("RGB").split()
        minimum = ImageChops.darker(ImageChops.darker(red, green), blue)
        return sum(minimum.histogram()[247:])


def video(source, motion, tier, width):
    duration = DURATIONS[tier]
    key = f"{width}-{tier}"
    directory = source / f"{tier}-frames"
    frames = sorted(directory.glob("*.png"))
    count = math.ceil((duration + .34) * 30)
    if [p.name for p in frames] != [f"{i:05d}.png" for i in range(count)]:
        raise ValueError(f"{directory}: expected complete contiguous sequence of {count} frames")
    cues = read_json(source / f"{tier}-cues.json")
    expected = [("convoy_signal_green", 0.)]
    if tier != "c":
        expected.append(("convoy_couple", .75))
    expected.extend([("convoy_dispatch_whistle", .58 if tier == "c" else 1.50),
                     ("convoy_seal_stamp", {"a": 2.88, "b": 3.48, "c": 1.28}[tier])])
    if len(cues) != len(expected) or not all(c["id"] == id and abs(c["time"] - at) < .00001
                                              for c, (id, at) in zip(cues, expected)):
        raise ValueError(f"{key}: missing, extra or mistimed runtime triggers: {cues}")
    size = SIZES[width]
    counts = [audit_frame(path, size) for path in frames]
    area = size[0] * size[1]
    violations = sum(n * 500 > area for n in counts)
    args = ["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", str(directory / "%05d.png")]
    filters = []
    for i, cue in enumerate(cues, 1):
        args += ["-i", str(AUDIO / (cue["id"] + ".wav"))]
        samples = round(cue["time"] * 48000)
        filters.append(f"[{i}:a]adelay={samples}S:all=1[s{i}]")
    inputs = "".join(f"[s{i}]" for i in range(1, len(cues)+1))
    filters.append(f"{inputs}amix=inputs={len(cues)}:normalize=0,apad,atrim=end_sample={count*1600}[audio]")
    movie = motion / (key + ".mp4")
    subprocess.run(args + ["-filter_complex", ";".join(filters), "-map", "0:v", "-map", "[audio]",
                   "-c:v", "libx264", "-crf", "17", "-pix_fmt", "yuv420p", "-c:a", "aac",
                   "-b:a", "160k", "-movflags", "+faststart", str(movie)], check=True)
    streams = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams",
                                                  "-of", "json", str(movie)]))["streams"]
    v, a = streams
    if (v["codec_name"], v["width"], v["height"], v["avg_frame_rate"], int(v["nb_frames"])) != (
            "h264", *size, "30/1", count) or a["codec_name"] != "aac" or abs(float(a["duration"])-count/30) > .002:
        raise ValueError(f"{movie}: encoded streams disagree with native capture")
    contact_sheet(frames[::3], motion / f"{key}-10fps.png", width, tier)
    write_json(motion / f"{key}-cues.json", cues)
    return dict(frames=count, fps=30, contactSheetFrames=len(frames[::3]), cueCount=len(cues),
                audioDurationSeconds=float(a["duration"]), brightestFrame=frames[counts.index(max(counts))].name,
                nearWhitePixelsMax=max(counts), pixelsPerFrame=area, nearWhitePercent=100*max(counts)/area,
                limitPercent=.2, overLimitFrames=violations)


def grid_evidence(source, width, opened):
    """Locate actual brass/slate transitions and six painted internal gridlines on each axis."""
    x, y, w, h = opened["grid"]
    cell = 44 if width == 320 else 48
    rim = 4 if width == 320 else 7
    left = 2 if width == 320 else 20
    well = opened["well"]
    if (opened["cell"], opened["rim"], w, h, well) != (
            cell, rim, 7*cell, 7*cell, [left, y-rim, w+2*rim, h+2*rim]):
        raise ValueError(f"{width}: seven-column grid/frame geometry {opened['grid']}, {well}")
    with Image.open(source / "c24-opening.png") as im:
        rgb = np.asarray(im.convert("RGB"), dtype=np.int16)
    # C24's first row and fourth column are clear in the authored opening board.
    row_band = (round(2*(y+.30*cell)), round(2*(y+.70*cell)))
    col_band = (round(2*(x+3.30*cell)), round(2*(x+3.70*cell)))

    def axis(profile, begin, well_begin):
        # Exact flat exterior border pigment, independent of neighboring background.
        border = np.max(np.abs(profile-[82,57,31]), axis=1) < 3
        def border_edge(approx, first):
            lo = max(0, int(approx)-3)
            points = np.flatnonzero(border[lo:int(approx)+4]) + lo
            if not len(points):
                raise ValueError(f"{width}: could not locate brass outline near native px {approx}")
            return int(points[0] if first else points[-1]+1)
        outer = [border_edge(well_begin*2, True), border_edge((well_begin+7*cell+2*rim)*2, False)]
        # The interior green rises decisively above red on the sandstone-to-slate transition.
        slate = profile[:,1] - profile[:,0] > 6
        interior = np.flatnonzero(slate[outer[0]:outer[1]]) + outer[0]
        if not len(interior):
            raise ValueError(f"{width}: no visible slate inside frame")
        edges = [float(interior[0])]
        for i in range(1, 7):
            at = round((begin+i*cell)*2)
            segment = profile[at-5:at+5, 1]
            baseline = (segment[0]+segment[-1])*.5
            band = np.flatnonzero(segment > baseline + 13)
            if not 1 <= len(band) <= 4 or max(band)-min(band)+1 != len(band):
                raise ValueError(f"{width}: undetectable gridline near {at} native px: {segment}")
            edges.append(float(at-5 + (band[0]+band[-1]+1)*.5))
        edges.append(float(interior[-1]+1))
        widths = [round(float(a), 3) for a in np.diff(edges)/2]
        rims = [(edges[0]-outer[0])/2, (outer[1]-edges[-1])/2]
        # A half physical stroke can straddle the brass/slate seam; allow one physical pixel.
        if any(abs(a-cell) > .5 for a in widths) or any(abs(a-rim) > .5 for a in rims):
            raise ValueError(f"{width}: visible cell geometry {widths}, visible rims {rims}")
        return {"brassExteriorNative": outer, "gridBoundariesNative": edges,
                "visibleCellSpansLogical": widths, "visibleRimsLogical": rims}

    horizontal = axis(np.median(rgb[row_band[0]:row_band[1]], axis=0), x, well[0])
    vertical = axis(np.median(rgb[:,col_band[0]:col_band[1]], axis=1), y, well[1])
    def logical_rect(key):
        xs, ys = horizontal[key], vertical[key]
        return [xs[0]/2, ys[0]/2, (xs[-1]-xs[0])/2, (ys[-1]-ys[0])/2]
    return {"source": "c24-opening.png", "measuredGridRectLogical": logical_rect("gridBoundariesNative"),
            "measuredFrameRectLogical": logical_rect("brassExteriorNative"), "horizontalScanNativeY": row_band, "verticalScanNativeX": col_band,
            "expectedCellLogical": cell, "toleranceLogical": .5, "horizontal": horizontal, "vertical": vertical}


def ceremony_evidence(source, width, tier, measures):
    timing = measures[tier+"-ceremony"]
    times = timing["stillTimes"]
    for name in times:
        if not (source / f"{tier}-{name}.png").is_file():
            raise ValueError(f"{tier}: missing event screenshot {name}")
    if not (timing["paperSettledBeforeSeal"] >= .119999
            and abs(timing["sealFirstAt"] - timing["paperRestAt"] - timing["paperSettledBeforeSeal"]) < .00001
            and 0 < timing["sealContactAt"] - timing["sealFirstAt"] <= .100001
            and 0 < timing["sheenPeakAlpha"] <= .35):
        raise ValueError(f"{width}-{tier} ceremony ordering or localized sheen out of bounds: {timing}")
    left, top, w, h = measures[tier+"-stamp-settled"]["receipt"]
    # Compare covered interior paper pixels just before appearance and on the first visible seal.
    # The mark starts above, at the upper right. The lower-left paper remains separately testable.
    def roi(name, box):
        with Image.open(source / f"{tier}-{name}.png") as image:
            return np.asarray(image.convert("RGB").crop(tuple(round(2*v) for v in box)), dtype=np.int16)
    paper = (left+.14*w, top+.34*h, left+.48*w, top+.74*h)
    mark = (left+w*.65, max(0,top-h*.70), left+w, top+h*.55)
    stable = np.abs(roi("paper-rest",paper) - roi("seal-before",paper)).max(axis=2)
    first = np.abs(roi("seal-first",mark) - roi("seal-before",mark)).max(axis=2)
    stable_changed = int((stable > 8).sum())
    seal_changed = int((first > 24).sum())
    if stable_changed > .01*stable.size or seal_changed < 100:
        raise ValueError(f"{width}-{tier}: paper hold / seal appearance pixel comparison {stable_changed}/{stable.size}, {seal_changed}")
    bx, by, bw, bh = measures[tier+"-stamp-settled"]["returnButton"]
    button = (bx+8, by+8, bx+bw-8, by+bh-8)
    gain = roi("return-sheen",button) - roi("stamp-settled",button)
    # A skinny diagonal can cross most columns while affecting very few interior pixels.
    warm = (gain[:,:,0] > 10) & (gain[:,:,0] > gain[:,:,2])
    if warm.mean() < .12:
        raise ValueError(f"{width}-{tier}: broad warm sweep missing from button interior ({warm.mean():.3%})")
    return dict(timing, warmSheenInteriorPixels=int(warm.sum()), buttonInteriorPixels=int(warm.size),
                buttonComparedLogical=button, paperInteriorChangedPixels=stable_changed, paperInteriorPixels=stable.size,
                sealFirstChangedPixels=seal_changed, paperComparedLogical=paper, sealComparedLogical=mark)


def pixel_review(source, shots, width, measures, geometry):
    opened = measures["c24-opening"]
    x, y, _, _ = opened["grid"]
    size = opened["cell"]
    def cells(col, row, w=1, h=1):
        return [x+col*size, y+row*size, w*size, h*size]
    # C24's authored 7x7 board and first witness in demo/starport-convoy/levels.js.
    first, last = opened["tools"][0], opened["tools"][-1]
    entries = [
        ("Goal and budget", "c24-opening", opened["goal"]),
        ("Driving instructions plaque", "c24-opening", opened["guide"] if width == 320 else opened["plaque"]),
        ("Three visible cart badges / B", "c24-opening", cells(1, 1)),
        ("C", "c24-opening", cells(6, 1)), ("A", "c24-opening", cells(1, 5)),
        ("M / north and south in, east out", "c24-route-interfaces", cells(1, 3)),
        ("N / north and east in, south out", "c24-route-interfaces", cells(4, 4)),
        ("Equal-arc-length sleepers / two connected rail corners", "c24-route-interfaces", cells(0, 4, 2, 2)),
        ("Rail / erase / undo / hint", "c24-opening", [
            first[0], first[1], last[0]+last[2]-first[0], first[3]]),
        ("Exit plate at the lower edge", "c24-opening", cells(4, 6)),
        ("Return button / localized warm sweep peak", "a-return-sheen", measures["a-stamp-settled"]["returnButton"]),
        ("Receipt and dispatch seal", "a-stamp-settled", measures["a-stamp-settled"]["receipt"]),
    ]
    tiles = []
    for label, state, rect in entries:
        left, top, w, h = rect
        box = tuple(round(2*i) for i in (left, top, left+w, top+h))
        with Image.open(source / (state+".png")) as frame:
            if box[0] < 0 or box[1] < 0 or box[2] > frame.width or box[3] > frame.height:
                raise ValueError(f"{state} crop outside native frame: {box}")
            tiles.append((label, frame.crop(box).convert("RGB")))
    # Keep dimensions and pixels intact. Compare an outer empty cell and an inner empty cell
    # horizontally, then compare the upper and lower empty cells against the same middle cell.
    for title, axis, coords in [
            ("Left / interior / right", "horizontal", [(0,0),(3,0),(6,0)]),
            ("Top / interior / bottom", "vertical", [(3,0),(3,3),(3,6)])]:
        spans = geometry[axis]["visibleCellSpansLogical"]
        margin = min(opened["rim"], x, y)
        piece_size = round(2*(size+2*margin))
        comparison = Image.new("RGB", (3*piece_size+12, piece_size), "#28221e")
        with Image.open(source / "c24-opening.png") as frame:
            for i, (col, row) in enumerate(coords):
                cx, cy, cw, ch = cells(col, row)
                piece = frame.crop(tuple(round(2*v) for v in (cx-margin, cy-margin, cx+cw+margin, cy+ch+margin)))
                comparison.paste(piece, (i*(piece.width+6),0))
        tiles.insert(0, (f"{title}  {spans[0]:g} / {spans[3]:g} / {spans[6]:g} logical px", comparison))
    sheet = Image.new("RGB", (24+max(tile.width for _, tile in tiles),
                      12+sum(35+tile.height for _, tile in tiles)), "#28221e")
    draw = ImageDraw.Draw(sheet)
    pos = 12
    for label, tile in tiles:
        draw.text((12, pos), f"{width} @2x  /  {label}", fill="#eadbc2")
        sheet.paste(tile, (12, pos+20))
        pos += tile.height+35
    sheet.save(shots / f"{width}-pixel-review.png")
    return [{"label": label, "state": state, "logicalRect": rect} for label, state, rect in entries]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ("raw320", "raw390", "output"):
        parser.add_argument(arg, type=Path)
    opts = parser.parse_args()
    shots, motion = (opts.output / name for name in ("screenshots", "motion"))
    for path in (shots, motion):
        path.mkdir(parents=True, exist_ok=True)
    report = {"audioSha256": verify_audio(), "screens": {}, "clips": {}}
    for width, source, tiers in [(320, opts.raw320, "a"), (390, opts.raw390, "abc")]:
        required = set(STILLS)
        for tier in tiers:
            required.update(tier+"-"+event for event in ("stamp-settled", "paper-rest", "seal-before", "seal-first",
                                                         "seal-contact", "return-sheen", "wave-early", "wave-late", "receding"))
            if tier == "b":
                required.update(["b-sky-lights", "b-sky-train"])
            required.update(f"{tier}-key-{i:02d}" for i in range(1, 7 if tier == "c" else 8))
        paths = sorted(source.glob("*.png"))
        missing = required - {p.stem for p in paths}
        if missing:
            raise ValueError(f"{width}: missing screenshots {sorted(missing)}")
        for p in paths:
            with Image.open(p) as im:
                if im.size != SIZES[width]:
                    raise ValueError(f"{p}: incorrect native dimensions")
            shutil.copyfile(p, shots / f"{width}-{p.name}")
        measures = read_json(source / "measurements.json")
        geometry = grid_evidence(source, width, measures["c24-opening"])
        report["screens"][width] = {"nativeDimensions": SIZES[width], "stillCount": len(paths),
                                    "layout": measures, "visibleC24": geometry,
                                    "nativeCrops": pixel_review(source, shots, width, measures, geometry)}
        for tier in tiers:
            timing = ceremony_evidence(source, width, tier, measures)
            report["clips"][f"{width}-{tier}"] = dict(video(source, motion, tier, width), ceremony=timing)
    clips = report["clips"].values()
    report["overexposure"] = dict(limitPercent=.2, rgbChannelsAtLeast=247,
        framesChecked=sum(c["frames"] for c in clips), overLimitFrames=sum(c["overLimitFrames"] for c in clips),
        maxPercent=max(c["nearWhitePercent"] for c in clips))
    write_json(opts.output / "measurements.json", report)
    if report["overexposure"]["overLimitFrames"]:
        raise SystemExit(f"Near-white area exceeds 0.2%: {report['overexposure']}")


if __name__ == "__main__":
    main()
