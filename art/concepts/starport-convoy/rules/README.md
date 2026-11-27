# 星港编队玩法说明 · 美术评审

双尺寸美术稿已获用户认可。沿用共用暖纸弹窗、深青珐琅铭牌、象牙白标题和底部皮革按钮。「左右滑动」、只读页点和页码同排。右上「×」和底部「继续游戏」均回到原局，保留轨道和编辑历史。 [铭牌颜色基准](../../bridge-workshop/rules/README.md) · [共用布局](../../star-letter-weaving/rules/README.md) · [三步说明规则](../../../../docs/game-design/gameplay/starport-convoy/planning/session-menu/session-menu.md#玩法说明)

| 步骤 | 画面与规则来源 | 320×568 · 2× PNG | 390×844 · 2× PNG |
| --- | --- | --- | --- |
| 铺轨 | C01 的起点、货箱和出口。同一笔经过相邻四格，两格虚线强调正在延伸的部分。 | [第 1 屏](320x568-step-1@2x.png) | [第 1 屏](390x844-step-1@2x.png) |
| 同步出发 | 对照 C02 的第 0 拍和第 1 拍。淡影标出原位置，两艘艇在同一拍各前进一格。 | [第 2 屏](320x568-step-2@2x.png) | [第 2 屏](390x844-step-2@2x.png) |
| 按序归队 | C02 的目标顺序为 ①→②。试运行后，①第 6 拍进出口，②第 8 拍进出口，归队计数达到 2/2。图中的「试运行」用于讲解。 | [第 3 屏](320x568-step-3@2x.png) | [第 3 屏](390x844-step-3@2x.png) |

| 视口 | 弹窗 (x, y, w, h) | 说明图 | 关闭触区 | 「继续游戏」触区 | 页脚中心线 |
| --- | --- | --- | --- | --- | --- |
| 320×568，底部安全区 34 px | (17, 57, 286, 471) | (31, 149, 258, 231) | (252, 63, 44, 44) | (34, 465, 252, 44) | y=435 |
| 390×844，底部安全区 0 px | (24, 87, 342, 648) | (38, 197, 314, 328) | (315, 93, 44, 44) | (41, 663, 308, 50) | y=616 |

以 Chromium Canvas 从独立小艇、出口、货箱、羊皮纸和皮革切件按 2× 回拼。底层按 C02 初始编辑局面绘制。铺轨、首拍及归队数据由现有关卡模型验算。图示展示可预测的轨道和时间关系，玩家回原局后自行决定走线。已检查两档六张整页，Godot 选关菜单已接入三步说明。 [Godot 双尺寸验证](../../../../godot/README.md#玩法说明) [小艇和出口资产](../../../../assets/art/journal-source/starport-convoy/c24-preview/README.md) · [货箱资产](../../../../assets/art/journal-source/starport-convoy/runtime/manifest.json) · [暖纸与皮革](../../../../demo/assets/star-letter-weaving/manifest.json) · [C02 棋盘参考](../../../../docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md) · [星港规则](../../../../demo/starport-convoy/model.js) · [产品宣言](../../../../docs/game-design/product/brainstorm/product-manifesto.md)
