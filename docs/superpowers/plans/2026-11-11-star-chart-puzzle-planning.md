# Star Chart Puzzle Planning Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将拼合星图现行 PRD、恢复与提示商业契约、五道代表题合法状态和三尺寸低保真统一为一套可复现、可审查的 planning 交付。

**Architecture:** 继续以 `design-data.mjs` 的五题固定切分和动作重放为玩法证据，新增独立的提示权益／会话恢复纯状态机，避免把宿主能力伪装成已有实现。Node 导出器直接读取并校验真实状态，Pillow 只消费该导出和源图；每个面板绑定 state ID，生成 manifest，历史 Canvas 图册和 `ui-art` 不参与重写。

**Tech Stack:** Node.js ES modules、`node:test`、Python 3、Pillow、Markdown、PNG。

**Spec:** `docs/game-design/gameplay/star-chart-puzzle/planning/PRD.md`，以及 2026-11-11 用户在会话中明确批准的本计划 Global Constraints（D1／D2／D3 全部采纳，明确不改 `ui-art`）。

## Global Constraints

- 绝对不得修改 `docs/game-design/gameplay/star-chart-puzzle/ui-art/**`；不得修改 `demo/phase-one/**`、微信运行代码或 `bridge-workshop`。
- 不自动 commit 或 push；本计划所有检查点均只做 diff／测试，不包含提交步骤。
- 只使用 J01／J03／J04／J07／J21 五道代表题及其固定净图、切分、初向、候选顺序和合法动作；不得宣称覆盖 22 关生产包。
- 新图必须经“真实数据导出→规则校验／状态重放→Pillow 渲染→临时目录逐图目检→显式正式输出”产生；禁止先手动画稿再补数据。
- 每次共享绘制函数变化后重渲全部 10 张 planning PNG；每次运行均重建全部面板和 manifest，不做局部缓存覆盖。
- 核心尺寸：320×568、390×844、430×932；320 的 J04／J21 格尺为 58／38 px，390／430 的 J04 为 99／111 px。触区至少 44×44，相邻独立触区净距至少 8 px，底部与宿主胶囊按静态预算绘制并标待真机复核。
- 320 使用侧签与独立候选索引；390／430 使用棋盘下横签。底栏上排“旋转／撤销／提示”，下排“查看全图”；托盘固定三槽、三片／页、过滤压紧、末页从左填充。
- 所有按钮文案不超过 4 个字。可撤销单片操作不确认，可自愈错误不弹窗；整关重玩保留一次轻确认。
- 提示语义为观察／关系免费；跨页浏览和候选索引免费；只有具体拼片＋正确朝向＋目标槽实际可读时才登记辅助和计次。
- 具体一步按每关独立持久账本执行：首次免费、第二次分享、第三次起激励广告；同盘面同条免费回看，撤销回旧盘仍免费，重玩和冷启动不刷新。
- 盘面键由题目／内容版本、已放集合和全部朝向组成；提示键由盘面键＋目标片＋具体一步类型组成。页码、选择、弹层和在途拖动不改变盘面键。
- 分享／广告取消、失败或宿主能力不可用不扣次、不显示成功；奖励完成但答案未展示时保存待领取权益，恢复后补发；无有效一步不发起商业化。分享卡不得包含目标片、目标槽或正确朝向。
- 玩法说明固定 5 页：看全图／选片翻页／旋转／拖放撤销／提示；一屏一步，左右滑动、页点和页码同步，任一页关闭都回原局，不改盘面、历史或辅助。
- 末片立即显示完整画；基础通关及返回航线不需要广告、分享或付费。成果确认前不得宣称已保存／解锁／收藏。保存失败、回执未知和离开不得制造无意义阻断，离开文案必须说明实际恢复点。
- 重玩确认后立即显示内存新局；写入失败可继续新局、重试或回旧局。坏档保留原始恢复字节，以独立新尝试恢复，不宣称已覆盖修复。
- 历史 `docs/review/**` 和 `demo/tools/star-chart-art-review/**` 保持历史身份。既有 `design-atlas/cover.json` 哈希失败单列，不擅改历史证据制造通过。
- 最终必须明确：真实运行、真机手势、宿主广告／分享、真实存档 IO、原生安全区、真人体验、22 关生产和用户美术认可均未由本轮静态图稿验证。

## Review Focus

- 同目标第三层旋转与普通改选／落位／撤销的失效条件不同；Task 1 用 `3→2→1→0` 及改选清除测试固定。
- 普通跨页到页与主动揭示不得混为一次扣费动作；Task 1／2 分别测试“到页未揭示”和“实际展示才入账”。
- 奖励已完成但应用中断、权益已持久化而盘面随后变化时不得重复收费；Task 2 用补发与免费复核测试固定。
- 保存失败但内存新局已产生、坏档原字节仍需保留、完成回执未知时玩家主动离开，均不得谎报成果；Task 2 用分支测试固定。
- 320 的 50 px 侧签、17 px 默认反馈、索引页卡和 44 px 触区可能出现算术可容纳但真实文字不可读；Task 4 用布局断言，Task 5 用原尺寸逐图目检，剩余真机问题列入 Task 6。

---

### Task 1: 现行拼片与提示交互见证

**Files:**
- Modify: `assets/art/journal-source/play/star-chart-puzzle/design-data.mjs`
- Modify: `assets/art/journal-source/play/star-chart-puzzle/design-validation.mjs`

**Interfaces:**
- Consumes: 既有 `puzzles`、`initialState(id)`、`applyAction(state,input)`、`projectState(state)` 和动作图。
- Produces: 新增输入 `{type:'hint-reveal'}`；`{type:'page'}` 永远只浏览、不揭示；`projectState()` 继续提供 `answerVisible`、`answerSlot`、`hintNeedsLocate`，并新增不含合法／非法颜色的 `dragPreview` 中性投影。

- [ ] **Step 1: 先添加会失败的契约断言**
  - 同页第三层仍须 `hint-reveal`，不得由 `hint-next` 或普通 `page` 自动展示答案。
  - 已揭示目标从 90°顺转至 180°、270°、0°时，同一 `hint.target`、小样和槽位保留，文案依次为 3、2、1、0 次；改选、成功落位、撤销和无效修订仍清除。
  - `dragPreview` 对合法、错槽、错向使用相同样式和颜色；`release` 后才写错误原因。
  - 无历史撤销、无选择旋转、页端翻页、固定片和第二指／后台取消均保持合法状态。

- [ ] **Step 2: 运行旧校验并确认新断言失败**

Run: `node assets/art/journal-source/play/star-chart-puzzle/design-validation.mjs`
Expected: FAIL，至少命中“同目标旋转保留”和“普通到页不揭示”。

- [ ] **Step 3: 最小修改 reducer 与代表状态图**
  - `hint-next` 到第三层只建立待揭示状态；`hint-reveal` 在目标可见、无遮挡、无在途拖动时选择目标并展示答案。
  - 普通 `page` 清选择、保朝向和会话，不设置 `located`；主动揭示才可设置。
  - `rotate` 仅对已揭示、同页、同目标且目标仍合法时保留会话并刷新剩余转数；其他有效盘面修改沿用失效规则。
  - 更新 J21 第 4 页三片满页见证、索引 `5→4→撤销5`、J04 三尺寸提示状态和全部受影响动作标题，不修改片 ID、初向或候选顺序来迁就画面。

- [ ] **Step 4: 运行校验与定向变异**

Run: `node assets/art/journal-source/play/star-chart-puzzle/design-validation.mjs`
Expected: PASS；所有既有和新增状态均可从初局重放，所有定向变异均被捕获。

### Task 2: 提示权益与非阻断恢复纯状态机

**Files:**
- Create: `assets/art/journal-source/play/star-chart-puzzle/design-transactions.mjs`
- Create: `demo/tests/star-chart-planning-transactions.test.mjs`

**Interfaces:**
- Produces: `boardKey(puzzle,state) -> string`、`hintKey(puzzle,state,targetId) -> string`。
- Produces: `initialHintLedger(levelId)`、`hintRequirement(ledger,key) -> 'review'|'free'|'share'|'ad'`、`applyHintEvent(ledger,event) -> ledger`。
- Produces: `initialSessionFlow()`、`applySessionEvent(flow,event) -> flow`；均为无 IO 的确定性设计状态，不声称宿主或存储已实现。

- [ ] **Step 1: 写提示账本失败测试**
  - 同一 key 首次实际展示后为 `review`；第二个不同 key 为 `share`，第三个起为 `ad`。
  - 请求、普通到页、分享／广告取消、宿主不可用均不增加已展示集合。
  - `reward` 只生成待领取权益；`reveal` 才计次；中断后恢复可补发且不重复计次。
  - `restart` 保留账本；撤销回旧盘面键恢复免费回看；奖励后改盘只免费复核当前有效一步，不再次收费；无有效一步返回不可请求商业化的状态。

- [ ] **Step 2: 运行测试确认模块不存在**

Run: `node --test demo/tests/star-chart-planning-transactions.test.mjs`
Expected: FAIL，提示无法找到 `design-transactions.mjs`。

- [ ] **Step 3: 实现最小提示权益状态机**
  - 持久字段只包含关卡 ID、已实际展示 key 集合和待领取权益；页面、弹层、在途广告不写入已展示集合。
  - 商业化之前必须传入当前仍有效的 `hintKey`；无有效一步只返回免费参考／观察关系降级。

- [ ] **Step 4: 写恢复流程失败测试**
  - 整关重玩须确认，确认后立即为内存初局并保留旧局快照；写失败可继续、重试或回旧局。
  - 完成画面与保存回执分离；未知回执不显示已解锁，离开始终有合法出口并携带真实恢复点说明。
  - 坏档／版本不符保留原字节，创建独立新尝试，不覆盖原记录。

- [ ] **Step 5: 实现恢复状态机并跑通全部测试**

Run: `node --test demo/tests/star-chart-planning-transactions.test.mjs`
Expected: 提示与恢复全部 PASS，0 fail。

### Task 3: 真实数据导出与 10 张面板契约

**Files:**
- Create: `demo/tools/star-chart-puzzle-planning/planning-panels.mjs`
- Create: `demo/tools/star-chart-puzzle-planning/export-data.mjs`
- Create: `demo/tests/star-chart-planning-data.test.mjs`

**Interfaces:**
- Consumes: Task 1 的 `puzzles/states/projectState`、Task 2 的事务场景、既有 `cut-config.json` 和五张源图。
- Produces: `export-data.mjs` 向 stdout 输出一个 JSON 文档：`{version,puzzles,states,transactions,panels,sources}`。
- Produces: `PANELS` 固定以下输出路径；每帧只引用 state ID、视口、展示区域和说明，不复制关卡数值。

Panel paths:
`board-states/board-master-lowfi.png`、`board-states/board-states-lowfi.png`、`board-states/capacity-lowfi.png`、`piece-controls/piece-controls-lowfi.png`、`hint-drawer/hint-drawer-lowfi.png`、`hint-drawer/hint-monetization-lowfi.png`、`onboarding/onboarding-lowfi.png`、`session-menu/gameplay-guide-lowfi.png`、`completion/completion-lowfi.png`、`session-menu/session-menu-lowfi.png`。

- [ ] **Step 1: 写导出失败测试**
  - 面板集合恰好为上述 10 个；所有引用状态存在且通过 Task 1／2 校验。
  - 必须包含三尺寸开局、J04 部分完成和完成、J21 空盘与末页、空托盘仅在完成态、选中／禁用／五类无效释放、保存／恢复／出口、5 页说明和全部商业分支。
  - 每帧源图 SHA、切分版本、视口、动作链完整；按钮文案均不超过 4 字；分享卡不含目标片、目标槽或正确朝向。
  - 5 页说明均包含同步页点与页码，并记录关闭回到原状态的动作链。

- [ ] **Step 2: 运行测试确认导出器缺失**

Run: `node --test demo/tests/star-chart-planning-data.test.mjs`
Expected: FAIL，提示面板或导出模块不存在。

- [ ] **Step 3: 实现面板清单与直接导出**
  - `export-data.mjs` 先执行设计和事务校验，失败则非零退出且不输出可渲染数据。
  - 直接读取 `design-data.mjs` 与 `cut-config.json` 并核对片 ID、初向、预置、候选和源图哈希；不得在 Python 中另抄一套关卡常量。
  - 玩法说明 5 页依次引用“看全图／选片翻页／旋转／拖放撤销／提示”的同源状态裁切。

- [ ] **Step 4: 验证导出与面板覆盖**

Run: `node demo/tools/star-chart-puzzle-planning/export-data.mjs > $env:TEMP/star-chart-planning.json; node --test demo/tests/star-chart-planning-data.test.mjs`
Expected: JSON 可由 Python 解析；全部数据测试 PASS。

### Task 4: Pillow 全量生成器与可复现 manifest

**Files:**
- Create: `demo/tools/star-chart-puzzle-planning/render.py`
- Create: `demo/tools/star-chart-puzzle-planning/README.md`
- Create: `demo/tests/star-chart-planning-render.test.mjs`

**Interfaces:**
- Consumes: `python -B render.py --output <dir>` 内部调用 `node export-data.mjs`，不得读取正式 planning PNG 作为输入。
- Produces: 在 `<dir>` 下写 10 张 PNG 和 `lowfi-manifest.json`；manifest 每帧记录 state ID、动作链、视口、源哈希、输出 SHA-256、区域／触区检查和证据边界。

- [ ] **Step 1: 写渲染失败测试**
  - 在临时目录运行生成器，检查 10 张 PNG 尺寸非空、manifest 与文件逐一对应、哈希可复算。
  - 检查所有源状态、视口和动作链存在；两次生成内容哈希一致。
  - 检查 44 px 触区、8 px 间距、棋盘中心线、托盘固定槽、底栏／胶囊预算和文本边界；任何溢出均非零退出。

- [ ] **Step 2: 运行测试确认生成器缺失**

Run: `node --test demo/tests/star-chart-planning-render.test.mjs`
Expected: FAIL，提示 `render.py` 不存在。

- [ ] **Step 3: 实现共享绘制函数**
  - `layout()` 只使用现行星图尺寸；`piece_path()` 从真实边符号构造轮廓；`draw_piece()` 同步旋转源图和凹凸；`draw_scene()` 统一棋盘、托盘、底栏、导航与安全区。
  - `draw_hint()`、`draw_modal()`、`guide_source()` 和 `sheet()` 只消费导出状态；说明截图必须由同一批生成画面裁切，不冒充实机截图。
  - 默认中性拖放预览；320 使用侧签，390／430 使用横签；保存、商业化和宿主不可用均标“目标规格／未接入宿主”。

- [ ] **Step 4: 全量渲染到临时目录并运行测试**

Run: `python -B demo/tools/star-chart-puzzle-planning/render.py --output $env:TEMP/sc-lofi-review; node --test demo/tests/star-chart-planning-render.test.mjs`
Expected: 10 张 PNG＋manifest；测试 PASS；正式 planning 尚未写入。

### Task 5: 文档互链、逐图目检与正式发布

**Files:**
- Modify: `docs/game-design/gameplay/star-chart-puzzle/README.md`
- Modify: `docs/game-design/gameplay/star-chart-puzzle/planning/README.md`
- Modify: `docs/game-design/gameplay/star-chart-puzzle/planning/PRD.md`
- Modify: `docs/game-design/gameplay/star-chart-puzzle/planning/interaction-contract.md`
- Create: `docs/game-design/gameplay/star-chart-puzzle/planning/ui-states.md`
- Modify: `docs/game-design/gameplay/star-chart-puzzle/planning/board-states/board-states.md`
- Modify: `docs/game-design/gameplay/star-chart-puzzle/planning/piece-controls/piece-controls.md`
- Modify: `docs/game-design/gameplay/star-chart-puzzle/planning/hint-drawer/hint-drawer.md`
- Modify: `docs/game-design/gameplay/star-chart-puzzle/planning/onboarding/onboarding.md`
- Modify: `docs/game-design/gameplay/star-chart-puzzle/planning/session-menu/session-menu.md`
- Modify: `docs/game-design/gameplay/star-chart-puzzle/planning/completion/completion.md`
- Modify only for data／命名同步: `docs/game-design/gameplay/star-chart-puzzle/planning/level-design/{overview,levels}.md`
- Modify: `docs/dev/gameplay/star-chart-puzzle/README.md`
- Modify: `assets/art/journal-source/play/star-chart-puzzle/README.md`
- Create: `demo/tests/star-chart-planning-files.test.mjs`

**Interfaces:**
- Consumes: Task 4 临时目录的 10 张 PNG、manifest 和实际目检结论。
- Produces: planning 索引→PRD→ui-states→专项→图帧／生成器的互链；README 明确静态目标、旧运行差距和未验事项。

- [ ] **Step 1: 逐张打开临时 PNG 目检**
  - 实际查看全部 10 张，不以文件存在代替看图。
  - 覆盖开局、部分完成、全就位、完成后空托盘、选中、禁用、无效释放、保存失败、恢复、出口、三层提示、商业降级和 5 页说明。
  - 原尺寸检查 320／390／430 的锚点、基线、居中、留白、托盘、底栏、触区、胶囊和安全区；重点检查 50 px 侧签、17 px 默认反馈和索引页卡。

- [ ] **Step 2: 修正文档或共享绘制问题并全量重渲**
  - 若发现文字、触区或状态错误，只修改对应契约、数据或共享函数，然后重跑 Task 1–4 的全部生成与测试；不得手改 PNG。
  - 重看后记录仍属真机／真人待验的问题，不把静态可读性写成设备通过。

- [ ] **Step 3: 同步所有 Markdown 与索引**
  - PRD 写入已批准的商业阶梯、盘面／提示键、待领取补发、非阻断重玩／离开和坏档恢复。
  - `ui-states.md` 建立界面语义→专项→PNG 面板→state ID 映射；专项文档回链 PRD 和索引。
  - 原八张旧图不再标“历史 PNG”，由本轮同源输出替换；历史 93 帧图册仍保持归档，不改 `docs/review`。
  - 生成器 README 写明临时与正式命令、字体、数据来源、10 张输出、manifest 和限制。

- [ ] **Step 4: 添加并先运行正式文件检查**
  - 检查 planning 本地链接、PNG／manifest 对应、所有按钮文案和禁止修改路径。
  - 检查不依赖既有历史 `cover.json` 检查先行通过，也不修改该历史文件。

- [ ] **Step 5: 目检通过后显式写正式目录**

Run: `python -B demo/tools/star-chart-puzzle-planning/render.py --output docs/game-design/gameplay/star-chart-puzzle/planning`
Expected: 仅更新规划内 10 张 PNG 和 `lowfi-manifest.json`，无 `ui-art` 输出。

- [ ] **Step 6: 验证正式文件**

Run: `node --test demo/tests/star-chart-planning-files.test.mjs`
Expected: planning 链接、图片、manifest、文案和路径约束全部 PASS。

### Task 6: 终验与证据边界报告

**Files:**
- Modify: `docs/game-design/gameplay/star-chart-puzzle/planning/README.md`

**Interfaces:**
- Produces: 会话内最终报告，逐项区分实际命令、目检范围、既有失败和未验证事项；不创建虚假验收记录。

- [ ] **Step 1: 运行本轮设计与数据测试**

Run: `node assets/art/journal-source/play/star-chart-puzzle/design-validation.mjs; node --test demo/tests/star-chart-planning-transactions.test.mjs demo/tests/star-chart-planning-data.test.mjs demo/tests/star-chart-planning-render.test.mjs demo/tests/star-chart-planning-files.test.mjs`
Expected: 全部 PASS；任何失败先修复，不宣称完成。

- [ ] **Step 2: 再跑既有历史检查并登记真实结果**

Run: `node demo/tests/star-chart-design-files.mjs`
Expected: 若仍停在 `cover.json` 哈希，则原样报告为既有基线失败，不归入本轮通过项，也不修改历史证据。

- [ ] **Step 3: 验证排除项和工作区范围**

Run: `rtk git diff --exit-code -- docs/game-design/gameplay/star-chart-puzzle/ui-art; rtk git status --short; rtk git diff --name-only`
Expected: `ui-art` 无差异；没有运行代码、bridge-workshop、历史 review 或构建产物修改；没有 commit／push。

- [ ] **Step 4: 最终逐图复核正式 PNG**
  - 对正式 10 张与最后目检的临时 10 张逐一比 SHA-256；一致后抽看三尺寸母版、提示、商业、说明、恢复和完成图。
  - 将实际命令结果和未验范围写回 planning README 的“检查与证据边界”；最终回复列出实际命令及结果、全部目检面板、既有 `cover.json` 失败、真机／手势／宿主／真人／22 关等未验证事项。
