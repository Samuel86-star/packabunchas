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
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[2]
OLD_SKY = "assets/art/journal-source/play/handmade/watercolor-sky.png"
DESIGN = "docs/game-design"
CATALOGS = {
    "packing": ("P", "packing-route/catalog", "levels"),
    "bridge-workshop": ("B", "bridge-play/levels", "levels"),
    "star-chart-puzzle": ("J", "chart-play/catalog", "puzzles"),
    "star-letter-weaving": ("S", "signal-play/levels", "levels"),
    "starport-convoy": ("C", "convoy-play/levels", "levels"),
}
STATIONS = tuple(CATALOGS)
GUIDES = ("loading", "home", "route", "settings", *(f"gameplay/{station}" for station in STATIONS))
FEATURES = (*GUIDES, "gameplay", "shared")
MARKDOWN_LIMIT = 60
CORE_LIMIT = 10
VERSION_PATH = re.compile(r"v\d+|\d{4}-\d{2}-\d{2}|changelog(?:\.md)?", re.I)
VERSION_COPY = re.compile(r"(?:^|[-_. ])(?:v\d+|\d{4}[-_]\d\d[-_]\d\d|backup|copy)(?=$|[-_. ])", re.I)
GUIDE_NAME = re.compile(r"(?:^|[-_. ])(?:readme|prd|loading|home|route|settings|"
                        + "|".join(STATIONS) + r")(?=$|[-_. ])", re.I)


def prose_lines(text):
    """Exclude fenced examples from both link and heading checks."""
    fence = None
    for number, line in enumerate(text.splitlines(), 1):
        marker = re.match(r"^ {0,3}(`{3,}|~{3,})", line)
        if fence:
            if marker and marker[1].startswith(fence) and not line[marker.end():].strip():
                fence = None
        elif marker:
            fence = marker[1]
        else:
            yield number, line


def markdown_links(text):
    """Inline links and images in repository Markdown."""
    for number, line in prose_lines(text):
        line = re.sub(r"(`+).*?\1", "", line)
        for match in re.finditer(r'\]\(\s*(?:<([^>]+)>|([^\s)]+))', line):
            url = urlsplit(match[1] or match[2])
            if not url.scheme and not url.netloc:
                yield number, unquote(url.path), unquote(url.fragment)


def markdown_anchors(text):
    anchors = set()
    for _, line in prose_lines(text):
        anchors.update(re.findall(r'<a\s+(?:id|name)="([^"]+)"', line))
        heading = re.match(r"^#{1,6} +(.+)", line)
        if heading:
            anchors.add(re.sub(r"[^\w -]", "", heading[1].lower()).strip().replace(" ", "-"))
    return anchors


def catalog_guide_errors(root):
    """Match each linked station's range against the actual exported Godot JSON."""
    hub = f"{DESIGN}/README.md"
    if not (root / hub).is_file():
        return
    rows = (root / hub).read_text(encoding="utf-8").splitlines()
    for station, (prefix, asset, key) in CATALOGS.items():
        catalog = root / f"godot/assets/{asset}.tres"
        try:
            payload = catalog.read_text(encoding="utf-8").partition("data = ")[2]
            items = json.loads(payload)[key]
            if not isinstance(items, (list, dict)) or not items:
                raise ValueError("empty or invalid collection")
        except (OSError, KeyError, ValueError, TypeError) as error:
            yield f"{catalog}: could not verify guide against catalog: {error}"
            continue
        expected = f"{prefix}01–{prefix}{len(items):02d}"
        link = f"](gameplay/{station}/README.md)"
        if not any(link in row and f"| {expected} |" in row for row in rows):
            yield f"{hub}: {station} range must match {asset}.tres ({expected})"


def level_book_codes(path):
    payload = path.read_text(encoding="utf-8").partition('<script id="data" type="application/json">')[2]
    try:
        return {item["code"] for item in json.loads(payload.partition("</script>")[0])}
    except (ValueError, KeyError, TypeError):
        return set()


def documentation_errors(root, tracked, untracked=()):
    names = set(tracked).union(untracked)
    pages = {name for name in names if name.lower().endswith(".md") and (root / name).is_file()}
    if len(pages) > MARKDOWN_LIMIT:
        added = sorted(pages.intersection(untracked))
        suffix = " New: " + ", ".join(added[:12]) if added else ""
        yield (f"Markdown {len(pages)}/{MARKDOWN_LIMIT}: review new pages, merge duplicate guides; "
               f"preserve approvals, licenses and evidence.{suffix}")
    if 1 + len(GUIDES) > CORE_LIMIT:
        yield f"Core guides exceed {CORE_LIMIT} (design hub plus screens and stations)"

    guide_dirs = {Path(DESIGN) / folder for folder in GUIDES}
    for name in sorted(names):
        if name in pages and name.startswith(("docs/superpowers/plans/", "docs/plans/")):
            yield f"{name}: temporary plan in checkout; move durable decisions to the feature guide"
        if not name.startswith(DESIGN + "/"):
            continue
        path = Path(name)
        if not (root / name).is_file():
            continue
        if any(VERSION_PATH.fullmatch(part) for part in path.parts) or (
                name in pages and GUIDE_NAME.search(path.stem) and VERSION_COPY.search(path.stem)):
            yield f"{name}: versioned copy in current product deliverables"
        elif name in pages and (
                (path.parent in guide_dirs and path.name not in {"README.md", "LICENSE.md", "NOTICE.md"})
                or (path.parent.name == "planning" and path.parent.parent in guide_dirs and path.name.lower() == "prd.md")):
            yield f"{name}: update the feature README.md instead of creating a second guide"

    hub = f"{DESIGN}/README.md"
    features = {f"{DESIGN}/{folder}/README.md" for folder in FEATURES}
    required = {"Readme.md": {hub}, hub: features,
                f"{DESIGN}/gameplay/README.md": {f"{DESIGN}/gameplay/{s}/README.md" for s in STATIONS}}
    entries = {"AGENTS.md", "Readme.md", "godot/README.md", *required, *features,
               f"{DESIGN}/shared/systems.md", f"{DESIGN}/shared/planning/gesture-hints/README.md"}
    anchors = {}
    for name in sorted(entries | pages):
        page = root / name
        if not page.is_file():
            yield f"{name}: missing guide"
            continue
        links = set()
        for line, path, fragment in markdown_links(page.read_text(encoding="utf-8")):
            target = (page.parent / path).resolve() if path else page
            if not target.is_relative_to(root) or not target.exists():
                yield f"{name}:{line}: broken local link {path}"
                continue
            relative = target.relative_to(root).as_posix()
            links.add(relative)
            if relative == f"{DESIGN}/gameplay/level-book.html" and fragment:
                if target not in anchors:
                    anchors[target] = level_book_codes(target)
                if fragment.upper() not in anchors[target]:
                    yield f"{name}:{line}: unknown client level {path}#{fragment}"
            if fragment and target.suffix.lower() == ".md" and not re.fullmatch(r"L\d+(-L\d+)?", fragment):
                if target not in anchors:
                    anchors[target] = markdown_anchors(target.read_text(encoding="utf-8"))
                if fragment not in anchors[target]:
                    yield f"{name}:{line}: missing anchor {path}#{fragment}"
        for missing in sorted(required.get(name, set()) - links):
            yield f"{name}: missing feature link to {missing}"


def level_book_errors(root):
    generator = root / DESIGN / "gameplay/level-cards.mjs"
    try:
        result = subprocess.run(["node", str(generator), "--check"], cwd=root,
                                capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.TimeoutExpired) as error:
        yield f"Could not verify level book: {error}"
        return
    if result.returncode:
        yield f"Level book failed: {result.stderr.strip() or result.stdout.strip()}"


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
        for sub in (f"game-design/gameplay/{station}/planning", f"game-design/gameplay/{station}/ui-art",
                    f"review/gameplay/{station}"):
            if not (root / "docs" / sub).exists():
                yield f"docs/{sub}: missing station deliverable"
    yield from catalog_guide_errors(root)
    index = subprocess.check_output(["git", "-C", str(root), "ls-files", "-z"], timeout=15)
    tracked = os.fsdecode(index).split("\0")
    untracked = subprocess.check_output(
        ["git", "-C", str(root), "ls-files", "-z", "--others", "--exclude-standard"], timeout=15)
    yield from documentation_errors(root, tracked, os.fsdecode(untracked).split("\0"))
    for name in tracked:
        if Path(name).name == "project.private.config.json":
            yield f"{name}: local WeChat settings in Git index"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets", action="store_true", help="also inspect synchronized runtime resources")
    args = parser.parse_args()
    errors = list(layout_errors(ROOT))
    if args.assets:
        errors.extend(asset_errors(ROOT))
        errors.extend(level_book_errors(ROOT))
    for error in errors:
        print(error, file=sys.stderr)
    if not errors:
        print("Repository contracts passed" + (" (including generated assets)" if args.assets else ""))
    sys.exit(bool(errors))
