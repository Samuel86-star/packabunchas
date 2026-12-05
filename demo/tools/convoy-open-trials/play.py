#!/usr/bin/env python3
"""Run an isolated native trial; no campaign files or player progress are changed."""
import argparse
from contextlib import ExitStack
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile


def remove_owned_user_data(directory, marker, owner):
    if marker.is_file() and marker.read_text() == owner:
        shutil.rmtree(directory)


def main(trial_choices=("C09", "C21", "C30"), fixture_name="levels.json", enable_hints=False):
    parser = argparse.ArgumentParser(description="原生开放试题（不显示答案；临时进度退出即丢弃）")
    parser.add_argument("trial", choices=trial_choices)
    parser.add_argument("--width", type=int, choices=[320, 390], default=390)
    parser.add_argument("--verify", type=Path, help="开发检查：输出截图与断言报告到指定目录")
    parser.add_argument("--timeout", type=int, help="可选自动关闭秒数；开发检查默认 60，手动试玩无限时")
    parser.add_argument("--fixture", type=Path, help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.timeout is not None and args.timeout < 1:
        parser.error("--timeout 必须大于零")
    here = Path(__file__).resolve().parent
    source = here.parents[2] / "godot"
    binary = os.environ.get("GODOT_BIN") or shutil.which("godot")
    if not binary:
        parser.error("找不到 Godot；请设置 GODOT_BIN")
    if not (source / ".godot/global_script_class_cache.cfg").is_file():
        parser.error("请先按 godot/README.md 完成原生资源导入")
    fixture_bytes = (args.fixture or here / fixture_name).read_bytes()
    levels = json.loads(fixture_bytes)
    if isinstance(levels, dict):
        levels = [levels]
    authored = next(level for level in levels if level.get("trialId", f'C{int(level["id"]):02}') == args.trial)
    # Only runtime rule fields cross into the playable process. Author notes,
    # witnesses and counterexamples are never loaded in normal play.
    fields = ("id", "trialLabel", "w", "h", "ships", "order", "exit", "blocks", "fixed", "junctions", "stops", "initial", "budget", "revision", "rulesVersion", "levelVersion")
    if enable_hints:
        fields += ("hints", "hintTracks")
    level = {key: authored[key] for key in fields if key in authored}
    level.update(title=authored.get("title", "开放试题"), rulesVersion="isolated-open-trial", revision=1,
                 ceremony_tier="standard")
    level.setdefault("hintTracks", {})
    with tempfile.TemporaryDirectory(prefix="convoy-open-trial-") as directory, ExitStack() as cleanup:
        isolated = Path(directory)
        # Runtime-only symlinks reuse production assets. The project settings,
        # script cache metadata and logs live in the temporary tree.
        for child in source.iterdir():
            if child.name not in (".godot", "project.godot"):
                (isolated / child.name).symlink_to(child, target_is_directory=child.is_dir())
        cache = isolated / ".godot"
        cache.mkdir()
        for name in ("global_script_class_cache.cfg", "uid_cache.bin"):
            if (source / ".godot" / name).exists():
                shutil.copy2(source / ".godot" / name, cache / name)
        (cache / "imported").symlink_to(source / ".godot/imported", target_is_directory=True)
        height = 568 if args.width == 320 else 844
        config = (source / "project.godot").read_text()
        if sys.platform == "darwin":
            data_root = Path.home() / "Library/Application Support"
        elif os.name == "nt":
            data_root = Path(os.environ["APPDATA"])
        else:
            data_root = Path(os.environ.get("XDG_DATA_HOME", str(Path.home() / ".local/share")))
        # Godot sanitizes absolute paths and '..' in custom_user_dir_name.
        # Reserve a unique owned directory, check its marker in the native host,
        # and remove it only after the child process has exited.
        user_dir = data_root / isolated.name
        user_dir.mkdir(parents=True, exist_ok=False)
        marker = user_dir / ".open-trial-owner"
        marker.write_text(str(isolated))
        cleanup.callback(remove_owned_user_data, user_dir, marker, str(isolated))
        config = config.replace('[application]', '[application]\nconfig/use_custom_user_dir=true\nconfig/custom_user_dir_name=' + json.dumps(isolated.name))
        config = config.replace('window/size/viewport_width=720', f'window/size/viewport_width={args.width}')
        config = config.replace('window/size/viewport_height=1280', f'window/size/viewport_height={height}')
        (isolated / "project.godot").write_text(config)
        (isolated / "trial.json").write_text(json.dumps(level))
        (isolated / "isolation.json").write_text(json.dumps({"directory":str(user_dir),"owner":str(isolated),"fixtureSha256":hashlib.sha256(fixture_bytes).hexdigest()}))
        shutil.copy2(here / "play.gd", isolated / "open_trial.gd")
        command = [binary, "--path", str(isolated), "--log-file", str(isolated / "godot.log"), "--script", "res://open_trial.gd", "--resolution", f"{args.width}x{height}", "--", str(args.width)]
        if args.verify:
            args.verify = args.verify.resolve()
            args.verify.mkdir(parents=True, exist_ok=True)
            (isolated / "audit.json").write_text(json.dumps(authored))
            command.extend(["--verify", str(args.verify)])
        print(f"{args.trial} · 拖动铺轨 / 撤销 / 试运行；R 重开，Esc 或左上返回退出。临时进度不保存。", flush=True)
        process = subprocess.Popen(command)
        try:
            return process.wait(timeout=args.timeout or (60 if args.verify else None))
        except (KeyboardInterrupt, subprocess.TimeoutExpired):
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
            return 130


if __name__ == "__main__":
    raise SystemExit(main())
