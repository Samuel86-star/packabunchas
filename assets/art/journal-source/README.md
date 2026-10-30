# 手作界面 · 当前生产源素材

本目录仅保留当前正式导出依赖的 22 张源图，以及对应的生成提示和来源清单。运行时使用其中裁切、缩放后的 26 张图。字体及其授权统一见 [assets/fonts](../../fonts/README.md)。

- 实际生产依赖以 [journal-art.js](../../../demo/journal-art.js) 为准，通过 [build-journal.mjs](../build-journal.mjs) 导出至 `assets/art/journal-native/`；构建校验源图哈希、裁切范围与预算。
- `prompts.json` 和各系统 manifest 记录当前源素材的生成信息。已经被替代的整屏概念页、旧背景、展示缩略图、预切片和旧字体子集已清理；不因曾经获批或用于讨论而永久保存。
- `play/handmade/approved-dual.png` 仍是当前 `journal-washes` 的布料色彩采样母版，属于有效生产输入，不能仅凭名称判断废弃。
- 当前源图、原始生成提示与生成文件标识保留。已清理的祖先概念图不再伪装为可用文件引用，必要溯源仅记录原哈希。
- 当前界面见[游戏设计图册](../../../docs/game-design/index.html)，长期规范见[美术规范](../../../docs/art-direction/README.md)，删除明细见[清理审计](../../../docs/maintenance/cleanup-audit.md)。跨星飞行复用正式图层，无独立旧概念目录。

重新导出：项目根目录执行 `node assets/art/build-journal.mjs`，使用现有 sharp 与 pngquant 环境；随后执行 `node spikes/wechat-minigame/build.mjs` 同步微信工程。
