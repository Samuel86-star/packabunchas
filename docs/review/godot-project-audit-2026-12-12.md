# 星际拼客 · Godot 全工程体检报告与分批改造计划

**2026-12-12 · 已收到当前微信调试包的真机日志，本次只做复测分析。** [第二十二节 · 最新真机证据](#二十二微信真机复测-d3c13ebf4498) · [接手说明与复测路径](godot-performance-handoff-2026-12-12.md) · [历轮授权清单](#四推荐分批执行计划)

## 本次会话总结

**最新进展**　微信调试包 `d3c13ebf4498` 已取得一份 iOS 微信真机样本，见[第二十二节](#二十二微信真机复测-d3c13ebf4498)。星图 J10 的 13 次拖动中出现两次超过 50 ms 的间隔，最长 78 ms，优先核查起拖阶段。四站首次打开航线和棋盘的两段等待合计 3.76–5.63 秒。小船三个片段的最大间隔不超过 35 ms，四次返厅渲染显存均为 69.59 MiB。

全本地包 28,877,415 B，距工程上限还有 1,122,585 B。以下“完成”表示代码已落地且对应本地检查通过。此次真机覆盖四站，11F-2 固定路线长测、后台恢复、实体小屏与原生手机体验仍待补证。

### 已完成的优化与验证

| 领域与批次 | 已落地的改动 | 验收证据与边界 |
| --- | --- | --- |
| 进度与提示权益 · 2A–2C、3A、3B | 星讯、星图、编队、立交区分文件不存在与外部新建空文件。星讯写后核对进度、手势和尝试身份。星图坏档恢复只保留可证实的权益。四站统一回执分类，拒写停表，冷启领取后补确认。视频启动超时覆盖加载至展示成功。 | [首轮回归](#五第二阶段首轮验收--2026-12-12)及[后续保护](#71-已实施的保护与清理)覆盖外部改档、旧档、拒写重试、待领恢复、迟到回调与长视频。正常解题和已获授权仍可用。 |
| 代码与生命周期 · 1A、4B、7A、7.5、8 | 清理三组无调用代码和旧提示入口。采图与 QA 改点真实提灯。修复未入树棋盘的孤立节点、返航拒写后原画过早释放、星讯重播取景、微信随机数补充、立交拖尾和小屏导航。 | [生命周期](#六性能测试与资源生命周期复验--2026-12-12)、[星讯热路径](#72-星讯热路径与大厅生命周期)、[新增问题复验](#八三项新增问题的修复与验收--2026-12-12)。S01 固定 12 步回弹或旋转，整页刷新各从 11 次减到 1 次。 |
| 转场与交接 · 10A、10B | 原 7B、7C 已由这两批完成。Boot 决定目的地和签收，独立转场对象处理暂停、取消与输入恢复。星讯拆出五层缓存和单次交接，换关、返航后旧回调失效。 | [壳层转场](#十第-10a-批验收--2026-12-12)与[星讯交接](#十一第-10b-批验收--2026-12-12)覆盖连点、失焦、减动效、续局及签收重试。 |
| 大厅与对局驻留 · 5A、5B、9、11B、11E 系列、11G | 低动态大厅按需加载。续玩按关分帧，离站暂停，写入后丢弃过期扫描。星讯和编队按存档打开。编队安全释放后只复用已验证的地图摘要，进单关重新校验。 | [长历史夹具](#92-第-9-批--编队重进与对局释放)中第二次进图 532.74 → 53.92 ms，活对局 60 → 0。打开 C01 为 106.35 → 121.67 ms。4 ms 是让帧检查预算，单次读档仍可能更久。 |
| 导出与首次进入 · 6A、8、11A 系列、11K、11K-2 | Web 三张 JPG 改用专门的导入设置，模板路径可配置。微信按站准备必要贴图和脚本，移除对船舱画板的多余依赖。星讯只将回信按钮绘制归入已有视图。 | [三张 JPG 导入负载](#73-缓存与包体的实测取舍)从 1,641,496 降至 78,274 B。最终包 S08 最长回调未改善，见下表。 |
| 船舱 · 11H 系列 | 航线依赖分帧读入。自然起飞利用空档准备下一关，跨关保留的额外姿态纹理上限 4 MiB。跳过、减动效、拒写仍走各自的交接与清理路径。 | [跨关预算](#163-11h-2--船舱交接)与[起飞末段](#192-11h-3--p11-起飞到-p12-首绘)分开验证。航线和进关的等待必须合看。 |
| 星图 · 11D、11F、11I 系列 | 静态凹槽共用索引，移除地图后台创建隐藏画册的工作。重玩普通编辑合并写入，关键节点即时提交。列表和预览使用缩略图，详情与壁纸保留原画。 | [第 10 轮返航](#142-同路径对照)的渲染显存计数，原生 GL 84.04 → 56.04 MiB，微信宿主模拟 96.15 → 62.15 MiB。11F-2 仍需同机多轮验证。 |
| 星讯与编队 · 11D、11E-5、11J 系列 | 编队试跑与星讯揭信分帧准备效果，复用已核验结果。星讯松手先留出绘制机会，托盘内容未变时少烘焙一次，保存仍同步核验。 | [编队恢复](#202-11e-5--大厅恢复与小船动效)同轮模拟读档中位数 18 → 12 ms。[揭信回归](#214-11j-3--松手存档和揭信)确认去掉重复烘焙，未证实首绘加速。 |
| 帧调度与测量 · 4A、11C、11L、11E-6 | 修正手型、呼吸、翻页及回执轮询的供帧条件。船舱、星图和星讯按真实拖动汇总。小船航行独立记录，弹窗或后台结束该段。 | [拖动](#213-11l--星图星讯与船舱拖动)与[航行](#215-11e-6--大厅小船单独采样)可拆出最长间隔内的回调耗时和剩余等待。[真机采到 27 次拖动和 3 段小船航行](#二十二微信真机复测-d3c13ebf4498)，起拖峰值的具体来源仍待定位。 |

### 为什么暂停进一步拆分

| 对照范围 | 看到的结果 | 决定 |
| --- | --- | --- |
| 两次旧包真机，船舱航线和 P11 | 航线少等 286 ms，进关多等 309 ms。合计 4,848 → 4,871 ms。 | 后续按同次操作合计，避免把加载移到下一页当成提速。 |
| 最终新旧包，Chromium 各 5 次 | S08 进关中位数 304 → 290 ms，两段合计中位数 886 → 875 ms，最长回调中位数 49 → 50 ms。 | 两种大拆分已放弃，暂不推广。 |
| 小船可见期间，Chromium 各 3 趟 | 30 → 60 Hz 时最大间隔中位数 35 → 18 ms，单趟累计回调耗时中位数 275 → 453 ms。 | 保留航行 30 Hz、间歇 15 Hz。单次链接等待不能解释所有设备的卡感。 |

**已评估并保留现状**　5C 降低缓存分辨率有清晰度代价，6B 的进一步压缩试验未采用。1B 蒸汽图合并和隐藏立交帧循环继续暂缓。下一步见[交接清单](godot-performance-handoff-2026-12-12.md#下一次真机体验)。

**历史记录读法**　以下覆盖 `godot/`、资源主源与同步链路、Web 和微信导出适配，基于 `a89b744` 加当时的工作区改动。第一至三节为改造前的问题清单，P0-01 至 P0-04 均已在本地修复并回归。第四节记录授权，第五至二十一节保留历轮改造与验收证据，第二十二节记录最新真机复测。各节的行号、构建号和“待办”均以当轮为准，当前状态以上方汇总和交接文档为准。

## 一、工程健康总评

**先保护玩家进度和已获得的提示，再处理微信动画与空闲功耗。** 首轮已确认按 **2A → 2B → 3A → 3B → 4A** 分批实施。星图采用保守恢复策略。

1. **保存和提示回执有四处高风险断点。** 星讯首次写入可能覆盖打开后才出现的外部文件。星图从坏档恢复时可能重新给出已用过的提示。三站可能一直等待不存在的回执。微信视频加载不返回时还会占住后续请求。
2. **维护成本集中在壳层和各站棋盘。** 同一笔提示订单在四站有不同的结束条件。棋盘内部判定动画是否运行，微信宿主另判是否继续供帧，已经出现编队漏报和星图多报。优先统一这些有实际分歧的判断。
3. **启动和包体的主要空间在加载时机与导出策略。** 原生低动态大厅仍静态引用完整动效，续玩扫描最重可在一帧内处理一站 60 关。历史微信全本地包距工程上限仅余 1,705,476 B。先测量大项，单张重复蒸汽图对微信包已无新增收益。

### 体检范围与证据

| 项目 | 审查快照 |
| --- | --- |
| 运行入口 | Godot 4.7.2，GL Compatibility。[project.godot:14–27](../../godot/project.godot#L14) 指向 [app/boot.tscn:12](../../godot/app/boot.tscn#L12)。竖屏 720×1280，`canvas_items` + `expand` |
| 关卡 | 船舱拼装、星讯编织、拼合星图各 30 关，星港编队 60 关。开放 150 关。另保留陨石立交 30 关及旧档，合计 180 关。见 [godot/README.md:3](../../godot/README.md#L3) |
| 代码与场景 | `app/`、`scenes/`、`shared/` 共 68 个 GDScript、40,182 行、16 个场景、8 个场景配套资源。另核查 8 个微信适配脚本、18 个着色器及 69 个原生 `*_test.gd` 测试入口 |
| 依赖与类型 | 297 条静态依赖边中未发现缺失目标或强引用环。原生工程未配置 Autoload。2,444 个顶层函数中 7 个未标返回类型。动态路径、运行时信号和参数类型需另看调用链 |
| 版本完整性 | `godot/` 有 77 个已修改文件、46 个未跟踪文件。静态依赖已用到未跟踪的三站 `*_gesture_paint.gd`、星讯和编队的 `*_hint_solver.gd`、`shared/edge_glint.gd`。只取当前提交无法代表本次审查版本 |

场景和调用链按 [Boot / Stage / RouteTransition](../../godot/app/boot.tscn#L22) → 大厅与航线 → 玩法棋盘 → 单关存档、绘制和演出追踪。核对了 [PackingBoard / TakeoffArt](../../godot/scenes/packing/packing_board.tscn#L96)、[SignalBoard / AmbientMotion](../../godot/scenes/star-letter-weaving/signal_board.tscn#L3)、[ChartBoard / Ceremony](../../godot/scenes/star-chart-puzzle/chart_board.tscn#L3)、[ConvoyBoard](../../godot/scenes/starport-convoy/convoy_board.tscn#L3)、[BridgeBoard](../../godot/scenes/bridge-workshop/bridge_board.tscn#L3) 以及脚本动态创建的控件、关联动画库、关卡目录、信号与测试。当前没有足够证据把深层节点查找、全局状态或持续增长的内存泄漏列为首要故障。

**产品边界**沿用[签批产品宪章](../game-design/product/brainstorm/product-manifesto.md)、[项目协作约定](../../AGENTS.md)和四航线提示方案（Git `a89b744:docs/review/godot-four-routes-hint-implementation.md`）。玩家亲自完成关键一步，手型只演示。保留自愿分享与视频、先检查能否演示再请求、先写入再展示、如实记录辅助、同关额度与已获权益。保留旧档身份、坏档原字节、暖调手作质感、安全区留白和文字双轴居中。正式规则与试玩三次免费模式分开回归。

### 验证边界

| 证据 | 第一阶段结果 |
| --- | --- |
| 当前源码与资源 | 交叉检索脚本、场景、资源、导出脚本及测试，核对清单、文件哈希和导入参数。`python3 -B godot/tools/check_contracts.py --assets` 通过 |
| 微信宿主 | `node --test --test-reporter=tap godot/export/wechat/tests/{hint-channels.test.cjs,host.test.cjs,station-packs.test.cjs,ownership.test.mjs}` 共 51 项通过，0 跳过。部分检查依赖已有导出物 |
| 内存模拟 | 用模拟存储、广告接口和时钟检查回执、请求占用与帧调度。模拟仅证明给定输入下的宿主行为 |
| 已有构建 | 只读查看 12 月 10 日微信包与 12 月 8 日 Web PCK。旧包未覆盖当前工作区的全部提示求解代码，包体差值只用于安排测量顺序 |
| 尚未验证 | 未执行资源同步、Godot 导入、原生 GDScript 回归、新构建、GL 采图或移动设备实测。没有当前版本的首屏耗时、真机帧耗时、显存峰值和耗电结论 |

## 二、分级优化清单

P0 优先处理进度、权益和流程无法恢复的风险。P1 处理可见性能问题、包体与重复职责。P2 用于低风险清理和测试校正。下列“源码推演”均需在实施时用隔离档复现。

### P0 · 存档与提示权益

#### P0-01　星讯首次写入缺少完整的外部文件保护 · 第 2A 批

**定位**　[signal_attempt.gd:75–94](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L75) 的初始化、[同文件:770–779](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L770) 的 `_gesture_owner_ok()` 和 [同文件:1211–1291](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L1211) 的确认缓存与 `_save()`。

**源码推演**　打开时没有存档，缓存记为空字节、版本为 0。首次操作前若外部新建空文件，字节比较无法区分“原来不存在”和“现在为空”。若新文件是可解析但缺少玩法段的 `[unrelated]` 配置，冷启动会拒写，已打开实例却可能通过版本为 0 的分支继续保存。同版本外部修改也不能只凭版本号确认归属。写后仅比对 `attempt`，提示账本和 `attempt_id` 未纳入回读。

**最小改造**　让普通进度与提示共用最近确认的文件存在性和字节快照。发现外部变更即保护原件。失败写入不能污染已确认缓存，未变化文件保留现有复用。写后同时核验本次实际写入的提示字段，全部成功后再更新版本并发出 `verified_play_saved`。可对照 [chart_attempt.gd:1066–1074](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L1066) 的回读范围。

**影响与回归**　星讯落子、重开、译读、提示、返航签收及大厅续玩。扩展 [signal_attempt_test.gd:107](../../godot/tests/signal_attempt_test.gd#L107)、[拒写重试:168](../../godot/tests/signal_attempt_test.gd#L168)、[坏档:249](../../godot/tests/signal_attempt_test.gd#L249)。覆盖中途插入空档、无关配置、同版本替换、提示字段损坏、写失败再试。并跑 `signal_gesture_quota`、`signal_hint_channel`、`home_journey`。

#### P0-02　星图坏档恢复可能重发提示额度 · 第 2B 批，保守策略已确认

**定位**　[chart_attempt.gd:66–117](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L66) 的 `configure()`、[额度与状态:382–449](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L382)、[账本校验:488](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L488)、[备份更新:1076–1080](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L1076)。

**源码推演**　主档损坏后会保留原文件并优先续用有效恢复分支。这层保护应保留。找不到有效分支时会尝试较旧的 `.confirmed`，该副本只在完成状态下刷新。若副本缺失或早于最近一次提示，新分支可能沿用初始额度或过期余额，且商业通道没有暂停。

**已确认策略**　只在无法证明剩余额度时暂停新的分享和视频，不凭旧快照补发免费次数。已知授权、已获待领及可重播记录继续保留，允许正常解题和重新打开恢复分支。对照 [convoy_attempt.gd:109–120](../../godot/scenes/starport-convoy/convoy_attempt.gd#L109) 与[恢复入口:175–198](../../godot/scenes/starport-convoy/convoy_attempt.gd#L175)，按星图自身校验规则落盘。此策略可能使玩家暂时无法使用确实剩余但无法证明的次数。试玩三次免费使用独立计数，也须保护。已有有效恢复分支继续使用。

**影响与回归**　星图单关、图册重玩、待领取与冷启动。以 J07 为例，覆盖无备份、旧备份、有效恢复分支、二次重开、原件逐字节不变。参照 [convoy_gesture_quota_test.gd:172](../../godot/tests/convoy_gesture_quota_test.gd#L172)，扩展 [chart_attempt_test.gd:545](../../godot/tests/chart_attempt_test.gd#L545)，并跑 `chart_gesture_quota`、`chart_hint_channel`、`chart_replay`。单测试玩模式，避免和正式额度互相覆盖。

#### P0-03　三站把缺失回执当成仍在等待 · 第 3A 批

**定位**　微信 [hint-channels.js:33–60](../../godot/export/wechat/host/hint-channels.js#L33) → [packing_hint_channel.gd:4–32](../../godot/scenes/packing/packing_hint_channel.gd#L4) → 四站 `_apply_hint_receipt()`。

| 调用方 | 当前行为 |
| --- | --- |
| [船舱:1301–1315](../../godot/scenes/packing/packing_board.gd#L1301) | 只有 `waiting` 继续等。其余结果按渠道与结果配对判断，写账成功后才确认回执 |
| [星讯:1410–1454](../../godot/scenes/star-letter-weaving/signal_board.gd#L1410)、[星图:1599–1642](../../godot/scenes/star-chart-puzzle/chart_board.gd#L1599)、[编队:2132–2175](../../godot/scenes/starport-convoy/convoy_board.gd#L2132) | 对 `waiting`、`missing`、`unavailable` 直接返回，可能保留永远等不到的订单 |

**风险**　若游戏已保存等待订单，宿主尚未写入启动标记就被终止，重进时宿主查无记录，返回 `missing`。这条路径不同于宿主已落盘的 `waiting`，后者冷启动会转为取消。存储读取异常和桥接断开仍须保留重试机会。

**最小改造**　只共享结果分类。对可用宿主明确返回的缺失或不可用结果，按未获奖励结束该笔请求。断桥、暂时读失败、原生未启用宿主时保留待核实订单。已获奖励先可靠写入再确认，写失败可重试，同一请求不重复拉起或发放。各玩法保留各自的计次与演示规则。

**影响与回归**　四站 `*_hint_channel_test.gd` 与 `hint-channels.test.cjs`。从[船舱缺失回执用例:187](../../godot/tests/packing_hint_channel_test.gd#L187)和[原生保留订单:215](../../godot/tests/packing_hint_channel_test.gd#L215)补齐其余三站。覆盖启动前中断、冷恢复、切后台、读写失败、重复回调与已领取重进。

**实施补充**　对照[船舱领取与停表:1283–1312](../../godot/scenes/packing/packing_board.gd#L1283)，三站原有 0.2 秒重复轮询改为 0.5 秒单次轮询。四站都要避免普通界面刷新重新启动失败订单。拒写或失权停表，点击或恢复时重新核实。冷启动领取已获权益后，只有持有存档、领取写入成功、请求 ID 与渠道成功凭据均匹配时才补发确认。确认失败不得撤回已持久化权益。

#### P0-04　微信激励视频加载悬挂会占住全部提示渠道 · 第 3B 批

**定位**　[hint-channels.js:62–88](../../godot/export/wechat/host/hint-channels.js#L62) 的 `cleanup()`、`finish()` 和 `available()`，以及[启动流程:95–131](../../godot/export/wechat/host/hint-channels.js#L95)。

**模拟结果**　让 `ad.load()` 始终不结束，且没有错误或关闭回调。订单停在 `waiting`，没有视频加载超时定时器，共用的 `active` 让后续分享也不可用。分享已有等待切后台的超时处理。

**最小改造与验收**　启动超时初值 15 秒，允许测试注入。自加载前计时，直到 `show()` 成功返回才撤销启动计时器。已展示的视频不受启动时限影响。加载和展示任一阶段悬挂都须释放占用、清理监听，防止迟到的加载、关闭和错误影响下一单。只接受 `onClose` 的 `isEnded === true` 发奖，失败不自动重播。用假时钟覆盖两阶段悬挂、迟到成功、重复关闭、正常长视频和再次自愿请求。

### P1 · 性能、包体与架构维护

#### P1-01　编队手型可能中途停住，星图低动态提示可能持续唤醒 · 第 4A 批

**定位**　[frame_activity.gd:38–51](../../godot/export/wechat/source/frame_activity.gd#L38) 查询当前可见棋盘的 `wechat_has_motion()`。[frame-gate.js:3–35](../../godot/export/wechat/host/frame-gate.js#L3) 设置触摸尾窗 300 ms、忙碌 60 Hz、静止页 0 Hz。宿主收到提示事件后由 [game.js:35–38](../../godot/export/wechat/host/game.js#L35) 唤醒。

| 场景 | 实际运行条件 | 微信侧偏差 |
| --- | --- | --- |
| 星港编队 | [convoy_board.gd:1156](../../godot/scenes/starport-convoy/convoy_board.gd#L1156) 处理手型和重播呼吸。[绘制时长:6–8](../../godot/scenes/starport-convoy/convoy_gesture_paint.gd#L6) 为 1.35、1.65 或 2.2 秒 | [同棋盘:2386](../../godot/scenes/starport-convoy/convoy_board.gd#L2386) 未上报这两类活动。没有其他动画或输入时，手型可能等到下一次触摸才继续 |
| 拼合星图 | [chart_gesture_paint.gd:53–57](../../godot/scenes/star-chart-puzzle/chart_gesture_paint.gd#L53) 在低动态模式保持可见并停止逐帧处理 | [chart_board.gd:2206](../../godot/scenes/star-chart-puzzle/chart_board.gd#L2206) 按可见性上报，静态手型也可能长期占用活动帧率 |

**模拟结果**　在静止页、无后续输入、60 Hz 模拟时钟下观察 2.2 秒。上报空闲时共 18 次回调，最后一次约在 283 ms，300 ms 后休眠。保持忙碌时共 133 次，覆盖至 2,200 ms。该对照仅验证调度差异，未在真机复现冻结或测得功耗。

**最小改造与验收**　让棋盘处理与宿主上报共用实际动画运行条件。单独核对翻页暂停、回执轮询、重播呼吸和返航微光。必要时按事件唤醒，静态提示应能休眠。扩展 [frame_activity_test.gd:40](../../godot/export/wechat/tests/frame_activity_test.gd#L40)，连跑 `convoy_idle`、`chart_performance`、各站 `gesture_board`。验证松手后演示完整结束，低动态保持静止，切后台、弹窗和恢复不丢回执。

**四站补充**　[船舱:2909](../../godot/scenes/packing/packing_board.gd#L2909) 补报重播呼吸。星图补报呼吸、轮询，并按手型实际处理状态判断。编队补报手型、呼吸和轮询，沿用自身播放完成条件。[星讯:3594](../../godot/scenes/star-letter-weaving/signal_board.gd#L3594) 作为对照。先完成 3A，避免写失败后持续占用活动帧率。保留既有动效时长。

#### P1-02　星讯动画反复校验整关并请求多层重绘 · 第 4B 批

**定位与风险**　[signal_board.gd:1105–1137](../../godot/scenes/star-letter-weaving/signal_board.gd#L1105) 在卡牌变化时进入 [`_refresh()`:1214–1243](../../godot/scenes/star-letter-weaving/signal_board.gd#L1214)，重新布局、同步静态缓存，并向 11 层请求重绘。[`_update_lamp()`:1304–1311](../../godot/scenes/star-letter-weaving/signal_board.gd#L1304) 先检查 `gesture_enabled()`，[`gesture_status()`:698–706](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L698) 又检查一次。每次都经 [`_catalog()`:56](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L56) 取得 `levels.tres`，再[查找与深比较:569–573](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L569)。资源缓存可能命中。11 次请求也不等于 11 次实际绘制。

**最小改造与验收**　先去掉同一次状态查询里的重复判定。只在布局、命中区和按钮状态不变的移动阶段复用 `_refresh_interaction()`。保留正式关与测试题面身份检查。分别统计拖拽、回弹、贴边平移、松手、译读时的整页刷新、目录比较和缓存重烘次数。回归 `signal_performance`、`signal_board`、`signal_gesture_board`、`signal_hint_regression` 和 `signal_handoff`。

**低优先级关联项**　[bridge_board.gd:437–467](../../godot/scenes/bridge-workshop/bridge_board.gd#L437) 的原生路径只要本节点可见且有对局，就在末尾刷新。暂停或低动态时亦可能重复工作。入口目前隐藏，建议单独延后。获批后只在演出、环境或交互状态变化时更新，配合 `bridge_board`、`bridge_motion` 验证首帧和结束帧。

#### P1-03　原生低动态大厅仍引用完整动效场景 · 第 5A 批

**定位与风险**　[home.tscn:16](../../godot/scenes/home/home.tscn#L16) 静态引用 `home_motion.tscn`，并在 [Home.motion_scene:42](../../godot/scenes/home/home.tscn#L42) 绑定。原生入口 [boot.gd:324–361](../../godot/app/boot.gd#L324) 持有大厅场景，再按设置覆盖动效场景交给 [home.gd:122](../../godot/scenes/home/home.gd#L122) 实例化。完整与低动态场景的静态依赖相差 10 张 PNG，共 4,047,576 像素。占用多少显存仍需实测。微信 [prepare.mjs:213–215](../../godot/export/wechat/prepare.mjs#L213) 已移除这一静态绑定。

**最小改造与验收**　由现有入口按设置选择动效，先查清直接实例化大厅的测试和采图脚本如何传入场景。同步核对微信预处理。比较两档冷启动资源清单、首个可交互帧、纹理内存与切换设置后的释放。回归 `boot`、`home_motion`、`home_interaction`、`settings`，复验双尺寸大厅。

#### P1-04　大厅单帧扫整站，离站后部分对局仍驻留 · 第 5B 批

**定位与风险**　[boot.gd:2040–2075](../../godot/app/boot.gd#L2040) 每帧轮到一站，[home_journey.gd:179–280](../../godot/app/home_journey.gd#L179) 在同一调用内扫描该站。无档有快速返回，满档编队可能检查 60 关。[进站:638–670](../../godot/app/boot.gd#L638) 的微信路径已经分片，但仍会打开全部缺少的对局。原生路径会同步补齐。[离站:2295–2318](../../godot/app/boot.gd#L2295) 释放棋盘和部分纹理，壳层仍持有对局字典。数量受关卡总量约束，暂列为驻留成本。

**最小改造与验收**　先分别量空档、满档、长历史和坏档的最大单帧耗时、打开次数与离站后内存。对证实超预算的整站扫描沿用现有时间片，保留取消和恢复点。只有确认已安全落盘、没有待签收和失败重试时才考虑释放对局。用 `home_journey`、`home_journey_boot`、`station_routes`、`next_level_boot` 及 [station_memory_test.gd:6](../../godot/export/wechat/tests/station_memory_test.gd#L6) 验证反复进出、续玩推荐和签收。后者需在准备好的导出工程用真实图形渲染运行，按已有 4 MiB 容差判断对应纹理检查。

#### P1-05　高像素密度下局部缓存缺少一致的成本上限 · 第 5C 批

[星讯:675–681](../../godot/scenes/star-letter-weaving/signal_board.gd#L675) 和[星图:360–363](../../godot/scenes/star-chart-puzzle/chart_board.gd#L360) 由物理变换计算缓存尺寸。[编队:484–489](../../godot/scenes/starport-convoy/convoy_board.gd#L484) 在微信对两轴各设 2 倍上限。宽高同时增加时，像素总量按两轴乘积增长。

**最小改造与验收**　记录每层 SubViewport 的实际尺寸、同时存活数量、重烘次数和释放后纹理占用。先查大面积装饰层，只有测出收益且无清晰度回退才限幅。保留文字、拼缝与手型精度。回归 `signal_performance`、`chart_performance`、`station_memory` 和高像素密度实图。

#### P1-06　Web 图片导入与微信分包预算需要分别治理 · 第 6 批

**历史基线**　微信 2026-12-10 构建 `673729df84e4`，来源为本地 `godot/export/wechat/generated/measurements.json` 和分包清单。项目在 [build.mjs:195](../../godot/export/wechat/build.mjs#L195) 规定主包小于 4,000,000 B、总量不超过 30,000,000 B。Web 使用 2026-12-08 的 `godot/export/web/generated/index.pck`。两种产物统计范围不同。

| 历史指标 | 大小 | 解释 |
| --- | ---: | --- |
| 微信主包 | 453,823 B | 仅主包 |
| 微信 runtime / core | 7,101,547 / 5,134,067 B | 与主包相加为 12,689,437 B。启动相关文件之和，不能由此推算首屏时间 |
| 星图分包 | 6,258,393 B | 30 幅星图的导入纹理合计 5,360,480 B |
| 船舱局内分包 | 5,384,965 B | 导入纹理合计 5,058,242 B |
| 微信全本地总包 | **28,294,524 B** | 占工程总量预算 94.3%，余 1,705,476 B |
| Web PCK | 15,828,208 B | 单独的资源包口径，不含完整宿主和引擎 |

**第 6A 批 · Web**　[Web 构建:103–126](../../godot/export/web/build.mjs#L103) 只对 PNG 统一处理。[微信预处理:101–140](../../godot/export/wechat/prepare.mjs#L101) 同时处理 JPG。温纸、信封徽章、夜空背面三张 JPG 的历史导入纹理，Web 合计 1,641,496 B，微信 89,470 B，相差 1,552,026 B。优先只在 Web 导出副本试验这三张图的尺寸、压缩和 mipmap，分别查看渐变、颗粒与边缘。以同源新构建复测实际差值。没有当前版本可承诺的节省量。

**第 6B 批 · 微信**　先用当前代码和完整资源重新量主包、runtime、core、各站包及首屏时间，再按纹理占比挑选星图与船舱小样。对照纸张细节、拼片接缝、人物与透明边缘。验证各站文件归属、首次进盘、跨包加载失败恢复和音频不重复入包。保留现有工程预算，不自行增设更低的发布上限。

#### P1-07　壳层与棋盘承担过多跨模块职责 · 第 7B、7C 批

**定位**　[boot.gd:431](../../godot/app/boot.gd#L431) 共 2,366 行，集中了站点加载、转场、设置、进度与返航。[signal_board.gd:314](../../godot/scenes/star-letter-weaving/signal_board.gd#L314) 共 3,860 行，兼管输入、缓存、提示、绘制和跨关交接。船舱、编队、星图棋盘分别有 2,973、2,391、2,349 行。真正的维护风险可从 P0-03 和 P1-01 的同一状态多处判断看出。

**最小改造与验收**　先修已经分歧的行为。再将 [Boot 转场:477–503](../../godot/app/boot.gd#L477) 中的等待、取消和资源准备梳理成一个可独立回归的步骤。星讯先隔离[局部缓存生命周期:443–609](../../godot/scenes/star-letter-weaving/signal_board.gd#L443)，单独核查[跨关交接:1173–1192](../../godot/app/boot.gd#L1173)。维持 Attempt 管对局与落盘、Board 管交互、Paint 管绘制、Ceremony 管演出，向上用信号通知。沿用现有脚本和调用方向，避免为五站建立通用基类。回归启动、快速连点、转场中进后台、弹窗关闭、失败重试、连续下一关及返航只签收一次。

### P2 · 常规清理与可验证性

| 编号与位置 | 风险与最小处理 | 受影响范围与验证 |
| --- | --- | --- |
| P2-01 · [星讯 NextHint:1259](../../godot/scenes/star-letter-weaving/signal_board.gd#L1259)、[空实现:2542](../../godot/scenes/star-letter-weaving/signal_board.gd#L2542)、[星图 HintAction:975](../../godot/scenes/star-chart-puzzle/chart_board.gd#L975)、[可见性:1157](../../godot/scenes/star-chart-puzzle/chart_board.gd#L1157) | 旧入口被隐藏，采图仍走旧的分级提示。先改为点击实际提灯、演示、重播、关闭，再删除确定退役的控件与空回调。保留旧档字段与迁移 | 第 7A 批。核对 [capture_signal.gd:65](../../godot/tests/capture_signal.gd#L65)、[capture_chart.gd:88](../../godot/tests/capture_chart.gd#L88) 以及两站提示、布局和手势测试 |
| P2-02 · [chart_board.gd:762–812](../../godot/scenes/star-chart-puzzle/chart_board.gd#L762) | 结算计时通常在约 0.28 秒停止，低动态约 0.08 秒。箭头和扫光分别要到 1.5 秒和 4.5 秒。测试直接赋值可绕过时钟。先补自然推进测试，保留静止策略，是否恢复装饰动画另行确认 | 第 7A 批。[chart_result_actions_test.gd:90–100](../../godot/tests/chart_result_actions_test.gd#L90)、微信星图空闲和低动态检查 |
| P2-03 · [signal_board.gd:2525–2532](../../godot/scenes/star-letter-weaving/signal_board.gd#L2525) | `_show_status()` 仅比对文案。相同提示在 0.8 秒内连发时，前一次计时器可能提前清掉后一次。用递增序号或重启同一个计时器 | 第 7A 批。星讯连续点击、换关、离树和相同文案再次展示 |
| P2-04 · [Web 构建:12](../../godot/export/web/build.mjs#L12)、[客户端说明:9](../../godot/README.md#L9)、[微信构建:66](../../godot/export/wechat/build.mjs#L66) | Web 模板依赖个人绝对路径。微信说明仍指向 `generated/wechat/`，脚本默认目录为 `generated/project/`。允许显式配置模板并在缺失时指出路径，说明同步注明 `WECHAT_GAME_DIR` | 第 6 批可选。验证默认路径、自定义输出目录与模板缺失提示 |
| P2-05 · 下一节列出的残留字段、无调用包装和重复 PNG | 删除前复查全仓引用、场景信号与导出替换脚本。单独处理诊断入口和对外信号 | 第 1A、1B 批。原生导入、受影响站点、资源合约和分包归属 |

## 三、无效代码与可精简资源清单

### 3.1 确定无仓内调用或读取

检索范围含未跟踪源码、场景、资源、测试、导出和工具脚本。用 `rg --hidden -w` 按完整标识符检索，排除 Git 与工具缓存，另检查 `.tscn`、`.tres`、字符串回调及构建替换。以下命中数为归档前的代码快照，复查时排除本报告。对引擎回调和动态资源另行判断。

| 项目 | 引用证据 | 建议 |
| --- | --- | --- |
| [convoy_attempt.gd:75–76](../../godot/scenes/starport-convoy/convoy_attempt.gd#L75) | `_witness_goal_known`、`_witness_goal_ok` 各仅声明 1 次，没有读取和后续赋值 | 删两字段。保留仍在调用的 `_witness_step()`。回归编队对局、提示和规则对照 |
| [bridge_ceremony.gd:506–514](../../godot/scenes/bridge-workshop/bridge_ceremony.gd#L506) | `water_offset()`、`probe_alpha()` 各仅定义 1 次。`probe_energy` 只有[声明:68](../../godot/scenes/bridge-workshop/bridge_ceremony.gd#L68)、[赋值:212](../../godot/scenes/bridge-workshop/bridge_ceremony.gd#L212)及后者内部读取 | 可一起清理。保留其他演出时钟，回归试运行、失败、跳过和减少动态效果 |
| [packing_board_art.gd:123–126](../../godot/scenes/packing/packing_board_art.gd#L123) | `warm_wechat_fabric()` 仅定义 1 次，是循环跑完预热的同步包装 | 只删包装，保留 `begin_wechat_fabric_warm()` 与 `step_wechat_fabric_warm()` 分片路径。回归船舱首次进入和连续下一关 |

### 3.2 无仓内监听、可能动态调用或仍有其他用途

| 项目 | 证据与处理边界 |
| --- | --- |
| [boot.gd:7](../../godot/app/boot.gd#L7) 的 `convoy_returned` | 命中声明和[发射:728](../../godot/app/boot.gd#L728)，未找到仓内监听。核对外部诊断消费者后再决定，保留签收与实际返航行为 |
| [ad_bridge.gd:9](../../godot/export/wechat/source/ad_bridge.gd#L9) 的 `request_mock()` | 仓内只见定义，历史正式包有该桥接脚本。优先核实诊断构建用途，再考虑仅在诊断包保留。不能据此删除真实提示渠道 |
| [scene_font.gd:11](../../godot/export/wechat/source/scene_font.gd#L11) 的 `_setup_local_to_scene()` | 引擎生命周期回调，保留 |
| [bridge_ceremony.gd:535–545](../../godot/scenes/bridge-workshop/bridge_ceremony.gd#L535) 的两个 Shader | `bridge_theatre`、`bridge_burst` 用格式化路径加载。隐藏站点仍保留玩法、题面、演出资源和存档兼容 |
| 船舱伙伴、星图原画、各站动态预热清单 | [伙伴纹理:104](../../godot/scenes/packing/packing_board_art.gd#L104)、[分站预热:1264](../../godot/app/boot.gd#L1264) 会拼接路径或按关卡读取。只有静态路径零命中不能判定孤立，需核对目录数据与实际导出归属 |

### 3.3 资产规模、重复与导出冗余

**资源盘点**　生成清单覆盖 273 项，163,206,905 B，约 155.65 MiB。包括 207 PNG、3 JPG、36 WAV、3 MP3、4 TTF、15 个 `.tres`、3 个文本文件与 2 个 Shader。207 张 PNG 中 194 张启用 mipmaps、13 张关闭。大厅另核对 12 张烘焙图与 6 个输入源。源文件大小、导入纹理大小、压缩包大小和运行时显存各有不同口径。

- **确定重复，仍有调用方。** `assets/packing-play/steam_puff.png` 和 `assets/bridge-play/bridge_steam_puff.png` 的 SHA-256 一致，各 21,487 B。由 [sync_assets.mjs:166](../../godot/tools/sync_assets.mjs#L166) 与[同文件:199](../../godot/tools/sync_assets.mjs#L199) 从同一主源生成。微信 [prepare.mjs:64–76](../../godot/export/wechat/prepare.mjs#L64) 已比较、替换并删除重复副本。历史 Web PCK 多一份约 5,872 B 的导入纹理。若统一运行路径，要一起调整 [Boot 预热:2329](../../godot/app/boot.gd#L2329)、[船舱航线:6](../../godot/scenes/packing/packing_route.gd#L6)、[起飞绘制:5](../../godot/scenes/packing/packing_takeoff_art.gd#L5)、[同步清理:436](../../godot/tools/sync_assets.mjs#L436)、微信预处理和分包归属断言。
- **仅考虑从 Web 导出副本排除。** 历史 PCK 包含资源与大厅烘焙两份清单，合计 55,047 B，还包含五张原始牌匾和旧的 `lobby-lighting.gdshader`、`plaque-finish.gdshader`。[大厅烘焙脚本:174](../../godot/scenes/home/bake_home.py#L174) 使用主源，[home.tscn:5–19](../../godot/scenes/home/home.tscn#L5) 已引用烘焙结果和当前材质。对照[微信导出:144–151](../../godot/export/wechat/prepare.mjs#L144) 在烘焙完成后排除，经全场景加载核验再计入收益。保留母版、授权、烘焙输入和当前材质。
- **没有确认可整文件删除的其他孤立资产。** 本轮未找到可直接判废的整份场景、脚本、关卡资源、音频或字体，未发现孤立 `.import`、`.uid`。微信 [build.mjs:58–63](../../godot/export/wechat/build.mjs#L58) 已阻止引擎重复携带宿主音频。保留检查，按具体纹理观察清晰度与占用，不批量关闭 mipmaps 或重压全部音频。

**同步边界**　`godot/assets/` 为生成目录。所有资源改造须从 `godot/source/`、`art/`、[同步脚本](../../godot/tools/sync_assets.mjs)及各目标的导出规则追溯。只在生成目录手动替换会在下次同步丢失。重复副本清理应增加引用和清单断言，并验证再次同步不会重新生成旧路径。

## 四、推荐分批执行计划

**已授权首轮 2A、2B、3A、3B、4A，后续 2C、1A、4B、5A–5C、6A–6B、7A。** 另已授权 7.5 的三项跟进及第 8、9、10A、10B、11C、11A、11B、11D、11G、11A-2、11F、11E、11H、11A-3、11E-2、11H-2、11E-3、11I 至 11I-4、11E-4、11H-4、11H-3、11A-4、11J、11K、11E-5、11I-5、11J-2、11K-2、11L、11J-3、11E-6 批。勾选表示授权，验收结果按第五至二十一节分别记录。

| 选择 | 批次与范围 | 完成判据 |
| --- | --- | --- |
| ☑ | **2A** 星讯文件归属与写后核验 | 中途新增或替换的档案原字节不变。失败可重试，确认前大厅不前进 |
| ☑ | **2B** 星图坏档后的提示额度保护 | 正式与试玩均使用保守恢复策略。无凭据不补发，有凭据可重播或领取，恢复分支可重开 |
| ☑ | **3A** 四站提示回执分类 | 缺失订单无奖励收尾，断桥保留。拒写停表且刷新不重启，冷启动领取成功后补确认 |
| ☑ | **3B** 微信视频加载和展示启动超时 | 悬挂释放占用，迟到回调无副作用，已展示视频不误取消 |
| ☑ | **4A** 微信帧调度 | 编队演示完整，星图静态提示可休眠，回执和翻页不冻结 |
| ☑ | **4B** 星讯热路径 | 对照整页刷新、目录比较和缓存重烘次数。拖动、松手、译读与提示结果一致。隐藏立交单列可选 |
| ☑ | **1A** 无调用代码 | 仅清理 3.1 的三项，保留 3.2 存疑项 |
| ☐ | **1B** 蒸汽图合并，暂缓 | 微信已去重，历史 Web 仅相差 5,872 B，收益有限 |
| ☑ | **2C** 其他站点的零字节文件保护 | 单独验证[星图:1049](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L1049)、[编队:771](../../godot/scenes/starport-convoy/convoy_attempt.gd#L771)、[立交:677](../../godot/scenes/bridge-workshop/bridge_attempt.gd#L677) 的文件存在性、初次写入及恢复路径切换 |
| ☑ | **5A / 5B / 5C** 大厅动效、整站扫描与驻留、局部缓存 | 先测基线再逐项选择。对比启动、最慢帧、反复进出后的内存和实图，保留未落盘状态 |
| ☑ | **6A / 6B** Web 导出精简、微信大包测量与样图验证 | 用同版本构建对照字节、首屏、分包归属和视觉差异。模板路径与说明修正见第 8 批 |
| ☑ | **7A** 提示旧入口、采图与计时 | 实际点击提灯、重播与中断。保护短消息的完整显示时间，验证结算自然静止 |
| ☑ | **8** 立交小屏导航与导出配置 | 三档实采、边缘和间隔点按、模板路径、冷热导出和目录覆盖通过 |
| ☑ | **9** 编队重进 | 未变档案只复用地图进度，进入单关完整校验，保留异常档和未确认状态 |
| ☑ | **10A** 壳层转场、**10B** 星讯缓存与交接均已完成 | 转场只完成一次，星讯切换时旧回调失效，签收和续局行为不变 |
| ☑ | **11C** 大厅小船、**11A** 四站首次进关、**11B** 编队地图 | 第一轮本地结果见第十二节，随后收到第二份 iOS 微信日志 |
| ☑ | **11D** 三站局内峰值、**11G** 星讯地图、**11A-2** 首次进关复查 | 本地验证完成，真机复测待做，见第十三节 |
| ☑ | **11F** 星图多轮返航 | 定位到静态凹槽的渲染缓冲区，原生 GL、微信宿主模拟及双屏实图已复核，见第十四节 |
| ☑ | **11E** 微信冷启动 | 空存档大厅不加载五站对局脚本，旧档仍按站校验，首次进站开销分开记录，见 15.1 |
| ☑ | **11H** 船舱连续进关 | 只在舱门合拢到升空之间分帧读取，快速跳过沿用原补齐流程，见 15.2 |
| ☑ | **11A-3** 星讯首进、**11E-2** 大厅挂载、**11H-2** 船舱交接 | 已按顺序实测。星讯同时看峰值和总等待，船舱同时看交接与额外纹理，见第十六节 |
| ☑ | **11E-3、11I、11I-2** 大厅扫描与星图地图 | 见第十七节 |
| ☑ | **11I-3、11I-4、11E-4** 星图重玩与预览、大厅恢复 | 见第十八节 |
| ☑ | **11H-4、11H-3、11A-4、11J** 船舱航线与交接、星讯首进与揭信 | 分开记录等待、最长回调和首绘，见第十九节 |
| ☑ | **11K、11E-5、11I-5、11J-2** 棋盘依赖、编队恢复、作品详情和揭信 | 分开核对首次加载、恢复校验、原画与揭信首绘，见第二十节 |
| ☑ | **11K-2、11L、11J-3、11E-6** 星讯首进、三站拖动、揭信和小船航行 | 同时看整段等待和最长回调，记录保留与放弃的方案，见第二十一节 |

### 每批验收要求

1. **开始前**核对工作区增量，复查目标函数、上下游、场景引用和测试。保留原有未提交改动，固定源关卡 ID、`saveId` 与存档迁移契约。所有测试和采图使用隔离存档。
2. **资源与导入**。涉及资源时先运行 `node godot/tools/sync_assets.mjs`。按工程要求运行 `"$GODOT_BIN" --headless --path godot --import` 和 `python3 godot/tools/check_contracts.py --assets`，检查是否引入孤立元数据、丢失资源或重复副本。
3. **行为验证**。正文简写的原生测试名对应 `godot/tests/<名称>_test.gd`，微信专用测试在 `godot/export/wechat/tests/`。按影响面运行。编队规则对照使用 `node godot/tests/convoy_parity.mjs`。涉及关卡或提示数据时加跑 `node godot/tools/import_staging_levels.mjs --slice full --check` 和 `node godot/tests/staging_contract.mjs`。存档回归覆盖旧档、坏档原字节、拒写重试和重启恢复。
4. **视觉与性能**。沿用 [portrait_layout.gd](../../godot/shared/portrait_layout.gd) 和[美术与 UI 铁律](../art-direction/README.md)，实采 320×568 与 390×844，检查安全区、留白、文字双轴居中与手型落点。性能改造对比相同输入、相同设备和相同构建配置。分别报告功能结果、实图、宿主模拟与实体微信验证。
5. **每批收尾**记录改动、实际执行命令、退出结果、前后指标、失败或跳过项及剩余风险。重新核对调用方与场景引用。未经单独授权不上传、提审或发布。

**当前状态**　上述授权改动已完成本地验证。第二十一节列出改造取舍，[第二十二节](#二十二微信真机复测-d3c13ebf4498)记录 `d3c13ebf4498` 的首次真机反馈。11F-2 已有四站混合返厅短样本，仍缺星图同路线多轮数据。1B 与隐藏立交帧循环暂缓。

## 五、第二阶段首轮验收 · 2026-12-12

**五个批准批次已实施。** 以实施前的工作区副本为基准，运行代码涉及 8 个文件，新增 216 行、删除 137 行。测试涉及 11 个文件，新增 305 行、删除 10 行。第一至四节保留审查快照，以下记录实施后结果。

### 改动与结果

| 批次 | 实施位置与行为 | 隔离回归证据 |
| --- | --- | --- |
| 2A | [星讯写入归属:772](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L772) 分别比较文件存在性与原字节。普通进度和提示共用检查。[回读:1217](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L1217) 核对本次写入的进度、提示账本与尝试 ID，失败还原确认缓存，未确认时不推进大厅 | [外部写入测试:250](../../godot/tests/signal_attempt_test.gd#L250) 覆盖空文件、无关配置、同版本替换、缺字段及错误 ID 类型。拒写重试与大厅续玩通过 |
| 2B | [星图恢复:126](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L126) 优先续用有效恢复分支。主档损坏又无有效分支时，以可选字段 `recovery_limited` 记住暂停新发放的决定，保留可证实的待领、授权和重播。不根据旧备份补发额度，也不改写历史消费量 | [J07 恢复:296](../../godot/tests/chart_gesture_quota_test.gd#L296) 覆盖无备份、旧备份、已授权、已获待领、有效分支、试玩重开和正常落子。五幅已发布旧画按关卡与签名成对识别，旧坐标不带入新画，错配签名不能重发次数 |
| 3A | [四站回执轮询:5](../../godot/scenes/packing/packing_hint_channel.gd#L5) 在原适配器内统一结果判断。每块棋盘就绪后独立持有 0.5 秒单次定时器，仅在等待时安排下一次查询。宿主确认缺失或不可用时无奖励结束，桥接断开或暂时读失败时保留订单。拒写或失权停表，普通刷新不重试。用户操作或恢复时再核实 | 四站回执测试通过。星讯拒写后跨过下个轮询周期没有新增写入，编队失权不改外部文件。冷启领取已获权益时[补确认:43](../../godot/scenes/packing/packing_hint_channel.gd#L43)，须领取成功、原订单与渠道凭据匹配。失败不确认，不自动演示 |
| 3B | [微信视频启动:124](../../godot/export/wechat/host/hint-channels.js#L124) 在 `load()` 前启动 15 秒计时，直到 `show()` 返回的 Promise 成功完成才撤销。超时按失败记录并清理监听、释放渠道 | 新增两项假时钟测试，修复前均失败。加载与展示分别悬挂时，14,999 ms 仍等待，15,000 ms 失败。迟到回调不影响下一单。展示后模拟观看 120 秒，只有 `onClose` 明确返回 `isEnded === true` 才发奖 |
| 4A | [船舱:2902](../../godot/scenes/packing/packing_board.gd#L2902) 补报重播呼吸。[星图:2204](../../godot/scenes/star-chart-puzzle/chart_board.gd#L2204) 按手型实际播放、翻页、轮询及呼吸上报。[编队:2382](../../godot/scenes/starport-convoy/convoy_board.gd#L2382) 复用棋盘动画条件，单独上报轮询。沿用[星讯:3590](../../godot/scenes/star-letter-weaving/signal_board.gd#L3590) 的现有判定 | [帧调度:54](../../godot/export/wechat/tests/frame_activity_test.gd#L54) 新增断言修复前失败 7 项，修复后通过。另用[编队手型播放:161](../../godot/tests/convoy_gesture_board_test.gd#L161) 检查 1.65 秒仍请求帧，播放结束与低动态静态手型均可休眠 |

星图两项旧界面测试曾在绘制前直接落子，改动前副本也能复现。调整 [chart_free_hints](../../godot/tests/chart_free_hints_test.gd#L152) 与 [chart_hint_channel](../../godot/tests/chart_hint_channel_test.gd#L332) 的测试时序，先确认首帧已呈现，再执行玩家操作。保留游戏侧的首次呈现和记账条件。

### 验证记录

以实施前工作区副本复查既有失败。共享轮询器首轮编译曾因嵌套类的静态方法引用失败，修正后通过导入及四站运行测试。新旧副本均使用本地 Godot 4.7.2 和独立用户目录，存档、拒写夹具及截图放在临时路径，未触碰真实记录。复跑前将临时工程缺少的 `demo/tools/convoy-open-trials/stop-levels.json` 从仓库原样补齐。

- `"$GODOT_BIN" --headless --path godot --import` 退出 0。原生脚本使用 `"$GODOT_BIN" --headless --path godot --script res://tests/<名称>_test.gd`，微信专项使用 `res://export/wechat/tests/<名称>_test.gd`。
- `python3 -B godot/tools/check_contracts.py --assets`、`node godot/tools/import_staging_levels.mjs --slice full --check` 和 `node godot/tests/staging_contract.mjs` 均退出 0。没有修改资源、目录、场景节点或提示数据，未运行写入型资源同步。
- `node godot/tests/convoy_parity.mjs` 和 `node godot/tests/convoy_stop_parity.mjs` 通过。正式 60 关共 319 场景、566 次编辑、2,598 帧。停一拍专项共 26 场景、136 帧，后者已包含在前者中。
- `node --test --test-reporter=tap godot/export/wechat/tests/{hint-channels.test.cjs,host.test.cjs,station-packs.test.cjs,ownership.test.mjs}` 通过 53 项，0 跳过。分包归属检查使用已有产物，未生成新的发布包。
- 最终版运行 **35 个独立的无头 GDScript 测试入口，33 个通过，2 个既有性能测试失败**。星图全流程先触发 150 秒测试时限，延长上限后按原脚本跑完，用时 153.2 秒。通过项按下表计数，重复运行及图形复验均未重复计入。

| 范围 | 通过的脚本名，省略 `_test.gd` |
| --- | --- |
| 四站共 16 项 | `packing`、`signal`、`chart`、`convoy` 分别运行 `_attempt`、`_gesture_quota`、`_hint_channel` 和 `_gesture_board` |
| 玩法专项共 11 项 | `packing_hint`、`packing_motion`、`signal_free_hint`、`signal_hint_regression`、`signal_board`、`chart_free_hints`、`chart_replay`、`chart_board`、`chart_hint_layout`、`convoy_board`、`convoy_motion` |
| 大厅与跨站共 4 项 | `home_journey`、`home_journey_boot`、`ch1_durability`、`four_station_completion` |
| 微信调度共 2 项 | `frame_activity`、`convoy_idle` |

**图形复验**　在 macOS 使用 `--rendering-method gl_compatibility --audio-driver Dummy` 运行四站 `*_gesture_board_test.gd`，均退出 0。四站覆盖 320×568 和 390×844，底部安全区 0 和 34。临时采集 679 张，按站点和屏幕尺寸抽查 8 张，检查手型落点、重播提示可读性和底部操作区，抽查未见裁切。船舱和星图的回执测试、星图免费提示测试另在图形模式通过。截图未写入仓库。

### 首轮未通过项及验证边界（后续结果见第六节）

| 项目 | 改动前后对照 | 本轮处理 |
| --- | --- | --- |
| [chart_performance:88](../../godot/export/wechat/tests/chart_performance_test.gd#L88)、[同文件:198](../../godot/export/wechat/tests/chart_performance_test.gd#L198) | 均退出 1。测试期待首帧后才加载 J02，并查找含 `hint_expanded()` 的缓存键。现有[结算徽章:2242](../../godot/scenes/star-chart-puzzle/chart_board.gd#L2242) 可见时同步准备下一幅图，[缓存键:695](../../godot/scenes/star-chart-puzzle/chart_board.gd#L695) 只判断重播恢复 | 保留原断言。后续核对徽章首帧要求，实测同步解码耗时，再决定调整缓存或测试 |
| [signal_performance:1075](../../godot/export/wechat/tests/signal_performance_test.gd#L1075)、[同文件:1350](../../godot/export/wechat/tests/signal_performance_test.gd#L1350) | 均退出 1。测试要求旧图层连续排列、旧抽屉触发头部缓存重绘。当前已加入[提示图层:348](../../godot/scenes/star-letter-weaving/signal_board.gd#L348)，[入口:2531](../../godot/scenes/star-letter-weaving/signal_board.gd#L2531) 使用手型 | 未改旧性能断言。测试还在[未挂入场景树的实例:415](../../godot/export/wechat/tests/signal_performance_test.gd#L415) 上执行几何探测。将回执定时器延后到棋盘就绪才创建。用 `--verbose` 复核，基线到最终版的残留 Timer 从 2 个降至 1 个，ObjectDB 退出计数从 71 降至 70。仍有 4 个资源及 RID 残留，未证明运行中持续增长 |
| [星图结算绘制:565](../../godot/scenes/star-chart-puzzle/chart_board_paint.gd#L565) | `four_station_completion` 两版都通过行为断言并退出 0，但都在星图结算绘制时记录 2 次 `rp_texture` 为空 | 单列渲染问题，未在本批改动结算资源生命周期 |

**星图退出诊断**　`chart_board` 完整通过的一次运行在退出时报告 9 个 ObjectDB 实例和 3 个资源仍在使用。额外使用 `--fixed-fps 60 --verbose` 时，新旧版都在 320×568 冷启动超时，后续测试访问了空节点，这两次诊断未通过。去掉固定帧率后以 `--verbose` 对照，两版均通过三种尺寸和 30 关，各残留 3 个 RefCounted 实例，未复现 3 个资源仍在使用的报错。退出残留仍需跟踪。

部分无头测试还报告 macOS 系统证书读取错误及退出时的 ObjectDB 警告。`frame_activity`、`home_journey_boot`、`ch1_durability` 新旧版本的退出残留分别为 3、5、5 个实例。注入坏档、拒写和失权的用例会主动触发保护警告。上述结果不能证明运行时零泄漏。

[产品宪章](../game-design/product/brainstorm/product-manifesto.md#L384) 要求求助自愿、操作由玩家完成、辅助记录可信。保留先验证、再写入、最后演示的顺序，拒写不会自动发放，重进不会自行拉起广告。星图恢复分支会持续暂停无法证明的新额度，包括可能确实剩余的次数。此限制随分支保存，重开不会自动解除。

未做微信实机、移动端功耗、首包耗时或新构建体积测量。第 1A、1B、2C、4B 及第 5–7 批未实施。尤其是星图、编队和立交的零字节外部文件保护仍待 2C，蒸汽图继续保留。

## 六、性能测试与资源生命周期复验 · 2026-12-12

**第五节未通过的两套性能测试均已修复并通过。** 星图返航写入失败后保留原画供重试。星讯与星图丢弃尚未入树的棋盘时不再留下手型节点。43 个无头测试入口和 8 组原生图形检查的最终日志中，均未发现 ObjectDB、RID 泄漏或退出时仍占用资源的报错。

### 复现、修复与验证

| 范围 | 定位和处理 | 复验证据 |
| --- | --- | --- |
| 星讯手型与缓存 | [星讯棋盘:258](../../godot/scenes/star-letter-weaving/signal_board.gd#L258) 和 [星图棋盘:194](../../godot/scenes/star-chart-puzzle/chart_board.gd#L194) 将手型、灯层、分页计时器推迟到节点就绪时创建。原来的几何测试会直接释放尚未入树的棋盘，三个节点没有父节点代为释放。 | [星讯:415](../../godot/export/wechat/tests/signal_performance_test.gd#L415) 与 [星图:77](../../godot/export/wechat/tests/chart_performance_test.gd#L77) 分别检查释放前后的孤立节点数。星讯性能测试从 **70 个 ObjectDB 实例、4 个资源和多类 RID 残留降至 0**。 |
| 星讯旧断言 | [绘制顺序:1072](../../godot/export/wechat/tests/signal_performance_test.gd#L1072) 纳入灯层和手型，仍逐层验证索引。[S02 夹具:1344](../../godot/export/wechat/tests/signal_performance_test.gd#L1344) 使用独立临时存档，确认实际授权和首帧展示后检查缓存。 | 手型继续播放时，头部缓存序号、绘制边界和视口尺寸均不变。拖拽与重复布局夹具在 [signal_board_test:66](../../godot/tests/signal_board_test.gd#L66) 和 [同文件:132](../../godot/tests/signal_board_test.gd#L132) 固定左上锚点后再设尺寸。 |
| 星图返航重试 | [棋盘退出:2110](../../godot/scenes/star-chart-puzzle/chart_board.gd#L2110) 将返航签收交给 [Boot:1060](../../godot/app/boot.gd#L1060)。签收失败继续使用当前原画，成功返航才释放。继续下一关仍可接收预加载的图。 | [四站结算:76](../../godot/tests/four_station_completion_test.gd#L76) 在两种屏幕上覆盖 J01、J29、J30，验证拒写重试前后原画为同一对象。基线有 2 次 `rp_texture` 为空，复验为 0。 |
| 星图预览与缓存 | [结算预热:2245](../../godot/scenes/star-chart-puzzle/chart_board.gd#L2245) 让首帧先绘制，再在主线程加载下一幅。预热时保持微信帧请求，[主按钮:790](../../godot/scenes/star-chart-puzzle/chart_board.gd#L790) 等下一幅画的真实缩略图就绪后显现，仍可快速继续。隐藏或换关取消过期任务，[从画册返回结算页:2321](../../godot/scenes/star-chart-puzzle/chart_board.gd#L2321) 恢复当前图和下一幅。 | [预热和交接:92](../../godot/export/wechat/tests/chart_performance_test.gd#L92) 检查取消、恢复、复用与释放。[J07 结算:80](../../godot/tests/chart_result_actions_test.gd#L80) 用只读接口验证 J08 真实预览。[目标栏:307](../../godot/export/wechat/tests/chart_performance_test.gd#L307) 验证普通落子、回上局进度和手型反馈的缓存序号，替代源码字符串匹配。[双尺寸重绘:876](../../godot/export/wechat/tests/chart_performance_test.gd#L876) 验证遮盖恢复后结算页像素逐字节一致。 |
| 启动与退出 | 单独在线程中加载设置场景可复现 5 个引用计数为 0 的对象。连续加载 10 次仍为 5 个。[启动加载:260](../../godot/app/boot.gd#L260) 在其他请求已发出时由主线程先加载设置脚本，场景和字体仍走原有后台任务。请求结束即放开临时引用。 | [重试:130](../../godot/tests/boot_test.gd#L130) 验证面板可用且临时引用已释放。`frame_activity`、`home_journey_boot`、`ch1_durability` 的 ObjectDB 告警实例数由 3、5、5 降为 0、0、0。星图与星讯全流程也未再出现该告警。 |
| 短测试音频收尾 | 大厅音乐仍在混音器中时结束进程，短测试会报告 MP3 和播放对象残留。[测试收尾:6](../../godot/tests/audio_test_support.gd#L6) 用弱引用追踪播放对象，释放父节点后等待实际释放，超过 2 秒判失败。 | `boot`、`settings`、`home_settings_layout` 均通过。星图纯渲染夹具单独在画册检查期间静音 SFX，结束后恢复。正式游戏的音频播放与偏好逻辑未改。 |

### 性能对照与边界

在同一台 Mac 上使用 Godot 4.7.2 无头模式交替启动独立进程，各方案 6 次。临时探针开启减少动态效果，从调用 `load("res://app/boot.tscn")` 到进入 Home 计时。中位数分别为原流程 **301.6 ms**、入口直接预载设置脚本 **317.4 ms**、本次采用的加载期间准备脚本 **303.6 ms**。选用后者避免将全部开销前移。约 2 ms 的样本差异不足以认定有稳定性能变化。

本次移除了结算入口同步解码下一幅画的操作，修复了返航失败时原画提前释放的问题。延后的高清图解码与极快点击继续时的兜底仍在主线程上。退出日志只覆盖本次场景和运行时长，不能推断长期内存曲线、微信真机帧耗或首包耗时。未改资源主源、生成资产、关卡、存档格式及提示额度规则，未执行资源同步或调整分包。

### 验收记录

- 所有 Godot 运行使用隔离工程、独立用户目录和临时存档。执行 `"$GODOT_BIN" --headless --path godot --import`，再以 `--headless --verbose --path godot --script res://…` 运行第五节列出的 35 个入口和另外 8 个入口。额外范围为 `boot`、`settings`、`home_settings_layout`、`chart_album_route`、`chart_result_actions`、`chart_shader_budget`、`chart_tray` 和 `signal_handoff`。均退出 0，星图 30 关全流程用时 150.2 秒。
- 以 `--rendering-method gl_compatibility --audio-driver Dummy` 分别运行星讯和星图性能脚本的 `--cache-only`、`--render-only`，以及两站的手型测试、星图结算动作和四站结算，8 组均通过。星图画册灯效样本记录 7 次绘制调用，静态框和页面各重绘 0 次。截图保存在临时目录。
- `python3 godot/tools/check_contracts.py --assets`、`node godot/tools/import_staging_levels.mjs --slice full --check`、`node godot/tests/staging_contract.mjs`、`node godot/tests/convoy_parity.mjs` 均通过。编队覆盖 60 关、319 个场景及 26 个停靠场景。微信宿主、提示渠道、分包、所有权和音频导出相关 Node 测试 55 项通过，0 跳过。
- [宪章第四节](../game-design/product/brainstorm/product-manifesto.md#L194) 要求视觉反馈对应真实操作，[第五节](../game-design/product/brainstorm/product-manifesto.md#L266) 强调完成经历与纪念物一致。实查 320×568、390×844 手型与结算画面，确认主按钮带真实下一幅图，返航失败仍可看原画。星讯 S01 在 320×568、底部安全区 34 的采样帧中，手型短暂遮住部分拖动说明。保留现有布局，未作视觉改版。
- macOS 无头运行仍记录系统证书读取错误。坏档与拒写用例会主动产生配置解析错误或保护警告。沿用正常时钟验证，未将上轮固定帧率诊断计为通过，未做微信真机或长时压力测试。

## 七、第二阶段后续验收 · 2026-12-12

**已落地 2C、1A、4B、5A、大厅扫描分片、6A 和 7A。** 5B 的对局释放、5C 的降分辨率、6B 的微信再压缩均保留现状。两项需要继续跟踪的风险是微信严格检查失败和星讯 S02 重播后视野偏移。

基线取本轮开始时的工作区副本，含当时未提交的内容。使用 Godot 4.7.2、macOS、GL Compatibility，测试工程、用户目录、存档、导出和采图相互隔离。图形测试使用 Dummy 音频。未改产品宪章、原画、旧档字段、关卡身份和提示额度，未写真实存档或发布产物。

### 7.1 已实施的保护与清理

| 批次 | 本轮改动 | 验收 |
| --- | --- | --- |
| 2C | [星图](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L680)、[编队](../../godot/scenes/starport-convoy/convoy_attempt.gd#L767)、[立交](../../godot/scenes/bridge-workshop/bridge_attempt.gd#L680) 分别记录文件是否存在及已验证的原字节。切换恢复路径重新识别归属，成功回读后更新 | [新增三站用例](../../godot/tests/ch1_durability_test.gd#L174) 改前能复现，改后主档与首个恢复路径被外部新建空文件时均拒写，保留 0 字节原件。新会话可在下一恢复路径连续存两次并重开 |
| 1A | 清理 3.1 的编队两字段、立交两个演出函数及其专用状态、船舱同步预热包装 | 复查脚本、场景、资源和构建替换后无调用残留。保留编队求解、船舱分片预热。立交两套测试用已有音频辅助方法等待混音器释放播放对象 |
| 7A | [星讯采图](../../godot/tests/capture_signal.gd#L64)、[星图采图](../../godot/tests/capture_chart.gd#L206)、[微信 QA](../../godot/export/wechat/tests/qa_flow.gd#L210) 改用真实提灯触控。移除隐藏的 `NextHint`、`HintAction` 和相应旧抽屉绘制，保留免费教学、短提示、手型、旧档迁移 | 新授权与重播合计只扣一次。验证触摸中断、星图跨页只改变展示、星讯撤销后重播、受保护末步不扣费。采图在两次缓存休眠检查之间实际绘制，另检查暖纸像素，避免只存下背景和手型 |
| 7A | [星讯短消息](../../godot/scenes/star-letter-weaving/signal_board.gd#L2515) 共用可重启的 0.8 秒单次定时器，换关和持久错误接管时停表。标题缓存键纳入实际文案 | [同文案连发、换关与释放](../../godot/tests/signal_board_test.gd#L190) 通过。[星图自然时钟](../../godot/tests/chart_result_actions_test.gd#L86) 在正常揭示后停止，再等待 4.5 秒，箭头和扫光保持静止。未恢复常驻装饰动画 |

### 7.2 星讯热路径与大厅生命周期

**4B · 星讯**　[回弹和旋转](../../godot/scenes/star-letter-weaving/signal_board.gd#L1102) 的中间帧只更新交互和必要的托盘几何，最后一帧恢复完整命中与绘制。[提示状态](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L700) 同次返回正式目录校验结果，不跨对局缓存。保留同 ID 不同题面拒绝测试。

在隔离副本给函数和缓存更新序号加计数。S01、390×844、1 倍屏，固定输入序列，每步推进 1/60 秒。表内为各段累计调用次数，无法换算为真机 FPS。

| 采样动作 | 整页刷新，前 → 后 | 目录校验，前 → 后 | 缓存重绘，前 → 后 |
| --- | ---: | ---: | ---: |
| 拖动 12 步 | 3 → 3 | 6 → 3 | 1 → 1 |
| 贴边平移 24 步 | 0 → 0 | 0 → 0 | 0 → 0 |
| 松手 | 1 → 1 | 2 → 1 | 1 → 1 |
| 回弹 12 步 | 11 → 1 | 22 → 1 | 1 → 1 |
| 托盘旋转 12 步 | 11 → 1 | 22 → 1 | 2 → 2 |
| 译读切换 | 1 → 1 | 2 → 1 | 5 → 5 |

**5A · 低动态大厅**　[大厅场景](../../godot/scenes/home/home.tscn) 移除完整动效的静态绑定。[原生设置切换](../../godot/app/boot.gd#L1884) 按偏好双向替换动效，继承时钟并恢复暂停条件。微信预处理移除已无目标的替换。低动态冷入大厅时，完整动效关联的缓存纹理从 20 张降为 10 张，纹理占用 127,543,289 → 120,174,938 B，减少 7,368,351 B。切回低动态后旧场景解除缓存。320×568、390×844 普通及低动态四组首帧逐像素一致。单次冷进程从 Boot 实例化到画出大厅，普通档 1.204 → 1.129 秒，低动态 0.201 → 0.223 秒。样本不足以证明启动加速，未独立测首个可交互帧。

**5B · 大厅整站扫描**　[扫描逻辑](../../godot/app/home_journey.gd#L110) 复用同一套逐关读取，保留同步入口和单关精确合并。[Boot](../../godot/app/boot.gd#L2069) 在关与关之间检查 4 毫秒时间片。离开大厅、进入后台暂停，新的已验证保存或更新的扫描使旧任务失效。只有整站结果发布后才清除多关重扫标志。[回归](../../godot/tests/home_journey_slice_test.gd#L123) 曾复现连改两关、返航中再进站只改第二关时遗漏第一关，修正后通过。

三次隔离测量，18 份分片结果均与同步摘要一致。改前为同步调用总耗时，改后为每次扫描中最长的连续工作段。分片让出渲染机会，不能据此推断总扫描时间缩短。

| 夹具 | 改前同步耗时（毫秒） | 改后最长工作段（毫秒） |
| --- | ---: | ---: |
| 船舱满档 30 关 | 1.83–1.95 | 2.27–2.31 |
| 星图满档 30 关 | 32.33–32.74 | 4.57–12.55 |
| 编队满档 60 关 | 258.37–278.63 | 8.06–8.17 |
| 星讯满档 30 关 | 283.70–284.68 | 13.17–13.30 |
| 编队长历史，每关 200 条 | 527.18–576.88 | 17.27–17.71 |
| 编队坏档 | 72.05–77.12 | 4.84–5.43 |

单关读取和验证保持原子性，极端历史单段仍超 16.7 毫秒。原生进站仍会同步补齐对局。编队打开 60 个对局，空档、满档、长历史、坏档分别约占 1.01、7.54、75.97、1.01 MB。长历史离站后仍持有 60 个对象。仅凭 `save_ok` 不能排除待签收、待领或重试，本轮保留现有驻留策略。

### 7.3 缓存与包体的实测取舍

**5C · 保留原分辨率**　390×844 下以星讯 S01 五层、星图 J07 七层实际 SubViewport 尺寸求和，重复同一状态刷新两次，缓存更新序号未增加。六组原分辨率改造前后 RGB 像素一致。

| 棋盘 | 1 倍像素 | 2 倍像素 | 3 倍像素 | 临时将单层限制到 2 倍后的 3 倍屏合计 |
| --- | ---: | ---: | ---: | ---: |
| 星讯 | 556,174 | 2,224,696 | 5,005,566 | 3,563,516，外框与文字混合层出现模糊 |
| 星图 | 369,895 | 1,365,227 | 3,067,605 | 2,932,779，仅省约 4.4%，提灯细节有变化 |

[微信预处理工程的原生 GL 检查](../../godot/export/wechat/tests/station_memory_test.gd#L100) 完整跑两轮编队、星图、星讯进出站，返航纹理从初始 39,419,523 B 到两轮末均为 39,554,687 B，在原有 4 MiB 容差内。另用临时副本专测星图 J01–J04 六轮。新旧版本返航均为 101 节点、1,954 对象，纹理稳定，渲染缓冲区到第 3 轮才稳定。新版本第 3–6 轮缓冲区 38,043,780 B、总显存计数 77,598,467 B。此结果不代表长时运行或实体微信的内存上限。

**6A · Web**　[导出临时目录](../../godot/export/web/build.mjs#L103) 将暖纸、信封徽章、夜空背面三张 JPG 按已有 0.82 质量导入，保留 615×615 尺寸，关闭这三张的 mipmap。源图不动。[完整构建用例](../../godot/export/wechat/tests/cold-build.test.mjs#L286) 从实际 PCK 解码核验。三图导入负载 1,641,496 → 78,274 B，同代码对照 PCK 15,979,452 → 14,416,220 B，节省 **1,563,232 B（9.78%）**，其余 219 张纹理逐字节一致。全部代码集成后的 PCK 为 14,409,084 B。双屏开局、译读、来信和实际壁纸未见明显轮廓或渐变异常，原尺寸细颗粒有轻微变化。Chromium 本地三次新上下文引擎遮罩消失中位数 763 → 752 毫秒，首轮存在缓存偏差。

**6B · 微信**　同轮基线包 28,412,100 B，集成包 `03b573d1c733` 为 **28,405,316 B**，距离 30,000,000 B 上限还有 1,594,684 B。主包 454,287 B，runtime 7,101,547 B，core 5,237,651 B，星图 6,274,049 B，船舱局内 5,345,717 B。星图与船舱五图小样从 0.84 降到 0.80 可省 110,916 B，透明通道一致，细节有损，生产仍用原参数。Chromium 预读全部分包并模拟延迟，集成版 320 / 390 首屏各一次为 1,015 / 1,076 毫秒，不可外推到真机下载。

### 7.4 验证记录与未通过项

- `node godot/tools/sync_assets.mjs` 生成 273 项。隔离预演与工作区结果一致，只有 `assets/manifest.json` 中编队脚本来源摘要变化，无运行图、关卡内容、孤立导入文件增删。`python3 godot/tools/check_contracts.py --assets`、`node godot/tools/import_staging_levels.mjs --slice full --check`、`node godot/tests/staging_contract.mjs` 均通过。
- 隔离工程执行 `"$GODOT_BIN" --headless --path godot --import` 及 `--script res://tests/<模块>_test.gd`，微信专项用 `res://export/wechat/tests/`。本轮按影响面分批验证，共 45 个不同无头入口通过。大厅取消保护最后调整后重跑大厅、设置、返航、四站全关及扫描测试。编队 `node godot/tests/convoy_parity.mjs` 通过 60 关、319 个场景和 26 个停靠场景。macOS 沙盒内有系统证书读取告警。隔离工程在沙盒外复跑导入，退出 0 且无错误或警告。坏档、拒写夹具有预期错误和警告。最终原生通过日志未见脚本错误、ObjectDB 或 RID 泄漏。
- `--rendering-method gl_compatibility --audio-driver Dummy` 下跑两站性能脚本的 `--cache-only` 和 `--render-only`、两站手型、星图结算及两套采图脚本。星讯 320 / 390 / 430 共 132 张，星图 320 / 390 各 110 张，保存在临时目录。另跑预处理工程的 `station_memory` 和 `station_recovery`，覆盖加载失败恢复。早期图形测试发生手型断言失败和进站超时，隔离前台重跑通过。额外六轮混合站点诊断中途超时，追踪时观察到窗口失焦，未将该次计为通过。
- Node 宿主与提示等 55 项、最终实包分包归属与启动等 48 项、`COLD_BUILD_FULL=1` 完整冷热导出 2 项均通过，套件有交集，不累加。正式 Web / 微信包只在隔离目录构建。产品验收沿用[宪章第四节](../game-design/product/brainstorm/product-manifesto.md#L171)的可读反馈和[第五节](../game-design/product/brainstorm/product-manifesto.md#L266)的进度与纪念物一致性，分开记录实际操作、读信壁纸与冷恢复。

**微信严格端到端检查未通过。** 原基线 QA 自定义场景树中主场景为空，补等待后基线在静止地图快照停住 240 秒。快照定时器与停帧的关系仍需定位。[QA 脚本](../../godot/export/wechat/tests/qa_flow.gd#L20) 已等待主场景、分片摘要及[星讯异步跨关](../../godot/export/wechat/tests/qa_flow.gd#L557)。最终 390 宽 Chromium 模拟以 `WECHAT_BENCH_BASELINE=1` 持续供帧，五站均完成，三站签收拒写重试通过，冷启动五站各通 1 关、下一关为 2、待签收为 0，船舱续玩第 2 关。没有 `qa_failed`，但 [web-flow.cjs 的错误断言](../../godot/export/wechat/tests/web-flow.cjs#L264) 退出 1。未屏蔽错误，未完成默认供帧下的全流程、微信真机及长时压力验证。

### 7.5 上轮发现的三项问题 · 本轮结果见第八节

1. **先排查微信模拟运行时错误。** 37 组 `get_entropy / mbedtls_ctr_drbg_seed error -52`，从[宿主随机源准备](../../godot/export/wechat/host/game.js#L117)与引擎接收路径区分宿主模拟和真实设备。9 次 GLES3 属性缓冲区越界，优先核对[立交拖尾颜色更新](../../godot/scenes/bridge-workshop/bridge_ceremony.gd#L639)的写入长度与实际格式。两处均为排查入口，根因待证。另有 3 条注入拒写警告与旧文案不匹配，按故障注入事件核对后再改测试。保留严格错误断言并复验默认调度。
2. **修复星讯 S02 托盘旋转提示把纸面推走。** [目标取景](../../godot/scenes/star-letter-weaving/signal_board.gd#L1691) 把托盘 F 卡也当成纸面目标。390×844 首次提示后相机纵坐标从 0 变为 12.37，重播后变为 24.75，已放纸卡离开视野，存档相机与额度仍正确。改前副本与当前三个尺寸共 12 组截图逐像素一致，确认是既有问题。建议仅对纸面上的旋转目标平移，补托盘旋转、纸面旋转、连续重播和跨页回归。
3. **再测原生进站和极端历史。** 优先验证长历史单关读取与可安全释放的对局边界。1B 蒸汽图合并、7B / 7C 结构拆分、隐藏立交帧循环和可选模板配置继续延后。

## 八、三项新增问题的修复与验收 · 2026-12-12

### 8.1 微信运行错误和静态页等待

| 复现与根因 | 修复和验收 |
| --- | --- |
| 宿主预取的 4,096 B 安全随机数只消耗、不补充。旧包五站流程出现 37 组 `get_entropy` / `-52`。 | [随机源适配](../../godot/export/wechat-smoke/host/entropy.js#L5) 保留原生 Web Crypto 优先。微信异步接口预取 64 KiB，用到半池时仅发一个补充请求。已读字节清零，耗尽时明确失败，不用伪随机数兜底。[构建标识](../../godot/export/wechat/build.mjs#L136) 纳入随机源和引擎工厂脚本。 |
| 立交拖尾 95 个顶点的颜色区共 380 B。原来写入 1,520 B 浮点颜色，GL 拒绝更新，旧版透明度保持在 0.3608。 | [拖尾网格](../../godot/scenes/bridge-workshop/bridge_ceremony.gd#L600) 只在首建时写索引，后续按 RGBA8 更新。原生 GL 读取同一采样点得到 0.3608 → 0，RGB 不变。[三种车辆测试](../../godot/tests/bridge_motion_test.gd#L23) 检查网格复用和淡出，无头渲染只验证结构，颜色回读由真实 GL 验证。 |
| 静态页停帧后，依赖引擎帧推进的 QA 快照计时器无法唤醒自身。星讯 3 条故障注入警告又与原先的文案不符。 | [仅验收包](../../godot/export/wechat/host/game.js#L92) 提供一次性计时唤醒，[脚本](../../godot/export/wechat/tests/qa_flow.gd#L11) 等待下一帧时主动请求。生产包仍可空闲停帧。[警告匹配](../../godot/export/wechat/tests/qa-warnings.cjs#L9) 要求指定文件发生对应注入拒写，只接受精确文案和紧邻栈。核对 3 次匹配、无遗留，并[拒绝随机源失败和其余错误](../../godot/export/wechat/tests/web-flow.cjs#L267)。 |

**分开验证根因。** 仅合入宿主和 QA 修复、保留旧玩法脚本，390 宽已能按默认调度走完五站和冷恢复，随机源错误归零。旧立交仍触发 2 次属性越界，严格检查按预期退出 1。再合入拖尾修复，原生两种尺寸的立交采图从每次 6 条越界降到 0。

### 8.2 星讯托盘旋转与重播

[取景逻辑](../../godot/scenes/star-letter-weaving/signal_board.gd#L1691) 先检查旋转目标是否已经放上纸面。托盘里的卡仍按原逻辑切页、选中和显示旋钮，纸面相机不动。已摆放的卡保留取景。提示次数、持久化和真实旋转规则未改。

- [提灯交互回归](../../godot/tests/signal_gesture_board_test.gd#L142) 覆盖 320 / 390 宽各配底部安全区 0 / 34。S02 首次提示加两次重播只扣一次，第一次真实点击能打断并旋转。S03 跨页找到 I，重播不移纸。S28 只验纸面旋转取景，不越过收尾保护发放提示。修前 16 条取景断言失败，修后无头和 GL 都通过。
- [实采](../../godot/tests/capture_signal.gd) 覆盖 320×568、390×844、430×932，共 132 张临时图。390 宽首次提示和重播相机纵坐标从原来的 12.37 / 24.75 变为 0 / 0，另两档也保持 0。三个尺寸的纸面内部区域在常态、提示、重播之间 RGB 逐像素一致。双屏看图确认 A、C、D 仍在纸面，手型对准 F 的旋钮。

### 8.3 编队长历史与对局释放

[存档验证](../../godot/scenes/starport-convoy/convoy_attempt.gd#L963) 保留历史首尾、动作、来源轨道和结果一致性检查。普通笔画复用 [apply_stroke](../../godot/scenes/starport-convoy/convoy_model.gd#L90) 已有的来源校验，重开分支仍单独验轨道。[原生进站](../../godot/app/boot.gd#L452) 复用按关分帧读取，沿用转场输入锁，载入时暂停大厅扫描。测试还复现切后台后对已结束 Tween 调用播放，已在[暂停恢复](../../godot/app/boot.gd#L2099)跳过失效对象。

[离站](../../godot/app/boot.gd#L604) 先处理大厅进度和棋盘重试标记，再按约 4 ms 预算[逐关清理](../../godot/app/boot.gd#L727)。原生先显示大厅，微信在返航遮罩撤下前完成。暂停或失焦时等待，再次进站使旧清理失效。快速切站可能暂留部分对象，下次离开编队再核对。[可释放条件](../../godot/scenes/starport-convoy/convoy_attempt.gd#L1096) 同时要求主档字节未变、当前记录等于确认值。无主档、坏档恢复、失权、拒写、失败演示、待签收、等待回执、已获待领、已有授权和棋盘重试继续保留。

**单关对照。** 同机 Godot 4.7.2 无头模式，隔离夹具每关交替执行首笔和重开 100 轮，合计 60 关各 200 条历史。按旧、新、新、旧启动 4 个进程，各跑 3 轮。每版 360 次独立开档，60 关累计用时中位数 498.40 → 480.22 ms。最重 C43 中位数 17.49 → 15.41 ms，新版仍有一次 C50 为 21.57 ms。4 ms 是检查是否让出下一帧的预算，单关验证仍完整执行。

**原生进站和返航。** 在构建和其他回归退出后，新旧版本各运行 3 个独立进程，每个进程连续进出两次。先预热地图资源，关闭大厅扫描，开启减少动态效果。用相同长历史夹具测从请求到可操作的时间、调用及相邻帧间隔的最大值，表中均为三轮中位数。

| 60 关各 200 条历史 | 改前 | 改后 |
| --- | ---: | ---: |
| 首次进站总耗时 | 543.12 ms | 537.75 ms |
| 首次进站最长连续等待 | 543.12 ms | 30.17 ms |
| 同一进程第二次进站总耗时 | 28.71 ms | 529.83 ms |
| 首次返航清理完成后仍持有的对局 | 60 | 0 |
| 首次返航后相对进站前的 Godot 静态内存增量 | 76.03 MB | 0.80 MB |

**取舍。** 首次进站的长停顿已拆开，进站时仍需容纳全部对局。首次返航同步部分中位数 0.025 ms，随后 6–7 帧完成释放，三轮中最长帧间隔 8.91 ms。复测 C43 弱引用已消失，再进站会重新校验 60 档，极端样本多等约 0.50 秒。普通满档二次进站也从 29.45 增至 337.56 ms。空档和坏档均保留 60 个对象。以上为本机无头进程的静态分配与时间间隔，未测出设备帧率或进程常驻内存上限。后续若要降低重进延迟，优先单测地图构造、已确认进度读取与单关打开的成本，继续保留坏档和授权校验。

### 8.4 联合验收与未通过项

- **微信严格验收通过。** 正式包 `dac7b2a74f5f` 与 QA 包 `3797a1bce15b` 均按默认调度导出，`baseline=false`。用 `QA=1 TEST_PACKAGE=<隔离 QA 包> node godot/export/wechat/tests/web-flow.cjs <320|390>` 在 Chromium 逐尺寸运行，均退出 0、`errors=[]`。每屏五站、9 次注入拒写、3 站签收重试和冷恢复通过。320 / 390 宽全流程各 44.240 / 45.715 秒，重新启动后恢复各 1.581 / 1.592 秒。五站各通 1 关，下一关为 2，待签收为 0，船舱续玩第 2 关。每屏只记录预期的 3 条警告及对应栈。未在正式包引入持续供帧。
- **构建与包体。** 正式包 28,409,406 B，主包 456,025 B，距 30,000,000 B 仍余 1,590,594 B。宿主、随机源、警告和分包等 Node 回归 71/71。上一候选版 `COLD_BUILD_FULL=1` 冷热导出对照 2/2，均无跳过。最终版补了离站前记录重试关号的 7 行保护，重跑正式和 QA 导出、Node、双屏和原生相关回归，未重复整套冷热对照。微信预处理工程在原生 GL 下通过 `station_memory` 和 `station_recovery`。两轮末返航纹理均为 39,554,687 B，视频内存计数仍有波动。
- **原生回归。** 使用独立工程、隔离用户目录和临时文件。Godot 4.7.2 执行 `--headless --path godot --import` 和受影响的 `--script res://…_test.gd`，分批共 33 个不同无头入口通过，含 Node 驱动的停靠测试。重点包括[编队生命周期](../../godot/tests/convoy_lifecycle_test.gd#L28)、历史首尾伪造、加载与释放中途暂停、同站及跨站重进、弱引用、旧档升级、拒写、坏档原字节、待签收和手型额度。误将 `convoy_stop_test.gd` 无参数单独启动时解析失败，终止该子进程后通过 `node godot/tests/convoy_parity.mjs` 按协议提供输入，60 关、319 个对照场景及 26 个停靠场景通过。沙盒内有 macOS 证书读取告警，隔离工程在沙盒外复跑导入无错误。拒写与坏档用例保留预期警告。
- **资源。** `node godot/tools/sync_assets.mjs` 生成 273 项，隔离预演仅变更编队脚本来源摘要，运行图、音频、关卡与导入元数据没有增删。`python3 godot/tools/check_contracts.py --assets`、`node godot/tools/import_staging_levels.mjs --slice full --check`、`node godot/tests/staging_contract.mjs` 均通过。实采源码 SHA-256 前 12 位为星讯棋盘 `5020765165c2`、立交演出 `e01d20a19944`，最终壳层 `b1dad031cc56`、编队存档 `46e88bc0d0d9`。
- **上轮实采失败，第 8 批已修复，见 9.1。** 原生 [capture_bridge.gd 的 2 倍视口](../../godot/tests/capture_bridge.gd#L51) 在 390×844 通过，320×568 退出 1。[返回和设置](../../godot/scenes/bridge-workshop/bridge_board.gd#L240) 在该组合按[共享缩放](../../godot/shared/route_nav_keys.gd#L13)得到约 36.1 个逻辑像素，低于 [44 px 断言](../../godot/tests/capture_bridge.gd#L422)。改前改后 268 行失败记录逐行相同，涉及 2 个按钮。仅在临时副本切到 1 倍采样，两尺寸均通过。未放宽断言或修改公共控件。建议另批核对高像素密度下的逻辑触区与相邻按钮间距。
- **产品边界。** 依照[产品宪章](../game-design/product/brainstorm/product-manifesto.md#L171)保留可读的因果反馈、提示自主选择和免费恢复。实采核对纸面与旋钮、立交演出，自动化检查提示不重复扣次、存档与结果身份不变。实体微信的随机接口、触控、帧耗和长时内存压力仍待验证。未上传或发布。

## 九、第 8、9 批验收 · 2026-12-12

### 9.1 第 8 批 · 立交导航和模板路径

**立交小屏热区通过。** 在 320×568 的 2 倍视口中，原有导航随画布缩放到约 36.1 个逻辑像素。[立交布局](../../godot/scenes/bridge-workshop/bridge_board.gd#L236)用一个逻辑像素作为导航缩放下限，让中心至少离安全区顶边半个热区。继续由[共用导航控件](../../godot/shared/route_nav_keys.gd#L13)处理胶囊。其他四站、场景树、按钮资源和原有 44 px 要求均保持不变。

- [密度回归](../../godot/tests/bridge_completion_test.gd#L58)覆盖 320×568、390×844、430×932，各用 1、2、3 倍采样，顶部留 0 或 100 px，底部留 34 px。旧版在新检查中失败 17 条，现已全部通过。320 和 390 宽另用临时探针点按两个按钮边缘和中缝。普通布局的图标均为 37×37，触区 44×44，中心距 50，间隔 6 个逻辑像素，两个按钮各响应一次，中缝无响应。
- 原生 GL 按 [capture_bridge.gd](../../godot/tests/capture_bridge.gd#L41) 的 2 倍视口实采，每档 64 张。320 宽的 **268 条失败记录降至 0**，390、430 宽也通过。对照 B07 画面并逐像素比较双屏各 64 张，320 宽变化限于左上导航区域，390 宽像素一致。与[产品宪章](../game-design/product/brainstorm/product-manifesto.md#L171)相关的要求是操作可辨、失误可恢复。未改盘面、规则、额度和签收流程。图片仅留在临时目录。

**导出路径可配置。** [Web 构建](../../godot/export/web/build.mjs#L12)优先读 `WEB_TEMPLATE`，缺省使用当前用户的 macOS Godot 4.7.2 单线程模板。找不到文件或传入目录会在创建输出前报错。[使用说明](../../godot/README.md#L47)列出两个模板参数、输出根目录及微信默认子目录 `project/`。正式包验证默认目录，QA 包验证 `WECHAT_GAME_DIR=wechat`。冷热对照使用固定的默认子目录，清除调用者的目录覆盖。

- `node --test godot/export/web/template.test.mjs` 通过 5/5，含带空格的相对路径、缺失和错误类型。在隔离用户目录放入真实默认模板，取消环境变量覆盖后，`node godot/export/web/build.mjs` 实际导出成功。
- 两批合并后执行 `COLD_BUILD_FULL=1 node --test godot/export/wechat/tests/cold-build.test.mjs`，Web 和微信冷热对照 2/2 通过，无跳过。外层另设 `WECHAT_GAME_DIR=alt-name` 验证隔离。导出和宿主模拟单独记录，原生客户端以 Godot 实景和原生回归验收。

### 9.2 第 9 批 · 编队重进与对局释放

**只复用地图进度。** [离站释放](../../godot/app/boot.gd#L772)继续执行 [can_release](../../godot/scenes/starport-convoy/convoy_attempt.gd#L1096)。安全释放后，每关仅保留路径、已核验原字节的 SHA-256、是否通关和是否开始。不会在校验后再读一次文件生成摘要。空档、坏档、写失败、未签收、待领或授权未完结的对局仍按原条件保留。摘要只在进程内使用，存档格式和恢复策略未变。

- [重进地图](../../godot/app/boot.gd#L694)核对同一路径和当前文件摘要，缺失、零字节、内容或路径变化时走原有完整读档。原生与微信分片入口将已校验状态只传给本次建图。
- [选关](../../godot/app/boot.gd#L794)时完整还原已释放的目标对局，并复核前置关卡。若前置通关已失效，地图会重新上锁。临时计数探针在 60 个未变文件上测得，重进读取 60 个摘要、还原 0 局，选关读取 59 个摘要、还原 1 局。一次真实撤销加 100 次进度通知，额外摘要读取和开局次数均为 0。
- [重进回归](../../godot/tests/convoy_reentry_test.gd#L84)覆盖弱引用、重复进出、同长坏档、删除重建、路径切换、选关前外部换档、释放检查刚结束时文件被替换，以及待签收所有权。[生命周期回归](../../godot/tests/convoy_lifecycle_test.gd#L91)继续检查暂停、取消、重进和拒写。

**同机对照。** Godot 4.7.2 无头模式，减弱动效，先预热地图资源。比较本轮前后的 `boot.gd`，SHA-256 前 12 位分别为 `b1dad031cc56` 和 `fcf2fe18262d`。用同一批隔离存档，按旧、新、新、旧、旧、新启动六个独立进程，各版本取三次中位数。每组首进、返航清理、第二次进站、再返航、第三次进站，逐关核对地图状态。第三次长历史样本另打开 C01 并核对 200 条历史。计时用临时探针，前后文件摘要一致。

| 指标 | 本轮改前 | 本轮改后 |
| --- | ---: | ---: |
| 60 关各 200 条历史，首次进入地图 | 535.94 ms | 535.49 ms |
| 同一进程第二次进入地图 | 532.74 ms | **53.92 ms** |
| 第二次进入的最长连续等待 | 30.22 ms | 34.25 ms |
| 第二次到达地图时的活对局数 | 60 | 0 |
| 第二次地图相对预热后的 Godot 静态分配增量 | 83.72 MB | 7.79 MB |
| 首次返航至异步清理结束 | 36.72 ms | 49.78 ms |
| 首次返航清理后静态分配增量 | 0.80 MB | 0.88 MB |
| 第三次到达地图后点开 C01 | 106.35 ms | 121.67 ms |
| 打开 C01 后的活对局数 | 60 | 1 |
| 普通满档第二次进入地图 | 337.75 ms | 40.13 ms |

**取舍。** 长历史重进少等约 479 ms，首进仍需完整校验。首次返航后台清理多约 13 ms，打开 C01 多约 15 ms，地图构建仍有约 34 ms 的连续等待。缺档与坏档样本仍保留 60 局，第二次进站分别为 37.65 和 38.88 ms。静态分配量按十进制 MB 记，未测实体设备的进程常驻内存或帧率。

### 9.3 联合回归和验证边界

- **原生客户端。** 使用临时工程、隔离用户目录和测试存档。执行 `"$GODOT_BIN" --headless --path godot --import` 和 21 个受影响的 `--script res://…_test.gd` 入口，最终均通过。覆盖启动、五站地图和连续下一关、保存失败与签收、编队旧档升级和重播、立交 30 关结算等。另以 `node godot/tests/convoy_parity.mjs` 驱动停靠测试和对照，60 关、319 个场景、566 次编辑、2,598 帧和 26 个停靠场景通过。沙盒内出现 macOS 证书读取告警，独立原生导入与回归未见同类错误。
- **真实 GL。** 在微信预处理工程运行 `station_memory` 与 `station_recovery`，两轮均访问编队、星图、星讯。两轮结束后的纹理读数均为 39,554,687 B，视频内存分别为 67,112,707 和 73,437,203 B。模拟冷启动取消、资源失效、重试和解绑均通过。两轮数据不足以推断长时显存趋势。
- **导出及宿主模拟。** 默认调度正式包 `df477172ac14` 共 28,410,510 B，主包 456,025 B，距项目 30,000,000 B 预算余 1,589,490 B。Node 71/71。冷热导出通过内容对照，生成 ID 和原始包哈希有差异。QA 包 `327dfd986597` 使用 `QA=1 TEST_PACKAGE=<隔离 QA 包> node godot/export/wechat/tests/web-flow.cjs <320|390>`。两屏五站完成，分别用时 44.387 / 45.270 秒，冷恢复 1.620 / 1.674 秒。每屏注入 9 次拒写，恢复后五站下一关均为 2、待签收均为 0，错误为 0。警告仅有预期的 3 条星讯拒写及其调用栈。
- **曾失败与修正。** [启动测试](../../godot/tests/boot_test.gd#L396)原先写死了无参数方法签名，现仍断言使用已加载的关卡数且不复制目录。[显存测试](../../godot/export/wechat/tests/station_memory_test.gd#L92)原先仅改地图显示，选关复核后 C02 被拦截。现用隔离内存对局铺轨、试运行、签收 C01 后进入 C02，未放宽解锁检查。Node 首次执行少复制了星图切图配置，补入原文件后重跑通过。
- **资源与版本。** 临时副本运行 `node godot/tools/sync_assets.mjs` 生成 273 项，与工作区 `godot/assets/` 逐文件一致。`python3 godot/tools/check_contracts.py --assets`、`node godot/tools/import_staging_levels.mjs --slice full --check`、`node godot/tests/staging_contract.mjs` 均通过。立交棋盘 `25fa0003df44`，编队存档脚本 `46e88bc0d0d9`，Web 导出脚本 `430650638a79`。未改真实存档，未上传或发布。

### 9.4 第 9 批结束时的待办及后续进度

| 顺序 | 内容 | 验收重点 |
| --- | --- | --- |
| 10A（原 7B）已完成 | [Boot 转场](../../godot/app/boot.gd#L503)等待、取消和输入恢复，见第十节 | 连点、后台恢复、失败重试、跨站返回和编队分片流程已复验 |
| 10B（原 7C）已完成 | [星讯局部缓存](../../godot/scenes/star-letter-weaving/signal_board_cache.gd#L37)与[跨关交接](../../godot/scenes/star-letter-weaving/signal_level_handoff.gd#L25)分开处理，见第十一节 | 旧回调、重入、提示、视野、存档和返航签收已复验 |
| 11 | 11A 至 11L 的已授权改动见第十二至二十一节。原生和微信分别做真机验收 | 小屏与安全区触控、首进、重进、单关打开、后台恢复、拒写及长时内存。记录设备、版本、帧间隔和多轮返航趋势 |

**可选项**　1B 蒸汽图合并、隐藏立交帧循环继续暂缓。5C 缓存分辨率和 6B 微信再压缩均已实测，保留现有画质。只有真机或包体数据出现新的压力时再评估。

## 十、第 10A 批验收 · 2026-12-12

### 10.1 进站、返航和取消

**已完成原 7B。** 普通进出站与编队分片进站现在共用 [Boot 转场入口](../../godot/app/boot.gd#L503)。每次请求创建一个[原生转场对象](../../godot/app/route_transition.gd#L13)，负责遮罩、切换前准备、暂停和取消。Boot 继续决定去哪一站、何时允许输入和系统返回。普通减弱动效仍同步完成，编队在遮罩下按原预算分片。沿用 `RouteTransition/Shade` 节点，未移动场景、改写关卡、存档格式、奖惩或签收规则。

- **连点与失焦。** 先取得输入控制权，再执行切换。同步回调发出的第二次请求会被拒绝。若在切换瞬间失焦，新建的淡出动画也保持暂停，回到前台后只完成一次。
- **移出场景树。** [Boot 退出](../../godot/app/boot.gd#L1945)先撤销当前请求，再停止 Tween。由于停止 Tween 不会送达正常完成信号，[取消逻辑](../../godot/app/route_transition.gd#L53)同时结束等待。重新挂回时按当前页面恢复输入，旧请求不能打开地图、弹出通知或抢走返回键。
- **资源准备。** 19 处重复的让帧和前台等待合并到[分片检查](../../godot/app/boot.gd#L2326)。微信地图和棋盘共用[分批预读](../../godot/app/boot.gd#L1425)，调用方保留资源到场景接手。原生和微信共用[输入恢复](../../godot/app/boot.gd#L521)。[产品宪章](../game-design/product/brainstorm/product-manifesto.md#L171)要求的操作可预期、失败可恢复，通过连点拦截、关闭提示、原地重试和真实返航流程复核。

### 10.2 复现与回归

1. [新增转场测试](../../godot/tests/route_transition_test.gd#L38)在本轮旧版复现同步重入、离树后仍持有输入锁、重新挂回后旧动画继续进站。首版拆分另暴露了取消后仍持有请求和切换瞬间失焦仍继续淡出，均已修复。弱引用检查覆盖动画中断和编队暂停读档时离树。损坏资源只在内存中替换，恢复原资源后原地重试。
2. [大厅交互测试](../../godot/tests/home_interaction_test.gd#L30)曾在发出编队请求的同一帧检查地图并按返回。新旧版各有 93 条相同失败记录。仅对编队等待转场结束并核验可见地图，保留原触控断言，三尺寸在两版均通过。[音乐退出检查](../../godot/tests/lobby_navigation_test.gd#L71)等待混音器释放播放对象。微信转场测试直接断言全屏锚点实际尺寸，取消了重复赋值产生的告警。
3. 在独立工程和隔离用户目录执行 `"$GODOT_BIN" --headless --path godot --import` 及 [README 所列](../../godot/README.md#L67)受影响的 20 个无头测试入口，最终均通过。包含启动、大厅与设置、五站地图、编队生命周期及重进、星图相册、星讯交接、连续下一关、拒写及冷恢复。设置坏档样本产生一次预期解析错误，星讯和船舱拒写用例产生预期警告。未见残留播放对象。`node godot/tests/convoy_parity.mjs` 通过 60 关、319 个场景和 26 个停靠场景。
4. 微信预处理工程在原生 GL 下运行 `transition_navigation`、`station_recovery`、`station_memory` 均通过。覆盖双尺寸和胶囊、连续取消、设置返回、加载失败和重试、过期选关、重复进出。两轮末纹理均为 39,554,687 B，视频内存计数为 65,015,555 / 73,404,163 B，长时趋势仍待真机观察。

### 10.3 性能、包体与剩余工作

**编队重进收益保留。** 用 9.2 的临时探针和隔离存档，按旧、新、新、旧、旧、新交替启动六次，取各三次中位数。60 关各 200 条历史时，首次进入 534.91 → 534.52 ms，重进 53.56 → 53.06 ms，重进最长连续等待 34.01 → 33.63 ms，打开 C01 为 120.91 → 120.90 ms。重进时活对局均为 0，打开后均为 1，存档字节不变。差异很小，本轮不宣称额外提速。

**导出单独验证。** 实际解析 Web PCK、微信正式包及 QA 核心包，均含新增脚本，未混入测试。正式包 `4c42927d1cd0` 共 28,411,606 B，比第 9 批增加 1,096 B，主包仍为 456,025 B。Node 回归 71/71。QA 包 `832c6c2ab505` 在 Chromium 的 320 / 390 双屏分别完成五站、9 次拒写和冷恢复。每屏 20 次遮罩绘制、20 次目标绘制，目标绘制时均有遮罩，错误为 0。五站恢复后下一关均为 2，待签收均为 0。

**资源与范围。** 隔离执行 `node godot/tools/sync_assets.mjs` 生成 273 项，与运行目录逐文件一致。资产合约、全量关卡检查和 `staging_contract.mjs` 通过。Boot 从 2,533 行减至 2,519 行，独立转场脚本 58 行，生产脚本合计增加 44 行。两份脚本的 SHA-256 前 12 位分别为 `243d00c54443`、`c7747cb4b067`。未修改真实存档，未上传或发布。

**后续进展**　10B 的实施结果见第十一节。第 11 批仍需实体移动设备。

## 十一、第 10B 批验收 · 2026-12-12

### 11.1 星讯缓存和跨关交接

**已完成原 7C。** [棋盘](../../godot/scenes/star-letter-weaving/signal_board.gd#L565)保留交互、缓存内容判断和绘制顺序。五层局部缓存和单次跨关各有一个星讯专用脚本。未移动场景节点，未改画质、题面、提示额度、存档格式或首通规则。棋盘从 3,720 行降到 3,605 行。计入两个新脚本和 Boot 后，生产代码净增 55 行。

- **换关和返航。** [五层缓存](../../godot/scenes/star-letter-weaving/signal_board_cache.gd#L42)共用一个帧监听。重绘时撤销旧的可见性等待，隐藏层等到可见再计两帧。换关和释放时注销旧监听，已在派发中的帧回调也必须通过代次校验。[延迟输入刷新](../../godot/scenes/star-letter-weaving/signal_board.gd#L1090)核对棋盘代次。[返航释放](../../godot/scenes/star-letter-weaving/signal_board.gd#L469)后，焦点恢复、设置刷新都不会重新分配缓存。下次 `begin()` 才重新启用。
- **只切换一次。** [交接对象](../../godot/scenes/star-letter-weaving/signal_level_handoff.gd#L25)在打开下一关前清空回调。[棋盘](../../godot/scenes/star-letter-weaving/signal_board.gd#L3400)在回调返回后核对当前交接，避免旧请求取消新请求。[Boot](../../godot/app/boot.gd#L1249)保留先落盘签收、后续关的顺序，打开前核对棋盘、航线、来源及目标对局。同一关号若已换成另一份对局，沿用已签收后的返航流程，避免误重开或覆盖新对局。
- **玩家可中断、可继续。** 按[产品宪章的自主与成果保留承诺](../game-design/product/brainstorm/product-manifesto.md#L81)核对 S01 至 S02 正常／减弱动效，分别在 0.30／0.06 秒换盘，0.95／0.12 秒恢复输入。普通交接仍在 0.40 秒补绘托盘。续局保留卡位、镜头、撤销历史和待签收来信。点击信纸正文不签收，拒写可重试，末关直接返航。

### 11.2 复现和验收证据

1. [缓存回归](../../godot/export/wechat/tests/signal_performance_test.gd#L993)和[交接回归](../../godot/tests/signal_handoff_test.gd#L288)先在旧版复现隐藏监听残留、旧延迟刷新抢先处理新输入、同关号目标被替换及同步重入失败。实施中补测发现返航后恢复焦点导致五层重新分配，首次联测还捕获同帧重复解绑错误。增加释放状态和帧代次校验后，原生返航、微信双屏及旧回调直接调用均通过。
2. 在隔离工程和独立用户目录执行 `"$GODOT_BIN" --headless --path godot --import` 及 [19 个无头入口](../../godot/README.md#L67)，均通过。覆盖全部 10 项星讯测试、缓存、启动、壳层转场、跨站续局、帧调度、章末存档、四站结算、连续下一关和双屏导航。坏档、外部改写及拒写产生预期保护告警。初次并行运行提示求解耗时 35.262 ms，超过 35 ms 且预检失败。最终版通过后又串行复验 3 次，原门槛保持不变。
3. **原生 GL 实采。** `capture_signal.gd`、`signal_gesture_board_test.gd` 和 `signal_performance_test.gd -- --render-only` 均通过。按[触感与几何反馈](../game-design/product/brainstorm/product-manifesto.md#L194)实看 320×568、390×844 的正常棋盘、拖动和手型。首次非固定帧率采样有动画时差。两版固定 60 帧后，含 430×932 的三尺寸 S01、S02、S06 共 132 张图逐像素相同。双尺寸渲染图 56/60 完全相同，另 4 张仅提示灯范围相差最多 3 个色阶。临时测试副本固定[按实时时钟变化的呼吸相位](../../godot/scenes/star-letter-weaving/signal_board.gd#L1241)后 60/60 相同。截图留在临时目录。
4. **微信预处理工程的原生 GL 回归。** `station_recovery` 和 `station_memory` 分别通过。联跑时曾在船舱 P01 和编队 C01 等待超时，前者随后访问空对局。单独复测通过，未放宽时间限制。标准两轮星讯 S01、S02 纹理分别稳定在 63,677,589 和 63,140,173 B，回大厅均为 39,554,687 B。
5. **额外观察。** 仅在临时副本把同一内存用例延长到 6 轮。星讯单站返航纹理均为 39,550,595 B，视频内存计数前两轮 52,362,471 B，后四轮 54,492,663 B。编队、星图、星讯混合往返时，轮末纹理均为 39,554,687 B，视频内存计数从 65,015,555 B 上升到 83,889,923 B，最后两轮持平。每轮从星图返航到星讯返航的读数相同。该观察无法证明长时内存稳定，也不能据此认定泄漏。

### 11.3 导出、资源与剩余工作

- **发布构建仅在本地验证。** Web PCK 为 14,416,076 B。微信正式包 `c89faae64319` 共 28,414,254 B，比 10A 多 2,648 B。主包仍为 456,025 B。实际解析 Web、微信正式和 QA 包，两个新脚本均包含在 Web 和微信星讯分包，微信核心包未引入它们，所查包均无测试脚本。Node 宿主与分包测试 71/71。
- **微信宿主模拟。** QA 包 `14acd433218d` 在 Chromium 的 320／390 两屏各完成五站、9 次模拟拒写和冷恢复。每屏各 20 次遮罩和目标绘制，目标均受遮罩覆盖，错误为 0。每屏星讯有 3 次预期拒写警告。恢复后五站下一关均为 2，待签收均为 0。
- **资源与对照。** 隔离执行 `node godot/tools/sync_assets.mjs` 生成 273 项，与工作区运行资源逐文件一致。`python3 godot/tools/check_contracts.py --assets`、`node godot/tools/import_staging_levels.mjs --slice full --check` 和 `node godot/tests/staging_contract.mjs` 通过。初次编队对照缺少隔离目录中的停靠样本，补齐原始夹具后 `node godot/tests/convoy_parity.mjs` 完整通过 60 关、319 个场景和 26 个停靠场景。仅新增两个脚本及其引擎生成的 UID，未删改运行资产、真实存档或发布制品。
- **10B 结束时的剩余工作。** 第 11 批需在实体设备分别验收原生客户端与微信。记录小屏安全区与触控、首进与重进、交接帧间隔、后台恢复、拒写及多轮返航后的内存趋势。建议保留星讯单站与跨站两组对照。1B 蒸汽图合并和隐藏立交帧循环继续暂缓。5C、6B 按已有实测保留原画质。

## 十二、第 11C、11A、11B 批验收 · 2026-12-12

**证据边界**　旧包 `3d1375624411` 的 iOS 微信日志 `vconsole_1797053481900.log` 是改前线索。第 54、141 行的两段大厅空闲窗口均约 12 帧/秒。第 74 行船舱场景同步读取 789 ms，编队首次进站从遮罩到目标绘制为 4.660 s。下方前后对照使用同机同入口的隔离测试，不能与这三个真机数值直接相减。

### 12.1 11C · 小船可见时提高采样频率

[微信帧调度](../../godot/export/wechat/source/frame_activity.gd#L63)在小船可见并运行时使用已有的 30 Hz 档，离开后恢复 15 Hz。交互优先级、减少动态效果、后台和弹窗暂停沿用原规则。[大厅时钟](../../godot/scenes/home/home_motion.gd#L103)只给小船补中间帧，天空、水面、伙伴和窗光仍按同一时钟的 15 Hz 边界更新。没有加定时器，航程、速度、遮罩和 48 秒周期不变。

- [采样回归](../../godot/tests/home_motion_test.gd#L109)模拟 30 次带抖动的回调，小船更新 30 次，景物采样 15 次。三段航程、暂停、隐藏和归航都覆盖。旧逻辑对三段航程都返回低频档。
- 微信体验包在 Chromium 390×844 模拟宿主中，出航前 1.811 s 绘制 26 帧，出航 8.933 s 绘制 267 帧（29.9 帧/秒），离场后恢复低频。额外计数只放在临时测试入口。原生 GL 下对 320×568、390×844 双屏按相同时刻采集 0–23 s，553 张双屏帧和关键帧文件逐一一致，另查出航及回程画面。该对照验证原画面与轨迹，真机帧间隔需另测。

### 12.2 11A · 把首次进关的脚本成本分散到多帧

[资源顺序](../../godot/app/boot.gd#L1384)按纹理、依赖脚本、盘面脚本、场景准备。沿用 4 ms 切片，单次同步读取完成后才可让帧，4 ms 不构成单帧上限。只保留到场景接管，已挂载的盘面沿用热路径。等待期间保留转场归属和取消检查，未在大厅提前加载各站。

- 星讯、星图、编队的 `station_board_prepare` 分别记录准备、实际进入和分项读取。船舱沿用 [packing_scene_attach](../../godot/app/boot.gd#L1621)，新增 `reads["packing_board.gd"]`。主脚本改为在场景前读取后，不能只看 `boardSceneMs` 判断收益。
- 首轮同序五站 QA 中，编队、星图、星讯、船舱首次进关最长回调从 82、74、81、49 ms 降至 55、45、65、47 ms。该轮从遮罩到目标绘制分别增加 28、8、26、20 ms。后开站点可能复用共享脚本，另按每次只开一站复测。

**独立首进对照。** 同一台 Mac、Chromium 微信宿主模拟、390×844、无 QA、性能日志开启。每次新开宿主只进一站第一关，每版三次取中位数，第二轮交换新旧顺序。旧包为 `3d1375624411`。编队、星图、星讯对照包为 `b3019b759bae`，船舱按末轮修正后的 `ac0fff5f3bdb` 复测。后两版运行代码的差异限于船舱准备顺序和让帧条件。首次脚本点击未命中位于底部的第一关，按实采位置修正后只统计确实绘制第一关的样本。

| 站点 | 进关最长引擎回调 ms | 进关总等待 ms | 进站总等待 ms |
| --- | --- | --- | --- |
| 编队 | 102 → 53 | 304 → 338 | 1,038 → 627 |
| 星图 | 86 → 43 | 239 → 286 | 630 → 621 |
| 星讯 | 100 → 67 | 218 → 272 | 770 → 792 |
| 船舱 | 52 → 51 | 288 → 286 | 664 → 665 |

总等待从 `travel_cover_painted` 到对应的 `travel_target_painted`。临时探针记录此区间内开始的引擎回调耗时，不含排队等候。分包加载器模拟 450 ms 延时。编队、星图、星讯缩短了最长阻塞，代价是进关多等 34–54 ms。船舱初版为 51 / 322 ms，场景本身读数接近 0 ms。取消小依赖单独预读和场景无条件让帧后，总等待回到旧包水平。主脚本仍耗时 51–52 ms，暂无显著提速证据。

### 12.3 11B · 编队地图按实际存档打开对局

[地图读取](../../godot/app/boot.gd#L677)对没有活跃对局、没有既有校验记录且主文件不存在的关卡，直接返回未开始。在地图刷新边界重查，选关时走完整校验。已有摘要、外部删改、零字节、坏档、待签收和未写入对局仍保留原处理。原生与微信共用这条路径。[只读关数](../../godot/scenes/starport-convoy/convoy_attempt.gd#L122)避免为计数深拷贝整份目录。没有改解法、提示额度、存档格式或生成规则。

| 60 关中已有主档数 | 扫描后对局对象数 | 同步扫描中位数，改前 → 改后 | 分帧准备跨帧数中位数 |
| --- | --- | --- | --- |
| 0 | 60 → 0 | 61.368 → 0.195 ms | 14 → 1 |
| 1 | 60 → 1 | 64.145 → 2.003 ms | 15 → 1 |
| 60 | 60 → 60 | 187.544 → 185.925 ms | 33 → 33 |

隔离 Godot 4.7.2 无界面探针各跑五次。同步列测逐关调用 `_convoy_route_record`，跨帧列另测 `_wechat_open_convoy_attempts`。60 份存档用中性记录，长历史另做正确性回归。390×844 五站 QA 空档进编队地图为 1,169 → 634 ms，`station_route_prepare` 记录资源准备 67 ms、进度准备 52 ms、地图建立 2 ms、活跃对局 0。分包挂载与绘制等时间另计。

### 12.4 回归、制品和剩余工作

- **原生。** 隔离副本执行 `"$GODOT_BIN" --headless --path godot --import`。按 `--script res://tests/<名称>_test.gd` 复验 boot、packing_route、route_transition、station_routes、home_motion、home_interaction、home_journey、home_journey_boot、home_journey_slice、convoy_reentry、convoy_lifecycle、convoy_attempt、convoy_catalog_upgrade、convoy_board、convoy_replay、convoy_gesture_quota。微信 frame_activity、convoy_idle 通过。新加的[稀疏存档回归](../../godot/tests/convoy_reentry_test.gd#L84)覆盖空档、外部新建有效档和选关前出现零字节文件。首次断言漏算锁定检查点，按地图已有的两种锁定状态校正后通过。
- **编队对照。** 最初直接调用停靠测试缺少输入和输出参数，已停掉该次进程。改用 `node godot/tests/convoy_parity.mjs` 完整通过 60 关、319 个场景、2,598 帧以及另 26 个停靠场景、136 帧。已有存档按原逻辑校验，正常解题、重试与暂存权属继续受测。
- **渲染与释放。** 无界面跳过的 home_sky、home_water、home_skiff 遮罩用真实 GL 补测通过。临时扫描探针及原生采图曾在退出时残留大厅音乐播放对象。隔离脚本调用现有 `audio_test_support.gd` 等待混音器释放后，重跑无残留，采图与原基线一致。未改仓库采图脚本。微信预处理工程的 packing_idle_warm、station_recovery 和 station_memory 通过。连续两轮按编队、星图、星讯顺序往返，每轮结束时大厅纹理均为 39,554,687 B。第二轮星图返航后总显存比首轮同点多 2 MiB，星讯返航后仍相同，短测不足以确定持续增长。
- **微信。** `node godot/export/wechat/tests/web-flow.cjs` 在 QA 包 `bdd6a25e7187` 的 320×568、390×844 各跑五站，分别覆盖 20 次目标绘制、9 次模拟拒写、退后台及冷恢复。每屏三条预期的星讯拒写警告，错误为 0。五站重启后下一关均为 2、待签收均为 0。船舱末轮调整后，QA 包 `8aa3667941c6` 在 320×568 重跑五站通过。390×844 在最终体验包重测船舱首关与大厅，未重跑该尺寸全套 QA。符合宪章对可恢复、记录可信和归来体验的要求，实体触控另验。
- **资源。** `convoy_attempt.gd` 属于编队目录的哈希输入。初检提示摘要过期，隔离执行 `node godot/tools/sync_assets.mjs` 并同步其生成结果，273 项与工作区一致。仅资源清单内对应源摘要变化，关卡与美术资源内容不变。`python3 godot/tools/check_contracts.py --assets`、`node godot/tools/import_staging_levels.mjs --slice full --check`、`node godot/tests/staging_contract.mjs` 通过。
- **本地体验包。** `godot/export/wechat/generated/project/` 为 `ac0fff5f3bdb`。开启 `WECHAT_PERF_TRACE=1`、`WECHAT_QUIET_PREVIEW=0`，保留手动调试和两份本地工程配置。关闭 QA、基准模式与商业提示。主包 456,025 B，总计 28,416,190 B，比旧体验包多 1,936 B。脚本编译 78/78，Node 宿主与分包测试 71/71，实际核验本地分包哈希和性能事件。未上传或提审。
- **接下来。** 真机验证本批时，先停留大厅观察一段完整出航，再依次冷开四站第一关。保留 `preview_build`、`perf_window`、`station_pack_mounted`、`station_route_prepare`、`station_board_prepare`、`packing_scene_attach` 和 `travel_target_painted`。优先复查船舱与星讯主脚本耗时、编队存档数量、首次进关总等待和小船帧间隔。原生与微信分开记录安全区、触控和前后台恢复。
- **第十二节验收时待办。** 11D 定位星图、星讯局内及结算峰值，11E 复查旧日志 5.739 s 冷启动，11F 多轮返航跟踪纹理和总显存。1B 蒸汽图合并、隐藏立交帧循环暂缓。5C、6B 维持既有画质。

## 十三、第 11D、11G、11A-2 批验收 · 2026-12-12

**真机线索**　第二份 iOS 微信日志 `vconsole_1797056134179.log` 第 4 行对应构建 `355b0946d47d`。第 168、214、250 行分别记录编队、星图、星讯窗口内最长回调 147、131、140 ms。第 228 行星讯地图进度准备为 1,021 ms。第 73、158、195、232 行船舱、编队、星图、星讯主脚本读取各为 786、892、733、1,126 ms。窗口包含多项操作，旧日志不能把峰值精确归给某次点击。以下数据来自隔离回放，不能换算为手机已节省的时间。

### 13.1 11D · 三站操作与结算

| 操作 | 最小改动 | Chromium 回放观察 |
| --- | --- | --- |
| 编队试跑 | [试跑成功后](../../godot/scenes/starport-convoy/convoy_board.gd#L660)先画一帧，再编译着色器。按[实际使用顺序](../../godot/scenes/starport-convoy/convoy_ceremony.gd#L87)每帧最多读一张，共 8 张。中断后可重开，快速通关只补缺项 | 试跑窗口仍有一次着色器链接。原生测试确认预热首帧未整批读取贴图，退出可释放 |
| 星图最后一片落位 | [金缝改用实际线段绘制方式预热](../../godot/scenes/star-chart-puzzle/chart_board.gd#L409)，分帧准备[信封浮雕](../../godot/scenes/star-chart-puzzle/chart_wallpaper_mount.gd#L160) | 结算窗口的 GPU 读回 2 → 0，临时链接 1 → 0 |
| 星讯读信 | [分帧预热三种发光图元](../../godot/scenes/star-letter-weaving/signal_board.gd#L744)，[已确认存档快照](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L1232)只复制下次校验所需数据，保留原字节、读回和签收逻辑 | 读信窗口的临时链接 3 → 0 |

同一套 390×844 微信宿主模拟脚本操作三站第 1 关。改前一次、最终版两次，动作窗口内最长回调分别为编队 33 → 20 / 21 ms，星图 32 → 18 / 21 ms，星讯 35 → 13 / 28 ms。样本少，主要看昂贵操作是否仍发生在点击后。星图目标绘出后仍有 45 / 46 ms 长回调。中间版有一次 183 ms 峰值出现在目标绘出后约 156 ms，最终两次未复现，冷机仍需复查。

### 13.2 11G · 星讯地图按存档打开

[地图扫描](../../godot/app/boot.gd#L1204)复用已打开的对局，仅对存在的文件执行完整校验。0 字节文件仍走坏档保护。无文件的关卡等解锁并选中后才创建对局。局内进度变化只更新已持有状态，返图时重新扫描。连续进关仍核对交接前后的同一对局。参见[空档、外部替换和未确认写入回归](../../godot/tests/boot_test.gd#L396)。

隔离 Godot 4.7.2，30 关，每档 5 次中位数。耗时为同步扫描与地图进度更新，帧数另测微信分帧准备。两项都不含下载和转场。

| 存档数 | 已打开对局 | 地图进度耗时 | 分帧准备跨帧数 |
| --- | --- | --- | --- |
| 0 | 30 → 0 | 95.38 → 0.09 ms | 16 → 1 |
| 2 | 30 → 2 | 94.76 → 6.82 ms | 16 → 2 |
| 30 | 30 → 30 | 99.49 → 101.93 ms | 16 → 16 |

### 13.3 11A-2 · 四站首次进关

在 11D、11G 上对照四站。第一次试验把所有直接脚本依赖分别读取，单次试跑四站进关总等待都增加了 13–54 ms。最终保留船舱与星图原顺序，仅[拆出星讯三个、编队两个依赖](../../godot/app/boot.gd#L1398)。[编队普通进关](../../godot/app/boot.gd#L1454)省去 13 张未立即使用的候选贴图，待签收或进度尚需确认时仍提前准备结算资源。未删素材。

同机 Chromium，390×844，每次新页面，模拟分包延迟 450 ms。对照组已包含 11D、11G。每组各 3 次中位数，统计单关遮罩绘出到棋盘首次绘出。

| 首次进入第 1 关 | 最长回调 | 总等待 |
| --- | --- | --- |
| 编队 | 54 → 50 ms | 355 → 309 ms |
| 星讯 | 68 → 61 ms | 277 → 300 ms |

星讯优先降低单次阻塞，代价是多等 23 ms。地图扫描与打开棋盘是两个阶段，不能直接相抵。真机若没有降低峰值，可独立撤回星讯三项脚本预读。主脚本本身仍占较大开销。

### 13.4 验证、体验包与剩余工作

本轮沿用宪章第四节的操作信任要求。保留玩家落子、主动试跑和读信的时机，保留原有判定、动画和签收流程。下列测试验证行为与画面，真机上的操作感仍待确认。

- **原生与数据。** 隔离副本执行 `"$GODOT_BIN" --headless --path godot --import`，按 `--script res://…_test.gd` 分批覆盖 29 个测试脚本。最终集成重跑 13 项，覆盖 boot、convoy_reentry、convoy_board、convoy_motion、convoy_idle、chart_shader_budget、chart_performance、signal_attempt、signal_performance、signal_handoff、station_routes、next_level_boot、frame_activity。首次批量超时后分拆补跑，临时副本缺失的停靠夹具补齐后，`node godot/tests/convoy_parity.mjs` 通过 60 关、319 个场景、2,598 帧和 26 个停靠场景、136 帧。未改资源输入或清单，未执行同步。`python3 godot/tools/check_contracts.py --assets` 通过。
- **渲染与生命周期。** 星图与星讯 `--render-only` 在 GL Compatibility 下通过。查看 320×568、390×844 星图恢复结算和星讯信纸实图，标题、信封、正文、继续按钮均可见。隔离微信工程运行 `station_memory_test.gd`、`station_recovery_test.gd` 通过。两轮返航后纹理均为 39,554,687 B，总显存从 67,112,707 增至 73,404,163 B，增加 6 MiB。两轮不足以判断是否持续增长。
- **微信构建。** 沙箱输出过 macOS 证书读取错误，隔离环境复核导入和脚本编译通过，78/78 可实例化。独立 QA 包运行 `web-flow.cjs 390`，五站通过拒写、重试及重启恢复。体验包执行 `node --test` 覆盖宿主、字体、音频、归属与船舱分包共 73/73 通过。已逐个核验 6 个玩法分包哈希。
- **本地制品。** `godot/export/wechat/generated/project/` 为 `9b4ccadbbd08`。主包 456,298 B，总计 28,418,111 B，相比 `355b0946d47d` 分别增加 273 B 和 1,921 B。保留两份工程配置。性能日志开启，可手动打开调试。QA、基准模式、分享及广告提示关闭。没有上传、提审或发布。
- **真机复测。** 先核对 `preview_build`，重走前次船舱第 5 关、其余三站第 3 关。检查 `station_route_prepare.liveAttempts/progressMs`、`station_board_prepare`、`packing_scene_attach` 和 `travel_target_painted`。三站的 `station_action` 分开记录判定与保存、动画准备，不含随后 GPU 绘制。用 [`perf_window` 的 `elapsedMs - maxFrameAgeMs`](../../godot/export/wechat/host/performance.js#L118) 估算最长回调起点，再查附近操作与 [`engine_late_link_wait`](../../godot/export/wechat-smoke/host/runtime-adapter.js#L221)。该事件仅记录至少 17 ms 的链接状态查询。
- **第十三节验收时待办。** 11F 优先跟踪多轮星图返航显存，11E 复查冷启动，11H 复查船舱连续进关。1B 蒸汽图合并与隐藏立交帧循环继续暂缓。本轮未做实体微信或原生手机验收。

## 十四、第 11F 批验收 · 2026-12-12

### 14.1 增长发生在星图静态凹槽绘制

上轮返航时纹理未变，总显存计数增加 6 MiB。本轮在隔离微信预处理工程中固定 390×844，每轮从大厅进入星图，依次打开 J01–J04，各自返回地图，再返航并等待 10 帧。首轮排查中，缓冲区从第 1 轮的 25,460,868 B 增至第 2 轮的 31,752,324 B，差值恰好为 6 MiB。第 3–6 轮持平后又上涨。只观察两轮或相邻两次容易漏判。

仅在临时副本关闭凹槽绘制后，10 轮返航缓冲区均为 19,202,452 B。另在 Chromium 隔离回放中跟踪 WebGL 缓冲区的创建、写入和删除。旧版第 10 轮返航时仍保留 28 块 2 MiB 缓冲区，当轮用了 15 块。新版保留 11 块，第 3–10 轮每轮都复用了这 11 块。纹理、场景节点和孤立节点没有同步累积。证据支持处理绘制方式，无法据此断言引擎或驱动存在永久泄漏。

[星图画板](../../godot/scenes/star-chart-puzzle/chart_board_paint.gd#L452)沿用原有拼片闭合轮廓和静态缓存，阴影、高光、墨线共用三角形索引，保留线端和抗锯齿渐变。[返图释放原画](../../godot/scenes/star-chart-puzzle/chart_board.gd#L2282)后，迟到的重绘直接退出。没有改动动态拼缝、触控、关卡规则、存档、纹理分辨率或全局渲染设置。

### 14.2 同路径对照

| 环境与终点 | 旧版返航总显存 | 新版返航总显存 | 减少 |
| --- | ---: | ---: | ---: |
| 原生 GL，星图第 10 轮 | 84.04 MiB | 56.04 MiB | 28.00 MiB |
| 原生 GL，编队 → 星图 → 星讯第 8 轮 | 82.00 MiB | 56.04 MiB | 25.97 MiB |
| Chromium 微信宿主模拟，星图第 10 轮 | 96.15 MiB | 62.15 MiB | 34.00 MiB |

各行独立重启，同一行前后使用相同输入。差值按原始字节计算。GL 使用 Godot 4.7.2 的 Compatibility 渲染器。模拟包使用 390×844、设备像素比 3。表中是 Godot 渲染计数，不代表手机进程总内存或系统可用内存。

- **延长观察。** 新版另跑星图 30 轮。第 2–30 轮返航均为纹理 39,554,687 B、缓冲区 19,202,452 B、总计 58,757,139 B。节点 101、对象 1,955、孤立节点 0。三站混合测试每轮覆盖编队和星讯各两关、星图四关。
- **微信模拟。** 第 10 轮返航纹理前后均为 41,979,673 B，缓冲区由 58,844,084 降至 23,192,500 B。新版第 2–10 轮总计均为 65,172,173 B。两版末轮均有 103 个节点和 0 个孤立节点。
- **双屏实图。** 320×568、390×844，2 倍渲染，J01、J03、J04、J07、J21、J30 共 12 组前后对照。静态凹槽层 RGB 单通道最大差 1/255，整屏最大差 2/255，变化限于棋盘区域。查看首关与复杂关卡，凹槽、拼片边界、铜框和托盘均保留。逐片画折线的临时方案在 J21 需要 181 次绘制且改变拐角，已舍弃。最终 J21 静态层由 7 次降到 4 次，J01 从 3 次变为 4 次。
- **耗时取舍。** 单独在带计时的 Chromium 包上跑 J01、J03、J21、J30 三轮。12 次进关中凹槽构建从 24 次降至 12 次，消除了返图后的重复工作。首次构建脚本耗时中位数分别为 1 → 1、1 → 3、1 → 5、1 → 3 ms。遮罩至目标绘出的总等待中位数分别为 113 → 114、66 → 68、80 → 79、66 → 71 ms。复杂关卡首次构建有额外 CPU 成本，样本少，仍需看真机帧间隔。

### 14.3 回归、制品与剩余工作

1. **可复现的显存回归。** 在已准备、无宿主的微信工程上，以真实 GL 运行 [station_memory_test.gd](../../godot/export/wechat/tests/station_memory_test.gd#L124)。默认两轮三站通过。追加 `-- --chart-returns` 进行 10 轮 J01–J04 检查。最初以头两轮为基线加 4 MiB，遇到正常缓冲区较晚分配时也会报警。根据关闭凹槽的对照和 30 轮实测，改为本机 390×844 测试的固定 24 MiB 缓冲区上限，保留原纹理容差，另查节点与孤立节点。同一套最终断言在旧版第 2–10 轮失败，在新版全部通过。该上限仅用于这个 GL 测试，不作为手机预算。
2. **原生。** 隔离副本执行 `"$GODOT_BIN" --headless --path godot --import` 和 12 个 `--script` 回归，覆盖 chart_performance、chart_board、chart_shader_budget、chart_replay、chart_result_actions、chart_wallpaper、chart_album_route、station_routes、chart_gesture_board、chart_attempt、next_level_boot、frame_activity。另跑真实 GL 的 [chart_performance --render-only](../../godot/export/wechat/tests/chart_performance_test.gd#L794)、station_recovery，均通过。保留宪章第四节要求的拼片辨识和操作反馈。未改资源输入，未执行同步。`python3 godot/tools/check_contracts.py --assets` 和 `git diff --check` 通过。
3. **微信。** 首次导出缺临时目录，补建空目录后重跑通过。独立 QA 包执行 `web-flow.cjs 390`，五站通过返航、拒写、重试和重启恢复。[五站回归](../../godot/export/wechat/tests/web-flow.cjs#L235)检查每次返航的纹理、缓冲区和总显存字段。体验包脚本 78/78 可实例化，宿主和分包测试 73/73 通过，6 个玩法分包摘要核验通过。
4. **本地体验包。** `godot/export/wechat/generated/project/` 已更新至 `0da111457230`。保留两份工程配置，支持手动打开调试和性能日志。主包 456,298 B 不变，总计 28,419,279 B，增加 1,168 B。QA 与基准模式关闭。未上传、提审或发布。
5. **待复验。** 真机核对 `preview_build`，在已有解锁关卡重复进星图、返地图、回大厅，尽量保持每轮关卡和操作相同。比较 [`scene_render_memory`](../../godot/export/wechat/source/platform.gd#L165) 中 `stage=return_home` 的 `textureBytes`、`bufferBytes` 和 `videoBytes`，同时看复杂关卡首次进入的长帧。11E 冷启动与 11H 船舱连续进关的后续结果见第十五节。1B 蒸汽图合并和隐藏立交帧循环继续暂缓。

## 十五、第 11E、11H 批验收 · 2026-12-12

### 15.1 11E · 大厅首屏推迟加载五站对局脚本

**真机基线。** 两份 iOS 微信日志中，Godot 的 `call_main` 都占约 4.5 秒，第二份日志的核心分包又比运行时晚到约 1.5 秒。主线程上的 GL 程序查询耗时已包含在 `call_main` 内。两份日志对应旧版本，只用于定位。

| vConsole 文件及行号 | 核心分包完成 | call_main 起点 | 引擎主流程耗时 | 其中 GL 程序查询 | 大厅就绪 | 动效挂载 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `1797053481900` 第 15、35、43、49、51 行 | 37 ms | 163 ms | 4526 ms | 961 ms | 5739 ms | 6686 ms |
| `1797056134179` 第 31、36、44、49、51 行 | 1673 ms | 1677 ms | 4565 ms | 956 ms | 7305 ms | 8822 ms |

**改动。** 隔离探针首次顺序加载五站脚本合计约 87 ms。原生客户端保留具体类型，[微信预处理](../../godot/export/wechat/prepare.mjs#L211)只在导出副本里把五个预加载改成首次使用时读取。导出脚本在预期声明数量变化时会报错，修改 Boot 类型时要一起跑预处理编译和五站回归。[大厅扫描](../../godot/app/home_journey.gd#L207)从目录取得 ID，三站连续编号只需读取关卡总数，无需复制全套规则。检测到存档仍走原来的按站校验，包括坏档和续玩判断。[船舱](../../godot/app/boot.gd#L1356)和[其余站点](../../godot/app/boot.gd#L1393)在进站遮罩内分帧准备脚本，船舱单列 `packing_route_prepare.attemptMs`。

**同机对照。** 390×844，Chromium 本地微信宿主模拟，全本地包，性能日志开启。新进程、空存档，旧包与最终体验包交错各 5 次。下表独立取各列中位数，首屏和动效列按宿主启动计时。

| 构建 | 引擎主流程 | 大厅就绪 | 大厅动效挂载 |
| --- | ---: | ---: | ---: |
| 11F · `0da111457230` | 496 ms | 915 ms | 1272 ms |
| 11E + 11H · `a4bd3b53575c` | 422 ms | 860 ms | 1208 ms |

11E 单批预先对照的大厅中位数为 899 → 829 ms。另做三轮首次进入船舱，遮罩绘出至地图绘出中位数 668 → 675 ms，按相同脚本等待并点击，从启动到首关绘出 5228 → 5159 ms。脚本读取移到了需要它的站点，旧档可能在大厅扫描时就触发这部分工作。分包网络等待、驱动编译和实体手机上的收益仍需另测。

### 15.2 11H · 船舱自然起飞时准备下一关

第二份真机日志第 94–95、107–108、119–120、132–133 行显示，P05 至 P09 的四次交接分别耗时 418、550、582、635 ms，其中图集预热占 350、475、505、546 ms，单次读图最长 53 ms。

- [导出烘焙](../../godot/export/wechat/packing-partner-bake.gd#L74)把每种姿态所在的关卡写入原图集清单。[读取队列](../../godot/scenes/packing/packing_board_art.gd#L99)只选下一关缺的图，不提前创建对局或读写下一关存档。
- [点火阶段](../../godot/scenes/packing/packing_board.gd#L663)借用已落盘起飞动画的 0.70–1.15 秒。一次最多一张，按本轮最慢读取时间折算留给动画的帧数，至少隔一帧。45 ms 的读图之后留 3 帧。没有新增空闲定时器。隐藏、失焦、暂停、减弱动效、末关均不提前读取。
- 快速跳过或来不及预热时，[原交接流程](../../godot/app/boot.gd#L1725)按需补齐全部方向，旧画面保留至切换。宿主[刷盘失败](../../godot/app/boot.gd#L1798)会释放提前加载的姿态，回到可以重试的已完成棋盘。关卡顺序、存档身份、提示和奖励不变。

**最终一组配对结果。** 390×844，同一批关卡解法、相同 QA 配置。对照包已含 11E。计时从交接开始到下一关首帧绘出，不含起飞演出。11H 前、后两列均为本地模拟。

| 交接 | 旧版真机日志 | 11H 前 | 11H 后 | 提前读入图集数 |
| --- | ---: | ---: | ---: | ---: |
| P05 → P06 | 418 ms | 74 ms | 6 ms | 9 |
| P06 → P07 | 550 ms | 90 ms | 5 ms | 13 |
| P07 → P08 | 582 ms | 108 ms | 5 ms | 12 |
| P08 → P09 | 635 ms | 131 ms | 11 ms | 14 |

**代价和边界。** 上述四次交接等待中位数 99 → 5.5 ms。点火附近 0.62–1.18 秒窗口的单次引擎回调最大值由 3 增至 5 ms。此前试验版同路径为 181.5 → 15.5 ms，Chromium 四倍 CPU 降速试验为 210.5 → 19 ms，降速时点火窗口最大回调达到 16 ms。随后补了慢读间隔保护。单次同步解码仍可能阻塞，不能据此推算手机帧率。快速跳过的等待基本持平，减弱动效沿用交接时读取。

### 15.3 回归与交付

1. 隔离工程执行 `node godot/tools/sync_assets.mjs`，273 项运行资源与工作区逐文件一致。没有改动美术源、运行图片或场景树。`python3 godot/tools/check_contracts.py --assets`、`git diff --check` 通过。
2. Godot 4.7.2 隔离副本执行 `"$GODOT_BIN" --headless --path godot --import` 和 13 组测试。覆盖 boot、home_journey、home_journey_slice、home_journey_boot、lobby_navigation、route_transition、packing_route、packing_attempt、packing_motion、packing_menu、station_routes、next_level_boot、frame_activity。慢读保护补齐后复跑起飞、菜单、进关和帧调度。编队 `node godot/tests/convoy_parity.mjs` 通过 60 关 319 个场景和 26 个停靠场景。
3. 微信预处理工程用真实 GL 执行 [station_recovery](../../godot/export/wechat/tests/station_recovery_test.gd#L71)、[packing_idle_warm](../../godot/export/wechat/tests/packing_idle_warm_test.gd#L49)、station_memory，均通过。空档大厅在首次显示及扫描后均未缓存五站脚本。29 组相邻关卡共 356 张缺图预测完全匹配。图集专项验证 209 张图、2016 个姿态与状态组合及透明边缘。返航图集占 3,851,072 B，低于 4 MiB。
4. 独立 QA 包运行 `web-flow.cjs 390`，五站通过进出、拒写重试及重启恢复。额外使用[连续进关脚本](../../godot/export/wechat/tests/packing_continue_flow.gd#L64)和专用测试配置，在 320×568、390×844 各跑完 P01–P30。两档均为 29 次首帧齐全、绘出前输入锁定，P30 回航。覆盖暂停、跳过、减弱动效、P04 刷盘失败和 P05 拒写重试。390 档 P01、P02、P12、P30 结束后的四张采图与对照包逐字节一致。保留宪章要求的主动操作、完成反馈与中断恢复。
5. 验证中遇到的停顿来自旧 QA 在静止棋盘上等待计时器，改为[仅由 QA 请求帧](../../godot/export/wechat/tests/packing_continue_flow.gd#L22)。慢读断言已按首帧编号校正。帧调度测试依赖源码路径，在原生副本运行。沙箱内 macOS 证书读取曾报错，正式构建和验收均在隔离目录复验。拒写和坏档用例产生预期警告。
6. 微信体验包 78 个脚本、QA 包 79 个脚本编译通过。安装后 73 项宿主和导出测试通过，六个分包大小及 SHA-256 校验一致。`COLD_BUILD_FULL=1 node --test godot/export/wechat/tests/cold-build.test.mjs` 两项通过。冷热构建存在生成 UID 等二进制差异，规范化后的资源和脚本比较通过。
7. 微信体验包（本地生成目录 `godot/export/wechat/generated/project/`）为 `a4bd3b53575c`。主包 456,298 B 不变，全包 28,419,279 → 28,429,071 B，增加 9,792 B。保留两份本地项目配置、性能追踪和开发者调试，关闭 QA、测试提示额度及基线开关。未触碰真实存档，未上传、提审或发布。

### 15.4 剩余验收

- 微信真机先核对 `preview_build`。保留进度，多次冷启，记录 `subpackage_loaded`、`engine_main_returned`、`godot_scene_ready`、`home_motion_attached` 和首次进站。空档只在隔离账号或测试环境测。
- 船舱尽量复用 P05–P09，分别自然起飞和快速跳过。对照 `packing_takeoff_warm.maxStepMs`、`packing_orientation_warm.durationMs`、`packing_next_painted.durationMs` 与点火时的长帧。跳过或减弱动效可能没有提前读取事件。
- 补做实体微信和原生手机的首次进关、三站操作、星讯地图、星图多轮返航显存、小屏安全区与后台恢复。1B 蒸汽图合并、隐藏立交帧循环继续暂缓。

## 十六、第 11A-3、11E-2、11H-2 批验收 · 2026-12-12

**测量边界。** 旧包 `a4bd3b53575c` 的 iOS 微信真机依据来自 `vconsole_1797061884057.log`。下文新旧对照使用同一台电脑、相同宿主脚本和隔离存档。用 Chromium 执行微信导出的 Godot WebAssembly，按宿主回调的起止时间测单次阻塞。每次冷启动新开页面，390×844、DPR 3，首进与启动各做三轮交错对照，取各指标的中位数。结果不能换算成真机帧率。

### 16.1 11A-3 · 星讯首次进关

真机日志第 254 行显示，S04 的 `signal_board.gd` 单次读取占 1,031 ms。先选这站验证。保留 [SignalBoard 原节点](../../godot/scenes/star-letter-weaving/signal_board.tscn#L6)及三个动画播放器。[视图](../../godot/scenes/star-letter-weaving/signal_board_view.gd#L1)承担几何、绘制和五块静态缓存，[控制器](../../godot/scenes/star-letter-weaving/signal_board.gd#L132)保留输入、存档交互、揭信和交接。两者共用一个 Control 和一套状态。逐个比对了拆分前后的 207 个顶层方法，方法体全部一致。

[微信准备顺序](../../godot/app/boot.gd#L1421)为依赖、视图、控制器、场景。沿用分帧预算和取消检查。[启动测试](../../godot/tests/boot_test.gd#L380)约束顺序，性能测试继续直接检查[实际绘图方法](../../godot/export/wechat/tests/signal_performance_test.gd#L253)。

| S01 空档首次进入 | 旧包 | 新包 |
| --- | ---: | ---: |
| 单关遮罩至棋盘绘出，最长回调 | 62 ms | 48 ms |
| 脚本读取 | 控制器 62 ms | 视图 30 ms、控制器 47 ms |
| 单关遮罩至棋盘绘出，总等待 | 291 ms | 310 ms |

阻塞峰值缩短 14 ms，总等待增加 19 ms。实机需同时看峰值和总等待，尤其是 S04。此次未将拆分扩大到其余三站。

### 16.2 11E-2 · 大厅动效与续玩扫描

真机日志第 30、49、51 行显示，恢复 17 份文件后，大厅就绪到小船等动效挂载间隔 2,214 ms。原 `durationMs` 的 657 ms 只计资源读取。试验中若完全延后扫描，动效挂载后又连续出现多次超过 20 ms 的回调，未采用。

- [扫描检查点](../../godot/app/boot.gd#L2330)记录各站第一次打开耗时。超过 4 ms 时，动效纹理跳过这一帧。每站只有开头可能触发一次，后续逐条验证仍按原预算让帧。保留离开、暂停、写入后失效和坏档保护。
- [动效加载](../../godot/app/boot.gd#L2522)每次最多两张纹理，达到 4 ms 即让帧。单次同步读取可能超出预算。场景读取较慢时下一帧再挂载，重新检查页面、前后台和弹层状态。没有改小船轨迹、帧率或美术资源。
- `home_journey_scan` 的 `beginMs`、`activeMs`、`maxSliceMs` 和 `durationMs` 分别表示首次打开、实际工作、最大连续工作和包含等待的时间。`home_motion_attached` 新增 `textures`、`batches`、`scanFrames` 和 `wallMs`。就绪到挂载的完整间隔仍以两条事件时间戳相减。

| 大厅指标 | 旧包 | 新包 |
| --- | ---: | ---: |
| 空档，就绪到动效挂载 | 348 ms | 202 ms |
| 有档，启动到大厅就绪 | 862 ms | 854 ms |
| 有档，就绪到动效挂载 | 383 ms | 301 ms |
| 有档，启动到动效挂载 | 1,245 ms | 1,155 ms |
| 有档，就绪后前 600 ms 最长回调 | 34 ms | 25 ms |

有档样本来自隔离 QA 的五站进度，共 11 份文件。三次均在小船挂载前完成扫描。20 张动效纹理共 10 批，避开 5 次较慢的开档。实体设备读图较慢时每批可能只有一张。

### 16.3 11H-2 · 船舱交接

真机日志第 105–107、118–120 行中，P09→P10 和 P10→P11 交接分别为 257、426 ms，图集补齐占 167、330 ms。点火时最长单次解码为 70、46 ms。

**撤回的试验。** 将大图集按实体与半透明两行拆开，保留原密度和四种状态。姿态纹理从 209 增到 373 张，体验包比旧包增加 255,240 B。一次常速对照里，含 P04 故障重试的跳过样本中位数 112.5 → 192 ms，单独去掉 P04 后为 113 → 196 ms。已撤回拆图、烘焙及相关试验改动，保留 209 张原图集。

**采用的方案。**

1. [点火预读](../../godot/scenes/packing/packing_board_art.gd#L98)按解码后占用从小到大准备。保留慢读间隔、升空停读、快速跳过、减弱动效及离屏暂停约束。单张解码仍是同步工作。
2. [切换后清理](../../godot/scenes/packing/packing_board_art.gd#L117)只留本关需要的姿态，另可保留已在内存且紧接着一关还会使用的旧姿态，上限 4 MiB。无额外预读。P09 有 6 张可以跨过 P10 留给 P11，实际多保留 3,797,376 B，P11 需解码的姿态从 14 降至 8 张。P10 的 8 张新姿态全部是该关独有，仍需读取。末关、返图、刷盘失败与整站释放有独立清理路径。
3. [连续进关](../../godot/scenes/packing/packing_attempt.gd#L83)仍重新读盘和解析。只在同路径、已验证、原字节完全相同的情况下复制相邻关卡的校验摘要。出发关和目标关重新验证，其余逐段比对。没有共享可写存档对象、改存档格式或提前创建下一局。[同长篡改测试](../../godot/tests/packing_attempt_test.gd#L54)验证损坏相邻记录时仍拒写并保留原字节。
4. [刷盘](../../godot/app/boot.gd#L1807)耗尽预算时先让帧。[开局和排队](../../godot/app/boot.gd#L1729)合计达到 4 ms 且还有缺图时，首张留给下一帧。每次让帧后核对航线，完整首帧绘出前保持输入锁定。`packing_orientation_warm` 新增 `attemptMs`、`queueMs`、`pendingAtlases` 和 `splitStart`，另看 `packing_next_painted.flushMs` 与 `packing_atlas_carried.textureBytes`。

**连续进关实测。** 新旧各一轮 P01–P30，使用相同测试配置、关卡解法与操作顺序。自然起飞样本为 P01、P05–P10、P12 共八次。快速跳过共 17 次，单列的 P04 刷盘失败和三次减弱动效不计入。表内交接时间从交接开始到新盘绘出，不含起飞演出。前两列是常速，后两列是 Chromium 四倍 CPU 降速，单位均为 ms。

| 390×844 | 旧包 | 新包 | 降速旧包 | 降速新包 |
| --- | ---: | ---: | ---: | ---: |
| P09→P10 交接 | 14 | 13 | 23 | 14 |
| P10→P11 交接 | 16 | 10 | 22 | 16 |
| 自然起飞交接中位数 | 14 | 13 | 21 | 15.5 |
| 快速跳过交接中位数 | 129 | 100 | 221 | 218 |
| 快速跳过期间，每次最长回调的中位数 | 25 | 22 | 79 | 57 |
| 点火附近 0.62–1.18 秒，八次中的最长回调 | 15 | 11 | 19 | 19 |

320×568 常速下自然交接中位数为 5 → 4 ms，快速跳过为 97 → 94 ms。390 档减弱动效 P13→P14 单次常速为 223 → 245 ms，降速为 270 → 269 ms，需要复测。降速下，快速跳过最长一次回调仍有 124 ms，点火峰值持平。模拟中 P09、P10 都能在起飞前读完，未复现真机只来得及读 4、5 张的压力，不能直接推算手机上的交接收益。

**内存代价。** 本轮最大额外保留 3,958,080 B，未超 4 MiB。390 档的 `scene_render_memory` 纹理采样最大值常速均为 84,845,688 B，降速为 84,713,664 → 86,623,884 B。该事件是离散采样，不覆盖所有瞬间。两档返航姿态缓存均为 3,851,072 B。

### 16.4 回归、交付与剩余

- **原生和资源。** 两轮 Godot 4.7.2 隔离副本执行 `"$GODOT_BIN" --headless --path godot --import`，运行 16 组和 13 组相关测试，含重复回归。第二轮 `packing_draw_cache` 无头模式跳过，改用 GL Compatibility 补跑通过。重复验证星讯缓存、写入失败、同长篡改、旧档、重播、额度、切后台恢复、连点、关卡顺序与帧调度。隔离执行 `node godot/tools/sync_assets.mjs` 后 273 项与工作区一致。`python3 godot/tools/check_contracts.py --assets`、`git diff --check` 和 `node godot/tests/convoy_parity.mjs` 通过，含 60 关、319 个场景和 26 个停靠场景。
- **真实渲染与宿主模拟。** 微信预处理工程通过 station_recovery、station_memory、[packing_idle_warm](../../godot/export/wechat/tests/packing_idle_warm_test.gd#L49)、signal_performance 渲染专项和全部图集检查。29 对相邻关卡共 356 张缺图预测正确，209 张图集、2,016 个姿态与状态组合通过。检查 320×568、390×844 星讯棋盘和来信，纸面、卡槽、印记与操作区均可见。独立 QA 包 `web-flow.cjs 390` 五站通过，重启后五站扫描、续玩及[计时字段](../../godot/export/wechat/tests/web-flow.cjs#L272)校验通过。
- **交接。** [船舱连续进关](../../godot/export/wechat/tests/packing_continue_flow.gd#L63)两档各 29 次首帧完整、首帧绘出前输入锁定，覆盖 P04 刷盘失败、P05 拒写重试、暂停与 P30 回航。两档 P01、P02、P12、P30 结束后共 8 张图与对照包逐字节一致。保留[宪章中的主动操作、成功反馈与中断恢复](../game-design/product/brainstorm/product-manifesto.md#L384)，未改变解法、提示和奖励规则。真实设备的手感与安全区仍待验。
- **构建。** `COLD_BUILD_FULL=1 node --test godot/export/wechat/tests/cold-build.test.mjs` 两项通过。体验包 79 个脚本、QA 包 80 个脚本编译通过。安装后 73 项宿主与导出测试全部通过，六个分包的字节数和 SHA-256 与清单一致。已更新微信体验包（本地生成目录 `godot/export/wechat/generated/project/`），标识 `3f8757d0f37c`。主包 456,298 B 不变，全包 28,429,071 → 28,420,583 B。保留两份开发者本地配置，性能追踪开启、静默预览关闭，体验包不含 QA 流程和测试提示额度。另从安装目录实际启动，确认构建号、性能事件、大厅和船舱航线，宿主记录 0 错误、0 警告。该用例在挂载期间有点击及截图，单次 `wallMs` 为 492 ms，未混入上面的无操作对照。未读写真实存档，未上传或发布。
- **优先复测。** 微信真机核对 `preview_build`，保留原进度冷启三次，查看就绪到挂载间隔和各站扫描。首次打开星讯 S04，同时看两段脚本、长帧和总等待。船舱复走 P09→P11，自然起飞与快速跳过分别记录，补测减弱动效和返航内存。再判断是否值得把星讯首进拆分推广至其他站。
- **未实施。** 11I 星图地图 538 ms 长帧与隐藏图册加载的关联待定位，11J 星讯两次揭信耗时 95、101 ms 待优化，11F-2 星图多轮返航显存待真机复核。原生手机和微信的小屏安全区、后台恢复及三站操作仍需实机覆盖。1B 蒸汽图合并与隐藏立交帧循环继续暂缓。

## 十七、第 11E-3、11I、11I-2 批验收 · 2026-12-12

**结论。** 先落地 11E-3 和 11I，再验证并落地 11I-2。本地星讯、编队地图减少了重复读取，星图地图唤醒和结算时的长回调缩短。小船挂载时间没有稳定改善。微信真机仍需验证，尤其要观察负担是否转移到首次打开画册或最后一块拼图的拖动。

**对照方法。** 真机基线取自 `vconsole_1797064247077.log`，构建号 `3f8757d0f37c`。本地用 Chromium 390×844、DPR 3 运行微信包的实际 WASM 和模拟宿主。新旧交替启动各五次，均恢复同一组 23 个隔离文件，含星讯和编队各 5 关。下表为本地数据，单位 ms。回调耗时不含两次回调之间的休眠时间。对照包 `3b3ad00db319` 和最终重新构建的体验包逐个核对了预处理 GDScript，内容相同。探针只放在临时副本，未进入体验包。

### 17.1 11E-3 · 大厅续玩扫描和地图进度

上版真机从大厅就绪到动效挂载为 2,302 ms。船舱、编队、星讯最长扫描片段分别为 391、407、333 ms。星讯和编队地图又各自创建了 5 个对局，准备进度用时 952、432 ms（日志第 49–59、68、173 行）。

- [拆开目录、脚本依赖和逐关校验](../../godot/app/home_journey.gd#L124)。没有存档时跳过对局脚本。[大厅调度](../../godot/app/boot.gd#L2344)在弹窗、离站或后台时让出执行，已分帧的站点结束后不再固定多等一帧。保存或新扫描可使旧任务失效。单个脚本读取和单份存档验证仍为同步操作。
- [星讯](../../godot/app/boot.gd#L1262)和[编队](../../godot/app/boot.gd#L727)只复用[校验过的地图摘要](../../godot/app/home_journey.gd#L162)。核对路径和原字节 SHA-256，不共享可写对局。写入失败、待确认回执、待领手势或授权等情况走原校验路径。成功保存时注销对应摘要，选关后仍完整校验。回归覆盖[同长篡改阻断过期解锁](../../godot/tests/boot_test.gd#L456)和[60 份编队存档及中途保存](../../godot/tests/home_journey_slice_test.gd#L44)。
- `home_journey_scan` 新增 `catalogMs`、`reads`、`recordsMs`、`maxRecordMs`。新版 `beginMs` 只到第一次检查点，不能直接和旧版首段比较。船舱的对局脚本读数含配置文件打开，星图含关卡索引建立。地图看 `station_route_prepare.progressMs / mapSummaries / liveAttempts`。

| 本地指标 | 上版 | 本轮 |
| --- | ---: | ---: |
| 每次启动取五站中最慢扫描片段，再取五次中位数 | 25 | 19 |
| 五站实际扫描时间之和，中位数 | 156 | 149 |
| 大厅就绪到扫描结束，中位数 | 352 | 334 |
| 大厅就绪到小船动效挂载，中位数 | 307 | 318 |
| 就绪后 650 ms 内最长回调，中位数 | 26 | 29 |
| 动效挂载后 300 ms 内最长回调，中位数 | 11 | 11 |
| 星讯单次，准备进度 / 遮罩绘出至地图绘出 | 112 / 677 | 18 / 591 |
| 编队单次，准备进度 / 遮罩绘出至地图绘出 | 86 / 650 | 35 / 597 |

两张地图各复用 5 份摘要，地图阶段的完整对局数均从 5 降至 0。单次地图数据只说明这组存档下的变化。另试过更宽的动效上传调度条件，挂载间隔中位数为 301 ms，但启动窗口最长回调为 31 ms，扫描结束为 353 ms，未采用。小船曲线和帧率目标保持原样。

### 17.2 11I · 星图地图不再后台创建隐藏画册

真机上版 527 ms 的长回调位于星图地图绘出后约 2.06 秒（第 110–112 行）。空闲地图可停止出帧，排队的画册预热可能在下次触摸时才执行。临时探针在旧包唤醒时测到脚本加载和画册创建，原真机日志没有函数级计时，不能将 527 ms 全部归给它。

[微信地图](../../godot/app/boot.gd#L545)保留原封面。首次从地图打开画册，或从结算打开壁纸、明信片时，[复用转场并分帧准备](../../godot/app/boot.gd#L1094)，进入目标加载前允许取消。站内重开复用同一个画册，返航时释放，原生端沿用原有预热。补测了[连点、取消、重入、结算原画恢复](../../godot/export/wechat/tests/station_recovery_test.gd#L103)。

- 地图绘出 1.9 秒后触碰空白，在绘出后 1.6–3.25 秒内统计最长回调。三轮上版为 40、40、50 ms，本轮为 1、1、1 ms。
- 成本移到主动打开画册。首次 `chart_album_prepare.durationMs` 为 189、173、190 ms，遮罩绘出到画册绘出为 201、183、201 ms。单步仍可到 46 ms。最终安装包再测一次，两项分别为 190、204 ms。真机需分别检查空白唤醒和首次打开的等待。

### 17.3 11I-2 · 星图收尾与下一幅预览

上版真机 J06、J07 在 `chart_finish` 后约 2.49、2.46 秒出现 160、148 ms 长回调。临时对照固定前两项改造，单独开关预览优化。倒数第二块走实际拖放，给最后一块留出至少 750 ms，然后完成拼图并播放同一段演出。每关各测一次，不能代表快速连放。

[倒数第二块吸附后](../../godot/scenes/star-chart-puzzle/chart_board.gd#L2249)等到棋盘静止再读下一幅，最多多持有一张。新触摸、切后台或离开棋盘可在读取前取消。快速完成时保留结算首绘后的兜底，只重绘预览所在画布。重开、切关和覆盖时撤销旧任务。未改变演出时长、结算条件、奖励、续玩或下一关画面。新增[预览生命周期回归](../../godot/export/wechat/tests/chart_performance_test.gd#L169)和[结算首帧计时](../../godot/scenes/star-chart-puzzle/chart_board.gd#L793)。

| 本地指标 | J06 对照 → 本轮 | J07 对照 → 本轮 |
| --- | ---: | ---: |
| 结算刷新开始至首次绘出 | 11 → 7 | 8 → 3 |
| 结算开始后 180 ms 内最长回调，含跨入起点的回调 | 29 → 7 | 32 → 4 |
| 预览读图，结算阶段 → 最后一块前的空闲阶段 | 23 → 21 | 25 → 14 |

读图仍占用主线程。本轮两关均为 `chart_preview_ready.phase=idle` 和 `chart_result_ready.previewReady=true`。真机需结合 `readMs`、`refreshMs`、`firstFrameMs` 和长回调时间点，比较连放、短暂停顿与减弱动效，防止卡顿提前发生在最后一次触摸。

### 17.4 回归、交付和剩余

- **资源与数据。** 隔离副本运行 `node godot/tools/sync_assets.mjs`，273 项与工作区一致。Godot 4.7.2 执行 `"$GODOT_BIN" --headless --path godot --import`，`python3 godot/tools/check_contracts.py --assets`、`git diff --check` 和 `node godot/tests/convoy_parity.mjs` 通过，含 60 关、319 个场景和 26 个停靠场景。未读写真实存档，未改美术源、场景树、存档格式或关卡规则。保留[宪章要求的主动操作、成功反馈和中断恢复](../game-design/product/brainstorm/product-manifesto.md#L384)。
- **功能与渲染。** 相关原生回归覆盖大厅、五站续玩、星讯与编队存档、星图棋盘、提示、重播、结果和画册。预处理工程的 `station_recovery`、`chart_performance` 通过。无头模式跳过的小船遮罩像素已用 GL Compatibility 补跑通过。星图双屏 320×568、390×844 渲染检查通过。预处理工程按 `station_memory_test.gd -- --chart-returns` 连续返航十轮，首末轮大厅均 101 个节点、0 孤儿节点、纹理 39,550,595 B。这是本机渲染结果。
- **构建与宿主。** 初次沙箱执行有 macOS 证书读取报错，换用隔离数据目录在沙箱外重跑导入、构建及关键测试通过。体验包 79 个脚本、单独 QA 包 80 个脚本编译通过。`COLD_BUILD_FULL=1 node --test godot/export/wechat/tests/cold-build.test.mjs` 两项和其余 73 项宿主测试通过。冷、热包按内容和允许的生成 UID 差异核对。独立 QA 的 `web-flow.cjs 390` 验证五站、失败重试、重启及[扫描字段](../../godot/export/wechat/tests/web-flow.cjs#L272)，三次注入的星讯写失败告警符合预期。
- **体验包。** 微信开发者工具目录（本地生成目录 `godot/export/wechat/generated/project/`） 的 `preview_build` 为 `77d9b1bc5c25`。主包 456,298 B 不变，全包 28,420,583 → 28,425,319 B，增加 4,736 B。六个分包大小和 SHA-256 已核对。保留两份开发者配置，性能追踪开启，静默预览关闭，无 QA 流程和测试额度。安装后分别启动验证船舱航线、星图地图和画册，均 0 宿主错误、0 警告。未上传或发布。
- **下一轮。** 同一部手机保留进度冷启三次，观察小船、五站扫描和星讯、编队地图。星图先停留两秒触摸空白，再主动进画册。J06、J07 分别慢放和连放最后两块。待处理的还有 11J 星讯揭信、11A-4 星讯首进同关对照、11H-3 船舱交接末段、11F-2 星图多轮返航真机显存，以及实体小屏安全区、后台恢复。1B 蒸汽图合并和隐藏立交帧循环继续暂缓。

## 十八、第 11I-3、11I-4、11E-4 批验收 · 2026-12-12

**结论。** 按约定先收紧星图重玩的即时写盘范围，替换微信结算预览和画册列表的图片，再减少大厅恢复星讯、编队存档时的重复检查。星图预览和星讯恢复的本地收益最明确。代价是全包增加 482,392 B，点“继续”后才读取下一关大图。需在同一部手机上复测切关手感、首次画册和小船启动。

**对照范围。** 真机基线为 `vconsole_1797067163348.log` 第 4 行的 `77d9b1bc5c25`。新数据取自隔离存档、Godot 4.7.2 和本机 Chromium 的微信 WASM 模拟宿主。下表耗时单位均为 ms。真机与本机的绝对值分开看。

### 18.1 11I-3 · 星图重玩减少即时写盘

旧日志 J06、J07（第 117–165、167–205 行）排除重玩起点、通关和签收后，分别有 28、23 次主档即时提交，记录的写盘时间合计 358、299 ms。重开会保留已签收标志供撤销使用。过去只要这个标志为真，普通操作也要求宿主同步写文件。

- [星图保存](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L1109)改为比较签收状态是否变化，普通编辑复用[微信已有的 300 ms 合并队列](../../godot/export/wechat/host/saves.js#L81)。[已签收后的重开](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L376)、[新揭示的提示](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L661)、手势授权与领取、通关、签收仍即时提交。保留原字节核对、回读、独立恢复副本和失败重试。
- 在模拟宿主首次通关、签收、冷启后，通过[真实关卡入口重玩 J01](../../godot/export/wechat/tests/qa_flow.gd#L71)。选中和旋转触发的即时主档提交从 2 次降为 0 次。旧包在新增断言处失败，修复后[主动刷盘并核对最新版本](../../godot/export/wechat/tests/web-flow.cjs#L277)通过，本次为 13。正常退出、切后台、关键写入和重试沿用[宿主回归](../../godot/export/wechat/tests/host.test.cjs#L285)。
- `save_file_committed` 只记录即时提交。队列最终仍会写盘，间隔较长的操作也可能分开写。合并窗口内被强杀可能丢失尚未刷出的普通操作。这 657 ms 是旧样本的累计开销，不能当作新版已节省时间。

### 18.2 11I-4 · 星图预览与原画分开加载

上版真机在第 104、150、192 行读取 J08、J06、J07 的下一幅预览分别用了 151、145、135 ms。虽然读取移到了最后一块之前，仍有机会卡住拖动。

- [微信预处理](../../godot/export/wechat/prepare.mjs#L131)从资源同步链路的同一批原画派生 30 张最长边 192 px 的预览。仅在隔离导出目录生成，只有星图分包携带[导入映射及纹理](../../godot/export/wechat/tests/ownership.test.mjs#L31)。无新增手工维护的运行素材或第二套图源。
- [结算预览](../../godot/scenes/star-chart-puzzle/chart_board.gd#L2307)与[画册可见卡片](../../godot/scenes/star-chart-puzzle/chart_album.gd#L655)共用小图。[实际拼图](../../godot/scenes/star-chart-puzzle/chart_board.gd#L534)、[壁纸和明信片](../../godot/scenes/star-chart-puzzle/chart_album.gd#L254)继续使用原画。未改航线封面、原生大图复用方式、拼图规则或演出时长。
- 固定 11I-3，使用临时测量包完成前置关卡，在倒数第二块与最后一块之间留出至少 750 ms。每种尺寸、每个版本各走一遍，DPR 3。实际查看两档结算和画册截图，构图与裁切保持，画册细节略软。快速连放仍需真机覆盖。

| 本地指标 | 320×568 对照 → 本轮 | 390×844 对照 → 本轮 |
| --- | ---: | ---: |
| J06 / J07 下一幅预览读取 | 23 / 20 → 3 / 3 | 20 / 19 → 3 / 3 |
| J06 / J07 结算刷新到首绘 | 11 / 8 → 14 / 7 | 13 / 8 → 12 / 9 |
| 画册可见卡片累计读图，分别为 6、7 张 | 82 → 15 | 79 → 23 |
| J06 点击继续到 J07 首绘 | 28 → 43 | 26 → 45 |

画册数字只统计卡片读图。安装后冷开画册的 `chart_album_prepare.durationMs` 仍有 189 ms。J07 棋盘实测读取宽 768 px 的原图，继续后的等待增加 15–19 ms。新增 [`chart_next_painted`](../../godot/app/boot.gd#L1243) 从开始处理返回与签收计时，`openMs` 截至下一关打开，`firstFrameMs` 截至首帧绘出。两者共享起点。独立 QA 已核对 J02，分别是 14、21 ms。

### 18.3 11E-4 · 减少大厅历史进度校验开销

上版真机从大厅就绪到小船挂载相隔 1,714 ms。星讯和编队的 `recordsMs` 分别为 1,026、589 ms，最慢单份记录为 194、106 ms（第 49–57 行）。两站的脚本载入也各有约 270 ms，本批保留原加载调度。

- [星讯检查](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L186)在一次校验内只计算一次每张牌的占格，用占格表检查重叠。[恢复存档](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L1106)仍重算接缝、连通和几何，完整比对后才复用结果。无报告的撤销历史也检查重叠。补测了[伪造胜利报告](../../godot/tests/signal_attempt_test.gd#L70)、错类型及原字节保护。
- [编队](../../godot/scenes/starport-convoy/convoy_attempt.gd#L955)的胜利轨道与已完成重开历史只做一次[模拟入口的轨道校验](../../godot/scenes/starport-convoy/convoy_model.gd#L236)，仍须模拟成功。未完成的重开历史保留独立校验。[非法胜利轨道与重开历史](../../godot/tests/convoy_attempt_test.gd#L283)均会被拒绝。两站都不跨存档缓存校验结果。

在 390×844、DPR 3 下，固定 11I-3、11I-4，对照包 `122f95f2b3ac` 和最终包 `9c762621bf57` 交替冷启各 5 次，每次恢复同一组 23 个隔离文件，含星讯和编队各 5 关。每列均取 5 次中位数。

| 本地指标 | 11E-4 前 | 最终包 |
| --- | ---: | ---: |
| 星讯历史总耗时 / 最慢单份 | 32 / 7 | 9 / 2 |
| 编队历史总耗时 / 最慢单份 | 19 / 4 | 18 / 4 |
| 五站实际扫描时间之和 | 158 | 132 |
| 大厅就绪到扫描结束 | 364 | 277 |
| 每次启动取五站最慢扫描片段 | 20 | 20 |
| 大厅就绪到小船挂载 | 340 | 304 |
| 大厅就绪后 650 ms 内最长回调 | 30 | 30 |
| 小船挂载后 300 ms 内最长回调 | 12 | 11 |

较早一轮 5 组对照（加入非字典报告拦截前）中，五站实际扫描为 150 → 129，最慢扫描片段为 18 → 18，小船挂载为 308 → 303。两轮都主要降低了星讯累计开销。编队、最慢回调和小船实际观感仍需真机确认。

### 18.4 验收与下一轮

- **工程与数据。** `node godot/tools/sync_assets.mjs` 同步 273 个运行文件，`python3 godot/tools/check_contracts.py --assets` 与 `git diff --check` 通过。原生工程副本通过 `"$GODOT_BIN" --headless --path godot --import`，以 `--script res://tests/<名称>_test.gd` 验证星图存档、重玩、手势、提示、结算、画册与壁纸，星讯和编队的存档、手势、提示与恢复，以及大厅续玩、分帧、启动、下一关。编队对照初次缺少隔离目录中的 `stop-levels.json`，补齐同版输入后 `node godot/tests/convoy_parity.mjs` 通过 60 关、319 个场景、2,598 帧和 26 个停靠场景、136 帧。未接触真实存档。
- **渲染与生命周期。** 去掉临时自动导航后，最终微信预处理工程通过 `station_recovery_test.gd` 和 `chart_performance_test.gd`。本机 GL Compatibility 的 `chart_performance_test.gd -- --render-only` 双屏通过。`station_memory_test.gd -- --chart-returns` 返航 10 轮，大厅均为 101 个节点、0 个孤儿节点、纹理 39,550,595 B。渲染缓冲从首轮 14,942,068 B 升至第二轮 19,202,452 B，至第十轮稳定。实体微信仍待复测。
- **构建与宿主。** `COLD_BUILD_FULL=1 node --test godot/export/wechat/tests/cold-build.test.mjs` 两项通过，覆盖微信与 Web。其余 74 项宿主测试通过。独立 QA 包的 `web-flow.cjs 390` 通过五站、回执失败重试、冷启恢复和重玩。首次加测下一关首绘时，脚本在绘出前返回，改为等待 `frame_post_draw` 后重跑通过。三次注入的星讯写失败告警符合预期。
- **体验包。** 微信开发者工具目录（本地生成目录 `godot/export/wechat/generated/project/`） 的 `preview_build` 为 `9c762621bf57`。主包仍为 456,298 B，星图分包从 6,276,209 增至 6,756,025 B，全包从 28,425,319 增至 28,907,711 B。已核对六个分包大小和 SHA-256，保留两份开发者配置和性能追踪，关闭静默预览，未带 QA 或测试额度。安装后再启船舱航线、星图地图和画册，均为 0 宿主错误、0 告警。未上传或发布。
- **产品边界。** 对应宪章的低成本离开与恢复、确定性解题和保留旅途成果。以重玩后刷盘、伪造记录拒绝、编队逐帧对照和原画路径断言验证。未调整判胜、额度、已获成果或签收规则。
- **真机优先。** 同机同进度冷启三次，核对版本号、`home_journey_scan` 和小船挂载。J06、J07 重玩时分别慢放与连放最后两块，留意拖动、点击继续和画册手感。对照 `save_file_committed`、`save_sync_failed`、`chart_preview_ready.readMs`、`chart_next_painted.firstFrameMs`，再切后台返回检查进度。首次画册和连续返航单独记录。
- **未实施。** 11H-4 船舱航线地图（旧日志第 256 行，准备 718 ms）、11H-3 船舱 P11 → P12（第 283 行，首绘 406 ms）、11A-4 星讯同关首进及可操作后 348 ms 长帧（第 226–231 行）、11J 星讯揭信（第 236 行）和 11F-2 多轮返航真机显存。实体小屏安全区和后台恢复仍需实测。1B 蒸汽图合并、隐藏立交帧循环继续暂缓。

## 十九、第 11H-4、11H-3、11A-4、11J 批验收 · 2026-12-12

**体验包已更新为 `59da8a71c878`。** 船舱航线减少了集中加载，遮罩下总等待在两轮对照中有升有降。星讯揭信前后的卡顿在本机减轻，首进仍主要耗在脚本加载。四批一起交给同一部手机复测。

**测量口径。** 真机参照为 `vconsole_1797067163348.log` 的 `77d9b1bc5c25`。以下前后数据均为本机 Godot 4.7.2、Chromium 微信 WASM 宿主、隔离存档，默认 390×844、DPR 3，耗时单位为 ms。回调记录的是宿主执行引擎一帧所用的时间，不含空闲等待。实机与本机数值不能直接相减。

### 19.1 11H-4 · 船舱航线地图

旧日志第 256 行的 `setupMs=718` 发生在已统计的 385 ms 纹理读取之后。原来实例化航线还会同步读七张装饰图。把它们列入[场景依赖](../../godot/scenes/packing/packing_route.tscn#L9)，[航线入口](../../godot/app/boot.gd#L1441)在转场遮罩下分帧读取脚本、图层、轨道、地图和场景，仅持有到地图接手。[微信蒸汽替换](../../godot/export/wechat/prepare.mjs#L73)跟到场景引用，原生资源仍保留。

同一份 23 文件存档，在旧包 `9c762621bf57` 和安装后的体验包上交替冷启各 3 次。各列取中位数，从船舱分包挂载成功量到航线首绘。

| 航线指标 | 旧包 | 体验包 |
| --- | ---: | ---: |
| 挂载到首绘 | 214 | 192 |
| 此间启动的最长回调 | 68 | 30 |
| 实例化与进度装配 `setupMs` | 59 | 2 |
| 计入预读的纹理耗时 `textureMs` | 49 | 55 |

有一部分工作从装配移入了预读，纹理计数由 13 增到 21，不能把 `setupMs` 差值算作节省的等待。此前同一存档试过每 4 ms 让出一帧，总等待 181 → 230。仅把遮罩下的纹理预算调到 8 ms 后为 196，脚本与可操作棋盘仍用 4 ms。另一次安装后对照为 181 → 198，最长回调 70 → 23。两轮峰值都降低，无法断言进图一定更快。单次解码无法中断，预算并非硬上限。用 `packing_route_prepare.resources`、`maxSliceMs`、`maxReadMs` 定位余下峰值。

### 19.2 11H-3 · P11 起飞到 P12 首绘

旧日志第 281–283 行只提前读了 5 张，交接还剩 7 张，占 343 ms，交接至首绘共 406 ms。[起飞末段](../../godot/scenes/packing/packing_board.gd#L145)利用普通起飞中船离开后、余光渐暗的 1.91–2.00 秒。仅在点火阶段已有读图样本、剩余时间超过最慢一次读取加一帧时，沿用[原有读图间隔](../../godot/scenes/packing/packing_board.gd#L672)。升空、盛大起飞的天空摇镜、减弱动效和跳过不额外等待。下一张仍可能比估计慢。

- 独立 QA 包跑完 30 关，29 次跨关首绘仍锁输入，覆盖拒写、刷盘失败、跳过和减弱动效。常速 P11 两版都已提前读满 12 张，交接均为 13。
- 仅在 P11 点继续到 P12 首绘期间将 Chromium CPU 限速设为 9 倍，前后各一次。新版末段多读 1 张，交接余量 4 → 3，补图 140 → 103，交接到首绘 174 → 139，含起飞全程 2,168 → 2,134。最慢单张均为 30。单次压力样本只验证机制，不预测手机收益。
- [边界回归](../../godot/export/wechat/tests/packing_idle_warm_test.gd#L80)覆盖余光前、末段余量不足及跨关缓存上限，30 关合计 356 张待补图，0 失败。

### 19.3 11A-4 · S07 同关首进

旧日志第 226 行准备 2,317，其中控制脚本 808、视图脚本 535。第 231 行记录 348 的长帧，单凭该窗口无法确定是哪一步。独立 QA 用前六关解法逐关通关并签收，再经正式入口首次打开 S07。实测最慢的后续读图是空白信纸。只在[微信导入链路](../../godot/export/wechat/prepare.mjs#L120)将信纸从 1152×1440 限到 640×800，保留原生尺寸和独立绘制的文字、印章。[预热报告](../../godot/scenes/star-letter-weaving/signal_board.gd#L335)只上报当前对局已完成的读图。

| 同关对照，各 3 次中位数 | 改前 | 11A-4 + 11J |
| --- | ---: | ---: |
| 遮罩首绘到棋盘首绘 | 326 | 325 |
| 此间最长回调，控制脚本加载 | 47 | 51 |
| 棋盘首绘后 50–1,500 ms 最长回调 | 29 | 9 |
| 空白信纸读取 | 28 | 7 |
| 揭信判定与保存 / 画面准备 | 8 / 4 | 3 / 2 |
| 包含揭信事件的整次回调 | 26 | 12 |

**首进总等待基本持平，加载峰值略升。** 试拆两份脚本预读也未见改善，未保留。现有数据支持减少首绘之后的解码开销。真机 348 ms 长帧是否同源仍待确认。

### 19.4 11J · 星讯揭信与进度确认

[落盘](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L1265)只在同步写入期间借用当前棋盘、撤销历史、胜利和签收数据，省去写前深拷贝。仍检查文件归属，写临时文件、替换、解析回读并[核对整份记录、手势与尝试身份](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L1246)。通过后只保留回读快照，失败从已确认字节恢复。补测[棋盘和历史编辑不影响确认快照](../../godot/tests/signal_attempt_test.gd#L139)。

[揭信](../../godot/scenes/star-letter-weaving/signal_board.gd#L1568)去掉倒计时结束时的重复刷新。[静态缓存](../../godot/scenes/star-letter-weaving/signal_board_view.gd#L286)跳过隐藏的空白纸面、底栏和信件阶段的托盘，清空对应键，返回棋盘时重绘。手动、自动、减弱动效及中断恢复均已回归。新增 `signal_read_painted.firstFrameMs` 等当前对局真正绘完第一帧才上报，S07 三次为 16、11、12。它与上表的整次回调起点不同。

### 19.5 验证、交付与剩余工作

- **资源与原生。** `node godot/tools/sync_assets.mjs` 同步 273 个运行文件，与改前逐文件对照无变化。`python3 -B godot/tools/check_contracts.py --assets`、`git diff --check` 通过。隔离工程执行 `"$GODOT_BIN" --headless --path godot --import` 和 `--script res://tests/<名称>_test.gd`，覆盖启动、大厅进度、四站存档持久性、船舱航线、起飞、顺序、旋转、菜单、绘制缓存、下一关，星讯存档、棋盘、手势、额度、提示、交接和扩展关。未改动关卡、提示配置、解锁规则或存档格式。
- **画面与体验边界。** GL Compatibility 运行 `packing_route_test.gd`，320×568、390×844、430×932 共 54 张前后 PNG 逐字节相同。`signal_performance_test.gd -- --render-only` 双屏通过。实看 320×568 与 390×844 的微信模拟 S07 棋盘、揭信画面，无新裁切，纸纹略柔。对应宪章的确定性解题、可离开再恢复、保留旅途成果，以同关解法、坏档保护、拒写重试和重启签收验证。实体屏幕的纸纹与手感待核对。
- **微信回归。** 在体验包预处理工程运行 `station_recovery`、`packing_idle_warm`、`signal_performance`，三项通过。`frame_activity` 初次从导出副本运行缺少源路径，改在原生工程副本通过。独立连续进关脚本起初缺少测试提示开关，仅在专项 QA 包补齐后跑通。体验包不带该开关。
- **宿主验证。** `node --test` 运行除冷构建外的 74 项微信宿主测试，全部通过，无跳过。独立 QA 的 `QA=1 node godot/export/wechat/tests/web-flow.cjs 390` 暴露出测试过早切关，信纸已读但当局报告被取消。[测试驱动](../../godot/export/wechat/tests/qa_flow.gd#L142)现在等待预热结束，且[只接受 S01 的信纸记录](../../godot/export/wechat/tests/web-flow.cjs#L216)。重跑通过五站、回执拒写重试、冷启恢复与重玩，0 错误，3 次预期的星讯写失败告警。
- **构建限制。** `COLD_BUILD_FULL=1 node --test godot/export/wechat/tests/cold-build.test.mjs` 两次都通过微信冷、热包对照，之后分别在 [Web 导入](../../godot/export/web/build.mjs#L139)的热、冷副本发生 Godot 工作线程 `SIGSEGV`。第三次仅为临时 Web 工程的导入步骤设置 `editor/import/use_multiple_threads=false`，导出前移除，完整两项通过。未改仓库构建设置，默认并行导入的稳定性仍待排查。
- **交付。** 微信开发者工具目录（本地生成目录 `godot/export/wechat/generated/project/`） 的 `preview_build` 为 `59da8a71c878`。主包 456,297 B，星讯分包 1,022,342 → 984,678 B，全包 28,907,711 → 28,871,150 B，净减 36,561 B。核对六份分包大小与 SHA-256，保留两份开发者配置，性能追踪开启、静默预览关闭，不含 QA 自动流程或测试额度。安装后空档启动及有档进入星讯、船舱航线，0 宿主错误、0 告警。未接触玩家存档，未上传、提审或发布。

**一次真机体验建议**

1. 保留进度，同机冷启三次，核对版本、小船开始动的时机与流畅度，留意后台切回。
2. 首次进船舱航线。P11 → P12 各试一次自然起飞和快速跳过，观察余光、下一关首绘及能否立即操作。对照 `packing_takeoff_warm.tailAtlases`、`packing_orientation_warm.pendingAtlases`、`packing_next_painted.durationMs`。
3. 星讯先开 S07，分别留意遮罩、棋盘出现后的前两秒、最后一张牌落下和揭信。对照 `station_board_prepare`、`signal_read_prewarm`、`station_action`、`signal_read_painted`。提前离开可能取消当局预热报告。
4. 星图 J06、J07 最后两块分别慢放和连放，点继续并首次打开画册。重复进关、回地图、返大厅，比较相同阶段的 `scene_render_memory`，补齐 11F-2 真机显存趋势。实体小屏与安全区仍待验证。1B 蒸汽图合并和隐藏立交帧循环继续暂缓。

## 二十、第 11K、11E-5、11I-5、11J-2 批验收 · 2026-12-12

**结论**　四批均已实施并在本地验证。进度恢复和画册有可复现的重复工作，已删去。首次打开棋盘的长回调、原画读取和揭信手感仍需用新版真机日志判断。以下真机基线来自 `vconsole_1797071429655.log`，版本 `59da8a71c878`。新包 `d189bed021b1` 的数据来自本地 Godot 4.7.2 和 Chromium 中运行的微信 WASM 包。

### 20.1 11K · 棋盘首次打开

旧机日志第 79、133 行，星图 J09 准备 2,071 ms，脚本读取合计 1,628 ms，单个控制器 760 ms。星讯 S08 相应为 2,311、1,902、812 ms。星图还读了 178 ms 的船舱画板脚本。同步加载只能在两次读取之间让出一帧。

- [入口依赖清单](../../godot/app/boot.gd#L1501)只在进船舱时准备船舱画板与专用手势。星讯、星图和编队按需使用[共用手型、提示按钮和虚线](../../godot/shared/gesture_paint.gd#L1)，星图手势先于控制器读取。补了[启动依赖检查](../../godot/tests/boot_test.gd#L378)和[分包归属检查](../../godot/export/wechat/tests/cold-build.test.mjs#L143)。首轮星讯测试找到了原先借用的船舱虚线，已一并迁出。
- [船舱烘焙](../../godot/export/wechat/packing-export.mjs#L46)复用同一份虚线算法，只在提取出的绘制函数内去掉依赖对局的形状缓存。独立测试先发现缓存变量未定义，后因缺少提示求解器超时。[隔离工程](../../godot/export/wechat/packing-partner-test.mjs#L14)补齐依赖后通过 30 关、2,016 项姿态与状态检查、209 张图集和 107 次跨关缓存命中。正式预处理不再临时改写和还原对局脚本。
- 比较了三种脚本导出设置。QA 对照包的压缩字节码为 28,960,717 B，未压缩字节码为 32,094,495 B，超过[本项目 30,000,000 B 上限](../../godot/export/wechat/build.mjs#L197)，源码为 29,312,014 B。后两种各试一次，J02 / S06 最长回调分别为 50 / 47、47 / 47 ms，未见稳定优势。保留原压缩设置。

以下用 390×844、DPR 3、同一份 23 文件隔离进度，分别采 3 次中位数。两版都先看画册 J01。等待从转场遮罩绘完算到目标首绘，回调取该区间内启动的宿主回调最长值。前后关卡相同，和手机上的 J09、S08 分开看。

| 11K 单项对照，ms | 脚本读取合计 | 棋盘准备 | 最长回调 | 遮罩至首绘 |
| --- | ---: | ---: | ---: | ---: |
| 星图 J02 | 108 → 98 | 215 → 216 | 49 → 49 | 270 → 268 |
| 星讯 S06 | 119 → 115 | 215 → 215 | 48 → 49 | 270 → 268 |

核心包已卸下船舱专用绘制。首进总等待和最长回调基本持平，无法据此确认真机长帧消失。

### 20.2 11E-5 · 大厅恢复与小船动效

旧机日志第 49–57 行，大厅就绪到小船挂载 1,668 ms，五站扫描累计工作 2,417 ms。编队读档花了 585 ms，最慢单档 107 ms。扫描和动效加载有交叠，累计工作不能直接加到等待上。

[编队对局](../../godot/scenes/starport-convoy/convoy_attempt.gd#L153)从关卡定义计算一次初始提示步数。初始化、旧档补账、额度校验和提示预检复用该值，实际修复路径仍看当前摆法。[完整历史校验](../../godot/scenes/starport-convoy/convoy_attempt.gd#L927)通过后，已完成对局和恢复的未签收结果复用胜利模拟。可变播放数据独立复制，重玩中的布局单独验证。[回归](../../godot/tests/convoy_attempt_test.gd#L181)覆盖伪造步数、非法历史、恢复后修改回放以及旧档未签收。未调整额度、回执身份或存档格式。

固定 11K，取同一轮交替冷启各 5 次中位数，包含星讯和编队各 5 个已完成关卡。编队记录合计 **18 → 12 ms**，最慢单档 **4 → 2 ms**，编队工作时间 45 → 38 ms，五站合计 131 → 122 ms。大厅就绪到小船挂载 330 → 301 ms。单独复用模拟未测得稳定收益，主要改善出现在去掉重复求解之后。

另用最终包与两种仅在临时副本生效的顺序各跑 3 次。前三列为从宿主启动算起的时间点，末列取挂载后 650 ms 内开始的最长回调，每列独立取中位数。

| 加载顺序，ms | 大厅就绪 | 小船挂载 | 五站扫描完成 | 挂载后最长回调 |
| --- | ---: | ---: | ---: | ---: |
| 保留现有交错加载 | 860 | 1,194 | 1,122 | 11 |
| 小船挂载后才开始读档 | 858 | 1,086 | 1,375 | 30 |
| 全部读档后才走大厅就绪和小船加载 | 1,139 | 1,359 | 1,137 | 11 |

先挂载小船能让它早动，但紧接着会遇到更长的回调。等全部读完再显示又推迟了大厅就绪。因此保留交错加载。该设备模拟中五站扫描早于小船挂载完成，旧手机的顺序相反，需单独复测。

### 20.3 11I-5 · 画册作品详情

旧机日志第 73–76 行，画册准备 1,082 ms。随后有一次 264 ms 长回调靠近翻页音效，当时没有独立的详情计时，无法认定是解码耗时。

[进入预览](../../godot/scenes/star-chart-puzzle/chart_album.gd#L236)时，布局已经触发刷新。取消紧随其后的第二次刷新，并让首次时钟更新并入同一轮绘制。计时器和回到前台仍可单独刷新。原生[新增断言](../../godot/export/wechat/tests/chart_performance_test.gd#L691)在旧实现中发现页面、标题和按钮重复准备，现各一次。列表继续使用缩略图，详情和壁纸使用原画，保存仍输出 1080×2340。未在后台遍历原画或降低清晰度。

- 新增 `chart_detail_painted`，含关卡、来源、原画缓存命中、准备、读取、布局、音效和到首绘的剩余时间。退出重开时按访问代次丢弃旧帧。隔离 QA 连续打开、返回、再打开 J01，只收到一次有效首绘，命中缓存，读取为 0 ms。
- 临时测试仅给画册传入 J01、J09 展示列表，保留 J01 封面，验证未缓存的 J09。390×844 各 3 次，触发后 240 ms 内最长宿主回调中位数 **33 → 33 ms**。新版从请求到首绘中位数 99 ms，其中读图 14 ms、布局 5 ms、到绘完的剩余时间 80 ms。测试驱动在宿主计时回调中打开详情，剩余时间包含等待下一次调度，不能当成 GPU 耗时。320×568 各一次，最长回调 28 → 30 ms。先保留同步原画语义，待手机分段数据再决定是否分帧。

### 20.4 11J-2 · 星讯揭信与操作期间的预热

旧机日志第 138、148–150 行，信纸预热单次 106 ms。之后的揭信首绘也为 106 ms，其中判定及存档 49 ms、画面准备 23 ms。两次耗时发生在不同阶段。

- [贴图预热](../../godot/scenes/star-letter-weaving/signal_board.gd#L336)在手指按住或多指操作时等待，松手后沿原队列继续，每帧最多读一张。失活、换局、进入揭信时按原代次取消。旧实现按住六帧仍读了四张图，新增[按住与取消回归](../../godot/export/wechat/tests/signal_performance_test.gd#L875)已通过。已经开始的单次同步解码无法中断。
- [判定与写入](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L347)保留同步写入和回读确认。[揭信上报](../../godot/scenes/star-letter-weaving/signal_board.gd#L1572)保留 `station_action.resolveMs/setupMs`，分列 `judgeMs/saveMs/layoutMs/progressMs/ceremonyMs/refreshMs` 和 `saved`。保存时间包括所有权检查、序列化、替换、回读和同步通知。新增 `signal_read_painted.toDrawMs`，含提交后等待及绘制，和总计 `firstFrameMs` 分开看。
- S06 同一自动解法，390×844 各 3 次，首绘中位数 **14 → 10 ms**，320×568 各一次为 21 → 10 ms。样本较少，不能断言真机改善幅度。看过两个尺寸的 J09 详情、S06 棋盘和揭信画面，未见新增裁切。正常流程、模拟写失败和冷启后的签收恢复分开检查。

### 20.5 验证、交付与剩余工作

- **资源和规则**　`node godot/tools/sync_assets.mjs` 同步 273 个文件。运行资产及导入元数据无新增改动。`python3 -B godot/tools/check_contracts.py --assets`、`node godot/tools/import_staging_levels.mjs --slice full --check`、`node godot/tests/staging_contract.mjs`、`git diff --check` 通过。未调整关卡顺序、解法、存档身份、首通条件或提示额度。
- **原生隔离回归**　运行 `"$GODOT_BIN" --headless --path godot --import` 与受影响的 `--script res://tests/<名称>_test.gd`。启动与下一关、大厅扫描与取消、四站手势、编队重进与回放、星图画册与 JPG 导出、星讯揭信、拒写重试与交接均通过。星图整组首次超时，增加独立时限后棋盘及重玩通过。`convoy_stop_test.gd` 单独启动缺少输入参数超时，第一次改用对照脚本时隔离目录缺少 `stop-levels.json`。补齐后 `node godot/tests/convoy_parity.mjs` 通过 60 关、319 场景、566 次编辑、2,598 帧及停靠 26 场景、136 帧。GL Compatibility 下星图、星讯 `--render-only` 均通过。宪章中的确定性解题、离开后恢复和保留旅途成果，分别以逐帧对照、坏档与回执恢复、原画导出验证。
- **微信与 Web**　`node godot/export/wechat/packing-partner-test.mjs` 通过。原生副本运行 `frame_activity`，体验包预处理副本运行 `station_recovery`、`packing_idle_warm`、`signal_performance`、`chart_performance`，均通过。宿主 `node --test` 74 项通过，无跳过。另跑 `COLD_BUILD_FULL=1 node --test godot/export/wechat/tests/cold-build.test.mjs` 两项通过，沿用第十九节的临时 Web 单线程导入，导出前撤销。资源内容对照通过，生成 ID、构建号和文件哈希有差异。未重新验证默认 Web 并行导入的稳定性。
- **五站验收**　独立 QA 包执行 `QA=1 node godot/export/wechat/tests/web-flow.cjs 390`。通过五站、模拟拒写、冷启重玩和新计时字段检查，0 错误，3 次预期拒写告警。最终包安装后从空档进船舱、有档进星讯和三次有档进船舱均为 0 错误、0 告警。模拟进度和采图全部隔离。
- **体验包**　微信开发者工具目录（本地生成目录 `godot/export/wechat/generated/project/`） 已更新，`preview_build` 为 `d189bed021b1`。主包 456,297 B 不变，核心包 5,254,747 → 5,223,963 B，船舱棋盘分包 5,355,029 → 5,387,037 B。总量 28,871,150 → 28,873,414 B，增加 2,264 B，距项目上限还有 1,126,586 B。已逐包核对 6 份大小与 SHA-256，原两份开发者配置保留。性能追踪开启，静默预览关闭，无 QA 自动流程和测试提示额度。未上传、提审或发布。

**下一轮同机复测**

1. 确认构建号后保留原进度冷启三次。对照 `godot_scene_ready`、`home_motion_attached`、五站 `home_journey_scan` 和 `perf_window`，观察小船开始动后的前两秒及切后台再回来的表现。
2. 首次打开 J09、S08，核对 `station_board_prepare.reads` 和遮罩至首绘。星图画册依次打开一张非封面作品和同一张作品，查看 `chart_detail_painted` 的 `cached/readMs/toDrawMs`。星讯进关后立刻拖牌，再正常解完，留意 `signal_read_prewarm`、`station_action`、`signal_read_painted`。
3. 仍需补测船舱 P11 → P12 自然起飞与跳过、星图 J06/J07 最后两块慢放与连放、继续和重玩。重复进星图、回地图、返大厅，按相同阶段对照 `scene_render_memory`，补齐 11F-2。实体小屏、安全区与长时内存仍待验证。
4. 继续暂缓 1B 蒸汽图合并与隐藏立交帧循环。首次进关控制器长回调、操作时帧间隔及原画加载是否再拆，等新版真机证据再定。

## 二十一、第 11K-2、11L、11J-3、11E-6 批验收 · 2026-12-12

**本轮结论**　两种大拆分和全程提帧都未进入体验包。保留一处视图归位、一次可验证的缓存复用、松手时的预热避让，以及区分拖动、揭信和小船航行的计时。S08 首次进入的最长回调没有稳定降低。四批本地实施到此结束，不凭这组结果扩大重构。

### 21.1 为什么前几轮总在改同一处

此前验收过早把某一段耗时下降当作玩家少等了同样长的时间。以船舱为例，前后两份真机日志中，进航线从 2,484 降至 2,198 ms，进 P11 从 2,364 增至 2,673 ms。两段遮罩等待合计 4,848 → 4,871 ms，排除玩家停留后几乎持平。把加载移到另一个页面没有解决整段等待。另一个误差来自五秒窗口，里面会同时出现静止、15 Hz 的环境动画、30 Hz 的航行和点按后的 60 Hz，平均值无法代表拖牌或小船划过时的节奏。

**今后的判断方法**　同一存档、关卡、设备、调试设置和操作顺序下，先比较两段遮罩等待之和，再查最慢回调与操作期间的长间隔。分段数据只用于定位。单项变快但总等待增加就放弃该拆法。数据在多次测量的波动内，或最长停顿没有下降，就不宣布卡顿已解决，也不扩到别站。新增计时、功能回归和实体手感分开验收。

本节的真机基线只取自 `vconsole_1797075475512.log`，版本 `d189bed021b1`。第 121、161、228 行返厅显存读数均为 72,974,145 B，17 次船舱拖动没有超过 50 ms 的连续回调间隔。短样本没有增长迹象，仍不能代表长时显存表现。下列新版数据均来自 Godot 4.7.2 和本机 Chromium 运行微信包的模拟环境。

### 21.2 11K-2 · 星讯 S08 首进

旧真机第 130–134 行从遮罩到首绘 2,630 ms，脚本读取合计 1,821 ms，其中 `signal_board.gd` 为 809 ms。同一份隔离进度完成 S01–S07，在 390×844、DPR 3 下比较同路径的临时 QA 包。每列为各次测量的中位数，单位 ms。

| 单项实验 | 次数 | 脚本合计 | 棋盘准备 | 最长回调 | 进关等待 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 原实现 | 10 | 127 | 248.5 | 49 | 308 |
| 新增交互脚本层，放弃 | 4 | 155.5 | 276 | 40 | 329 |
| 较大范围迁入现有视图，放弃 | 6 | 131 | 251 | 43.5 | 316 |
| 只迁移回信按钮绘制组件，同轮 3 次 | 3 | 128 | 249 | 47 | 302 |

最后一组对应的三次旧包为 318 ms 等待和 49 ms 最长回调。仅把 [LetterReturnGlint 与绘制依赖](../../godot/scenes/star-letter-weaving/signal_board_view.gd#L184)放到现有视图，保留[原有创建入口](../../godot/scenes/star-letter-weaving/signal_board.gd#L155)，不改场景树和交互归属。

**再用最终体验包核对**　移除 QA 解法与流程，交替冷启新旧包各 5 次，实际点选星讯航线和第 8 关。单次先相加再取中位数，排除两次点按之间的停留。

| 体验包 | 航线等待 | S08 等待 | 两段合计 | S08 最长回调 |
| --- | ---: | ---: | ---: | ---: |
| `d189bed021b1` | 584 | 304 | 886 | 49 |
| `d3c13ebf4498` | 584 | 290 | 875 | 50 |

两段合计范围分别为 870–902 和 870–906 ms。单独实验的 2 ms 回调改善没有在最终包复现。保留职责明确的绘制归位，停止进一步拆分，不把这 11 ms 当作确定的体验收益。

### 21.3 11L · 星图、星讯与船舱拖动

[星图提起](../../godot/scenes/star-chart-puzzle/chart_board.gd#L1382)和[星讯拖牌](../../godot/scenes/star-letter-weaving/signal_board.gd#L1128)沿用船舱的开始和结束边界。滑页、平移、单击不开始拖牌采样。正常松手计入落牌及同帧保存，取消、离树和切后台收尾。宿主在每次拖动结束时输出一条 `chart_interaction_perf`、`signal_interaction_perf` 或已有的 `packing_interaction_perf`。

[最长间隔分解](../../godot/export/wechat/host/performance.js#L99)使用相邻两次回调开始时间之差。`peakIntervalCpuMs` 是前一次回调的墙钟耗时，含其中的同步等待。`peakIntervalWaitMs` 是前一次回调结束到下一次开始的剩余时间。两者都无法单独证明 GPU、系统调度或 GC 是根因。没有完整间隔时两项为 `null`。

[五站流程断言](../../godot/export/wechat/tests/web-flow.cjs#L213)覆盖 J01 取消、S06 松手、S02 翻页不误报。本次前两例的最长间隔都是 23 ms，分别拆得 2 + 21 和 7 + 16 ms。用于核对事件边界和算术，不作手机帧率结论。

### 21.4 11J-3 · 松手、存档和揭信

S08 旧真机第 136 行预热信纸 106 ms。第 147–149 行揭信首绘 108 ms，分为判定 8、保存 43、布局和通知 0、仪式 2、刷新 21、等待绘制 34 ms。两次停顿发生在不同时间。宿主提交记录包含在保存内，不能重复相加。

- [松手后先显示结果](../../godot/scenes/star-letter-weaving/signal_board.gd#L1250)。按住时继续暂停预热，松手后给落牌和保存留出绘制机会，下一张同步解码避开这一帧。保留 800 像素信纸的微信导入设置和资源主源。已开始的同步解码仍不可中断。
- [复用未变的托盘](../../godot/scenes/star-letter-weaving/signal_board_view.gd#L377)。进入成功动画时，绘制纸卡所需的输入相同就少烘焙一次。牌面、角度、选中、分页、尺寸等仍能触发重绘，信纸阶段仍主动隐藏并使缓存失效。[松手检查](../../godot/export/wechat/tests/signal_performance_test.gd#L897)及[缓存序号检查](../../godot/export/wechat/tests/signal_performance_test.gd#L1740)先在旧实现复现，再在改后通过。
- [保存分段](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L1269)。`station_action` 的 `signal_read` 保留 `saveMs` 总计，细分 `savePrepareMs` 所有权与组装、`saveSerializeMs` 序列化与临时写入、`saveCommitMs` 替换与宿主提交、`saveVerifyMs` 回读及比对、`saveFinishMs` 确认或清理及同步通知。临时写入失败时不执行替换和回读，读档身份、版本、确认顺序、原字节保护和重试语义不变。只读等提前退出路径无完整分段。
- S08 同解法，390×844 单项对照旧 3 次、新 4 次，中位保存 5 → 5 ms，刷新 2 → 2 ms，首绘 20 → 20.5 ms，信纸预热 12 → 12.5 ms。320×568 各 1 次，首绘 12 → 9 ms。只确认省去一次重复烘焙及松手避让，未证实首绘加速或单张解码变快。两尺寸实采对照检查了棋盘、底部操作、信纸、印迹和继续按钮，未见新增裁切。

### 21.5 11E-6 · 大厅小船单独采样

[场景端](../../godot/export/wechat/source/frame_activity.gd#L18)以小船实际可见且动效运行判定航行，弹窗、后台及离开大厅结束本段，其他页面的 30 Hz 动效不计入。[宿主](../../godot/export/wechat/host/performance.js#L153)输出 `home_skiff_perf`，包含回调数、实际有绘制调用的帧数、回调频率、最大间隔、超过 50 ms 次数及最长间隔分解。沿用原活动状态通知，只在页面、忙闲或航行状态变化时跨端传递，不逐帧打印。后台前后的两段不会拼在一起。

用完成五站部分关卡的同一隔离存档，390×844 各 3 趟，交替运行。60 Hz 仅在临时驱动中对可见航行开启。每趟约 8.9 秒，以下取各趟中位数。

| 目标 | 实测回调频率 | 绘制帧数 | 最大间隔 | 单趟回调累计耗时 |
| --- | ---: | ---: | ---: | ---: |
| 30 Hz | 30.0 Hz | 267 | 35 ms | 275 ms |
| 60 Hz | 60.0 Hz | 533 | 18 ms | 453 ms |

**异常样本保留**　30 Hz 首趟有一次 269 ms 间隔，同一回调记录了 262 ms 的 [WebGL 链接状态查询等待](../../godot/export/wechat-smoke/host/runtime-adapter.js#L226)。其余五趟均无超过 50 ms 的间隔。旧真机日志没有对应的 `engine_late_link_wait`，不能据此认定真机根因。60 Hz 缩短了正常帧间隔，回调累计耗时中位数增加约 65%。此值不能推算手机功耗。体验包保留航行 30 Hz、间歇 15 Hz 和原触摸唤醒策略。

### 21.6 验收与停止条件

- **原生**　在隔离副本运行 `"$GODOT_BIN" --headless --path godot --import` 和 21 组脚本。覆盖星讯 30 关、撤销、拒写、坏档与签收重试，星图拖动、翻页、提示和重玩，船舱手势，启动、下一关、大厅扫描、航行与帧调度。微信预处理副本的恢复、船舱预热、星图及星讯性能共 4 组通过。GL Compatibility 两站 `--render-only` 通过。未改关卡、解法、提示额度、编队规则或存档结构，未重跑编队逐帧对照。实测覆盖确定性解题、离开后恢复和旅途成果保留。
- **资源和导出**　第一次精简副本缺编队模型，补齐完整工程后 `node godot/tools/sync_assets.mjs` 同步 273 个文件，与工作区生成目录逐文件一致。`python3 -B godot/tools/check_contracts.py --assets` 和 `git diff --check` 通过。首次微信 QA 并行导入时 Godot 报跨线程通知错误后崩溃。仅在临时微信与 Web 工程导入期间关闭多线程，导出前撤掉覆盖。宿主自动测试 76 项和 `COLD_BUILD_FULL=1 node --test godot/export/wechat/tests/cold-build.test.mjs` 2 项通过，均无跳过。冷、热资源内容对照通过，生成 ID、构建号和哈希不完全相同。默认并行导入稳定性仍待单独验证。
- **微信**　独立 QA 包执行 `QA=1 node godot/export/wechat/tests/web-flow.cjs 390`，五站通过，0 错误，3 次预期的模拟拒写告警。安装后以空档进船舱、有档进星讯和三次有档进船舱，均为 0 错误、0 告警。存档与采图均隔离，未动真实进度。
- **交付**　微信开发者工具项目（本地生成目录 `godot/export/wechat/generated/project/`） 的 `preview_build` 为 `d3c13ebf4498`。主包 458,266 B，总量 28,873,414 → 28,877,415 B，增加 4,001 B，距项目上限还有 1,122,585 B。已校验六份分包大小与 SHA-256，保留两份开发者配置。开启性能追踪、关闭静默预览，未带 QA 流程或测试提示额度。未上传、提审或发布。

**剩余工作**　下一次自然体验可集中观察一趟完整小船、S08 首进并拖牌揭信、星图拖放。先看慢的是回调内部还是间隔余量，再决定是否有必要改代码。无需每次全站重跑。船舱跳过起飞、星图最后两块连放、11F-2 多轮返航显存和实体小屏安全区仍待补证。暂停把脚本拆分推广到其他站、进一步降低原画规格、1B 蒸汽图合并与隐藏立交帧循环。

## 二十二、微信真机复测 d3c13ebf4498

**2026-12-12 · 仅分析与更新文档。** 最新日志 `vconsole_1797077758190.log` 共 277 行，271 条结构化事件，覆盖约 4 分 31 秒。第 3–4 行记录 iOS 27.2.1、微信 8.0.80、基础库 3.18.2 和构建号 `d3c13ebf4498`。实际进入星图 J10、星讯 S09、编队 C08、船舱 P12–P14，未进立交。下文行号默认指这份日志。前一份 `vconsole_1797075475512.log` 对应 `d189bed021b1`，系统与微信版本一致，两次均恢复 42 个文件，但关卡、进度和分包到达时间不同。

**结论**　最具体的操作问题在星图 J10 起拖附近。最久的连续等待仍在首次打开航线和棋盘。小船三个可见片段没有超过 50 ms 的间隔，星讯和船舱拖动也没有。四次返厅渲染计数相同。建议先定位星图起拖，不扩大拆分，不调整小船帧率。

### 22.1 星图起拖与三站拖动

以一次实际拖动结束时的 `*_interaction_perf` 为样本。27 条均为 `reason=ended`。每条先取本次拖动中相邻回调开始时间的最大间隔，再按站汇总。严格按大于 50 ms 统计。窗口和拖动摘要有重叠，不重复相加。

| 场景与日志行 | 拖动次数 | 每次最大间隔的中位数 | 最长间隔 | 超过 50 ms 的间隔 |
| --- | ---: | ---: | ---: | ---: |
| 星图 J10 · 87–113 | 13 | 45 ms | 78 ms | 2 |
| 星讯 S09 · 148–158 | 7 | 34 ms | 41 ms | 0 |
| 船舱 P12、P13 · 238–257 | 7 | 23 ms | 28 ms | 0 |

- **可直接确认**　第 105 行的 78 ms 包含前一回调 77 ms、回调外等待 1 ms。第 108 行的 51 ms 为 50 + 1 ms。另有三次最大间隔恰为 50 ms（第 91、93、103 行）。耗时集中在回调内，包含同步阻塞，不能直接当作纯 CPU 计算时间。
- **定位到起拖附近**　第 105 行结束于 77,503 ms，减去 1,500 ms 样本时长，估算起点为 76,003 ms。第 109 行窗口结束于 80,781 ms，减去 `maxFrameAgeMs=4,780`，峰值回调约始于 76,001 ms。两者相差约 2 ms。第 91 与 92、93 与 96、103 与 104 行也各相差约 1 ms。[宿主按回调开始计时](../../godot/export/wechat/host/performance.js#L113)，拖动开始事件在回调内发出。时间吻合支持优先检查起拖阶段，不能确定具体慢函数。第 108 行没有独立的峰值时间可定位。
- **先核对的调用链**　[星图场景](../../godot/scenes/star-chart-puzzle/chart_board.tscn)在[移动达到阈值](../../godot/scenes/star-chart-puzzle/chart_board.gd#L1314)时进入 [`_start_lift()`](../../godot/scenes/star-chart-puzzle/chart_board.gd#L1382)。换选拼片会经过 [`_select()`](../../godot/scenes/star-chart-puzzle/chart_board.gd#L1364)、[选中与保存](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L229)、[回读核验](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L1086)和[进度通知](../../godot/app/boot.gd#L1194)。同一阶段也有动画、音效和重绘。日志没有逐函数计时。建议先比较同片再次提起和换片提起，结合[已有拖动重绘检查](../../godot/tests/chart_board_test.gd#L120)区分起拖和持续移动。不可据此省略存档核验。
- **结算另看**　第 107 行 J10 空闲预览读图 9 ms，第 112 行通关处理为 24 + 10 ms，第 113 行最后一拖最长间隔 26 ms。第 118 行结果首绘 53 ms，预览已就绪。第 122–124 行进画册耗时 733 ms，准备占 629 ms。缺少 `chart_detail_painted` 和 `chart_next_painted`，无法评价详情缓存或继续下一关。

### 22.2 启动、航行和首次进入

第 14、30–36、44、49、52、57 行，启动图 75 ms，核心分包到达 1,445 ms，大厅就绪 5,818 ms，动效挂载 7,512 ms，首轮五站扫描结束 9,099 ms。上一包大厅就绪 5,992 ms，动效挂载 7,689 ms。两次就绪到挂载分别为 1,697 和 1,694 ms。核心分包本次早到 204 ms，`call_main` 耗时却从 3,220 增至 3,273 ms。单轮启动早了 174 ms，不能归因于代码提速。第 44 行的 GL 程序参数查询 1,004 ms 已包含在主流程内。扫描与动效加载时间有交叠，五站首轮累计工作 2,181 ms，最长连续工作段 293 ms。第 276 行是返厅后的船舱重扫。

**小船**　第 61、66、178 行为三段 `home_skiff_perf`，持续 8.933、3.939、5.691 秒，回调约 30.00、30.11、30.35 Hz，最大间隔 35、35、34 ms。三段共 555 个回调均记录了绘制调用。后两段较短，不按三趟完整航行计算。没有 `engine_late_link_wait` 事件，前轮模拟中的 262 ms 等待未在本样本复现。可以暂停追查持续掉帧，屏幕实际呈现和玩家主观流畅度仍需分开判断。

**首次等待**　每段取 `travel_cover_painted` 至 `travel_target_painted` 的时间差。同次相加排除选关停留，终点为目标首绘，之后才撤罩并恢复输入。下表均为单次观测，单位 ms。

| 航线和棋盘 · 日志行 | 航线 | 棋盘 | 合计 | 控制脚本读取 | 棋盘阶段窗口最长回调 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 星图 J10 · 67–82 | 2,988 | 2,640 | 5,628 | 728 | 729 |
| 星讯 S09 · 132–147 | 1,760 | 2,592 | 4,352 | 791 | 792 |
| 编队 C08 · 179–194 | 1,550 | 2,210 | 3,760 | 814 | 815 |
| 船舱 P12 · 216–236 | 2,356 | 2,642 | 4,998 | 777 | 779 |

四站窗口峰值按 `elapsedMs - maxFrameAgeMs` 回定位，均在相应进关期间。第 77、141、188、230 行脚本读取和峰值高度接近，属于重叠的计时，不能相加。上一包 J09、S08、P11 两段合计分别为 5,893、4,323、4,871 ms。星图分包请求至到达从 2,010 变为 1,583 ms，单这一项的差值就超过两段合计之差。前后关卡和缓存条件未固定，不能把变化归为本轮拆分收益或回退。

### 22.3 星讯揭信、编队试跑与船舱交接

- **星讯 S09**　第 146 行 `letter_blank` 预热 106 ms。约 30 秒后第 159–161 行揭信，判定 7、保存 39、画面准备 22、等待绘制 34 ms，合计 102 ms。保存成功，准备 19、临时写入 4、替换提交 13、回读 3、收尾 0 ms。宿主提交 11 ms 已计入，刷新 20 ms 包含在画面准备内。上一包 S08 预热 106、首绘 108 ms。两关不能直接算优化幅度。本次预热在首个拖动样本前完成，未覆盖开局立即按住时的避让效果。
- **编队 C08**　第 197 行试跑判定 8 ms、准备 5 ms。第 199、207 行窗口最长回调分别为 73、66 ms。窗口覆盖后续演出，缺少逐帧归因，不能把全部耗时记到试跑判定。
- **船舱**　第 247–249 行 P12 → P13 耗时 357 ms，尚有 6 张图集，姿态准备 282 ms。第 259–261 行 P13 → P14 耗时 267 ms，尚有 5 张，姿态准备 205 ms。两次 `flushMs=0`。有起飞预热记录，未记录明确的跳过标志，不能替代同关自然起飞与跳过的对照。

### 22.4 返厅显存、告警和剩余范围

- **显存**　第 130、176、214、275 行分别从星图、星讯、编队、船舱返厅。四次 `stage=return_home` 均为纹理 43,272,565 B、缓冲区 29,701,580 B、合计 72,974,145 B（69.59 MiB），与上一包三次返厅相同。第 251 行 P13 是已采样场景中最高的 105.94 MiB。四站混合短测未见返厅累积。11F-2 的星图固定路线长测仍缺，不能据此推断手机总内存或排除长时泄漏。
- **稳定性**　五个被请求的玩法分包挂载均成功，含船舱的航线和棋盘两个包。未见脚本错误、崩溃或保存失败记录。第 60 行 `[directAdHostInvoke] WeixinJSBridge.on unavailable` 告警在前一包也出现，本段没有完整广告领取链路，实际影响未知。第 94 行 `chart_reject.mp3` 是游戏音效。没有切后台再恢复的完整记录。
- **交接**　先只读分析 J10 起拖，保留首次等待和 S09 揭信为观察项。后续按需要补测同关首进、J06/J07 慢放与连放、画册详情、船舱同关跳过、11F-2、后台恢复和小屏安全区。未批准新修复批次。本次未改代码、场景、资源或存档，未重建、上传或重跑游戏回归。下一步见[交接清单](godot-performance-handoff-2026-12-12.md#下一次真机体验)。
