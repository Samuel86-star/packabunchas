# 拼合星图 · 代表题设计源

本目录服务JG-01～JG-12当前设计复核，不是22关正式生产包。J04/J07/J21贯穿交互分镜，J01/J03用于首教内容。各题参数来自策划，不改题库或运行逻辑。

- `j01/j03/j04/j07/j21.png`：built-in imagegen制作的无文字净图，见`generation-prompts.json`。本轮查看原图后冻结，后续帧仅确定性裁剪，不重新生成。
- `ui-reference.png`：本轮生成使用的原界面风格来源，不是当前布局；保留以追溯提示和构图。
- `design-data.mjs`：片身份、互补边、初向、预置、固定乱序、提示优先清单与动作生成的状态图。
- `cut-config.json`：净图哈希、每片来源单元坐标、边/朝向/预置等机器可核验数据；凸部可延伸至相邻单元，实际轮廓由`render.mjs:piecePath`定义。
- `render.mjs`：仅文档排版；图像与边形同时顺时针变换，静态底材与动态文字分开。不是正式加载器或游戏输入实现。
- `design-validation.mjs`：状态转移、切分邻接、分页/选择、完整撤销快照、提示有效性与定向变异检查。
- `ui/journal.ttf`：LXGW WenKai按本轮文案子集化；来源、OFL与字形列表见`ui/font-source.json`，配方`prepare-font.py`。
- `sync-design.mjs`：生成切分配置、状态表、布局规格和当前源清单。默认输出到临时目录，`--source` 刷新源清单及工具夹具。导出器为 `demo/tests/star-chart-design-atlas.mjs`。
- [22关生产任务书](art-production-prompt.md)：净图、切分、逐片提示和资源交付。代表题工具与历史图册见[研发接入](../../../../../docs/dev/gameplay/star-chart-puzzle/README.md)。

背景复用指定`handmade/watercolor-sky.png`；纸、皮革与图标暂引用现有packing素材和绘制函数，不复制/修改旧资源，不宣称五玩法共享资源规划已完成。来源依赖均入`source-manifest.json`。

本图册证明代表题的可追踪几何与可见状态；不宣称22题素材完整、用户美术认可、真实触控、存档或微信性能通过。Canvas裁剪重组的抗锯齿差异记录在图册导出报告，与正式运行像素重建验收分开。
