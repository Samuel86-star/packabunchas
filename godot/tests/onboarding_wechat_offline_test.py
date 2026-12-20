#!/usr/bin/env python3
"""Run the real Boot with exported WeChat sources and an offline mount-table double."""

import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile


def remove_owned(directory: Path, owner: str) -> None:
    marker = directory / ".onboarding-cold-owner"
    if marker.is_file() and marker.read_text() == owner:
        shutil.rmtree(directory)


DEFAULT_SCRIPT = "res://export/wechat/tests/onboarding_wechat_offline_test.gd"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--evidence", type=Path, required=True)
    parser.add_argument("--atlas-project", type=Path, required=True)
    parser.add_argument("--script", default=DEFAULT_SCRIPT)
    parser.add_argument("--headless", action="store_true")
    parser.add_argument("--render-only", action="store_true")
    parser.add_argument("--boot-gd", type=Path)
    args = parser.parse_args()
    source = Path(__file__).resolve().parents[1]
    atlas_project = args.atlas_project.resolve()
    if not (atlas_project / "assets/packing-play/partners/manifest.tres").is_file():
        raise RuntimeError("Real isolated atlas manifest is required")
    binary = os.environ.get("GODOT_BIN", "/Applications/Godot.app/Contents/MacOS/Godot")
    evidence = args.evidence.resolve()
    evidence.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="packabunchas-stage2-wechat-") as temporary:
        isolated = Path(temporary)
        for child in source.iterdir():
            if child.name not in (".godot", "project.godot", "shared", "assets", "export", "scenes"):
                (isolated / child.name).symlink_to(child, target_is_directory=child.is_dir())
        # Mirror prepare.mjs:221-224: formal WeChat exports strip surround.png from loading.tscn.
        (isolated / "scenes").mkdir()
        for child in (source / "scenes").iterdir():
            if child.name != "loading":
                (isolated / "scenes" / child.name).symlink_to(child, target_is_directory=child.is_dir())
        (isolated / "scenes/loading").mkdir()
        for child in (source / "scenes/loading").iterdir():
            if child.name != "loading.tscn":
                (isolated / "scenes/loading" / child.name).symlink_to(child, target_is_directory=child.is_dir())
        loading_tscn = (source / "scenes/loading/loading.tscn").read_text()
        loading_tscn = re.sub(r'^.*path="res://assets/surround\.png".*\n', "", loading_tscn, count=1, flags=re.MULTILINE)
        loading_tscn = re.sub(r'^texture = ExtResource\("2"\)\n', "", loading_tscn, count=1, flags=re.MULTILINE)
        (isolated / "scenes/loading/loading.tscn").write_text(loading_tscn)
        if args.boot_gd:
            (isolated / "app").unlink()
            (isolated / "app").mkdir()
            for child in (source / "app").iterdir():
                (isolated / "app" / child.name).symlink_to(child, target_is_directory=child.is_dir())
            (isolated / "app/boot.gd").unlink()
            shutil.copy2(args.boot_gd.resolve(), isolated / "app/boot.gd")
        (isolated / "assets").mkdir()
        for child in (source / "assets").iterdir():
            if child.name not in ("packing-play", "surround.png", "surround.png.import"):
                (isolated / "assets" / child.name).symlink_to(child, target_is_directory=child.is_dir())
        (isolated / "assets/packing-play").mkdir()
        for child in (source / "assets/packing-play").iterdir():
            if child.name != "partners":
                (isolated / "assets/packing-play" / child.name).symlink_to(child, target_is_directory=child.is_dir())
        (isolated / "assets/packing-play/partners").symlink_to(atlas_project / "assets/packing-play/partners", target_is_directory=True)
        cache = isolated / ".godot"
        cache.mkdir()
        (isolated / "export/wechat").mkdir(parents=True)
        (isolated / "export/wechat/tests").symlink_to(source / "export/wechat/tests", target_is_directory=True)
        for name in ("global_script_class_cache.cfg", "uid_cache.bin"):
            if (source / ".godot" / name).exists():
                shutil.copy2(source / ".godot" / name, cache / name)
        shutil.copytree(source / ".godot/imported", cache / "imported")
        (isolated / "shared").mkdir()
        for child in (source / "shared").iterdir():
            if child.name != "platform.gd":
                if child.is_dir():
                    (isolated / "shared" / child.name).symlink_to(child, target_is_directory=True)
                else:
                    shutil.copy2(child, isolated / "shared" / child.name)
        platform = (source / "export/wechat/source/platform.gd").read_text()
        platform = platform.replace("class_name WechatPlatform\n", "class_name WechatPlatform\n\nstatic var _offline_mounts: Array[String] = []\nstatic var _offline_mounted := {}\nstatic var _offline_failures: Array[String] = []\nstatic var _offline_delay_frames := 0\n", 1)
        anchor = 'static func mount(station: StringName, cancel_source: Object = null) -> bool:\n\tvar api := host()\n\tif api == null:\n\t\treturn true'
        replacement = '''static func mount(station: StringName, cancel_source: Object = null) -> bool:
	var api := host()
	if api == null:
		if _offline_mounted.get(station, false):
			return true
		_offline_mounts.append(str(station))
		var delay := _offline_delay_frames
		_offline_delay_frames = 0
		for frame in delay:
			await Engine.get_main_loop().process_frame
		var success := str(station) not in _offline_failures
		if success:
			_offline_mounted[station] = true
		report("offline_station_mount", {"station": str(station), "ok": success})
		return success'''
        if platform.count(anchor) != 1:
            raise RuntimeError("Offline mount anchor changed")
        platform = platform.replace(anchor, replacement, 1)
        (isolated / "shared/platform.gd").write_text(platform)
        (isolated / "wechat").mkdir()
        for child in (source / "export/wechat/source").iterdir():
            (isolated / "wechat" / child.name).symlink_to(child, target_is_directory=child.is_dir())
        (isolated / "wechat/platform.gd").unlink()
        (isolated / "wechat/platform.gd").write_text(platform)
        progress_inc = subprocess.check_output(
            [
                "node", "-e",
                f"""const p = require({json.dumps(str(source / 'export/wechat-smoke/host/progress-shader.js'))})
                  .replace('15.0 * float(digits + 1)', '12.0 * float(digits + 1)')
                  .replaceAll('20.0 * float(digits + 1)', '16.0 * float(digits + 1)')
                  .replace('int(label.x / 20.0)', 'int(label.x / 16.0)')
                  .replace('mod(label.x, 20.0)', '2.0 + mod(label.x, 16.0)');
                process.stdout.write(p);""",
            ],
            text=True,
        )
        (isolated / "wechat/boot_progress.gdshaderinc").write_text(progress_inc)
        (isolated / "wechat/boot_overlay.gdshader").write_text(
            (source / "export/wechat-smoke/source/boot_overlay.gdshader")
            .read_text()
            .replace("res://smoke/", "res://wechat/")
        )
        shutil.copy2(source / "export/wechat-smoke/host/startup.jpg", isolated / "wechat/startup.jpg.bin")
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
        try:
            config = (source / "project.godot").read_text()
            config = config.replace("[application]", "[application]\nconfig/use_custom_user_dir=true\nconfig/custom_user_dir_name=" + json.dumps(isolated.name), 1)
            (isolated / "project.godot").write_text(config)
            (isolated / "onboarding-isolation.json").write_text(json.dumps({"directory": str(user_dir), "owner": owner}))
            imported = subprocess.run([binary, "--headless", "--path", str(isolated), "--editor", "--import"],
                                      capture_output=True, text=True, timeout=180)
            (evidence / "import.log").write_text(imported.stdout + imported.stderr)
            shutil.copy2(isolated / "shared/platform.gd", evidence / "platform-used.gd")
            shutil.copy2(cache / "global_script_class_cache.cfg", evidence / "global_script_class_cache.cfg")
            if imported.returncode != 0 or "SCRIPT ERROR" in imported.stdout + imported.stderr:
                return 1
            command = [binary, "--path", str(isolated), "--rendering-method", "gl_compatibility"]
            if args.headless:
                command.append("--headless")
            else:
                command += ["--fixed-fps", "60"]
            command += ["--log-file", str(evidence / "engine.log"), "--script", args.script]
            if args.render_only:
                command += ["--", "--render-only"]
            completed = subprocess.run(command, capture_output=True, text=True, timeout=float(os.environ.get("ONBOARDING_OFFLINE_TIMEOUT", "240")))
            transcript = completed.stdout + completed.stderr
            (evidence / "offline.log").write_text(transcript)
            (evidence / "command.json").write_text(json.dumps({"command": command, "exit": completed.returncode}, indent=2))
            print(f"exit={completed.returncode}")
            if completed.returncode != 0 or "SCRIPT ERROR" in transcript or "ERROR:" in transcript:
                return 1
            if args.script == DEFAULT_SCRIPT and not re.search(
                r"^ONBOARDING_WECHAT_OFFLINE mounts=.* failures=0$", transcript, re.MULTILINE
            ):
                print("Missing successful completion of the offline suite", file=sys.stderr)
                return 1
            return 0
        except subprocess.TimeoutExpired as exc:
            stage = "import" if "--import" in exc.cmd else "offline"
            transcript = (exc.stdout or b"") + (exc.stderr or b"")
            message = f"{stage} timed out after {exc.timeout}s"
            (evidence / f"{stage}.log").write_text(transcript.decode(errors="replace") + "\n" + message + "\n")
            (evidence / "command.json").write_text(json.dumps({"command": exc.cmd, "exit": None, "timeout": exc.timeout}, indent=2))
            print(message, file=sys.stderr)
            return 1
        finally:
            remove_owned(user_dir, owner)


if __name__ == "__main__":
    raise SystemExit(main())
