# 关卡地图共用母版图层

本目录为设计图册的可复用源素材，不是游戏生产接入。五类岛屿由内置imagegen从既有示意分离，UI容器复用同一张图集；不按状态重新生成整页。

- `manifest.json`：输入来源、图层尺寸与哈希。
- `prompts.json`：提取与透明背景处理提示词。
- `references/`：本次提取使用的完整输入参考，保留来源链；当前整页图见 `docs/game-design/route/`。
- `route-journal.ttf`、`font.json`、`OFL.txt`：从已有、哈希验证的霞鹜文楷源文件生成的设计专用子集，不修改游戏字库。

指定背景沿用 `assets/art/journal-source/play/handmade/watercolor-sky.png`，没有新画背景。`demo/tests/route-design-atlas.mjs`仅排版并导出文档图册，不加载游戏、不读写存档。生成岛屿的细节与实际关卡几何并不构成相等关系。
