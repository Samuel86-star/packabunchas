"""Build the station’s production cues, or just the two-note opening bell."""
import argparse
from pathlib import Path
from runpy import run_path


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--level-start-only", action="store_true", help="Rebuild only the opening bell")
    args = parser.parse_args()
    builder = Path(__file__).resolve().parents[3] / "audio/build_storybook_audio.py"
    recipes = run_path(str(builder))
    if args.level_start_only:
        recipes["build_convoy_level_start_only"]()
    else:
        recipes["build_convoy_sfx"]()
