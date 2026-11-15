# 拼合星图 · 策划索引

[玩法入口](../README.md) · [产品 PRD](PRD.md) · [界面速查](ui-states.md) · [低保真生成源](../../../../../demo/tools/star-chart-puzzle-planning/README.md) · [manifest](lowfi-manifest.json)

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
| [高容量与横滑](board-states/capacity-lowfi.png) | J21 三尺寸、横滑、末页、补位与页点更新。 |
| [选片与固定](piece-controls/piece-controls-lowfi.png) | 旋转、离页保向、固定、复合撤销和手势中断。 |
| [提示纸签](hint-drawer/hint-drawer-lowfi.png) | 三层提示、主动揭示、`3→2→1→0`、收起和失效。 |
| [提示商业化](hint-drawer/hint-monetization-lowfi.png) | 首次免费、分享、广告、补发、免费复核与宿主降级。 |
| [首教](onboarding/onboarding-lowfi.png) | J01／J03／J07 首教、收起、跳过和回看。 |
| [五步玩法说明](session-menu/gameplay-guide-lowfi.png) | 暖纸弹层、关键区域截图、滑动页点与页码。 |
| [完成与出口](completion/completion-lowfi.png) | 全就位、空托盘退场、保存回执和真实恢复点。 |
| [菜单与恢复](session-menu/session-menu-lowfi.png) | 两档直接重开、撤销恢复、无感续局，以及写失败、离开和坏档。 |

所有 PNG 由生成器从五道代表题的真实切分、合法动作和事务状态全量输出；不得手改。每帧的状态 ID、`stateActions`、`transactionActions`、视口、区域、触区动作和哈希见[低保真 manifest](lowfi-manifest.json)。输出先在临时目录完整生成，再逐个替换生成物，失败不覆盖旧稿，也不触碰同目录的策划文档。

## 检查与证据边界

- 静态检查：`design-validation.mjs` 负责规则重放与反例；`star-chart-planning-transactions` 负责提示权益、回执身份与恢复；`star-chart-planning-data` 负责面板来源；`star-chart-planning-render` 负责布局、触区动作、输出保护与字节一致；`star-chart-planning-evidence` 负责玩法链与事务链的独立重放；`star-chart-planning-files` 负责正式文件与本地链接。
- 先执行临时输出并逐张目检，再写正式 planning。具体命令见[生成器 README](../../../../../demo/tools/star-chart-puzzle-planning/README.md)。
- 现有运行只有六个旧 Phase A 规则夹具，三级提示、商业阶梯和新恢复流程均未因此实装。静态图通过不等于运行通过。
- 历史 93 帧、旧四工具布局与原评审只作归档证据，不与本轮输出混算。既有 `design-atlas/cover.json` 哈希失败独立报告，不修改历史文件。
- 真机手势、真实最近槽算法、原生安全区、存档 IO、宿主广告／分享、性能、真人体验、22 关生产和用户美术认可均待各自验收。
- 后续设备与真人执行继续沿用[走查清单](../../../../review/gameplay/star-chart-puzzle/game-design/walkthrough-checklist.md)，分别记录静态、设备和真人证据。

### 当前同步验证

- 低保真全量重导 10 图、116 帧，采用华文黑体。按认可稿对齐托盘横滑、顶部「查看」、顶部首教和提示，并保留两档菜单、直接重开、撤销恢复、无感续局和完成回执。
- 设计校验 3042 项通过，覆盖 107 个状态，8 个定向变异全部捕获。专用策划测试 52 项通过。保护测试比较导图前后的受保护文件，已存在的设计归档与本地文件不影响该检查。

### 上一版实际验证记录（直接重开调整前）

- `node assets/art/journal-source/play/star-chart-puzzle/design-validation.mjs`：**3101 项通过**，109 个状态，8 个定向变异全部捕获。
- `node --test demo/tests/star-chart-planning-transactions.test.mjs demo/tests/star-chart-planning-data.test.mjs demo/tests/star-chart-planning-render.test.mjs demo/tests/star-chart-planning-evidence.test.mjs demo/tests/star-chart-planning-files.test.mjs`：全部通过，覆盖事务、导出、渲染、证据重放、正式文件、链接和保护路径。
- 临时与正式输出均为 **10 张 PNG、114 帧**；两次独立生成字节一致，正式 10 张与最终目检临时稿逐张 SHA-256 一致。
- 已实际打开全部 10 张并检查开局、部分完成、全就位、完成后空托盘、选中、禁用、无效释放、保存失败、恢复、出口、三层提示、商业降级和 5 页说明；另按原始 320 像素抽查默认纸签、侧签和索引页卡。正式母版、提示、商业、说明、恢复和完成图再次抽看。
- 独立只读审查发现的成果重复登记、坏档降级既往成果、奖励档位错配、已付权益被吞、保存失败仍宣称“最近确认”、跨尝试迟到回执、隐藏期泄露目标片、盘面键依赖片序、空键与跨关键、拖动重复画片、页卡与页点缺动作、输出未保护等问题，已各自补失败测试后修复并重新生成全部图稿。
- `node demo/tests/star-chart-design-files.mjs` 仍因历史 `design-atlas/cover.json` 哈希不一致退出 1：实际 `3e126c…`，清单期望 `a9efdd…`。未修改历史证据，也未计入本轮通过项。
- `rtk test node --test --test-concurrency=1 demo/tests/*.test.js`：全量 940 项中有 11 项失败，均在本轮未修改范围（历史哈希、路线／打包、journal-native 字体、seat 基线、星港包、transfer-campaign 实时规划器）。其中 `transfer-campaign` 已在未改动的 `D:/packabunchas` 检出上复现同样失败，确认与本次无关。

**仍未验证：**真实最近槽算法、真机手势、原生安全区、真实存档 IO、宿主广告／分享、微信性能、真人理解／检索体验、22 关正式生产和用户美术认可。静态检查与目检不得替代这些验收。
