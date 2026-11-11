# 陨石立交 · 策划索引

[玩法说明](../README.md) · [美术交付](../ui-art/README.md) · [一期总规划](../../phase-one-150.md) · [航线表](../../phase-one-route.csv)

| 交付 | 用途 |
| --- | --- |
| [玩法总 PRD](PRD.md) | 核心体验、双层规则、交互、试跑与会话边界、P0–P2 验收。 |
| [局内母版与过程状态](board-states/board-states.md) | B04 三尺寸主界面、观察与落层、持握转向、预览拒绝、回槽与工具状态。 |
| [试跑、诊断与通过](trial-flow/trial-flow.md) | B04 小屏分镜：三项检查、失败保留盘面、改盘失效与通过后固定局面。 |
| [通行回执与成果交接](completion/completion.md) | 通过确认保存、一次登记、保存失败重试与宿主出口。 |
| [菜单、离开与续局](session-menu/session-menu.md) | 单层菜单、三步玩法说明、免确认可撤销重玩、中断清理与静默恢复。 |
| [首教与迁移](onboarding/onboarding.md) | B01 读层、B02 平转、B03 迁移、B10 翻面，逐条呈现与回看。 |
| [提示纸签](hint-drawer/hint-drawer.md) | 观察、关系、具体一步逐层请求，每关免费／分享／广告阶梯、失效回退、奖励补发与辅助记录。 |
| [关卡设计总览](level-design/overview.md) · [22 道逐关题卡](level-design/levels.md) | 六章学习链、慢想难度、B01–B22 设计目标与验收。 |
| [界面状态速查](ui-states.md) | 美术参考与策划交付、状态语义的对应入口。 |

按[船舱拼装的策划结构](../../packing/planning/README.md)组织交付。低保真稿是数据对照后的静态线框，属于目标设计；图稿依据[当前美术构图](../ui-art/initial.png)和 B04 候选数据制作。[研发接入](../../../../dev/gameplay/bridge-workshop/README.md)、[原型验收](../../../../review/gameplay/bridge-workshop/README.md)与独立手势原型各自保留原有身份，不以线框推定运行界面。

## 当前低保真

| 稿件 | 覆盖 |
| --- | --- |
| [01 局内母版](board-states/board-master-lowfi.png) | B04 开局 0/3，320×568、390×844、430×932。三件构件、双路目标、观察与落层、撤销禁用及试跑。 |
| [02 试跑分镜](trial-flow/trial-flow-lowfi.png) | B04 小屏连续状态。两路已通但缺件 → 重排装齐，等待试跑 → 通过、保存并可返回航线。 |
| [03 成果交接](completion/completion-lowfi.png) | 320 试跑演示动画与通过即完成回执。 |
| [04 菜单与重玩](session-menu/session-menu-lowfi.png) | 320 菜单与设置、重玩可撤销免确认。 |
| [04A 玩法说明](session-menu/gameplay-guide-lowfi.png) | 320 独立弹窗、关键区域截图、三步滑动与直接回原局。 |
| [05 B01 首教](onboarding/onboarding-lowfi.png) | 320 先看两路、拖入转向、转向与转正、堵下层恢复。 |
| [06 三层提示](hint-drawer/hint-drawer-lowfi.png) | 320 观察对象、解释关系与具体一步。 |
| [06A 提示商业化](hint-drawer/hint-monetization-lowfi.png) | 320 每关首次免费、第二次分享、后续激励广告与中断补发。 |

八张均由 [Python/Pillow 绘制器](../../../../../demo/tools/bridge-workshop-planning/README.md) 按 B01／B04 rev.1 候选数据生成，观察控件为三档剖层滑杆。玩法说明的截图由同源界面画面裁切，不是运行实拍。提示商业化为目标规格，未接入宿主广告或分享。拖放幽影与拒绝、实际剖层淡化画面、保存中与轻动效过程仍待补，各专项文档内列有「待补状态」。当前运行范围见[开场与专项验证](../../opening-development.md)。
