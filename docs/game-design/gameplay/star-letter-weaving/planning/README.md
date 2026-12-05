# 星讯编织台 · 策划索引

[返回玩法说明](../README.md) · [已认可的局内母版及来源](../ui-art/README.md) · [一期航线总策划](../../phase-one-150.md)

[界面状态规格](ui-states.md) · [四站待选区共用规范](../../../shared/gameplay-ui-master/candidate-trays.md)

**当前待选区设计：** 上沿居中名称与真实总剩余，中部完整纸卡单行。只要有可操作待选卡，操作文字始终在卡片正下方的浅色内容纸面内居中：单页「- 向上拖卡 -」，多页「- 向上拖卡，横滑翻页 -」。不因首次拿取、学会横滑、选中或首教收起而消失。多页从头到尾在内容纸面内右上显示只读圆点，当前点深色实心，其他点清楚可辨；与铭牌、铆钉、皮边和卡面留明确净空。单页整组居中，无圆点或露边；多页保留真实邻卡露边与 Godot 连续横滑。 本轮已同步低保真、高保真设计与 Godot；两尺寸原生采图及交互回归已通过。

| 文档 | 用途 |
| --- | --- |
| [玩法总 PRD](PRD.md) | 核心规则、跨模块约定、制作顺序和验收条件 |
| [关卡设计总览](level-design/overview.md) · [22 关逐关蓝图](level-design/levels.md) | 章节梯度、候选题状态、逐关命题与反例 |
| [首次引导](onboarding/onboarding.md) | S01 从 4/7 到 7/7、格点容错与 S02 转向示例 |
| [局内过程状态](board-states/board-states.md) | 开局、摆卡、转向、收回、分页及纸面浏览 |
| [译读星讯](signal-reading/signal-reading.md) | 检查顺序、失败定位和来信揭晓 |
| [提示信签](hint-drawer/hint-drawer.md) | 分层指引、使用额度、卡关保底与回退 |
| [菜单、重玩与续局](session-menu/session-menu.md) | 平铺设置、直接重玩、一次恢复与无感续局 |

模块低保真 PNG 与各自说明同目录。设计规格与运行状态分别记录。

Godot S01 的自动触发与回信演出见[审批定案](signal-reading/godot-auto-read-proposal.md#5-审批结果与演出升级定案2026-11-26)。

PRD 只汇总目标、约束与验收，并回链各模块；不为同一流程另立一套规则。本目录 PNG 是策划线框。真实运行截图和触摸结果见运行验收，真人理解另行验证。

| 低保真稿 | 当前同步范围 |
| --- | --- |
| [待选区两档状态](board-states/candidate-tray-states.png) | 当前 Godot 设计：真实 S01 4/7、九张多页首屏与横滑末端；[320 单帧](board-states/s01-4of7-320.png)／[390 单帧](board-states/s01-4of7-390.png) |
| [旧局内过程分镜](board-states/board-states-design.png) | 保留转向、合法虚影与重叠等规则示例；旧托盘及底栏不作为当前设计 |
| [首次引导](onboarding/onboarding-design.png) | 两档 S01 4/7→7/7，小屏修正与 S02 转向 |
| [提示信签](hint-drawer/hint-drawer-design.png) | 两档观察、关系、具体一步与已完成，接入计数放在顶部信签 |
| [译读星讯](signal-reading/signal-reading-design.png) | 两档 S03 译读前、翻牌、分组定位与《星港来信》，独立试玩出口为「返回选关」 |
| [菜单与续局](session-menu/session-menu-design.png) · [三步玩法说明](session-menu/gameplay-guide-lowfi.png) | 平铺设置、直接重玩＋恢复、无感续局已同步；玩法说明改为独立单层三步图示，滑动切换并直接回局 |

本轮新待选区低保真按 320×568／底部安全区 34 px 和 390×844／0 px 独立排版，生成入口为 `demo/tools/star-letter-weaving-planning/render.py`，只作静态设计。其余首次引导、提示、译读和菜单 PNG 保留旧微信规则分镜，其中旧页容量与工具栏不代表当前 Godot 布局。旧[微信运行验收](../../../../review/gameplay/star-letter-weaving/runtime-tray-footer/README.md)仅追溯来源；不作为 Godot 证据。本轮 Godot 功能与两尺寸视觉检查见[待选区验收](../../../../review/gameplay/star-letter-weaving/candidate-tray.md)；实体移动设备仍待验。
