"""Check repository and generated Godot contracts without changing working files."""
import argparse
import configparser
import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STATIONS = ("packing", "bridge-workshop", "star-chart-puzzle", "star-letter-weaving", "starport-convoy")
OLD_SKY = "assets/art/journal-source/play/handmade/watercolor-sky.png"


def asset_errors(root):
    output = root / "godot/assets"
    catalog = output / "manifest.json"
    if not catalog.is_file():
        yield "missing generated manifest; run node godot/tools/sync_assets.mjs"
        return
    manifest = json.loads(catalog.read_text())
    if not isinstance(manifest, dict) or not manifest:
        yield "generated manifest is empty or invalid"
        return
    for name, record in manifest.items():
        file = output / name
        if not file.resolve().is_relative_to(output.resolve()):
            yield f"{name}: outside runtime assets"
            continue
        if not file.is_file() or hashlib.sha256(file.read_bytes()).hexdigest() != record["sha256"]:
            yield f"{name}: missing or differs from generated manifest"
        sources = [record[key] for key in ("source", "patch", "geometry", "liningSource", "takeoffTiers") if key in record]
        sources.extend(record.get("sources", []))
        hashes = dict(record.get("sourceHashes", {}))
        for key, digest in (("source", "sourceSha256"), ("liningSource", "liningSha256")):
            if digest in record:
                hashes[record[key]] = record[digest]
        for source in set(sources) | hashes.keys():
            resolved = (root / source).resolve()
            if not resolved.is_relative_to(root) or resolved.is_relative_to(root / "docs"):
                yield f"{name}: runtime depends on non-production source {source}"
            elif resolved == root / OLD_SKY:
                yield f"{name}: retired background {source}"
            elif not resolved.is_file():
                yield f"{name}: missing source {source}"
            elif source in hashes and hashlib.sha256(resolved.read_bytes()).hexdigest() != hashes[source]:
                yield f"{name}: source digest differs for {source}"
        for image in record.get("illustrations", []):
            if image not in manifest:
                yield f"{name}: missing illustration {image}"
    for file in sorted(output.rglob("*")):
        if not file.is_file() or file.name in (".DS_Store", ".gdignore") or file == catalog:
            continue
        name = file.relative_to(output).as_posix()
        if name in manifest:
            continue
        if file.suffix in (".import", ".uid") and name.rsplit(".", 1)[0] in manifest:
            continue
        yield f"{name}: orphan runtime asset or sidecar"


def layout_errors(root):
    config = configparser.ConfigParser(interpolation=None)
    project = (root / "godot/project.godot").read_text()
    section = re.search(r"(?ms)^\[display\]\s*\n(.*?)(?=^\[|\Z)", project)
    if section is None:
        yield "godot/project.godot: missing display settings"
        return
    config.read_string(section.group())
    display = config["display"]
    width = display.getint("window/size/viewport_width")
    height = display.getint("window/size/viewport_height")
    if min(width, height) <= 0 or width * 16 != height * 9 or display.getint("window/handheld/orientation") != 1:
        yield "godot/project.godot: expected 9:16 base and portrait orientation"
    for station in STATIONS:
        for sub in (f"game-design/gameplay/{station}/planning/PRD.md", f"game-design/gameplay/{station}/ui-art",
                    f"dev/gameplay/{station}", f"review/gameplay/{station}"):
            if not (root / "docs" / sub).exists():
                yield f"docs/{sub}: missing station deliverable"
    tracked = subprocess.check_output(["git", "-C", str(root), "ls-files", "-z"], timeout=15)
    for name in os.fsdecode(tracked).split("\0"):
        file = Path(name)
        if file.name == "project.private.config.json":
            yield f"{name}: local WeChat settings in Git index"
        if name.startswith("docs/game-design/") and any(re.fullmatch(r"v\d+|\d{4}-\d{2}-\d{2}|changelog(?:\.md)?", part, re.I) for part in file.parts):
            yield f"{name}: versioned copy in current product deliverables"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets", action="store_true", help="also inspect synchronized runtime resources")
    args = parser.parse_args()
    errors = list(layout_errors(ROOT))
    if args.assets:
        errors.extend(asset_errors(ROOT))
    for error in errors:
        print(error, file=sys.stderr)
    if not errors:
        print("Repository contracts passed" + (" (including generated assets)" if args.assets else ""))
    sys.exit(bool(errors))
