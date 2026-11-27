"""Package native 2× bridge frames and Godot SFX trigger log."""
import argparse
import json
import shutil
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
AUDIO = ROOT / "art/motion/bridge-workshop/audio"
WIDTHS = {320: (320,568),390: (390,844)}


def command(args):
    subprocess.run(args, check=True)


def contact_sheet(frames, output, width, level):
    w, h = WIDTHS[width]
    columns = 6
    padding, captions = 10, 24
    rows = (len(frames)+columns-1)//columns
    sheet = Image.new("RGB",(columns*(w+padding)+padding,rows*(h+captions+padding)+padding),"#231e19")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=13)
    for index, frame in enumerate(frames):
        x = padding + (index % columns)*(w+padding)
        y = padding + (index // columns)*(h+captions+padding)
        with Image.open(frame) as image:
            tile = image.convert("RGB").resize((w,h),Image.Resampling.LANCZOS)
        draw.text((x+2,y+4),f"{width} / {level.upper()} / {index/10:04.1f} s",font=font,fill="#f5deb6")
        sheet.paste(tile,(x,y+captions))
    sheet.save(output,optimize=True)


def clip(source, target, level, width):
    frames = sorted((source / f"{level}-frames").glob("*.png"))
    if not frames:
        raise ValueError(f"{source} is missing the {level} recording")
    cues = json.loads((source / f"{level}-cues.json").read_text())
    if not {"bridge_truck_go","bridge_skiff_go","bridge_cross_climax","bridge_seal_stamp"} <= {cue["id"] for cue in cues}:
        raise ValueError(f"Missing Godot SFX triggers in {level}: {cues}")
    args = ["ffmpeg","-y","-hide_banner","-loglevel","error","-framerate","30",
            "-i",str(source / f"{level}-frames/%05d.png")]
    filters = []
    mixes = []
    for index, cue in enumerate(cues,1):
        name = f"a{index}"
        args += ["-i",str(AUDIO / (cue["id"] + ".wav"))]
        delay = round(cue["time"]*1000)
        filters.append(f"[{index}:a]adelay={delay}:all=1[{name}]")
        mixes.append(f"[{name}]")
    filters.append("".join(mixes)+f"amix=inputs={len(mixes)}:normalize=0,apad[a]")
    command(args + ["-filter_complex",";".join(filters),"-map","0:v","-map","[a]","-shortest",
                    "-c:v","libx264","-crf","17","-pix_fmt","yuv420p","-c:a","aac","-b:a","160k",
                    "-movflags","+faststart",str(target / f"{width}-{level}.mp4")])
    (target / f"{width}-{level}-cues.json").write_text(json.dumps(cues,indent=2)+"\n")
    contact_sheet(frames[::3],target / f"{width}-{level}-10fps.png",width,level)
    brightest = (0.0,"")
    for frame in frames:
        with Image.open(frame) as image:
            rgb = np.asarray(image.convert("RGB"))
        portion = float(np.all(rgb >= 247,axis=2).mean())
        brightest = max(brightest,(portion,frame.name))
    return {"frames":len(frames),"fps":30,"contactSheetFrames":len(frames[::3]),
            "brightestFrame":brightest[1],"nearWhitePercent":brightest[0]*100,"limitPercent":0.2}


def conflict_details(shots, width):
    box = (91,290,565,621) if width == 320 else (160,408,678,925)
    for angle in (0,90,180,270):
        stem = f"{width}-b04-conflict-{angle:03d}"
        with Image.open(shots / (stem + ".png")) as full:
            full.crop(box).save(shots / (stem + "-detail.png"),optimize=True)


def refinement_details(shots, width):
    """Paste unscaled 2× pixels so a review can inspect the actual contours."""
    crops = (
        [
            ("Observation", "b04-opening", (63,96,258,151)),
            ("Projected route markers", "b01-first-teaching", (26,149,294,289)),
            ("Landing pair", "b04-drop-upper", (89,290,232,331)),
            ("Single-line feedback", "b01-first-teaching", (10,340,310,381)),
            ("Step 3 and close", "b01-hint-3", (10,340,310,389)),
            ("Riveted plaque", "b04-straighten", (80,385,239,425)),
            ("Selected tray / straighten", "b04-straighten", (11,396,309,475)),
            ("Deselected tray", "b04-deselected", (11,396,309,470)),
            ("Two slots / drag return", "b04-conflict-090", (11,396,309,470)),
            ("Tool labels and icons", "b04-rotate", (10,479,310,538)),
            ("East arrow and cast shadow", "b01-first-teaching", (72,164,295,292)),
        ] if width == 320 else [
            ("Observation", "b04-opening", (86,146,304,219)),
            ("Projected route markers", "b01-first-teaching", (40,218,350,470)),
            ("Landing pair", "b04-drop-upper", (119,480,272,527)),
            ("Single-line feedback", "b01-first-teaching", (18,547,372,598)),
            ("Step 3 and close", "b01-hint-3", (18,547,372,607)),
            ("Riveted plaque", "b04-straighten", (107,605,284,649)),
            ("Selected tray / straighten", "b04-straighten", (19,614,371,755)),
            ("Deselected tray", "b04-deselected", (19,614,371,741)),
            ("Two slots / drag return", "b04-conflict-090", (19,614,371,741)),
            ("Tool labels and icons", "b04-rotate", (18,752,372,818)),
            ("East arrow and cast shadow", "b01-first-teaching", (54,244,336,459)),
        ]
    )
    entries = []
    for label, state, bounds in crops:
        with Image.open(shots / f"{width}-{state}.png") as frame:
            entries.append((label, frame.crop(tuple(x*2 for x in bounds)).convert("RGB")))
    gap, title = 14, 25
    size = (max(image.width for _, image in entries)+gap*2,
            gap+sum(image.height+title+gap for _, image in entries))
    sheet = Image.new("RGB",size,"#231f1a")
    painter = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=16)
    at = gap
    for label, image in entries:
        painter.text((gap,at),f"{width} @2x  /  {label}",font=font,fill="#eed7ad")
        sheet.paste(image,(gap,at+title))
        at += image.height+title+gap
    sheet.save(shots / f"{width}-pixel-review.png",optimize=True)


def ink_bounds(frame, zone, mask):
    x0, y0, x1, y1 = (coordinate*2 for coordinate in zone)
    r, g, b = frame[y0:y1,x0:x1].astype(np.int16).transpose(2,0,1)
    y, x = np.nonzero(mask(r,g,b))
    return [(x0+x.min())/2, (y0+y.min())/2, (x0+x.max()+1)/2, (y0+y.max()+1)/2]


def refinement_measurements(source, width):
    compact = width == 320
    margin = 12 if compact else 20
    spans = [(55,90),(165,300),(351,365),(408,455),(490,527)] if compact else [
        (90,130),(244,496),(561,583),(641,720),(768,804)]
    with Image.open(source / "alignment-mask.png") as image:
        alpha = np.asarray(image.getchannel("A"))
    edges = []
    for y0, y1 in spans:
        _, x = np.nonzero(alpha[2*y0:2*y1] >= 166)
        edges.append([x.min()/2,(x.max()+1)/2])
    if any(pair != [margin,width-margin] for pair in edges):
        raise ValueError(f"{width}: five visible side edges drifted: {edges}")

    with Image.open(source / "b01-first-teaching.png") as image:
        frame = np.asarray(image.convert("RGB"))
    light = lambda r, g, b: (r>138)&(g>148)&(b>111)
    left_x, right_x, label_y = (106,214,140) if compact else (126,264,207)
    labels = [ink_bounds(frame,(x-15,label_y-7,x+16,label_y+8),light)
              for x in (left_x,width//2,right_x)]
    ear_left, ear_right = (79.5,240.5) if compact else (99.5,290.5)
    thumb_bottom = 129 if compact else 196.5
    rail_gap = min(box[1] for box in labels)-thumb_bottom
    ear_gaps = [labels[0][0]-ear_left,ear_right-labels[-1][2]]
    if rail_gap < 4 or min(ear_gaps) < 10:
        raise ValueError(f"{width}: observation clearance: {rail_gap}, {ear_gaps}")

    landing_y = 308 if compact else 503
    landing_x = [153,205] if compact else [188,244]
    landing_error = []
    for active, state in enumerate(("b04-opening","b04-drop-upper")):
        with Image.open(source / f"{state}.png") as image:
            frame = np.asarray(image.convert("RGB"))
        for index, x in enumerate(landing_x):
            mask = ((lambda r,g,b: (r>175)&(g>155)&(b>118)) if index == active
                    else (lambda r,g,b: (r<145)&(g<112)&(b<88)))
            left, top, right, bottom = ink_bounds(frame,(x-12,landing_y-10,x+12,landing_y+10),mask)
            landing_error.append([abs((left+right)/2-x),abs((top+bottom)/2-landing_y)])
    if max(max(pair) for pair in landing_error) > 0.25:
        raise ValueError(f"{width}: landing glyph center exceeds 0.25 logical px: {landing_error}")
    return {"exteriorEdgesByRow":edges,"observationThumbGap":rail_gap,
            "observationSideGaps":ear_gaps,"landingInkCenterError":landing_error}


def main():
    parser = argparse.ArgumentParser(__doc__)
    parser.add_argument("small",type=Path)
    parser.add_argument("large",type=Path)
    parser.add_argument("output",type=Path)
    opts = parser.parse_args()
    shots = opts.output / "screenshots"
    movies = opts.output / "motion"
    shots.mkdir(parents=True,exist_ok=True)
    movies.mkdir(parents=True,exist_ok=True)
    checks = {}
    for width,source in ((320,opts.small),(390,opts.large)):
        checks[f"{width}-pixel-review"] = refinement_measurements(source,width)
        for path in source.glob("*.png"):
            if path.name == "alignment-mask.png":
                continue
            with Image.open(path) as image:
                if image.size != tuple(2*v for v in WIDTHS[width]):
                    raise ValueError(f"Unexpected 2× screenshot size: {path} {image.size}")
            shutil.copy2(path,shots / f"{width}-{path.name}")
        with Image.open(source / "b04-straighten.png") as image:
            real = image.convert("RGB")
        bounds = ((22,98,618,193),(32,775,608,950)) if width == 320 else ((39,158,741,291),(44,1211,736,1498))
        for label,box in zip(("goal-detail","tray-detail"),bounds):
            real.crop(box).save(shots / f"{width}-{label}.png",optimize=True)
        with Image.open(source / "b04-opening.png") as opening:
            rgb = np.asarray(opening.convert("RGB"))
        zones = ((122,108,430,180),(495,108,594,180)) if width == 320 else ((164,178,525,267),(592,178,718,267))
        centers = []
        for left,top,right,bottom in zones:
            ys = np.nonzero(np.max(rgb[top:bottom,left:right],axis=2)<113)[0]
            centers.append((top+(float(ys.min())+float(ys.max()))/2)/2)
        checks[f"{width}-goal-ink"] = {
            "leftCenterY":centers[0],"rightCenterY":centers[1],
            "differenceLogicalPx":abs(centers[0]-centers[1]),"limitLogicalPx":0.25,
        }
        conflict_details(shots,width)
        refinement_details(shots,width)
        for level in ("b01","b04"):
            checks[f"{width}-{level}"] = clip(source,movies,level,width)
    (opts.output / "measurements.json").write_text(json.dumps(checks,indent=2)+"\n")


if __name__ == "__main__":
    main()
