# 星际拼客 · 动态大厅架构与移动端渲染审查

## 1. 架构与性能体检总评

**建议优先处理六张蒙版的纹理格式，其次验证水面片元成本和减少动态效果时的空闲绘制。** 在 Apple M5 的 GL Compatibility 上，只改变蒙版的运行格式和对应采样通道，完整大厅的纹理内存监视值从 **98.5 MiB 降到 56.8 MiB**。两种窗口比例的 12 对同相位画面 RGB 逐像素相同。本轮没有发现达到 P0 标准的大厅缺陷。移动设备的 60 fps、热稳定性和内存峰值仍待实测。

**范围与口径。** 基线为 2026-11-28 的 `d7a53219` 加审查时的工作区改动。覆盖 `godot/scenes/home/` 全部 6 个 GDScript（`home`、`home_motion`、`home_sky`、`home_water`、`home_actors`、`home_skiff`）和 7 个 Shader（天空、水面、前景站灯、上层窗灯、小船、角色加光、角色阴影）。沿调用链核对场景树、资源导入、Boot 和测试。项目处于研发切片、真机验证待完成阶段。五站内部的规则、存档与玩法画板沿用独立审查范围。文中位置均为仓库相对路径和审查时行号，核心 Diff 均为建议。[项目阶段（审查时 L7）](../../Readme.md) · [壳层与航线审查](godot-shell-architecture-performance-2026-11-28.md)

| 维度 | 评级 | 一句话结论 |
|---|---|---|
| 架构边界 | 🟢 绿 | 大厅通过信号请求设置和进站，四组环境动效由同一时钟采样。一个例外是牌匾的减少动态效果偏好依赖可选背景实例送达。 |
| 状态安全 | 🟡 黄 | 主时钟能在切后台、弹窗、进航线时冻结。已复现禁用入口后独立回弹 Tween 仍运行。 |
| CPU 帧时间 | 🟡 黄 | 桌面隔离计时中，核心星空重建比水面、角色单次采样更贵。代价以微秒计，整帧尾延迟仍须在手机上归因。 |
| GPU 渲染 | 🟡 黄 | 水面用一次大面积屏幕拷贝和一个覆盖整个核心区的绘制完成，普通路径在水域还要检查 39 个光斑。绘制调用数会低估这笔成本。 |
| 内存与加载 | 🟡 黄 | 六张蒙版以 RGBA8 加 Mipmap 导入并随动效场景引用。已有桌面降占用实证，移动冷启动峰值和驱动实际分配待测。 |

**Top 3，按线上风险与修复性价比排序**

1. **把六张大厅蒙版的运行副本改成单通道。** 着色器只消费一个通道，有独立副本的内存监视和真图差分，可以先落资源管线小改。
2. **先消掉水面零权重计算，再决定是否重排屏幕拷贝。** 水面隐藏前后只差一次绘制调用。三处守卫通过桌面像素对照，直接裁剪屏幕拷贝的方案则产生了可测差异。
3. **让原生端的静态大厅按画面变化提交。** 开启减少动态效果后，桌面静止两秒仍绘制 241 帧。开启引擎已有的低处理器占用模式后，同条件只绘制 1 帧，按压仍能唤起绘制。优先验证手机输入延迟和功耗。

**实测基线。** Godot `4.7.2.stable.official.ed1daf0bf`，macOS Apple M5，OpenGL 4.1，`gl_compatibility`。从真实 `boot.tscn` 进入大厅，隔离存档，固定流星种子 `7142`。冻结大厅时钟后用 `seek()` 采样，各等四次渲染再取数。长屏实际渲染 `390×844`，标准比例窗口请求 `405×720`，实际渲染 `406×720`。长屏普通动效在 9 个采样相位为 **56–78 次 Draw Call/帧**。以下只改变一个图层的可见性，其余保持 `5.30 s`。使用全局 `Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME`。本机 GL 的 viewport 可见绘制计数和 GPU 计时接口均返回 0，GPU 毫秒数待设备捕获。[Godot Performance 监视器](https://docs.godotengine.org/en/stable/classes/class_performance.html)

| 390×844，5.30 s | 全层 | 隐藏天空 | 隐藏水面节点 | 隐藏角色 | 隐藏小船 | 隐藏上层窗灯 | 减少动态效果 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 完整大厅 Draw Calls/帧 | 73 | 59 | 72 | 62 | 72 | 71 | 56 |
| 完整大厅 Rendered Objects/帧 | 314 | 169 | 313 | 297 | 313 | 312 | 166 |

天空有大量图元共享材质与纹理。隐藏天空少 145 个渲染对象、14 次调用，不能按星星数量推算 Draw Call。角色的加光与乘法阴影分别共享材质，上层窗灯只画 `33×47` 和 `124×47` 两块，强度很小时会隐藏。小船也已限制在随船移动的 `157×88` 或 `192×169` 区域。上述数字包含大厅 UI 和壳层最终调色，各列差值随相位、遮挡和合批变化。[天空图层](../../godot/scenes/home/home_sky.gd#L47) · [角色材质](../../godot/scenes/home/home_actors.gd#L27) · [加光](../../godot/scenes/home/home_actor_light.gdshader#L2) · [阴影](../../godot/scenes/home/home_actor_shadow.gdshader#L2) · [窗灯范围](../../godot/scenes/home/home_motion.tscn#L68) · [窗灯着色](../../godot/scenes/home/home_upper_windows.gdshader#L27) · [小船范围](../../godot/scenes/home/home_skiff.gd#L55)

**架构与回归覆盖。** `home.gd:61` 用固定世界触区绑定五站，`home.gd:101` 从牌匾布局取绘制位置，按压只缩放表面。世界触区覆盖岛屿，缩放表面时触区稳定。`boot.gd:129` 管舞台适配，`home.gd:160` 接收设置键布局。大厅目录没有进度或偏好落盘点。6 项原生 headless 回归 `home_motion`、`home_sky`、`home_water`、`home_skiff`、`home_interaction`、`home_settings_layout` 均通过，退出码 0。天空和水面测试用小型替代纹理，另用实际导入纹理做了下述差分。单独将 Home、动效、按压 Tween 挂载和释放 15 次，稳定后每轮为 1 个根节点、0 个孤儿节点、67 个资源。部分 Boot 测试退出时仍报 5–7 个 ObjectDB 残留，部分报 1 个资源在用。headless 另有 macOS 证书读取警告。残留的所有者尚未定位，本轮没有据此认定大厅随进出持续泄漏。[大厅输入回归](../../godot/tests/home_interaction_test.gd#L44) · [时钟回归](../../godot/tests/home_motion_test.gd#L34) · [水面回归](../../godot/tests/home_water_test.gd#L24)

## 2. 分级问题清单

### P0 · 上线前必改

本次范围内无已证实的崩溃、坏档、持续泄漏或严重掉帧。下列性能项保留实测设备和计数器口径。

### P1 · 高收益修复与优先真机验证

#### [P1][内存与加载][Confirmed] 六张只读遮罩值的纹理占用四通道和完整 Mipmap 链

- **位置**　`godot/scenes/home/home_motion.tscn:12` 起的纹理依赖。`home_sky.gdshader:22,27`、`home_water.gdshader:38,46,54`、`home_skiff.gdshader:97,100` 的蒙版采样。`godot/assets/water-mask.png.import:18,26`。资源同步入口为 `godot/tools/sync_assets.mjs:207,364`。
- **根因与触发场景**　进入原生大厅时加载 `water-mask`、`warm-reflections`、`sky-opening`、`cloud-opening`、`sky-extension-opening`、`skiff-return-water`。这六张图都使用线性、无 Mip 采样的蒙版 sampler，只读 `.a`。两张最大图各为 `1440×2560`。PNG 文件在磁盘上的压缩率掩盖了导入后占用。
- **预期影响**　相同场景分别冷开进程，读取六张纹理的 `Image.get_data_size()` 总和与完整大厅的纹理内存监视器。两列口径不同。单通道方案可降低低内存机驻留压力。冷启动时间、RSS 峰值和 OOM 率须另采。

| 独立副本，390×844 | 六张导入图像数据之和 | 完整大厅 `RENDER_TEXTURE_MEM_USED` |
|---|---:|---:|
| 基线 RGBA8 + Mipmap | 55.57 MiB | 98.5 MiB |
| RGBA8，仅关六张 Mipmap | 41.68 MiB | 98.5 MiB |
| 8 位灰度、无 Mipmap，Shader 读 `.r` | 10.42 MiB | 56.8 MiB |

- **最小修复方案**　在同步步骤为这六个输出写原 alpha 的 8 位灰度 PNG，保留源母版。五张由原 RGBA 提取，一张上扩展蒙版直接使用已有的 `alpha` 字节。七个蒙版采样点同步改读 `.r`，运行副本更新清单哈希，仅覆盖这六张 `.import`。保持船体颜色和其他透明素材的采样语义。

```diff
@@ godot/tools/sync_assets.mjs，资源同步循环前
+const alphaMasks = new Set(['sky-opening.png', 'cloud-opening.png', 'water-mask.png',
+  'warm-reflections.png', 'skiff-return-water.png']);
@@ 原有 surround.png 合成分支之后
-    : await readFile(path.join(repository, source));
+    : alphaMasks.has(name)
+      ? execFileSync('python3', ['-B', '-c',
+          "from PIL import Image; import sys; Image.open(sys.argv[1]).getchannel('A').save(sys.stdout.buffer, format='PNG')",
+          path.join(repository, source)], {maxBuffer: 16 * 1024 * 1024})
+      : await readFile(path.join(repository, source));
# 上扩展蒙版生成器
- mask=Image.new('RGBA',(width,rows),'white')
- mask.putalpha(Image.frombytes('L',(width,rows),alpha))
+ mask=Image.frombytes('L',(width,rows),alpha)
# 六张对应 .png.import
- mipmaps/generate=true
+ mipmaps/generate=false
# home_water.gdshader 的一处采样。其余六处同样只改蒙版采样的分量
- float mask_alpha = texture(water_mask, UV).a;
+ float mask_alpha = texture(water_mask, UV).r;
```

- **验证方式**　从原始资源重新同步、导入，确认六图为 `L8`、Mip 层数 0，再检查导入前后每像素的 `old.A == new.L`。临时副本在长屏 9 相位和标准屏 3 相位均为 **0 个 RGB 不同像素**，包含跨天空接缝的流星、回程船和压在车上的站灯。原生包和微信导出包分别量内存。微信 smoke 准备脚本已单独缩放两张水域图并关闭其 Mipmap，需在其打包结果上验证采样和既有纹理压缩配置。[导出差异](../../godot/export/wechat-smoke/prepare-project.mjs#L73)

#### [P1][GPU 填充率／屏幕拷贝／Shader][Needs Profiling] 水面与桥灯共用整个核心区，稀疏遮罩内仍遍历全部光源

- **位置**　`godot/scenes/home/home_water.gd:41,54,103`，`home_water.gdshader:19,35,55,65,72`，`home_water_lamps.gdshader:13`。前景站灯在 `home_motion.gd:32` 移到角色之后。壳层在 `godot/app/boot.tscn:38` 另作最终屏幕拷贝。
- **根因与触发场景**　水面 `BackBufferCopy` 和 `ColorRect` 都为 `942×1670` 舞台单位。每个覆盖片元先读屏幕和水域蒙版。位移分支再读源水域与船坞底图。水域内另试 6 组反光和最多 39 个光斑（18 水纹 + 21 泊位光条。减少动态效果时仍有 21 个），5 盏桥灯在水域分支外。真实水域图非零 alpha 占源像素 **13.17%**，暖反光图仅 **0.54%**。线性采样、视口裁切和缩放会改变屏幕实际覆盖率。
- **预期影响**　高分辨率手机即使只为主水面新增一次 Draw Call，也可能受屏幕读写和片元运算限制。前景站灯只有 `76×60`、熄灭时整组隐藏。`11.45 s` 亮起时需要读到货车之后的画面。项目中的两个显式局部拷贝与壳层最终拷贝有不同的层序，驱动实际拷贝字节数和 render pass 次数须抓帧。[Godot 屏幕拷贝规则](https://docs.godotengine.org/en/stable/tutorials/shaders/screen-reading_shaders.html#back-buffer-logic)
- **最小修复方案**　先保留现有画面及拷贝边界，给零权重路径加守卫。只把 6 次反光计算放入 `warm_alpha` 判断。三组泊位光条的中心均可能 `water=255, warm=0`，39 项循环仍要独立执行。

```diff
- if (mask_alpha > 0.0 && point.y >= 770.0) {
+ if (displacement_blend > 0.0 && mask_alpha > 0.0 && point.y >= 770.0) {
@@
- if (mask_alpha > 0.0) {
+ if (startup_blend > 0.0 && mask_alpha > 0.0) {
@@ // 紧接 float warm_alpha = texture(...)
+   if (warm_alpha > 0.0) {
      for (int i = 0; i < 6; i++) {
          // 保留原反光计算
      }
+   }
    for (int i = 0; i < 39; i++) {
```

- **验证方式**　桌面长屏同种子 `0、0.18、2.74、4、9、11.45、16、27.45、43.45 s`，守卫版对基线 9/9 帧 RGB 完全一致，独立重复基线也一致。另试将拷贝与表面一起裁到 `y=380` 并还原整舞台 UV，长屏 `11.45 s` 仍有 **743 个像素**的最大 RGB 通道差超过 `2/255`，该裁法待查。最上方灯的作用区从 `y=386` 起，只按水域 `y≈770` 裁会漏灯。手机固定分辨率对照守卫前后 GPU P95、外存带宽、fragment 活动。用完整反光区和站灯遮挡区做像素差分。

#### [P1][功耗／静态大厅][Needs Profiling] 减少动态效果冻结了 GDScript 时钟，原生渲染循环仍重复提交静态画面

- **位置**　`godot/scenes/home/home_motion.gd:36,41,46` 控制 `_process`，`home_water.gd:120` 保留静态光条，`godot/app/boot.gd:1168` 汇总大厅活动状态。微信宿主已有自己的帧调度策略，见 `godot/export/wechat/source/platform.gd:127`。
- **根因与触发场景**　玩家开启减少动态效果后停留在原生大厅。`motion.is_processing()` 已为 `false`，但静态环境和最终调色仍在每次绘制中提交。本机 `5.30 s` 的静态姿态每帧有 56 次 Draw Call。
- **预期影响**　桌面两秒空闲 A/B/A，`Engine.get_frames_drawn()` 增量为 **241 / 1 / 243**，B 仅打开 `OS.low_processor_usage_mode`。B 中模拟一次牌匾按下，6 ms 后观测到新绘帧。手机显示刷新率、触摸到显示延迟、耗电和热降频需要长时间采样。
- **最小修复方案**　在现有 Boot 活动仲裁点为原生 Android/iOS 的“减少动态效果、可交互且无覆盖层”大厅临时持有该设置。记住进入前的值，进站、弹窗、失焦、关闭偏好和 Boot 退出时归还。`_apply_preferences()` 变更后同步仲裁。微信继续使用宿主的调度。

```diff
+var _owns_idle_mode := false
+var _idle_mode_before_home := false
+
+func _set_home_idle(wanted: bool) -> void:
+    if wanted == _owns_idle_mode:
+        return
+    if wanted:
+        _idle_mode_before_home = OS.low_processor_usage_mode
+    OS.low_processor_usage_mode = true if wanted else _idle_mode_before_home
+    _owns_idle_mode = wanted
@@ _sync_home_activity()  # 已计算 suspended、on_route
+    if OS.get_name() in ["Android", "iOS"] and not WechatPlatform.is_wechat():
+        _set_home_idle(reduced_motion and _home.is_visible_in_tree() and not suspended and not on_route)
@@ _exit_tree()
+    _set_home_idle(false)
```

- **验证方式**　开放交互后静置，核实 `get_frames_drawn()` 只随可见变化增加，再测首次按压、设置滑动、切出恢复、五站转场和正常动效重新开启。记录触摸到显示 P95 与 15 分钟功耗，并检查每次离开静态大厅后原设置恢复。桌面对照只验证了引擎开关的效果。上面的生产仲裁仍需接入和回归。

### P2 · 可延后技术债与局部缺陷

#### [P2][生命周期／输入][Confirmed] 禁用站点时走了正常松手分支，牌匾回弹继续播放

- **位置**　`godot/scenes/home/home.gd:173` 的 `set_interaction()`、`:193` 的 `_set_station_press()`、`:213` 的 `_reset_station_press()`。`godot/app/boot.gd:1168` 在暂停、弹窗和进站时关闭交互。
- **根因与触发场景**　玩家按住牌匾时失焦或打开覆盖层，禁用逻辑传入 `held=false`，创建正常松手的回弹 Tween。若原本正在回弹，`held == _held[index]` 提前返回，已有 Tween 也继续运行。
- **预期影响**　隔离探针复现禁用后 `rebound_running=true`、缩放约 `0.97`，0.18 秒后才回到 `1.0`。影响关闭交互时的视觉状态，未观察到重复进站或崩溃。
- **最小修复方案**　禁用时走现有的归位入口，正常松手继续使用原回弹。

```diff
 if not enabled:
-    _set_station_press(index, false)
+    _reset_station_press(index)
```

- **验证方式**　在 `home_interaction_test.gd` 分别从持按中、回弹中禁用，立刻断言 `scale == Vector2.ONE`、`_rebounds[index] == null`、站点请求数不变。恢复后完成一次正常点按。隔离修复副本中，持按和回弹中禁用均立即归位，`home_interaction_test.gd` 通过。

#### [P2][模块边界／减少动态效果][Confirmed] 牌匾的按压偏好依赖可选的背景时钟送达

- **位置**　`godot/scenes/home/home.gd:53,109,132,220`。`godot/app/boot.gd:245,1135,1288,1435`。微信导出在 `godot/export/wechat-smoke/prepare-project.mjs:55` 移除 Home 对动效场景的启动依赖。
- **根因与触发场景**　`_reduced_feedback` 默认 `false`，由 `motion.sampled` 更新。微信先开放大厅交互，随后异步挂载背景。在此前已启用减少动态效果的玩家首次按压，Home 尚未接到有效偏好。
- **预期影响**　无 motion 的真实 Home 实例按下后缩放为 `0.97`。该偏好本应只让牌面变色并保持原大小。延迟窗口由调用顺序确认，微信实体机上可见窗口的长度待测。
- **最小修复方案**　把 `_sample_focus_sweep` 中设置偏好的代码提为 Home 的显式入口。Boot 在 Home 已入树后立即传入当前值，在 `_apply_preferences()` 也调用它。这样恢复或卸载背景都不改变输入偏好。

```diff
-func _sample_focus_sweep(seconds: float, reduced: bool) -> void:
+func set_reduced_feedback(reduced: bool) -> void:
     if _reduced_feedback != reduced:
         _reduced_feedback = reduced
         for index in ROUTES.size():
             _stop_rebound(index)
             _apply_press(1.0 if _held[index] else 0.0, index)
+
+func _sample_focus_sweep(seconds: float, reduced: bool) -> void:
+    set_reduced_feedback(reduced)  # 保留直接调用 motion.set_reduced() 的既有行为
     var progress := (fposmod(seconds, SWEEP_PERIOD) - SWEEP_START) / SWEEP_DURATION
@@ boot.gd / _arrive()，在 _stage.add_child(_home) 后
+    _home.set_reduced_feedback(reduced_motion)
@@ boot.gd / _apply_preferences()，在更新 reduced_motion 后
+    if is_instance_valid(_home):
+        _home.set_reduced_feedback(reduced_motion)
```

- **验证方式**　不挂载 motion，先传 `true` 再按压，断言材质 `press` 改变、缩放为 1、松手无 Tween。挂回背景后切换偏好重测。隔离副本已通过无 motion 按压、变色、松手无 Tween 的断言。用延迟加载的微信入口补验首次按压。

#### [P2][CPU／星空绘制][Needs Profiling] 每个重音星每帧重算相同的 24 点轮廓

- **位置**　`godot/scenes/home/home_motion.gd:77` 驱动 `home_sky.gd:83,104,117,212`。`_draw_star_accent()` 为相同的四段曲线新建数组，并逐边采样六点。
- **根因与触发场景**　普通动效下核心星空每帧重绘。星的中心、半径和亮度变化，单位轮廓固定。同一颗星横向平铺也会重复生成轮廓。天空图元本身大部分已经合批。
- **预期影响**　桌面 headless 固定步长、去掉前 60 帧，连续 2,880 次计时。`_draw_core` 基线中位/P95/P99 为 `110/129/150 µs`，缓存轮廓后为 `96/110/154 µs`。同轮基线 `Water.seek` 和 `Actors.seek` 的 P95 分别为 `23 µs` 和 `11 µs`。星空 P99 没有改善，暂不据此推导手机整帧收益。
- **最小修复方案**　每实例生成一次单位轮廓，继续按原顺序绘制光晕和星尖，仅把点变换交给 `Transform2D`。保留现有的种子和精确 `seek` 行为。

```diff
+var _accent_unit := _make_accent_unit()
@@ _draw_star_accent(layer, point, radius, alpha)
+    var transform := Transform2D(0.0, Vector2.ONE * radius, 0.0, point)
+    layer.draw_colored_polygon(transform * _accent_unit, Color(1, 240.0/255.0, 223.0/255.0, alpha * 0.89))
+
+func _make_accent_unit() -> PackedVector2Array:
     var outline := PackedVector2Array()
     # 原 tips、controls 和四边 × 六点的循环移到这里
-            outline.append(point + curve * radius)
-    layer.draw_colored_polygon(outline, Color(1, 240.0/255.0, 223.0/255.0, alpha * 0.89))
+            outline.append(curve)
+    return outline
```

- **验证方式**　用相同种子覆盖完整 48 秒，单独取脚本耗时和整帧 P95/P99，再比对重音星及上扩展流星接缝。保留 `home_sky_test.gd` 的固定种子采样和跨周期连续性断言，并以真实纹理补画面对照。

#### [P2][GPU 填充率／角色贴片][Needs Profiling] 货车与栈桥四张贴片按完整源画布绘制

- **位置**　`godot/scenes/home/home_actors.gd:47,56` 驱动角色。`home_actors.tscn:132,140,155,163` 的两辆货车、栈桥背衬和栈桥板均为未裁区域的 `Sprite2D`。
- **根因与触发场景**　两张车图各 `599×389`，非零 alpha 分别占 11.13%、8.79%。两张栈桥图各 `803×506`，背衬与栈桥板分别为 7.62%、4.20%。车辆停靠或栈桥静止时，可见精灵仍提交完整四边形。大量透明边缘重叠。
- **预期影响**　四张矩形合计 1,278,658 个源纹理坐标单位的面积。按非零 alpha 包围盒四边加 4 像素后为 149,110，约少 88.3%。这是裁剪前后的几何面积。屏幕裁切、投影尺寸和设备片元优化决定实际收益。长屏临时试验中 Draw Call 数保持不变。
- **最小修复方案**　先以 `Sprite2D.region_rect` 缩小经抓帧证实昂贵的精灵，保留原纹理、父节点动画和绘制顺序。`centered=false` 需要用像素偏移补偿裁口。下例为红车试验参数，现有差分表明边缘仍需校准。

```diff
 [node name="Car" type="Sprite2D" parent="Freight/cart-red"]
+region_enabled = true
+region_rect = Rect2(323, 92, 205, 180)
+offset = Vector2(323, 92)
```

- **验证方式**　逐车对照两种比例、移动极值、栈桥抬起时刻和远端遮挡。四图一起裁剪的试验在长屏 `11.45 s` 有 **14 个像素**的 RGB 通道差超过 `2/255`，最大差 `8/255`。标准比例该相位最大差 `12/255`。以未裁图为基线调整过滤边缘和留白。目标机 GPU 时间和边缘视觉验收均通过后再落地。

#### [P2][GPU／小船片元][Needs Profiling] 货船线状尾迹在整个移动贴片上逐像素求 16 段距离

- **位置**　`godot/scenes/home/home_skiff.gd:46,56` 限定航段和绘区。`home_skiff.gdshader:41,47,52,69,75` 计算货船尾迹。
- **根因与触发场景**　货船显示期间，`157×88` 舞台贴片中的片元都调用 `cargo_line_distance()`，循环 16 次求投影后逐次 `length()`，最后才与尾迹强度相乘。返航船走另一分支。
- **预期影响**　普通货船绘制只增加局部片元算术。在高分辨率 Mali/Adreno 上是否值得动，取决于驱动优化与相位。桌面同相位隐藏小船只减少 1 次 Draw Call。
- **最小修复方案**　若抓帧确认这个 draw 显著，先保留相同的 16 段几何，在循环中比较距离平方，最后开一次平方根。保留原来的 `fwidth` 抗锯齿和纹理遮罩。

```diff
- float result = 1000.0;
+ float min_squared = 1000000.0;
@@ cargo_line_distance() 中的 for 循环
-     result = min(result, length(p - previous - v * edge));
+     vec2 delta = p - previous - v * edge;
+     min_squared = min(min_squared, dot(delta, delta));
@@
- return result;
+ return sqrt(min_squared);
```

- **验证方式**　抓同一货船亮尾相位的着色器耗时与编译结果，比较尾迹细线的 RGB 差分。另外跑回程和减少动态效果回归。若驱动已合并计算或差值落入采样噪声，保留现实现。

## 3. 架构演进建议（分阶段）

| 阶段 | 本轮值得做的事 | 验收与取舍 |
|---|---|---|
| **现在改** | 让美术同步步骤产出六张单通道运行蒙版，并成组更新七个采样点。 | 相同源图重建结果一致。两种窗口真图、两条船、上扩展接缝、运行清单和原生包导入均通过。 |
| **现在改** | 将牌匾偏好直接交给 Home，在交互被禁用时调用已有归位函数。 | 无背景也遵守减少动态效果。禁用即归位。持按、取消、松手、重入均有可重复断言。 |
| **下个里程碑改** | 用第一组移动 GPU 抓帧决定是否合入水面三处守卫、是否再缩小角色贴片。 | 逐项 A/B，有 GPU 时间或带宽收益且保住完整像素区后再合入。全屏外观与画面层序有已知差异的裁法继续留在实验副本。 |
| **下个里程碑改** | 将减少动态效果的原生大厅纳入低功耗调度。进出动效、弹窗与玩法由 Boot 的同一个活动判断收回设置。 | 静态绘帧下降，同时守住首次触摸延迟、热态和恢复路径。微信保留其已有宿主节拍。 |
| **暂不动** | 保留共享时钟、现有分层节点、两块局部窗灯与前景站灯，沿用现有图集。 | 时钟已支持暂停、逆向 `seek` 和无头测试，站灯还有车前/车后的层序约束。先用脚本与 GPU 的实测决定是否需要星尖缓存和货船着色器微调。 |

## 4. 移动端 Profiler 实测清单

选择一台 Mali 和一台 Adreno 中低端 Android。iOS 用目标支持范围内较旧的一台交叉验证。使用原生 `gl_compatibility` 同构建配置，记录机型、系统、物理渲染分辨率、实际刷新率、亮度、环境温度和起始热状态。用可剖析包归因、用接近发布的包复核帧间隔。固定种子 `7142`。正常动效以 **16.67 ms/帧**作 60 fps 参照。每项 A/B 只改一个变量，固定相位做抓帧，连续播放做分位数。

| 待采指标 | 压测场景 | 如何判读 |
|---|---|---|
| **① 整帧 P95/P99、超 16.67 / 33.33 ms 帧占比** | 冷启动进入大厅至首轮 48 秒，单列到达转场、首次货船、返航、首次亮窗。预热后连续 10 轮，再从设置和航线返回。 | 用系统帧时间线收集逐帧间隔，分开冷帧和稳态。配对 Godot 脚本 Profiler 的 `_draw_core`、`Water.seek`、`Actors.seek`。星尖实验独立测 P99。 |
| **② 水面 GPU 时间、片元活动与外存读写** | 相同物理分辨率抓 `0.18、2.74、11.45、27.45 s`，分别比较原版、仅加守卫、临时隐藏水面。另抓减少动态效果。 | 用设备支持的 GLES GPU 帧捕获/计数器识别水面 draw、矩形 BackBufferCopy、前景站灯与最终调色。计数器不可用时记录缺项。重点看每阶段 GPU ms 和外存读写变化。 |
| **③ Draw Calls、材质切换与透明覆盖区域** | `5.30 s` 对照逐层关图的桌面表。货船亮尾、返航、抬桥帧分别抓原版和几何裁剪版。 | 对照 Godot 全局 Rendering Monitors 与设备捕获的实际 draw 序列、blend 状态、纹理、渲染目标。对车与栈桥观察片元覆盖，对小船看单个 draw 耗时，保留抗锯齿和遮挡区差分。 |
| **④ 纹理内存、进程 RSS 峰值、首帧可交互耗时** | 原 RGBA8、仅关 Mip、单通道三个包分别重复冷启。再测大厅→玩法→大厅 20 次与一次后台回收后重启。 | 同相位读 `RENDER_TEXTURE_MEM_USED`。用系统内存时间线取峰值和返回后平台。记录首次加载与首次显示 Shader 的帧尖刺，核实单通道方案在手机上的实际差额。 |
| **⑤ 空闲绘帧率、首次触摸延迟 P95、热态与功耗** | 固定亮度各静置 15 分钟，分别测普通动效、减少动态效果、减少动态效果加低功耗策略。末尾重复点按、开关设置和切回前台。 | 记录渲染帧数/分钟、触摸到首个变化像素的耗时、系统功耗或电流及 thermal state。对比前后 3 分钟的帧时间，看是否降频。同步记录受测系统可提供的指标。 |
