# Bridge Workshop First Slice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 在独立微信试玩包中跑通 B04/B01 的真实规则、认可界面、提示和续局，并交付两档真实触控与截图证据。

**Architecture:** `demo/phase-one/bridge.js` 与 `voxel-rules.js` 继续拥有规则。新 `spikes/wechat-bridge/session.js` 只拥有目标会话、提示权益和存档；`geometry.js` 复用原型投影数学；`layout.js` 固定认可坐标；`presentation.js` 只画真实状态；`runtime.js` 拥有微信触摸和生命周期。`build.mjs` 将共享 ESM 转为 CommonJS 并复制生产资源，浏览器宿主加载同一构建产物。

**Tech Stack:** JavaScript ES Modules、CommonJS、Canvas 2D、Node.js `node:test`、微信小游戏 API、Chromium CDP、Playwright Core、Python Pillow（仅并排验收）。

## Global Constraints

- 不提交、不推送；保留已有未提交交接、素材和 `.playwright-mcp/`。
- B04=`bridge:04`、B01=`bridge:01`，rev.1，规则 `bridge-voxel-1`，棋盘 3×3×2。
- 320×568／底部 34 px 优先；390×844／底部 0 px 同状态对照。
- 只把认可整页图用作视觉基准；运行界面不得绘制整页稿。
- 试跑不进入摆放撤销；预览不计数；合法松手才提交；完成必须主动试跑。
- 分享、广告、奖励补发使用可注入宿主边界；未验证能力不宣称通过。
- 截图和完整报告写 `/tmp/bridge-workshop-runtime/`；仓库只更新轻量研发与验收说明。
- 每个实现任务先写失败测试，再实现，再跑通过；不执行计划中的提交步骤。

---

### Task 1: 目标会话与持久化

**Files:**
- Create: `spikes/wechat-bridge/session.js`
- Test: `spikes/wechat-bridge/session.test.mjs`

**Interfaces:**
- Consumes: `createBridge(getBridgeLevel(id))` 返回的 `game`；`game.createSession()`、`applyAction()`、`undoSession()`、`inspect()`、`fits()`、`encode()`、`decode()`。
- Produces: `createSessionStore({game, storage, key, hintKey, completionKey, now})`，返回 `{snapshot(), candidate(id,pose), dispatch(action), closeHint(), hintMore(), suspend(), flush()}`。
- `snapshot()` 返回 `{session, observe, layer, selected, hint, notice, preferences, saveStatus, completionPending}`。

- [x] 写 B04 A/C 2/3、B 非法/合法预览、试跑历史分离、3/3 主动完成、重玩撤销、B01 三层提示、坏档备份、写入失败与冷启动测试。
- [x] 运行 `node --test spikes/wechat-bridge/session.test.mjs`，确认模块缺失导致 FAIL。
- [x] 实现最小会话控制器。`trial` 用 `{...session,state:{...state,report}}`，不得调用会增加历史的 `applyAction(trial)`；`straighten` 用一次 `commitSession` 回初始朝向。
- [x] 具体一步先 `fits` 再回放 `level.witness` 验证完成；实际展示后才写 `assisted` 与提示账本；同签名回看免费。
- [x] 坏档先写恢复槽并读回一致，后续合法保存才可覆盖主键；写失败只暴露内部 `saveStatus`，不弹界面。
- [x] 重跑测试并确认 PASS。

### Task 2: 两档布局、投影和命中几何

**Files:**
- Create: `spikes/wechat-bridge/layout.js`
- Create: `spikes/wechat-bridge/geometry.js`
- Test: `spikes/wechat-bridge/layout.test.mjs`
- Test: `spikes/wechat-bridge/geometry.test.mjs`

**Interfaces:**
- Produces: `createBridgeLayout(frame)`，两档返回 `nav/target/board/observe/layers/feedback/tray/tools/menu/guide/hint` 的可见面和触区。
- Produces: `project()`、`unproject()`、`dragPose()`、`surfacePoint()`、`contains()`、`pair()`、`pairDelta()`、`advanceSpin()`、`turnGrip()`。
- `layout.board.grid` 使用 320 `{ox:160,oy:213,u:30.5,v:15.4,h:29}`、390 `{ox:195,oy:350,u:46,v:24,h:45}`。

- [x] 断言认可坐标、320 `y=534`、390 工具面 `y=767–816`、44 px 触区、相邻触区不重叠。
- [x] 为 320 转正单独断言：选中构件可见面、转正 44 px 触区和底栏触区互不重叠；如托盘构件需上移，记录精确偏移。
- [x] 跑测试确认 FAIL，再实现布局与投影。
- [x] 用所有相机象限和上下落层做 `unproject(project(q))` 往返；用实际面做 `surfacePoint` 往返。
- [x] 跑两项测试并确认 PASS。

### Task 3: 资源构建和 Canvas 视觉层

**Files:**
- Create: `spikes/wechat-bridge/build.mjs`
- Create: `spikes/wechat-bridge/game.js`
- Create: `spikes/wechat-bridge/art.js`
- Create: `spikes/wechat-bridge/presentation.js`
- Create: `spikes/wechat-bridge/browser-harness.html`
- Test: `spikes/wechat-bridge/resources.test.mjs`
- Test: `spikes/wechat-bridge/presentation.test.mjs`

**Interfaces:**
- Consumes: `createBridgeLayout()`、会话快照、生产 `manifest.json`、共用 finish-components。
- Produces: `render(c,frame,snapshot,ui,assets)` 返回 `{hits,surfaces,layout,candidate,textIssues}`。
- Produces: `node spikes/wechat-bridge/build.mjs` 生成 `spikes/wechat-bridge/preview/`。

- [x] 写资源映射、SHA-256、Bridge Journal／Display 注册名、OFL、字形覆盖、2 MiB 主包预算测试。
- [x] 构建只编入了 B01/B04 所需规则模块；生产 PNG/TTF 按 manifest 复制；背景使用仓库现有同源 `play-sky.jpg` 并记录派生哈希，避免 2.87 MB 原 PNG 超出主包。
- [x] 写开局部件存在性测试：水彩、桥梁徽记、目标分栏、观察三档、工作台压边、上下路线、独立落层、反馈纸签、托盘铭牌双铆钉、皮革针脚、构件编号、单行底栏。
- [x] 写非法冲突格、合法勾、3/3、回执、B01 转正、三层提示、菜单、说明页点和页码测试。
- [x] 实现构建和 Canvas 绘制。文字按实际字形度量双轴居中；工具三态和图标使用生产 PNG；说明只加载当前尺寸组三张局部图。
- [x] 运行构建及测试并确认 PASS。

### Task 4: 微信触摸、菜单和生命周期

**Files:**
- Create: `spikes/wechat-bridge/runtime.js`
- Test: `spikes/wechat-bridge/runtime.test.mjs`

**Interfaces:**
- Produces: `createPreview(wx,canvas,{levelId='bridge:04'}={})`，返回 `{state(),destroy()}`。
- 微信入口 `game.js` 调用 `createPreview(wx,wx.createCanvas())`。
- 浏览器宿主提供相同 wx API、隔离存储前缀和真实 Pointer 到 Touch 转换。

- [x] 用假 wx 存储与真实 runtime 命中写 B04 拖放、取消、回槽、试跑、完成返回、B01 点转/转正、提示、菜单整行、说明横滑、重玩撤销和冷启动测试。
- [x] 实现主指拖放、实际面点转、副指 90° 旋转、观察连续滑杆、独立落层和按钮按压态。
- [x] 菜单／说明激活时替换命中集；`Hide`、`TouchCancel`、resize 清理幽影、未提交转角、按压和浮层；不保存瞬时状态。
- [x] 音乐／音效／减少动态效果即时生效并持久化；完成登记幂等，失败下次补写。
- [x] 运行 runtime 测试并确认 PASS。

### Task 5: 真实浏览器触控回归

**Files:**
- Create: `spikes/wechat-bridge/touch-regression.mjs`
- Test: `demo/tests/phase-one-bridge.test.js demo/tests/bridge-workshop*.test.js`

- [x] 用 Chromium CDP 对 320 和 390 跑真实拖放、边缘点按、触区间空白、取消和后台。
- [x] 逐项断言预览 2/3、合法松手 3/3、非法回槽历史不变、试跑撤销分离、转正/构件/底栏不抢占、说明输入阻断。
- [x] 运行 `node --test demo/tests/phase-one-bridge.test.js demo/tests/bridge-workshop*.test.js`，保留旧原型回归结果。
- [x] 运行 `node --test spikes/wechat-bridge/*.test.mjs` 和 `node spikes/wechat-bridge/touch-regression.mjs`，确认无页面或控制台错误。

### Task 6: 两档实采、并排验收和文档

**Files:**
- Create: `spikes/wechat-bridge/capture.mjs`
- Create: `spikes/wechat-bridge/compare-evidence.py`
- Modify: `docs/dev/gameplay/bridge-workshop/README.md`
- Modify: `docs/review/gameplay/bridge-workshop/README.md`
- Modify: `docs/game-design/gameplay/bridge-workshop/README.md`

**Interfaces:**
- `BRIDGE_SCREEN_DIR` 默认 `/tmp/bridge-workshop-runtime`。
- `BRIDGE_URL` 默认 `http://127.0.0.1:8781/spikes/wechat-bridge/browser-harness.html`。

- [x] 先采完全部 320 状态，再采 390 同状态：B04 九帧、B01 六帧、B01 提示三帧、菜单／说明三页／重玩／撤销／冷启动七帧。
- [x] 每帧记录 commit、dirty、入口、逻辑尺寸、DPR、安全区、胶囊、资源哈希和复现动作；JSON 与 PNG 同名。
- [x] 生成同尺寸运行原图／认可稿并排及局部；实际打开所有联系表和关键整页，逐项标通过／待修／美术待验。
- [x] 修复后同条件重采受影响状态；不因功能通过宣称视觉通过。
- [x] 更新研发入口、当前玩法说明和轻量验收结果，记录 320 转正确触区偏移、分享／广告宿主边界和实体微信未验。
- [x] 运行 `git diff --check`，检查 `git status --short`，确认未提交、未推送且无关改动保留。
