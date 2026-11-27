# 大厅 · 原拼装方向的状态与尺寸图册

[五玩法大厅的首访与回访美术母版](../legacy-art/README.md)已获认可。本目录记录原拼装大厅方向的 imagegen 状态示意，实际运行画面见[正式拼装大厅图册](../runtime/index.html)。

本轮按旧封面、状态图、尺寸图的内容，使用已认可[新大厅稿](../../../../assets/art/journal-source/home/handmade/approved-lobby-reference.png)重绘。保留原文件路径以替代旧图；目录名 runtime / screenshots 不代表实际运行截图。

- [完整图册](index.html)
- [封面](../../../maintenance/repo-cleanup-audit.md#archive-0725)：完成12关，继续第13关。
- [六状态总图](../../../maintenance/repo-cleanup-audit.md#archive-0739)：初次进入、待机氛围、旅途中、跨章继续、全部通关、存档保护。
- [尺寸对照图](../../../maintenance/repo-cleanup-audit.md#archive-0738)：390×844及320×568，分别生成，共12张，按2倍像素导出。
- [全部单图](screenshots/)
- [来源与校验](manifest.json) · [原始图与提示词](../../../../assets/art/reference/home-state-atlas/README.md)

主视觉、CTA、预告、底部三导航顺序沿用认可稿。全部通关改为旅途回忆；存档保护保留不可保存提醒。待机图是表情关键帧，不证明动效已经实现。第25关陨石立交属于未来扩充的示例，不重新定义正式60关。

小屏为独立生成构图；等比例输出，仅裁去生成器比例误差导致的少量边缘，不拉伸。所有控件均在导出图中核对可见；触区、性能和微信实机尚未验证。新状态扩展图未替代主稿的用户认可记录。

只重排本图册：

`node demo/tests/home-design-atlas.mjs`

需要已有Playwright环境。真实游戏采集脚本排除本组，防止旧实装画面覆盖新设计。未修改游戏代码或玩家存档；图片不可作为整屏运行背景。
