# 拼合星图玩法说明 · 美术评审

双尺寸美术稿已获用户认可。使用共用的深青珐琅说明铭牌和暖纸弹窗布局，保留五个步骤。图示中的旋转、撤销和显示一步仅用于教学展示。 [铭牌颜色基准](../../bridge-workshop/rules/README.md) · [星讯编织布局](../../star-letter-weaving/rules/README.md)

| 页 | 画面与来源状态 | 320×568 · 2× PNG | 390×844 · 2× PNG |
| --- | --- | --- | --- |
| 看全图 | J04 未裁净图，说明通过顶部缩略图免费回看 | [第 1 屏](320x568-step-1@2x.png) | [第 1 屏](390x844-step-1@2x.png) |
| 选片与翻页 | J21 的第 1、2 页真实候选组，按左滑方向排列 | [第 2 屏](320x568-step-2@2x.png) | [第 2 屏](390x844-step-2@2x.png) |
| 选中后旋转 | J07 的 `J07-r1c2`，对照顺时针转 90° 前后的灯塔和卡榫 | [第 3 屏](320x568-step-3@2x.png) | [第 3 屏](390x844-step-3@2x.png) |
| 拖放与撤销 | J04 的 `J04-r2c1`，对照落位到 7/12 与撤回到 6/12 的棋盘局部 | [第 4 屏](320x568-step-4@2x.png) | [第 4 屏](390x844-step-4@2x.png) |
| 按需使用提示 | J01 的观察、关系和具体一步待揭示态，图中保留「显示一步」入口 | [第 5 屏](320x568-step-5@2x.png) | [第 5 屏](390x844-step-5@2x.png) |

两档均左右滑动翻页。「左右滑动」、五个只读页点和当前页码从左到右同排。右上「×」和底部「继续游戏」均回到原局，保留盘面、候选页、选择和历史。 [五步说明规格](../../../../docs/game-design/gameplay/star-chart-puzzle/planning/session-menu/session-menu.md#五步玩法说明) · [原五步内容参考](../../../../docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/README.md#五步玩法说明) · [产品宣言](../../../../docs/game-design/product/brainstorm/product-manifesto.md)

| 视口 | 弹窗 (x, y, w, h) | 图示 (x, y, w, h) | 关闭触区 | 「继续游戏」触区 | 单行页脚中心线 |
| --- | --- | --- | --- | --- | --- |
| 320×568，底部安全区 34 px | (17, 57, 286, 471) | (31, 149, 258, 231) | (252, 63, 44, 44) | (34, 465, 252, 44) | y=435 |
| 390×844，底部安全区 0 px | (24, 87, 342, 648) | (38, 197, 314, 328) | (315, 93, 44, 44) | (41, 663, 308, 50) | y=616 |

以 Chromium Canvas 将原始净图、拼片边形和真实状态回拼为两档 2× 美术稿。背景取 J04 的 6/12 局面，十张整页与前两站说明一起复核。Godot 选关菜单已接入五页横滑说明。 [Godot 双尺寸验证](../../../../godot/README.md#玩法说明) [净图与生产素材](../../../../assets/art/journal-source/play/star-chart-puzzle/README.md) · [共用暖纸及皮革](../../../../demo/assets/star-letter-weaving/manifest.json) · [拼片几何](../../../../demo/star-chart-puzzle/pieces.js) · [玩法状态](../../../../demo/star-chart-puzzle/session.js)
