# 星讯编织台

[返回玩法目录](../README.md) · [微信试玩构建](../../../dev/gameplay/star-letter-weaving/README.md) · [S01–S22 试玩验收](../../../review/gameplay/star-letter-weaving/README.md) · [浏览器独立原型](../../../../demo/fusion-lab/?id=signal#title)

用户选定的四项扩充玩法之一。S01–S22 已有独立微信小游戏试玩工程，覆盖触控、首教、提示和保底、译读与本地续局。正式美术与主线接入按各自验收推进。当前目标体验以[策划索引](planning/README.md)及各模块规格为准；[UX 整改复审](../../../review/gameplay/star-letter-weaving/game-design/product-review.md)保留上一轮问题与程序验证，不替代后续已确认的菜单、直接重玩和无感续局决策。

[玩法策划索引](planning/README.md) · [一期关卡设计总览](planning/level-design/overview.md) · [逐关蓝图](planning/level-design/levels.md)：围绕九选七、双接点及连通递进；S01–S22 都有版本化牌组、预置、通关见证、误例与恢复回放；不改变以下当前原型规则。

- [当前界面提案与来源](ui-art/README.md)
- [完整局内示意图](ui-art/board.png)
- [局内低保真与状态规则](planning/board-states/board-states.md)
- [实际规则与验证说明](../../research/experiments/fusion-lab.md)
- [竞品规则证据](../../research/competitors/ubongo-variants.html)

## 核心规则

九张各含六个符号的纸卡中选七张，在自由纸面上平移和90°转向。不得重叠；任意两张相接的卡必须恰好接触两格，两对符号分别相同，最终七张连成一组。不存在填满固定轮廓的目标；卡片不会自动合组成刚体。

随时撤销、重排或拖回待选区，主动「译读星讯」检查。新示意图用双铜夹表达配对，替代易被误认成错误叉号的交叉缝线。母版取景和同状态缩放工具由[美术交付](ui-art/README.md)链接。`initial-small.png`是九卡开局容量方案，不与4/7主图冒充同一状态；横滑托盘和动态反馈仍须实装验收。原型回归图输出到临时目录。
