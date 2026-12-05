import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from check_contracts import OLD_SKY, asset_errors


class GeneratedAssetsTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.assets = self.root / "godot/assets"
        self.assets.mkdir(parents=True)
        (self.assets / "tile.png").write_bytes(b"output")
        (self.assets / "tile.png.import").touch()
        source = self.root / "art/tile.png"
        source.parent.mkdir()
        source.write_bytes(b"original")
        self.record = {"source": "art/tile.png", "sha256": hashlib.sha256(b"output").hexdigest(),
                       "sourceSha256": hashlib.sha256(b"original").hexdigest()}

    def errors(self):
        (self.assets / "manifest.json").write_text(json.dumps({"tile.png": self.record}))
        return list(asset_errors(self.root))

    def test_synced_pair_and_import_metadata(self):
        self.assertEqual(self.errors(), [])

    def test_stale_source_and_stale_output_are_independent(self):
        (self.root / "art/tile.png").write_bytes(b"changed")
        self.assertEqual(self.errors(), ["tile.png: source digest differs for art/tile.png"])
        (self.assets / "tile.png").unlink()
        self.assertIn("tile.png: missing or differs from generated manifest", self.errors())

    def test_retired_runtime_copy_and_lone_sidecars(self):
        for suffix in (".png", ".png.import", ".gdshader.uid"):
            (self.assets / ("retired" + suffix)).touch()
        self.assertEqual(len(self.errors()), 3)
        self.assertTrue(all("orphan" in e for e in self.errors()))

    def test_documentation_and_retired_sky_are_not_production_sources(self):
        for source, message in (("docs/design/panel.png", "non-production source"), (OLD_SKY, "retired background")):
            with self.subTest(source=source):
                self.record["source"] = source
                self.assertTrue(any(message in e for e in self.errors()))
