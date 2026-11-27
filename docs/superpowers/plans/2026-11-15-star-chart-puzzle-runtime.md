# Star Chart Puzzle Runtime Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 用 J01、J04、J07、J21 真实题面跑通认可界面、触控、提示、重玩恢复与完成回执，并交付两档实际运行证据。

**Architecture:** 新增 `demo/star-chart-puzzle/` 共享 ES Modules：真实题面适配、确定性会话、两档布局和 Canvas 表现分离。新增 `spikes/wechat-jigsaw/` 独立微信试玩宿主；构建器把共享模块转成 CommonJS，并只复制生产清单所需资源。浏览器宿主运行同一构建产物，真实 Pointer/CDP 触摸走微信 Touch 事件边界。

**Tech Stack:** JavaScript ES Modules、CommonJS、Canvas 2D、Node.js `node:test`、微信小游戏 API、Playwright Core、Chromium CDP、Python Pillow（仅并排与裁切）。

## Global Constraints

- 视觉与规则分别服从 `docs/dev/gameplay/star-chart-puzzle/ui-handoff/`、当前 PRD 和交互契约；认可图只作对照，不进入运行绘制。
- 320×568／safeBottom=34 先验收；390×844／safeBottom=0 后做同状态对照。J21 容量和全图的 390 整页标为标准屏适配。
- 真实数据只取 `star-chart-design-2026-11-07` 的 J01/J04/J07/J21；三片一页、固定 `trayOrder`、页点只读、无箭头和索引。
- 所有关键触区至少 44×44；独立按钮净距至少 8；320 的触区不得越过 y=534。
- 拖放预览始终中性；来源槽、0°、空槽和唯一最近槽同时满足才落位。手势归属锁定后不串动作。
- 重玩无确认层；恢复一次完整旧快照；新落位先撤销；写失败区分内存撤销与最近确认旧局。
- 完成回执绑定当前 `attemptId + completionId`；成果幂等；免费全图与基础通关不依赖广告或分享。
- 分享／广告通过可注入宿主能力执行；未验证能力明确降级，不伪报通过。
- 保留用户所有既有未提交文件；不覆盖认可稿、生产素材或真实存档；不提交、不推送。
- 完整截图、裁切、并排和 JSON 写 `/tmp/star-chart-puzzle-runtime/`；仓库只保留轻量研发与验收说明。

---

### Task 1: 真实题面与确定性会话

**Files:**
- Create: `demo/star-chart-puzzle/levels.js`
- Create: `demo/star-chart-puzzle/session.js`
- Test: `demo/tests/star-chart-runtime-session.test.mjs`

**Interfaces:**
- Consumes: `puzzles`、`initialState`、`applyAction`、`projectState`、`remaining`、`pagePieces`；`nearestSlot`；`design-transactions.mjs` 的提示账本函数。
- Produces: `getStarChartLevel(id)`；`createStarChartSession({level,storage,key,host,now})`，返回 `{snapshot(),dispatch(action),previewDrag(point,frame),dropDrag(point,frame),cancelDrag(),suspend(),flush(),receiveReceipt(receipt)}`。

- [x] 写失败测试：J04 6/12 首槽 `J04-r2c1`；J21 首页／第2页／末页片序；J07 错向回弹；J01 三层提示主动揭示。
- [x] 写重玩、一次恢复、新落位撤销顺序、写失败两个恢复入口、冷启动和迟到回执测试。
- [x] 运行 `node --test demo/tests/star-chart-runtime-session.test.mjs`，确认模块缺失导致 FAIL。
- [x] 实现完整快照 `{placed,turns,page,selected,history}` 与重玩记录；存档信封携带内容签名、attemptId、completionId、确认序号和辅助账本。
- [x] 实现注入存储的确认写入、故障保留、旧写入序号隔离、坏档原字节保留和合法选中校验。
- [x] 重跑定向测试和既有 planning 测试，确认 PASS。

### Task 2: 两档布局与命中几何

**Files:**
- Create: `demo/star-chart-puzzle/layout.js`
- Test: `demo/tests/star-chart-runtime-layout.test.mjs`

**Interfaces:**
- Produces: `createStarChartLayout({width,height,safeBottom,capsuleCenter,capsuleLeft,level})`，返回导航、目标、棋盘、托盘、三槽、页点、底栏、提示、菜单、说明、全图和回执区域。

- [x] 按交接坐标写 320/390 断言；J04/J07 为 70/113，J01 为 84/148，J21 为 55/87。
- [x] 断言 320 底版面到 y=532、触区到 y=527；按钮触区≥44、间隔≥8，间隙无命中。
- [x] 断言三槽固定左填、页点只在托盘内、顶部提示动作与收起互不遮挡。
- [x] 运行 `node --test demo/tests/star-chart-runtime-layout.test.mjs`，先 FAIL 后 PASS。

### Task 3: 生产资源、拼片轮廓与 Canvas 表现

**Files:**
- Create: `demo/star-chart-puzzle/pieces.js`
- Create: `demo/star-chart-puzzle/presentation.js`
- Create: `demo/star-chart-puzzle/art.js`
- Create: `spikes/wechat-jigsaw/build.mjs`
- Create: `spikes/wechat-jigsaw/game.js`
- Test: `demo/tests/star-chart-runtime-presentation.test.mjs`
- Test: `spikes/wechat-jigsaw/resources.test.mjs`

**Interfaces:**
- Produces: `pieceCommands(piece,unit)`、`drawPiece(...)`；`render(context,frame,level,snapshot,ui,assets)` 返回 `{hits,pieces,layout,textMetrics,view}`。
- Produces: `node spikes/wechat-jigsaw/build.mjs` 生成 `spikes/wechat-jigsaw/preview/` 和哈希清单。

- [x] 写拼片四边互补、旋转同步、候选／拖影／提示同源测试；完成态禁止槽线与编辑工具。
- [x] 写铜框三层、托盘皮革／内衬／四角铆钉／双铆钉铭牌、三键三态、顶部纸签、五步插图和回执出口存在性测试。
- [x] 写真实字形边界测量断言；文字、进度、页点、提示目标和状态不得烘焙进素材。
- [x] 校验生产清单每个使用文件的 SHA-256、尺寸、九切、字体授权与包体预算；缺料时测试 FAIL 并登记具体 ID。
- [x] 实现构建和绘制；运行定向测试与 `node spikes/wechat-jigsaw/build.mjs`，确认 PASS。

### Task 4: 微信触摸、菜单、提示与生命周期

**Files:**
- Create: `spikes/wechat-jigsaw/runtime.js`
- Create: `spikes/wechat-jigsaw/browser-harness.html`
- Test: `spikes/wechat-jigsaw/runtime.test.mjs`

**Interfaces:**
- Produces: `createPreview(wx,canvas,{levelId='J04',host}={})`，返回 `{state(),destroy(),advanceTime(ms),receiveReceipt(receipt)}`。
- 浏览器提供同源 wx 适配、隔离存储前缀、故障注入、真实字体和无热区胶囊示意。

- [x] 用假 wx 写点按、横滑、上拖、斜向锁定、取消、迟到 release、菜单／说明关闭防透传测试。
- [x] 写 J04 6→7→6、J07 错向回弹→转正→2/12、J21 七页往返与落位页码夹紧测试。
- [x] 写 J01 首教、观察／关系／待揭示／已揭示、保存失败隐藏答案、宿主分享／广告不可用降级测试。
- [x] 写直接重玩、一次恢复、设置即时、五步说明滑动／页点、冷启动清理瞬时状态、末片回执与迟到回执测试。
- [x] 实现主指手势仲裁、按钮按压态、浮层命中替换、Hide/TouchCancel/resize 清理与完成幂等。
- [x] 运行 `node --test spikes/wechat-jigsaw/*.test.mjs`，确认 PASS。

### Task 5: 真实浏览器触控回归

**Files:**
- Create: `spikes/wechat-jigsaw/touch-regression.mjs`

**Interfaces:**
- 默认入口 `http://127.0.0.1:8782/spikes/wechat-jigsaw/browser-harness.html`；输出 `/tmp/star-chart-puzzle-runtime/touch-regression.json`。

- [x] 用 Chromium CDP 在两档执行真实点按、横滑、上拖、斜拖、取消、按钮四边与间隙。
- [x] 回放 J04、J07、J21、J01、重玩恢复、冷启动和末片回执；断言预览不提前计数、松手后才提交。
- [x] 运行共享规则、planning、旧 Phase A 和微信宿主相关回归；任何失败按实际结果登记。
- [x] 确认无 `pageerror`、控制台错误、资源缺失或字体加载失败。

### Task 6: 两档实采、同态并排与文档

**Files:**
- Create: `spikes/wechat-jigsaw/capture.mjs`
- Create: `spikes/wechat-jigsaw/compare-evidence.py`
- Modify: `docs/dev/gameplay/star-chart-puzzle/README.md`
- Create: `docs/review/gameplay/star-chart-puzzle/runtime/README.md`
- Modify: `docs/game-design/gameplay/star-chart-puzzle/README.md`

**Interfaces:**
- `STAR_CHART_SCREEN_DIR` 默认 `/tmp/star-chart-puzzle-runtime`；`STAR_CHART_URL` 使用上述浏览器入口。

- [x] 先采全部 320 状态，再采 390 同状态：J04 开局；J21 首页／第2页／末页；J01 待揭示／已揭示；J04 重开／撤销恢复／冷启动；末片预览／完整航图／确认中／完成回执。
- [x] 每帧记录 commit、dirty、构建哈希、入口、宿主、DPR、安全区、字体、资源哈希、初始化与实际操作。
- [x] 生成同尺寸认可稿并排，附顶部纸签、铜框、托盘、底栏、安全线和回执出口原尺寸局部；实际打开整页和局部。
- [x] 逐项登记通过／待修／待确认；功能、美术、微信构建和实体微信分别报告。修复后同条件重采。
- [x] 更新当前玩法说明与研发入口，明确仅四道代表题、22 关未生产、实体微信／真人／宿主商业能力未验。
- [x] 运行 `git diff --check`、完整相关测试与构建；检查工作区，确认未提交、未推送、无关改动保留。
