#!/usr/bin/env python3
"""One-beat stop benchmarks; production scene with disposable owned user data."""
from play import main

if __name__ == "__main__":
    raise SystemExit(main(trial_choices=("S01", "S02"), fixture_name="stop-levels.json", enable_hints=True))
