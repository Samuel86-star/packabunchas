# 旅途相册与明信片 · 当前最终界面

照片卡以胶带贴在浮置纸面；未收集星球与碎片保留真实画面的磨砂预览，收集后逐步清晰。

以用户认可的当前 Demo 为视觉标准。本目录仅交付当前运行画面，封面、状态图、尺寸图与总览共用同一批截图。

- [系统图册](index.html)
- [封面](screenshots/390-album-partial.png)
- [状态图](states-sheet.png)：14 个真实状态，390 × 844。
- [尺寸图](sizes-sheet.png)：同一批状态在 390 × 844 和 320 × 568 下分别采集。
- [采集记录与图片校验值](../../shared/screenshots.json)
- [玩法与系统规则](../../shared/systems.md)

当前微信工程的浏览器 Canvas 适配层 · 隔离存档 · 非微信手机实机。采集时间：2026-11-09T04:58:30.406Z。尚未进行微信实体手机验收。静态图不证明动效或帧率，动态计数不可烘焙进游戏素材。

刷新：在项目根目录运行 `GAME_URL=http://127.0.0.1:8769 node demo/tests/current-guide-browser.mjs`，自动构建、采集并更新 5 组运行图册；不会覆盖大厅、关卡地图与船舱设计图册。仅重排现有截图可运行 `node demo/tests/current-guide-sheets.mjs`，不会改变采集时间。两者均需要现有 Playwright 环境。

生产源素材、提示词及授权统一见 [素材目录](../../../../assets/art/journal-source/README.md)，美术参考图见 [参考目录](../../../../assets/art/reference/README.md)。本目录只交付当前界面；游戏素材入口为 [journal-art.js](../../../../demo/journal-art.js)。
