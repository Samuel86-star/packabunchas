#!/usr/bin/env python3
"""Focused checks for artifact identity, refusal boundaries and lossless exports."""
import copy
import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from PIL import Image
import chart_art_batch as tool


class ChartArtBatchTests(unittest.TestCase):
    def test_output_rejects_repository_existing_and_symlink(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            for path in (tool.ROOT / 'art/new-review', root):
                with self.assertRaises(ValueError):
                    tool.safe_output(path, [])
            (root / 'link').symlink_to(tool.ROOT, target_is_directory=True)
            with self.assertRaises(ValueError):
                tool.safe_output(root / 'link/new-review', [])
            with self.assertRaises(ValueError):
                tool.safe_output(root / 'new', [root / 'new/source.png'])
            self.assertEqual(tool.safe_output(root / 'fresh', []), root.resolve() / 'fresh')

    def test_discovery_refuses_unknown_duplicate_and_unmatched_images(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            images, levels = root / 'images', root / 'levels'
            images.mkdir(); levels.mkdir()
            (levels / 'level.json').write_text('{"id":"jigsaw:30"}')
            (images / 'j30.png').touch()
            self.assertEqual(len(tool.discover_batch(images, levels)['entries']), 1)
            for filename in ('j29.png', 'ch5-j30.png', 'notes.txt'):
                path = images / filename
                path.touch()
                with self.assertRaises(ValueError):
                    tool.discover_batch(images, levels)
                path.unlink()
            (levels / 'duplicate.json').write_text('{"id":"jigsaw:30"}')
            with self.assertRaises(ValueError):
                tool.discover_batch(images, levels)

    def test_all_30_share_schema_and_j30_has_no_invented_global_number(self):
        paths = sorted((tool.ROOT / 'docs/review/level-design-staging/star-chart-puzzle/levels').glob('*.json'))
        raws = [json.loads(path.read_text()) for path in paths]
        puzzles = tool.convert(raws)
        self.assertEqual(len(puzzles), 30)
        for raw, puzzle in zip(raws, puzzles):
            self.assertEqual(puzzle['number'], int(raw['id'].split(':')[1]))
            self.assertEqual(puzzle['chapterId'], (puzzle['number'] - 1) // 6 + 1)
            self.assertEqual(puzzle['pageSize'], 3)
            self.assertEqual([p['id'] for p in puzzle['pieces'] if p['clues']],
                             [p['id'] for p in puzzle['pieces'] if p['id'] not in puzzle['preset']])
        j30 = next(p for p in puzzles if p['id'] == 'J30')
        self.assertIsNone(j30['globalNo'])
        self.assertEqual(j30['number'], 30)

    def test_lossless_export_reads_actual_pngs_and_rejects_gap(self):
        # Synthetic pixels are a unit-test fixture, not proposed artwork.
        image = Image.new('RGBA', (8, 8))
        image.putdata([(n, (n*3)%256, (n*7)%256, 255) for n in range(64)])
        pieces = [{'id': 'a', 'col': 0, 'row': 0}, {'id': 'b', 'col': 1, 'row': 0}]
        paths = {p['id']: [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]] for p in pieces}
        with tempfile.TemporaryDirectory() as temp:
            target = Path(temp)
            proof = tool.cut_and_reconstruct(image, pieces, paths, target, 2, 1)
            self.assertEqual(proof['maxChannelError'], 0)
            self.assertEqual(Image.open(target/'reconstructed.png').tobytes(), image.tobytes())
        paths['b'] = [[.4,-.5],[.5,-.5],[.5,.5],[.4,.5]]
        with tempfile.TemporaryDirectory() as temp:
            with self.assertRaisesRegex(ValueError, 'uncovered'):
                tool.cut_and_reconstruct(image, pieces, paths, Path(temp), 2, 1)

    def test_cut_identity_excludes_wording_and_source_paths(self):
        raw = json.loads((tool.ROOT/'docs/review/level-design-staging/star-chart-puzzle/levels/ch5-j30.json').read_text())
        puzzle = tool.convert([raw])[0]
        def digest(p):
            return hashlib.sha256(tool.json_bytes(tool.cut_identity(p, (1200,1600), {}))).hexdigest()
        changed = copy.deepcopy(puzzle)
        changed['title'] = '不同标题'
        changed['pieces'][0]['clues'] = ['不同提示']
        changed['image'] = '/some/other/path.png'
        self.assertEqual(digest(puzzle), digest(changed))
        changed['pieces'][0]['edges']['right'] *= -1
        self.assertNotEqual(digest(puzzle), digest(changed))


if __name__ == '__main__':
    unittest.main()
