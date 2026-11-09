# 局内图册 · 美术素材与来源

本目录保留图层、文档字体及 imagegen 提示来源。五个玩法的美术母版和来源清单各归 `docs/game-design/gameplay/<玩法>/ui-art/`。

- `components.json`及素材：来源和哈希，生产使用前核对适用范围。
- `prompts.json`、`correction-prompts.json`、各redraw目录：生成来源记录。旧output路径仅供追溯，已删除输出不是活跃依赖或验收清单。
- `manifest.json`：素材哈希与当前图册入口，不再列出旧33张交付。
- `replaced-inventory.json`：原批量任务的输入记录，不可用于重新发布旧布局。
- `journal.ttf`与`OFL.txt`：现有文档字体及许可，不改变游戏生产字体。

`demo/tests/gameplay-design-atlas.mjs` 读取 `demo/tools/gameplay-art-review/` 的三个区域规格，引用现行母版并将缩放检查输出到临时目录。船舱拼装及拼合星图使用独立的设计复核工具。
