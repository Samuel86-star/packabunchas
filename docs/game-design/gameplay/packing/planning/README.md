# 船舱拼装 · 策划索引

**当前执行边界：** Godot 当前开放 P01–P30（5 章 × 6 关），运行行为以[当前说明](../README.md)和已批准的[迁移方案](../../../../dev/godot-five-routes-level-migration.md)为准。下列60题及P39/P51属于原题型策划参考，不表示当前开放关卡。编辑底栏保留「撤销／提示」，普通伙伴的旋转钮随选中出现；通关保存失败提供显式重试。

[关卡设计总览](level-design/overview.md) · [一期总规划](../../phase-one-150.md) · [路线表](../../phase-one-route.csv) · [当前运行说明](../README.md)

| 交付 | 用途 |
| --- | --- |
| [玩法总 PRD](PRD.md) | 玩家任务、核心规则、跨模块契约和 P0–P2 验收。 |
| [局内母版与过程状态](board-states/board-states.md) | P04 三尺寸主界面、合法试放、冲突回位、分端分页、抓取和三尺寸预算与静态图稿。 |
| [Godot 局内美术与动效方案](art-motion.md) | P01 首轮计划、P04 复用验证、动效触发和两档验收。 |
| [转舱、联动与固定侧](cabin-controls/cabin-controls.md) | 单舱、双舱、反向联动、跨边界阻转、异尺寸与锁扣。 |
| [首次引导](onboarding/onboarding.md) | 开局、首次失败与恢复、成功退场的 320 分镜，以及机制迁移与回看。 |
| [提示纸签](hint-drawer/hint-drawer.md) | 方向提示、具体动作、异页定位和内部辅助记录。 |
| [自动完成与起飞](completion/completion.md) | 合法满载、非模态结果、内部记录、跳过和返航。 |
| [菜单、离开与续局](session-menu/session-menu.md) | 设置、重玩、无感记录、冷启动、切题和旧记录；[重玩确认影响范围](session-menu/session-menu.md#重玩确认的影响范围)。 |
| [关卡设计总览](level-design/overview.md) · [60 道逐关题卡](level-design/levels.md) | 六章学习链、慢想难度、P01–P60 合法见证与误入复演。 |

按[星讯编织台的策划结构](../../star-letter-weaving/planning/README.md)组织交付。低保真稿是数据对照后的静态线框，属于产品目标设计；[当前美术参考与认可状态](../ui-art/README.md)、[研发接入与预览](../../../../dev/gameplay/packing/README.md)、[真实运行图册](../../../../review/gameplay/packing/runtime/index.html)各保留原有身份。主稿以 P04 为例，构图参照 [board.png](../ui-art/board.png)，小屏另参考 [initial-small.png](../ui-art/initial-small.png)；示例盘面由正式题目及规则推演；具体动作示例以可复演的正式题见证为依据。图例文字与对照标记用于沟通状态，不是生产素材或真实交互截图。

当前保存与续局按迁移契约执行：有效动作自动记录；盘面完成后只有写入及读回校验成功才解锁和庆祝。失败保留盘面并提供同一完成标识的重试，冷启动恢复最后有效记录。旧档保持只读，损坏邻关不得被新写入覆盖。

引用时按 [PRD 资料身份与编号](PRD.md#资料身份与编号引用) 标明路线、题号、状态和尺寸；构建与采集范围由运行记录确认。

## 当前低保真

同一稿件只保留最新版本。更新时覆盖原文件；已被取代的图稿和临时导出不存放在策划目录。不同场景的专项图各自保留当前版本。

以下图稿使用 320×568、390×844、430×932 布局尺寸，按正式题面快照绘制。手机控件以 03、19 为准，其他专项图用于对应流程与状态核对。触控和真人理解需在实际客户端验证。 [Python/Pillow 绘制器](../../../../../demo/tools/packing-planning/README.md)

| 稿件 | 覆盖状态 |
| --- | --- |
| [01 自动完成与交接](completion/completion-lowfi.png) | 320 末步与三尺寸非模态通关构图。图中按钮为微信既有流程。 |
| [02 设置、重玩与续局](session-menu/session-menu-lowfi.png) | 320／390 菜单切换、重玩确认、取消回原局、确认后初局及设置平铺。 |
| [03 P04 三尺寸母版](board-states/board-master-lowfi.png) | 50／62／68 px 方格、完整船壳、口袋各伙伴轮廓对齐完整浅纸面中线及居中的「撤销」「提示」。 |
| [04 局内过程对照](board-states/board-states-lowfi.png) | 完整编辑棋盘、合法与非法试放、P35 固定槽及空页、P51 锁态、P05 旋转受阻。手机操作入口见 19。 |
| [05 舱角、锁扣与跨区](cabin-controls/cabin-controls-lowfi.png) | 主动与从动、实际边界、锁定及解锁，4 px 为对照基线。 |
| [06 两档提示](hint-drawer/hint-drawer-lowfi.png) | 同纸签方向与具体动作、关闭、查找、异页待展示、过期、无结论及受限不可达。 |
| [07 首教三阶段](onboarding/onboarding-lowfi.png) | 320 开局、首次失败、恢复及退场，含 P05 触屏和 PC 对照。 |
| [08 P33 借舱专项](cabin-controls/p33-heavy-lowfi.png) | 同一初态比较零交叠、合法跨界、完整入区、撤销；P39 补证活动区外。 |
| [09 P39 松手前阻转](cabin-controls/p39-drop-block-lowfi.png) | 320 合法试放、同格落位和再按右舱，390 对照试放与阻转。 |
| [10 P01 通关与续局](completion/p01-completion-resume-lowfi.png) | 320／390 通关结果、大厅继续、同结果接回和切题保留待看成果。 |
| [11 续局与资源出口](session-menu/resume-and-resources-lowfi.png) | 最近有效局面续接、无记录回本关初局，以及资源加载失败出口。 |
| [12 复合成果与回看](completion/result-handoff-lowfi.png) | P04、P12、P60 的正常、返航和中断恢复。 |
| [13 复杂状态三尺寸](board-states/complex-sizes-lowfi.png) | P39 真实跨线、P51 异页提示、P01 非模态通关结果。 |
| [14 430 左右手触达](cabin-controls/one-hand-lowfi.png) | 舱角、抓取和锁扣触达实验路径，单手待验。 |
| [15 分页与撤销](board-states/pocket-actions-lowfi.png) | 凹形和细条抓取、离屏清选中、空白起手带、页脚取消和换锁撤销。 |
| [16 P39 跨区末步](cabin-controls/p39-final-lowfi.png) | 6/7 合法试放、7/7 自动完成及非模态结果。 |
| [17 学习链与中断](onboarding/learning-checkpoints-lowfi.png) | P09 与 P31、P38 恢复、P40 断点与 P60 续局。 |
| [18 成果交接与中断](completion/handoff-resume-lowfi.png) | 编辑局与待看成果并存、P12 收卡及待跨星入口。 |
| [19 手机旋转与候船横滑](board-states/mobile-controls-lowfi.png) | P04 单页、P08 多页首屏／选中／第二页均覆盖 320×568 与 390×844，另保留 P05 补位后单页、P51 重型。 |

## 本轮纸面验收

| 场景 | 判定 |
| --- | --- |
| P01 末步、返回和切题 | 2/2 直接显示非模态结果。Godot 自动起飞，播放中可跳过。切题保留已得及待看成果。 |
| P39 合法跨界与恢复 | 试放、落位与再转指向同一真实边界。跨区可以是合法中间态或末步，撤销与满载仍按规则。编辑页直接验收占格、缺格、转区、锁侧和抓取。 |
| P51 异页与辅助 | 只展示仍有效的授权档位。未请求具体动作时不会提前揭示。提示先展示，内部记录不阻断界面；证据不足时不推断独立。 |
| 普通续局与内部保护 | 最近有效记录直接续接；无可用记录回本关初局。玩家无保存异常界面。内部注入异常时验证快照、版本、旧写入隔离与成果防重复。 |
| P12 复合成果交接 | 保留同屏实际成果及独立待跨星动作，大厅主按钮写实际题号或目的地，预告只读。 |

正式与一期分别取证，题面、路线和规则身份见[逐题正式视图](level-design/levels.md#正式旅程逐题视图)。完成路径复演不证明真人难度或新版交互通过。

## 旧稿引用

[历史评审图稿](../../../../review/gameplay/packing/game-design/README.md#历史评审图稿)只用于追溯。当前运行记录按采集构建引用。

候船口袋本轮按[共用候选区契约](../../../shared/gameplay-ui-master/candidate-trays.md)更新：居中标题、单排各伙伴按真实轮廓对齐完整浅纸面中线、多页首屏起的纸面内只读圆点与物件下方常驻暖褐操作说明。03／19 与 07 对应分镜为产品低保真。两档美术稿见[候船口袋](../ui-art/README.md#手机旋转与候船口袋美术图)，原生实现与实际关卡状态见[候船区复核](../../../../review/gameplay/packing/candidate-trays.md)。

静态检查：专用绘制器完成 171 个手机分镜、1156 个活动矩形的现有检查，并增加圆点完整外轮廓与纸面边界、标题及常驻说明／旋钮净空断言。与上一版比较，152 条棋盘格尺输出完全一致；实际查看 320×568 与 390×844 的单页、多页首屏、选中及第二页整页和口袋局部。下方操作说明为 12 px 暖褐字，纯色纸面静态对比度约 6.25:1。本次旋钮位置修正已同步原生实现与独立静态美术稿；原生验证见[候船区复核](../../../../review/gameplay/packing/candidate-trays.md)，实体设备仍待验。

伙伴垂直对齐按完整浅色内纸面执行；普通、选中与翻页共用中心，露边同排。两档纸面及轮廓量值见[伙伴组对齐](board-states/board-states.md#伙伴组对齐)，不以标题、说明或旋钮扣减后的区域代替。
