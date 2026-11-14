# Star Letter Finish Components Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 在独立微信试玩的真实 S01 4/7 普通编辑态接入已认可的 18 张部件，保持规则、布局、触区和手势不变，并交付 320×568、390×844 实采与分项验收。

**Architecture:** `finish-components/manifest.json` 是部件清单；`spikes/wechat-signal/finish-components.js` 是源目录与预览包共用的 CommonJS 映射，资源测试核对两者字段。构建器复制 PNG 和映射模块。`art.js` 负责九切片、纸卡、符号、铜夹与图标；`board.js` 负责纸面、接缝和托盘；`presentation.js` 负责目标纸签、底栏和按钮状态；`runtime.js` 只加载资源并投影真实按下状态，不改规则或手势归属。

**Tech Stack:** CommonJS Canvas 2D、微信小游戏适配层、Node.js `node:test`、Playwright CDP、Python Pillow 对照图。

---

### Task 1: 锁定部件映射与绘制契约

**Files:**
- Modify: `spikes/wechat-signal/build.mjs`
- Modify: `spikes/wechat-signal/runtime.js`
- Modify: `spikes/wechat-signal/browser-harness.html`
- Modify: `spikes/wechat-signal/resources.test.mjs`
- Source: `assets/art/journal-source/play/star-letter-weaving/finish-components/manifest.json`

- [x] **Step 1: 写资源映射失败测试**

在 `resources.test.mjs` 读取部件清单，断言 18 个源文件全部按 SHA-256 原样复制到 `preview/assets/finish-components/`，并断言生成模块包含相同 `id → file` 映射：

```js
const finish=JSON.parse(bytes('assets/art/journal-source/play/star-letter-weaving/finish-components/manifest.json'));
const {FINISH_COMPONENTS}=require('./preview/finish-components.js');
assert.equal(finish.assets.length,18);
for(const asset of finish.assets){
 const target=`assets/finish-components/${asset.file}`;
 assert.equal(FINISH_COMPONENTS[asset.id].file,asset.file);
 assert.equal(createHash('sha256').update(readFileSync(join(preview,target))).digest('hex'),hash(`assets/art/journal-source/play/star-letter-weaving/finish-components/${asset.file}`));
}
```

- [x] **Step 2: 构建后运行测试并确认失败**

Run: `node spikes/wechat-signal/build.mjs && node --test spikes/wechat-signal/resources.test.mjs`
Expected: 新 PNG 或 `dist/finish-components.js` 不存在，测试失败。

- [x] **Step 3: 从清单生成构建产物**

在 `build.mjs` 读取清单并复制全部 PNG；`finish-components.js` 随其他运行模块原样复制：

```js
const finishRoot='assets/art/journal-source/play/star-letter-weaving/finish-components';
const finishManifest=JSON.parse(readFileSync(join(repo,finishRoot,'manifest.json'),'utf8'));
for(const asset of finishManifest.assets)assetMappings.push([`${finishRoot}/${asset.file}`,`finish-components/${asset.file}`]);
```

在浏览器宿主模块列表加入 `dist/finish-components.js`。运行时加载各 id，资源键与清单一致：

```js
const {FINISH_COMPONENTS}=require('./finish-components.js');
for(const [id,asset]of Object.entries(FINISH_COMPONENTS)){
 const image=wx.createImage?.()??canvas.createImage?.();if(!image)continue;
 image.onload=()=>{assets.set(id,image);invalidate();};
 image.src='assets/finish-components/'+asset.file;
}
```

- [x] **Step 4: 运行资源测试**

Run: `node spikes/wechat-signal/build.mjs && node --test spikes/wechat-signal/resources.test.mjs`
Expected: 18 张 PNG、哈希、字体和 2 MiB 主包预算全部通过。

### Task 2: 纸面、纸卡、六符号与铜夹

**Files:**
- Modify: `spikes/wechat-signal/art.js`
- Modify: `spikes/wechat-signal/board.js`
- Modify: `spikes/wechat-signal/presentation.js`
- Test: `spikes/wechat-signal/board.test.mjs`
- Create: `spikes/wechat-signal/art.test.mjs`

- [x] **Step 1: 写纸纹层级、符号和铜夹失败测试**

用记录 `drawImage`、`globalAlpha`、`translate`、`rotate` 的 Canvas 替身覆盖：符号 id 0–5；绘制尺寸 `0.66*u`；纸纹绘制后 alpha 恢复；铜夹原始绘制盒 `0.38*u × 0.506667*u`，横向接缝旋转 90°。核心断言：

```js
assert.equal(symbolCall.image.id,'symbol-0-moon');
assert.ok(Math.abs(symbolCall.args.at(-2)-u*.66)<1e-6);
assert.ok(gridCalls.every(call=>call.alpha===1));
assert.ok(Math.abs(clip.args.at(-2)-u*.38)<1e-6);
assert.ok(Math.abs(clip.args.at(-1)-u*.506667)<1e-6);
assert.ok(rotations.includes(Math.PI/2));
```

- [x] **Step 2: 运行新测试并确认失败**

Run: `node --test spikes/wechat-signal/art.test.mjs`
Expected: 旧程序符号与圆角铜夹不满足图片及尺寸断言。

- [x] **Step 3: 实现分层绘制**

`drawSignalCard` 依次绘制接触阴影、暖纸底、独立纹理层、格线、PNG 符号、连续压边、状态框和动态牌号。符号找不到图片时保留现有 `glyph` 回退，避免测试宿主和加载中空白。铜夹签名保持兼容并追加 `assets`：

```js
function copperClip(c,x,y,u,vertical,assets=new Map()){
 const image=assets.get('copper-clip');
 c.save();c.translate(x,y);if(vertical)c.rotate(Math.PI/2);
 if(image)c.drawImage(image,-u*.38/2,-u*.506667/2,u*.38,u*.506667);
 else drawProceduralClip(c,u);
 c.restore();
}
```

所有 `board.js`、独立说明样例和成果缩图调用传入同一 `assets`。纸面外框保留 `layout.paper`，纸面纹理透明度不泄漏到网格和文字。

- [x] **Step 4: 跑绘制回归**

Run: `node --test spikes/wechat-signal/art.test.mjs spikes/wechat-signal/board.test.mjs spikes/wechat-signal/presentation.test.mjs`
Expected: S01 三合法缝、六铜夹，托盘 E/F/G 完整和 H 露头，说明与成果测试全部通过。

### Task 3: 目标纸签、托盘与底栏状态

**Files:**
- Modify: `spikes/wechat-signal/art.js`
- Modify: `spikes/wechat-signal/board.js`
- Modify: `spikes/wechat-signal/presentation.js`
- Modify: `spikes/wechat-signal/runtime.js`
- Test: `spikes/wechat-signal/presentation.test.mjs`
- Test: `spikes/wechat-signal/runtime-acceptance.test.mjs`

- [x] **Step 1: 写九切片、状态皮面和触区失败测试**

记录底栏图片 id，覆盖常态、按下、禁用。断言禁用工具仍绘制文字但不产生 hit；可见面缩小不更改 44 px 触区；320 底栏仍为 `(20,456,280,93)`。390 托盘使用居中独立标题签，320 保留左侧标题与右侧页点：

```js
assert.ok(images.some(row=>row.id==='leather-base'));
assert.ok(images.some(row=>row.id==='leather-tool-disabled'));
assert.ok(copy.includes('转向')&&copy.includes('撤销'));
assert.ok(!painted.hits.some(hit=>['rotate','undo'].includes(hit.id)));
assert.deepEqual(painted.layout.tools,{x:20,y:456,w:280,h:93});
```

- [x] **Step 2: 运行测试并确认失败**

Run: `node spikes/wechat-signal/build.mjs && node --test spikes/wechat-signal/presentation.test.mjs`
Expected: 旧底栏只绘制通用 `leather`，无状态 PNG。

- [x] **Step 3: 实现九切片和图文组**

新增通用九切片，四边直接取 `sliceLTRB`，按目标比例缩小端帽但不裁掉端帽。底栏用 `leather-base`；三工具按真实状态选 `leather-tool[-pressed|-disabled]`；译读选 `leather-primary[-pressed|-disabled]`。图标分别使用 `tool-rotate`、`tool-undo`、`tool-hint`、`tool-read`。以图标槽宽、5 px 间距和实际字宽组成内容组，组在触区内水平居中；图标可见边界和文字可见字形分别垂直居中。

目标纸签增加徽记细框、接触阴影和右侧进度分栏线。托盘用皮革九切片外包、暖纸内衬、细缝线和克制铆钉；390 标题签居中，320 标题与页点布局不变。

- [x] **Step 4: 投影真实按下状态**

`TouchStart` 命中有效控件时设置 `ui.pressed=control.id`；移动超阈值、松开、取消、隐藏和面板切换时清除。按钮仅在 `ui.pressed===id` 时使用 pressed 皮面。不得新增动作、修改 `signalHitAt` 或改变现有 hit 矩形。

- [x] **Step 5: 跑状态与原生输入回归**

Run: `node spikes/wechat-signal/build.mjs && node --test spikes/wechat-signal/presentation.test.mjs spikes/wechat-signal/runtime-acceptance.test.mjs`
Expected: 可用／按下／禁用皮面及既有触区、拖放、翻页、恢复全部通过。

### Task 4: 实际运行采集与视觉返工

**Files:**
- Modify: `spikes/wechat-signal/capture.mjs`
- Output: 系统临时目录 `packabunchas-star-letter-runtime-*`

- [x] **Step 1: 让验收图停在普通编辑态**

S01 初局和尺寸采集在 `open('signal:01')` 后通过真实 `guide-close` 触区点掉首教，再断言 `4/7`、未选中、无历史、六铜夹：

```js
await h.open('signal:01');
await h.tap('guide-close');
const initial=await h.state();
assert.equal(Object.keys(initial.session.state.poses).length,4);
assert.equal(initial.ui.selected,null);
assert.equal(initial.session.moves,0);
assert.equal(initial.painted.board.copper.length,6);
await h.capture(`s01-4of7-${width}x${height}`);
```

320 文件保留 `s01-4of7.png`，确保原尺寸 320×568；390 文件为 `s01-4of7-390x844.png`。

- [x] **Step 2: 构建并采集**

Run: `python3 -m http.server 8779 --bind 127.0.0.1 --directory .`
Run: `node spikes/wechat-signal/build.mjs && node spikes/wechat-signal/capture.mjs`
Expected: 无页面或控制台错误；两张目标 PNG 尺寸准确；`verification.json` 含 Git HEAD、dirty、源码哈希、入口、Chromium 宿主和各场景安全区帧参数。

- [x] **Step 3: 同尺寸与工艺局部对照**

用 Pillow 生成临时对照图：运行图在左，同尺寸认可稿在右；底栏和 A/B 接缝分别放大，对照 `board.png`。实际打开两档整页和局部，检查布局、计数、容量、顶部留白、图文居中、压边、铜夹、缝线和禁用文字。发现明显差距就在授权范围内返工并重采，不用模糊遮缺陷。

- [x] **Step 4: 检查实体微信可用性**

检查本机微信开发者工具、登录态和可用预览链路。能采集则单独记录宿主、机型、微信版本、安全区和 PNG；不能采集则在报告明确「实体微信待验」，不把 Chromium 或开发者工具模拟器冒充实体手机。

### Task 5: 全量回归、包体和交付记录

**Files:**
- Modify: `demo/assets/star-letter-weaving/manifest.json`
- Modify: `assets/art/journal-source/play/star-letter-weaving/finish-components/manifest.json`
- Modify: `assets/art/journal-source/play/star-letter-weaving/finish-components/README.md`
- Modify: `docs/dev/gameplay/star-letter-weaving/README.md`
- Modify: `docs/review/gameplay/star-letter-weaving/README.md`
- Modify: `docs/review/gameplay/star-letter-weaving/production-resources.md`

- [x] **Step 1: 跑全部相关回归**

Run: `npm --prefix demo test`
Run: `node spikes/wechat-signal/build.mjs && node --test spikes/wechat-signal/*.test.mjs`
Run: `node demo/tests/phase-one-opening-browser.mjs`
Run: `git diff --check`
Expected: 全部通过；如失败，记录最短决定性错误并修复本次回归，不掩盖既有失败。

- [x] **Step 2: 更新真实资源映射与包体**

记录 18 张 PNG 的源路径、运行路径、尺寸、九切片、符号编号和哈希；更新 `runtimeIntegrated`、实际主包字节数及与基线 `1,608,343 B` 的差值。只记录实际执行命令和结果。

- [x] **Step 3: 交付功能与美术分项**

报告分别列出：功能验收、浏览器视觉验收、实体微信结果、包体、测试、对照图路径和仍有差距部件。未由用户逐项确认的部件保留「美术待验」；实体微信未运行则不宣称通过。不提交 Git，用户未要求提交。
