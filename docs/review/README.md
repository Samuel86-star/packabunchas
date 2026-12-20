# 工程与验收证据

[产品宪章](../game-design/product/brainstorm/product-manifesto.md) · [功能目录](../game-design/README.md) · [原生回归与采图](../../godot/README.md#验证)

## 真机与回归

**2026-12-14 微信真机验收包 `8cdfecd00837` 待上机。** Godot 4.7.2，全本地 28,905,903 B，已开启性能追踪、明信片分享与分享换提示，使用正式按关额度。本版不写手机相册，不启用激励视频、自动操作或试玩额度。工作区含未提交改动，未上传、提审或发布。

- [折叠屏流程](../../godot/export/wechat/tests/web-flow.cjs#L234)在验收包上模拟 327×327、460×672、717×781、940×665，安全区上留 64、下留 16 逻辑像素。327 正常启动画面后只提示展开，点击不进站。四档都跑通展开状态下的 P01 放置、折回、再展开，存档和恢复前后的画面一致。三档可玩尺寸都实际点击了星图、星讯、星港的返回和设置。以上为模拟宿主，实体微信仍需复验跨屏切换、胶囊和边缘触控。
- 对照上一版 `a89fe08a248c`，320×568、390×844、744×1133、768×1024 模拟微信的 P01 静态画面逐字节一致。前三档原生模拟胶囊的大厅、五站编辑态、星图成果和星讯读信也逐张一致。地图改为安全区变化后仍能看全底部「出发」。
- 按 iPad mini 竖屏截图比例模拟 744×1133，另以 768×1024 检查短屏。实采中[船舱](../../godot/scenes/packing/packing_board.gd#L383) P01 单格由约 27 增至 85 逻辑像素，舱门闭合后完整起飞。[七档 6,580 个布局用例](../../godot/tests/packing_rotation_layout_test.gd#L122)通过。大厅与进站画面左右铺满，平板上缘少量舷窗装饰会被裁去。[星港及内部立交](../../godot/tests/navigation_size_test.gd#L104)的背景、水光和灯光同幅取景。实测[成果分享、回执和壁纸分享](../../godot/tests/chart_wallpaper_test.gd#L69)三种布局。桌面 GL 与模拟微信分别验收，实体微信还需核对原机取景、拖放、转舱、起飞及分享返回。
- 原 iPad 初次进入曾显示「存档读取异常」，缺对应失败日志。后续截图显示能进入游戏，仍需验证通关后重启保留进度。已在[隔离测试](../../godot/export/wechat/tests/host.test.cjs#L113)复现空目录错误文案无法识别的情形，详见[首次建目录与保护原则](../../godot/README.md#L69)。旧包注入异常后首次建目录成功，未按版本清理数据。
- [模拟微信流程](../../godot/export/wechat/tests/web-flow.cjs)用独立自动验收包 `5b271211d13c` 跑通 320×568、390×844、744×1133 五站。三档首装恢复 0 份文件，完成测试关卡后重启各恢复 12 份。J01 每档采到 3 条配对的松手后帧记录。明信片保留左图右文、「分享明信片」与右上角 ×。三档收到的 J01 JPEG 均为 512×768、199,638 B，逐字节一致。S02 分享返回后生成一次待领，再点提灯扣一次。真机验收包另测上述手机、平板和折叠屏模拟冷启与进站。此前原生双屏已检查横排标记跟文字、船舱原位、星图成果返回与继续扫光、存档拒写后的返回和重试。
- 12 月 13 日 iOS 日志记录了两次打开图片菜单和一次取消，仍需在 iOS 与 Android 检查图片菜单、取消再试、收图内容与低端设备编码时的内存峰值。画册不出现保存入口或相册授权，分享明信片不增加提示。四站分别核对分享返回、慢选好友、前后台和冷启补领，不重复扣次或发奖。分享返回不能证明消息送达。
- 本轮通过 186 项宿主及导出测试、16 项工程合约测试。星图全关测试用时约 157 秒。导航采图在模拟点击前恢复窗口焦点，并[读回星图、星港的导航纹理](../../godot/tests/navigation_size_test.gd#L323)验证图标可见。[启动测试](../../godot/tests/ch1_durability_test.gd#L45)在资源异步加载期间按真实耗时等待，避免固定帧率下模拟时间提前跑完。桌面 GL、普通无头和固定帧率无头检查各覆盖 8 组环境、每组 15 个界面状态。此前已通过星图缓存与帧活动回归。[原图校验](../../godot/tests/chart_wallpaper_test.gd#L130)在无头和桌面 GL 通过。此前从真机验收包读出 30 张主图，17 幅竖图与 13 幅方图逐一核对尺寸和直接编码结果，最大 JPEG 为 507,223 B。[画册航线测试](../../godot/tests/chart_album_route_test.gd#L79)在普通无头和桌面 GL 下均通过，实测 320×568、390×844、660×1428 的初次入册、主线续关、预览、滚动返回、全通与冷启。画册与壁纸只用左上键原路返回。两档模拟微信测得壁纸操作触区高度至少 44 像素。此前已验证 J01 教学只显示「跳过」。J30 从航线进入只显示左上返回，从画册进入时另保留底部「返回航线」。[双屏实采](../../godot/tests/capture_chart.gd#L119)每档 110 个状态，覆盖 30 关。并行运行图形窗口时出现时钟超时和手势采图停滞，单独运行两项均通过。实体微信新版仍待验。
- 此前本地回归覆盖 74 个原生测试脚本（含编队逐拍对照）、167 项宿主及导出测试和 16 项工程合约测试。[设置坏档夹具](../../godot/tests/settings_test.gd#L217)按预期输出一次解析错误，原字节保护通过。此前两项冷热导出的内容校验通过，自动生成的资源 ID 有差异，构建号不相同。复用外部预处理工程前会[校验平台脚本](../../godot/export/wechat/build-support.mjs#L66)，防止把旧版相册接口与新版宿主混装。 上一轮画册额外使用 `--fixed-fps 60` 时[等待大厅就绪](../../godot/tests/ch1_durability_test.gd#L46)超时，退出时有对象和资源残留，改动前同条件可复现。本轮未重跑该模式及冷热导出专项。
- [最新真机日志](godot-performance-handoff-2026-12-12.md#12-月-13-日真机复测)来自 `0e9eaf02b542`。J14 的 14 次拖动最长间隔 47 ms，4 次松手后首帧超过 50 ms，峰值 66 ms。暂停性能优化。详见[星图分段记录与低频边界](godot-performance-handoff-2026-12-12.md#星图分段记录与低频边界)。
- [12 月 12 日的本地验收](godot-project-audit-2026-12-12.md#216-验收与停止条件)包含当时的完整冷热导出及模拟宿主五站 QA。微信 QA 首次并行导入崩溃，当前 Web 和微信构建均在临时工程中单线程导入。
- [整改与复测交接](godot-performance-handoff-2026-12-12.md)记录 J10 换片起拖、固定帧率冷启、测试退出清理和桌面 GPU 对照。新包先复验折叠屏开合、iPad 适配及存档恢复。还需实机核对选关常驻动效、星图结算与分享、同关首进、多轮返厅、星图连放与画册详情、船舱跳过、前后台恢复和小屏安全区。
- [已完成的优化与取舍](godot-project-audit-2026-12-12.md#本次会话总结)及[授权范围](godot-project-audit-2026-12-12.md#四推荐分批执行计划)按批次查阅。[12 月 8 日审计](godot-wechat-performance-stability-audit-2026-12-08.md)只覆盖当时源码和宿主测试，未测真机。

## 关卡与存档迁移

**当前大厅四站开放 150 关**，船舱、星讯、星图各 30 关，编队 60 关。隐藏立交另保留 30 关与旧档。历史五站各 30 关也合计 150 关，验收范围不同。复跑使用隔离存档和[旧档夹具](../../godot/tests/fixtures/legacy/)。

| 验收对象 | 已有证据与适用范围 |
| --- | --- |
| 首章扩容 | 2026-11-29 的 `e2a8a332238d` 覆盖船舱、立交、星讯、编队各 30 关。三档经 Boot 完成 360 次通关。31 份首章旧档冷启后仍保留原字节，01–06 已完成，07 可进。后续 `6a62ede80b59` 验证锁关和越界拒绝。星图当时仅 J01、03、04、07、21。见[首章持久化](../../godot/tests/ch1_durability_test.gd)。 |
| 关号和签收 | 船舱展示 P03、P04 的 `saveId` 为 4、3，旧 `packing-p01.cfg`、`signal-s01.cfg` 只读。立交和编队首通拒写不提前庆祝，已写入待签收的成果可冷启恢复，重试沿用同一完成标识。见[题序](../../godot/tests/packing_order_test.gd)与[跨站回执](../../godot/tests/four_station_completion_test.gd)。 |
| 星图换画 | WP-5A 仅验证隔离夹具。WP-5B 的 30 幅画共 368 片，38 片预置、330 片待拼，切片回拼无缺口、最大通道误差为 0。旧五题进行中和完成档均校验，签名变化后走独立 `.recovery`。现行[回放断言](../../godot/tests/chart_replay_test.gd)为 40 片预置、328 片待拼、85 片需转向。 |
| 编队扩容 | [迁移回归](../../godot/tests/convoy_catalog_upgrade_test.gd)保留旧 36 关签名、42 关完成记录及 C33 旧版。C33 经验证仅继承路线进度，新题另存。[跨实现对照](../../godot/tests/convoy_parity.mjs)在 12 月 12 日较早批次覆盖 60 关、319 个场景，含 26 个停靠场景。[两道停靠标杆](../../demo/tools/convoy-open-trials/stop-verification.json)为隔离实验。 |

12 月 2 日的提示仲裁针对旧版。12 月 3 日签批条款见[产品宪章](../game-design/product/brainstorm/product-manifesto.md)。核对[权益恢复与拒写](godot-project-audit-2026-12-12.md#五第二阶段首轮验收--2026-12-12)时，区分正式额度和试玩额度。分享或视频前先验证可演示，明确一步写盘确认后才展示并记辅助。重开不刷新，坏档保护原字节，无法证明的新额度暂停发放，已授权或待领权益可恢复。

## 界面实采与签收

下表的双屏为 macOS Godot Compatibility 的 320×568 和 390×844 视口。各轮的美术签收只覆盖当时素材与状态。真人能否理解关键一步、主动继续和记住伙伴仍需试玩。

| 当前说明 | 原生证据与签收范围 |
| --- | --- |
| [加载](../game-design/loading/README.md)与[大厅](../game-design/home/README.md) | [启动回归](../../godot/tests/boot_test.gd)覆盖必需资源缺失、重试和交接。12 月 2 日[四站实采](home/godot/home-open-stations.webp)双屏各验七态，原石桥区域与背景逐像素一致，含立交的 v1、v2 索引可冷启，返回保留旧档。 |
| [关卡地图](../game-design/route/README.md)与[设置](../game-design/settings/README.md) | [小屏地图](route/godot/packing-current-320.png) · [标准屏地图](route/godot/packing-390.png)。[设置回归](../../godot/tests/settings_test.gd)覆盖遮罩不透传、偏好重启、旧静音值与异常文件保护。五站地图和局内菜单同尺寸，双屏可见按钮触区至少 44×44 px。 |
| [船舱拼装](../game-design/gameplay/packing/README.md) | 用户确认 PR-01、PR-02 关闭，仅涵盖旧生产稿旋转入口一致性及提示绘制补漏。[生产证据](gameplay/packing/production-evidence.json)保留原始指纹。11 月 26 日主美关闭 PK-ART-01–13。12 月 5 日[旋钮与口袋](gameplay/packing/candidate-trays.json)另验 1,872 个布局和 1,460 个候船状态，旋钮已改在伙伴正上方。 |
| [星讯编织](../game-design/gameplay/star-letter-weaving/README.md) | 11 月 26 日主美二审签收自动译读，关闭 SLW-CR-01–05。[待选区输入指纹](gameplay/star-letter-weaving/candidate-tray-inputs.json)对应独立双屏复核，S01 对焦不改进度。12 月 10 日另采 S01 至 S02 交接。 |
| [拼合星图](../game-design/gameplay/star-chart-puzzle/README.md) | 11 月 27 日主美签收[旧 J04 演出](gameplay/star-chart-puzzle/godot/details/390-j04-contact.jpg)。WP-5B 制作人按画面与小屏 41 px 切块放行[30 幅净图](../../art/source/star-chart-puzzle/signed-sources.json)，[切分依据](../../art/concepts/star-chart-puzzle/board/manifest.json)独立留存。另验候选区 6,080 态。双人独立 S/U 与逐片盲识待验。 |
| [星港编队](../game-design/gameplay/starport-convoy/README.md) | 11 月 27 日主美签收原版动效。12 月 1 日制作人批准铁道站牌、正面车牌和方框衬垫，[六张签收图](gameplay/starport-convoy/godot/approved/)含隔离题。[换题后小屏实采](gameplay/starport-convoy/godot/open-board-320.webp)及[标准屏](gameplay/starport-convoy/godot/open-board-390.webp)覆盖 C14、24、27 碰撞恢复。C31–36 的盲玩记录来自一位 AI，C32、33、36 未通过。 |
| [陨石立交](../game-design/gameplay/bridge-workshop/README.md) | 11 月 27 日主美签收托盘字母与 3D 路线端点微标。[小屏](gameplay/bridge-workshop/godot/experience-320.webp)与[标准屏](gameplay/bridge-workshop/godot/experience-390.webp)另验 B03 堵路与可解提示、试跑和续入。隐藏期间保留回归。 |

12 月 4 日船舱 R-02 确认，航线庆祝限起飞中主动返回或 P30 起飞结束、跳过。自动续关后无庆祝返回聚焦主线当前关，全通聚焦 P30。未经自动续关返回保留卷动位置。[返回焦点回归](../../godot/tests/packing_menu_test.gd)区分主线与重玩。

## 微信包体与音效

`8cdfecd00837` 的星图 `game.zip` 为 6,741,544 B。按 [PCK 目录与对齐规则](../../godot/export/wechat/split-pck.mjs#L7)实测，30 张[主图](../../godot/scenes/star-chart-puzzle/chart_art.gd#L67)长边 768 或 960，含导入记录与目录共 5,371,728 B。30 张[缩略图](../../godot/export/wechat/prepare.mjs#L127)长边 192，共 479,688 B。两组纹理与 `a25ee2e1464f` 一致，星图分包较该包增加 1,216 B，差异来自星图脚本及对齐。画册和继续徽章用缩略图，拼图、预览和[明信片发送的原图](../../godot/scenes/star-chart-puzzle/chart_album.gd#L858)共用主图。微信包没有专供保存到相册的壁纸大图。此为本地构建口径。

以下均为**五站各 30 关的历史本地构建**。主包和总量以具体构建为准。

- WP-5B `f2474763584b` 超总量 5,402,215 B。方案 A `724a308e8733` 降至 28,486,564 B，字体、界面与水光复用后 `535913892b6f` 为 27,289,083 B。320、390、430 三档各采 19 帧，区分微信导入纹理与桌面原图。大厅版 `d475dd53b39f` 为 27,290,081 B，[回访画面](home/godot/wechat-return-390.webp)来自模拟宿主。
- `535913892b6f` 在 Chromium 解码 38 轨 MP3，36 个音效自然结束，两首音乐通过循环点。`e74dcf9cd7b0` 的点击音效回归通过原生 32 项、宿主等 19 项。模拟宿主核对通用点按、静默与翻页次数。实体 iOS／Android 扬声器及耳机听感待验。[宿主回归](../../godot/export/wechat/tests/)

## 旧版与发布边界

- 退役版的船舱地图保留[静态回拼指纹](route/packing/capture-manifest.json)、[双宿主 P4](route/packing/p4/report.json)与[浏览器 P5](route/packing/p5/report.json)。共用件含占位，原生 Spine、实体触控和最终美术需另验。旧版测试及原型图不能替代 Godot 验收。
- 2026-10-30 用户确认旧微信工程 `1.0.1` 已上传、体验版导航真机复测通过并已提审。旧授权限当次上传、提交推送及 `v1.0.1` 预发布。没有审核通过或上线回执。当前构建上传、提审与发布须另获明确授权。
- 历史跟踪为 [MAE-70](https://linear.app/maerun/issue/MAE-70) 微信加固、[71](https://linear.app/maerun/issue/MAE-71) 提示并发、[72](https://linear.app/maerun/issue/MAE-72) 绘制与缓存、[73](https://linear.app/maerun/issue/MAE-73) 设备量化、[74](https://linear.app/maerun/issue/MAE-74) 航线现场、[75](https://linear.app/maerun/issue/MAE-75) 工具兼容。原编号不表示当前状态。

可用 `git ls-tree -r --name-only a89b744 -- docs/review` 查历史路径，例如 `git show a89b744:docs/review/gameplay/star-chart-puzzle/wp-5b.md`。旧报告中的哈希、失败记录和命令均对应当轮工作区。Git 快照不包含本地未提交的变更或临时截图。
