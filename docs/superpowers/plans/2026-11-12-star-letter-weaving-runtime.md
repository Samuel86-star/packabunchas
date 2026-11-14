# 星讯编织台运行接入 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 在现有独立微信试玩中接入三轮认可的星讯编织台，跑通 S01 首教、S03 失败定位与成功来信、直接重玩、一次恢复和无感续局，并交付 320×568 当前 Canvas 的真实输入截图与回归结果。

**Architecture:** 保留 `demo/fusion-lab/signal-rules.js`、`demo/phase-one/signal-hint.js`、`slice-input.js`、`journey.js` 和 S01–S22 注册表。独立试玩新增响应式布局、Canvas 材质/纸卡绘制与浏览器采集适配；现有 `presentation.js` 负责界面状态投影，`runtime.js` 负责真实触摸、动画和宿主能力。分页容量作为向后兼容的可选会话字段保存；缺省仍按旧四张读取。静默保存只通过 `openJourney({quiet:true})` 在独立试玩启用，不改变一期切片默认事务行为。

**Tech Stack:** CommonJS 微信小游戏、ES Modules 共用规则、Canvas 2D、Node `node:test`、Playwright/Chromium、既有 JPEG/TTF/MP3 生产资源。

## Global Constraints

- 保留所有已有未提交改动；不提交、不清理、不改写无关文件。
- 实际接入身份是**独立微信试玩**，不宣称一期切片、正式航线或实体微信已验收。
- 320×568 的纸面始终为 `(20,101,280,254)`；信签开合不改变纸面几何。
- 小屏托盘每页三张，横滑与向上拖卡锁定方向；旧记录缺省按四张解释，支持三、四、五张容量映射。
- S01、S03 使用真实规则状态；不自动译读、不自动摆卡、不把作者见证当额外胜利条件。
- S02、S04 旧题面版本与 S01–S22 注册、读取、运行保持兼容。
- 玩家流程不显示保存确认、保存异常或重试保存；存储故障仅内存兜底并保护可恢复字节。
- 不重做美术，不加入广告、分享、商业功能或无关页面。
- 截图必须来自当前构建的真实运行 Canvas、真实输入和隔离存档；浏览器宿主与实体微信分别报告。

---

### Task 1: 版本化托盘分页

**Files:**
- Modify: `demo/phase-one/signal.js`
- Modify: `demo/phase-one/games.js`
- Create: `demo/tests/phase-one-signal-pagination.test.js`
- Test: `demo/tests/phase-one-signal-legacy-save.test.js`

**Interfaces:**
- `signal-page` 接受 `{type:'signal-page', page:Number, pageSize?:3|4|5}`。
- 会话可携带 `trayPageSize:3|4|5`；缺省等于旧版 `4`。
- `createSignalGame(id, version)` 的既有调用和 `rules.trayPageSize === 4` 不变。

- [x] **Step 1: 写旧四张、新三张和五张容量回归**

```js
const old = game.applyAction(game.createSession(), {type:'signal-page', page:1}).session;
assert.equal(old.trayPageSize, undefined);
assert.equal(old.trayPage, 1);
const small = game.applyAction(old, {type:'signal-page', page:1, pageSize:3}).session;
assert.equal(small.trayPageSize, 3);
assert.equal(game.decode(game.encode(small)).trayPageSize, 3);
assert.ok(game.applyAction(old, {type:'signal-page', page:0, pageSize:5}).session.trayPageSize === 5);
```

- [x] **Step 2: 运行新测试和旧档测试，确认新断言先失败**

Run: `node --test demo/tests/phase-one-signal-pagination.test.js demo/tests/phase-one-signal-legacy-save.test.js`

- [x] **Step 3: 实现可选容量、钳制与序列化白名单**

`lastTrayPage(state, size)` 使用当前容量；`clampTrayPage` 保留旧四张缺省；`validSession` 只接受整数 3、4、5 和有效页。容量变化即使页码为零也生成新会话。`games.js` 的可选键白名单加入 `trayPageSize`。

- [x] **Step 4: 重跑共用星讯回归**

Run: `node --test demo/tests/phase-one-signal*.test.js`

### Task 2: 响应式 Canvas 骨架、材质与字体

**Files:**
- Create: `spikes/wechat-signal/layout.js`
- Create: `spikes/wechat-signal/art.js`
- Create: `spikes/wechat-signal/board.js`
- Modify: `spikes/wechat-signal/presentation.js`
- Modify: `spikes/wechat-signal/build.mjs`
- Modify: `spikes/wechat-signal/runtime.js`
- Test: `spikes/wechat-signal/runtime.test.mjs`

**Interfaces:**
- `createSignalLayout(frame)` 返回 `{compact, target, paper, tray, tools, pageSize, nav}`。
- `drawSignalBoard({ctx, game, session, assets, layout, ui})` 返回既有输入层所需的 `{hits, grid, tray, page}`。
- `drawSignalCard(ctx, game, state, id, rect, assets, options)` 同时服务纸面、托盘、独立说明与真实七卡来信。
- `render(ctx, frame, journey, ui, assets, enterable)` 保留现有入口签名。

- [x] **Step 1: 写几何与资源映射失败测试**

```js
const small = createSignalLayout({width:320,height:568,safeBottom:0,capsuleCenter:32});
assert.deepEqual(small.paper,{x:20,y:101,w:280,h:254});
assert.equal(small.pageSize,3);
const normal = createSignalLayout({width:390,height:844,safeBottom:0,capsuleCenter:42});
assert.deepEqual(normal.paper,{x:15,y:152,w:360,h:437});
assert.equal(normal.pageSize,5);
```

- [x] **Step 2: 构建并确认新模块、四张 JPEG、两份 TTF 尚未进入预览包**

Run: `node spikes/wechat-signal/build.mjs && node --test spikes/wechat-signal/runtime.test.mjs`

- [x] **Step 3: 实现布局与程序绘制**

暖纸、皮革、牌背和徽记分别读取 `warm-paper`、`leather`、`card-back`、`emblem`。六种符号使用独立 Canvas 路径；每条合法接缝按真实 `report.edges[].contacts` 画两枚铜夹。分组轮廓沿真实占格并保留双夹。冲突只画占格红叉，合法错缝仍可提交。托盘绘制完整卡、相邻露头、只读圆点和裁切后的真实命中区域。

- [x] **Step 4: 接入资源和字体**

构建复制四张 JPEG、两份 TTF、两份 OFL 和共用 `play-sky.jpg`。运行时用同步 `wx.loadFont(path)` 返回的 family；浏览器适配用 `FontFace` 加载同一文件。文本按实际字形度量双轴居中，标题用 Storybook Display，正文用 Star Journal。

- [x] **Step 5: 构建并跑几何、资源和既有规则回归**

Run: `node spikes/wechat-signal/build.mjs && node --test spikes/wechat-signal/runtime.test.mjs`

### Task 3: 真实手势、S01 首教与分层提示

**Files:**
- Modify: `spikes/wechat-signal/runtime.js`
- Modify: `spikes/wechat-signal/tutorial.js`
- Modify: `spikes/wechat-signal/presentation.js`
- Test: `spikes/wechat-signal/runtime.test.mjs`

**Interfaces:**
- 托盘手势状态为 `pending → card|page`，超过 8 逻辑 px 后按主方向锁定，本次手势不切换。
- 翻页提交 `{type:'signal-page',page,pageSize}`；拖卡仍走共用 `begin/update/finishSignalGesture`。
- 进入或改变视口时，以旧页首个仍可见候选为锚映射新页，再钳制。

- [x] **Step 1: 写首教、分页、冲突和具体一步失败回归**

```js
await open('signal:01');
assert.equal(state().ui.guide.node,'first');
drop('E',0,12);
assert.equal(state().ui.guide.node,'five');
assert.ok(copy.includes('两对都一样'));
drop('F',0,15);
assert.equal(state().ui.guide.copy,'再对齐两对，接上最后一张');
assert.equal(state().painted.board.page.pageSize,3);
// 在真实六张连通局面逐级请求。
tap('hint'); tap('hint-more'); await settleHint(); tap('hint-more');
assert.equal(state().ui.step.id,'G');
assert.deepEqual(state().ui.step.preview,{id:'G',x:0,y:18,r:0});
```

另测 E 到 `(1,11)` 重叠回位、E 到 `(1,12)` 合法错缝提交、横滑第二页、向上拖卡不误翻页、信签打开前后纸面矩形完全相同。

- [x] **Step 2: 运行测试确认旧箭头和固定四张行为失败**

Run: `node spikes/wechat-signal/build.mjs && node --test spikes/wechat-signal/runtime.test.mjs`

- [x] **Step 3: 实现手势分流和首教投影**

首步只标 E 与 D 下方；5/7 显示接缝短亮及「两对都一样」；6/7 标题为「上手 · 最后一张」；7/7 只描亮主动作并等待点击。正确落卡后才调用 `guidePan`。信签覆盖目标签时，托盘固定槽显示真实纸面计数。S01 已验证 G→F 下方使用认可两句文案。

- [x] **Step 4: 运行首教、提示、手势与 S01–S22 注册回归**

Run: `node --test demo/tests/phase-one-slice-input.test.js demo/tests/phase-one-signal-teaching.test.js demo/tests/phase-one-signal-hint.test.js demo/tests/phase-one-signal-registry.test.js && node --test spikes/wechat-signal/runtime.test.mjs`

### Task 4: S03 译读、菜单、一次恢复与静默续局

**Files:**
- Modify: `demo/phase-one/journey.js`
- Modify: `spikes/wechat-signal/runtime.js`
- Modify: `spikes/wechat-signal/presentation.js`
- Modify: `spikes/wechat-signal/build.mjs`
- Test: `spikes/wechat-signal/runtime.test.mjs`
- Test: `demo/tests/phase-one-signal-resume.test.js`

**Interfaces:**
- `openJourney({quiet:true})` 只在独立试玩启用；默认事务行为不变。
- `journey.replayAvailable:boolean` 表示当前内存中存在一次重玩前快照。
- `journey.restoreReplay()` 恢复该快照；首次摆放、转向、收回或撤销消耗资格，选择、移纸、翻页和说明不消耗。
- 偏好记录包含 `{music:boolean,sound:boolean,reducedMotion:boolean}`，读写失败不影响本局。

- [x] **Step 1: 写 S03 与恢复失败回归**

```js
// 用 S03 counterexamples[0] 的真实动作完成 5+2 并主动译读。
assert.ok(copy.includes('纸面已标出'));
assert.equal(state().session.state.report.edges.filter(e=>e.ok).length,5);
const before=state().session;
tap('locate');
assert.notDeepEqual(state().session.state.camera,before.state.camera);
assert.deepEqual(state().session.state.poses,before.state.poses);
assert.equal(state().session.moves,before.moves);
// 按 recovery 回放后主动译读。
assert.equal(state().view,'result');
assert.ok(copy.includes('星港来信'));
assert.ok(copy.includes('寄给接上这封信的人。'));
```

重玩用例先形成 5/7、第二页和指定镜头；点重玩立即回 4/7，恢复后深比较排布、朝向、镜头、页和历史。重玩后新摆放使 `replayAvailable === false`。冷启动只恢复通过校验的最近记录，无记录直接初局。

- [x] **Step 2: 运行测试确认旧确认框和保存异常流程不符合目标**

Run: `node --test spikes/wechat-signal/runtime.test.mjs demo/tests/phase-one-signal-resume.test.js`

- [x] **Step 3: 实现译读演出与真实来信**

同一排布翻牌期间只接收一次译读。失败牌显示「译读结果」「还有 2 组没接通」「纸面已标出」，收束后保留组内双夹、编号和信签。「定位问题」首次到最小组，只提交 `pan`。成功牌显示「七张已经连成一组」，随后展开三句 S03 认可信文和玩家实际七卡缩图；独立试玩出口固定「返回选关」。轻动效缩短位移但保留结论。

- [x] **Step 4: 实现菜单、三步说明、偏好和音频接线**

菜单平铺三行设置、玩法说明、重玩和继续游戏。说明为独立单层，左右滑动同步三步、页点和页码，两个出口都直接回原局。复用 `createGameAudio`，音乐与音效开关即时调用 `setPreferences`，轻动效直接改变动画时长；音频资源使用既有 MP3，不新增声音制作。

- [x] **Step 5: 实现一次恢复和 quiet 保存**

重玩前保存内存快照，恢复不创建多层历史并保留成果、提示额度、保底与辅助事实。quiet 模式在写入或读回失败后完成当前内存迁移、清除玩家阻塞事务并禁止受保护旧写入覆盖；启动坏记录先尽力备份到独立恢复键，再从有效空记录开局。所有保存状态不进入绘制文案。

- [x] **Step 6: 跑译读、恢复、旧档和适配回归**

Run: `node --test demo/tests/phase-one-signal-resume.test.js demo/tests/phase-one-signal-legacy-save.test.js spikes/wechat-signal/runtime.test.mjs`

### Task 5: 当前构建真实输入截图与视觉修正

**Files:**
- Create: `spikes/wechat-signal/browser-harness.mjs`
- Create: `spikes/wechat-signal/capture.mjs`
- Modify only defects found in runtime renderer/input files
- Output: 系统临时目录 `packabunchas-star-letter-runtime-*`

**Interfaces:**
- 浏览器宿主只提供 `wx`、Canvas、资源、字体、音频和原生胶囊适配；游戏状态仍由预览包 CommonJS 模块和真实触摸事件驱动。
- 每个场景使用独立存档键/浏览器上下文，不用静态认可图覆盖 Canvas。

- [x] **Step 1: 先构建预览，再启动本地静态服务**

Run: `node spikes/wechat-signal/build.mjs`

- [x] **Step 2: 通过真实输入采集 320×568**

至少采集 `s01-4of7`、`s01-6of7`、`s01-7of7`、`s03-failure-location`、`s03-letter`、`menu`、`replay-restore`、`quiet-resume`。S03 反例通过真实拖放、转向与译读按钮生成，不直接写入完成状态。另保存菜单内三步说明第 1、2、3 页用于功能检查。

- [x] **Step 3: 打开截图，对照同态认可稿检查并修复**

检查构图、材质尺度、字形、铜夹、托盘露头、纸面尺寸、信签计数、分组轮廓、真实七卡缩图和出口。发现差距先修代码，再重新构建、重走输入并覆盖当次临时截图；中间图不作最终证据。

- [x] **Step 4: 补采 390×844、430×932 或明确未跑**

同态检查安全区、最大候选和最长文案。未实际运行的尺寸与实体微信能力列入未验收项，不推算通过。

### Task 6: 全量验证、预算与交付记录

**Files:**
- Modify: `docs/dev/gameplay/star-letter-weaving/README.md`
- Modify: `docs/game-design/gameplay/star-letter-weaving/README.md`
- Modify: `docs/review/gameplay/star-letter-weaving/README.md`
- Modify: `demo/assets/star-letter-weaving/manifest.json` 的运行接入字段

- [x] **Step 1: 运行共用与独立包回归**

```sh
npm --prefix demo test
node spikes/wechat-signal/build.mjs
node --test spikes/wechat-signal/runtime.test.mjs
node demo/tests/phase-one-opening-browser.mjs
git diff --check
```

- [x] **Step 2: 检查资源、字体和实际独立包预算**

逐项核对四张 JPEG、两份 TTF、许可证、背景与音频路径；用实际文件大小和解码尺寸统计主包，不能沿用 `runtimeIntegrated:false` 或投影值冒充实测。实体微信分包、峰值内存和帧率未运行则明确写未验收。

- [x] **Step 3: 查看最终 diff 与截图**

只审查本轮文件，确认没有覆盖既有美术交接或无关 starport 改动。最终报告先列截图链接和结果表，再写构建入口、源码版本、复现步骤、测试命令与结果；功能、视觉、实体微信分开，列出未跑项。
