# 星际拼客 Godot 客户端

使用 Godot **4.7.2**、GDScript 和 Compatibility 渲染器。暖光船坞本期开放四个入口进入独立地图：船舱拼装、星讯编织、拼合星图、星港编队。底层仍保留五份玩法与数据；陨石立交入口暂隐藏，但 B01–B30 实现、题面和既有存档兼容保留，后续按需恢复。星港编队开放 60 关，其余开放路线各 30 关。普通首通、章末首通与重玩按本批配置起飞或返航，每站全部完成后定位末关。

星讯 S01–S30 使用独立存档和译读回执。拼合星图开放 J01–J30，共 30 幅净图，保留旋转、三片分页、单键提灯手势提示与画册。

四站按[存档与恢复](../docs/game-design/shared/systems.md#存档与恢复)区分局内状态和持久记录。普通编辑、翻页与撤销不写入存档。切后台返回同一局可继续，离关或冷启从初态开始，保留已验证的成果、画册与提示权益。

编队 C01–C60 可逐拍试运行、暂停、诊断与返航，C06 保留艇起点并允许擦除其上的可编辑轨道。规则与存档边界见[各站当前说明](../docs/game-design/gameplay/README.md)。

开发者工具默认导入目录为 `export/wechat/generated/project/`（相对本目录）。[微信包体与音画报告](../docs/review/README.md#微信包体与音效)记录的是较早的五站各 30 关构建，不能用来确认当前包体、设备表现或发布状态。

星港的跨目录存档回归可从仓库根目录运行 `godot --headless --path godot --script res://tests/convoy_catalog_upgrade_test.gd`。使用临时存档验证签收、跳转和冷启动。传入 `-- --previous-save-dir=<旧版隔离档目录>` 可复验升级前实际签收的 30 个记录。

## 在 Mac 上运行

在仓库根目录准备素材，再打开 `godot/project.godot` 并按 **F5**。

```sh
node godot/tools/import_staging_levels.mjs --slice full --check
node godot/tools/sync_assets.mjs
/Applications/Godot.app/Contents/MacOS/Godot --editor --path godot
```

同步以 `godot/source/` 的关卡目录、规则对照及夹具，以及 `art/` 的生产原件为输入，生成 `godot/assets/` 与来源 SHA-256 清单。规则转换器从签批暂存源件导出生产数据和隔离测试夹具。运行客户端从生成的资源加载题面。同步需要 Node.js 和 Python Pillow。上方天空开口仍按原遮罩规则生成。

运行资源与导入缓存为本机生成文件。编辑应从对应主源进行，`godot/assets/` 中的副本由同步器更新。星图净图、原生切分身份与批准范围由 [签收来源映射](../art/source/star-chart-puzzle/signed-sources.json) 定位。设置只读取 [六项独立切件](../art/README.md#设置与教学图)。迁移范围及原始清单见[单源收拢记录](../docs/maintenance/repo-cleanup-audit.md#阶段-1b-lite-单源收拢记录)。

| 位置 | 职责 |
| --- | --- |
| `app/boot.tscn`、`app/boot.gd` | 冷启动驻留、首访识别与直达 P01、补载重试、入港交接、直达／地图双返回、大厅与四个开放入口转场、共用配乐和输入生命周期；底层仍保留第五套路线兼容。 |
| `app/onboarding_state.gd` | 轻量历史证据识别；独立保存直达已展示和自主选站成功，合并真值、原子替换、读回确认及失败重试。 |
| `app/route_transition.gd` | 每次原生转场独立管理遮罩、暂停和取消。Boot 提供编队分片准备与切换操作，在转场完成后恢复输入和系统返回键。 |
| `app/home_journey.gd` | 各站独立续玩目标与船舱全通前的固定推荐。 |
| `scenes/loading/loading.tscn` | 舱壁、文字、进度槽、同位重试按钮和可编辑的 `AnimationPlayer` 时间轴。 |
| `scenes/home/home.tscn` | 首页铭牌、定稿挂点、四个开放入口触区与按压反馈；陨石立交入口暂隐藏。与 Loading 共享同一个背景节点。 |
| `scenes/home/home_motion.tscn` | 首页动效图层与共用时钟，覆盖天空、水灯、船舱、浮舟和货车。 |
| `scenes/home/home_actors.tscn`、`scenes/home/home_skiff_motion.tres` | 船舱伙伴、货车和浮舟的可编辑 Godot 时间轴。 |
| `scenes/packing/packing_route.tscn` | 船舱拼装纵向选关、四态、固定导航、拖动和 52×52 px 关牌触区。从现有正式目录和 2× 分层生成运行资源。 |
| `scenes/route/route_map.gd`、`station_route.tscn` | 共用选关触控和四态渲染。四个开放入口按各自无字原画、接缝、徽章和路径回拼；底层五套关卡目录仍由 `source/phase-one/route-data.js` 生成。 |
| `scenes/packing/packing_board.tscn`、`packing_attempt.gd` | P01 机库与原题面、拖放校验、落位／受阻／满载反馈、指导与本机存档。 |
| `scenes/star-letter-weaving/signal_board.tscn`、`signal_attempt.gd` | S01–S30 青木工作台、单行工具、真实九卡目录、局内撤销、译读与首通回执。棋盘决定绘制内容，`signal_board_cache.gd` 管理五层缓存的刷新与释放，`signal_level_handoff.gd` 管理单次跨关。Boot 核对目标并签收回执。 |
| `scenes/star-chart-puzzle/chart_board.tscn`、`chart_attempt.gd`、`chart_motion.tres` | 拼合星图的真实净图切分、托盘交互、本机进度与可编辑点亮时间轴。 |
| `scenes/guides/station_guide.tscn` | 五套玩法共用说明弹窗，按站载入图示，显示步骤、横滑页脚和底部「返回游戏」；大厅本期开放四个入口。 |
| `scenes/settings/settings.tscn`、`shared/preferences.gd` | 大厅设置、船舱菜单、重玩确认与本机偏好。音乐与摆放／满载音效分别使用 `Music`、`SFX` 总线。 |
| `shared/paper_dialog.gd` | 设置与玩法说明共用的暖纸、深青铭牌、关闭键、遮罩和皮革主按钮。 |
| `shared/portrait_layout.gd` | 720×1280 逻辑坐标、等比取景与移动端安全区换算。 |
| `source/` | 船舱、陨石立交、星讯和星港的关卡来源，星图规划导出、选关数据与回归夹具。星图切图数据归 `art/source/star-chart-puzzle/`。 |
| `tests/` | 启动状态回归和独立的双尺寸实采入口。 |

## Web 与微信导出

从仓库根目录运行。Web 使用 Godot 4.7.2 单线程发布模板。设置 `WEB_TEMPLATE` 可指定 ZIP，相对路径按执行命令时的当前目录解析。未设置时，脚本读取下例的 macOS 默认路径。缺少模板时，报错会标明查找的路径和变量名。

```sh
export GODOT_BIN=/Applications/Godot.app/Contents/MacOS/Godot
export WEB_TEMPLATE="$HOME/Library/Application Support/Godot/export_templates/4.7.2.stable/web_nothreads_release.zip"
node godot/export/web/build.mjs

# 将下面的示例路径替换为已验证兼容的 Godot 4.7.2 ABI 1 r2 小游戏模板。
export WECHAT_TEMPLATE="/path/to/compatible-r2.zip"
# 提审配置。使用新输出目录，不沿用旧包。关闭追踪、激励视频、试玩和自动验收。
unset WECHAT_REWARDED_AD_UNIT_ID WECHAT_CDN_MANIFEST WECHAT_BENCH_BASELINE
export WECHAT_BUILD_OUT="$(mktemp -d)"
SHARE_FLAG=1 WECHAT_PERF_TRACE=0 WECHAT_QUIET_PREVIEW=1 WECHAT_QA_FLOW=0 WECHAT_TEST_THREE_FREE_HINTS=0 \
  node godot/export/wechat/build.mjs "$WEB_TEMPLATE" "$WECHAT_TEMPLATE"
```

- Web 默认输出到 `godot/export/web/generated/`，也可通过 `WEB_BUILD_OUT` 指定仓库外的空目录。
- 微信构建接收两个模板路径，可用第三个参数指定已准备的工程目录。若其中的 `shared/platform.gd` 与当前微信适配脚本不一致，构建会在导入前停止。省略第三个参数即可重新准备工程。开发者工具默认导入 `godot/export/wechat/generated/project/`。`WECHAT_BUILD_OUT` 指定输出根目录，`WECHAT_GAME_DIR` 指定其下的游戏目录名，默认是 `project`。目录名须以小写字母开头，只含小写字母、数字或连字符。设置 `WECHAT_GAME_DIR=wechat` 可沿用原来的 `generated/wechat/` 路径。
- 微信非 QA 包只下发四站，船舱地图与棋盘仍分包。陨石立交专属内容在导入前排除，`core` 继续携带旧档读取脚本、关卡目录、共用蒸汽和三角图、烘焙大厅图。仓库与同步源仍保留五站。模拟广告仅供 `wechat-smoke` 和 QA，五站联调用独立输出目录并设置 `WECHAT_QA_FLOW=1 WECHAT_QUIET_PREVIEW=0`。切换模式时重新准备工程。
- 构建后运行 `TEST_PACKAGE="$WECHAT_BUILD_OUT/project" node --test godot/export/wechat/tests/ownership.test.mjs` 检查实际分包、核心资源及模拟接口。对正式静默包用 `QUIET_CHECK=1 TEST_PACKAGE="$WECHAT_BUILD_OUT/project" node godot/export/wechat/tests/web-flow.cjs 390` 验证首次直达 P01、仅有立交异常旧档时回大厅及进入船舱。五站 QA 包改用 `QA=1` 替换 `QUIET_CHECK=1`。使用自定义目录名时替换 `project`。
- 省略 `SHARE_FLAG` 时默认开启[分享换提示](../docs/game-design/shared/planning/gesture-hints/README.md#防吞单的状态机)。非 QA 构建拒绝关闭分享、配置广告位、开启三次试玩或复用含旧提示规则的暂存工程。仅隔离 QA 可用 `WECHAT_QA_FLOW=1 WECHAT_TEST_THREE_FREE_HINTS=1`。提审前以实际输出目录运行 `TEST_HINT_PACKAGE="$WECHAT_BUILD_OUT/project" node --test godot/export/wechat/tests/hint-channels.test.cjs`。[明信片分享](../docs/game-design/gameplay/star-chart-puzzle/README.md)不依赖此开关。微信版不申请写相册权限。弹窗保留图文和「分享明信片」按钮。确认后先检查 `wx.showShareImageMenu` 能力，再将游戏内主图按原始尺寸编码为无字 JPEG，竖图和方图均保留完整画幅。图片暂存在微信用户目录，与进度文件分开。分享菜单打开后留一张供微信读取，下次分享前清理。

- 在仓库根目录执行 `FOLD_CHECK=1 node godot/export/wechat/tests/web-flow.cjs 327`，末尾参数依次换成 460、717、940，使用关闭 QA 的微信包、Playwright 和 Chromium 验证折叠、展开与 P01 已落子恢复。可用 `PLAYWRIGHT_MODULE`、`CHROMIUM_BIN` 指定本地路径，`TEST_EVIDENCE` 指向已创建的临时输出目录。327 另验冷启提示和误触拦截。
- [微信存档恢复](export/wechat/host/saves.js#L68)遇到无法识别的根目录访问错误时，先列出用户目录，确认没有存档目录才尝试新建，复查可访问后再扫描。既有目录不可读或复制失败时继续阻止启动与写入。首次写入未扫描的目录前须确认其为空。不会按版本清除缓存、存档或提示回执。排查时看 `save_directory_initialized`、`save_files_restored` 或 `save_restore_failed` 的阶段与相对路径。

用 `node --test godot/export/web/template.test.mjs` 检查模板路径。在上述变量已设置的情况下，用 `COLD_BUILD_FULL=1 node --test godot/export/wechat/tests/cold-build.test.mjs` 验证冷热导出。

## 验证

```sh
GODOT_BIN=/Applications/Godot.app/Contents/MacOS/Godot
"$GODOT_BIN" --headless --path godot --import
"$GODOT_BIN" --headless --path godot --script res://tests/boot_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/onboarding_state_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/onboarding_boot_test.gd
python3 godot/tests/onboarding_cold_process_test.py --evidence /tmp/onboarding-cold-review
"$GODOT_BIN" --headless --path godot --script res://tests/home_motion_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/home_settings_layout_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/navigation_size_test.gd
node godot/export/wechat/tests/run-transition-navigation.mjs
"$GODOT_BIN" --headless --path godot --script res://tests/home_interaction_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/home_journey_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/home_journey_boot_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/ch1_durability_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/next_level_boot_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/four_station_completion_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/home_skiff_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/home_sky_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/home_water_test.gd
# 需要实际 GPU：两档大厅普通/减动效与原完整屏幕水光逐像素对照。
"$GODOT_BIN" --path godot --script res://tests/home_water_render_test.gd
# 五站玩法说明「返回游戏」真实墨迹差分。可在 -- 后指定独占采图目录。
"$GODOT_BIN" --path godot --script res://tests/station_guide_render_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/lobby_navigation_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/route_transition_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/settings_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/packing_route_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/packing_menu_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/packing_attempt_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/packing_motion_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/packing_candidate_tray_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/station_routes_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/bridge_attempt_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/bridge_board_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/bridge_motion_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/bridge_completion_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/signal_attempt_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/signal_board_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/signal_handoff_test.gd
"$GODOT_BIN" --headless --path godot --script res://export/wechat/tests/signal_performance_test.gd
"$GODOT_BIN" --path godot --rendering-method gl_compatibility --fixed-fps 60 --script res://export/wechat/tests/signal_performance_test.gd -- --render-only
"$GODOT_BIN" --headless --path godot --script res://tests/chart_attempt_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/chart_board_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/chart_gesture_quota_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/chart_gesture_board_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/chart_hint_channel_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/chart_free_hints_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/chart_hint_layout_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/chart_replay_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/chart_tray_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_attempt_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_lifecycle_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_reentry_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_board_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_playtest_hints_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_gesture_quota_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_gesture_board_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_hint_channel_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_replay_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_catalog_upgrade_test.gd
"$GODOT_BIN" --headless --path godot --script res://export/wechat/tests/convoy_idle_test.gd
"$GODOT_BIN" --path godot --rendering-method gl_compatibility --script res://tests/convoy_performance.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_motion_test.gd
node godot/tests/convoy_parity.mjs
node --test godot/export/wechat/tests/onboarding-save.test.cjs
python3 godot/tools/check_contracts.py --assets
# 首访双屏普通／减动效真实采图，输出只在仓库外。
"$GODOT_BIN" --path godot --rendering-method gl_compatibility --fixed-fps 60 --script res://tests/onboarding_stage2_capture_test.gd -- --capture=/tmp/onboarding-stage2-review
# 宿主离线挂载夹具需要真实隔离图集工程的绝对路径；不生成微信包。
ATLAS_PROJECT=/path/to/isolated-atlas-project
python3 godot/tests/onboarding_wechat_offline_test.py --evidence /tmp/onboarding-wechat-review --atlas-project "$ATLAS_PROJECT"
"$GODOT_BIN" --path godot -- --reduce-motion
```

上列为 `godot/tests/` 当前 `*_test.gd` 与 1 个星港跨实现对照脚本的原生回归入口。`--reduce-motion` 强制使用减动效，用于复验。`spikes/` 已退役；首章新旧存档隔离与失败重试已列入回归，实体移动设备验证待完成。 [加载、大厅和设置验收](../docs/review/README.md#界面实采与签收)

运行 `"$GODOT_BIN" --path godot --fixed-fps 60 --script res://tests/capture_boot.gd -- round1 /tmp/loading-home-round1-review/390x844 390 844` 采集正常启动、四个开放站点普通操作后返回大厅不产生续玩标签及地图往返转场。320×568 改填并另存对应输出目录，逐帧桥灯比较由采图入口执行。

运行 `"$GODOT_BIN" --path godot --fixed-fps 60 --script res://tests/capture_home_motion.gd -- /tmp/lobby-journey-review journey` 采两档四态及四个开放站点两位数关号状态。该入口真实启动大厅，使用隔离存档与明确展示夹具；真实保存、恢复与回执由大厅原生回归另验。截图按研发期约定保留临时目录。[本期四站证据](../docs/review/README.md#界面实采与签收)

运行 `"$GODOT_BIN" --path godot --fixed-fps 60 --script res://tests/capture_home_motion.gd -- /tmp/loading-home-round2-review round2` 采两档上排窗光和四个开放入口按压回弹，并测上排实际印字与箭头的内盘净空。重试状态用 `capture_boot.gd -- round2-retry <输出目录> <宽> <高>` 采集。

运行 `"$GODOT_BIN" --path godot --script res://tests/packing_menu_test.gd -- /tmp/packing-menu-review` 可用隔离存档采集三档选关菜单、两档局内菜单、重玩确认和 P01 引导图。

运行 `"$GODOT_BIN" --path godot --script res://tests/packing_motion_test.gd -- /tmp/packing-motion-review` 采集三档 P01–P30 开局、提示与起飞画面，验证 P09 跨页候船、回袋及撤销。原 P39／P51 等特殊布局另以隔离夹具回归。测试用合成触控事件、独立存档及正式大厅、航线和棋盘。起飞档位源见 [Godot 关卡配置](tools/packing_takeoff_tiers.json)，素材与音轨见 [源文件清单](../art/README.md#船舱拼装)。

通用设计草图使用 `python3 godot/tools/design_wireframes.py`，默认写临时目录，可用 `--output` 指定输出。星图专用脚本 `star_chart_board_draft.py` 依赖旧版切分配置，当前无法重绘，详见[制图依赖](../demo/README.md#星图原型)。

运行 `"$GODOT_BIN" --path godot --script res://tests/packing_route_test.gd -- /tmp/packing-route-review` 采集船舱两档选关、返航与环境带。末尾可加 `--clips` 或 `--scroll-clip`，分别采 30 fps 返航或 本线连续滚动帧。 [分期规则与资产](../art/motion/README.md#选关与返航)

运行 `"$GODOT_BIN" --path godot --fixed-fps 60 --script res://tests/navigation_size_test.gd -- --capture-dir=/tmp/navigation-size-captures --report=/tmp/navigation-size-after.json` 实采大厅、五站选关、五站编辑态、星图结算、星讯读信、画册与壁纸预览。原生与模拟胶囊均覆盖两档手机，模拟胶囊另测 744×1133、460×672、717×781 和 940×665。过渡层用 `node godot/export/wechat/tests/run-transition-navigation.mjs /tmp/navigation-size-captures` 在隔离的真实微信脚本夹具中补采；两者均不写真实存档。

运行 `"$GODOT_BIN" --path godot --script res://tests/station_routes_test.gd -- /tmp/station-routes-review` 采集四站双尺寸首访、同进度、三位数及接缝。 [四站素材与验收](../docs/game-design/route/README.md#godot-四站选关)

运行 `"$GODOT_BIN" --path godot --script res://tests/signal_board_test.gd -- /tmp/signal-s01-review` 可采集 S01 选中、横牌、翻牌、来信和返航。使用隔离存档与两个原尺寸视口。 [S01 Godot 验收记录](../docs/review/README.md#界面实采与签收)

运行 `"$GODOT_BIN" --fixed-fps 60 --path godot --script res://tests/chart_board_test.gd -- /tmp/chart-review --record` 可采集拼合星图双尺寸 2× 关键帧、660×1428 默认桌面窗口和 J01／J04 五幕演出连续帧及实测 SFX 事件。脚本由实际大厅进入四道验收题及过渡题 J03，并将存档导向临时目录。 [拼合星图 Godot 验收](../docs/review/README.md#界面实采与签收)

运行 `"$GODOT_BIN" --path godot --rendering-method gl_compatibility --fixed-fps 60 --script res://tests/chart_gesture_board_test.gd -- --capture=/tmp/chart-gesture-review` 采集 J07 转向／落槽、J21 跨页、首触与减动效；`chart_hint_channel_test.gd -- --capture=/tmp/chart-channel-review` 采集提灯六态与渠道补领。两者覆盖 320×568／390×844、底部安全区 0／34 和 2× 帧缓冲，全部使用隔离存档。

星港手势使用 `"$GODOT_BIN" --path godot --rendering-method gl_compatibility --fixed-fps 60 --script res://tests/convoy_gesture_board_test.gd -- --capture=/tmp/convoy-gesture-review`，渠道使用 `convoy_hint_channel_test.gd -- --capture=/tmp/convoy-channel-review`。两者覆盖双尺寸、底部安全区 0／34、两格铺拆、C22、失败现场、六态与防吞单；截图和存档均只写临时目录。

运行 `"$GODOT_BIN" --path godot --disable-vsync --fixed-fps 30 --script res://tests/capture_bridge.gd -- /tmp/bridge-320 320` 采集陨石立交 320×568／34 px 安全区，参数改为 `/tmp/bridge-390 390` 采集 390×844。全题库模式下两档底部安全区均为 34 px，输出 2× 关键帧与 `measurements.json`。[陨石立交 Godot 验收](../docs/review/README.md#界面实采与签收)

在尺寸后追加 `experience` 可采集纸签、两层提示、全件堵路及入场的 13 个状态。专项使用 320 底部安全区 34 px、390 底部安全区 0 px。

在上述采图命令的尺寸后追加 `trays`，可单采待装区。320×568 使用 34 px 底安全区，390×844 使用 0 px。两档均采 B02 平转、B29 三槽真实翻面回槽、向上拖起及分格按压，同时保留 B01、B03 和六件分页样本。用 `python3 -B demo/tools/candidate-trays-sheet.py --bridge-rotation /tmp/bridge-320 /tmp/bridge-390` 生成[双屏六态](../docs/review/gameplay/bridge-workshop/godot/tray-rotation.png)。

## 玩法说明

五套玩法的选关菜单共用暖纸弹窗，背景保留当前选关页；本期大厅开放其中四个入口。船舱三页图示依次展示拖入伙伴、对齐后松手、满舱完成。陨石、星讯、星港各三页，拼合星图五页。横滑换页，页点仅指示当前页。底部「返回游戏」与选关的「玩法说明」同宽，点它或系统返回均回到同一选关位置。 [图示与复用来源](../art/README.md#设置与教学图)

P01 局内菜单的玩法说明展开船舱下方的教学纸签，允许在原局面继续操作。合法试放显示浅金虚线与半透明伙伴，松手后根据规则登船。纸签使用独立的 56×44 px「收起」触区。 [局内纸签认可稿](../art/README.md#设置与教学图)

```sh
"$GODOT_BIN" --path godot --script res://tests/station_routes_test.gd -- /tmp/station-guides-review --guides-only
"$GODOT_BIN" --path godot --script res://tests/packing_menu_test.gd -- /tmp/packing-guide-review
```

两条采集命令都用独立测试存档。Godot macOS Compatibility 已实采 320×568 及 390×844 的五套玩法说明页，验证鼠标及合成触摸横滑、页码边界、底部按钮、系统返回、底层点击隔离及选关位置保留；大厅本期只开放四个入口。船舱补验打开与关闭说明全程不实例化 P01、不产生存档。移动设备的原生触摸与系统安全区待真机验收。

早期机库验收使用 2×2 棋盘与两位伙伴，当前 P01 为 4×3 与三位伙伴。两个视口已实采开局、试放、受阻回位、落位及满载，当时验证了收起仍可编辑与旧版盘面恢复。当前离关后从初态开始。P04 的 4×3 题面和三位伙伴随其原生关卡迁移另验。 [机库接入验收](../docs/review/README.md#界面实采与签收)

## 制图和独立验证

`python3 -B godot/tools/chart_art_batch.py --help` 列出星图候选净图质检参数。使用隔离目录、正式签批输入与独立的 `--out`。草案 `approved: false` 保持未签批状态，质检通过不能签发或替代 WP-5B。保留原画指纹、重拼误差和两人独立 S/U 记录。

[微信 smoke 工程](export/wechat-smoke/)用于验证启动和场景桥，独立运行 `node --test godot/export/wechat-smoke/host/tests/*.test.cjs`。旧兼容模板与 2026-11-28 初版报告仅对应原构建。正式客户端以当前导出脚本、[实机与回归](../docs/review/README.md)和实际包体为准。追踪包需同时核对构建号、编译失败数、配置保留和设备日志，不能从历史实验推断通过。

核查新约束时覆盖正常、边界、中断与重试，构建或发布之前分别确认开发工具、原生、微信与真机结果。资源清理先核对源文件、授权、引用和哈希。临时测试输出默认到仓库外，发布需单独授权。

## 微信 WebGL 引擎补丁

小游戏使用原 r2 模板的 JS 工厂和 ABI。WebGL 先分配各个变体的记录，首次绑定时由 Godot 原有路径编译、链接、验证状态并缓存结果。导出器从固定的 r2 ZIP 和仓库中的二进制差量重建 WASM，首次构建需要 Git，后续使用本机导出缓存。原生 Godot 和独立 smoke 项目继续使用原有入口。

### 源码与复现

Godot 源码为 `4.7.2-stable`，提交 `ed1daf0bf001b61586d9930840f2f1394092c079`。本次构建使用 Emscripten 4.0.3 和 SCons 4.9.1。新旧配套 `godot.js` 逐字节相同，SHA-256 为 `83564c38145394327a3879eb1c05c5c777e5cb82c50a8f4995451e10e213eea1`。

在该提交的专用构建目录中，按 r2 模板的同一适配，把 `platform/web/detect.py` 编译与链接参数中的两处 `SUPPORT_LONGJMP='wasm'` 改为 `SUPPORT_LONGJMP='emscripten'`。应用[渲染器源码补丁](export/wechat/engine/web-gles3.cpp.patch)，激活上述 SDK 后构建。[r2 的原始构建脚本](https://github.com/AnranS/godot_for_minigame/blob/v0.3.3/scripts/build_wasm_template.sh#L129)

```sh
scons platform=web target=template_release arch=wasm32 optimize=size \
  wasm_simd=no threads=no dlink_enabled=no javascript_eval=yes \
  module_webrtc_enabled=no module_webxr_enabled=no module_openxr_enabled=no -j10
unzip -p bin/godot.web.template_release.wasm32.nothreads.zip godot.wasm | shasum -a 256
```

目标 WASM 的 SHA-256 为 `131c6bf6ad752e33fed0061093f07cc96dd24151602c86466803b1bb442cfe79`。从已验证 r2 解压出的基线为 `e2903213d82ca289e2c7e8c2548196358b149b8f5ce8422c1d67426d1ec69d9a`。仓库差量是这两份原始 WASM 之间的正向 Git binary patch，经 gzip 压缩。导出器在 Brotli 压缩前核对目标摘要，运行时没有打补丁步骤。[导出实现](export/wechat/engine/prepare-runtime.mjs)
