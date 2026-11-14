# 星讯编织台

[返回玩法目录](../README.md) · [微信试玩构建](../../../dev/gameplay/star-letter-weaving/README.md) · [S01–S22 试玩验收](../../../review/gameplay/star-letter-weaving/README.md) · [浏览器独立原型](../../../../demo/fusion-lab/?id=signal#title)

用户选定的四项扩充玩法之一。S01–S22 已有独立微信小游戏试玩工程，覆盖触控、首教、提示和保底、译读与本地续局。**本轮 S01 普通 4/7 与 320 首教 4/7→5/7 采用[两档已认可视觉目标稿](ui-art/s01-target/README.md)**；主标题徽记、纸面操作提示、真实牌阵铜夹、托盘铭牌、工具图文和安全区已按该稿接入。托盘保留 117×16 居中铭牌及 65 px 候选槽距，纸卡下方常驻浅色操作文案，接入计数在目标签或浮层信签显示。纸面与候选卡补足压边及落影，两档字号按各自认可稿收紧。其他状态继续按当前 PRD 与各自认可稿。三轮认可美术、四张生产材质、18 张透明成品部件和两份随包字体已接入这个**独立微信试玩**；两档 S01 4/7 普通编辑态及 320 首教前后已有浏览器实采，其他部件美术逐项复核和实体微信仍待验。一期切片共用规则保留，正式航线尚未接入。当前目标体验以[策划索引](planning/README.md)及各模块规格为准；[UX 整改复审](../../../review/gameplay/star-letter-weaving/game-design/product-review.md)保留上一轮问题与程序验证，不替代后续已确认的菜单、直接重玩和无感续局决策。

[玩法策划索引](planning/README.md) · [一期关卡设计总览](planning/level-design/overview.md) · [逐关蓝图](planning/level-design/levels.md)：围绕九选七、双接点及连通递进；S01–S22 都有版本化牌组、预置、通关见证、误例与恢复回放；不改变以下当前原型规则。

- [当前界面提案与来源](ui-art/README.md)
- [完整局内示意图](ui-art/board.png)
- [局内低保真与状态规则](planning/board-states/board-states.md)
- [实际规则与验证说明](../../research/experiments/fusion-lab.md)
- [竞品规则证据](../../research/competitors/ubongo-variants.html)

## 核心规则

九张各含六个符号的纸卡中选七张，在自由纸面上平移和90°转向。不得重叠；任意两张相接的卡必须恰好接触两格，两对符号分别相同，最终七张连成一组。不存在填满固定轮廓的目标；卡片不会自动合组成刚体。

随时撤销、重排或拖回待选区，主动「译读星讯」检查。双铜夹表达配对，符号错配用真实接触格的赭红轮廓、× 与有空间时的引线定位；纸卡、六种符号、计数、诊断和真实七卡来信均由 Canvas 读取当前规则状态绘制。320×568 下纸面固定 280×254，320／390／430 托盘均使用上沿居中暖纸铭牌与双铆钉；小屏三张一页、横滑吸附、相邻卡露头与只读圆点已接入，34 px 安全区保留完整候选及槽位间距。首教计数按实际字形避让关闭键；菜单、直接重玩、一次恢复和静默续局不再展示保存确认或保存异常。独立试玩的当前运行证据与未验收边界见[试玩验收](../../../review/gameplay/star-letter-weaving/README.md)。[最新 S01 代表运行图](../../../review/gameplay/star-letter-weaving/runtime-tray-footer/README.md)覆盖两档尺寸及小屏首教。原型回归图输出到临时目录。
