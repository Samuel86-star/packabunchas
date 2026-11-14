# 拼合星图 · 代表题设计源

本目录提供 J01／J03／J04／J07／J21 五道代表题的确定性设计证据，不是 22 关正式生产包，也不修改运行题库或 `ui-art`。

## 来源与状态

- `j01/j03/j04/j07/j21.png`：built-in imagegen 制作的无文字净图，见 `generation-prompts.json`。后续帧只做确定性裁剪，不重新生成。
- `cut-config.json`：净图哈希、片 ID、来源单元、互补边、初向和预置等机器可核验数据。
- `design-data.mjs`：真实片身份、固定乱序、提示顺序、观察／关系短句、首教与合法动作图。当前包含 109 个可重放状态。
- `design-transactions.mjs`：盘面键、提示键、首次免费／分享／广告账本、待领取补发，以及非阻断重玩、完成和坏档恢复的纯状态机；无任何宿主 IO。
- `design-validation.mjs`：切分邻接、分页、完整撤销、主动揭示、同目标转向、候选索引、反例与定向变异检查。

## 当前 planning 输出

现行 10 张低保真由[专用生成器](../../../../../demo/tools/star-chart-puzzle-planning/README.md)输出：

1. `demo/tools/star-chart-puzzle-planning/export-data.mjs` 直接读取本目录数据、事务和源图，先校验再导出。
2. `planning-panels.mjs` 只绑定面板与状态 ID。
3. `render.py` 全量生成 PNG 和 `lowfi-manifest.json`，先写临时目录供目检，再显式发布。
4. `demo/tests/star-chart-planning-*.test.mjs` 分别验证事务、数据、渲染、正式文件与链接。

## 历史工具

- `render.mjs`、`sync-design.mjs` 与 `demo/tests/star-chart-design-atlas.mjs` 属于旧 Canvas 图册工具，保留历史身份，不再作为现行 planning PNG 的来源。
- `ui-reference.png` 只追溯旧界面风格，不是当前布局。
- `ui/journal.ttf` 的字体来源与 OFL 见 `ui/font-source.json`；新 Pillow 生成器使用生成器 README 所述系统字体。
- [22 关生产任务书](art-production-prompt.md)规定后续净图、切分、逐片提示和资源交付。

这些源文件证明代表题的可追踪几何、状态与恢复语义，不证明真实运行、最近槽算法、真机触控、存档 IO、宿主广告／分享、微信性能、真人体验或用户美术认可。
