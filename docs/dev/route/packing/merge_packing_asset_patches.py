"""Merge the art and UI keyed patches without letting either edit the other rows."""

import argparse
import json
from pathlib import Path
from tempfile import NamedTemporaryFile

from check_packing_assets import LEDGER, RETAINABLE, check_ready_asset, project_file, require


PATCH_FIELDS = {
    'source_file', 'source_layers', 'size_px', 'anchor_px', 'recompose_rect_px',
    'export_file', 'sha256', 'evidence', 'status', 'source_gap',
}


def merge_rows(ledger, patch_file, owner):
    rows = {row['key']: row for row in ledger['assets'] if row['owner'] == owner}
    patch = json.loads(patch_file.read_text(encoding='utf-8'))
    require(set(patch) == set(rows), f'{patch_file}: keys must match the {owner} rows')
    for key, update in patch.items():
        require(set(update) == PATCH_FIELDS, f'{key}: unexpected or incomplete patch fields')
        row = {**rows[key], **update}
        status = row['status']
        if status == 'retained':
            require(key in RETAINABLE, f'{key}: cannot be retained')
            project_file(row['source_file'])
            project_file(row['evidence'])
        else:
            require(status in {'ready', 'pending'}, f'{key}: invalid status {status}')
            require(status == 'ready' or row['source_gap'], f'{key}: pending needs a source gap')
            if status == 'ready' or row['export_file']:
                check_ready_asset(row, ledger['canvas']['tile_target_px'])
        rows[key].update(update)
    return len(patch)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('scene_patch', type=Path)
    parser.add_argument('ui_patch', type=Path)
    args = parser.parse_args()
    original = LEDGER.read_bytes()
    ledger = json.loads(original)
    scene = merge_rows(ledger, args.scene_patch, '原画')
    ui = merge_rows(ledger, args.ui_patch, 'UI')

    with NamedTemporaryFile(mode='w', encoding='utf-8', dir=LEDGER.parent, delete=False) as stream:
        temporary = Path(stream.name)
        try:
            json.dump(ledger, stream, indent=2, ensure_ascii=False)
            stream.write('\n')
            stream.flush()
            temporary.chmod(LEDGER.stat().st_mode & 0o777)
            require(LEDGER.read_bytes() == original, 'ledger changed while preparing the merge')
            temporary.replace(LEDGER)
        finally:
            temporary.unlink(missing_ok=True)
    print(f'Merged {scene} art rows and {ui} UI rows. Spine rows unchanged.')


if __name__ == '__main__':
    try:
        main()
    except (KeyError, ValueError, OSError, TypeError) as error:
        raise SystemExit(str(error)) from error
