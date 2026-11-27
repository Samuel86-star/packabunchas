# 星讯编织 · 研发接入

[玩法入口](../../../game-design/gameplay/star-letter-weaving/README.md) · [产品状态规格](../../../game-design/gameplay/star-letter-weaving/planning/ui-states.md) · [美术交付](../../../game-design/gameplay/star-letter-weaving/ui-art/README.md) · [验收记录](../../../review/gameplay/star-letter-weaving/README.md)

[三轮认可画面的研发交接稿](ui-handoff/README.md)汇总下一阶段界面目标。以下微信试玩流程和回归记录描述现有适配层。

## 从微信手机进入

1. 在仓库根目录运行 `node spikes/wechat-signal/build.mjs --local-app`，生成 `spikes/wechat-signal/preview/`。该选项复用本机主工程的小游戏 AppID。使用另一测试 AppID 时，导入后在项目详情里选择有开发权限的小游戏 AppID。
2. 登录**微信开发者工具**，选择「小游戏 → 导入」，目录选 `spikes/wechat-signal/preview/`，后端服务选「不使用云服务」。先点「编译」检查，随后点工具栏的「预览」，用有预览权限的手机微信扫码。
3. 手机进入「星讯编织台」，首次选 S01。每次成功译读并收好来信后，返回选关继续下一关。试玩包含 S01–S22，选关页在 320×568 下分六页，每页四关，标出「开始／续局／回看／待开启」。存档在当前设备微信，使用独立于正式玩法的存档键。

旧试玩存档沿用同一个键。存档里的关卡表仍是 S01–S04 时，读取时只识别这一份可验证的旧列表，追加 S05–S22 后再走完整校验；摆卡、朝向、托盘页、纸面视野、已通过关卡、辅助记录、提示额度、保底计数和待收信结果都原样保留。旧托盘缺省按每页四张解释，新会话用 `trayPageSize` 记录三／四／五张容量，并以旧页首个仍可见候选映射新页。损坏记录保留原值作为写入比较依据，每次坏档使用首个空闲的 `.recovery`／`.recovery.<n>` 独立槽，已有不同备份不被覆盖；新备份读回一致且主键仍等于原坏档后才允许写入新记录。备份失败、读回不一致或主键被外部修改时保护原字节，当前内存会话继续。写入或读回失败在当前内存会话中静默兜底，玩家流程不出现保存确认、保存异常或重试保存。

只做模拟器时，构建命令可省略 `--local-app` 并使用游客模式。命令行出码需要另行在开发者工具中开启服务端口，工具栏出码只需完成登录和权限校验。体验测试首轮使用新试玩存档，每台设备至少记录机型、系统、微信版本、关卡和复现动作。

## 当前独立试玩接入

- `spikes/wechat-signal/layout.js` 按胶囊与底部安全区统一生成导航、目标签、信签、纸面、托盘、底栏和定位入口；本轮采用[两档已认可目标](../../../game-design/gameplay/star-letter-weaving/ui-art/s01-target/README.md)：320×568／34 px 的目标签 `(20,56,280,40)`、纸面 `(20,101,280,254)`、托盘 `(20,360,280,78)`、底板 `(20,443,280,89)`；390×844／0 px 分别为 `(14,81,362,70)`、`(12,157,366,365)`、`(12,532,366,137)`、`(12,681,366,123)`。320／0 px 只平移下部控件，不缩纸面或候选卡。
- `spikes/wechat-signal/framing.js` 给出本轮 S01 取景：普通 A 列顶边在纸面内 14 px，320 首教使用 7 px 并完整预留 E 的 `(0,12)` 落点。5/7 保持首张 E 的 `(144,300,32,48)`，不在首步自动移镜头；F/G 后续空间调整沿用 PRD。存档镜头保持整数，子格偏差由绘制与命中共用。
- `art.js`、`board.js` 读取真实牌组、朝向、接缝和诊断，绘制暖纸卡、六符号、固定底部移纸提示、双铜夹、真实接触格轮廓／×／引线、占格分组与真实七卡缩图；候选卡有独立外框、落影和居中卡号。320／390／430 托盘共用中轴暖纸铭牌、双铆钉、本体四角铆钉和动态数量。`presentation.js` 绘制主标题徽记、「星讯」小铭牌、右栏「已接入」及动态计数，并投影首教、分层提示、翻牌、来信、菜单和恢复状态；工具图标在上、文字在下，触区与视觉面独立。`runtime.js` 复用共用规则、提示求证、会话和手势复核。
- 四张 JPEG、18 张透明成品 PNG、两份 TTF、许可证、既有水彩背景和三份既有音频由 `build.mjs` 显式复制到预览包。`finish-components.js` 同时提供源目录与预览包使用的 id、文件、像素尺寸和九切片映射；`wx.loadFont` 的同步 family 与浏览器 `FontFace` 使用同一批文件，并规范化宿主返回的带引号 family，避免 Canvas 回退默认字体。
- 局内菜单调用 `demo/settings-panel.js` 的共用绘制器、触区和 `activate`，复用已认可的罗盘铜框、皮革滑钮和三枚动作图标。音乐、音效、减少动态效果仍写入独立试玩的 `.preferences` 键；本地偏好不与正式船坞存档混用。三步公开样例、直接重玩、继续游戏绑定原会话动作。原顶部无法容纳的「定位问题」保留为菜单下方独立胶囊，整组一起避让安全区，不挤压共用主按钮。
- 菜单按需载入 `settings-assets/` 子包，只包含共用局内菜单需要的十件 PNG；两份字体继续复用主包现有文件，不重复打包。分包或图片载入失败保留「继续游戏」，关闭后再开菜单重试；加载中、失败时和菜单展示时均阻止底层纸面误触。菜单用实际屏幕像素排布，保留 44 px 整行触区和胶囊／底部安全区。
- 直接重玩在会话内保留一次重玩前快照；第一次新摆放、转向、收回或撤销消耗恢复。`openJourney({quiet:true})` 只在独立试玩启用，一期切片默认保存事务不变。

### 浏览器运行证据（非实体微信）

[最新 S01 实采](../../../review/gameplay/star-letter-weaving/runtime-tray-footer/README.md)包含托盘常驻提示、顶部计数和两档字号修正。

从仓库根启动静态服务，再构建并运行采集：

> 下述微信原工程的命令属于历史复现。原文件可从 [保护标签归档](../../../maintenance/repo-cleanup-audit.md#查阅归档) 取回。

```sh
python3 -m http.server 8779 --bind 127.0.0.1 --directory .
node spikes/wechat-signal/build.mjs
node spikes/wechat-signal/capture.mjs
```

`browser-harness.html` 加载预览包的实际 CommonJS、Canvas、字体和资源（浏览器模拟分包成功，实际素材仍来自对应子包目录）。`capture.mjs` 用 CDP 触摸与隔离 localStorage 采集 S01、S03、菜单、三步说明、重玩恢复和冷启动续局；同时实点 320×568／34 px 与 390×844 的共用菜单、三行偏好、卡外阻断和原盘面恢复；输出到系统临时目录 `packabunchas-star-letter-runtime-*`。可用 `SIGNAL_URL`、`SIGNAL_SCREEN_DIR`、`PLAYWRIGHT_MODULE` 和 `CHROMIUM_EXECUTABLE` 指定环境。菜单局部复验可设 `SIGNAL_SCENARIOS=session,shared-menu-320,shared-menu-390,s03-safe42-locate`，报告会明确列出本次筛选，不能当成全套回归。浏览器宿主胶囊覆盖层不代表微信原生行为。

本次部件验收从真实选关入口进入 S01，点击 `guide-close` 后再采 4/7 普通编辑态；必采 390×844／0 px 普通态、320×568／34 px 普通态、首教 4/7 与真实 E 落下后的 5/7，另补 320／0 px 普通和首教。首教另采 34 px 安全区的合法虚影，交付「目标六格 → 合法虚影 → E 已接入」局部三连图。其余场景覆盖首教后续、390 主动提示、转向、托盘第二页、合法虚影、重叠、七卡符号错配、移纸／定位、三格接触和七卡分组。采集等待实际字体与全部图片加载，逐图记录视口、底部安全区和胶囊参数，并用断言检查信签字形避让、铭牌中轴与双铆钉、候选外框与裁切、真实错格、两排触区和安全线。最终两档实采与点按记录见[当前运行验收](../../../review/gameplay/star-letter-weaving/runtime-tray-footer/README.md)。

## 共用注册表

`demo/phase-one/signal-levels.js` 汇总 S01–S04 基线与 A–E 五批配置，共 22 关。S02、S04 的旧版本牌组仍按关卡自身的版本号读取，新增关卡不继承该回退规则。`spikes/wechat-signal/build.mjs` 的模块清单与关卡范围校验同步到 S01–S22，构建后从 `preview/` 加载全部 22 关逐关回放与译读。

## 回归与验收

原生适配回归入口为 `node --test spikes/wechat-signal/runtime.test.mjs`，运行前先构建试玩工程。布局、Canvas 投影、资源、实际主包预算与菜单独立子包另跑：

> 下述微信原工程的命令属于历史复现。原文件可从 [保护标签归档](../../../maintenance/repo-cleanup-audit.md#查阅归档) 取回。

```sh
node --test spikes/wechat-signal/layout.test.mjs spikes/wechat-signal/board.test.mjs spikes/wechat-signal/presentation.test.mjs spikes/wechat-signal/resources.test.mjs
```

当前共用菜单接入已完成浏览器验收：全量 Node 回归 77 项通过、完整浏览器采集 53 个画面无脚本或控制台错误；末轮按菜单影响范围复验 Canvas／资源／会话 30 项及 13 个画面通过。实看 320×568／34 px、390×844 菜单和开关两态，以及 320 胶囊中心 42 px 的定位兜底；三步说明、直接重玩一次恢复、独立偏好冷启动、遮罩与滑出触区、加载失败后退出／重开均覆盖。当前运行源码 SHA-256 前缀为 `runtime.js: 7829c7ee1747`、`presentation.js: 4a5d5d1e6629`、共用 `settings-panel.js: e4839a98e287`，完整指纹及每图参数由采集报告记录。主包 1,753,547 B（限 2 MiB），菜单子包 545,975 B。对应产品宪章的可控操作与中断后继续：菜单不会改盘，玩家可随时回到原排布；实体微信分包加载、字体与触摸仍待真机验证，未上传或发布。

关卡注册、旧档升级与共用校验的回归在 `demo/tests/phase-one-signal-registry.test.js` 与 `demo/tests/phase-one-signal-legacy-save.test.js`，分页容量另有 `phase-one-signal-pagination.test.js`。全部使用隔离存档。

## 设计预览

[母版取景与缩放工具](../../../../demo/tools/gameplay-art-review/star-letter-weaving/index.html)使用共用导图规格。运行 `node demo/tests/gameplay-design-atlas.mjs --game=star-letter-weaving` 将星讯图册导到临时目录。维护工具页时可用 `--html-only` 刷新 HTML。
