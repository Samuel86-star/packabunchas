# 当前生产来源

这些目录保存 Godot 仍使用的生产输入、导出切件及必要来源证据。目录整理不改图像、字体或音频字节，也不代表重新签收玩法或美术。

- `packing/`、`star-letter-weaving/`：按玩法保存源件，原 `demo/assets/` 的导出文件集中在各自 `exports/`。
- `star-chart-puzzle/`：拼图图片、切割配置与设计数据；`cut-config.json` 原字节锁定。签收清单里的旧路径由 `signed-sources.json` 解释；`signed-recipes/*.txt` 是签收时脚本快照，不是可执行入口。
- `settings/`：仅六项当前设置 PNG 的六张源图、两组生成提示与两个用户参考。当前导出在 `../ui/settings/`，无需旧全量 journal 构建链。
- `bridge-workshop/`、`home/`、`album/`、`friends/`、`route/` 与 `handmade/`：保留本轮确认需要的参考、母版和来源记录；源资料不等于当前游戏运行文件。
- 字体及 OFL 统一在 `../fonts/`，音乐和船舱声音在 `../audio/`。同字节的 Packing Journal 只保留一个字体文件。

两个签收材料输入移为 `packing/approved-mobile-controls.png` 与 `starport-convoy/approved-board.png`，保持原图 SHA。生成器实际读这些生产副本，文档图片继续承担说明职责。

旧 Web 独有的 `build-journal.mjs`、`build-packing.mjs`、`resource-budget.mjs` 不作为生产入口迁入。旧设置大面板、标题/按钮底板、拨杆/仪表、剪贴板及旧控件整图不在六项设置资产的依赖闭包中，按退休项记录，不拉回这些导出链。原件本轮均保留。

部分原始来源清单保留了生成时的工具名称、旧 Web 使用记录及已归档设计引用；这些是历史来源信息，不是当前构建依赖。当前构建以 `godot/tools/sync_assets.mjs` 和实际生成器读取为准。
