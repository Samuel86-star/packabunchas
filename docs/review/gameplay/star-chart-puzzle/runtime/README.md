# 拼合星图 · 代表题运行验收

[研发入口](../../../../dev/gameplay/star-chart-puzzle/README.md) · [当前 PRD](../../../../game-design/gameplay/star-chart-puzzle/planning/PRD.md) · [两档认可稿](../../../../game-design/gameplay/star-chart-puzzle/ui-art/approved/README.md)

## 最终认可构建

实采来自独立试玩包在 Chromium 微信 API 适配宿主中的运行画面。两档均为 DPR 1，320×568 的底部安全区为 34 px，390×844 为 0 px。[冷启动续局采图清单](capture-cold-resume-manifest.json)、[完成演出采图清单](capture-completion-manifest.json)、[托盘与拖放采图清单](capture-tray-manifest.json)和[此前认可状态清单](capture-manifest.json)分别记录构建身份、帧尺寸和原图 SHA-256。

| 实采状态 | 320×568 | 390×844 |
| --- | --- | --- |
| J04 开局 6/12，浅色横线提示与导航 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0508) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0525) |
| J21 第一页横滑中，拼片跟手 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0513) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0530) |
| J21 横滑松手后，第 2 页归位 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0514) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0531) |
| J04 11/12，最后一片横移起手后拖到棋盘 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0507) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0524) |
| J04 查看全图 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0509) | [标准屏适配](../../../../maintenance/repo-cleanup-audit.md#archive-0526) |
| J21 横滑到第 7 页 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0512) | [标准屏适配](../../../../maintenance/repo-cleanup-audit.md#archive-0529) |
| J07 错向回弹 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0511) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0528) |
| J01 具体一步已揭示 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0501) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0518) |
| J04 重玩后撤销 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0510) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0527) |
| J04 冷启动续局 7/12 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0503) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0520) |
| J04 冷启动续局 11/12，恢复最后一片及五条撤销记录 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0502) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0519) |
| J01 通用演出，暖金光从实际落点扫过航图 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0500) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0517) |
| J01 通用演出，铜框与四角亮起 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0498) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0515) |
| J01 通用演出，完成回执 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0499) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0516) |
| J04 画内标记演出，金光扫过原画航迹 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0505) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0522) |
| J04 画内标记演出，灯塔与星芒亮起 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0506) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0523) |
| J04 完成回执 | [小屏](../../../../maintenance/repo-cleanup-audit.md#archive-0504) | [标准屏](../../../../maintenance/repo-cleanup-audit.md#archive-0521) |

本轮两档共 14 组触控回归通过。J04 从已确认的 11/12 冷启动，末片落位后播放完成演出并显示 12/12 的确认回执。再次冷启动直接显示完成回执。两档的演出高潮与回执重采图均和已有认可图逐像素一致。其他回归覆盖 J01 通用演出、J21 横滑及重玩撤销。

顶部「已拼合」及数字使用随包的 `storybook-display.ttf`，回执标题、说明及按钮使用随包文楷。[计数与认可稿并排局部](../../../../maintenance/repo-cleanup-audit.md#archive-0532)记录此前字体核对。以下各节保留接入和历轮复验记录。

## 当前范围与构建身份

- 独立微信试玩包：`spikes/wechat-jigsaw/preview/`，入口 `game.js`；浏览器宿主为 `spikes/wechat-jigsaw/browser-harness.html`，运行同一构建产物。
- 只接入真实 J01、J04、J07、J21。J03 仍只有代表题设计数据；完整 22 关生产包不在本次范围。
- 基线提交：`3620e60a68ab9d5b34e58c262410411d2ab1b225`；工作区含既有未提交交接与素材，`dirty=true`。
- 上轮回执与字体复验的 `preview/build-manifest.json` SHA-256：`91befbf73c34223cd2d8a74480282930c7529a40755b8f06b8c88f179aebdfea`。
- 宿主：Chrome for Testing / Chromium 159.0.8154.6，微信 API 浏览器适配；DPR=1。320×568 使用 safeBottom=34，390×844 使用 safeBottom=0。
- 字体：随包 LXGW WenKai 子集，Canvas family `jigsaw-journal`；98 帧均确认 `document.fonts.check(...)=true`，静态字形审计无缺字。

## 实际运行证据

完整证据在 `/tmp/star-chart-puzzle-runtime/`：

- `states/320/` 先采 49 帧，`states/390/` 后采同状态 49 帧；PNG 分别为 320×568、390×844 原始像素。
- 同名 JSON 保存版本、入口、DPR、安全区、字体、真实初始化／操作和完整投影；`manifest.json` 汇总 98 帧。
- `comparisons/` 保存同尺寸、同状态运行稿／认可稿并排；`details/` 保存顶部计数、托盘、底栏、回执出口、底边、暖纸四角、回执标题和副文案原尺寸局部。`receipt-leather-check.json` 记录皮面高光、暗部、中心区和 alpha 检查。
- `contacts/` 是两档运行总览；`touch-regression.json` 保存 12 组真实 Chromium 触控结果。
- J21 容量和 J04 全图浮层的 390 整页是标准屏适配，无独立同尺寸认可整页；并排页明确标注，不冒充已认可母版。

已实际查看两档整页总览、J04 开局／重玩／恢复／完成、J21 三页、J01 三层提示、J07 旋转回弹、菜单、说明、全图及关键局部。铜框角部缩放和 390 异常纸签文案曾在首轮图中有差异，已修正并按同条件重采。文楷与认可稿宋体字感差异按生产送审约定保留；不宣称像素级字体一致。

## 功能逐项结果

| 项目 | 结果 | 运行证据 |
| --- | --- | --- |
| 320 安全区、44 px 触区、8 px 间距、按钮四边和间隙 | 通过（浏览器） | 两档布局断言及 `touch-regression.json`；320 所有触区在 y=534 以上 |
| 点按、横滑、上拖、斜向归属、取消和迟到 release | 通过（浏览器） | J04/J21/J07 两组尺寸 CDP 触摸；取消后 DOM 迟到 `pointerup` 不提交 |
| J04 真实 6/12→7/12→撤销 6/12 | 通过 | `j04-opening`、`j04-placed`、`j04-undo` |
| J07 错向中性预览、回弹、转正、落位 | 通过 | `j07-wrong-preview`、`j07-rebound`、`j07-correct-preview`、`j07-placed` |
| J21 三片一页、首页／第 2 页／末页、反向返回、朝向保留 | 通过 | 三页两档运行图；末页两片占前两槽；页点无触区、无箭头／索引 |
| 顶部缩略图免费全图与原页／选择／朝向恢复 | 通过 | `j04-reference` 及开合前后状态断言 |
| J01 首教、观察、关系、待揭示、主动揭示 | 通过（首条免费档） | 六类两档运行图；揭示前不计辅助，揭示后仍 3/6，真实 0° 小样与目标槽同源 |
| 分享／广告阶梯、取消、不可用和待领取权益 | 通过（纯事务与注入宿主） | 会话、生成包和浏览器注入宿主测试覆盖第 1 免费、第 2 分享、第 3 起广告；实体宿主能力待确认 |
| 菜单即时设置、五步说明滑动／页点／关闭 | 通过 | 两档菜单与五页说明实采；浮层命中替换，关闭无透传 |
| 直接重开、一次完整恢复、新落位先撤 | 通过 | `j04-restarted`、`j04-restart-undone`；撤销包含页、合法选择、朝向与原历史 |
| 写失败、重试、内存撤销与最近确认旧局 | 通过 | `j04-write-failed`、`j04-restored-old`；两个入口使用不同快照 |
| 冷启动续局与替换尝试迟到写入／回执 | 通过（浏览器存储） | `j04-cold-resume`；独立确认副本阻止旧 attempt 主键覆盖恢复点 |
| 末片预览、12/12 完整航图、确认中、完成回执与出口 | 通过 | 四组两档运行图；回执匹配 `attemptId + completionId + sequence`，成果只登记一次；确认中离开只报告最近确认的 11/12 |

## 六项复验修复

| 问题 | 结果 | 操作与断言证据 |
| --- | --- | --- |
| 未确认进度被恢复 | 通过 | `j04-unconfirmed-cold` 为 6/12；`j04-confirmed-cold` 为 7/12，合法选中与历史保留。`star-chart-runtime-recovery.test.mjs` 直接重建会话，未调用销毁刷新。 |
| 独立包退出卡住 | 通过 | 默认 `game.js` 启动后，普通编辑、确认中、已确认分别进入实际试玩航线：`j04-back-route`、`j04-pending-route`、`j04-route`；均可点 `enter-J04` 重进。 |
| 后台提示奖励丢失 | 通过（注入宿主） | `j01-reward-pending` 保存分享档待领取权益且计次为 1；`j01-reward-revealed` 主动补领后答案可见且计次为 2。取消、失败、重复和目标改变均有会话断言。 |
| 普通失败误显「回旧局」 | 通过 | `j04-ordinary-write-failed` 仅显示「重试」且无 `restore-old` 触区；`j04-write-failed` 重玩后仍保留「回旧局」，内存撤销与最近确认恢复使用不同快照。 |
| 后台完成演出卡住 | 通过 | `regression-fixes.test.mjs` 用可控时钟验证正常播放、Hide/Show 续播、主动跳过和减少动态效果；待确认与已确认均不重复登记成果。 |
| 按钮偏胶囊 | 通过（美术自检） | 皮面端角九切缩放为 0.23，触区不变。两档开局、顶部提示、回执及原尺寸局部已重采并排；独立圆角矩形、针脚、三态与键间空白保留。 |

六项 Node 回归位于 `spikes/wechat-jigsaw/regression-fixes.test.mjs` 与 `demo/tests/star-chart-runtime-recovery.test.mjs`；生成模块 SHA-256 已纳入构建清单，避免资源清单不变时误认旧构建。

## 剩余三项复验

| 问题 | 结果 | 操作与断言证据 |
| --- | --- | --- |
| 冷启动后写入编号冲突 | 通过 | `j04-stale-rejected-cold` 中旧回执被拒绝，恢复点为 6/12；`j04-second-confirmed-cold` 中第二笔有效回执被接收，恢复为仅含 J04-r3c1 的 7/12，朝向和历史正确。采图 JSON 记录 `write-identities`、回执接受状态和恢复计数。 |
| 奖励回执归错关卡 | 通过（注入宿主） | `j04-reward-foreign` 的 J04 选择、提示和计次不变；`j01-cross-reward-pending` 保存原 J01 分享档权益；`j01-cross-reward-revealed` 主动揭示后仅计第 2 次。重复成功、取消／失败和改选均有专项断言。 |
| 按钮内边距与压边 | 通过（美术自检） | 工具视觉面内缩 1 px，触区不缩；工具与主按钮连续压边，纸面次按钮端角单独校正。两档整页和原尺寸局部已核对常态、禁用、出口和安全线。 |

## 最后两项复验

| 问题 | 结果 | 操作与断言证据 |
| --- | --- | --- |
| 确认 7/12 后复用写入编号 | 通过 | 第一笔 J04-r3c1 旋转记录为 sequence=4；冷启动后的 J04-r2c0 操作取得更大序号。`j04-confirmed-stale-rejected` 中旧回执被拒绝，J04-r2c0 保持 0°、未选中；`j04-current-confirmed` 中有效回执被接收，恢复 J04-r2c0、90°、合法选中。JSON 同时记录两笔身份与接受状态。 |
| 底栏外壳、键面与回执按钮 | 通过（美术自检） | 外壳九切为 0.23，工具视觉留边为 `{x:1,y:2}`，主按钮端角为 0.28，压边减弱；触区与键间空白不变。两档开局、完成回执和原尺寸局部已核对。顶部「收起」样式未改。 |

## 迟到主记录与回执按钮复验

| 问题 | 结果 | 操作与断言证据 |
| --- | --- | --- |
| 旧主记录迟到覆盖导致身份复用 | 通过 | 写入序号独立保存于 `.write-sequence`，先分配并持久化，再调用宿主写入。`delayed-main-no-flush-receipts` 的主键保持 sequence=2 且禁用 Hide 补写；旧回执被拒绝，恢复 J04-r2c0 为 0°、未选中。`delayed-main-current-confirmed` 中有效回执被接收，恢复 90° 与合法选中。 |
| 完成回执出口偏方、双线偏亮 | 通过（美术自检） | 仅出口使用 0.34 端角和专用柔和压边，边线宽度为 0.45／0.25；底栏、其他按钮和触区未改。两档整页与原尺寸局部已核对，出口行为与下缘点按通过。 |

## 回执美术与字体复验

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 出口右侧与下缘亮线 | 通过（美术自检） | 亮线主要来自原皮面烘焙高光，叠加描边也增加边缘对比。仅回执改用 `leather-receipt` 常态／按下专用件：右侧高光强度 0.15、下缘 0.45，过黑暗部向 70 luma 柔化；中心区和 alpha 未变。描边降为 `#5b372266`、`#a8794930`，保留 0.34 端角、0.45／0.25 宽度、皮纹和按下反馈。`receipt-corner`、`receipt-bottom` 与 `receipt-leather-check.json` 已核对。 |
| 回执暖纸面板圆角 | 通过（美术自检） | 仅回执面板九切由 0.23 调为 0.36，四角、边线和阴影更接近认可稿；面板与出口位置不变，顶部提示和其他暖纸仍用原参数。 |
| 整页字体与排版 | 通过（随包文楷） | 字体 face 状态为 loaded，源字体与包内 SHA-256 均为 `f05fefde…e6b`，全部关键指标为 `jigsaw-journal`、400 字重。关卡标题 14／17、说明 9.5／11.5、计数 21／25、回执标题 16／21、回执副文案 12／14、出口 13／13 px；回执标题墨色为 `#4b301d`。计数使用 -1.5／-1.875 px 字距，6/12 与 12/12 的可见中心轴分别为 272／333.5 px；12/12 可见宽为 47.676／56.4 px。认可宋体与文楷的数字、斜杠及汉字笔画差异仍见原尺寸局部，不宣称字形一致。 |
| 回执触区与退出 | 通过（浏览器） | 两档下缘可点、右侧邻近空白不误触；按下态可见，取消按下不退出，退出后可重进。重复有效回执不重复登记成果，伪造旧回执仍被拒绝；320 所有触区在 y=534 内，开局底栏未回退。 |

## 构建与自动检查

> 下述微信原工程的命令属于历史复现。原文件可从 [保护标签归档](../../../../maintenance/repo-cleanup-audit.md#查阅归档) 取回。

```sh
node spikes/wechat-minigame/build.mjs
PYTHON=python3 SC_LOFI_FONT="$PWD/assets/art/journal-source/play/star-chart-puzzle/ui/journal.ttf" SC_LOFI_FONT_BOLD="$PWD/assets/art/journal-source/play/star-chart-puzzle/ui/journal.ttf" node --test --test-concurrency=1 demo/tests/*.test.js demo/tests/*.test.mjs spikes/wechat-minigame/tests/*.test.mjs
node --test --test-concurrency=1 spikes/wechat-jigsaw/*.test.mjs
```

- 正式微信主工程构建通过；构建未产生 `dist/` 差异。构建按当前 `assets/fonts/` 源文件刷新了 `journey-assets/assets/fonts/star-journal.ttf` 与 `storybook-display.ttf`，两组输出 SHA-256 分别与源文件一致。
- 全仓：1217 项通过，0 失败。无字体环境的首轮有 15 个 planning 生成失败；补齐上述解释器和字体后通过，不能省略该复现条件。
- 独立包 Node／资源／运行测试：24 项通过；共享会话、布局和表现测试已计入全仓 1217 项。
- 独立代表题单包为 17,807,452 B，低于本切片声明的 20 MiB 开发预算；未做分包，实体微信包体限制与性能未验证。
- 生产资源逐件 SHA-256 与构建映射通过；未使用认可整页图作为运行素材。

## 美术、实体微信与产品边界

- 美术：用户已认可上方最终构建代表图对应版本。布局、铜边／压边、皮革针脚、铆钉、铭牌、提灯、真实拼片和出口结构已按两档运行证据核对。
- 实体微信：未在开发者工具或实体手机运行，原生安全区、胶囊、字体、存档 IO、分享／广告、性能和包体均待确认。
- 真人理解、检索和自愿继续未验证；430×932 与完整 22 关未覆盖。
- 对应产品宪章：真实轮廓与中性预览支持自主推理；错误、撤销与重玩可恢复；提示由玩家主动选择；全图和普通通关免费；完成与保存回执分开，允许自主离开。
