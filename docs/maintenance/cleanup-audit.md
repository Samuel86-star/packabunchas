# 资源与代码清理审计

当前版本以正式手帐界面和统一资源加载／失败重试界面为准。旧整页回退已替换，专属图片、生成记录、旧旅程图片加载模块及失效采集脚本已删除；保留当前生产源图、品牌图标、有效测试夹具与授权。不操作 Git 历史、真实玩家存档和外部缓存。

| 项目 | 结果 |
| --- | ---: |
| 累计删除 | 257 个文件，155,771,549 B |
| 本次替换后追加删除 | 96 个文件，62,698,204 B |
| 本次主包 runtime | 3,951,588 → 1,342,838 B |
| 主包减少 | 2,608,750 B（约 2.49 MiB） |

删除字节为被删除文件原始大小，不扣除新增素材与文档，不代表工作区净变化或微信上传压缩率。当前 UI 解码预算估算合计68.62MiB，不是实机峰值测量。

## 当前实现与保留依赖

- `demo/resource-loading.js` 统一呈现真实资源准备进度与失败重试；图片／分包超时15秒，重试只请求失败项。等待期间暂停输入和挑战计时，恢复后保留当前页面、弹窗、摆放和进度。
- `demo/render.js` 已删除旧首页、航线、伙伴、相册等整页绘制回退，保留正式局内棋盘、动效和当前画面所需逻辑。
- `assets/art/source/loading/` 保留新底图与来源提示；`assets/art/p1/` 仅保留加载底图、空白皮革按钮、品牌图标及构建清单。
- 正式手帐素材与生产母版、当前共用联动材质、字体与音乐授权仍保留。`approved-dual.png` 仍供正式色彩采样；`journey-assets` 现在只携带字体及授权。
- 旧界面采集脚本由 `demo/tests/current-guide-browser.mjs` 统一取代；当前图册只保留实装状态。

## 验证

- 完整测试402项通过，0失败、0跳过；微信构建通过，32个共享模块、60关、6章节。
- 隔离存档重新采集98张实际 Canvas 截图，包括390×844与320×568的正常加载、失败重试；确认重试成功后保留进度。
- 图册8个系统，检查27次页面尺寸组合、所有本地链接及封面哈希。
- 未进行微信实体手机、真实上传包压缩率或设备性能验收。

## 完整删除清单

以下是已删除路径，不是有效文件链接。哈希与依据见 [JSON 清单](cleanup-audit.json)。

| 删除路径 | 字节数 | 依据 |
| --- | ---: | --- |
| `assets/art/journal-source/home/space.png` | 813,137 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/route/space.png` | 813,137 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/friends/space.png` | 813,137 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/play/space.png` | 813,137 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/space.png` | 813,137 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/friends/postcard-mint.png` | 1,166,492 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/postcard-mint.png` | 1,166,492 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/play/crew/G.png` | 739,786 | obsolete standalone mockup copy; no literal consumers; no runtime/source exporter enumerates this directory; byte-identical active canonical retained |
| `assets/art/journal-source/friends/companion-journal.png` | 207,027 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/companion-journal.png` | 207,027 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/friends/postcard-desk.png` | 206,632 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/postcard-desk.png` | 206,632 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/play/crew/A.png` | 527,086 | obsolete standalone mockup copy; no literal consumers; no runtime/source exporter enumerates this directory; byte-identical active canonical retained |
| `assets/art/journal-source/friends/postcard-echo.png` | 173,274 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/postcard-echo.png` | 173,274 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/friends/postcard-ring.png` | 168,833 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/postcard-ring.png` | 168,833 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/home/ship.png` | 248,220 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/play/crew/D.png` | 441,116 | obsolete standalone mockup copy; no literal consumers; no runtime/source exporter enumerates this directory; byte-identical active canonical retained |
| `assets/art/journal-source/play/crew/F.png` | 423,045 | obsolete standalone mockup copy; no literal consumers; no runtime/source exporter enumerates this directory; byte-identical active canonical retained |
| `assets/art/journal-source/play/crew/C.png` | 413,486 | obsolete standalone mockup copy; no literal consumers; no runtime/source exporter enumerates this directory; byte-identical active canonical retained |
| `assets/art/journal-source/album/postcard-turntable.png` | 188,209 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/postcard-twin.png` | 180,719 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/postcard-dawn.png` | 172,119 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/home/logo.png` | 94,690 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/route/logo.png` | 94,690 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/play/crew/E.png` | 267,553 | obsolete standalone mockup copy; no literal consumers; no runtime/source exporter enumerates this directory; byte-identical active canonical retained |
| `assets/art/journal-source/route/cabin.png` | 91,895 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/play/crew/B.png` | 178,468 | obsolete standalone mockup copy; no literal consumers; no runtime/source exporter enumerates this directory; byte-identical active canonical retained |
| `assets/art/journal-source/friends/postcard-title.png` | 50,159 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/postcard-title.png` | 50,159 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/home/album.png` | 30,344 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/route/album.png` | 30,344 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/album.png` | 30,344 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/home/crew.png` | 26,400 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/route/crew.png` | 26,400 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/crew.png` | 26,400 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/route/planet-echo.png` | 31,192 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/planet-echo.png` | 31,192 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/route/planet-mint.png` | 25,815 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/planet-mint.png` | 25,815 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/route/planet-dawn.png` | 24,881 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/planet-dawn.png` | 24,881 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/route/planet-turntable.png` | 24,810 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/planet-turntable.png` | 24,810 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/home/route.png` | 30,716 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/route/planet-ring.png` | 19,090 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/planet-ring.png` | 19,090 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/route/planet-twin.png` | 16,458 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/album/planet-twin.png` | 16,458 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `assets/art/journal-source/route/island.png` | 22,596 | 旧版图的重复副本；原参照文件也已随旧 UI 回退退役 |
| `.DS_Store` | 14,340 | Finder metadata ignored by Git; no runtime/build use |
| `docs/.DS_Store` | 10,244 | Finder metadata ignored by Git; no runtime/build use |
| `assets/art/reference/.DS_Store` | 8,196 | Finder metadata ignored by Git; no runtime/build use |
| `docs/game-design/.DS_Store` | 12,292 | Finder metadata ignored by Git; no runtime/build use |
| `docs/art-direction/.DS_Store` | 6,148 | Finder metadata ignored by Git; no runtime/build use |
| `assets/art/p1/postcard-caption.png` | 24,985 | unused runtime decoration: no draw call, chapter/postcardArt or button artId references; remove loader/export entry; original master and generation prompt retained |
| `spikes/wechat-minigame/assets/art/p1/postcard-caption.png` | 24,985 | unused runtime decoration: no draw call, chapter/postcardArt or button artId references; remove loader/export entry; original master and generation prompt retained |
| `assets/art/journal-source/home/planet-dawn-thumb.png` | 114,078 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/home/planet-echo-thumb.png` | 136,065 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/home/planet-twin-thumb.png` | 73,831 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/home/planet-ring-thumb.png` | 88,609 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/home/planet-mint-thumb.png` | 121,978 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/home/planet-mint.png` | 121,978 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/home/planet-turntable-thumb.png` | 115,552 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/travel/handmade/travel-concept.png` | 3,358,397 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/album/handmade/approved-fragments.png` | 2,887,256 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/album/handmade/leather-button.png` | 2,607,372 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/album/handmade/approved-complete.png` | 3,489,779 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/album/handmade/approved-index.png` | 2,882,031 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/handmade/approved-single.png` | 3,004,647 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/handmade/dual-ui.png` | 2,328,133 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/handmade/hint-concept.png` | 2,046,988 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/handmade/failure-concept.png` | 2,376,203 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/handmade/moves-concept.png` | 3,015,157 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide-short/l1.png` | 43,249 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide-short/l0.png` | 58,349 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide-short/r1.png` | 44,199 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide-short/r0.png` | 58,857 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide-short/c1.png` | 14,736 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide-short/b4.png` | 131,121 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide-short/c0.png` | 78,114 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide-short/c2.png` | 205,460 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide-short/c3.png` | 14,842 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide-short/b3.png` | 7,377 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide-short/b2.png` | 180,904 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide-short/c4.png` | 81,960 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide-short/b0.png` | 132,429 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide-short/b1.png` | 7,309 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide/l1.png` | 68,178 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide/l0.png` | 33,603 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide/r1.png` | 69,833 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide/r0.png` | 33,481 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide/c1.png` | 14,872 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide/b4.png` | 151,320 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide/c0.png` | 81,892 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide/c2.png` | 206,036 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide/c3.png` | 14,837 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide/b3.png` | 8,313 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide/b2.png` | 192,136 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide/c4.png` | 85,380 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide/b0.png` | 153,121 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/play/hull-wide/b1.png` | 8,294 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/friends/handmade/arrival-concept.png` | 3,193,471 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/friends/handmade/cabin-watercolor.png` | 2,997,284 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/friends/handmade/felt.png` | 3,653,745 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/friends/handmade/approved-handbook.png` | 2,820,665 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/route/handmade/background.png` | 3,010,705 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/route/handmade/route-concept.png` | 3,412,480 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/home/handmade/approved-menu.png` | 3,080,127 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/home/handmade/watercolor-paper.png` | 2,738,977 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/settings/handmade/background-route.png` | 691,897 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/settings/handmade/tutorial-concept.png` | 2,572,965 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/settings/handmade/background-play.png` | 610,691 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/settings/handmade/journal-paper.png` | 3,010,705 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/settings/handmade/settings-concept.png` | 2,591,596 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/settings/handmade/background-home.png` | 608,822 | 已被当前正式图层替代的旧示意图、背景或展示派生图；不在当前运行/导出资源清单 |
| `assets/art/journal-source/travel/handmade/travel-concept.source.json` | 584 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/travel/handmade/travel-concept.prompt.json` | 2,224 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/play/handmade/hint-concept.source.json` | 580 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/play/handmade/hint-concept.prompt.json` | 4,600 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/play/handmade/failure-concept.source.json` | 586 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/play/handmade/failure-concept.prompt.json` | 2,290 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/play/handmade/moves-concept.source.json` | 582 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/play/handmade/moves-concept.prompt.json` | 2,707 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/friends/handmade/arrival-concept.source.json` | 586 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/friends/handmade/arrival-concept.prompt.json` | 2,272 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/route/handmade/route-concept.source.json` | 827 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/route/handmade/route-concept.prompt.txt` | 4,270 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/settings/handmade/tutorial-concept.source.json` | 1,063 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/settings/handmade/tutorial-concept.prompts.json` | 7,296 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/settings/handmade/settings-concept.source.json` | 889 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/settings/handmade/settings-concept.prompt.txt` | 4,347 | 随废弃概念图移除的独立生成记录；不供当前素材导出使用 |
| `assets/art/journal-source/home/handmade/home-glyphs.txt` | 473 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/home/handmade/home-journal.ttf` | 78,648 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/home/handmade/OFL.txt` | 5,171 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/home/handmade/font-source.json` | 298 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/play/handmade/play-journal.ttf` | 156,504 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/play/handmade/play-glyphs.txt` | 1,060 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/play/handmade/OFL.txt` | 5,171 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/play/handmade/font-source.json` | 299 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/friends/handmade/buddy-journal.ttf` | 127,356 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/friends/handmade/OFL.txt` | 5,171 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/friends/handmade/font-source.json` | 309 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/friends/handmade/buddy-glyphs.txt` | 889 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/route/handmade/route-journal.ttf` | 100,908 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/route/handmade/route-glyphs.txt` | 654 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/route/handmade/OFL.txt` | 5,171 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/route/handmade/font-source.json` | 282 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/settings/handmade/settings-journal.ttf` | 137,700 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/settings/handmade/OFL.txt` | 5,171 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/settings/handmade/font-source.json` | 278 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/journal-source/settings/handmade/settings-glyphs.txt` | 925 | 已由 assets/fonts/star-journal.ttf 统一取代的旧示意页字体与子集记录；正式字体和相同 OFL 授权保留 |
| `assets/art/reference/concepts/xingji-pinke-home-original-smaller-title.png` | 2,089,345 | 旧界面方向稿，当前视觉基准已为 docs/game-design 的认可实装图册 |
| `assets/art/reference/concepts/xingji-pinke-arrival-direction.png` | 2,112,303 | 旧界面方向稿，当前视觉基准已为 docs/game-design 的认可实装图册 |
| `assets/art/reference/concepts/xingji-pinke-friends-direction.png` | 2,279,375 | 旧界面方向稿，当前视觉基准已为 docs/game-design 的认可实装图册 |
| `assets/art/reference/concepts/xingji-pinke-route-direction.png` | 2,287,652 | 旧界面方向稿，当前视觉基准已为 docs/game-design 的认可实装图册 |
| `assets/art/reference/concepts/xingji-pinke-postcard-direction.png` | 2,366,809 | 旧界面方向稿，当前视觉基准已为 docs/game-design 的认可实装图册 |
| `assets/art/reference/concepts/xingji-pinke-result-direction.png` | 2,040,139 | 旧界面方向稿，当前视觉基准已为 docs/game-design 的认可实装图册 |
| `assets/art/journal-source/travel/manifest.json` | 402 | 该目录仅维护已废弃过场概念图，无当前生产素材 |
| `assets/art/source/p1/postcard-caption.png` | 605,966 | 上轮已移除闲置运行图，当前导出不再读取的旧装饰母版 |
| `assets/art/p1/space.png` | 813,137 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/space.png` | 813,137 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/logo.png` | 94,690 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/logo.png` | 94,690 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/ship.png` | 248,220 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/ship.png` | 248,220 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/hull.png` | 280,551 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/linked-assets/assets/art/p1/hull.png` | 280,551 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/route.png` | 30,716 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/route.png` | 30,716 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/crew.png` | 26,400 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/crew.png` | 26,400 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/album.png` | 30,344 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/album.png` | 30,344 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/island.png` | 22,596 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/island.png` | 22,596 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/island-lighthouse.png` | 23,048 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/island-lighthouse.png` | 23,048 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/island-waterfall.png` | 23,170 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/island-waterfall.png` | 23,170 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/island-cabin.png` | 23,238 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/island-cabin.png` | 23,238 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/island-grove.png` | 23,369 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/island-grove.png` | 23,369 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/cabin.png` | 91,895 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/cabin.png` | 91,895 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/postcard-desk.png` | 206,632 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/postcard-desk.png` | 206,632 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/postcard-mint.png` | 1,166,492 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/postcard-mint.png` | 1,166,492 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/postcard-title.png` | 50,159 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/postcard-title.png` | 50,159 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/postcard-echo.png` | 173,274 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/postcard-echo.png` | 173,274 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/postcard-ring.png` | 168,833 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/assets/art/p1/postcard-ring.png` | 168,833 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/journey-native/planet-ring.png` | 19,090 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/journey-native/postcard-dawn.png` | 172,119 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/journey-native/planet-dawn.png` | 24,881 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/journey-native/planet-twin.png` | 16,458 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/journey-native/postcard-twin.png` | 180,719 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/journey-native/planet-turntable.png` | 24,810 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/journey-native/postcard-turntable.png` | 188,209 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/journey-native/companion-journal.png` | 207,027 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/journey-native/planet-mint.png` | 25,815 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/journey-native/planet-echo.png` | 31,192 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/journey-assets/assets/journey/planet-ring.png` | 19,090 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/journey-assets/assets/journey/postcard-dawn.png` | 172,119 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/journey-assets/assets/journey/planet-dawn.png` | 24,881 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/journey-assets/assets/journey/planet-twin.png` | 16,458 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/journey-assets/assets/journey/postcard-twin.png` | 180,719 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/journey-assets/assets/journey/planet-turntable.png` | 24,810 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/journey-assets/assets/journey/postcard-turntable.png` | 188,209 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/journey-assets/assets/journey/companion-journal.png` | 207,027 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/journey-assets/assets/journey/planet-mint.png` | 25,815 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/journey-assets/assets/journey/planet-echo.png` | 31,192 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/journey-art.js` | 698 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/build-journey-native.mjs` | 3,514 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/tests/journey-art.test.js` | 1,734 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `spikes/wechat-minigame/dist/journey-art.js` | 805 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/journey-native/manifest.json` | 5,047 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/island-waterfall.png` | 1,505,791 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/postcard-ring.png` | 2,661,688 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/space.png` | 1,923,740 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/ship.png` | 2,032,578 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/crew.png` | 1,744,422 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/island.png` | 1,485,921 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/logo.png` | 1,172,133 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/postcard-title.png` | 1,458,292 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/route.png` | 1,736,490 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/album.png` | 1,940,102 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/postcard-desk.png` | 3,122,893 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/postcards-30-provenance.md` | 3,770 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/hull.png` | 1,014,763 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/island-lighthouse.png` | 1,468,091 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/island-grove.png` | 1,501,029 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/island-cabin.png` | 1,452,408 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/postcard-echo.png` | 2,854,021 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/cabin.png` | 1,952,206 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/source/p1/postcard-mint.png` | 2,576,471 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/assets/journey/planet-ring.png` | 1,331,466 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/assets/journey/postcard-dawn.png` | 2,744,407 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/assets/journey/planet-dawn.png` | 1,701,200 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/assets/journey/companion-journal.prompt.txt` | 3,036 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/assets/journey/README.md` | 3,733 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/assets/journey/planet-twin.png` | 1,068,408 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/assets/journey/postcard-twin.png` | 2,802,680 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/assets/journey/planet-turntable.png` | 1,595,303 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/assets/journey/postcard-turntable.png` | 2,873,985 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/assets/journey/companion-journal.png` | 2,457,491 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/assets/journey/planet-mint.png` | 1,714,501 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/assets/journey/planet-echo.png` | 1,963,291 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/postcard-prompts.json` | 4,584 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/island-prompts.json` | 17,718 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `assets/art/p1/p23-prompts.json` | 1,729 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
| `demo/tests/wechat-layout-audit.mjs` | 21,897 | 统一加载／失败重试已替代旧整页回退；移除专属旧图、源图、生成记录和已失效的旧界面采集脚本 |
