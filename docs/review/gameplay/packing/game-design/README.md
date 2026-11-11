# 船舱拼装 · 产品方案审查

> 历史评审索引。下文的图稿编号、旧交互与通过记录对应当时版本。同名低保真链接现指向后续修订稿，不能作历史画面证据。当前执行口径见[二次审批及后续决策](product-design-review.md)。2026-11-11 决策 C 已将保存与续局改为无感记录：旧保存失败、恢复中心、延迟返航及待登记成果不再作为目标；下文相关结果只描述历史构建。

本目录保存船舱拼装的**产品方案层**审查结论：规则口径、状态机边界、玩家心理阻力、防呆设计、多端适配与关卡节奏。

审查日期：2026-11-08。审查对象为 [船舱拼装策划目录](../../../../game-design/gameplay/packing/)，不含底层代码实现。本目录保存审查结论及所引用的历史图稿。现行设计见[策划索引](../../../../game-design/gameplay/packing/planning/README.md#当前低保真)，界面示意图审查另见[上级目录](../README.md)。

## 本轮整改交付

[策划索引的纸面验收](../../../../game-design/gameplay/packing/planning/README.md#本轮纸面验收)按本轮清单原编号归档。以下 PR-01–PR-28 是此前的评审编号，所列运行证据保留原版本归属。

## 当前进度

[最终审查正文](product-review.md)保留 28 项原始发现。P0 5 项、P1 21 项、P2 2 项均已补入目标规格与可判定验收条件，见[总 PRD](../../../../game-design/gameplay/packing/planning/PRD.md#8-交接验收)。60 题合法见证与误入拒绝已只读复算。六张局内低保真、PR-17 首教三阶段及 P33 重型借舱专项已完成静态对照。[P0 本地实装验收](#p0-本地实装验收记录)已执行，五项均有未通过的子条件。微信真机与真人体验继续单独取证。

## P0 · 本地实装验收未通过（5 项）

| 编号 | 主题 | 目标规则与验收位置 | 本地结果 |
| --- | --- | --- | --- |
| PR-01 | 局内状态权限与满载抢占 | [总 PRD 权限表](../../../../game-design/gameplay/packing/planning/PRD.md#局内状态与权限) · [满载状态及验收](../../../../game-design/gameplay/packing/planning/completion/completion.md#验收条件) | 拖放取消和保存门槛通过；满载后菜单仍可用。 |
| PR-02 | 成果确认、首次展示与恢复 | [完成交接表](../../../../game-design/gameplay/packing/planning/completion/completion.md#成果交接与恢复) | 保存登记、普通首通和部分章末断点通过；成果首屏、直接返航及重玩继续目标有偏差。 |
| PR-03 | 无感记录与直接离开；历史项为保存失败和重试 | [当前自动记录](../../../../game-design/gameplay/packing/planning/session-menu/session-menu.md#自动记录与内部保护) · [直接离开](../../../../game-design/gameplay/packing/planning/session-menu/session-menu.md#普通离开与中断) | 历史构建的失败保盘、重试与冷启动回读结果仅留档，不再作为新版界面目标。 |
| PR-04 | 内部数据保护；历史项为自助恢复 | [当前内部保护](../../../../game-design/gameplay/packing/planning/session-menu/session-menu.md#自动记录与内部保护) | 原档保护与已知迁移结果保留；新版不提供多检查点恢复中心。 |
| PR-05 | 具体一步的承诺及异常降级 | [第三层动作与降级](../../../../game-design/gameplay/packing/planning/hint-drawer/hint-drawer.md#具体动作与降级) · [提示验收](../../../../game-design/gameplay/packing/planning/hint-drawer/hint-drawer.md#验收条件) | 可执行提示、超时可重试和多项取消通过；告知、清除与异页记账未达规格。 |

## P0 本地实装验收记录

2026-11-08。以当前工作区源码为准，微信工程在临时目录重建，43 个模块构建通过。Chromium 156.0.8078.4 运行微信适配层，重点核对 320×568，并以 390×844 核对普通动效、430×932 网页核对满载写失败。用正式题卡构造末步前夹具，从大厅和航线进入，最后一步由真实拖放提交。故障注入仅用于隔离存档写入及提示时钟。冷启动补测把断点时的已写入字节原样交给全新上下文。

现有 `node --test --test-concurrency=2 demo/tests/{packing-controller,packing-storage,packing-guidance,packing-view}.test.js` 为 58/58 通过。它覆盖原有实现的回归，以下以最新规格判定。临时证据保存在 `/private/tmp/packing-p0-accept.6EX3SM/`，含 `audit-ready.json`、`audit-extra.json`、`audit-recheck.json`、截图及 `hint-paths.json`。旧档键与跨星断点以复测为准。构建控制器 SHA-256 前缀为 `ee342efe3df9`，源码控制器前缀为 `244cfda782ec`。

### 已通过的本地子条件

| 编号 | 证据 |
| --- | --- |
| PR-01 | P01 末块悬空时，适配层触摸取消、第二指以及网页按 Esc 开菜单都保留 1/2。合法松手后写入失败保留满载且不登记通关，撤销、旋转、提示及查看被拦截。写入恢复后进入起飞，重复跳过与后台的控制器回归没有重复登记。 |
| PR-02 | P01 普通首通自然结束进入航线，标明已完成和下一可出发节点。P03 碎片及 P04 相遇已随保存入账，航线可见相应计数。P12 跳过进入收卡，收卡存档冷启动回收卡，开始跨星后冷启动到下一章；跨星可跳过。P60 首通跳过进入末章收卡，重玩跳过回航线且不重发收卡。 |
| PR-03 | 320 适配层和 430 网页写入失败均保留 P01 两块占格，原确认记录未被覆盖。普通写入失败仍可查看，重玩写入失败可重试。满载失败同会话继续仍是 2/2，冷启动回最后确认的 1/2，恢复可写后重试可起飞。 |
| PR-04 | 坏 JSON、非法占格、不可验证进度、未知规则版本均保留原字节。非法当前档与合法旧档并存且不可写时，两份原始记录均保留。单独加载已知 P09／P12 旧修订时，P09 回当前题初态，P12 保留待交接收卡，旧记录不被覆盖。 |
| PR-05 | P05 转向受阻、P36 跨缝、P39 接收位占用、P57 重型需回袋这四个局面，用返回的提示动作连续复演到合法满载，求解本身不改局面或历史。P01 前两层不计辅助，第三层得到可执行动作。受控超时保留摆放、不计辅助并可再次请求。菜单、查看、主动收起、撤销、换锁、切题及满载会使在途结果失效；非法落位没有使有效结果失效。 |

### 本地失败项

| 编号 | 复现与规格差异 |
| --- | --- |
| PR-01 | P01 满载写失败后，顶部「≡」仍能打开局内菜单。成果已保存、起飞画面也仍有可用菜单；从大厅进入的起飞画面返回键仍标「返回大厅」，画面只显示「全员登船，准备出发」，未显示保存已确认。目标权限要求满载后菜单停用，保存后的返回明确指向航线。 |
| PR-02 | 轻动效下 P03、P04 点跳过直接进航线，未进入该次碎片或伙伴成果页。P03 普通动效下点底部「返回航线」反而进入碎片演出；P12 同按钮进入收卡。P04 顶部返航后未见「查看本次成果」，从已保存、尚未展示的磁盘字节冷启动也直接落到航线。已通至 P08 后重玩 P04，回大厅主按钮变成「继续第 05 关」，偏离原进度 P09。P60 首通收卡页只有「回看旅程」，未见独立「返回航线」。 |
| PR-03 | 写失败时两块仍在舱内，但目标签的 2/2 被顶部「重试」替代，底板仍是禁用的「查看船舱」。320 和 430 均可复现。返回直接离局，没有含「留在本局／重试保存／仍要离开」的确认，也没有在离开前告知未登记成果。普通写入失败也未同时显示计数与独立告警。 |
| PR-04 | 大厅只显示保护告警。坏 JSON、损坏局面、不可验证进度或未知版本下点「继续」，均进不可写的临时 P01。返回大厅再点继续会重复进入。兼容旧档存在时也未提供可选检查点。未见按损坏范围分流的恢复、重开本关或另存新旅程确认，恢复写失败的专用重试出口也无从进入。 |
| PR-05 | 关系层仍用「下一层」，揭示前未说明辅助记录及权益。具体一步只有「收起」，没有独立清除。P51 右舱转后请求，目标 F 在第 2 页，第 1 页已画精确落点并写入辅助，没有「去第 2 页」预定位。模拟超时后仍用「下一层」重试。控制器把非超时的无结果统一呈现，未区分无结论、仅确认局部阻挡与已证实不可达。 |

### 待补证、真机与真人验证

- **本地待补证。** 同步存储故障已覆盖写失败和读回不确定，未观察到真正异步的在途确认、确认浮层内回执或离局后的迟到回执。独立的已证实不可达局面未取得可复现样本。未穷举每类成果与每种出口的全组合。
- **微信真机。** 320 同屏阅读计数、告警和离开后果，430 左右手触达重试；系统返回、切后台、强退、宿主储存不可写和真实回执时序需实测。4 px 容差仍为暂定，320 字号和布签可读性仍待实测。
- **真人。** 无讲解核对是否能理解成果何时已保存、直接返航后如何找回成果、坏档恢复会保留什么，以及显示具体一步的记录范围和异常后的下一步。首五分钟、学习迁移、章节节奏及 D 级校准继续待验。

## P1 · 目标规格已补，待取证（21 项）

| 编号 | 主题 | 规则与验收入口 | 证据状态 |
| --- | --- | --- | --- |
| PR-06 | 终局目标和题面格数 | [规格](../../../../game-design/gameplay/packing/planning/level-design/levels.md#终局规则的回放变体) | P04 占格图稿项已关闭，三块各 4 格。P39 跨区末步、P37 不同锁侧已复算。HUD 与自动收尾待验。 |
| PR-07 | 转区和联动矩阵 | [规格](../../../../game-design/gameplay/packing/planning/cabin-controls/cabin-controls.md#转区与联动矩阵) | 新版已补 P36 主动／从动、原位／目标与阻转，以及 P35 独立、P37 两侧锁态。行为走查待验。 |
| PR-08 | 解锁入口及身份字形 | [规格](../../../../game-design/gameplay/packing/planning/cabin-controls/cabin-controls.md#控件身份和手势) | P37／P51 锁态及 320 的固／重已画，另补 P33 重型布签图示。字号、对比和无讲解理解待验。 |
| PR-09 | 舱角漂移与单手命中 | [规格](../../../../game-design/gameplay/packing/planning/cabin-controls/cabin-controls.md#p1-验收) | 430 已画舱角按下范围与外扩示意。4 px 暂定，左右手和宿主取消待实测。 |
| PR-10 | 锚点、回袋和重型搬运 | [伙伴操作](../../../../game-design/gameplay/packing/planning/board-states/board-states.md#伙伴操作与撤销) · [P33 专项](../../../../game-design/gameplay/packing/planning/cabin-controls/cabin-controls.md#p33-重型借舱专项) | 已画 P05 原锚点冲突／回袋恢复、P39 跨区接收与阻转、P33 零交叠／跨界／完整入区及恢复、转向和撤销。触感和实际交互待验。 |
| PR-11 | 三尺寸复杂状态预算 | [规格](../../../../game-design/gameplay/packing/planning/board-states/board-states.md#三尺寸预算与待补状态) | 三尺寸代表组合已画，图内触区按 44／8 px 复核。真实安全区、同态格尺与 430 左右手够达待实测。 |
| PR-12 | 固定原槽及异页定位 | [规格](../../../../game-design/gameplay/packing/planning/board-states/board-states.md#候船页定位) | P35 空页与跨页回袋、P51 异页定位已画。细条抓取、拖动、撤销和续局待验。 |
| PR-13 | 只读查看和附近旋转 | [规格](../../../../game-design/gameplay/packing/planning/board-states/board-states.md#伙伴操作与撤销) | P39 只读查看、动画禁用与 P05 附近旋转已画。P51 同态查看和无透传走查待验。 |
| PR-14 | 撤销反馈及重玩边界 | [规格](../../../../game-design/gameplay/packing/planning/board-states/board-states.md#p1-验收) | 待反馈和续局历史走查。 |
| PR-15 | 揭示、收起与清除 | [规格](../../../../game-design/gameplay/packing/planning/hint-drawer/hint-drawer.md#异页与展示) | 揭示前说明、异页定位、收起和清除后已画。遮挡、过期及辅助事实走查待验。 |
| PR-16 | 纸签让位与触区归属 | [规格](../../../../game-design/gameplay/packing/planning/hint-drawer/hint-drawer.md#验收条件) | 历史稿曾对照等待＋保存告警；新版已移除保存区域。短错误抢占恢复、命中与防误触待验。 |
| PR-17 | 首教三个阶段 | [规格与静态核对](../../../../game-design/gameplay/packing/planning/onboarding/onboarding.md#320-分镜与静态核对) | 已补 320 开局、首次失败与恢复、成功退场，以及迁移和回看分镜。320 真机、交互与真人理解待验。 |
| PR-18 | 冷启动首屏 | [规格](../../../../game-design/gameplay/packing/planning/session-menu/session-menu.md#冷启动恢复决策) | 待逐断点后台、强退和迟到回执走查。 |
| PR-19 | 大厅继续与切题 | [规格](../../../../game-design/gameplay/packing/planning/session-menu/session-menu.md#大厅继续与切题) | 待补切题确认及待看入口，待切换失败和恢复走查。 |
| PR-20 | 慢想与历史记录 | [规格](../../../../game-design/gameplay/packing/planning/session-menu/session-menu.md#慢想与旧记录) | 待六道旧挑战、P09／P12 旧几何和待交接档验证。 |
| PR-21 | 离线、本机及跨入口 | [规格](../../../../game-design/gameplay/packing/planning/session-menu/session-menu.md#离线资源与本机记录) | 待资源、断网和网页／微信实测；本机异常只做内部验证。 |
| PR-22 | 逐题可复演证据 | [规格](../../../../game-design/gameplay/packing/planning/level-design/levels.md#逐关合法见证) · [逐题 JSON](../packing-witness-verification.json) | 60 条见证、616 次有效动作、215 次放置相位检查及 60 个误放已复算，玩家反馈待验。 |
| PR-23 | 正式与一期独立开场 | [规格](../../../../game-design/gameplay/packing/planning/level-design/overview.md#正式旅程与一期候选的开场验收) | 待两线与五分钟短切片真人验证。 |
| PR-24 | 作者见证、教学和提示 | [规格](../../../../game-design/gameplay/packing/planning/level-design/levels.md#重点题的教学与专项走查) | P44、P51–P53 部分规则已复算。待专项补图与教学走查。 |
| PR-25 | 双舱学习链 | [规格](../../../../game-design/gameplay/packing/planning/level-design/overview.md#双舱学习链与节奏校准) | P38、P39 关键规则已复算，P39 接收与阻转图已补。P38 恢复、连续／插课对照待验。 |
| PR-26 | 呼吸题、回归和终章 | [规格](../../../../game-design/gameplay/packing/planning/level-design/overview.md#双舱学习链与节奏校准) | 待真人、小屏和 P60 半途恢复；原 D 级保留。 |

## P2 · 规格与引用口径已收口（2 项）

| 编号 | 主题 | 规则与验收入口 | 证据状态 |
| --- | --- | --- | --- |
| PR-27 | 重玩确认保留可见的损失范围 | [重玩影响与验收](../../../../game-design/gameplay/packing/planning/session-menu/session-menu.md#重玩确认的影响范围) | 320／390 同一 4/6 局面的父菜单、确认与取消后已画。320 补了开菜单前、取消后继续游戏及确认后初局。撤销历史、宿主返回、无透传和无讲解理解待验；历史写入失败分镜已退役。 |
| PR-28 | 资料身份、权威及版本编号 | [资料身份与编号](../../../../game-design/gameplay/packing/planning/PRD.md#资料身份与编号引用) · [路线和章节对照](../../../../game-design/gameplay/packing/planning/level-design/overview.md#路线和章节对照) | 文档链接、P31／003 映射及图册分类已核对。未来补图和运行采集按该口径登记，已有图稿和运行证据仍各自验收。 |

## 审查文件

| 文件 | 内容 |
| --- | --- |
| [产品方案审查正文](product-review.md) | 28 条发现（PR-01–PR-28）的首轮原文，逐条给出定位与风险、修改建议、验收条件；含验收顺序、证据边界与合并说明。正文已标明为留档版本，其行号对应补入目标规格之前的文档 |

## 复核记录（2026-11-08，独立复算）

对可计算部分用本仓库正式规则引擎（`demo/core.js` + `demo/production-campaign.js`）独立重放，不采信文档自述：

| 断言 | 复核方式 | 结果 |
| --- | --- | --- |
| 60 条见证共 616 次有效动作 | 逐动作调用 `move`／`rotate`／`turnCabin`／`holdCabin` | 616/616 被规则接受，0 次被拒 |
| 末步全员合法登船 | 每题末态调用 `complete` | 60/60 满载 |
| 放置相位与旋转计数一致 | 比较声明 r 与 `attempt.rotations` | 215 次放置全部一致 |
| 60 个误放被拒绝且不改盘 | 在指定步前注入误放，比较前后局面 | 60/60 拒绝，局面零改动 |
| 拒绝理由与真实占格一致 | 对照真实占用格与有效地板 | 60/60 一致（占用／越界／缺格三类） |
| PR-06 P39 跨区末步 | 回放至第 13 步 | G 占格 (3,1)(4,0)(4,1)(5,1)，1 格在右 2×2 转区内、3 格在外，跨边界成立且触发完成 |
| PR-06 P37 两种锁侧 | 直接放 F／先换右锁再放 F 两支 | 两支均合法满载，见证第 14 步前确为锁左 |
| PR-24 P44／P51／P52／P53 | 分别复演 | P44 右舱携 D、F；P51 解锁后可重锁左并转右；P52 可换右再转左；P53 解锁后按左得两侧 turns=[1,3] |
| PR-25 P38 阻转恢复 | 初态按左→D 回袋→再按左 | 初态 blocked=D，回袋后可转 |
| PR-28 章节与全局位号 | 对照 `phase-one-route.csv` | 六章区间 001–025／026–050／051–075／076–100／101–125／126–150 与总览表一致 |

### 复跑题卡验证

在仓库根目录运行以下命令。

```sh
node demo/tests/packing-witness-verification.mjs
```

该命令读取题卡 Markdown，调用现有正式慢想规则。全部断言通过后才更新[逐题 JSON 验证记录](../packing-witness-verification.json)，其中记录验证时间、命令、题卡与规则输入哈希、逐题动作数、拒绝位置与原因及已复算的规则变体。一期六章映射仍以本节独立对照记录为准。规则回放覆盖占格、朝向、舱态、错误拒绝及满载，渲染反馈、宿主输入、存档与交接仍按目标规格另验。

### 六张低保真与复算件复核（2026-11-08，第二轮）

| 复核项 | 方法 | 结果 |
| --- | --- | --- |
| 复算脚本可复跑 | 执行 `node demo/tests/packing-witness-verification.mjs` | 退出码 0，输出 616 动作／215 次放置相位／60 次拒绝，与本轮独立重放一致 |
| 复算件未过期 | 比对 JSON 内 4 项 sourceHashes 与当前文件 | 全部一致（题卡、core.js、packing-campaign.js、脚本自身） |
| 拒绝理由分类 | 读取 JSON summary | overlap 27／out-of-bounds 14／missing-cell 19，合计 60 |
| 三尺寸格尺 | 按 board-master-lowfi 量取舱内开口 | 320≈51.7px、390≈63.7px、430≈68.7px，与 50／62／68 目标相符 |
| 旧稿冲突处置 | 查阅[历史评审图稿](#历史评审图稿) | 原评审图稿仅供证据追溯，现行规格与分镜在策划索引维护 |
| 新稿与规格一致性 | 逐张核对六张 *-lowfi.png 与 PRD 及子规格 | 满载重试已到底板、锁扣改「锁定／解锁」、提示改「具体一步／收起说明／清除指向」、超时给「重试」、异页给「去第 N 页」均已落到画面 |

#### 第二轮收口

| 项目 | 结论与证据 |
| --- | --- |
| P04 口袋伙伴占格 | 已关闭。对照正式题面与三尺寸裁图，A 为上三格加左下一格，B 为下三格加右上一格，C 为 2×2。过程稿面板 13 的 A 试放虚影同为 4 格。[三尺寸母版](../../../../game-design/gameplay/packing/planning/board-states/board-master-lowfi.png) · [局内过程稿](../../../../game-design/gameplay/packing/planning/board-states/board-states-lowfi.png) |
| 满载失败的菜单禁用辨识 | 已加强。三尺寸在原有灰化图标下标「停用」，旁边的返回键仍可用。实际点击行为待验。[满载分镜](../../../../game-design/gameplay/packing/planning/completion/completion-lowfi.png) |
| 首教引用 | 第二轮收口时，六张新版范围已明确，首教旧稿已标注待补。随后 PRD 主图已切到下方 PR-17 分镜，旧稿仍留作布局参考。[PRD 首教图](../../../../game-design/gameplay/packing/planning/PRD.md#5-教学与提示) · [策划索引](../../../../game-design/gameplay/packing/planning/README.md#当前低保真) |
| 320 重玩原局对照 | 面板 12、13 逐像素一致，可见 4/6、相同占格、左锁、候船第 2 页、舱内重型 F 的选中轮廓和可用的撤销入口。实际撤销历史和无透传待交互验收。[重玩分镜](../../../../game-design/gameplay/packing/planning/session-menu/session-menu-lowfi.png) |

#### 第三轮复核（2026-11-08，PR-17 首教稿与 P33 专项）

| 复核项 | 方法 | 结果 |
| --- | --- | --- |
| 复算件仍有效 | 复跑脚本并比对 sourceHashes | 退出码 0；616 动作／215 相位／60 拒绝，与首轮独立重放一致；4 项 hash 全匹配 |
| PR-17 首教 28 面板 | 逐面板核对 onboarding.md 分镜表 | P01／P02／P31／P33／P37 的开局、首次失败、主动恢复、成功退场齐备，另含 P32／P34／P35／P36 迁移与 P41 回看 |
| 首教触区量取 | 在 320 稿上按设备像素量取 | 「收起」高约 44.7 px、距口袋上沿约 9–11 px，满足 ≥44 px 触区与 ≥8 px 间隔；纸签动作按钮在签内，不压口袋 |
| P33 专项 12 面板 | 核对 cabin-controls.md 面板表与真实题面 | D 为 3 格 L 形、各朝向都跨 2×2；5×3 舱区外仅两条互不相连单列，故无法完全区外；面板 02 计数 3/5、转区=中间 3×3 与题面数据一致；P39 补证已登船且完全区外 |
| 320 重玩原局对照 | 逐像素比较面板区域 | 面板 12 与 13 的图像哈希相同；面板 1 与 3（确认前／取消后）、4 与 6（390）同样逐像素一致 |
| 口袋伙伴占格 | 回读运行绘制口径与题面 | **此前判断有误，此处撤回**：口袋按 `pocketUnit`（全槽共享、按最大件收缩）绘制真实 cells，母版的 A＝上三格加左下、B＝下三格加右上、C＝2×2 与题面一致 |

## 已决不重开
以下三项在首轮建议中被否或被降级，保留在正文的合并说明里，本轮不重开：移动「查看船舱」主按钮（共用界面结构已定为只读主动作）、为独立完成提供正向奖励（改为中性记录）、把「取消」改为回局内（规格与稿件一致，改为要求显示损失范围）。

## 六张低保真复核

[逐张核对旧稿冲突、按钮去向与小屏状态](../../../../game-design/gameplay/packing/planning/README.md#当前低保真)。分镜根据 PRD 和子规格绘制，盘面与正式题面占格对照，实际触区、输入抢占、存档回执和辅助记账仍待实装验收。

| 优先稿件 | 图稿证据与余项 |
| --- | --- |
| [01 满载保存与成果交接](../../../../game-design/gameplay/packing/planning/completion/completion-lowfi.png) | PR-01／02／03。已核对 320／390／430 满载失败的 2/2、独立告警、底板重试和菜单「停用」，及 320 离开三选项、保存后跳过与直接返航。其他成果首屏仍按交接表走查，回执、强退及宿主竞态待验。 |
| [02 菜单、重玩与恢复](../../../../game-design/gameplay/packing/planning/session-menu/session-menu-lowfi.png) | PR-03／04／27。已核对 320／390 重玩确认两组影响、取消回同一父菜单、320 回到原局和 320 重玩失败。另画保存中及浮层确认成功、可恢复检查点及恢复不可写。其余坏档分支、切题、宿主返回和恢复路径待验。 |
| [03 P04 三尺寸母版](../../../../game-design/gameplay/packing/planning/board-states/board-master-lowfi.png) · [04 局内过程](../../../../game-design/gameplay/packing/planning/board-states/board-states-lowfi.png) | PR-06／10–13。已核对目标、计数、只读出口、原槽、分页和普通伙伴旋转。实际安全区、格尺、手势和触区待验。 |
| [05 舱角与锁扣](../../../../game-design/gameplay/packing/planning/cabin-controls/cabin-controls-lowfi.png) · [06 提示纸签](../../../../game-design/gameplay/packing/planning/hint-drawer/hint-drawer-lowfi.png) | PR-05／07–09／15–16。已核对预览、阻转、锁态、揭示、收起／清除、等待和超时。提示抢占和已证实不可达分镜仍待补。 |

## PR-17 首教低保真

320×568 分镜覆盖 P01／P02／P31／P33／P37 的开局、首次失败、主动恢复和成功退场，另画 P32／P34／P35／P36／P41 的迁移与回看。拒绝后的局面、恢复动作及成功后的占格已对照正式规则。图内纸签与棋盘、舱角、口袋分开，收起操作按 58×44 px 量取。 [首教分镜](../../../../game-design/gameplay/packing/planning/onboarding/onboarding-lowfi.png)

真机需核对触区、反馈时序、收起输入不透传、菜单回看和已读冷启动。真人仍需观察无讲解能否发现操作、预测结果、从失败恢复并自愿继续。 [首教验收](../../../../game-design/gameplay/packing/planning/onboarding/onboarding.md#320-分镜与静态核对)

## P33 重型借舱专项

已完成 12 个 320×568 静态分镜。P33 共用初态，分别对照 D 留在原槽、合法跨界和完整入区。P33 没有合法的舱内完全区外位置，因此用 P39 左锁时的右舱转动补证。已按正式规则核对跨界拒绝不改局、主动移入或回袋解除阻转、合法舱转及撤销还原。 [专项低保真](../../../../game-design/gameplay/packing/planning/cabin-controls/p33-heavy-lowfi.png) · [舱控子规格](../../../../game-design/gameplay/packing/planning/cabin-controls/cabin-controls.md#p33-重型借舱专项)

真机仍需核对跨线反馈、投影取消、回袋命中和撤销后的可读性。4 px 容差、布签字号与真人理解继续待验。

## 后续验收

P0 按本地失败项和待补证条件复验，再按上表补 P1／P2 的实装、真机与真人证据。旧稿原文件见[历史评审图稿](#历史评审图稿)。

4 px 舱角松手容差仍为暂定值，布签字号待 320 小屏实测。D1–D5、首五分钟、P34 迁移及章节节奏继续待真人验证。

## 历史评审图稿

以下为评审时使用的原图，供追溯证据。现行实现依据见[策划索引](../../../../game-design/gameplay/packing/planning/README.md#当前低保真)。

| 原图 | 已接替的策划稿 |
| --- | --- |
| [P04 三尺寸母版](board-master-design.png) | 稿 03 |
| [局内过程状态](board-states-design.png) | 稿 04、15 |
| [舱转与固定侧](cabin-controls-design.png) | 稿 05、08、09、14、16 |
| [满载与起飞](completion-design.png) | 稿 01、10、12、18 |
| [首次引导](onboarding-design.png) | 稿 07、17 |
| [提示纸签](hint-drawer-design.png) | 稿 06、18 |
| [菜单与续局](session-menu-design.png) | 稿 02、10、11、18 |

## 与既有审查记录的关系

上级目录的图册评审（PK-01–PK-12）已在 [checklist-recheck](../checklist-recheck.md) 关闭，是补图验收记录；本目录的 PR 条目用于产品规则与交互验收，两类证据各自保留范围。正文「合并说明」给出与首轮 PD 编号的逐条对照，包含复核后纠正或降级的条目。

## 审查边界

- 全部结论来自本仓库本地文档与图像取证（`[Local]` + 文件路径与行号），未审计任何外部开源项目，未引用外部源码或二手资料。
- P0–P2 目标规格与题卡规则回放已补入策划文档。现行运行与图册记录独立保留，产品行为、真机及真人体验按对应项取证。
- 文档本身声明的「已验证／未验证」状态未被本审查改变；凡文档自述未验收的项，仍按未验收处理。
