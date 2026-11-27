# 星际拼客 Godot 客户端

使用 Godot **4.7.2**、GDScript 和 Compatibility 渲染器。从暖光舷窗进入船坞后，五站均可打开各自的选关界面。五站的选关菜单提供「玩法说明」和「返回游戏」，两处的返回动作都保留当前选关位置。船舱拼装 P01–P60 读取正式慢想目录，可按航线进度进入、游玩和续局。合法满载后自动起飞。普通首通和全部重玩采用 2.00 秒标准版，显式配置的 10 关首次通关采用 2.75 秒破云星海版。两档从第一帧可跳过，返航后播放对应庆祝。第 12 关首通返航后，由玩家点第 13 关出发。[章末流程](../docs/game-design/route/packing-12-to-13.md)

星讯编织开放 S01 原生盘面，首通解锁 S02 关牌。拼合星图开放 J01、J03、J04、J07、J21，按该顺序解锁，每关支持旋转、三片分页、三级提示、重开与本机续拼。首通和重玩采用不同的「航图点亮」时间轴。其余关牌按素材准备状态处理。微信存档迁移属于阶段 1，尚待完成。

星港编队开放 C01–C24 本机盘面与原生选关。每拍同步试运行，支持暂停、单步、失败诊断及一次性返航回执。通关演出有普通首通、里程碑首通与重玩三档。[星港编队 Godot 复核](../docs/review/gameplay/starport-convoy/godot/README.md)

## 在 Mac 上运行

在仓库根目录准备素材，再打开 `godot/project.godot` 并按 **F5**。

```sh
node godot/tools/sync_assets.mjs
/Applications/Godot.app/Contents/MacOS/Godot --editor --path godot
```

同步以 `godot/source/` 的关卡目录、规则对照及夹具，以及 `art/` 的生产原件为输入，生成 `godot/assets/` 与来源 SHA-256 清单。仅有这两个目录的副本可执行同步、导入及全部回归。同步需要 Node.js 和 Python Pillow。上方天空开口仍按原遮罩规则生成。

运行资源与导入缓存为本机生成文件。编辑应从对应主源进行，`godot/assets/` 中的副本由同步器更新。星图签收清单保留原有文本和哈希，实际文件由 [签收来源映射](../art/source/star-chart-puzzle/signed-sources.json) 定位。设置只读取 [六项独立切件](../art/ui/settings/README.md)。逐文件迁移见[单源收拢记录](../docs/maintenance/repo-cleanup-audit.md#阶段-1b-lite-单源收拢记录)。

| 位置 | 职责 |
| --- | --- |
| `app/boot.tscn`、`app/boot.gd` | 冷启动驻留、补载重试、入港交接、大厅与五站地图转场、共用配乐和输入生命周期。 |
| `app/home_journey.gd` | 本机跨站顺序、已校验的续玩目标与旧档回退。 |
| `scenes/loading/loading.tscn` | 舱壁、文字、进度槽、同位重试按钮和可编辑的 `AnimationPlayer` 时间轴。 |
| `scenes/home/home.tscn` | 首页铭牌、定稿挂点、五站触区与按压反馈。与 Loading 共享同一个背景节点。 |
| `scenes/home/home_motion.tscn` | 首页动效图层与共用时钟，覆盖天空、水灯、船舱、浮舟和货车。 |
| `scenes/home/home_actors.tscn`、`scenes/home/home_skiff_motion.tres` | 船舱伙伴、货车和浮舟的可编辑 Godot 时间轴。 |
| `scenes/packing/packing_route.tscn` | 船舱拼装纵向选关、四态、固定导航、拖动和 52×52 px 关牌触区。从现有正式目录和 2× 分层生成运行资源。 |
| `scenes/route/route_map.gd`、`station_route.tscn` | 共用选关触控和四态渲染。四站按各自无字原画、接缝、徽章和路径回拼，关卡目录由 `source/phase-one/route-data.js` 生成。 |
| `scenes/packing/packing_board.tscn`、`packing_attempt.gd` | P01 机库与原题面、拖放校验、落位／受阻／满载反馈、指导与本机存档。 |
| `scenes/star-letter-weaving/signal_board.tscn`、`signal_attempt.gd` | S01 青木工作台、单行工具、真实九卡目录、本机续局、译读与首通回执。 |
| `scenes/star-chart-puzzle/chart_board.tscn`、`chart_attempt.gd`、`chart_motion.tres` | 拼合星图的真实净图切分、托盘交互、本机进度与可编辑点亮时间轴。 |
| `scenes/guides/station_guide.tscn` | 五站共用玩法说明弹窗，按站载入图示，显示步骤、横滑页脚和底部「返回游戏」。 |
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
"$GODOT_BIN" --headless --path godot --script res://tests/home_skiff_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/home_sky_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/home_water_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/lobby_navigation_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/settings_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/packing_route_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/packing_menu_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/packing_attempt_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/packing_motion_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/station_routes_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/bridge_attempt_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/bridge_board_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/bridge_motion_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/signal_attempt_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/signal_board_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/chart_attempt_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/chart_board_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_attempt_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/convoy_motion_test.gd
node godot/tests/convoy_parity.mjs
"$GODOT_BIN" --path godot -- --reduce-motion
```

上列为 `godot/tests/` 当前 25 个 `*_test.gd` 与 1 个星港跨实现对照脚本的原生回归入口。`--reduce-motion` 强制使用减动效，用于复验。`spikes/` 已退役；阶段 1 的存档迁移和移动设备真机验证仍待完成。 [Loading 验收](../docs/review/loading/godot/README.md) · [首页验收](../docs/review/home/godot/README.md) · [设置验收](../docs/review/settings/README.md#godot-设置)

运行 `"$GODOT_BIN" --path godot --fixed-fps 60 --script res://tests/capture_boot.gd -- round1 /tmp/loading-home-round1-review/390x844 390 844` 采集正常启动、五站由实际保存触发的续玩状态及地图往返转场。320×568 改填并另存对应输出目录，逐帧桥灯比较由采图入口执行。

运行 `"$GODOT_BIN" --path godot --fixed-fps 60 --script res://tests/capture_home_motion.gd -- /tmp/loading-home-round2-review round2` 采两档上排窗光和五站按压回弹，并测上排实际印字与箭头的内盘净空。重试状态用 `capture_boot.gd -- round2-retry <输出目录> <宽> <高>` 采集。

运行 `"$GODOT_BIN" --path godot --script res://tests/packing_menu_test.gd -- /tmp/packing-menu-review` 可用隔离存档采集三档选关菜单、两档局内菜单、重玩确认和 P01 引导图。

运行 `"$GODOT_BIN" --path godot --script res://tests/packing_motion_test.gd -- /tmp/packing-motion-review` 采集两档 P04 标准起飞、P12 单舱与 P40 宽舱破云关键帧、P18 减动效，以及 P05 候船补位、P08 伙伴下方旋转钮与横滑后第二页、P12 分页、P39 联动与阻转、P51 换锁。测试用合成触控事件、独立存档及正式大厅、航线和棋盘。起飞档位源见 [Godot 关卡配置](tools/packing_takeoff_tiers.json)，素材与音轨见 [源文件清单](../art/source/packing/takeoff/README.md)。

设计草图使用 `python3 godot/tools/design_wireframes.py` 或 `python3 godot/tools/star_chart_board_draft.py`。两者默认写独立临时目录，也可用 `--output` 指定输出。

运行 `"$GODOT_BIN" --path godot --script res://tests/packing_route_test.gd -- /tmp/packing-route-review` 采集船舱两档选关、返航与环境带。末尾可加 `--clips` 或 `--scroll-clip`，分别采 30 fps 返航或 P01–P60 连续滚动帧。 [分期规则与资产](../art/motion/route/packing/visual-motion-upgrade.md)

运行 `"$GODOT_BIN" --path godot --script res://tests/station_routes_test.gd -- /tmp/station-routes-review` 采集四站双尺寸首访、同进度、三位数及接缝。 [四站素材与验收](../docs/game-design/route/README.md#godot-四站选关)

运行 `"$GODOT_BIN" --path godot --script res://tests/signal_board_test.gd -- /tmp/signal-s01-review` 可采集 S01 选中、横牌、翻牌、来信和返航。使用隔离存档与两个原尺寸视口。 [S01 Godot 验收记录](../docs/review/gameplay/star-letter-weaving/README.md#godot-s01-局内与返航)

运行 `"$GODOT_BIN" --fixed-fps 60 --path godot --script res://tests/chart_board_test.gd -- /tmp/chart-review --record` 可采集拼合星图双尺寸 2× 关键帧、660×1428 默认桌面窗口和 J01／J04 五幕演出连续帧及实测 SFX 事件。脚本由实际大厅进入四道验收题及过渡题 J03，并将存档导向临时目录。 [拼合星图 Godot 验收](../docs/review/gameplay/star-chart-puzzle/godot/README.md)

运行 `"$GODOT_BIN" --path godot --disable-vsync --fixed-fps 30 --script res://tests/capture_bridge.gd -- /tmp/bridge-320 320` 采集陨石立交 320×568／34 px 安全区，参数改为 `/tmp/bridge-390 390` 采集 390×844。两档捕获原生 2× 图像、30 fps 序列和 Godot 实际触发的声音时标。运行 `python3 godot/tools/package_bridge_capture.py /tmp/bridge-320 /tmp/bridge-390 <验收输出目录>` 打包视频、10 fps 连续接触表和验收图。[陨石立交 Godot 验收](../docs/review/gameplay/bridge-workshop/godot/README.md)

## 玩法说明

五站的选关菜单共用暖纸弹窗，背景保留当前选关页。船舱三页图示依次展示拖入伙伴、对齐后松手、满舱完成。陨石、星讯、星港各三页，拼合星图五页。横滑换页，页点仅指示当前页。底部「返回游戏」与选关的「玩法说明」同宽，点它或系统返回均回到同一选关位置。 [图示与复用来源](../art/ui/guides/README.md)

P01 局内菜单的玩法说明展开船舱下方的教学纸签，允许在原局面继续操作。合法试放显示浅金虚线与半透明伙伴，松手后根据规则登船。纸签使用独立的 56×44 px「收起」触区。 [局内纸签认可稿](../art/concepts/packing/rules/README.md)

```sh
"$GODOT_BIN" --path godot --script res://tests/station_routes_test.gd -- /tmp/station-guides-review --guides-only
"$GODOT_BIN" --path godot --script res://tests/packing_menu_test.gd -- /tmp/packing-guide-review
```

两条采集命令都用独立测试存档。Godot macOS Compatibility 已实采 320×568 及 390×844 的五站说明页，验证鼠标及合成触摸横滑、页码边界、底部按钮、系统返回、底层点击隔离及选关位置保留。船舱补验打开与关闭说明全程不实例化 P01、不产生存档。移动设备的原生触摸与系统安全区待真机验收。

P01 复用 P04 定稿机库和船壳，实际开口为 2×2 棋盘和两位伙伴。两个视口已实采开局、试放、受阻回位、落位及满载，验证收起仍可编辑、已保存盘面可恢复。P04 的 4×3 题面和三位伙伴随其原生关卡迁移另验。 [机库接入验收](../docs/review/gameplay/packing/development-handoff.md#godot-p01-机库与登船反馈)
