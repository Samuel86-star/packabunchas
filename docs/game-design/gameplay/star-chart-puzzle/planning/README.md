# 拼合星图 · 策划索引

当前 Godot 采用[纯净原图与纯视觉提示](../README.md#本轮已采纳的观察与提示规则)，详见[交互契约](interaction-contract.md)和[提示规则](hint-drawer/hint-drawer.md)。下列早期 PRD、10 张低保真与浏览器状态保留作设计背景；其中商业阶梯已暂停，不是现行运行规则。

[玩法入口](../README.md) · [产品 PRD](PRD.md) · [界面速查](ui-states.md) · [低保真生成源](../../../../../demo/tools/star-chart-puzzle-planning/README.md) · [manifest](lowfi-manifest.json)

[Godot 专项低保真](godot-board-draft/README.md)已更新候选区：铭牌真实剩余数、单排原形拼片逐片按凹凸实形对齐整张纸面的垂直中线、多页首屏起常显页点、全放得下居中，以及纸面常驻操作提示。选中旋钮位于拼片正上方、无引线；再点片或点旋钮均顺转，连续点击位置不跳、拖起即收起。遵循[四站共用规则](../../../shared/gameplay-ui-master/candidate-trays.md)，覆盖 320×568 与 390×844；图稿本身为静态设计；对应 Godot 与高保真已同步，实际手势、双尺寸实采及边界见[候选区验收](../../../../review/gameplay/star-chart-puzzle/godot/candidate-tray.md)。图中其余底栏、全图弹窗和题目状态仍是既有分镜背景，当前运行语义以交互契约为准。

## 文档结构

| 交付 | 用途 |
| --- | --- |
| [产品 PRD](PRD.md) | 玩家承诺、SC-01～12、提示权益、完成恢复和证据边界。 |
| [界面速查](ui-states.md) | 界面语义→专项→PNG 面板→真实 state／transaction ID。 |
| [交互契约](interaction-contract.md) | 候选、输入、原图速览、纯视觉提示、主动揭示、重玩恢复与入场显影。 |
| [局内母版、过程与容量](board-states/board-states.md) | 三尺寸、J04 操作、J21 高容量与横滑。 |
| [选片、旋转与固定](piece-controls/piece-controls.md) | 现行上置旋钮、点片连转、双尺寸触区与运行证据；旧 J07 分镜另列。 |
| [首教与回看](onboarding/onboarding.md) | J01／J03／J07 首教及自主恢复。 |
| [提示与权益](hint-drawer/hint-drawer.md) | 现行缩域／推荐与明确一步；早期三级、跨页及商业事务作历史参考。 |
| [菜单、说明与续局](session-menu/session-menu.md) | 单层菜单、五步说明、重玩、离开和坏档恢复。 |
| [自动完成与出口](completion/completion.md) | 完整画、保存回执、迟到确认与返回航线。 |
| [航线画册与桌面壁纸](album-wallpaper/README.md) · [可点击低保真](album-wallpaper/prototype.html) | 原生切片已接入看图续拼、双列画册、本地壁纸与独立明信片。另含番外商业提案及两档手机设计稿。 |
| [关卡总览](level-design/overview.md) · [22 题任务书](level-design/levels.md) · [关卡设计思路与量化标准](level-design/difficulty-metrics.md) | 学习链、难度、逐题制作、量化体检与体验验收标准。 |

## 早期网页 10 张低保真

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

上表十张早期网页 PNG 由其生成器从五道代表题的真实切分、合法动作和事务状态全量输出；不得手改。每帧的状态 ID、`stateActions`、`transactionActions`、视口、区域、触区动作和哈希见[低保真 manifest](lowfi-manifest.json)。输出先在临时目录完整生成，再逐个替换生成物，失败不覆盖旧稿，也不触碰同目录的策划文档。

## 早期验证与证据边界

- 早期 10 张低保真共 125 帧。两档重点状态与独立试玩对齐；图稿保留华文黑体作为通用示意字体，顶部进度和完成回执用对应随包字体。430×932 和 J03 仍为产品设计覆盖。
- [两档运行验收](../../../../review/gameplay/star-chart-puzzle/runtime/README.md)记录 J01／J04／J07／J21 的认可构建。Chromium 适配宿主已验证触控、分页、提示及保存故障注入；认可范围为两档运行画面，低保真是复现设计的静态分镜。
- 低保真由[生成器](../../../../../demo/tools/star-chart-puzzle-planning/README.md)输出。验证覆盖规则、事务与每帧状态重放、触区、文字边界、链接、产物哈希及两次生成字节一致。
- 独立试玩的离开和保存失败与正式产品的差异见 [PRD](PRD.md#4-完成重玩与恢复)；完整 22 关生产、实体微信、真人体验及真实分享／广告仍待验收。历史图册与早期 Phase A 夹具只用于追溯。
