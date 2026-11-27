# 页内资源加载与重试

正式微信冷启动使用暖光舷窗加载页。[启动页和实跑](../../loading/README.md)

主包内纸卡与飞船承载加载状态；仅等待当前页面必需的图片与字体，进度按实际解码就绪资源计算。离页释放不再使用的图片与派生缓存，返回时重载；共享当前资源复用。失败后仅补载当前失败项，保留页面、关卡和收藏，加载期间暂停交互与挑战计时。

以用户认可的当前 Demo 为视觉标准。本目录仅交付当前运行画面，封面、状态图、尺寸图与总览共用同一批截图。

- [系统图册](index.html)
- [封面](../../../maintenance/repo-cleanup-audit.md#archive-0081)
- [状态图](states-sheet.png)：2 个真实状态，390 × 844。
- [尺寸图](sizes-sheet.png)：同一批状态在 390 × 844 和 320 × 568 下分别采集。
- [采集记录与图片校验值](../../shared/screenshots.json)
- [玩法与系统规则](../../shared/systems.md)

当前微信工程的浏览器 Canvas 适配层 · 隔离存档 · 非微信手机实机。采集时间：2026-11-09T04:58:30.406Z。尚未进行微信实体手机验收。静态图不证明动效或帧率，动态计数不可烘焙进游戏素材。

刷新：在项目根目录运行 `GAME_URL=http://127.0.0.1:8769 node demo/tests/current-guide-browser.mjs`，自动构建、采集并更新 5 组运行图册；不会覆盖大厅、关卡地图与船舱设计图册。仅重排现有截图可运行 `node demo/tests/current-guide-sheets.mjs`，不会改变采集时间。两者均需要现有 Playwright 环境。

生产源素材、提示词及授权统一见 [素材目录](../../../../assets/art/journal-source/README.md)，美术参考图见 [参考目录](../../../../assets/art/reference/README.md)。本目录只交付当前界面；游戏素材入口为 [journal-art.js](../../../../demo/journal-art.js)。
