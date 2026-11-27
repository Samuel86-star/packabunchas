# 星讯编织玩法说明 · 美术评审

三步说明已获用户认可。双尺寸铭牌统一采用陨石立交的深青珐琅底色和象牙白文字。「左右滑动」、页点和页码同排。 [铭牌颜色基准](../../bridge-workshop/rules/README.md)

| 步骤 | 画面重点 | 320×568 · 2× PNG | 390×844 · 2× PNG |
| --- | --- | --- | --- |
| 选卡与摆放 | 从托盘拖出 B 卡，虚线预览标明落点，侧面展示转向工具 | [第 1 屏](320x568-step-1@2x.png) | [第 1 屏](390x844-step-1@2x.png) |
| 对齐接缝 | 放大月牙与太阳两对符号，使用两组格边和铜夹对应接缝的两格 | [第 2 屏](320x568-step-2@2x.png) | [第 2 屏](390x844-step-2@2x.png) |
| 连通后译读 | 七张卡通过六处合法接缝连成一组，示意从 7 / 7 到「译读星讯」 | [第 3 屏](320x568-step-3@2x.png) | [第 3 屏](390x844-step-3@2x.png) |

沿用已确认的单层弹窗与左右滑动。右上「×」或底部「继续游戏」回到原局。三步共享独立牌组，玩家可借图理解接缝因果，回到原局自行决定选卡、位置和方向。图示内「转向」与「译读星讯」用于教学展示。 [说明流程](../../../../docs/game-design/gameplay/star-letter-weaving/planning/session-menu/session-menu.md#玩法说明) · [产品宣言](../../../../docs/game-design/product/brainstorm/product-manifesto.md)

| 视口 | 弹窗 (x, y, w, h) | 图示 (x, y, w, h) | 关闭触区 | 「继续游戏」触区 |
| --- | --- | --- | --- | --- |
| 320×568，底部安全区 34 px | (17, 57, 286, 471) | (31, 149, 258, 231) | 44×44 | 252×44 |
| 390×844，底部安全区 0 px | (24, 87, 342, 648) | (38, 197, 314, 328) | 44×44 | 308×50 |

Chromium Canvas 以 2× 回拼。压暗的背景按 S01 普通编辑态 4 / 7 绘制，图示按独立牌组绘制。样例坐标为纸面格坐标 `(x, y, r)`，`r` 为顺时针四分之一转的次数。用现有规则验算二卡接缝和七卡连通。已查看两档原视口六帧，确认主文案与页脚的间距、接缝符号辨识度和关闭区域的设计尺寸。Godot 选关菜单已接入三步说明。 [Godot 双尺寸验证](../../../../godot/README.md#玩法说明) [独立牌组](sample.json) · [星讯规则](../../../../demo/fusion-lab/signal-rules.js) · [S01 双尺寸基准](../../../../docs/game-design/gameplay/star-letter-weaving/ui-art/s01-target/README.md) · [既有说明参考](../../../../docs/game-design/gameplay/star-letter-weaving/ui-art/menu-guide-and-resume/README.md) · [暖纸和字体](../../../../demo/assets/star-letter-weaving/manifest.json) · [纸卡、铜夹和皮革切件](../../../../assets/art/journal-source/play/star-letter-weaving/finish-components/manifest.json)
