#!/usr/bin/env python3
"""Run two real Godot cold processes against one owned, isolated user directory."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile


def digest_tree(directory: Path) -> dict[str, str]:
    return {
        str(path.relative_to(directory)): hashlib.sha256(path.read_bytes()).hexdigest()
        for path in sorted(directory.rglob("*")) if path.is_file()
    }


def remove_owned(directory: Path, owner: str) -> None:
    marker = directory / ".onboarding-cold-owner"
    if marker.is_file() and marker.read_text() == owner:
        shutil.rmtree(directory)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args()
    source = Path(__file__).resolve().parents[1]
    binary = os.environ.get("GODOT_BIN", "/Applications/Godot.app/Contents/MacOS/Godot")
    evidence = args.evidence.resolve()
    evidence.mkdir(parents=True, exist_ok=True)
    result = {"godot": binary, "runs": [], "isolationVerified": False}
    with tempfile.TemporaryDirectory(prefix="packabunchas-stage2-cold-") as temporary:
        isolated = Path(temporary)
        for child in source.iterdir():
            if child.name not in (".godot", "project.godot"):
                (isolated / child.name).symlink_to(child, target_is_directory=child.is_dir())
        cache = isolated / ".godot"
        cache.mkdir()
        for name in ("global_script_class_cache.cfg", "uid_cache.bin"):
            if (source / ".godot" / name).exists():
                shutil.copy2(source / ".godot" / name, cache / name)
        (cache / "imported").symlink_to(source / ".godot" / "imported", target_is_directory=True)
        if sys.platform == "darwin":
            data_root = Path.home() / "Library/Application Support"
        elif os.name == "nt":
            data_root = Path(os.environ["APPDATA"])
        else:
            data_root = Path(os.environ.get("XDG_DATA_HOME", str(Path.home() / ".local/share")))
        user_dir = data_root / isolated.name
        user_dir.mkdir(parents=True, exist_ok=False)
        owner = str(isolated)
        (user_dir / ".onboarding-cold-owner").write_text(owner)
        config = (source / "project.godot").read_text()
        config = config.replace("[application]", "[application]\nconfig/use_custom_user_dir=true\nconfig/custom_user_dir_name=" + json.dumps(isolated.name), 1)
        (isolated / "project.godot").write_text(config)
        (isolated / "onboarding-isolation.json").write_text(json.dumps({"directory": str(user_dir), "owner": owner}))
        result["userDir"] = str(user_dir)
        try:
            for mode in ("first", "second"):
                command = [binary, "--headless", "--path", str(isolated), "--log-file", str(evidence / f"{mode}-engine.log"),
                           "--script", "res://tests/onboarding_cold_process_test.gd", "--", "--mode=" + mode]
                completed = subprocess.run(command, capture_output=True, text=True, timeout=60)
                transcript = completed.stdout + completed.stderr
                (evidence / f"{mode}.log").write_text(transcript)
                result["runs"].append({"mode": mode, "exit": completed.returncode, "command": command})
                if completed.returncode != 0 or "SCRIPT ERROR" in transcript:
                    (evidence / "results.json").write_text(json.dumps(result, indent=2))
                    return 1
                if mode == "first":
                    result["afterFirst"] = digest_tree(user_dir)
                else:
                    result["afterSecond"] = digest_tree(user_dir)
            result["isolationVerified"] = True
            result["onboardingPreserved"] = result["afterFirst"].get("onboarding.cfg") == result["afterSecond"].get("onboarding.cfg")
            (evidence / "results.json").write_text(json.dumps(result, indent=2))
            return 0 if result["onboardingPreserved"] else 1
        finally:
            remove_owned(user_dir, owner)


if __name__ == "__main__":
    raise SystemExit(main())
