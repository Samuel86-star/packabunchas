# 设置与玩法说明 · 当前入口

当前客户端已使用三项偏好平铺的共用设置：浏览页为「航行设置」，局内为「菜单」，不再先进入设置子页。船舱保留重玩确认，其他玩法的说明和重玩边界见[设置方案](../../settings/flow.md)。当前正式构建与星讯独立试玩的两档画面统一见[共用设置运行验收](../../../review/settings/README.md)，实体微信手机仍待验收。

Godot 的大厅「设置」、选关菜单、P01 局内菜单与重玩确认使用和玩法说明一致的暖纸弹窗。大厅设置和玩法说明的面板内出口统一为底部「返回游戏」，宽度与选关菜单的「玩法说明」一致，分别恢复大厅或原选关位置。局内的返回按钮与同菜单的「玩法说明」同宽。 [Godot 双尺寸验收](../../../review/settings/README.md#godot-设置)

本目录下列图片与采集记录来自此前客户端，保留当时的素材与数据；其中旧设置子页不能作为新版菜单的现行画面或验收基准。

- [此前采集图册](index.html)
- [封面](../../../maintenance/repo-cleanup-audit.md#archive-0084)
- [状态图](states-sheet.png)：5 个真实状态，390 × 844。
- [尺寸图](sizes-sheet.png)：同一批状态在 390 × 844 和 320 × 568 下分别采集。
- [采集记录与图片校验值](../../shared/screenshots.json)
- [玩法与系统规则](../../shared/systems.md)

当前微信工程的浏览器 Canvas 适配层 · 隔离存档 · 非微信手机实机。采集时间：2026-11-09T04:58:30.406Z。尚未进行微信实体手机验收。静态图不证明动效或帧率，动态计数不可烘焙进游戏素材。

原共用图册刷新工具：在项目根目录运行 `GAME_URL=http://127.0.0.1:8769 node demo/tests/current-guide-browser.mjs`，自动构建、采集并更新 5 组运行图册；不会覆盖大厅、关卡地图与船舱设计图册，也不生成新版共用菜单验收页。仅重排现有截图可运行 `node demo/tests/current-guide-sheets.mjs`，不会改变采集时间。两者均需要现有 Playwright 环境。

生产源素材、提示词及授权统一见 [素材目录](../../../../assets/art/journal-source/README.md)，美术参考图见 [参考目录](../../../../assets/art/reference/README.md)。当前设置画面以以上共用验收入口为准；游戏素材入口为 [journal-art.js](../../../../demo/journal-art.js)。
