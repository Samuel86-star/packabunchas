# 手作界面 · 当前生产源素材

本目录保留正式导出依赖、独立玩法仍需复现的生产源图，以及对应提示和来源清单。正式 journal 运行清单现为 30 张图；数量和字节以导出 manifest 与实际构建为准。字体及其授权统一见 [assets/fonts](../../fonts/README.md)。

- 实际生产依赖以 [journal-art.js](../../../demo/journal-art.js) 为准，通过 [build-journal.mjs](../build-journal.mjs) 导出至 `assets/art/journal-native/`；构建校验源图哈希、裁切范围与预算。
- `prompts.json` 和各系统 manifest 记录当前源素材的生成信息。已经被替代的整屏概念页、旧背景、展示缩略图、预切片和旧字体子集已清理；不因曾经获批或用于讨论而永久保存。
- `play/handmade/approved-dual.png` 仍是当前 `journal-washes` 的布料色彩采样母版，属于有效生产输入，不能仅凭名称判断废弃。
- 当前源图、原始生成提示与生成文件标识保留。已清理的祖先概念图不再伪装为可用文件引用，必要溯源仅记录原哈希。
- 当前界面见[游戏设计图册](../../../docs/game-design/index.html)，长期规范见[美术规范](../../../docs/art-direction/README.md)，删除明细见[清理审计](../../../docs/maintenance/cleanup-audit.md)。跨星飞行复用正式图层，无独立旧概念目录。

重新导出：项目根目录执行 `node assets/art/build-journal.mjs`，使用现有 sharp 与 pngquant 环境；随后执行 `node spikes/wechat-minigame/build.mjs` 同步微信工程。

船舱拼装通过 `demo/packing-art.js` 进入同一 journal 链。六张 `pk-*` PNG 从 `demo/assets/packing/` 交付物按原字节复制，生产源、认可母版和提示保留；不重新压缩或装入整屏预览。正式 `play-single.png`、`cabin-tall.png`、`cabin-complete.png` 已从 journal-native 与微信 journal 包退除。共用纸签/工具迁至 pk-paper-panel/pk-leather-button，旧渲染接口也使用新壳与材质。

独立一期切片使用 pk-cabin-single；陨石立交与研究设计预览为保持旧坐标，直接读取保留的 `play/handmade/single-ui.png`，该源图不进入正式微信包。星港编队现有 WebP 保持原字节，其独立导出工具从保留源图和原裁切/缩放/量化参数重建输入；运行清单保留旧中间产物哈希以供追溯。并未把旧 PNG 改名挪出预算。

正式导出共 4,242,599 B，其中 journal 图片 4,062,657 B、journey 材质 179,942 B；journal 加入口后 4,062,706 B，低于既有 4 MiB 预算。journey 材质、三套字体及授权、入口合计 723,932 B，低于既有 1.5 MiB 预算。估算全部 UI 解码 69.53 MiB 为账面值，非真机峰值。预算阈值未提高。

当前材料导出：`home/handmade/build-materials.mjs` 保留已认可拼装岛、菜单及预告，只装配无字标题、皮革主按钮和底栏；`play/packing/build-materials.mjs` 导出纸签、口袋和带独立工具／主按钮／灯笼裁切的皮革图集。后者三图放入既有 journey-assets，调用方依清单加载；动态字与伙伴仍由代码绘制。两个导出脚本先运行，再运行 `node assets/art/build-journal.mjs`。
