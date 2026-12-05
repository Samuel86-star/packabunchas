# 四航线首章集成验收 · 2026-11-28

**交制作人复核。** Godot 4.7.2 的船舱拼装、陨石立交、星讯编织、星港编队当前已开放首章 6 关，共 24 关。四张地图与可玩目录一一对应，第 6 关通关后停在末关。拼合星图保留 J01、J03、J04、J07、J21。工作区未提交，版本基线为 `d7a53219` 加本次工作树，实体微信和真人试玩待验。[施工方案](../dev/godot-five-routes-level-migration.md) · [前审](godot-five-routes-level-migration-review-2026-11-28.md) · [签批输入指纹](level-design-staging/HANDOFF.md)

本轮本机证据目录为 `R=/private/tmp/packabunchas-stage1-1ukjnp1h`。正式准备目录为 `PROJECT="$R/validated-project"`，先用 `mkdir "$PROJECT"` 建立空目录。下列命令从仓库根目录执行，引擎版本为 `4.7.2.stable.official.ed1daf0bf`。`WEB` 和 `WX` 分别指本机已校验的官方 web_nothreads_release.zip 和兼容 r2 模板。测试使用独立临时存档。临时图和包可按对应入口复算。

## 一、构建、字体与资源清理

| 实跑命令或检查 | 退出码 | 结果 |
| --- | ---: | --- |
| `node godot/tools/import_staging_levels.mjs --slice ch1 --out "$R/contract"`，`node godot/tests/staging_contract.mjs "$R/contract"` | 0 / 0 | 首先在隔离目录验证 C06、S02/S30、P01/P29、B22、J01/J09/J19。星图的两个起手、分页、错槽恢复单独回放。 |
| `node godot/tools/import_staging_levels.mjs --slice ch1`，同命令加 `--check` | 0 / 0 | 四个源目录逐题断言数字 ID 1–6、玩法键、章节和标题。B/S 运行资源沿用玩法键签发回执。规则、初态和提示分别映射，见证、反例及恢复写入测试夹具。五站签批指纹匹配。 |
| `node art/fonts/collect-runtime-glyphs.mjs`，`python -B art/fonts/build-subset.py "$WENKAI"`，`python -B art/fonts/build-storybook-subset.py "$NOTO"` | 0 / 0 / 0 | 原授权字源与 OFL，两套子集各 923 码点。保留既有星图签批引用的 Storybook 字体原件，新的运行子集为 `art/fonts/storybook-display-runtime.ttf`。 |
| `node godot/tools/sync_assets.mjs`，`godot --headless --path godot --log-file "$R/final-import-engine.log" --import` | 0 / 0 | 255 项清单逐项核验 SHA-256，星图运行资源与清单条目对照本轮开始时完全一致。 |
| `node godot/export/wechat/prepare.mjs "$PROJECT" "$WEB"`，`WECHAT_BUILD_OUT="$R/wechat" node godot/export/wechat/build.mjs "$WEB" "$WX" "$PROJECT"` | 0 / 0 | 新临时工程导入、Web 导出、PCK 拆包、包体门禁通过。正式包构建 ID 为 **288f8e2872b9**。 |
| `node --test godot/export/wechat/tests/font-coverage.test.mjs` | 0 | 3/3，通过两张真实 cmap 和缺字反例。对最终微信准备工程调用 `font-coverage.mjs` 的 `validateFontCoverage()`，642/642 个所需字符均覆盖，缺字 0。[两套 cmap 实测](/private/tmp/packabunchas-stage1-1ukjnp1h/font-coverage.json) |
| `node godot/export/wechat/packing-partner-test.mjs` | 0 | 6 关、336 项姿态／状态验证、48 张图集、24 次跨关缓存复用。Godot 导入纹理共 1,414,762 字节。 |

字体构建使用本机带 fontTools 的 `/opt/homebrew/Cellar/ocrmypdf/17.8.1/libexec/bin/python`。两个源文件为 `/private/tmp/packabunchas-LXGWWenKai-Regular.ttf`、`/private/tmp/packabunchas-NotoSerifSC.ttf`。模板位于 `/private/tmp/packabunchas-wechat-smoke.rHWEh4/`，构建脚本校验兼容模板 SHA-256。

| 微信投放单元 | 字节 |
| --- | ---: |
| 主包 | 184,397 |
| runtime/ | 7,105,144 |
| core/ | 3,644,970 |
| pack-packing/ | 3,466,721 |
| pack-signal/ | 1,096,986 |
| pack-chart/ | 2,987,874 |
| pack-bridge/ | 1,124,576 |
| pack-convoy/ | 1,475,040 |
| 总量 | 21,085,708 |

主包门槛为 < 4,000,000 字节，总量门槛为 ≤ 30,000,000 字节。各分包数字包含该目录中的宿主附件，`measurements.json` 另列规则 PCK 的裸字节与哈希。产物在 `$R/wechat/project/`、`$R/wechat/whole.pck`、`$R/wechat/measurements.json`。

**清理差集。** 新增 `signal-play/levels.tres`，退休 `signal-play/s01.tres`。增量同步也会移除该旧副本与同名导入元数据。变更 12 项为 B/C 规则、P 规则／地图、B/C/S 地图、P 的三张教学图与两套字体。运行资源目录的孤立 `.import`、旧 S01 导入缓存和清单哈希不匹配项均为 0。检查整包及 core，五站规则都可在分包挂载前读取。生产包未包含 `tests/`、`docs/`、旧 S01 或 QA 专用答案。150 份 JSON、150 份题卡与两份受保护星图文件的 302 项开工指纹复核一致。[差集与核验脚本产物](/private/tmp/packabunchas-stage1-1ukjnp1h/asset-diff.json) · [正式包条目核验](/private/tmp/packabunchas-stage1-1ukjnp1h/pack-inventory.json)

## 二、原生回归、双端同构与宿主

Godot 回归逐项退出码如下。命令为 `godot --headless --path godot --log-file "$R/tests/<名称>.engine.log" --script res://tests/<名称>.gd`。地图采图入口使用原生 OpenGL，参数见第三节。标准输出和退出码分别存于 `$R/tests/<名称>.out` 和同名 JSON。

| 原生入口 | 退出码 | 原生入口 | 退出码 |
| --- | ---: | --- | ---: |
| `boot_test.gd` | 0 | `home_settings_layout_test.gd` | 0 |
| `bridge_attempt_test.gd` | 0 | `home_skiff_test.gd` | 0 |
| `bridge_board_test.gd` | 0 | `home_sky_test.gd` | 0 |
| `bridge_motion_test.gd` | 0 | `home_water_test.gd` | 0 |
| `ch1_durability_test.gd` | 0 | `lobby_navigation_test.gd` | 0 |
| `chart_attempt_test.gd` | 0 | `packing_attempt_test.gd` | 0 |
| `chart_board_test.gd` | 0 | `packing_menu_test.gd` | 0 |
| `convoy_attempt_test.gd` | 0 | `packing_motion_test.gd` | 0 |
| `convoy_motion_test.gd` | 0 | `packing_route_test.gd` | 0 |
| `home_interaction_test.gd` | 0 | `settings_test.gd` | 0 |
| `home_journey_boot_test.gd` | 0 | `signal_attempt_test.gd` | 0 |
| `home_journey_test.gd` | 0 | `signal_board_test.gd` | 0 |
| `home_motion_test.gd` | 0 | `station_routes_test.gd` | 0 |

- **持久化。** `ch1_durability_test` 在三档视口分别经大厅、地图、局内走完四站六关。阻断首通写盘时，当前结果可以重试，大厅与地图均不解锁。C/B/S 在消费阶段单独拒写，再冷启，以同一 completionId 签收一次。已通重玩、六关末焦点、伪造第七关入口及冷启恢复均有断言。船舱另测同关旧实例迟写、异关并存、整文件或邻关损坏保护。
- **旧档。** `godot/tests/fixtures/legacy/` 的两份首通档由基线 `d7a53219` 的原始 P/S 脚本和题库生成，并由旧实现冷启读回确认。Boot 在这两份旧档与旧 P60 顺序索引并存时推荐 P01。游玩后仍逐字节保留旧档。新 P 使用 `packing-v2.cfg`，新 S 使用 `signal-weaving.sNN.cfg`。微信宿主允许恢复旧文件，拒绝向旧名写入。
- **规则。** `node godot/tests/convoy_parity.mjs` 退出 0。JS/Godot 对照 29 个场景、32 笔编辑、175 帧，含 C06 起点擦轨、C07 隔离碰撞、失败与恢复。B 用非零初向验证「摆正」，P 验证 12 组反例恢复，S 验证非放置提示动作及隔离拓扑双解。J 三个切片用原生规则单独复核。原有 demo 目录测试 `node --test demo/tests/phase-one-catalog.test.js` 退出 0，6/6。
- **微信。** `TEST_PACKAGE="$R/wechat/project" node --test godot/export/wechat/tests/host.test.cjs` 退出 0，11/11，含根文件白名单、文件拒写、延迟队列重试、冷启恢复和分包重试。QA 专用包拥有六关动作夹具，正式包排除了它。准备工程的 QA 脚本编译与无宿主的 `station_recovery_test.gd` 均退出 0，覆盖挂载失败重进、P01 首通与重玩、回大厅和卸载。[QA 准备与恢复逐项命令](/private/tmp/packabunchas-stage1-1ukjnp1h/qa-i31kfqoz/results.json)
- **微信模拟宿主实跑。** QA 构建 `023f979b97a1` 在 390×844 Chromium 中加载实际 Godot WASM。准备、构建、`node godot/export/wechat/tests/web-flow.cjs 390` 均退出 0。五站首通、P02 四次旋转、19 次转场、后台保存和冷启动恢复通过，浏览器错误为 0。B01 曾在顶部避让 100px 时裁掉底栏，修正后按钮触区均为 93.43×44.00 CSS 像素，落在 y=765.62–809.62 的安全区内。[实测摘要](/private/tmp/packabunchas-stage1-1ukjnp1h/qa-wasmfinal-1l8ti38o/verification.json) · [运行命令和环境](/private/tmp/packabunchas-stage1-1ukjnp1h/qa-wasmfinal-1l8ti38o/browser-390/result.json) · [修正后的整页](/private/tmp/packabunchas-stage1-1ukjnp1h/qa-wasmfinal-1l8ti38o/browser-390/bridge-board-390.png)
- **运行日志。** 部分无头运行有 macOS 系统 CA 提示，沙箱中的编辑器无法写用户级 editor settings，项目导入和导出均返回 0。若干原生测试退出时报告 ObjectDB 未释放，其中立交板测试有 9 个实例和 2 份资源占用，详细日志指向 `star-voyage.mp3` 和 `quiet-orbit.mp3`。其对长时间实机运行的影响待验。[详细退出日志](/private/tmp/packabunchas-stage1-1ukjnp1h/leaks.out)

## 三、320×568、390×844、430×932 原生视觉与输入

采集使用 Godot Compatibility 有窗口渲染。P、S、地图脚本各自遍历三档。B、C 分尺寸传参。下列每个采集入口退出码为 0。图留在临时目录，文档保留复现入口。

| 实跑入口（`godot --path godot --script res://tests/<脚本> -- <参数>`） | 画面与实看结论 |
| --- | --- |
| `packing_motion_test.gd -- /private/tmp/packing-stage1-captures` | 三档 P01 的 4×3 舱格和三位伙伴均完整，三槽可操作。两块方形及横向伙伴区别清楚。查看了提示、满舱和保存失败重试状态。 |
| `capture_bridge.gd -- /tmp/stage1-bc-native/bridge/<宽> <宽>` | B01 托盘及三键可见，首章没有“双指翻转”。非初态具体一步收起。430px 字体与微信底部触区修正后三档重新采集。 |
| `capture_signal.gd -- /tmp/signal-stage1-current` | S01 首教指向 E 的真实落点。S06 空纸、0/7，托盘首屏能同时看到 B、C。三档均以真实拖放提交并冷读回首步。 |
| `capture_convoy.gd -- /tmp/stage1-bc-native/convoy/<宽> <宽>` | C02 标头与队列只有一艇。C06 两艇、岔口、起点轨与试运行区域清楚。320px 紧凑操作区保留。 |
| `station_routes_test.gd -- "$R/routes"` | 四图首访均可辨识第 1 节点。第 6 节点在导航下方完整显示。三档首末共 24 张，六关全通时没有第 7 个关牌。 |

原生截图按尺寸归档。[320 局内](/private/tmp/packabunchas-stage1-1ukjnp1h/boards-320.jpg) · [390 局内](/private/tmp/packabunchas-stage1-1ukjnp1h/boards-390.jpg) · [430 局内](/private/tmp/packabunchas-stage1-1ukjnp1h/boards-430.jpg) · [320 地图](/private/tmp/packabunchas-stage1-1ukjnp1h/routes-320.jpg) · [390 地图](/private/tmp/packabunchas-stage1-1ukjnp1h/routes-390.jpg) · [430 地图](/private/tmp/packabunchas-stage1-1ukjnp1h/routes-430.jpg)。B/C 的截图使用 2× 渲染，对应逻辑视口见各站 `measurements.json`。[B/C 逐项证据](/tmp/stage1-bc-native/verification.json) · [星讯开局与首步](/tmp/signal-stage1-current/manifest.json) · [船舱图集与实图](/private/tmp/packing-stage1-verification.json)

## 四、产品一致性、同步范围与制作人验收边界

对应宪章第二、四、五支柱，四站分别验证了可推演的规则、自愿触发的分层提示和可靠留存的通关成果。P 的术语被转为玩家可读的动作，S 按当前盘面确认下一步，B 离开初态后收起具体行动，C 的失败诊断可重新试跑。通过确认写盘保留成果，支持随时离开与返回。功能回放可证明动作及恢复关系，真人是否发现关键一步和愿意继续需首章试玩验证。[产品宪章](../game-design/product/brainstorm/product-manifesto.md)

已同步 [当前游戏目录](../game-design/README.md)、[大厅](../game-design/home/PRD.md)、[旧档与推荐](../game-design/home/route-migration.md)、[航线与返回](../game-design/route/README.md)及四站玩法说明。原生规则与视觉、微信模拟宿主和设备体验分别取证。7–30 关仅在临时目录试过转换器的 full 模式，后续章节公开接入与全量原生回归待验。星图净图、像素重建、每题 S/U 实测、320px 逐片盲测、实体微信真机和真人首章试玩均待验。停在制作人复核点，工作区没有本轮提交或上传。
