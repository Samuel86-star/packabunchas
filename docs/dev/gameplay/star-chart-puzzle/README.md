# 拼合星图 · 研发接入

[玩法说明](../../../game-design/gameplay/star-chart-puzzle/README.md) · [交互契约](../../../game-design/gameplay/star-chart-puzzle/planning/interaction-contract.md) · [美术交付](../../../game-design/gameplay/star-chart-puzzle/ui-art/README.md) · [历史设计证据](../../../review/gameplay/star-chart-puzzle/design-atlas/README.md)

[J04 横签与 J21 分页索引接入清单](implementation-checklist.md)记录当前练习差异、同版验收快照和接入后复测。

代表题设计以5张净图、切分配置及可重放状态为基础。各片保持同源像素、唯一身份、互补边、预置和固定乱序。正式22关生产的输入字段、切片尺寸、提示绑定、资源包及逐关交付标准见[原画与切片生产任务书](../../../../assets/art/journal-source/play/star-chart-puzzle/art-production-prompt.md)。当前设计源、现行预览依赖及字体配方见[源素材目录](../../../../assets/art/journal-source/play/star-chart-puzzle/README.md)。

## 设计复核

从仓库根启动本地 HTTP 服务，打开[设计复核工具](../../../../demo/tools/star-chart-art-review/index.html)。工具沿用旧四工具构图来检查规则分镜与同源切分。归档和新导出分开维护。

- `node assets/art/journal-source/play/star-chart-puzzle/design-validation.mjs` 校验规则与切分。
- `node assets/art/journal-source/play/star-chart-puzzle/sync-design.mjs` 将切分配置、重放状态、布局规格与源素材清单写到命令打印的临时目录。加 `--source` 显式同步当前工具夹具和源清单。
- `node demo/tests/star-chart-design-atlas.mjs --audit` 用已有 Playwright 检查三尺寸、分镜点击及切分像素对照，输出到临时目录。`--probe` 为快速检查。
- `node demo/tests/star-chart-design-files.mjs` 校验历史导出物的原始哈希、当前源文件和文档链接。历史输入差异单独列出。

正式宿主的触控、存档、设备安全区和性能通过运行验收记录；当前UI母版的美术评审见 `ui-art`。
