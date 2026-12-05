# 四条逻辑航线阶段二 · 制作人复核

2026-11-29，Godot 4.7.2.stable.official.ed1daf0bf，工作区基点 `d7a53219`。本页原始扩容验收使用正式构建 **`e2a8a332238d`**。船舱、立交、星讯、编队各开放 30 关，均为 5 章 × 6 关。首章旧档可直接继续第 07 关。拼合星图沿用 J01、J03、J04、J07、J21。交付止于制作人复核，未提交 Git、未上传或发布。

两套本地微信工程现使用定向收口包 **`6a62ede80b59`**。四站静默忽略锁定及越界请求。320 宽通过了船舱提示字形、星讯纸卡抓取和编队底栏间距检查，S30 的两种排法均可译读。新包主包 184,397 字节，总量 26,836,024 字节，两份字体各有 1,002 个码点，覆盖正式文案 822/822。首章 24 题签名和两份私有配置四项指纹均通过复核。[收口实测与截图](/private/tmp/packabunchas-stage2-close-tpwox11w/REPORT.md)

## 一、构建、字体、包体与保护文件

四份规则目录与四份路线目录逐号对应，章节检查点为 6、12、18、24、30，船舱五个检查点的起飞档位均为 `grand`。检查了 120 题实际交付的标题、指引及提示文本，代码操作名、旋转代号、程序坐标、方向缩写、提示层标签和多余空白均为 0。玩家选择的提示层由运行界面表达。[转换器](../../godot/tools/import_staging_levels.mjs) · [题库契约](../../godot/tests/staging_contract.mjs) · [完整性核对](/private/tmp/packabunchas-phase2.Qiiukf/integrity.json)

两份授权运行字体各含 **999** 个 cmap 码点；正式导出实查 **825/825**，含测试界面的隔离导出 **826/826**。255 项 Godot 运行资源的 SHA-256 均匹配清单，孤立 `.import` 和旧 `s01.tres` 均为 0。正式整包检查了 1,116 个条目，并解包核对核心及五站分包，QA 脚本、测试夹具和旧星讯资源均为 0。两套工程各有 77 个公开文件（含 `project.config.json`），与正式候选包逐文件相同。[字体记录](/private/tmp/packabunchas-phase2.Qiiukf/prepare-final-release.out) · [整包及分包清单](/private/tmp/packabunchas-phase2.Qiiukf/pck-inventory.json) · [双工程同步明细](/private/tmp/packabunchas-phase2.Qiiukf/installed.json)

| 正式包 | 字节 | 正式包 | 字节 |
| --- | ---: | --- | ---: |
| 主包 | 184,397 | 运行时 runtime | 7,105,144 |
| 共享 core | 3,912,778 | 船舱 packing | 8,921,789 |
| 星讯 signal | 1,106,970 | 星图 chart | 2,987,874 |
| 立交 bridge | 1,131,568 | 编队 convoy | 1,481,904 |
| **总量** | **26,832,424** | 距总量上限 | **3,167,576** |

主包门禁为小于 4,000,000 字节，总量门禁为不超过 30,000,000 字节。字节数涵盖站内音频和宿主文件，按导出工具口径排除本机工程配置。[正式构建明细及分包摘要](../../godot/export/wechat/generated/measurements.json)

| 私有配置所在目录 | 字节 | inode | mtime（纳秒） |
| --- | ---: | ---: | ---: |
| generated/project | 599 | 94129596 | 1795827779046583734 |
| generated/wechat | 599 | 94285930 | 1795861232096925270 |

两份私有配置逐项与开工前相同，SHA-256 均为 `72c4b360cfabb220ca8fa1b7626a4c24fa2bd1d8b28d75bebe8fff37c81edcef`。150 份暂存 JSON、150 份题卡、星图批准清单、切分配置、正式五关目录与受保护的 Storybook 字体原件均逐文件对照通过。五站题库汇总摘要亦逐一符合 v2 §1.1。对照阶段一最后正式包，重新导出的星图分包中只有编译场景 `chart_board.scn` 条目的字节有差异。[开工前指纹](/private/tmp/packabunchas-phase2.Qiiukf/before.json) · [交付后指纹](/private/tmp/packabunchas-phase2.Qiiukf/after.json) · [星图分包条目对照](/private/tmp/packabunchas-phase2.Qiiukf/chart-reexport.json)

构建命令均从仓库根目录运行。下文 `D=/private/tmp/packabunchas-phase2.Qiiukf`。正式和 QA 使用相同的官方 Web 模板及钉定的兼容微信 r2 模板。临时项目中的验证输出不接触真实玩家存档。

| 实际执行 | 退出码与记录 |
| --- | --- |
| `node godot/tools/import_staging_levels.mjs --slice full`，再加 `--check`；`node godot/tests/staging_contract.mjs` | 全部 0。[最终转换核对](/private/tmp/packabunchas-phase2.Qiiukf/converter-final.out) · [契约](/private/tmp/packabunchas-phase2.Qiiukf/staging-final.out) |
| `node art/fonts/collect-runtime-glyphs.mjs`；`build-subset.py /tmp/packabunchas-LXGWWenKai-Regular.ttf`、`build-storybook-subset.py /tmp/packabunchas-NotoSerifSC.ttf` | 三项均为 0。使用本轮生产环境的 fontTools 4.63.0 在临时目录再次生成，两份字体与正式文件逐字节相同。4.66.1 生成的文件布局表编码有差异，复现本构建请使用 4.63.0。[正式字体摘要](/private/tmp/packabunchas-phase2.Qiiukf/font-sha256.txt) · [字符集](/private/tmp/packabunchas-phase2.Qiiukf/font-collect.out) · [字体来源与构建方法](../../art/fonts/README.md) |
| `node godot/tools/sync_assets.mjs`；`godot --headless --path godot --import` | 均为 0。[同步](/private/tmp/packabunchas-phase2.Qiiukf/sync-final.out) · [引擎导入](/private/tmp/packabunchas-phase2.Qiiukf/import-final.result.json) |
| `node godot/export/wechat/prepare.mjs "$PREPARED" "$WEB"`；`WECHAT_BUILD_OUT="$OUT" node godot/export/wechat/build.mjs "$WEB" "$WX" "$PREPARED"`；QA 另设 `WECHAT_QA_FLOW=1`，使用独立目录 | 正式、QA 的准备及构建均为 0。[正式参数](/private/tmp/packabunchas-phase2.Qiiukf/build-final-release.result.json) · [QA 参数](/private/tmp/packabunchas-phase2.Qiiukf/build-verified-qa.result.json) |

## 二、原生回归、双端规则与微信宿主

30 个 `godot/tests/*_test.gd` 逐项退出 0，未发现脚本错误。四站 **120/120** 通关见证均在原生运行。三档分别通过真实 Boot 的大厅、路线、盘面、成果和返航走完 120 关，共 360 次通关。第 30 关返回和冷启均落在末关，手动发出第 31 关进入信号后仍停在地图。三项无头渲染器跳过的大厅像素检查另以本机 OpenGL 补跑，均退出 0。[30 项明细](/private/tmp/packabunchas-phase2.Qiiukf/native-summary.json) · [三档实入口日志](/private/tmp/packabunchas-phase2.Qiiukf/ch1-production-names.out)

**阶段一旧档升级。** 扩容前用六关客户端实际生成 31 份隔离存档字节（含立交、编队确认副本），固化成测试夹具。升级时按正式文件名恢复到空临时目录，经冷启动打开四张地图，逐关确认 01–06 已完成，07 为当前关，打开地图前后文件字节相同。重新进入每一道旧题均直接读取已通关主档，无恢复分支。船舱旧展示序号 03/04 的存档身份随题保留。`packing-v2.cfg` 30 个 section 共存，损坏邻关受写保护。宿主覆盖两位及兼容的非补零文件名、确认／恢复后缀，以及 `packing-p01.cfg`、`signal-s01.cfg` 只读。[旧档字节](../../godot/tests/fixtures/legacy/ch1-clears.json) · [升级断言](../../godot/tests/ch1_durability_test.gd#L274) · [宿主测试](../../godot/export/wechat/tests/host.test.cjs)

| 航线 | 已验证的规则与失败恢复 |
| --- | --- |
| 星港编队 | C06/14/15/17 起点擦轨与共享段，C07 同格和交换碰撞。八道预算题 C19/20/21/22/23/24/27/29 只计算可编辑格，C27 限 12。无预算的 C25 按 a6、c7、b8 到达，C30 按 a6、b7、c8。30/30 关 JS 与 Godot 对照，共 136 场景、201 笔编辑、964 帧。[同构日志](/private/tmp/packabunchas-phase2.Qiiukf/parity.out) |
| 陨石立交 | 30 份反例和局部恢复。B22 的直立高杆在全部 18 个锚点被拒，拒绝保持原盘与历史，翻平后可通关。7 关共 11 个非零初向构件的「摆正」返回作者初向。30 题的具体一步限开局，改盘收起，撤销回开局恢复。[逐项记录](/private/tmp/packabunchas-phase2.Qiiukf/bridge/delivery.md) |
| 星讯编织 | 57 份反例与恢复。S02/25/28 读取作者初向并纳入签名。S30 同七张卡的树形、环形两解均触发原生胜利；胜利判定依据接缝与连通性。[逐项记录](/private/tmp/packabunchas-phase2.Qiiukf/signal/results.json) |
| 船舱拼装 | 61 份反例与恢复。P12/P30 为完整矩形。28 份题面含转舱，其中 27 份见证实际调用转舱，P10 可保持朝向直接完成。P25 引入锁舱，P28 初锁右、P29 初锁左，P30 初始未锁，以右锁在内的五步完成。P09 四位候船的翻页、跨页拖放、回袋、连续撤销均复验。[模型回归](../../godot/tests/packing_attempt_test.gd) · [界面输入回归](../../godot/tests/packing_motion_test.gd) |

| 实际执行 | 退出码及结果 |
| --- | --- |
| `godot --headless --path godot --script res://tests/<名称>_test.gd`；GPU 补跑去掉 `--headless` 并指定 `--rendering-method gl_compatibility` | 30/30 为 0；大厅小艇、天空、水面 GPU 各为 0。[逐项命令和退出码所在目录](/private/tmp/packabunchas-phase2.Qiiukf) |
| `node godot/tests/convoy_parity.mjs`；`node godot/export/wechat/packing-partner-test.mjs` | 均为 0。209 张伙伴图集、2 个表情、2,016 次姿态／状态检查、107 次跨关缓存命中；导入图集总计 6,762,004 字节。[图集重建与测试](/private/tmp/packabunchas-phase2.Qiiukf/partners-final.out) |
| 对两套正式工程各运行 `TEST_PACKAGE="$PACKAGE" node --test godot/export/wechat/tests/host.test.cjs godot/export/wechat/tests/font-coverage.test.mjs` | 两次均 14/14，退出 0。[project](/private/tmp/packabunchas-phase2.Qiiukf/host-project-final.out) · [wechat](/private/tmp/packabunchas-phase2.Qiiukf/host-wechat-final.out) |
| `QA=1 TEST_PACKAGE="$D/verified-qa/project" TEST_EVIDENCE="$D/verified-web-$W" node godot/export/wechat/tests/web-flow.cjs "$W"`，W 为 320、390、430 | 三次退出 0，浏览器错误均为 0。隔离 QA 构建 `05ff3f17673e`。各次完成五站往返、后章 B22/C27/S20/P30 冒烟、7 次拒写与冷启恢复。每档另记 3 条预期的星讯拒写告警及调用位置。[320 日志](/private/tmp/packabunchas-phase2.Qiiukf/verified-web-320/browser-320.json) · [390 日志](/private/tmp/packabunchas-phase2.Qiiukf/verified-web-390/browser-390.json) · [430 日志](/private/tmp/packabunchas-phase2.Qiiukf/verified-web-430/browser-430.json) |

本次微信后章验证采用关键关冒烟。首次冒烟直接更换船舱盘面，漏掉正式入口的伙伴图集预热，在 P30 出现空纹理。已修正测试入口，使其在切换与恢复时均完成预热和布局，再用任何未预期浏览器错误都使测试失败的门禁复跑。[冒烟入口](../../godot/export/wechat/tests/qa_flow.gd#L146) · [浏览器检查](../../godot/export/wechat/tests/web-flow.cjs#L41)

## 三、320／390／430 实际画面

原生 OpenGL 逐档截取 **320×568、390×844、430×932** 的当前盘面并查看整页和重点局部。另看了三档微信 WASM 安全区、胶囊和后章画面。原始整页及三档对照留在临时目录。[原生采图根目录](/private/tmp/packabunchas-phase2.Qiiukf) · [微信 320](/private/tmp/packabunchas-phase2.Qiiukf/wasm-review-320.jpg) · [微信 390](/private/tmp/packabunchas-phase2.Qiiukf/wasm-review-390.jpg) · [微信 430](/private/tmp/packabunchas-phase2.Qiiukf/wasm-review-430.jpg)

| 复核对象 | 三档实看及测量 |
| --- | --- |
| B07/B10/B16/B17/B19/B20/B22/B26/B30 | B07 的 320 标题实宽 164/164 px。B17/20/26 实宽 160/159.5/160 px，390、430 档上限 192 px，安装计数独立。B10/B16 的 L3 对应上层。B01–18 没有提前教翻面，B19 起有翻面教学，B26 具体一步指向平转。B22 高杆、B30 成果出口均完整。另缩短六条小屏长提示。[整页、局部及测量](/private/tmp/packabunchas-phase2.Qiiukf/bridge) |
| C07/C19/C25/C27/C30 | C07 双汇口、C19 预算与 C27 长标题和计数栏可同时辨认。C25/27/30 的 49 格逐格检查，相邻不重叠，三档格边实测 **44、48、52.92 CSS px**。合成触控也完成了三题。C07/C19 的微信安全区上方沿用既有深青留白，胶囊和返回键清晰。[三档与安全区压力图](/private/tmp/packabunchas-phase2.Qiiukf/convoy) |
| S18/S20/S23/S30 | S06/18/23 空纸初局两处抓手完整。S20 的 y=-5 预置卡可见，关系提示完整换行，纸面有效触区避开便签。S30 两种解法均可见成果与出口。[102 张状态图](/private/tmp/packabunchas-phase2.Qiiukf/signal/captures) |
| P12/P25/P28/P30 | P12 完整棋盘及两页口袋，P25 双舱锁扣、P28 右锁、P30 未锁与锁右后的状态均可辨。底部同一行是撤销、提示；选中普通伙伴才在它下方显示旋转钮，拖动时收起。三档均保留舱边操作、候船区与底部间距。[320 开局](/private/tmp/packabunchas-phase2.Qiiukf/packing-opening-320.jpg) · [390 开局](/private/tmp/packabunchas-phase2.Qiiukf/packing-opening-390.jpg) · [430 开局](/private/tmp/packabunchas-phase2.Qiiukf/packing-opening-430.jpg) · [原始交互状态](/private/tmp/packabunchas-phase2.Qiiukf/packing) |
| 四张 30 关路线图 | 各站三档查看首、中、末节点。立交 B01–03 纵序与 B29–30 桥头相位、跨瓦片弯道和洞口遮挡保留。C30/S30 末端可见可达。船舱第 6/12/18/24/30 关庆祝、宽泊位与夜间效果沿 5 章分布。八行轨道图集重新烘出 332×2192 像素，RGBA 各通道与现用素材逐像素一致，430 使用同一图集。[320 路线](/private/tmp/packabunchas-phase2.Qiiukf/routes-320.jpg) · [390 路线](/private/tmp/packabunchas-phase2.Qiiukf/routes-390.jpg) · [430 路线](/private/tmp/packabunchas-phase2.Qiiukf/routes-430.jpg) · [轨道渲染指标](/private/tmp/packabunchas-phase2.Qiiukf/final-rail-render.out) |

采图使用 `godot --path godot --script res://tests/<入口>.gd -- <临时输出> [宽度]`，立交与编队使用 `capture_bridge`、`capture_convoy`，星讯使用 `signal_expansion_test`，船舱使用 `packing_motion_test`，地图使用 `station_routes_test`。另在正式预备项目运行 `packing-route-bake.gd` 和 `tests/packing-route-render.gd`。最终采图及轨道检查均退出 0。[立交完整命令](/private/tmp/packabunchas-phase2.Qiiukf/bridge/capture-results.json) · [编队命令](/private/tmp/packabunchas-phase2.Qiiukf/convoy/WORKLOG.md) · [轨道命令](/private/tmp/packabunchas-phase2.Qiiukf/final-rail-render.result.json)

## 四、说明同步、产品约束与待验边界

玩法总索引、路线、大厅相关说明和四站说明已同步当前开放范围。按制作人本轮确认，船舱沿用底栏双按钮／伙伴下方旋转，文字依实际舱数标左右。P07–12 单舱，P13–18 为独立双舱，P19–24 反向联动，P25–30 引入锁舱。阶段一报告保留当时记录。[玩法总索引](../game-design/README.md) · [关卡地图](../game-design/route/README.md) · [船舱](../game-design/gameplay/packing/README.md) · [立交](../game-design/gameplay/bridge-workshop/README.md) · [星讯](../game-design/gameplay/star-letter-weaving/README.md) · [编队](../game-design/gameplay/starport-convoy/README.md)

确定性空间因果由逐动作回放、逐帧编队对照和多解判定验证。自主求助保留观察、关系、具体一步；低成本试错由拒绝动作、撤销及失败后的局部修复验证。通关成果保存在本机，只在保存确认后解锁下一关，写失败与冷启重试保留同一成果身份。真人能否理解这些因果、记住伙伴并愿意继续，仍需试玩。[签批产品宣言](../game-design/product/brainstorm/product-manifesto.md)

- **实体微信待验。** 本轮覆盖真实 WASM 加模拟宿主。后章 07–30 长时跨站、触屏手感、后台恢复及内存走势仍须在实体设备验证。原生无头环境还有 macOS 系统证书提示；若干测试退出时有既有 ObjectDB／资源占用提示，立交单次板级测试为 9 个对象、2 份资源。
- **真人试玩待验。** B19 首次翻面、P25 首次锁舱、C19/C27 预算与 S20 接缝是本轮应观察的机制拐点。自动化验收没有测量理解率、求助率与自愿继续。
- **星图 WP-5B 待验。** 新净图、辨识门控与后续批准清单未启动，当前开放数为 5。
