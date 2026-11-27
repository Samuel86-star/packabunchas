"""Check the packing handoff ledger and optionally require measured production exports."""

import argparse
import hashlib
import json
from pathlib import Path
import struct
import sys


ROOT = Path(__file__).resolve().parents[4]
LEDGER = Path(__file__).with_name("packing-asset-ledger.json")
ASSET_KEYS = {
    "scene_tile",
    "backfill_berth", "backfill_railbed", "backfill_rack", "backfill_tools",
    "occluder_ramp", "occluder_hatch_frame",
    "badge_trim_hinge", "badge_trim_latch", "badge_trim_rivet",
    "badge_trim_checkpoint_key",
    "path_reached_rail", "path_reached_joint", "path_locked_rail", "path_locked_joint",
}
RETAINABLE = {"backfill_rack", "backfill_tools"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def project_file(path):
    require(isinstance(path, str) and path, "missing file path")
    resolved = (ROOT / path).resolve()
    require(resolved.is_relative_to(ROOT) and resolved.is_file(), f"file unavailable: {path}")
    return resolved


def check_ready_asset(asset, target):
    key = asset["key"]
    source = project_file(asset["source_file"])
    require(source != project_file(asset["reference"]), f"{key}: reference used as production source")
    require(asset["source_layers"], f"{key}: missing original layer names")
    file = project_file(asset["export_file"])
    planned = ROOT / asset["planned_path"]
    allowed = (planned.with_suffix(".png"), planned.with_suffix(".json"))
    require(file in allowed if asset["runtime_use"] == "path_params_or_png" else file == planned,
            f"{key}: unexpected export path")
    require(hashlib.sha256(file.read_bytes()).hexdigest() == asset["sha256"], f"{key}: wrong hash")
    size = asset["size_px"]
    rect = asset["recompose_rect_px"]
    anchor = asset["anchor_px"]
    require(isinstance(size, list) and len(size) == 2 and all(type(n) is int and n > 0 for n in size),
            f"{key}: missing measured pixel size")
    require(isinstance(rect, list) and len(rect) == 4 and all(type(n) is int for n in rect)
            and rect[2:] == size,
            f"{key}: wrong recompose rectangle")
    require(isinstance(anchor, list) and len(anchor) == 2
            and all(type(n) in (int, float) for n in anchor),
            f"{key}: missing measured anchor")
    if key == "scene_tile":
        require(size == target and rect == [0, 0, *target] and anchor == [0, 0],
                f"{key}: wrong tile dimensions or origin")
    if file.suffix == ".png":
        with file.open("rb") as stream:
            header = stream.read(24)
        require(header[:8] == b"\x89PNG\r\n\x1a\n" and header[12:16] == b"IHDR",
                f"{key}: invalid PNG header")
        require(list(struct.unpack(">II", header[16:24])) == size, f"{key}: PNG size differs from ledger")
    else:
        json.loads(file.read_text(encoding="utf-8"))
    project_file(asset["evidence"])


def check_ready_rig(rig):
    source = project_file(rig["source_file"])
    skeleton = project_file(rig["skeleton_file"])
    atlas = project_file(rig["atlas_file"])
    require(source.suffix == ".spine" and skeleton.suffix == ".json" and atlas.suffix == ".atlas",
            f"{rig['key']}: missing native Spine or runtime export")
    require(rig["editor_version"] and rig["atlas_pages"], f"{rig['key']}: missing version or atlas pages")
    atlas_names = set(atlas.read_text(encoding="utf-8").splitlines())
    for page in rig["atlas_pages"]:
        require(project_file(page).name in atlas_names, f"{rig['key']}: page not in atlas: {page}")
    animations = json.loads(skeleton.read_text(encoding="utf-8")).get("animations", {})
    missing = set(rig["required_animations"]) - animations.keys()
    require(not missing, f"{rig['key']}: missing animations {sorted(missing)}")
    project_file(rig["evidence"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ready", action="store_true", help="Require all production assets and rigs.")
    args = parser.parse_args()

    ledger = json.loads(LEDGER.read_text(encoding="utf-8"))
    canvas = ledger["canvas"]
    target = canvas["tile_target_px"]
    require(ledger["route"] == "packing" and target == [1440, 3463], "wrong route or tile target")
    require(canvas["layout_core"] == [720, 1280] and canvas["source_core_px"] == [1440, 2560],
            "wrong core canvas size")
    require(canvas["viewports"] == [[390, 844], [320, 568]], "wrong reference viewports")
    require(canvas["tile_seam_y_px"] == [0, target[1]]
            and canvas["tile_period_logical"] == target[1] / 2, "tile seams and period differ")
    assets, rigs = ledger["assets"], ledger["rigs"]
    require(len(assets) == len(ASSET_KEYS) and {a["key"] for a in assets} == ASSET_KEYS,
            "required asset rows differ")
    require(len(rigs) == 2 and {r["key"] for r in rigs} == {"packing_berth", "shared_node"},
            "required rig rows differ")
    for reference in ledger["approval_sources"]:
        project_file(reference)

    pending = []
    for asset in assets:
        key = asset["key"]
        require(asset["pixel_scale"] == 2, f"{key}: invalid scale")
        require(type(asset["z_order"]) is int, f"{key}: missing layer order")
        for field in ("planned_path", "placement_space", "measurement_rule", "anchor_or_axis_rule",
                      "occlusion", "rest_pose"):
            require(asset[field], f"{key}: missing {field}")
        project_file(asset["reference"])
        if asset["status"] == "ready":
            check_ready_asset(asset, target)
        elif asset["status"] == "retained":
            require(key in RETAINABLE, f"{key}: must be delivered separately")
            project_file(asset["evidence"])
        else:
            require(asset["status"] == "pending" and asset["source_gap"], f"{key}: unexplained status")
            pending.append(f"{key}: {asset['source_gap']}")
    for rig in rigs:
        if rig["status"] == "ready":
            check_ready_rig(rig)
        else:
            require(rig["status"] == "pending" and rig["source_gap"], f"{rig['key']}: unexplained status")
            pending.append(f"{rig['key']}: {rig['source_gap']}")

    print(f"Ledger checked: {len(assets)} asset rows, {len(rigs)} rig rows, {len(pending)} pending.")
    for item in pending:
        print(f"- {item}")
    return 1 if args.ready and pending else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (KeyError, ValueError, OSError, TypeError, struct.error) as error:
        print(f"Ledger check failed: {error}", file=sys.stderr)
        sys.exit(1)
