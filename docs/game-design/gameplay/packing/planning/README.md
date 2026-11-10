# 船舱拼装 · 策划索引

[关卡设计总览](level-design/overview.md) · [一期总规划](../../phase-one-150.md) · [路线表](../../phase-one-route.csv) · [当前运行说明](../README.md)

| 交付 | 用途 |
| --- | --- |
| [玩法总 PRD](PRD.md) | 玩家任务、核心规则、跨模块契约和 P0–P2 验收。 |
| [局内母版与过程状态](board-states/board-states.md) | P04 三尺寸主界面、合法试放、冲突回位、分端分页、抓取和三尺寸预算与静态图稿。 |
| [转舱、联动与固定侧](cabin-controls/cabin-controls.md) | 单舱、双舱、反向联动、跨边界阻转、异尺寸与锁扣。 |
| [首次引导](onboarding/onboarding.md) | 开局、首次失败与恢复、成功退场的 320 分镜，以及机制迁移与回看。 |
| [提示纸签](hint-drawer/hint-drawer.md) | 方向提示、具体动作、异页授权和异步记录。 |
| [自动完成与起飞](completion/completion.md) | 合法满载、成果保存、跳过和返航。 |
| [菜单、离开与续局](session-menu/session-menu.md) | 设置、重玩、保存失败、冷启动、切题和历史记录；[重玩确认影响范围](session-menu/session-menu.md#重玩确认的影响范围)。 |
| [关卡设计总览](level-design/overview.md) · [60 道逐关题卡](level-design/levels.md) | 六章学习链、慢想难度、P01–P60 合法见证与误入复演。 |

按[星讯编织台的策划结构](../../star-letter-weaving/planning/README.md)组织交付。低保真稿是数据对照后的静态线框，属于二次审批后的目标设计；[当前美术参考与认可状态](../ui-art/README.md)、[研发接入与预览](../../../../dev/gameplay/packing/README.md)、[真实运行图册](../../../../review/gameplay/packing/runtime/index.html)各保留原有身份。主稿以 P04 为例，构图参照 [board.png](../ui-art/board.png)，小屏另参考 [initial-small.png](../ui-art/initial-small.png)；示例盘面由正式题目及规则推演；具体动作示例以可复演的正式题见证为依据。图例文字与对照标记用于沟通状态，不是生产素材或真实交互截图。

本轮目标规则、待补图和待实测按 [二次审批决策与修订记录](../../../../review/gameplay/packing/game-design/product-design-review.md) 追踪。引用时按 [PRD 资料身份与编号](PRD.md#资料身份与编号引用) 标明路线、题号、状态和尺寸；构建与采集范围由运行记录确认。

## 当前低保真

同一稿件只保留最新版本。更新时覆盖原文件；已被取代的图稿和临时导出不存放在策划目录。不同场景的专项图各自保留当前版本。

以下 18 张均为产品目标稿。320×568、390×844、430×932 是图内布局尺寸。生成源和命令见 [Python/Pillow 绘制器](../../../../../demo/tools/packing-planning/README.md)。图稿按正式题面快照绘制；保存、恢复、输入、真人理解及实体微信均为待验行为。

| 稿件 | 覆盖状态 |
| --- | --- |
| [01 满载保存与交接](completion/completion-lowfi.png) | 320 末步、保存、两动作离开风险；390 非模态成功及观看起飞；320／390／430 保存失败。 |
| [02 设置、重玩与续局](session-menu/session-menu-lowfi.png) | 320／390 菜单切换、重玩确认及取消回原局；320 偏好未保存、恢复失败和满载结果。 |
| [03 P04 三尺寸母版](board-states/board-master-lowfi.png) | 50／62／68 px 方格、完整船壳、口袋伙伴双轴居中及单行底板。 |
| [04 局内过程](board-states/board-states-lowfi.png) | 完整编辑棋盘、合法与非法试放、P35 固定槽及空页、P51 锁态、P05 旋转受阻。 |
| [05 舱角、锁扣与跨区](cabin-controls/cabin-controls-lowfi.png) | 主动与从动、实际边界、锁定及解锁，4 px 为对照基线。 |
| [06 两档提示](hint-drawer/hint-drawer-lowfi.png) | 同纸签方向与具体动作、关闭、查找、异页待展示、过期、无结论及受限不可达。 |
| [07 首教三阶段](onboarding/onboarding-lowfi.png) | 320 开局、首次失败、恢复及退场，含 P05 触屏和 PC 对照。 |
| [08 P33 借舱专项](cabin-controls/p33-heavy-lowfi.png) | 同一初态比较零交叠、合法跨界、完整入区、撤销；P39 补证活动区外。 |
| [09 P39 松手前阻转](cabin-controls/p39-drop-block-lowfi.png) | 320 合法试放、同格落位和再按右舱，390 对照试放与阻转。 |
| [10 P01 满载恢复](completion/p01-pending-recovery-lowfi.png) | 320／390 棋盘已保存、继续 P01、同一成果续办和切题保留。 |
| [11 普通返回与保护](session-menu/recovery-choices-lowfi.png) | 迟到成功后的目的页、多检查点直接恢复、保护与资源失败出口。 |
| [12 复合成果与回看](completion/result-handoff-lowfi.png) | P04、P12、P60 的正常、返航和强退恢复。 |
| [13 复杂状态三尺寸](board-states/complex-sizes-lowfi.png) | P39 真实跨线、P51 告警和异页、P01 未存风险。 |
| [14 430 左右手触达](cabin-controls/one-hand-lowfi.png) | 舱角、抓取和锁扣触达实验路径，单手待验。 |
| [15 分页与撤销](board-states/pocket-actions-lowfi.png) | 凹形和细条抓取、离屏清选中、空白起手带、页脚取消和换锁撤销。 |
| [16 P39 跨区末步](cabin-controls/p39-final-lowfi.png) | 6/7 合法试放、7/7 自动完成。 |
| [17 学习链与中断](onboarding/learning-checkpoints-lowfi.png) | P09 与 P31、P38 恢复、P40 断点与 P60 续局。 |
| [18 保存与交接边界](completion/recovery-edge-cases-lowfi.png) | 普通短等、迟到成功、满载取消预约、独立成果入口、P12 待跨星。 |

## 本轮纸面验收

| 场景 | 判定 |
| --- | --- |
| P01 末步、返回和切题 | 2/2 与真实保存阶段分开。只有可验证的满载检查点能恢复同一成果。登记成功消费有效预约或显示非模态结果，离开后只更新入口。 |
| P39 合法跨界与恢复 | 试放、落位与再转指向同一真实边界。跨区可以是合法中间态或末步，撤销与满载仍按规则。编辑页直接验收占格、缺格、转区、锁侧和抓取。 |
| P51 异页与辅助 | 只展示仍有效的授权档位。未请求具体动作时不会提前揭示。展示后异步记录，缺证据的冷启动不判独立。 |
| P12 复合成果交接 | 保留同屏实际成果及独立待跨星动作，大厅主按钮写实际题号或目的地，预告只读。 |

正式与一期分别取证，题面、路线和规则身份见[逐题正式视图](level-design/levels.md#正式旅程逐题视图)。完成路径复演不证明真人难度或新版交互通过。

## 旧稿引用

[历史评审图稿](../../../../review/gameplay/packing/game-design/README.md#历史评审图稿)只用于追溯。当前运行记录按采集构建引用。
