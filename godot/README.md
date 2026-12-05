# 星际拼客 Godot 客户端

使用 Godot **4.7.2**、GDScript 和 Compatibility 渲染器。暖光船坞本期开放四个入口进入独立地图：船舱拼装、星讯编织、拼合星图、星港编队。底层仍保留五份玩法与数据；陨石立交入口暂隐藏，但 B01–B30 实现、题面和既有存档兼容保留，后续按需恢复。星港编队开放 60 关，其余开放路线各 30 关。普通首通、章末首通与重玩按本批配置起飞或返航，每站全部完成后定位末关。

星讯 S01–S30 使用独立存档和译读回执。拼合星图开放 J01–J30，共 30 幅净图，保留旋转、三片分页、三级提示与本机续拼。

编队 C01–C60 可逐拍试运行、暂停、诊断与返航，C06 保留艇起点并允许擦除其上的可编辑轨道。构建、图片和验证边界见[阶段二报告](../docs/review/godot-four-routes-stage2-acceptance.md)。

此前验证的微信全本地构建包含五套玩法 150 关与 38 轨音频；本期大厅开放其中四个入口，陨石立交入口暂隐藏。开发者工具导入目录为 `export/wechat/generated/wechat/`。正式构建参数、分包哈希和待实机验收项见[微信包体与音画报告](../docs/review/wechat-package-optimization.md)。

星港的跨目录存档回归可从仓库根目录运行 `godot --headless --path godot --script res://tests/convoy_catalog_upgrade_test.gd`。使用临时存档验证签收、跳转和冷启动。传入 `-- --previous-save-dir=<旧版隔离档目录>` 可复验升级前实际签收的 30 个记录。

## 在 Mac 上运行

在仓库根目录准备素材，再打开 `godot/project.godot` 并按 **F5**。

```sh
node godot/tools/import_staging_levels.mjs --slice full --check
node godot/tools/sync_assets.mjs
/Applications/Godot.app/Contents/MacOS/Godot --editor --path godot
```

同步以 `godot/source/` 的关卡目录、规则对照及夹具，以及 `art/` 的生产原件为输入，生成 `godot/assets/` 与来源 SHA-256 清单。规则转换器从签批暂存源件导出生产数据和隔离测试夹具。运行客户端从生成的资源加载题面。同步需要 Node.js 和 Python Pillow。上方天空开口仍按原遮罩规则生成。

运行资源与导入缓存为本机生成文件。编辑应从对应主源进行，`godot/assets/` 中的副本由同步器更新。星图净图、原生切分身份与批准范围由 [签收来源映射](../art/source/star-chart-puzzle/signed-sources.json) 定位。设置只读取 [六项独立切件](../art/ui/settings/README.md)。逐文件迁移见[单源收拢记录](../docs/maintenance/repo-cleanup-audit.md#阶段-1b-lite-单源收拢记录)。

| 位置 | 职责 |
| --- | --- |
| `app/boot.tscn`、`app/boot.gd` | 冷启动驻留、补载重试、入港交接、大厅与四个开放入口地图转场、共用配乐和输入生命周期；底层仍保留第五套路线兼容。 |
| `app/home_journey.gd` | 各站独立续玩目标与船舱全通前的固定推荐。 |
| `scenes/loading/loading.tscn` | 舱壁、文字、进度槽、同位重试按钮和可编辑的 `AnimationPlayer` 时间轴。 |
| `scenes/home/home.tscn` | 首页铭牌、定稿挂点、四个开放入口触区与按压反馈；陨石立交入口暂隐藏。与 Loading 共享同一个背景节点。 |
| `scenes/home/home_motion.tscn` | 首页动效图层与共用时钟，覆盖天空、水灯、船舱、浮舟和货车。 |
| `scenes/home/home_actors.tscn`、`scenes/home/home_skiff_motion.tres` | 船舱伙伴、货车和浮舟的可编辑 Godot 时间轴。 |
| `scenes/packing/packing_route.tscn` | 船舱拼装纵向选关、四态、固定导航、拖动和 52×52 px 关牌触区。从现有正式目录和 2× 分层生成运行资源。 |
| `scenes/route/route_map.gd`、`station_route.tscn` | 共用选关触控和四态渲染。四个开放入口按各自无字原画、接缝、徽章和路径回拼；底层五套关卡目录仍由 `source/phase-one/route-data.js` 生成。 |
| `scenes/packing/packing_board.tscn`、`packing_attempt.gd` | P01 机库与原题面、拖放校验、落位／受阻／满载反馈、指导与本机存档。 |
| `scenes/star-letter-weaving/signal_board.tscn`、`signal_attempt.gd` | S01–S30 青木工作台、单行工具、真实九卡目录、本机续局、译读与首通回执。 |
| `scenes/star-chart-puzzle/chart_board.tscn`、`chart_attempt.gd`、`chart_motion.tres` | 拼合星图的真实净图切分、托盘交互、本机进度与可编辑点亮时间轴。 |
| `scenes/guides/station_guide.tscn` | 五套玩法共用说明弹窗，按站载入图示，显示步骤、横滑页脚和底部「返回游戏」；大厅本期开放四个入口。 |
| `scenes/settings/settings.tscn`、`shared/preferences.gd` | 大厅设置、船舱菜单、重玩确认与本机偏好。音乐与摆放／满载音效分别使用 `Music`、`SFX` 总线。 |
| `shared/paper_dialog.gd` | 设置与玩法说明共用的暖纸、深青铭牌、关闭键、遮罩和皮革主按钮。 |
| `shared/portrait_layout.gd` | 720×1280 逻辑坐标、等比取景与移动端安全区换算。 |
| `source/` | 船舱、陨石立交、星讯和星港的关卡来源，星图规划导出、选关数据与回归夹具。星图切图数据归 `art/source/star-chart-puzzle/`。 |
| `tests/` | 启动状态回归和独立的双尺寸实采入口。 |

## 验证

```sh
GODOT_BIN=/Applications/Godot.app/Contents/MacOS/Godot
"$GODOT_BIN" --headless --path godot --import
"$GODOT_BIN" --headless --path godot --script res://tests/boot_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/home_motion_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/home_settings_layout_test.gd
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
"$GODOT_BIN" --headless --path godot --script res://tests/lobby_navigation_test.gd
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
"$GODOT_BIN" --headless --path godot --script res://tests/chart_attempt_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/chart_board_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/chart_tray_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_attempt_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_motion_test.gd
node godot/tests/convoy_parity.mjs
python3 godot/tools/check_contracts.py --assets
"$GODOT_BIN" --path godot -- --reduce-motion
```

上列为 `godot/tests/` 当前 `*_test.gd` 与 1 个星港跨实现对照脚本的原生回归入口。`--reduce-motion` 强制使用减动效，用于复验。`spikes/` 已退役；首章新旧存档隔离与失败重试已列入回归，实体移动设备验证待完成。 [Loading 验收](../docs/review/loading/godot/README.md) · [首页验收](../docs/review/home/godot/README.md) · [设置验收](../docs/review/settings/README.md#godot-设置)

运行 `"$GODOT_BIN" --path godot --fixed-fps 60 --script res://tests/capture_boot.gd -- round1 /tmp/loading-home-round1-review/390x844 390 844` 采集正常启动、四个开放站点由实际保存触发的续玩状态及地图往返转场。320×568 改填并另存对应输出目录，逐帧桥灯比较由采图入口执行。

运行 `"$GODOT_BIN" --path godot --fixed-fps 60 --script res://tests/capture_home_motion.gd -- /tmp/lobby-journey-review journey` 采两档四态及四个开放站点两位数关号状态。该入口真实启动大厅，使用隔离存档与明确展示夹具；真实保存、恢复与回执由大厅原生回归另验。截图按研发期约定保留临时目录。[本轮视觉证据](../docs/review/home/godot/README.md#五站进度与船舱推荐)

运行 `"$GODOT_BIN" --path godot --fixed-fps 60 --script res://tests/capture_home_motion.gd -- /tmp/loading-home-round2-review round2` 采两档上排窗光和四个开放入口按压回弹，并测上排实际印字与箭头的内盘净空。重试状态用 `capture_boot.gd -- round2-retry <输出目录> <宽> <高>` 采集。

运行 `"$GODOT_BIN" --path godot --script res://tests/packing_menu_test.gd -- /tmp/packing-menu-review` 可用隔离存档采集三档选关菜单、两档局内菜单、重玩确认和 P01 引导图。

运行 `"$GODOT_BIN" --path godot --script res://tests/packing_motion_test.gd -- /tmp/packing-motion-review` 采集三档 P01–P30 开局、提示与起飞画面，验证 P09 跨页候船、回袋及撤销。原 P39／P51 等特殊布局另以隔离夹具回归。测试用合成触控事件、独立存档及正式大厅、航线和棋盘。起飞档位源见 [Godot 关卡配置](tools/packing_takeoff_tiers.json)，素材与音轨见 [源文件清单](../art/source/packing/takeoff/README.md)。

设计草图使用 `python3 godot/tools/design_wireframes.py` 或 `python3 godot/tools/star_chart_board_draft.py`。两者默认写独立临时目录，也可用 `--output` 指定输出。

运行 `"$GODOT_BIN" --path godot --script res://tests/packing_route_test.gd -- /tmp/packing-route-review` 采集船舱两档选关、返航与环境带。末尾可加 `--clips` 或 `--scroll-clip`，分别采 30 fps 返航或 本线连续滚动帧。 [分期规则与资产](../art/motion/route/packing/visual-motion-upgrade.md)

运行 `"$GODOT_BIN" --path godot --script res://tests/station_routes_test.gd -- /tmp/station-routes-review` 采集四站双尺寸首访、同进度、三位数及接缝。 [四站素材与验收](../docs/game-design/route/README.md#godot-四站选关)

运行 `"$GODOT_BIN" --path godot --script res://tests/signal_board_test.gd -- /tmp/signal-s01-review` 可采集 S01 选中、横牌、翻牌、来信和返航。使用隔离存档与两个原尺寸视口。 [S01 Godot 验收记录](../docs/review/gameplay/star-letter-weaving/README.md#godot-s01-局内与返航)

运行 `"$GODOT_BIN" --fixed-fps 60 --path godot --script res://tests/chart_board_test.gd -- /tmp/chart-review --record` 可采集拼合星图双尺寸 2× 关键帧、660×1428 默认桌面窗口和 J01／J04 五幕演出连续帧及实测 SFX 事件。脚本由实际大厅进入四道验收题及过渡题 J03，并将存档导向临时目录。 [拼合星图 Godot 验收](../docs/review/gameplay/star-chart-puzzle/godot/README.md)

运行 `"$GODOT_BIN" --path godot --disable-vsync --fixed-fps 30 --script res://tests/capture_bridge.gd -- /tmp/bridge-320 320` 采集陨石立交 320×568／34 px 安全区，参数改为 `/tmp/bridge-390 390` 采集 390×844。全题库模式下两档底部安全区均为 34 px，输出 2× 关键帧与 `measurements.json`。[陨石立交 Godot 验收](../docs/review/gameplay/bridge-workshop/godot/README.md)

在尺寸后追加 `experience` 可采集纸签、两层提示、全件堵路及入场的 13 个状态。专项使用 320 底部安全区 34 px、390 底部安全区 0 px。

在上述采图命令的尺寸后追加 `trays`，可单采待装区。320×568 使用 34 px 底安全区，390×844 使用 0 px。两档均采 B02 平转、B29 三槽真实翻面回槽、向上拖起及分格按压，同时保留 B01、B03 和六件分页样本。用 `python3 -B demo/tools/candidate-trays-sheet.py --bridge-rotation /tmp/bridge-320 /tmp/bridge-390` 生成[双屏六态](../docs/review/gameplay/bridge-workshop/godot/tray-rotation.png)。

## 玩法说明

五套玩法的选关菜单共用暖纸弹窗，背景保留当前选关页；本期大厅开放其中四个入口。船舱三页图示依次展示拖入伙伴、对齐后松手、满舱完成。陨石、星讯、星港各三页，拼合星图五页。横滑换页，页点仅指示当前页。底部「返回游戏」与选关的「玩法说明」同宽，点它或系统返回均回到同一选关位置。 [图示与复用来源](../art/ui/guides/README.md)

P01 局内菜单的玩法说明展开船舱下方的教学纸签，允许在原局面继续操作。合法试放显示浅金虚线与半透明伙伴，松手后根据规则登船。纸签使用独立的 56×44 px「收起」触区。 [局内纸签认可稿](../art/concepts/packing/rules/README.md)

```sh
"$GODOT_BIN" --path godot --script res://tests/station_routes_test.gd -- /tmp/station-guides-review --guides-only
"$GODOT_BIN" --path godot --script res://tests/packing_menu_test.gd -- /tmp/packing-guide-review
```

两条采集命令都用独立测试存档。Godot macOS Compatibility 已实采 320×568 及 390×844 的五套玩法说明页，验证鼠标及合成触摸横滑、页码边界、底部按钮、系统返回、底层点击隔离及选关位置保留；大厅本期只开放四个入口。船舱补验打开与关闭说明全程不实例化 P01、不产生存档。移动设备的原生触摸与系统安全区待真机验收。

早期机库验收使用 2×2 棋盘与两位伙伴，当前 P01 为 4×3 与三位伙伴。两个视口已实采开局、试放、受阻回位、落位及满载，验证收起仍可编辑、已保存盘面可恢复。P04 的 4×3 题面和三位伙伴随其原生关卡迁移另验。 [机库接入验收](../docs/review/gameplay/packing/development-handoff.md#godot-p01-机库与登船反馈)
