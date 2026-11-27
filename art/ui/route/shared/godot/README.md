# Godot 四站徽章绘制源

桥面圆徽章、信号接线盘、卡榫仪盘、信号灯编组徽章沿用五站封板时的 Canvas 绘制源。各站源文件导出四态与一个独立动作签，每格 192×192 像素。关号、「出发」和「继续」由客户端绘制。

运行 `node godot/tools/export_station_badges.mjs` 从可编辑绘制源重新导出四套透明图集。制图环境使用 Playwright Chromium，已安装在其他路径时可通过 `PLAYWRIGHT_MODULE` 指定模块。运行客户端只读取已导出的 PNG，素材同步入口为 `node godot/tools/sync_assets.mjs`。

[五站定稿](../../../../concepts/route/five-level-select-final-390.png) · [资源拆分清单](../../../../../docs/dev/route/production-handoff.md)
