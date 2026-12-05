# Godot 壳层与动态大厅 Review 复核意见（2026-11-28）

复核日期：2026-11-28。本文件是对以下两份审查报告的源码对照复核与架构师裁定，供二次交叉确认与排期定稿使用：

- [报告 1：壳层、公共层与航线审查](godot-shell-architecture-performance-2026-11-28.md)
- [报告 2：动态大厅架构与移动端渲染审查](godot-home-rendering-2026-11-28.md)

**复核口径**：逐行核对两份报告引用的 `godot/app/`、`godot/shared/`、`godot/scenes/route/`、`godot/scenes/home/`、`godot/assets/`、`godot/tools/sync_assets.mjs` 与 `godot/export/wechat/` 真实源码；未在本次复核中重跑无头测试或真机 GPU 抓帧，所有需实测项已明示验证边界。

---

## 一、总体评价

两份报告质量显著高于常规静态扫描：全部 `[Confirmed]` 问题均有准确的源码位置与无头复现证据。但从商业移动端客户端上线与长线运营角度，存在四类需在二次确认中对齐的分歧与盲区：

1. **严重度低估**：微信船舱重进空指针报错致进度回退被评为 P1，应升为微信发布 P0。
2. **建议方案的跨平台/构建坑**：航线异步预取未隔离微信分帧预热与内存模型；船舱 `catalog.tres` 拆分需同步改写微信导出脚本；原生静态大厅开启 `OS.low_processor_usage_mode` 需真机实测门禁。
3. **两份报告各自漏报的关键问题**：
   - 壳层：`boot.gd` 微信 `await` 协程缺离树/失败恢复守卫；星讯 `_return_to_signal_route()` 缺防重入校验且焦点切换与写盘顺序倒置；`boot.gd` 1517 行上帝脚本的 5 站复制粘贴风险。
   - 大厅：**漏审 5 块牌匾的 `plaque-finish.gdshader`（单像素 16 次纹理采样）**；两份报告未合并核算单帧 **3 次 `BackBufferCopy`** 的移动端 TBDR 带宽总账；`home.gd` / `paper_dialog.gd` 在 `_draw()` 中高频 `new()` 临时资源。
4. **低收益/无效微优化应明确裁剪**：`SceneCopy` 改 `copy_mode = 1`、星空 24 点星尖缓存、小船距离平方、角色 `region_rect` 硬裁、航线仅做虚线合批。

---

## 二、报告 1（壳层、公共层与航线）逐项复核

### 已核验确认与定级/补漏意见

- **[S-1] 船舱续玩扫描 530ms 阻塞（维持 P0 · 补充构建依赖）**
  - **核验**：属实。[home_journey.gd:114](../../godot/app/home_journey.gd#L114) 取 `.data` 丢掉 `JSON` 强引用，随后循环构造 `PackingAttempt` 反复 `load()` [packing_attempt.gd:26](../../godot/scenes/packing/packing_attempt.gd#L26)，[sync_assets.mjs:261-274](../../godot/tools/sync_assets.mjs#L261-L274) 又把 10 张贴图绑在同一资源内。
  - **补漏**：把 `catalog.tres` / `map.tres` 拆分前移到 `sync_assets.mjs` 时，必须同步更新 [prepare.mjs:88-95](../../godot/export/wechat/prepare.mjs#L88-L95)，否则微信构建会因找不到 `,"layers":[` 直接抛出 `Unexpected packing catalog layout`。
- **[S-2] 微信船舱重进 `_packing_board.visible` Nil 报错（建议升为微信 P0）**
  - **核验**：属实（[boot.gd:951](../../godot/app/boot.gd#L951)）。属于主流程必现脚本异常 + 玩家可见进度错乱（已通 P01 仍指 P01），且仅 1 行改动 `_board_visible(_packing_board)`，应列为微信 P0。
- **[S-3] 其余已实证小 Bug 打包合入**
  - 微信离厅切后台未停用棋盘（[boot.gd:1336](../../godot/app/boot.gd#L1336)）：属实，去掉 `is_instance_valid(_home.motion)` 守卫即可。
  - 星图回执写盘失败仍发通知（[boot.gd:689-700](../../godot/app/boot.gd#L689-L700)、[chart_attempt.gd:346-353](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L346-L353)）：属实，改由 `consume_receipt()` 返回值驱动并删除 `_chart_return_consumed`。
  - 取消按压仍进关（[route_map.gd:277-314](../../godot/scenes/route/route_map.gd#L277-L314)）：属实，开头处理 `event.is_canceled()`。
  - 星讯/星港返航光晕重复乘 `_unit`（[station_route.gd:548-560](../../godot/scenes/route/station_route.gd#L548-L560)）：属实。顺带提示 [station_route.gd:529-534](../../godot/scenes/route/station_route.gd#L529-L534) 的 `_glow()` 在局部坐标系调用时拿局部 `at.y` 与全局 `size.y` 比较，存在坐标空间混用。

### 报告 1 方案纠偏

- **[S-4] 航线预取首盘场景与贴图（修正范围与生命周期）**
  - **风险**：[boot.gd:1474-1501](../../godot/app/boot.gd#L1474-L1501) 微信端已有专用分帧解码 `_wechat_prepare_packing_board()` 与 `_release_wechat_station()` 回收机制；报告示例未区分 Native 与 WeChat，也未给出 `THREAD_LOAD_FAILED` 及预取中途退站时的资源清理逻辑。
  - **裁定**：仅对 **Native 端**开启航线级异步预取，持有字典与当前航线同生共死（离站即清空）；微信端保持现有分帧预热，不混用两套加载策略。
- **[S-5] 驳回 `SceneCopy` 改 `copy_mode = 1` + `Rect2(0, -176, 720, 1656)`**
  - **依据**：[boot.tscn:38-47](../../godot/app/boot.tscn#L38-L47) 的 `LobbyLighting` 区域已经大于 `720×1280` 视口，手机竖屏投影后仍是 100% 整视口拷贝，收益近零且徒增边缘裁切风险。
- **[S-6] 航线虚线仅改 `draw_multiline` 收益有限**
  - **依据**：[route_map.gd:63-67](../../godot/scenes/route/route_map.gd#L63-L67) 静止时 120/120 帧整图重绘的根因是动效节点未与静态底图/路径分离；若真机测出航线 CPU 吃紧，应直接拆出动态叠加 `CanvasItem`，而非停留在局部合批虚线。

### 报告 1 漏报项（需二次确认）

- **[S-7] [漏报 · P1] `boot.gd` 微信 `await` 协程缺少离树与失败恢复守卫**
  - [boot.gd:324-340](../../godot/app/boot.gd#L324-L340) `_wechat_open_station()` 先 `_drop_wechat_home_motion()` 再调 `_enter_station(route)`，丢弃了失败返回值；若 `mounted == true` 但场景/目录加载失败，大厅将永久丢失动效且不弹 `_notice_unavailable`。
  - [boot.gd:1374-1376](../../godot/app/boot.gd#L1374-L1376) `_wechat_wait_until_ready()` 与 [boot.gd:1419-1431](../../godot/app/boot.gd#L1419-L1431) `_load_wechat_motion()` 的挂起 `while` 循环未检查 `is_inside_tree()`（与 `_scan_home_journey()` 不一致）。
  - [boot.gd:443-451](../../godot/app/boot.gd#L443-L451)、[boot.gd:827-837](../../godot/app/boot.gd#L827-L837) 多帧 `await` 后直接访问 `_station_route` / `_packing_route`，缺少有效性再检。
- **[S-8] [漏报 · P1] 星讯返航 `_return_to_signal_route()` 缺重入守卫且写盘/聚焦倒置**
  - [boot.gd:748-758](../../godot/app/boot.gd#L748-L758) 缺少 `_board_visible(_signal_board)` 与 `_station_route != null` 保护、未校验 `receipt == _signal_attempt.completion_receipt()`，且在 `consume_receipt()` 写盘前就执行了 `_station_route.focus_current()`。
- **[S-9] [漏报 · P1/P2] `boot.gd` 1517 行上帝脚本与退出 ObjectDB/BGM 残留告警**
  - 5 站并行 `if/elif` 已多次导致修复遗漏；扩第 6 玩法或 60 关前建议收敛为统一 Station Adapter 接口。
  - 测试退出告警建议优先排查 [paper_dialog.gd:11](../../godot/shared/paper_dialog.gd#L11) 的 `static var _enamel` 静态资源持有及测试销毁前音频停止，尽早定性是否为真泄漏。

---

## 三、报告 2（动态大厅渲染专线）逐项复核

### 已核验确认与补漏意见

- **[H-1] 6 张大厅蒙版转单通道 L8 + 关 Mipmap（强烈建议立即合入 · 补充 2 项验证）**
  - **核验**：属实（[water-mask.png.import:18,26](../../godot/assets/water-mask.png.import#L18-L26) 与 7 处 `.a` 采样点）。桌面实测纹理内存 98.5 → 56.8 MiB、0 像素差，性价比极高。
  - **补漏**：
    1. 改 `.a` → `.r` 前必须核查 `home_sky_test.gd`、`home_water_test.gd`、`home_skiff_test.gd` 中的内存替代纹理夹具，避免测试失效或漏测；
    2. 必须在**微信 WebGL2 + 旧款 Mali/Adreno GLES3 真机**核验 `FORMAT_L8` 的 `.r` 采样行为，并核对 [prepare.mjs:58-81](../../godot/export/wechat/prepare.mjs#L58-L81) 的导出缩放规则。
- **[H-2] 水面 3 处零权重守卫 & 牌匾交互 2 处小修（核验通过 · 直接合入）**
  - [home_water.gdshader:39-70](../../godot/scenes/home/home_water.gdshader#L39-L70) 三处守卫安全无误差；[home.gd:178](../../godot/scenes/home/home.gd#L178) 改 `_reset_station_press(index)` 与 [home.gd:132-143](../../godot/scenes/home/home.gd#L132-L143) 显式 `set_reduced_feedback()` 均可直接合入。

### 报告 2 方案纠偏

- **[H-3] 原生静态大厅启用 `OS.low_processor_usage_mode`（加真机门禁，不盲合）**
  - **风险**：Diff 条件遗漏 `_phase == Phase.HOME`；更核心的是 Android/iOS 上开启低功耗模式可能影响跨帧 `await get_tree().process_frame`（如 `_scan_home_journey()`）与首触唤醒帧节奏。须先过真机 15 分钟功耗与首触延迟 A/B。
- **[H-4] 明确砍掉/暂缓 3 项低收益项**
  - **驳回** `home_sky.gd` 24 点星尖缓存（仅省 14 µs，P99 反而 150→154 µs）。
  - **暂缓** `home_actors.tscn` 4 精灵手动 `region_rect` 硬裁（当前已有 8~12/255 边缘色差，根因是 [home_actors.tscn:116](../../godot/scenes/home/home_actors.tscn#L116) 开启 Mipmap + 0.654 缩放；若真机确认超标，应离线裁紧打入 `packing.png` 图集）。
  - **暂缓** `home_skiff.gdshader` 距离平方微调（局部 157×88 贴片收益微弱）。

### 报告 2 漏报项（需二次确认）

- **[H-5] [漏报 · P1][GPU 带宽总账] 大厅单帧 3 次 `BackBufferCopy` 的 TBDR Flush 链条**
  - 合并两份报告可见单帧最多触发 **3 次屏幕回读**：`WaterAndBridgeLampsBackdrop`（`942×1670`）+ `StationWarmthBackdrop`（`76×60`）+ `Boot/Stage/SceneCopy`（全视口 + [lobby-lighting.gdshader](../../godot/assets/lobby-lighting.gdshader#L15-L40)）。
  - 在移动端 Mali/Adreno/Apple TBDR GPU 上，全屏读屏带来的外部主存带宽与 Tile Flush 远贵于 Draw Call 数量本身。
  - **候选取舍**：`Water` 下方（`y >= 770`）无动态天空层，把 5 盏桥灯拆为普通叠加小贴片可消除全舞台水面读屏；`LobbyLighting` 90% 区域为静态 `dock.png`，可评估离线烘焙静态调色以消除全视口读屏。真机抓帧若 GPU 超 16.67ms，应优先打这两刀。
- **[H-6] [漏报 · P1][GPU 纹理采样热点] 5 块牌匾 `plaque-finish.gdshader` 每像素 16 次纹理采样**
  - [home.gd:96-99](../../godot/scenes/home/home.gd#L96-L99) 为 5 块牌匾创建 5 个独立 `ShaderMaterial`，调用 [plaque-finish.gdshader:17-58](../../godot/assets/plaque-finish.gdshader#L17-L58)：每像素执行 `1` 次原采样 + `12` 次偏移采样算铜框轮廓 + `3` 次偏移采样算阴影 = **16 taps/pixel**，且每帧静态空跑。其中 15 次采样结果完全静态，可在构建期离线烘焙，运行时退化为 1 次采样 + 动态 `amber/press/sweep`。
- **[H-7] [漏报 · P2][CPU/热路径分配]**
  - [home.gd:242-284](../../godot/scenes/home/home.gd#L242-L284) 每次 `_draw()`（按压回弹期间逐帧）新建 `StyleBoxFlat` 并调用 [canvas_text.gd:29-46](../../godot/shared/canvas_text.gd#L29-L46) `ink_bounds()`（每次新建 `TextLine` + 遍历 `font_render_glyph`）；[paper_dialog.gd:65](../../godot/shared/paper_dialog.gd#L65) 同样在绘制时高频 `StyleBoxFlat.new()`。
  - [home_sky.gd:246-256](../../godot/scenes/home/home_sky.gd#L246-L256) 在 `configure()` 用 GDScript 双重循环 4096 次 `set_pixel` 生成 `_glow`，可改为 `GradientTexture2D` 或静态小图。

---

## 四、合并后的最终执行分期建议（供二次确认定稿）

| 批次 | 条目编号与事项 | 前置确认/验收门槛 |
|---|---|---|
| **Batch 1 · 立即合入** | `[S-1]` 船舱规则/贴图拆分 + 持有 `JSON` 引用 + 对齐微信 `prepare.mjs` | 0/1/10/60 关扫描计时、坏档校验与微信导出脚本均通过 |
| **Batch 1 · 立即合入** | `[H-1]` 6 张大厅蒙版转 L8 + 关 Mipmap | 同步核验 `home_*_test.gd` 夹具、RGB 0 差与微信 WebGL2/真机 GLES3 采样 |
| **Batch 1 · 立即合入** | `[S-2][S-3][S-8][H-2]` 7 项确定性小修（含微信船舱空指针、后台停用、星图/星讯收据、取消按压、光晕 `_unit`、牌匾归位与偏好、水面 3 处守卫） | 全部纳入无头回归测试，零回归 |
| **Batch 2 · 真机抓帧后决策** | `[H-5][H-6]` 核算 3 次 `BackBufferCopy` + `plaque-finish.gdshader` 16-tap 实际 GPU 耗时 | 低/中端 Android (Mali + Adreno) 抓帧超 16.67ms 时启动去读屏与静态边框烘焙 |
| **Batch 2 · 随下里程碑落地** | `[S-4][S-7][S-9][H-3]` Native 首盘预取、微信 `await` 协程安全、Station Adapter 收口、ObjectDB 残留定性、`low_processor_usage_mode` 真机 A/B | 微信/原生隔离验收，真机功耗与首触延迟 P95 达标 |
| **Batch 3 · 驳回/暂不动** | `[S-5][S-6][H-4]` `SceneCopy` 改 `copy_mode=1`、星尖缓存、小船距离平方、角色手动 `region_rect` 硬裁、航线仅合批虚线 | 除非真机 Profiler 出现相反证据，否则不投入研发工时 |
