import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from check_contracts import (CATALOGS, DESIGN, FEATURES, OLD_SKY, asset_errors,
                             catalog_guide_errors, documentation_errors, level_book_errors)


class DocumentationTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        for name in ("AGENTS.md", "Readme.md", "godot/README.md"):
            self.write(name)
        self.write("Readme.md", "[设计](docs/game-design/README.md)")
        for folder in FEATURES:
            self.write(f"{DESIGN}/{folder}/README.md")
        self.write(f"{DESIGN}/shared/systems.md")
        self.write(f"{DESIGN}/shared/planning/gesture-hints/README.md")
        self.write(f"{DESIGN}/gameplay/README.md", "\n".join(f"[站点]({s}/README.md)" for s in CATALOGS))
        self.write(f"{DESIGN}/README.md", "\n".join(f"[入口]({f}/README.md)" for f in FEATURES))

    def write(self, name, text=""):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return name

    def test_local_links_images_and_headings_only(self):
        self.write("docs/带 空格.md", '## 标题 A\n<a id="archive-001"></a>')
        self.write("AGENTS.md", """[规则](docs/带%20空格.md#标题-a) [证据](<docs/带 空格.md#archive-001>)
[外部](https://example.com) `[示例](missing.md)`
~~~md
[示例](missing.md)
~~~
![截图](missing.png)
[失效](docs/带%20空格.md#旧标题)
""")
        self.assertEqual(list(documentation_errors(self.root, [])), [
            "AGENTS.md:6: broken local link missing.png",
            "AGENTS.md:7: missing anchor docs/带 空格.md#旧标题",
        ])

    def test_missing_guide_and_orphaned_feature_are_distinct(self):
        (self.root / DESIGN / "settings/README.md").unlink()
        hub = self.root / DESIGN / "README.md"
        hub.write_text(hub.read_text().replace("[入口](loading/README.md)", ""))
        errors = list(documentation_errors(self.root, []))
        self.assertIn(f"{DESIGN}/settings/README.md: missing guide", errors)
        self.assertIn(f"{DESIGN}/README.md: missing feature link to {DESIGN}/loading/README.md", errors)

    def test_example_heading_does_not_mask_a_broken_section_link(self):
        self.write("AGENTS.md", "[说明](#旧标题)\n```md\n## 旧标题\n```\n")
        self.assertEqual(list(documentation_errors(self.root, [])), [
            "AGENTS.md:1: missing anchor #旧标题",
        ])

    def test_one_current_guide_per_screen_and_station(self):
        old = self.write(f"{DESIGN}/gameplay/packing/planning/PRD.md")
        second = self.write(f"{DESIGN}/home/lobby-flow.md")
        copy = self.write(f"{DESIGN}/gameplay/packing/planning/PRD-backup.md")
        errors = list(documentation_errors(self.root, [old], [second, copy]))
        self.assertCountEqual([e.split(":")[0] for e in errors], [old, second, copy])

    def test_research_approvals_licenses_and_level_cards_are_not_guide_copies(self):
        names = [self.write(f"{DESIGN}/{path}") for path in (
            "research/2026-12-12-test.md", "research/interface-copy.md",
            "gameplay/star-chart-puzzle/planning/album-wallpaper/approval-2026-12-12.md",
            "home/LICENSE.md", "gameplay/packing/planning/level-design/cards/P01.md")]
        self.assertEqual(list(documentation_errors(self.root, names[:2], names[2:])), [])

    def test_budget_counts_existing_files_including_untracked_outside_docs_once(self):
        pages = [self.write(f"art/guide-{i}.md") for i in range(50)]
        self.assertEqual(list(documentation_errors(
            self.root, pages + ["deleted.md"], [pages[0], self.write("art/preview.png")])), [])
        extra = self.write("demo/extra.MD")
        errors = list(documentation_errors(self.root, pages, [extra]))
        self.assertEqual(len(errors), 1)
        self.assertIn("51/50", errors[0])
        self.assertIn(extra, errors[0])

    def test_missing_shared_reference_is_reported_at_the_single_hub(self):
        hub = self.root / DESIGN / "README.md"
        hub.write_text(hub.read_text().replace("[入口](shared/README.md)", ""))
        self.assertIn(f"{DESIGN}/README.md: missing feature link to {DESIGN}/shared/README.md",
                      list(documentation_errors(self.root, [])))

    def test_untracked_guide_also_checks_links_outside_the_core_hub(self):
        extra = self.write("art/ui/new.md", "[素材](retired.md)")
        self.assertEqual(list(documentation_errors(self.root, [], [extra])), [
            "art/ui/new.md:1: broken local link retired.md",
        ])

    def test_station_ranges_follow_the_runtime_catalog(self):
        rows = []
        for station, (prefix, asset, key) in CATALOGS.items():
            items = {"J01": {}} if key == "puzzles" else [{}]
            self.write(f"godot/assets/{asset}.tres", "data = " + json.dumps({key: items}))
            rows.append(f"| [玩法](gameplay/{station}/README.md) | {prefix}01–{prefix}01 |")
        self.write(f"{DESIGN}/README.md", "\n".join(rows))
        self.assertEqual(list(catalog_guide_errors(self.root)), [])
        self.write("godot/assets/convoy-play/levels.tres", 'data = {"levels":[{},{}]}')
        errors = list(catalog_guide_errors(self.root))
        self.assertEqual(len(errors), 1)
        self.assertIn("C01–C02", errors[0])

    def test_level_links_must_reference_real_display_numbers(self):
        book = f"{DESIGN}/gameplay/level-book.html"
        self.write(book, '<script id="data" type="application/json">[{"code":"C60"}]</script>')
        self.write("AGENTS.md", f"[有效]({book}#C60) [错号]({book}#C61)")
        self.assertEqual(list(documentation_errors(self.root, [])), [
            f"AGENTS.md:1: unknown client level {book}#C61",
        ])

    def test_generated_book_must_be_verified_by_the_authoritative_generator(self):
        name = f"{DESIGN}/gameplay/level-cards.mjs"
        self.write(name, 'if (process.argv[2] !== "--check") process.exit(1)')
        self.assertEqual(list(level_book_errors(self.root)), [])
        self.write(name, 'console.error("C60 stale"); process.exit(1)')
        self.assertEqual(list(level_book_errors(self.root)), ["Level book failed: C60 stale"])

    def test_versions_in_design_and_plans_in_index(self):
        tracked = [self.write(name) for name in (
            f"{DESIGN}/V2/image.png", f"{DESIGN}/settings/README-v2.md", f"{DESIGN}/changelog.md",
            "docs/superpowers/plans/next.md")]
        new = self.write(f"{DESIGN}/2026-12-12-loading.md")
        new_plan = self.write("docs/superpowers/plans/local.md")
        allowed = [self.write("docs/review/2026-12-12.md"), self.write(f"{DESIGN}/route/art/packing-12-to-13.md"),
                   "docs/superpowers/plans/deleted.md"]
        errors = list(documentation_errors(self.root, tracked + allowed, [new, new_plan]))
        self.assertCountEqual([e.split(":")[0] for e in errors], tracked + [new, new_plan])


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
