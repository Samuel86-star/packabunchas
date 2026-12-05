# Godot 客户端 Batch 1 实施与本地验收

2026-11-28，B1-01 至 B1-06 全部实施。Godot `4.7.2.stable.official.ed1daf0bf`，工作基线为 `d7a53219` 加开工前未提交内容。桌面渲染设备为 Apple M5、GL Compatibility。本地验收通过，渠道发布仍需下文三项实机结果。范围来自[最终定稿执行清单](godot-final-execution-checklist-2026-11-28.md)。

## 逐票结果

以下文件名以 `godot/` 为根，各项回归均使用隔离存档。

| 票 | 主要改动文件与行为 | 实测结果 |
|---|---|---|
| B1-01 老档扫描与分包 | `app/home_journey.gd` 在扫描期间持有规则资源。`tools/sync_assets.mjs` 分开生成规则和地图。`scenes/packing/packing_route.gd` 先验证地图数据，再一次性发布；允许失败后重试。`export/wechat/prepare.mjs` 移除二次切割并检查最终归属，`packing-partner-test.mjs` 直接解析纯规则。 | 0/1/10/60 关、100 步历史、相邻坏档的摘要与文件字节检查通过。同一份 16,887 字节的 60 关档各起七次独立引擎进程，首次扫描中位数 **533.195 → 13.865 ms**；在同一进程连续扫描七次的中位数为 **550.804 → 7.939 ms**。PCK 内规则及其导入数据只在 core，地图及十张图层纹理的导入数据只在 packing。 |
| B1-02 微信船舱重进与失焦 | `app/boot.gd` 允许棋盘释放后回填航线，失焦时按棋盘可见性停用输入。`export/wechat/tests/packing_perf_flow.gd` 增加返厅重进检查和无宿主触摸路径。 | 正式 staging 中，P01 首通与重玩后各自返厅、重进，均得到 P01 complete、P02 current。P06/P10–P14 连续进盘、P10 重玩及关牌回填通过。无 Home 动效时，失焦和暂停均清除拖拽，恢复后的松手提交 0 次。 |
| B1-03 星图与星讯回执 | `app/boot.gd` 移除星图会话去重字典，以持久化成功决定通知。星讯先检查当前站点和棋盘，再恢复航线活动态，成功消费后才聚焦、演出。 | 用目录占用存档的 `.tmp` 路径。星图首次写失败发出 0 次通知，恢复后以同一 ID 重试，累计恰好 1 次。星讯普通退出、错 ID、重复返回均无首通副作用；写失败可返回，重进后以原 ID 成功消费一次。 |
| B1-04 微信进站和取消恢复 | `app/boot.gd` 与 `scenes/packing/packing_route.gd` 贯通进站结果，失败释放临时节点。加载协程检查是否仍在树中，进盘跨帧确认路线身份。更新 `export/wechat/tests/qa_flow.gd`，新增 `station_recovery_test.gd`。 | 冷启动进站即取消，无提示、遮罩收起、动效恢复。分别从独立 staging 实际移走船舱 `map.tres`、星图站点目录：两例都提示失败，留在有出口的大厅，恢复资源后同一进程重试成功。另验了等待期间离树、过期路线及失败后不重复弹窗。 |
| B1-05 六张大厅蒙版 | `tools/sync_assets.mjs` 从母版生成 L8 PNG，并生成或修正六份无损、无 Mipmap 的侧车。`scenes/home/home_sky.gdshader`、`home_water.gdshader`、`home_skiff.gdshader` 的七处采样改读红通道。正式与 smoke 两套 prepare 均保护数据纹理。新增 `tests/home_mask_pixels.gd`，从原有三个测试进入。 | 六图实际导入均为 `FORMAT_L8`、0 个 Mip；五图源 alpha、上延展基线 alpha 与对应生成灰度逐字节一致。七处分别改回 `.a`，**7/7 都实际产生 GPU 像素差并使该测试退出 1**。最终集成版本两个尺寸共 14 对实画 RGB 零差，详见下表。 |
| B1-06 手势、光晕与牌匾 | `scenes/route/route_map.gd` 优先取消手势；`station_route.gd` 去掉四个光晕和一处弧宽的重复缩放。`scenes/home/home.gd` 禁用交互即归位，`app/boot.gd` 在大厅动效挂载前即可下发减动效偏好。 | 原位取消、拖动取消、正常松手的进关次数为 **0 / 0 / 1**。390、720 宽度的四个局部半径均为 42/38/41/43，与徽章同倍率。持按和回弹中禁用立即回到原大，Tween 清空；无 motion 时减动效按压只变色。320/390 宽大厅静止与禁用后的画面 RGB 零差。 |

B1-01 的独立进程首次扫描，基线为 542.384、531.330、531.270、527.785、536.538、533.195、535.132 ms，实施后为 14.152、13.596、13.855、13.814、13.919、14.183、13.865 ms。新旧版本交错运行，保留系统文件缓存。另在每个版本各自的同一进程连续扫描七次，基线为 591.049、557.208、542.283、551.563、550.804、542.504、528.109 ms，实施后为 14.121、7.886、8.321、8.222、7.822、7.850、7.939 ms。每次检查同档摘要和原始字节。数据表示桌面扫描函数耗时，手机帧时间另测。[扫描实现](../../godot/app/home_journey.gd#L114) · [恢复回归](../../godot/tests/home_journey_test.gd)

## 运行门禁与证据

| 本地门禁 | 命令或入口 | 最终结果 |
|---|---|---|
| 资源生成、导入 | 从仓库根执行 `node godot/tools/sync_assets.mjs`，再执行 `"$GODOT_BIN" --headless --path godot --import`，日志输出至临时目录。运行文件为 `/Applications/Godot.app/Contents/MacOS/Godot`。 | 两项退出 0；生成清单 255 项，全部存在。纯规则 65,188 字节、地图 7,590 字节，清单哈希匹配。六张图均只引用当前导入缓存。 |
| 新检出时的侧车 | 隔离副本移走六个 `.import` 和对应 12 个 `.ctex/.md5`，重新同步、导入，再重复同步。 | 六图仍为 L8、Mip 0；第二次同步后侧车字节不变。已有 UID、导入路径及其他设置得到保留。运行资产依仓库惯例由生成器重建。 |
| 原生全回归 | 对 `tests/*_test.gd` 逐份执行 `"$GODOT_BIN" --headless --path godot --script res://tests/<文件名> --log-file <临时日志>`。 | **25/25 退出 0**，含要求的 17 项。无头环境跳过 GPU 绘制分支，三套蒙版测试另在真实 GL 中全部退出 0。 |
| 伙伴图集 | `GODOT_BIN=/Applications/Godot.app/Contents/MacOS/Godot node godot/export/wechat/packing-partner-test.mjs` | 退出 0。60 盘、4,608 项姿态／状态检查、146 张图集，共 4,278,462 导入字节。 |
| 微信正式包 | `node godot/export/wechat/prepare.mjs <空临时目录> <官方 Web 模板>`，随后以该 staging 运行 `build.mjs <官方 Web 模板> <固定 r2 模板> <staging>`，`WECHAT_BUILD_OUT` 指向临时目录。 | 两项退出 0。构建 ID `1750ed90859e`，本地项目 24,198,688 字节。已读回六个 PCK，核对规则、地图的 remap 与实际二进制目标，以及十张图层纹理的归属。 |
| 微信 smoke | 两次执行 `node godot/export/wechat-smoke/prepare-project.mjs <空临时目录> <官方 Web 模板>`，分别设 `WECHAT_SMOKE_TEXTURE_PROFILE=lossy` 和 `etc2`。 | 两项退出 0。正式包及两档 smoke 共 **18/18** 个蒙版侧车均为 `compress/mode=0`、`mipmaps/generate=false`。回程小船蒙版保留原尺寸预算。 |
| 微信无宿主流程 | 对完成导入的正式 staging，以 Godot `--headless --path <staging> --script <仓库绝对路径>/godot/export/wechat/tests/station_recovery_test.gd` 运行；再加 `-- --packing-perf` 执行实际 `packing_perf_flow.gd`。 | 两项退出 0。恢复探针和船舱流程均出现完成标记，未出现脚本异常。另在两个缺文件副本验证恢复后重试。无宿主数据只用作流程验收。 |

对最终正式包另跑 `host.test.cjs` 与 `font-coverage.test.mjs`，14/14 通过。星港共享目录的 `convoy_parity.mjs` 通过 56 个 JS/Godot 对照夹具，共 322 个合法帧。

25 项原生回归按脚本名分组，每个名称均带 `_test.gd` 后缀。

- 壳层与大厅（10）：`boot`、`home_journey`、`home_journey_boot`、`home_interaction`、`home_motion`、`home_sky`、`home_water`、`home_skiff`、`home_settings_layout`、`lobby_navigation`。
- 航线与设置（2）：`station_routes`、`settings`。
- 船舱（4）：`packing_attempt`、`packing_route`、`packing_motion`、`packing_menu`。
- 星图与星讯（4）：`chart_attempt`、`chart_board`、`signal_attempt`、`signal_board`。
- 立交与星港（5）：`bridge_attempt`、`bridge_board`、`bridge_motion`、`convoy_attempt`、`convoy_motion`。

最终集成版与开工前基线使用精确尺寸的 SubViewport、种子 7142。普通动效采 0、2.74、9、11.45、19.06、27.45 秒，减少动态效果另采 11.45 秒，覆盖上延展接缝、去返航、泊位与站灯。下表是 Godot `RENDER_TEXTURE_MEM_USED`，单位为字节。

| 实际取景 | 基线 | 实施后 | 差额 | RGB 比对 |
|---|---:|---:|---:|---|
| 390 × 844 | 108,602,579 | 64,901,216 | −43,701,363 | 7 对，变化像素 0 |
| 405 × 720 | 107,807,059 | 64,105,696 | −43,701,363 | 7 对，变化像素 0 |

部分无头日志仍有 macOS 系统 CA 读取错误；导入和导出时沙盒拒绝保存编辑器偏好。部分测试退出仍报告 ObjectDB／资源残留，桌面大厅采图前后均为 5 个 ObjectDB 实例。故障注入还会产生预期的存档或缺资源提示。初次无宿主船舱探针采用默认窗口，容纳不下旋转按钮；最终以固定 390×844、实际触摸事件和明确的完成标记复跑通过。桌面 GPU 探针使用真实图形驱动；着色器负对照均检查了画面差异。

本轮同步了[大厅操作反馈](../game-design/home/PRD.md)和[航线输入与徽章布局](../game-design/route/map-layout.md)。变更保留玩家可中断操作、恢复进度和识别通关结果的产品约束。源母版与玩家存档均未修改。

工作区交付时处于 `main`，沿用此前领先上游的 18 个提交。`git status --short` 汇总为 59 项已修改、23 项未跟踪，含开工时就存在的美术、字体和导出目录工作；`git diff --check` 通过。本轮没有暂存、提交、推送或上传。

## 渠道放行仍需三项实机验证

1. **实体微信进站和落盘。** 冷启、取消、分包失败重试、P01 首通／重玩后重进、拖拽中切后台，以及星图／星讯故障后重启。要求 P02 正确聚焦，无空航线、无误通知，回执至多消费一次。
2. **Mali、Adreno 和目标 iOS 的老档、首盘与内存峰值。** 记录 0/1/10/60 关档、长历史、五站三轮的 P95/P99 和返厅占用。60 关摘要若独占主线程超过 16.67 ms，按清单继续分帧验收。
3. **手机与实体微信的蒙版。** 在旧款 GLES3 与微信 WebGL2、目标 iOS 上验黑／中灰／亮三档、接缝、回程遮挡和站灯。记录实际纹理格式、峰值及同机画面对照。
