# 陨石立交 · 策划索引

[玩法说明](../README.md) · [美术交付](../ui-art/README.md) · [一期总规划](../../phase-one-150.md) · [航线表](../../phase-one-route.csv)

| 交付 | 用途 |
| --- | --- |
| [玩法总 PRD](PRD.md) | 核心体验、双层规则、交互、试跑与会话边界、P0–P2 验收。 |
| [待装构件 · 双尺寸局部](board-states/candidate-tray-states.png) | 早期局部稿记录 B01 单件、B03 双件与空托盘。旧独立试玩的三件 B04 另作整页取景。 |
| [待装区旋转提案](board-states/board-states.md#待装区旋转提案) | 已签收并接入 Godot。两档覆盖平转单钮、三件翻面回槽和上拖。[原生实采](../../../../review/gameplay/bridge-workshop/godot/tray-rotation.png) |
| [局内母版与过程状态](board-states/board-states.md) | B04 两档主界面、观察与落层、持握转向、预览拒绝、回槽与工具状态。 |
| [试跑、诊断与通过](trial-flow/trial-flow.md) | B04 两档试跑切层、输入锁定、失败保留盘面和结束恢复原观察档位。 |
| [通行回执与成果交接](completion/completion.md) | 通过确认保存、一次登记、保存失败重试与宿主出口。 |
| [菜单、离开与续局](session-menu/session-menu.md) | 单层菜单、三步玩法说明、免确认可撤销重玩、中断清理与静默恢复。 |
| [首教与迁移](onboarding/onboarding.md) | B01 读层、B02 平转、B03 迁移、B10 翻面，逐条呈现与回看。 |
| [提示纸签](hint-drawer/hint-drawer.md) | 当前两层实时诊断／具体动作、3D 金影与辅助记录；分享／广告只保留为未接入的后续设想。 |
| [关卡设计总览](level-design/overview.md) · [22 道逐关题卡](level-design/levels.md) | 六章学习链、慢想难度、B01–B22 设计目标与验收。 |
| [界面状态速查](ui-states.md) | 美术参考与策划交付、状态语义的对应入口。 |

B04 开局、局内过程、试跑与回执按 320×568（底部 34 px）和 390×844（底部 0 px）的最终认可实装重导。[两档认可稿](../ui-art/approved/README.md)用于美术对照，[两档实采](../../../../review/gameplay/bridge-workshop/runtime/README.md)记录运行证据，[研发接入](../../../../dev/gameplay/bridge-workshop/README.md)记录构建与复现。430×932 为后续适配参考。

## 当前低保真

| 稿件 | 覆盖 |
| --- | --- |
| [01 局内母版](board-states/board-master-lowfi.png) | B04 两档开局 0/3，三件构件、观察与落层、浮置单行底板。 |
| 01A 观察与冲突 · [320](board-states/board-process-lowfi.png)／[390](board-states/board-process-lowfi-390x844.png) | 下层三格内缩虚线、落层「上」选中、B 与 A 重叠的右侧红叉。 |
| 02 试跑 · [320](trial-flow/trial-flow-lowfi.png)／[390](trial-flow/trial-flow-lowfi-390x844.png) | 从下层发起，自动切上层过桥、下层过路，结束恢复原观察并诊断缺件。 |
| 03 成果交接 · [320](completion/completion-lowfi.png)／[390](completion/completion-lowfi-390x844.png) | 旧独立试玩的 3/3 待主动试跑与「返回练习」；当前 Godot 使用 2A 衔接与真实宿主出口。 |
| [04 菜单与重玩](session-menu/session-menu-lowfi.png) | 320 菜单与设置、重玩可撤销免确认。 |
| [04A 玩法说明](session-menu/gameplay-guide-lowfi.png) | 320 独立弹窗、关键区域截图、三步滑动与直接回原局。 |
| [05 B01 首教](onboarding/onboarding-lowfi.png) | 320 先看两路、拖入转向、转向与转正、堵下层恢复。 |
| [06 旧三层提示来源](hint-drawer/hint-drawer-lowfi.png) | 保留旧设计来源；当前 Godot 已改两层实时提示，不能用此图验收当前逻辑。 |
| [06A 提示商业化](hint-drawer/hint-monetization-lowfi.png) | 320 每关首次免费、第二次分享、后续激励广告与中断补发。 |

线框由 [Python/Pillow 绘制器](../../../../../demo/tools/bridge-workshop-planning/README.md)生成。01–03 及 01A 已同步当前 B04 独立试玩。菜单、玩法说明、首教和提示沿用既有策划低保真，当前 Godot 两层提示、九宫格纸签、2A 与四拍入场见[原生验收](../../../../review/gameplay/bridge-workshop/godot/README.md)。提示商业化仍为目标规格，真实分享、广告及实体微信待验。
