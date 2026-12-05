# Runtime font sources

`star-journal.ttf` and `storybook-display-runtime.ttf` contain the current native and
WeChat UI repertoire (see the codepoint lists in `manifest.json`). Both retain their original
pinned OFL sources. Storybook remains a static Noto Serif SC weight-600 instance;
all 208 glyphs from the approved subset have identical outlines and horizontal
metrics after the coverage expansion. Packing, Chart and Convoy now share Star
Journal: their former subsets use the same pinned WenKai Regular, weight 400,
1000-unit em and 928/-256 ascent/descent. All 627/1010/615 shared codepoints,
respectively, have identical decomposed outlines and horizontal metrics. The
former chart face was dynamically loaded, not dead; its runtime load is now
explicitly redirected to the shared face. Current runtime text is checked by
the coverage gate rather than assuming every historical subset character is
still displayed. The three source subsets remain production/design inputs
(chart rendering and signed catalogs, packing recipes, convoy's shared demo
package); their generated Godot copies and import caches are removed by sync.
Arrival remains the loading face; Dock Display remains the home/settings face.
WeChat uses an explicit, scene-owned Star Journal fallback, with OS
fallback disabled. No font is installed on the operating system.

The ↻ rotation glyph is absent from both original sources. Its real Noto Sans
Math outline is retained in the tiny production donor `runtime-symbols.ttf`,
then decomposed and scaled to each recipient em by `runtime_symbols.py`.
`runtime-symbols.json` records its source, exact SHA-256 and OFL license. The
unused upstream downloads stay outside the repository. The donor and its
recipe are build inputs, not another runtime font. Its license is synchronized
into Godot along with the existing font licenses.

Rebuild using build-only fontTools and the upstream files whose hashes are
pinned in the recipes/manifests:

```sh
node art/fonts/collect-runtime-glyphs.mjs
python3 art/fonts/build-runtime-symbols.py /path/to/NotoSansMath-Regular.ttf
python3 art/fonts/build-subset.py /path/to/LXGWWenKai-Regular.ttf
python3 art/fonts/build-subset.py /path/to/LXGWWenKai-Regular.ttf --chart
python3 art/fonts/build-storybook-subset.py '/path/to/NotoSerifSC[wght].ttf'
node godot/tools/sync_assets.mjs
node --test godot/export/wechat/tests/font-coverage.test.mjs
```

When regenerating a shared font, update its dependent source catalog hash and
byte count; retain any previous approved hash as provenance. The signed chart and shared UI use identical Storybook Display bytes. Chart Journal retains its approved glyphs and includes every production chart title and piece clue. The build gate reads the actual sfnt `cmap` tables from staged font files,
checks every non-ASCII runtime string plus printable ASCII (including digits),
and fails with the missing codepoint and source file. Manifest codepoint lists
cannot bypass this check. It scans native scenes/scripts/resources and the
staged WeChat adapter, including generated level catalogs and dynamic labels.
