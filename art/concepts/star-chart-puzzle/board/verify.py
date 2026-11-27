#!/usr/bin/env python3
"""Check the exported assets and two-size static proofs from their recorded inputs."""
import hashlib
import json
import math

import numpy as np
from PIL import Image, ImageFont

from render import (
    BG, CHART, OUT, ROOT, UI, bottom, build_layout, desk_view, fixture_data,
    frame_sprite, piece_path, pixel, right, tray_pagination, viewport_bg, xy,
)


def manifest(directory):
    return json.loads((directory / "manifest.json").read_text())


SIGNED_SOURCES = json.loads((ROOT / "art/source/star-chart-puzzle/signed-sources.json").read_text())


def signed_source(file, checksum):
    recipe = SIGNED_SOURCES["recipes"].get(file)
    if recipe and recipe["sha256"] == checksum:
        return ROOT / recipe["file"]
    return ROOT / SIGNED_SOURCES["paths"].get(file, file)


def verify_records(value, seen):
    if isinstance(value, dict):
        if "sha256" in value and "file" in value:
            path = signed_source(value["file"], value["sha256"])
            assert hashlib.sha256(path.read_bytes()).hexdigest() == value["sha256"], path
            assert path.stat().st_size == value["bytes"], path
            if "pixelSize" in value:
                with Image.open(path) as art:
                    assert list(art.size) == value["pixelSize"], path
                    art.verify()
            seen.add(path)
        for item in value.values():
            verify_records(item, seen)
    elif isinstance(value, list):
        for item in value:
            verify_records(item, seen)


def patch(path, box):
    with Image.open(path) as img:
        return np.array(img.crop(pixel(box))).astype(float)


def luma(path, box):
    return float(np.median(patch(path,box) @ [.2126, .7152, .0722]))


def verify_sums(directory):
    for line in (directory/"SHA256SUMS").read_text().splitlines():
        checksum,relative=line.split("  ",1)
        file = (directory/relative).relative_to(ROOT).as_posix()
        assert hashlib.sha256(signed_source(file, checksum).read_bytes()).hexdigest()==checksum, relative


def verify_lamp(layout, screen):
    native=screen["lamp"]["nativeCapsule"]
    safe_rect=screen["lamp"]["capsuleSafe"]
    assert native[0]-right(safe_rect)>=7
    assert bottom(screen["lamp"]["nominal"])<=layout["goal"][1]
    safe_img,safe_light=viewport_bg(layout,True)
    capsule=pixel(xy(native))
    assert not safe_light.getchannel("A").crop(capsule).getbbox()
    assert safe_img.crop(capsule).tobytes()==desk_view(layout["width"],layout["height"]).crop(capsule).tobytes()
    _,nominal_light=viewport_bg(layout)
    assert not nominal_light.getchannel("A").crop(pixel(xy(layout["board"]))).getbbox()


def verify_pages(screen,fixture,layout):
    paging=screen["pagination"]
    page,count=screen["page"]
    if count<=1:
        assert paging=={"dots":[],"peeks":[],"activePage":None}
        return
    assert len(paging["dots"])==count and paging["activePage"]==page
    assert paging["plaqueClearancePx"]>=20 and paging["isInteractive"] is False
    if screen["modal"]:
        return
    with Image.open(ROOT/screen["file"]) as image:
        for i,dot in enumerate(paging["dots"],1):
            target=(37,75,72) if i==page else (226,182,128)
            actual=image.getpixel(pixel(dot))
            assert max(abs(x-y) for x,y in zip(actual,target))<=12, (screen["file"],dot,actual)
    expected=[]
    candidates=fixture["derived"]["candidateIds"]
    if page>1:
        expected.append(("left", candidates[(page-1)*3-1]))
    if page<count:
        expected.append(("right", candidates[page*3]))
    assert [(p["side"],p["id"]) for p in paging["peeks"]]==expected
    proof=Image.new("RGBA",tuple(screen["pixelSize"]))
    assert json.loads(json.dumps(tray_pagination(proof,fixture["puzzleData"],fixture,layout)))==paging
    for p in paging["peeks"]:
        assert p["grabZoneClearancePx"]>=8
        bounds=proof.crop(pixel(xy(p["box"]))).getchannel("A").getbbox()
        assert bounds and 20<=bounds[2]-bounds[0]<=28, p


def verify_finish(end,peak):
    board=end["board"]
    outer=end["boardVisualOuter"]
    w,h=pixel(board[2:])
    edge=board[0]-outer[0]
    frame=frame_sprite(outer,edge)
    offset=round(edge*2)
    caps=frame.crop((offset,offset,offset+w,offset+h))
    y,x=np.indices((h,w))
    depth=np.minimum(np.minimum(x,w-1-x),np.minimum(y,h-1-y))
    assert depth[np.asarray(caps.getchannel("A"))>24].max()<=16
    picture=Image.open(CHART/"j04.png").convert("RGBA").resize((w,h),Image.Resampling.LANCZOS)
    unlit=Image.alpha_composite(picture,caps).convert("RGB")
    end_crop=Image.open(ROOT/end["file"]).crop(pixel(xy(board)))
    assert end_crop.tobytes()==unlit.tobytes(), "uncut painting or cap registration differs"
    peak_crop=np.array(Image.open(ROOT/peak["file"]).crop(pixel(xy(board))))
    baseline=np.array(end_crop)
    d_luma=(peak_crop.astype(float)-baseline)@[.2126,.7152,.0722]
    effects=peak["effects"]
    assert effects["alphaPeak"]<=.66 and effects["newClippedWhitePixels"]<=12
    assert effects["pixelsWithLumaLiftAtLeast8"]>=2000
    assert effects["windowPixelsWithLumaLiftAtLeast8"]>=600
    assert (d_luma>=8).sum()>=2000
    assert np.max(np.abs(peak_crop.astype(int)-baseline)[depth>18])>35
    return effects


def verify_sweep(config, viewport, selected):
    """Sample the true contour over the specified 90° turn and .90× midpoint."""
    puzzle = config["puzzles"]["J07"]
    layout = build_layout(puzzle, *viewport)
    piece = next(p for p in puzzle["pieces"] if p["id"] == selected["pieceId"])
    coords = np.array(piece_path(piece)) - .5
    away_from_plaque, away_from_rotate, away_from_neighbors = [], [], []
    cx,cy = selected["rotateCenter"][0],layout["slot_y"]
    unit = layout["piece_unit"]
    for frame in range(91):
        theta=math.radians(270+frame)
        factor=1-.1*min(frame/22.5,(90-frame)/22.5,1)
        matrix=np.array([[math.cos(theta),math.sin(theta)],[-math.sin(theta),math.cos(theta)]])
        xs,ys=(coords @ matrix * unit * factor + (cx,cy)).T
        plaque=layout["plaque"]
        away_from_plaque.append(ys.min() - (plaque[1]+plaque[3]))
        away_from_rotate.append(selected["rotateVisual"][1] - ys.max())
        away_from_neighbors.append(layout["slots"][1][0]-xs.max())
    clearance=tuple(round(min(values),2) for values in
                    (away_from_plaque,away_from_rotate,away_from_neighbors))
    assert min(clearance) >= 6, clearance
    assert clearance[1]>=8
    return clearance


def main():
    seen = set()
    bg, ui, board = (manifest(path) for path in [BG, UI, OUT])
    for directory,data in [(BG,bg),(UI,ui),(OUT,board)]:
        verify_records(data,seen)
        verify_sums(directory)
    assert bg["master"]["pixelSize"] == [1440,3116]
    assert bg["coreLTRB2x"] == [0,278,1440,2838]
    assert bg["extensionHeights2x"] == [278,278]
    lamp=bg["lamp"]
    assert lamp["body"]["pixelSize"]==lamp["wick"]["pixelSize"]==[240,154]
    for layer in ("body","wick","woodLight"):
        with Image.open(ROOT/lamp[layer]["file"]) as art:
            assert art.mode=="RGBA" and art.getchannel("A").getextrema()[0]==0
    with Image.open(ROOT/lamp["woodLight"]["file"]) as light:
        assert 0 < light.getchannel("A").getextrema()[1] <= math.ceil(.58*255)
    for asset in ui["assets"]:
        with Image.open(ROOT/asset["file"]) as art:
            assert art.mode == "RGBA", asset["id"]
            if asset["id"]!="chart_empty_well":
                assert art.getchannel("A").getextrema()[0]<255, asset["id"]
            assert list(art.getchannel("A").getbbox()) == asset["alphaBoundsLTRB"]
            if "apertureInsetsLTRB" in asset:
                assert art.getpixel((art.width//2,art.height//2))[3] == 0
            if "maxOpacity" in asset:
                assert art.getchannel("A").getextrema()[1] <= math.ceil(asset["maxOpacity"]*255)
        if "sliceLTRB" in asset:
            l,t,r,b=asset["sliceLTRB"]
            assert l+r<asset["pixelSize"][0] and t+b<asset["pixelSize"][1]

    config=json.loads((CHART/"cut-config.json").read_text())
    data=fixture_data()
    assert len(board["screens"]) == 16
    for viewport in ([320,568],[390,844]):
        states={item["stateId"]:item for item in board["screens"] if item["viewport"]==viewport}
        assert len(states)==8
        for screen in states.values():
            assert screen["pixelSize"]==[2*n for n in viewport]
            assert screen["goal"][1]+screen["goal"][3]+5 < screen["boardVisualOuter"][1]
            assert screen["plaque"][1]-bottom(screen["boardVisualOuter"])>=10
            puzzle=data["puzzles"][screen["puzzle"]]
            layout=build_layout(puzzle,*viewport)
            assert list(layout["board"])==screen["board"]
            verify_lamp(layout,screen)
            if screen["pagination"]:
                fixture={**data["states"][screen["stateId"]],"puzzleData":puzzle}
                verify_pages(screen,fixture,layout)
        teach=states["teaching-j01"]
        hint=states["teaching-j01-layer3"]
        assert teach["progress"] == hint["progress"] == [3,6]
        assert hint["revealedHint"]["id"]=="J01-r0c1" and hint["revealedHint"]["targetCell"]=={"col":1,"row":0}
        first,last=[states[s]["selection"] for s in ("j07-selected","j07-rotated")]
        assert first["pieceId"]==last["pieceId"]=="J07-r1c2"
        assert (first["turnDegrees"],last["turnDegrees"])==(270,0)
        assert first["rotateCenter"]==last["rotateCenter"]
        assert first["grabToRotatePx"]==last["grabToRotatePx"]==8
        assert last["rotateToToolsPx"]==(8 if viewport[0]==320 else 12)
        sweep=verify_sweep(config,viewport,last)
        capacity=states["j21-last-selected"]
        assert capacity["progress"]==[0,20] and capacity["page"]==[7,7]
        assert capacity["globalNo"]==142 and capacity["title"]=="完整的航程"
        assert len(capacity["pagePieces"])==2 and capacity["selection"]["slot"]==2
        assert [p["side"] for p in capacity["pagination"]["peeks"]]==["left"]
        count=ImageFont.truetype(str(ROOT/"art/fonts/storybook-display.ttf"),40 if viewport[0]==320 else 50)
        left,_,right,_=count.getbbox("20/20")
        assert right-left <= (56 if viewport[0]==320 else 68)*2
        modal=states["j04-initial"]["modal"]
        assert modal["closeTouch"][2:]==[44,44]
        assert modal["veilOpacity"]==.62
        peak,end=states["complete-reveal"],states["complete-result"]
        assert states["j04-initial"]["board"]==peak["board"]==end["board"]
        assert end["returnTouch"][1]-(peak["skipTouch"][1]+peak["skipTouch"][3])==8
        effects=verify_finish(end,peak)
        print(f"{viewport}: J07 1° sweep plaque/rotate/adjacent slot {tuple(map(float,sweep))} px;"
              f" J21 dots-to-plaque {capacity['pagination']['plaqueClearancePx']:.2f} px;"
              f" J04 lift ≥8 on {effects['pixelsWithLumaLiftAtLeast8']} texels,"
              f" including {effects['windowPixelsWithLumaLiftAtLeast8']} at the windows;"
              f" {effects['newClippedWhitePixels']} near-white additions")

    def small(name):
        return OUT/f"{name}-320x568@2x.png"
    teach=small("j01-first-teaching")
    light_piece=luma(teach,(116,174,122,178))
    recess=luma(teach,(177,142,192,158))
    linen=luma(teach,(43,407,62,426))
    well_delta=(1-recess/light_piece)*100
    linen_delta=(1-linen/light_piece)*100
    assert 10<=well_delta<=15 and 10<=linen_delta<=15, (well_delta,linen_delta)
    for box in [(177,142,192,158),(43,407,62,426)]:
        r,g,b=np.median(patch(teach,box),axis=(0,1))
        assert r>g+22 and g>b+32, "caramel paper must retain warm chroma"
    cabin=luma(teach,(148,411,154,415))
    tower=luma(small("j07-rotated-0"),(74,408,79,414))
    assert linen<cabin and linen<tower
    print(f"320 sRGB luma: J01 cloud {light_piece:.2f}, recess {recess:.2f} (-{well_delta:.2f}%),"
          f" tray lining {linen:.2f} (-{linen_delta:.2f}%),"
          f" J01 pale cabin {cabin:.2f}, J07 tower {tower:.2f}.")
    print(f"Verified {len(seen)} hashed inputs/exports, {len(ui['assets'])} transparent cutouts, and 16 static proofs.")


if __name__=="__main__":
    main()
