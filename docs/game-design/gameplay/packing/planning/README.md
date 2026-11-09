# 船舱拼装 · 策划索引

[关卡设计总览](level-design/overview.md) · [一期总规划](../../phase-one-150.md) · [路线表](../../phase-one-route.csv) · [当前运行说明](../README.md)

| 交付 | 用途 |
| --- | --- |
| [玩法总 PRD](PRD.md) | 玩家任务、核心规则、跨模块契约和 P0–P2 验收。 |
| [局内母版与过程状态](board-states/board-states.md) | P04 三尺寸主界面、合法试放、冲突回位、原槽分页、只读查看、三尺寸预算与静态图稿。 |
| [转舱、联动与固定侧](cabin-controls/cabin-controls.md) | 单舱、双舱、反向联动、跨边界阻转、异尺寸与锁扣。 |
| [首次引导](onboarding/onboarding.md) | 开局、首次失败与恢复、成功退场的 320 分镜，以及机制迁移与回看。 |
| [提示纸签](hint-drawer/hint-drawer.md) | 观察、关系、具体一步、揭示和清除、纸签优先级。 |
| [自动完成与起飞](completion/completion.md) | 合法满载、成果保存、跳过和返航。 |
| [菜单、离开与续局](session-menu/session-menu.md) | 设置、重玩、保存失败、冷启动、切题和历史记录；[重玩确认影响范围](session-menu/session-menu.md#重玩确认的影响范围)。 |
| [关卡设计总览](level-design/overview.md) · [60 道逐关题卡](level-design/levels.md) | 六章学习链、慢想难度、P01–P60 合法见证与误入复演。 |

按[星讯编织台的策划结构](../../star-letter-weaving/planning/README.md)组织交付。低保真稿是数据对照后的静态线框，尚待评审；[当前美术参考与认可状态](../ui-art/README.md)、[研发接入与预览](../../../../dev/gameplay/packing/README.md)、[真实运行图册](../../../../review/gameplay/packing/runtime/index.html)各保留原有身份。主稿以 P04 为例，构图参照 [board.png](../ui-art/board.png)，小屏另参考 [initial-small.png](../ui-art/initial-small.png)；示例盘面由正式题目及规则推演；P01 的具体一步来自当前求解器。图例文字与对照标记用于沟通状态，不是生产素材或真实交互截图。

本轮目标规则、待补图和待实测按 [评审进度](../../../../review/gameplay/packing/game-design/README.md) 追踪。引用时按 [PRD 资料身份与编号](PRD.md#资料身份与编号引用) 标明路线、题号、状态和尺寸；构建与采集范围由运行记录确认。

## 当前低保真

01–06 为六张局内稿，07 为 PR-17 首教三阶段，08 为 P33 重型借舱专项。尺寸是图内视口的布局 px，按钮去向以对应规格和下表为准。

| 稿件 | 已核对的旧稿冲突、出口与小屏状态 |
| --- | --- |
| [01 满载保存与成果交接](completion/completion-lowfi.png) | 重试移到底板，320／390／430 保留 2/2 和独立告警。满载失败时菜单标「停用」，返回可打开离开确认。保存后的跳过按成果类型交接，返航直达航线。 |
| [02 菜单、重玩与恢复](session-menu/session-menu-lowfi.png) | 暖纸确认写明 P51 实际 4/6 和两类影响。320／390 的取消回同一父菜单，重玩才回 3/6 初态。320 面板 12、13 对照开菜单前与取消后继续游戏的原局。普通保存失败仍能查看，大厅保护与恢复失败出口已画。 |
| [03 P04 三尺寸母版](board-states/board-master-lowfi.png) | 主目标改为「让全员合法登船」。320／390／430 对照 50／62／68 px 正方格，开局撤销和旋转禁用，提示开纸签，底板查看进只读层。 |
| [04 局内过程状态](board-states/board-states-lowfi.png) | 「只读查看」和「返回拼装」分开标记；320 舱转时查看停用，空页保留原槽，跨页回袋由玩家主动翻页。附近和底栏旋转按同一选中、锚点和冲突判定。 |
| [05 舱角、锁扣与跨区](cabin-controls/cabin-controls-lowfi.png) | 「锁定／解锁」配锁图标；320 可区分主动、从动、原位、目标与阻转。430 换锁和外扩示意保留 4 px 暂定标记。 |
| [06 提示纸签](hint-drawer/hint-drawer-lowfi.png) | 「具体一步」揭示前说明记录范围，收起保留指向，清除返回关系。320 有超时、告警并存和异尺寸关系对照，另画异页主动定位。 |
| [07 首教三阶段](onboarding/onboarding-lowfi.png) | 320 开局、首次失败、玩家恢复和成功退场分画。P01／P02／P31／P33／P37 对照真实局面，P32／P34／P35／P36／P41 补迁移和回看。 |
| [08 P33 重型借舱专项](cabin-controls/p33-heavy-lowfi.png) | 320 同一初态对照 D 留在原槽、跨界阻转与完整入区，展示恢复、预览、转向与撤销。P39 补证已登船的重型完全在活动区外。 |

## 旧稿引用

以下六张 **仅供布局对照，勿作实现依据**。旧 PNG 保留原样，历史评审正文保留原证据链接。首教既有分镜在[首教子规格](onboarding/onboarding.md#320-分镜与静态核对)保留为布局参考。

| 旧稿 | 尚未同步的内容与目标规格 |
| --- | --- |
| [P04 三尺寸母版](board-states/board-master-design.png) | 「填满 12 格」为旧任务文案。以[通关判定](PRD.md#2-一局怎么走)的伙伴计数与主目标为准。 |
| [局内过程状态](board-states/board-states-design.png) | 查看层旧标题为「查看船舱」。以[只读查看、附近旋转与撤销](board-states/board-states.md#伙伴操作只读查看与撤销)及候船页定位为准。 |
| [转舱与固定侧](cabin-controls/cabin-controls-design.png) | P37「固定／已固定」及旧预览线索。以[舱控和手势](cabin-controls/cabin-controls.md#控件身份和手势)为准。 |
| [满载与起飞](completion/completion-design.png) | 重试仍在目标签，完成权限与出口需更新。以[满载阶段](completion/completion.md#满载后的输入和反馈)和成果交接表为准。 |
| [菜单、离开与续局](session-menu/session-menu-design.png) | 旧模态、确认范围和失败处理。以[重玩确认](session-menu/session-menu.md#重玩确认的影响范围)和保存、恢复规格为准。 |
| [三级提示](hint-drawer/hint-drawer-design.png) | 「合法一步」和单一「收起」为旧稿。以[揭示、收起和清除](hint-drawer/hint-drawer.md#揭示收起与清除)及异常降级为准。 |
