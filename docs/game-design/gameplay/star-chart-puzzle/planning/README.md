# 拼合星图 · 策划索引

[玩法入口](../README.md) · [产品 PRD](PRD.md) · [界面速查](ui-states.md) · [低保真生成源](../../../../../demo/tools/star-chart-puzzle-planning/README.md) · [manifest](lowfi-manifest.json)

[Godot 局内低保真提案（待审）](godot-board-draft/README.md)覆盖随片旋转、双键底栏和拼完分镜。

## 文档结构

| 交付 | 用途 |
| --- | --- |
| [产品 PRD](PRD.md) | 玩家承诺、SC-01～12、提示权益、完成恢复和证据边界。 |
| [界面速查](ui-states.md) | 界面语义→专项→PNG 面板→真实 state／transaction ID。 |
| [交互契约](interaction-contract.md) | 候选、输入、撤销、主动揭示、权益事务和恢复规则。 |
| [局内母版、过程与容量](board-states/board-states.md) | 三尺寸、J04 操作、J21 高容量与横滑。 |
| [选片、旋转与固定](piece-controls/piece-controls.md) | J07 朝向、离页、固定、撤销快照和中断。 |
| [首教与回看](onboarding/onboarding.md) | J01／J03／J07 首教及自主恢复。 |
| [提示与权益](hint-drawer/hint-drawer.md) | 观察／关系／具体一步、跨页、连续转向和商业降级。 |
| [菜单、说明与续局](session-menu/session-menu.md) | 单层菜单、五步说明、重玩、离开和坏档恢复。 |
| [自动完成与出口](completion/completion.md) | 完整画、保存回执、迟到确认与返回航线。 |
| [关卡总览](level-design/overview.md) · [22 题任务书](level-design/levels.md) | 学习链、难度、逐题制作和后续走查。 |

## 当前 10 张低保真

| 图稿 | 主要覆盖 |
| --- | --- |
| [局内母版三尺寸](board-states/board-master-lowfi.png) | J04 320／390／430 开局、固定区域与禁用。 |
| [落位与查看](board-states/board-states-lowfi.png) | 中性预览、部分完成、撤销、五类无效释放、全图往返。 |
| [高容量与横滑](board-states/capacity-lowfi.png) | J21 两档第 1／2／7 页、补位与页点更新；430 为规划开局。 |
| [选片与固定](piece-controls/piece-controls-lowfi.png) | 旋转、离页保向、固定、复合撤销和手势中断。 |
| [提示纸签](hint-drawer/hint-drawer-lowfi.png) | 三层提示、主动揭示、`3→2→1→0`、收起和失效。 |
| [提示商业化](hint-drawer/hint-monetization-lowfi.png) | 首次免费、分享、广告、补发、免费复核与宿主降级。 |
| [首教](onboarding/onboarding-lowfi.png) | J01／J03／J07 首教、收起、跳过和回看。 |
| [五步玩法说明](session-menu/gameplay-guide-lowfi.png) | 暖纸弹层、关键区域截图、滑动页点与页码。 |
| [完成与出口](completion/completion-lowfi.png) | 两档完整航图、保存回执及独立试玩出口。 |
| [菜单与恢复](session-menu/session-menu-lowfi.png) | 两档直接重开、撤销恢复、无感续局，以及写失败、离开和坏档。 |

所有 PNG 由生成器从五道代表题的真实切分、合法动作和事务状态全量输出；不得手改。每帧的状态 ID、`stateActions`、`transactionActions`、视口、区域、触区动作和哈希见[低保真 manifest](lowfi-manifest.json)。输出先在临时目录完整生成，再逐个替换生成物，失败不覆盖旧稿，也不触碰同目录的策划文档。

## 当前验证与证据边界

- 当前 10 张低保真共 125 帧。两档重点状态与独立试玩对齐；图稿保留华文黑体作为通用示意字体，顶部进度和完成回执用对应随包字体。430×932 和 J03 仍为产品设计覆盖。
- [两档运行验收](../../../../review/gameplay/star-chart-puzzle/runtime/README.md)记录 J01／J04／J07／J21 的认可构建。Chromium 适配宿主已验证触控、分页、提示及保存故障注入；认可范围为两档运行画面，低保真是复现设计的静态分镜。
- 低保真由[生成器](../../../../../demo/tools/star-chart-puzzle-planning/README.md)输出。验证覆盖规则、事务与每帧状态重放、触区、文字边界、链接、产物哈希及两次生成字节一致。
- 独立试玩的离开和保存失败与正式产品的差异见 [PRD](PRD.md#4-完成重玩与恢复)；完整 22 关生产、实体微信、真人体验及真实分享／广告仍待验收。历史图册与早期 Phase A 夹具只用于追溯。
