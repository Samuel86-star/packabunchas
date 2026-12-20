# 星港编队二期性能与结算扫光设计

日期：2026-12-06

> 历史方案。下文保留当时确认的间歇扫光与缓存目标。当前 Godot 的结算主键采用[连续扫光](../../../godot/shared/edge_glint.gd#L5)，实际触发、缓存与验收范围见[星港编队现行说明](../../game-design/gameplay/starport-convoy/README.md#验收边界)。

## 目标与边界

在现有星港编队一期静态棋盘缓存、直绘庆典 Shader 和几何合批之上，完成结算主按钮暖金间歇扫光、导航与 HUD 局部纹理缓存、过关尖峰治理、庆典 CPU 分配治理及编辑轨道局部反馈。保留关卡、存档、输入语义和公共测试接口，不修改无关未提交文件。

原生 Godot Compatibility 测试和双屏实采与实体微信性能分别报告。12–16 Draw Call、2–3ms、过关尖峰低于 20ms 是待真机 `perf_window` 复测的目标，不能由桌面测试代替验收。

## 方案选择

采用增量分层方案：扩展现有 `SubViewport` 缓存与 RenderingServer 三角数组合批。整屏缓存会在庆典中反复重烘并增加填充率；统一 Mesh 渲染器需要重写输入、文字和图层，回归风险过高。两者均不采用。

## 结算暖金扫光

`convoy_board.gd` 新增 `_return_glint: Drawing`，挂在 `_canvas` 内并位于按钮视觉上方，忽略鼠标输入。仅在自然结算已经可操作、棋盘 active、未返回、非减动效且 Return 未按下时启用。

根据 `layout.return` 和 `return_teal_idle.png` 九宫格金边内缩与圆角半径，预计算顺时针胶囊周长点列及累计弧长。扫光带覆盖约 22% 周长，宽 2.2–2.6 逻辑像素，头尾渐细并透明。颜色限制在 `#fff6da`、`#f2ce83`、`#d8a354` 暖金范围内。每次绘制只调用一次 `RenderingServer.canvas_item_add_triangle_array()`，不用 Shader 或 FBO。

初次进入可操作结算态静置 0.6s，之后每 3.2s 循环：1.0s 扫光、2.2s 停顿。按用户确认，初次静置也严格使用 `clock` 1Hz，因此实际首次起扫受宿主唤醒限制，通常约为 1.0s；逻辑时序仍按 0.6s 边界定义。

计时以 `Time.get_ticks_msec()` 真实墙钟差值为准，保留测试可注入的墙钟钩子。不能仅累加 `_process(delta)`。停顿开始时任 `_return_glint` 重绘一次以清空光带，随后隐藏或停止重绘；下一次扫光自动显示。扫光期只重绘 `_return_glint`。

`return_glint_active()` 和 `return_glint_sweeping()` 提供给帧率调度与测试。`frame_activity.gd` 保持既有协议：眩晕环境动效优先 `breathing`；扫光期 `ambient`；结算静置及停顿 `clock`；弹窗、减动效、返回或离开为 `still`。`_sync_process()` 在扫光启用期间保留轻量墙钟检查。

## 局部 UI 缓存

保留 `_board_static_vp`。新增：

- `_nav_vp` / `_nav_view`：两枚导航圆钮联合矩形 `grow(4.0)`。
- `_goal_vp` / `_goal_view`：`layout.goal.grow(6.0)`。
- `_footer_vp` / `_footer_view`：托盘、状态纸签、回执、Return、Skip 的联合外接矩形 `grow(6.0)`。

沿用静态棋盘的 1:1 物理倍率、透明背景、禁用 3D/输入/MSAA、两帧可见确认后 `UPDATE_DISABLED` 和随棋盘节点释放机制。每个缓存按实际局部矩形设置 `canvas_transform`，状态键包含所属布局矩形、物理尺寸及真正影响该区域的状态。

保留 `_hud` 和 `_nav_layer` 节点引用。`_hud` 可继续作为目标牌、底栏缓存视图的兼容父节点；新增局部 painter 分别调用目标牌和底栏绘制。原 `art.hud()` 保留为兼容包装，所有 `art.measurements()` 键继续由同一绘制路径产生。文字使用原 `_canvas` 的物理栅格尺度，不因局部 Viewport 或庆典棋盘缩放降低字形分辨率。

庆典高潮段 `hud_alpha() <= 0.001` 且没有回执或 Skip 时，隐藏对应视图。试运行同一拍内所有缓存保持 `UPDATE_DISABLED`，主画布每个可见缓存仅画一个纹理矩形。

## 过关尖峰与后半段帧耗时

从 `_board_static_key` 移除 `attempt.completed`，绿色出口继续由动态层负责。

在首帧显示后或首次试运行开始时执行一次不可见预热：用极小绘制覆盖 `convoy_theatre.gdshader`、`track`、`seal`、三种 happy cart、`_spark`、`_glow`、`_steam`，完成后立即移除并释放临时节点。不得在每关或每次过关重复预热。

`_bake_route_light()` 直接沿 `_rail_path()` 折线按累计弧长每 3px 采样，保留原有点序、总长度、尾部脉冲规则和速度曲线，不创建 `Curve2D`。

`convoy_ceremony.gd` 使用固定凸矩形两三角和八角星中心辐射八三角。新增明确的 star helper；旧六三角耳切法断言改为八三角断言。预计算 10 边单位圆方向，复用预分配 Packed 顶点与颜色缓冲，避免在每个 disc/quad/star 内创建临时 Packed 数组。

`convoy_theatre.gdshader` 复用单像素 hash，非冲击波分支不计算冲击波几何；保留 dusk、sky 和 shockwave 外观。不引入半分辨率 FBO。`--native-ink` 的 underlay 0.78/0.26 容差和 A 档至少 48、C 档至少 24 个可见粒子门槛不得放宽。

## 编辑轨道局部反馈

每次成功铺轨、拆轨或撤销后，比较 `track_before` 与当前 `attempt.tracks`，记录掩码变化或删除格子的 `_changed_track_keys`。反馈结束清空。

反馈期间静态层只画稳定玩家轨道及非变动侧轨缝；动态层只画 1–4 个变动格的淡入/淡出轨道和相邻轨缝。反馈结束后重新生成包含新稳定轨网的静态缓存，不执行同状态重复烘焙。

## 验证

先用失败测试覆盖扫光墙钟周期、停顿零重绘、中断清理、帧率档位、缓存生命周期、完成态不触发静态重烘、变动格集合和八三角几何。再运行用户指定的原生与导出测试、合约检查、奇偶校验和 `native-ink`。

使用隔离存档采集 320×568 与 390×844 的编辑、刚铺轨、试运行、0.78x 过关缩放及扫光初段/中段/停顿，输出 `/tmp/convoy-p2-visual/`。实际查看整页与关键局部，检查字形锐度、阴影余量、金边贴合和无霓虹外溢。

最后使用 `WECHAT_PERF_TRACE=1` 构建至 `godot/export/wechat/generated/project/`，保留 `project.config.json`，确认 `compile.log` 为 `broken=0`，运行全部导出测试，报告 `buildId`、包体、资源清理结果和未完成的实体设备验证。
