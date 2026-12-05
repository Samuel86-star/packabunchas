# 阶段 1B · Godot 微信小游戏五站构建

2026-11-28 · Godot 4.7.2 · 微信兼容引擎 `wechat-4.7.2-r2`

## 2026-11-28 · P2 架构收口：消除字符串热补丁，收归原生平台适配层（构建 `73abe9af5ed5`）

- **背景与目标**：此前 `godot/export/wechat/` 存在 5 份近 1,000 行的字符串替换脚本（`prepare.mjs`、`travel-export.mjs`、`packing-travel-export.mjs`、`power-export.mjs`、`packing-route-export.mjs`），在导出临时目录用文本锚点改写 20+ 个正式 `.gd` 文件，极易因正式代码微调导致锚点失效、排错困难。本轮按 Step 1 → Step 2 → Step 3 完成彻底收口。
- **核心架构改动**：
  - **统一平台适配接口**：新增原生默认空实现 [godot/shared/platform.gd](../../godot/shared/platform.gd)（`class_name WechatPlatform`，`is_wechat() == false`），导出时仅以单文件替换覆盖为 [godot/export/wechat/source/platform.gd](../../godot/export/wechat/source/platform.gd)（`is_wechat() == true`）。安全区、胶囊轴、音频偏好、存档原子写入/落盘、低功耗空闲节流（`wechat_has_motion()`）与 5 站转场/返航/回大厅 Loading 全部原生收归 [boot.gd](../../godot/app/boot.gd) 与各站点脚本，macOS 原生运行零行为变化。
  - **船舱渲染与图集按资产自动切换**：[packing_board_art.gd](../../godot/scenes/packing/packing_board_art.gd) 内置离线伙伴图集运行时（有 `partners/manifest.tres` 走图集，原生走程序绘制）；[packing_route.gd](../../godot/scenes/packing/packing_route.gd) 与 [packing_route_batch.gd](../../godot/scenes/packing/packing_route_batch.gd) 在 `WechatPlatform.is_wechat()` 下自动启用合批轨道/徽章/礼花；[packing_board.gd](../../godot/scenes/packing/packing_board.gd)、[packing_takeoff_art.gd](../../godot/scenes/packing/packing_takeoff_art.gd)、[home_sky.gd](../../godot/scenes/home/home_sky.gd) 均以源分辨率比例换算，彻底消除对导出缩放的脚本补丁。
  - **清理过时补丁脚本**：删除 `travel-export.mjs`、`packing-travel-export.mjs`、`power-export.mjs`、`packing-route-export.mjs`、`packing-partner-runtime.gd`、`source/packing-route-batch.gd` 共 6 份文件；[prepare.mjs](../../godot/export/wechat/prepare.mjs) 由 **360 行精简至 167 行**，[packing-export.mjs](../../godot/export/wechat/packing-export.mjs) 仅做离线 PNG 图集烘焙，不再改写任何业务 GDScript。
- **全量验证结果与包体对照（对比基线 `eec6acfee887`）**：
  - **macOS 原生 Godot 回归**：**25/25** 全部通过；**伙伴图集回归**：`packing-partner-test.mjs` 通过（60 关 / 4,608 状态 / 146 张图集 / 362 次跨关命中）。
  - **微信宿主与字库门禁**：**38/38** 全部通过。
  - **WebGL2 430×932 五站全链路 QA（`QA=1`）**：全部通过（5 站通关返航、18 次 Loading 过场含 5 次「正在返回 · 大厅」、5 次 `home_motion` 恢复、10 处胶囊轴、5 站离站 GPU 回收 `largest: []`、10 份存档冷启恢复，P02 旋转 `inputMs: 7–9 ms / presentedMs: 10–12 ms`）。
  - **WebGL2 430×932 船舱性能 QA（`PACKING_PERF=1`）**：全部通过（P06 与 P10–P14 进关/返航/复用，`return:P13/P14` `maxFrameMs: 2 ms`、`avgFrameCpuMs: 1.45–1.54 ms`、`avgDrawCalls: 42–45.5`，离站释放 9 张共用纹理，`replayTextureDeltaBytes = 0`）。
  - **生产包体**（`godot/export/wechat/generated/wechat`，`buildId: 73abe9af5ed5`）：`core` 降至 **`3,864,722` bytes**（较基线 `3,867,794` 减少 3,072 bytes），`totalBytes` 为 **`24,239,936` bytes**（较基线 `24,222,672` 仅增 17 KB，因 `pack-packing` 保留原生绘制分支）；`art/` 母版与 `project.config.json` AppID 未变动。

## 2026-11-28 · 退回大厅过场、大厅动效恢复死锁与深度复查（构建 `eec6acfee887`）

- **实机日志 `vconsole_1795861338809.log`（`15309a613d8c`）确认两项大胜与两项问题**：
  - **已达标**：真机大厅从 `11.997 fps / 23.4 ms CPU` 提升到锁稳 **`29.994 fps / 9.85 ms CPU`**；船舱连打 P14→P18→P19→P20 切关复用 9 张共用底图（`totalDecodeMs: 0`），纯航线图稳态降至 **`39.98` DC / `588` 顶点 / `3.10 ms` CPU**，跨关显存零泄漏。
  - **揪出的隐藏 P0 死锁**：日志第 147–155 行显示退回大厅后连续 45 秒 `avgRenderFps = 0`、`textureBytes = 42.5 MB`，大厅水波与小船动效永久未恢复。根因是 `prepare.mjs` 的 `_load_wechat_motion()` 在 `low_processor_usage_mode = true` 下等待 `RenderingServer.frame_post_draw`，静态大厅停绘后该信号永不触发。
  - **退回大厅缺少 Loading 过场与 `975 ms` 单帧卡顿**：日志第 144–145 行退回大厅同步卸载站点资源导致 `maxFrameMs: 975`。
- **本轮修复**（travel-export.mjs（当时脚本 `godot/export/wechat/travel-export.mjs`，现已退休）、[prepare.mjs](../../godot/export/wechat/prepare.mjs)、[transition.gd](../../godot/export/wechat/source/transition.gd)）：
  - 五站选关退回大厅（`_leave_packing` 与 `_leave_station_route`）统一走 `_wechat_return_home()` 复用舷窗过场，明确显示 **`正在返回 · 大厅`**（不可取消）。
  - 在 Loading 遮罩下先落盘、释放站点与缓存纹理、空两帧回收，再加载并挂回 `_home.motion` 后淡出遮罩，同时移除 `_load_wechat_motion()` 返程中的 `frame_post_draw` 死锁等待，并在 `_wechat_next_paint()` 与 `transition.gd` 增加脏区重绘与旧 Tween 清理保护。
- **验证与导出**：微信宿主与字库门禁 **38/38** 通过；Chromium 430×932 **五站全流程 QA 全部通过**（覆盖 18 次过场含 5 次「正在返回 · 大厅」、5 次 `home_motion` 恢复断言、10 处胶囊轴、5 站离站 GPU 回收与 10 份存档冷启恢复，0 警告 0 报错）。生产工程已更新至 `godot/export/wechat/generated/wechat`（`buildId: eec6acfee887`，总包 `24,222,672` bytes）。

## 2026-11-28 · 船壳缩图对齐与大厅 30 FPS 流畅度修复（构建 `15309a613d8c`）

- **单舱船壳切带按源尺寸换算**（[packing_board_art.gd](../../godot/scenes/packing/packing_board_art.gd)）：上一轮 `66c266cc688f` 将微信副本 `hangar-hull.png` 从 `1,337×1,176` 缩为 `720×633`，`draw_hull()` 仍按硬编码像素切带导致 P02–P60 单舱棋盘掉出船壳外。现以 `HULL_SOURCE = Vector2(1337, 1176)` 统一计算布局比例与纹理 Y 采样缩放（原生 `1337×1176` 下缩放因子为 `1.0`，零行为变化）。实采 430×932 的 P06、P10 与「全员就位」确认舱口、圆顶、登船梯严丝合缝，无缺字。
- **大厅稳态 30 FPS 与无效渲染裁剪**（[frame-gate.js](../../godot/export/wechat/host/frame-gate.js)、[home_water.gd](../../godot/scenes/home/home_water.gd)、[home_actors.gd](../../godot/scenes/home/home_actors.gd)、[home_motion.gd](../../godot/scenes/home/home_motion.gd)、[home_sky.gd](../../godot/scenes/home/home_sky.gd)）：
  - `66c266cc688f` 真机 `vconsole_1795859823544.log` 显示大厅被 `ambient: 15 Hz` + `setTimeout` 抖动死锁在 `11.997 fps`（`81–86` Draw Call、`5,192–5,345` 顶点、`23.4 ms` CPU）。现将 `ambient` 提至 `30 Hz` 并改用原生 `requestAnimationFrame` 抽帧（跳过 `setTimeout` 抖动，在 60/120 Hz 真机稳定对齐 30 fps），`still` 仍保持 `8 Hz / 0 DC`。
  - 隐藏 alpha=0 的灯效与 `StationLamps` 整层 `BackBufferCopy`（92% 时间免一次离屏拷贝）、合并天空星星光晕批次。WebGL2 430×932 实测大厅稳态 Draw Call 降至 **~60**、顶点降至 **~1,571**（较真机旧值分别下降 ~30% 与 ~70%）。
- **验证与导出**：macOS 原生 Godot **25/25** 通过；微信宿主与字库门禁 **38/38** 通过；WebGL2 Packing QA（P06、P10–P14 拖动/旋转/返航/复用）全部通过，`replayTextureDeltaBytes = 0`。生产工程已重新输出至 `godot/export/wechat/generated/wechat`（`buildId: 15309a613d8c`，总包 `24,221,968` bytes，保留现有 AppID），待在微信开发者工具点「预览」后真机复扫确认大厅流畅度与 P14 船壳。

## 2026-11-28 · 微信字库与船舱切关、返航

### 真机基线

`vconsole_1795847339746.log` 记录构建 `f79e16ba10a6`。船舱局内窗口已降至约 1,076–3,950 顶点或索引、1.51–4.66 ms 平均 CPU，航线完全静置时为 0 次绘制。剩余尖峰集中在进关解码、首次场景解析与返航演出。

第 5、38 行分别在宿主首个主画布调用和引擎接管阶段记录了 `requestedPreserveDrawingBuffer:false`、`preserveDrawingBuffer:true`。引擎复用该主画布。这确认了该台 iPhone 的微信宿主覆盖请求这一事实。覆盖发生于宿主预建或处理上下文时，两种内部实现仅凭日志无法区分。新版保留 `false` 请求及两处探针。 [入口请求](../../godot/export/wechat/host/game.js) · [首个上下文实测字段](../../godot/export/wechat-smoke/host/startup-screen.js) · [WebGL 2.0 上下文规范](https://registry.khronos.org/webgl/specs/latest/2.0/)

### 字形覆盖和授权

构建门禁扫描 Godot 场景、共享脚本、运行目录和关卡目录中的运行字符串，覆盖微信过场、界面符号、标点和数字。门禁读取真实 TTF `cmap` 中的非零字形索引。新增任何未收录的运行字符会让构建输出其字符、码点及位置并失败，写入清单无法绕过校验。当前 **783/783** 个需检查码点同时由两套共用字体覆盖。 [cmap 门禁](../../godot/export/wechat/font-coverage.mjs) · [缺字反例测试](../../godot/export/wechat/tests/font-coverage.test.mjs)

| 字库 | 旧实际码点 | 新实际码点 | 旧文件字节 | 新文件字节 |
| --- | ---: | ---: | ---: | ---: |
| Storybook Display | 208 | **904** | 72,484 | 311,576 |
| Star Journal | 761 | **904** | 295,384 | 357,452 |

标题继续使用固定上游版本的 Noto Serif SC 静态 600 字重。原 208 个标题字形逐项验证了分解轮廓与水平进位值。正文沿用原上游霞鹜文楷。`↻` 使用带 OFL 的 Noto Sans Math 轮廓，按字体 em 比例编入两套已重命名子集，授权与源 SHA-256 随仓库维护。同步产出 **254** 项，新增一份授权文件。原字体签收 SHA 留在来源记录中。站内原字体使用完整共用字库作为显式回退，避免重复装入同一套 904 字形。微信场景的字库与回退字库随各自场景实例释放，关闭系统字体回退。 [字体与授权清单](../../art/fonts/manifest.json) · [符号来源](../../art/fonts/runtime-symbols.json) · [微信字体绑定](../../godot/export/wechat/font-export.mjs) · [Godot Font 回退属性](https://docs.godotengine.org/en/stable/classes/class_font.html#class-font-property-fallbacks)

### 切关与返航实现

机库、舱壳、宽舱、口袋等 9 项静态纹理在船舱会话首次进入时分帧解码，选关与局内复用相同对象。回大厅释放站点缓存，共用弹窗单独保留它原先就使用的皮革资源。伙伴朝向只预热新关缺少的图集，返航阶段保留解码估算上限 **4 MiB** 的图集，相同朝向可跨关复用。60 关图集用例检查了 **4,608** 个姿态／状态，覆盖逐步加载、命中复用、返航驻留上限及离站释放。 会话纹理（当时脚本 `godot/export/wechat/packing-travel-export.mjs`，现已退休） · 伙伴图集（当时脚本 `godot/export/wechat/packing-partner-runtime.gd`，现已退休）

舱壳仅在微信导出副本中从 1,337×1,176 改为 720×633，采用 0.90 品质 WebP，`.ctex` 从 189,790 降到 95,766 字节，RGBA 解码像素量减少 **71.0%**。起飞门板源裁片按实际纹理比例换算，保留原偏移与切缝位置。美术母版保持原样。 [导入与裁片换算](../../godot/export/wechat/prepare.mjs)

航线徽章按世界坐标直接提交图集矩形。轨道以原十六段曲线和八层绘制离线生成两种状态的小图集，按屏幕宽度选择预制区域，保留顶栏渐隐、材质、轨枕和图层顺序。暗线、点、光圈和烟花分组提交轻量几何与光晕，普通返航和里程碑使用原时间轴。离站随航线释放轨道图集。 微信航线渲染（当时脚本 `godot/export/wechat/packing-route-export.mjs`，现已退休） · [离线轨道图集生成](../../godot/export/wechat/packing-route-bake.gd)

### 进关耗时和显存

| 指标 | 旧版实测 | 新版 Chromium WebGL2 |
| --- | ---: | ---: |
| 舱壳首次解码，同条件 Chromium P06 | 61 ms | **8 ms** |
| 机库共用纹理，旧 iPhone P10–P13 每次进关 | 单张舱壳 292–303 ms，分项合计 621–634 ms | 首关 9 项合计 **36 ms**，后续 6 次（含重进）命中 9 项，**0 ms 解码** |
| 伙伴朝向预热，旧 iPhone P10–P13 | 251–464 ms，最慢单步 38–39 ms | P10–P14 **83–201 ms**，最慢单步 3–5 ms，每关复用 2–5 项 |
| 场景资源读取 | 旧 iPhone 首次 594 ms，后续 4–5 ms | 本机首次 P06 **43 ms**，后续 0–1 ms |

首次舱壳解码 `<100 ms` 已在本机达标。实体 iOS 首次解码与 GPU 上传耗时留待扫码复验。留存静态资源增加了航线的固定纹理驻留。新包 P10–P14 的航线稳定在 **79.00–79.64 MB 纹理、91.71–92.35 MB 视频资源**。P10 重进并返回后，纹理 **0 字节差**，视频资源多 **272 字节**。回大厅回收了 9 个站点缓存引用与轨道图集。按局内不同形状比较，各关纹理为 88.22–94.62 MB。 [同条件旧 Chromium](/private/tmp/packabunchas-wechat-atlas.LzPe9Q/final-perf/browser-430.json) · [新版切关与返航数据](/private/tmp/packabunchas-wechat-font-perf.VCyZOy/packing-complete/browser-430.json)

### 返航采样

430×932 逻辑像素，WebGL2。各行覆盖完整 `ReturnMotion` 时间轴，`avgVertices` 是 GL 实际提交的顶点或索引数，帧耗时为宿主记录的 CPU 时间。

| 样本 | 平均 Draw Call | 平均顶点／索引 | 平均 CPU | 最长帧 | 实际绘制 FPS |
| --- | ---: | ---: | ---: | ---: | ---: |
| P06 旧 Chromium → 新 | 54.44 → **39.78** | 29,756 → **2,598** | 5.88 → **4.04 ms** | 25 → **24 ms** | 59.18 → **59.23** |
| P10 旧 Chromium → 新 | 56.46 → **41.78** | 29,764 → **2,640** | 6.90 → **3.03 ms** | 13 → **5 ms** | 58.98 → **59.23** |
| P11 新 | 42.78 | 2,664 | 2.37 ms | 9 ms | 59.23 |
| P12 里程碑新 | 42.69 | 3,184 | 3.31 ms | 7 ms | 59.57 |
| P13 新 | 42.14 | 2,691 | 3.38 ms | 7 ms | 59.28 |
| P14 新 | 45.50 | 2,708 | 2.65 ms | 5 ms | 59.13 |

六次均达到 Draw Call `<60`、顶点或索引 `<6,000`、最长帧 `<35 ms`。旧 iPhone 四个主要返航窗口为 **78.56–92.32** 次 Draw Call、**16,599–17,844** 顶点、最慢 **80–140 ms**、**32.48–43.76 fps**，第 80 行的额外窗口达到 **29,759** 顶点。绘制调用、移动驱动耗时与温升仍须在同一台 iPhone 上复核。另以 Godot Compatibility 对 320×568 与 390×844 的 P06、P10、P12、P40 各采四个时刻，返回绘制 **29–46** 次，核对了完成勾的叠放顺序和里程碑烟花。轨道渐隐采用分段近似，抗锯齿边缘可见轻微像素差。 [双尺寸航线专项](/private/tmp/packing-return-fx-latch.log) · [完成勾局部对照](/private/tmp/packing-return-fx-latch-detail.png)

### 回归与扫码预览

- 原生 Godot **25/25** 和星港 **56 个夹具、322 帧**通过。微信宿主 **34/34**、cmap 门禁 **3/3**。Godot 实际排字验证了七种字体的完整回退、783 字符的非零字形索引，以及字体缓存随场景释放。生产导入与导出分步运行，规避冷导入期间的字体通知竞争。三份 OFL 正文随构建打包在 `core/font-licenses/`。
- Chromium 430×932 从全新存档先进入陨石立交，再进入星港、星图、星讯和船舱，五站均完成一关并返航，13 次过场和重启存档恢复均通过。这个顺序暴露了只在星图／星讯分包存在的共享字体与控件。相关 17 项动态资源已归入 `core`，可直接冷进立交。五站与船舱专项分别 **0 条警告或错误**。 [五站原始数据](/private/tmp/packabunchas-wechat-font-perf.VCyZOy/five-complete/browser-430.json)
- 已实际查看 430 与 320 宽度的「全员就位」「陨石立交」和「试跑」，字形完整。附加 320 全流程到达船舱 P02 后，候船口袋没有可放下旋转按钮的 44 px 空位，专项停在旋转检查。旧 `f79e16ba10a6` 在相同宽度也复现，此轮继续沿用原布局。 [430 宽度实采](/private/tmp/packabunchas-wechat-font-perf.VCyZOy/wechat-font-visual-430.jpg) · [320 宽度实采](/private/tmp/packabunchas-wechat-font-perf.VCyZOy/wechat-font-visual-320.jpg) · [旧包 320 复现](/private/tmp/packabunchas-wechat-font-perf.VCyZOy/base-small/run.log)
- 最终构建 `66c266cc688f` 已导出至 `godot/export/wechat/generated/wechat`。微信开发者工具常规编译 **0 错误、1 警告**，进入大厅。预览步骤另计 **2 条错误**，工具明确显示 **Upload Code Done** 并生成二维码。本次预览码有效至 **2026-11-28 15:32（北京时间）**。

| 构建 | 主包 | runtime | core | packing | signal | chart | bridge | convoy | 合计字节 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `f79e16ba10a6` | 184,097 | 7,105,144 | 3,219,849 | 6,179,113 | 1,163,754 | 3,321,738 | 1,129,108 | 1,477,824 | 23,780,627 |
| `66c266cc688f` | 184,097 | 7,105,144 | 3,866,338 | 6,376,601 | 1,097,418 | 2,987,874 | 1,125,872 | 1,477,568 | **24,220,912** |

`core` 超过 3.5 MB 目标 366,338 字节，其中 403,500 字节是从站点分包移入的共享资源，移动本身未增加总包体。iPhone 复测比较同一台设备上的首次舱壳解码、连续进关的 `totalDecodeMs`、完整返航 `perf_window` 和离站释放记录。

## 2026-11-28 · 船舱布面、触控与返航渲染

本轮诊断预览构建为 `f79e16ba10a6`。对照使用同一份 `wechat-4.7.2-r2`、Chromium WebGL2、430×932 逻辑像素和一致的拖动脚本。旋转为四次独立操作。`maxFrameMs` 与 `avgFrameCpuMs` 记录引擎回调的 CPU 时间，`avgVertices` 计入实际提交的顶点或索引，GPU 耗时与手机温升须由真机确认。

### 船舱局内与触控

| 样本 | 平均顶点或索引，前 → 后 | 平均 Draw Call，前 → 后 | 平均 CPU ms，前 → 后 | 最长 CPU ms，前 → 后 |
| --- | ---: | ---: | ---: | ---: |
| P06 连续拖动 | 76,948 → **2,788** | 105.68 → 66.86 | 2.84 → 2.52 | 8 → 15 |
| P06 四向旋转 | 75,718 → **1,202** | 128 → 81 | 1.85 → 3.30 | 7 → 15 |
| P10 连续拖动 | 85,926 → **2,567** | 197.72 → 67.07 | 2.88 → 2.76 | 6 → 5 |
| P10 四向旋转 | 85,850 → **1,618** | 223 → 85 | 4.73 → 3.42 | 21 → 17 |

P06、P10 实际拖动画面分别为 **57.0、57.3 fps**。四组平均顶点均低于 4,000，下降 **96.4%–98.4%**。P10 有一帧 **17 ms**，严格的 `<16 ms` 门槛尚未全达成。iPhone 旧包日志第 120 行记录 88,722 顶点、207.16 次 Draw Call、平均 6.45 ms、最长 85 ms。真机窗口混合了多种操作，表中数据用于同环境下的差分。

微信导出使用原有绘制规则离线烘焙柔影、布纹、细纤维、两层缝线和选中金边，包含外阴影留边。运行时每件伙伴的布面一次矩形提交，表情另用两种预生成纹理，文字标记仍由 Godot 渲染。每关在过场期间预热四个朝向，Chrome 样本单步最慢 9 ms，旋转时直接取已准备的四边形。固定舱格原画法在布局变化时烘成一张小印章，消除了 P10 多个禁放舱格的抗锯齿重复绘制。146 项布面图集和两张表情图只进入微信导出副本。 [图集生成](../../godot/export/wechat/packing-export.mjs) · 微信棋盘渲染（当时脚本 `godot/export/wechat/power-export.mjs`，现已退休）

触控先按真实已占格选取，再在当前可见区域按最近格心补命中。补命中包含至少 44×44 逻辑像素的触区，优先于候船口袋翻页。触控的起拖阈值为 3 个布局单位，空白仍可横滑翻页。已有宿主用例验证 `touchstart` 在同一事件解除限流，最近一次原生刷新即可提交。Godot 在 320 和 390 宽度验证小块边缘 8 px 偏心可拖起、移动 4 px 即起拖、页面保持原页、棋盘相邻两块精确命中。 [命中规则](../../godot/scenes/packing/packing_board.gd) · [Godot 触控用例](../../godot/tests/packing_motion_test.gd) · [宿主帧率门控](../../godot/export/wechat/host/frame-gate.js)

另外四站的源码扫描在星讯译读与陨石立交试跑各找到一处 24／25 分段圆弧，四站均无 `draw_multiline`。上轮实测仍显示星讯和陨石立交整体 Draw Call 偏高，现有证据未将这些开销归到船舱的纤维线段机制。 [星讯圆弧](../../godot/scenes/star-letter-weaving/signal_board.gd) · [立交圆弧](../../godot/scenes/bridge-workshop/bridge_paint.gd)

### 航线、返航与进关

| Chromium 普通返航 | 平均 Draw Call，前 → 后 | 平均 CPU ms，前 → 后 | 实际绘制 FPS，前 → 后 |
| --- | ---: | ---: | ---: |
| P06 | 325.69 → **54.44** | 2.40 → **5.88** | 59.13 → **59.18** |
| P10 | 322.87 → **56.46** | 2.90 → **6.90** | 59.13 → **58.98** |

新版普通返航的 Draw Call 下降约 83%，CPU 均低于 8 ms。Chromium 基线 CPU 已快于 iPhone，因此表中同时保留新版 CPU 的增加。旧 iPhone 的返航窗口最高约 318 次 Draw Call、30.52 ms 平均 CPU、约 12 fps。航线先用可见 Y 轴范围裁剪轨道、站点和装饰，再依次绘制底图、轨道批次、徽章底盘及文字。空闲停止无条件重绘和循环泊位动效，滑动、入场、返航演出继续由活动状态驱动。另用 320×568、390×844 实采共 36 个航线状态，静置 36–57 次，普通 P04 返航 34–54 次，像素对照最大通道差 1/255。P12／P40 的大型里程碑火花尚有最高 **128 次**的样本。 航线合批（当时脚本 `godot/export/wechat/packing-route-export.mjs`，现已退休） · [普通返航与大型里程碑实测](/private/tmp/packing-route-final-batch.log)

返航在遮罩下先保存、释放棋盘，等待两帧处理释放后显示航线，等航线首帧画出和遮罩淡完再开始庆祝。进关在遮罩下按帧分开导入图片与动效依赖、解析 `PackedScene`、挂载节点及朝向预热。Chrome P06／P10 进关最长帧从 240／150 ms 变为 **170／165 ms**。新版 P06 的单项纹理最高 61 ms，首次场景解析 105 ms，节点挂载 6 ms。P10 分别为 43、1、3 ms。拆分测得的是本机耗时，旧 iPhone 955–1,632 ms 的单帧在旧日志里缺少细项。 过场拆帧（当时脚本 `godot/export/wechat/packing-travel-export.mjs`，现已退休） · [过场遮罩](../../godot/export/wechat/source/transition.gd)

### 启动异常与验证

- `preserveDrawingBuffer`。旧 iPhone 日志第 31、57 行的核心和船舱 PCK 分别为 2,986,688、6,344,064 字节，与上一生产包一致。生产入口首个主 Canvas WebGL2 调用已显式传入 `false`，第 36 行的 `true` 是宿主返回的有效值。新版在首屏和引擎接管分别记录 `requestedPreserveDrawingBuffer` 与有效值，并输出构建指纹。Chromium 两项均为 `false`，宿主测试覆盖请求 `false` 时平台仍返回 `true` 的情形。现有 iPhone 证据支持上下文已由宿主预建或属性被覆盖，尚无法区分两种行为或断定所有 iOS 微信版本都会强制。 [主画布请求](../../godot/export/wechat/host/game.js) · [实际属性记录](../../godot/export/wechat-smoke/host/startup-screen.js) · [WebGL 2.0 规范](https://registry.khronos.org/webgl/specs/latest/2.0/)
- `boot.tscn` 的旧 `chart_select.wav` UID 会在转码后错误地随 `.mp3` 引用打包。微信分支改为由宿主音频桥直接使用 MP3 路径。Chromium 五站回归与专项采样均为 **0 条警告或错误**，原生音效仍走原有音频流。 [宿主音频路径](../../godot/export/wechat/source/audio_player.gd)
- macOS 原生 **25/25**，星港规则对照 **56 个夹具、322 帧**，微信宿主 **34/34**。原生日志仍有 macOS 沙箱证书诊断、部分测试退出的资源诊断和坏档保护用例的预期告警。布面检验遍历 60 关，检查 **4,608 个姿态／状态**。Chromium 五站各通一关并返航，验证 13 次遮罩切换、存档恢复与四向旋转。P10 优化前后实采核对了布面纹理、缝线、表情与禁放格印章。签收资源的同步清单保持一致。 [P10 局内对照](/private/tmp/packabunchas-wechat-atlas.LzPe9Q/packing-p10-comparison.jpg) · [P10 返航](/private/tmp/packabunchas-wechat-atlas.LzPe9Q/final-perf/packing-return-10-430.png)
- 微信开发者工具 2.02.2609250 常规编译窗口 **0 错误、1 警告**，进入大厅。预览阶段工具计数变为 2 错误、1 警告，打包与上传均完成，开发者工具显示 **23,622 KB** 并留有二维码，有效至 **11 月 28 日 14:33（北京时间）**。真机新样本待扫码采集。

| 预览构建，字节 | 主包 | runtime | core | packing | signal | chart | bridge | convoy | 合计 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `f79e16ba10a6` | 184,097 | 7,105,144 | 3,219,849 | 6,179,113 | 1,163,754 | 3,321,738 | 1,129,108 | 1,477,824 | **23,780,627** |

当前微信开发者工具工程为 `godot/export/wechat/generated/wechat`。复测在同一台 iPhone 先核对 `preview_build` 指纹，分别观察 P06 或 P10 连续拖动、四次旋转、普通返航，以及 `P12` 的大型返航演出，同时确认新版两条主画布属性的日志。 [旧包 Chromium 数据](/private/tmp/packabunchas-wechat-atlas.LzPe9Q/before/browser-430.json) · [新版专项数据](/private/tmp/packabunchas-wechat-atlas.LzPe9Q/final-perf/browser-430.json) · [新版五站数据](/private/tmp/packabunchas-wechat-atlas.LzPe9Q/five/browser-430.json)

## 2026-11-28 · 连续游玩功耗和显存复测

### 同条件 WebGL2 对照

基线与优化版使用同一套 Chromium、430×932 逻辑像素、860×1864 GL 缓冲、相同的触控轨迹和关卡解法。以下取完全落在相应阶段内的五秒窗口。主线程帧耗时包含 WASM 和提交 GL 指令的 CPU 时间。显存是 Godot 的资源计数，设备整体内存、驱动分配量与功耗需要实体微信测量。

| 检查 | P0 对照 | 优化版 |
| --- | ---: | ---: |
| 主 WebGL2 上下文 `preserveDrawingBuffer` | `true` | `false` |
| 大厅静置实际绘制帧／秒 | 60.00 | 16.39 |
| 大厅静置 GL draw calls／秒 | 4,804 | 1,317（−72.6%） |
| 船舱 P01 静思时引擎回调／秒 | 60.00 | 8.38（−86.0%） |
| 船舱 P01 静思 GL draw calls／秒 | 0 | 0 |
| 船舱 P01 持续拖拽实际绘制帧／秒 | 60.00 | 60.00 |
| 船舱 P01 拖拽平均／最长主线程帧耗时 | 14.50／18 ms | 2.42／22 ms |
| 船舱 P01 拖拽每帧平均 draw calls／索引或顶点提交数 | 95.45／31,138 | 95.46／31,150 |
| 船舱 P01 拖拽 `bufferSubData` 调用／秒 | 60.00 | 60.00 |

首屏宿主在每次原生 rAF 重画舷窗，Godot 复用同一上下文并接管后续绘制。微信在活跃状态请求 60 Hz。仅在 Emscripten 主循环入口计时和限流。触控开始同步取消低频计时器并预约最近一次原生刷新，拖拽按住和最后一次交互后的 1.2 秒保持活跃。过场、返航、交互反馈与试运行播放也保持活跃。大厅／选关目标 15 Hz，局内静思目标 8 Hz，隐藏时暂停引擎回调。游戏仍使用不同于 rAF 的原生音频通道。 [主循环门控](../../godot/export/wechat/host/frame-gate.js) · [页面活动](../../godot/export/wechat/source/frame_activity.gd)

船舱针脚、阴影和布面仍使用原画法，微信导出缓存随位移保持不变的局部几何。Web 单线程底层可能将设置的最大帧率转换成帧内等待。本轮保留 Godot 跳过无变化画面的能力，将帧内休眠设为零，由宿主统一控制何时调用引擎。 布面与字体缓存（当时脚本 `godot/export/wechat/power-export.mjs`，现已退休） · [Web 帧内等待](https://github.com/godotengine/godot/blob/ed1daf0bf001b61586d9930840f2f1394092c079/platform/web/os_web.cpp#L189-L193) · [OS 计算限帧等待](https://github.com/godotengine/godot/blob/ed1daf0bf001b61586d9930840f2f1394092c079/core/os/os.cpp#L671-L700) · [微信渲染帧率接口](https://github.com/wechat-miniprogram/minigame-api-typings/blob/master/types/wx/lib.wx.api.d.ts#L21097-L21103)

### 十关显存与保存

P01–P10 用关卡真源中的解法完成，完整播放起飞与返航，分别采样关卡就绪和返航稳定后的 `videoBytes`。单位为十进制 MB。上一份 iPhone 日志记录 P01–P05 船舱 102.3 → 113.7 MB，选关 88.0 → 95.7 MB，游玩 116 秒后浮层降至 30–40 fps。

| 关卡 | P0 局内 | 优化局内 | P0 返航 | 优化返航 |
| --- | ---: | ---: | ---: | ---: |
| P01 | 98.047 | 98.047 | 83.132 | 73.170 |
| P02 | 99.545 | 97.448 | 83.132 | 73.170 |
| P03 | 99.552 | 97.454 | 83.132 | 73.170 |
| P04 | 100.919 | 98.822 | 83.132 | 73.170 |
| P05 | 101.074 | 98.977 | 83.140 | 73.179 |
| P06 | 101.758 | 99.661 | 83.185 | 73.224 |
| P07 | 101.056 | 98.959 | 83.185 | 73.223 |
| P08 | 100.863 | 98.765 | 83.185 | 73.223 |
| P09 | 101.049 | 98.952 | 83.185 | 73.223 |
| P10 | 101.460 | 99.363 | 83.185 | 73.223 |

Chromium 基线返航纹理 70.242 MB，新版十次返航均为 **60.281 MB**。返航保留 51 个节点、0 个孤立节点，各关使用不同的布面和字形，局内资源量在 97.45–99.66 MB 之间波动。关卡字体图集随棋盘释放，选关图集随航线释放，大厅离场停用并释放动效。Chromium 基线未复现实体 iPhone 的 11.4 MB 涨幅，真机显存增长原因仍需同机确认。

普通移位、旋转和续局记录即时更新 Godot 内的文件，再以 300 ms 防抖合并同路径的微信持久化快照。通关、返航收据、离开关卡与 `wx.onHide` 同步落盘。磁盘失败保留已有正式文件，未写入的快照保留至下次触发落盘。仍用纯 JS Base64，正式文件以临时文件和重命名完成替换。 [持久化实现](../../godot/export/wechat/host/saves.js) · 游戏落盘策略（当时脚本 `godot/export/wechat/power-export.mjs`，现已退休）

### 真机复测包

诊断包每五秒最多一条 `perf_window`，同时记录带 GL 绘制的帧率、引擎回调、最长主线程帧、draw calls、顶点或索引、缓冲上传、空闲比例及显存计数。微信端如果暴露只读 GL 方法，相关字段输出 `null`。普通调试日志只记录音轨首次播放、生命周期和异常，无逐触点日志。设置 `WECHAT_QUIET_PREVIEW=1` 可构建无常规诊断输出、无 GL 采样的版本，入口通过微信 API 关闭调试浮层。 [聚合采样](../../godot/export/wechat/host/performance.js) · [微信调试开关](https://github.com/wechat-miniprogram/minigame-api-typings/blob/master/types/wx/lib.wx.api.d.ts#L21031-L21055)

| 构建 | 主包 | runtime | core | packing | signal | chart | bridge | convoy | 合计 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 诊断，字节 | 182,712 | 7,105,144 | 3,214,537 | 6,375,173 | 1,163,754 | 3,321,738 | 1,129,108 | 1,477,824 | 23,969,990 |
| 静默，字节 | 182,711 | 7,105,144 | 3,214,537 | 6,375,173 | 1,163,754 | 3,321,738 | 1,129,108 | 1,477,824 | 23,969,989 |

同一台 iPhone 建议保持相同屏幕亮度，连续玩 P01–P10。诊断包观察交互后的活跃 FPS、返航视频显存和后台恢复。静默包用于对照实际发热和拖拽手感。首次触碰到下一次原生刷新之间的具体延迟、iPhone 末段帧率、发热和微信驱动的显存变化均待实体复测。

### 五站渲染采样

下表列出同一尺寸下局内静思与持续操作的五秒窗口。船舱、星讯与星图由模拟微信触控送入引擎。立交和星港使用棋盘实际手势函数，立交的模拟微信触控未在试件中稳定抓到构件。星港只在轨迹跨格改变预览时绘制，所以手势期间引擎保持 60 次／秒，实际绘制约 2.2 次／秒。

| 站点 | 静思回调／绘制帧每秒 | 拖动回调／绘制帧每秒 | 拖动平均／最长 CPU ms | 拖动帧平均 draw calls／顶点或索引 | 拖动 bufferSubData／秒 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 船舱 | 8.38／0 | 60.00／60.00 | 2.42／22 | 95.46／31,150 | 60.00 |
| 星讯 | 8.36／8.36 | 60.00／60.00 | 3.35／5 | 220.23／45,532 | 60.00 |
| 星图 | 8.36／8.36 | 60.02／60.02 | 3.19／5 | 99.99／18,619 | 60.02 |
| 立交 | 8.36／8.36 | 60.01／60.01 | 5.26／11 | 297.45／77,870 | 120.02 |
| 星港 | 8.35／8.35 | 60.00／2.20 | 0.56／18 | 181.73／24,326 | 2.20 |

### 验证记录

- Node 宿主 **33/33**。验证首次触碰在同一 JS 事件中解除节流、下一个原生刷新放行，静思、交互尾窗和后台暂停恢复均可复现。GL 聚合每五秒最多上报一次。保存用例覆盖 300 ms 合并、立即检查点、磁盘失败保留旧档及恢复。 [宿主测试](../../godot/export/wechat/tests/host.test.cjs)
- Chromium 五站各过一关并返航，恢复 10 个微信镜像文件以及 P02 的旋转进度，未出现脚本错误或 `save_sync_failed`。额外验证同一事件内切后台立即提交待保存数据。十关测试通过。独立对照检查验证大厅真实 GL 调用降幅 ≥70%。Chromium 仍记录启动音效资源 UID 回退警告，能够按路径加载。 [五站回归](../../godot/export/wechat/tests/web-flow.cjs) · [十关测试](../../godot/export/wechat/tests/long_flow.gd) · [自动性能对照](../../godot/export/wechat/tests/power-compare.cjs)
- 静默包在 320×568 和 390×844 启动并进入船舱选关。模拟微信收到关闭调试请求，宿主常规日志及 GL 采样均为 0。检查了当前小屏选关和标准屏船舱中的布面、针脚与导航。立交 Chromium 实采仍可见个别缺字，真机表现待核对。 [小屏截图](/private/tmp/packabunchas-wechat-power.xV6rOb/quiet-logs/quiet-packing-route-320.png) · [船舱截图](/private/tmp/packabunchas-wechat-power.xV6rOb/acceptance/packing-board-430.png)
- macOS 原生 Godot **25/25** 和 `convoy_parity.mjs` 通过。原生场景、规则、运行资源及 `art/` 母版无差异。253 项资源在隔离副本重新同步，清单一致。
- 微信开发者工具 2.02.2609250 常规编译 **0 条错误、1 条警告**，模拟器大厅静置绘制约 **12.8 fps**，日志确认为五秒聚合。预览流程另外出现重复的 `WAGame.js` SDK `appServiceSDKScriptError`，工具报告上传完成且二维码正常显示。预览体积 **23,807 KB**，二维码留在开发者工具，有效至 **2026-11-28 12:54（北京时间）**。

[外部源码调取列表] 使用网页工具读取 `godotengine/godot` 固定版本的 `platform/web/os_web.cpp`、`core/os/os.cpp` 和 `platform/web/web_main.cpp`。本地策略见 [platform.gd:119](../../godot/export/wechat/source/platform.gd)。单线程 Web 入口调用 OS 的通用帧等待，构建中实测关闭重复限帧与缓存一起降低了拖拽平均帧耗时。 [External GitHub · OS Web #L189](https://github.com/godotengine/godot/blob/ed1daf0bf001b61586d9930840f2f1394092c079/platform/web/os_web.cpp#L189-L193) · [External GitHub · Web 帧入口 #L75](https://github.com/godotengine/godot/blob/ed1daf0bf001b61586d9930840f2f1394092c079/platform/web/web_main.cpp#L75-L99)

```cpp
OS::add_frame_delay(p_can_draw, p_wake_for_events);
```


## 2026-11-28 · iPhone 六项 P0 修复

微信开发者工具 2.02.2609250 已重编译，常规编译显示 **0 条错误、1 条警告**，模拟器 **3,128 ms** 进大厅。新版二维码已留在开发者工具，微信显示 **23,788 KB**，有效至 2026-11-28 12:16（北京时间）。每次生成预览期间工具额外记录 2 条 `WAGame.js:1 appServiceSDKScriptError: missing ) after argument list`。构建面板报告预览上传完成，二维码已显示。新版实体 iPhone 扫码结果待复测。

### 1. 存档

纯 JS Base64 解码并写入临时文件后原子重命名，微信宿主无需提供 Base64 API。保留同路径重开、确认备份与损坏恢复逻辑。测试移除了两项微信 Base64 API，覆盖 UTF-8、空字节、标准填充、坏编码、磁盘失败和重启。Chromium 重新创建引擎并仅回填模拟持久化文件，恢复 10 份文件、五站通关及 P02 旋转后的续玩记录，`save_sync_failed` 为 0。 [存档实现](../../godot/export/wechat/host/saves.js) · [宿主测试](../../godot/export/wechat/tests/host.test.cjs)

### 2. 首页船舱切件

四张对位切件保留原像素及无损 WebP。三个船舱固定切件为 803×506，站台补底为 599×389，自动对照了生产 PCK 内的纹理尺寸。320×568、390×844 和 430×932 实采检查了舱门遮挡、斜坡和两位伙伴，未见错位。恢复切件后，430×932 的大厅动效纹理增量为 **25.18 MB**。进入站点时卸载大厅动效，避免该增量叠加到站内。 [微信导入设置](../../godot/export/wechat/prepare.mjs)

### 3. 选关与局内过场

复用舷窗和暖金进度条。每次导航先呈现目的地，再开始分包挂载或同步资源装载。目标画面提交一帧后才淡出上层舷窗。Chromium 注入 450 ms 的分包等待，五站选关、五站首关、P02 共 11 次切换均记录到遮罩先绘制、目标帧仍受覆盖。 [过场组件](../../godot/export/wechat/source/transition.gd) · 导出接入（当时脚本 `godot/export/wechat/travel-export.mjs`，现已退休）

### 4. 顶部胶囊对齐

选关和五站局内 10 个页面的返回、设置图标中心均为微信胶囊中心 **76 逻辑 px**，自动检查误差小于 0.05 px。图标位置与触区分别计算。44×44 触区遇到状态栏下缘时仅向下调整触区，图标保持在中心轴。选关标题同轴居中，过场复用同一坐标函数。小屏模拟胶囊中心为 40 px。 胶囊轴与触区（当时脚本 `godot/export/wechat/travel-export.mjs`，现已退休） · [布局回归](../../godot/export/wechat/tests/qa_flow.gd)

### 5. 船舱旋转与纹理占用

构建时按正式布面算法烘焙 146 个形状、朝向与色组变体，保留绒面、亮暗、轮廓与线迹。纤维细线改在生成纹理时栅格合成，端上打开关卡时预读该关四个朝向。脸、针脚、互动动画与判定用原有逻辑。大背景在微信副本中缩小，起飞天空推迟到演出使用时加载。返回选关即释放棋盘资源，离站时释放选关。 [烘焙实现](../../godot/export/wechat/packing-export.mjs)

| Chromium 430×932，DPR 3 | 初版 | P0 修复版 |
| --- | ---: | ---: |
| P01 `videoBytes` | 148,543,684 | 98,080,244 |
| P02 `videoBytes` | — | 99,578,538 |
| 返航至选关 `videoBytes` | — | 83,124,831–83,143,791 |
| P01／P02 引擎处理帧率 | — | 60.3／60.2 fps |
| P02 连续四次旋转处理耗时 | — | 5、5、4、4 ms |
| P02 旋转到提交绘制一帧 | — | 8、8、7、7 ms |
| P02 完全静止时全盘重绘 | — | 0 次／秒 |

旋转样本使用正常按钮逻辑与模拟文件写入。旧 iPhone 的 16.9–22.7 fps、169.3 MB 是实体微信校验基线，新包 iPhone 实际帧率、显存与发热量仍需同机确认。

### 6. 渲染与功耗

生产包关闭所有 `touch_*` 控制台和诊断缓存写入，480 次移动全部送达引擎，触控相关日志为 0。微信导出限制活动帧率为 60，开启 Godot 的低处理器使用模式，船舱静止时停止常驻整盘环境重绘，选关与立交、星港环境绘制限为 15 Hz。操作反馈和演出继续逐帧运行。隐藏棋盘关闭自身处理，离开大厅停止并释放大厅动效。 [触控日志回归](../../godot/export/wechat-smoke/host/tests/bridge.test.cjs) · [低处理器使用模式](https://docs.godotengine.org/en/stable/classes/class_os.html#class-os-property-low-processor-usage-mode)

### 本次验证与包体

- Node 宿主 **30/30**，macOS 原生 Godot **25/25**。Chromium 五站各完成一关并返航，另验证 P02 连转四次和重启续玩。430×932 无脚本错误，320×568 与 390×844 使用生产包通过大厅和选关检查。
- 只改变微信导出副本。正式 Godot 场景、规则、运行资产和 `art/` 母版复核无差异。再次在隔离目录生成 253 项资源，清单与主树一致。初版数据留在下文作历史对照。
- 实采保存在本机临时目录。 [首页船舱局部](/private/tmp/packabunchas-wechat-p0.1C2m7M/home-packing-detail.png) · [选关胶囊对齐](/private/tmp/packabunchas-wechat-p0.1C2m7M/packing-route-390-view.png) · [局内胶囊对齐](/private/tmp/packabunchas-wechat-p0.1C2m7M/packing-board-430-view.png) · [舷窗过场](/private/tmp/packabunchas-wechat-p0.1C2m7M/transition-430-view.png)

| 包 | 字节数 |
| --- | ---: |
| 主包 | 174,721 |
| runtime | 7,104,986 |
| core | 3,211,797 |
| pack-packing | 6,374,197 |
| pack-signal | 1,163,594 |
| pack-chart | 3,321,642 |
| pack-bridge | 1,128,996 |
| pack-convoy | 1,477,744 |
| **合计** | **23,957,677** |

## 阶段 1B 首版构建与包体

生产入口为 `godot/export/wechat/build.mjs`。构建器先在临时目录建立导出副本，应用 Web、纹理和音频设置，再从正式 `boot.tscn` 导出。五站规则、正式 Godot 资源和 `art/` 母版在原目录保留。微信工程使用本地分包，可在无业务服务器的情况下加载五站。 [生产构建脚本](../../godot/export/wechat/build.mjs) · [临时导出准备](../../godot/export/wechat/prepare.mjs)

| 包 | 内容 | 包字节数 | 其中 PCK 字节数 |
| --- | --- | ---: | ---: |
| 主包 | 宿主、舷窗 JPEG、进度 Shader 和分包调度 | 173,172 | — |
| runtime | WASM.br、JS 胶水、版权与 WASM 探针 | 7,104,986 | — |
| core | Loading、暖光大厅、设置、共用字体与路由 | 2,875,001 | 2,647,152 |
| pack-packing | 船舱拼装 P01–P60 | 2,764,893 | 2,733,784 |
| pack-signal | 星讯编织 S01 | 1,163,498 | 1,152,324 |
| pack-chart | 拼合星图 J01／J03／J04／J07／J21 | 3,321,642 | 3,304,708 |
| pack-bridge | 陨石立交 B01–B04 | 1,128,788 | 1,107,264 |
| pack-convoy | 星港编队 C01–C24 | 1,477,520 | 1,456,176 |
| **总包** | 本地八包 | **20,009,500** | — |

本地统计包含宿主音频副本，单位为十进制字节。主包低于 300 KB，核心低于 3.5 MB，全包低于 30 MB。runtime 内 `game.wasm.br` 为 6,750,542 bytes。实际微信预览包体仍由开发者工具返回。 [阶段 1A 的兼容模板与 SHA-256](wechat-godot-smoke-report.md)

## 四项启动优化

| 指标 | 阶段 1A 基线 | 阶段 1B 证据 |
| --- | --- | --- |
| ETC2 包 | 独立分包 8,698,406 bytes。iPhone 微信实测不可用 | 分包清单只有 WebP 产物 |
| 大厅动效读取 | iPhone 1,041 ms | Chromium 430×932 两次 46、46 ms |
| 大厅动效纹理增量 | 用户给出的 iPhone 基线 57.7 MB | Chromium 16,685,420 bytes，37,578,540 → 54,263,960 |
| 舱壁二次读取 | iPhone 402 ms | PCK 无 `surround.png`，Godot 过渡使用主包同源的 118,069 bytes JPEG |
| 首屏、进大厅 | iPhone 34–47 ms、4.98 s 缓存冷启 | Chromium 两次 32／9 ms 出舷窗，593／334 ms 到 Godot Loading，1,658／1,435 ms 到大厅 |
| 音频解锁 | 设置或站点触控 | 全屏首次触控，音乐约 200 ms 淡入，按偏好及前后台状态暂停和恢复 |

动效遮罩和云雾走无损 WebP，半分辨率上限用于云雾、柔焦和局部补底，水面与暖灯平滑反射罩的长边上限为 640 px。百分比共用一份 Shader，字距由设计坐标 20 减至 16。表中 1A 与 1B 来自不同宿主，1B 启动、纹理与物理设备内存均待真机复测。 [贴图导入和 Loading 处理](../../godot/export/wechat/prepare.mjs) · [宿主音频](../../godot/export/wechat/host/audio.js)

## 五站、存档和宿主回归

- 真实 WebGL2 使用正式场景。独立 QA 构建逐站打开选关与说明，用现有规则接口完成 P01、S01、J01、B01、C01，再通过正式返航逻辑返回大厅。布局入口读取微信逻辑像素窗口和胶囊矩形，站点共用安全区。在生产包中，QA 脚本不参与导出。
- 微信的进度文件落在 `wx.env.USER_DATA_PATH/packabunchas-godot`，引擎进入前注入 `/userfs/packabunchas`。偏好、航程、五站主档、`.confirmed` 和 `.recovery` 原样回填。WebGL2 重启试验恢复 10 份文件，五站各恢复 1 个已确认通关，待处理回执均为 0。
- BGM 和五站短音效在微信导出副本中分别编码为 48 kbps、40 kbps 的 32 kHz 单声道 MP3。微信宿主通过 InnerAudioContext 播放 BGM，短音效复用最多六个空闲音效实例。Chromium 微信接口替身记录五站均发出播放请求。真机外放、后台恢复和每站庆典声音需要逐站试听。
- `WechatAdBridge` 沿用完成、取消、失败和超时四态 Mock。CDN 配置由构建器把 URL 与同版 PCK 的大小和 SHA-256 写入清单。远程下载使用 `wx.downloadFile`，校验通过后按哈希落盘。现行预览走本地包。 [分包调度](../../godot/export/wechat/host/station-packs.js) · [存档桥](../../godot/export/wechat/host/saves.js) · [WebGL2 回归](../../godot/export/wechat/tests/web-flow.cjs)

### 纹理回收

以 430×932 Chromium、DPR 3 的两秒采样为准。表中只统计 Godot 的 `RENDER_TEXTURE_MEM_USED`。五站 PCK 目录会保持挂载，已下载 PCK 仍在 MEMFS 供重进使用。

| 顺序 | 首次分包挂载 ms | 局内 FPS | 局内纹理 bytes | 回大厅纹理 bytes |
| --- | ---: | ---: | ---: | ---: |
| 船舱拼装 | 37 | 60.4 | 135,778,956 | 70,682,052 |
| 星讯编织 | 38 | 60.1 | 113,841,185 | 80,257,048 |
| 拼合星图 | 37 | 60.3 | 128,165,524 | 80,956,098 |
| 陨石立交 | 38 | 60.0 | 166,315,973 | 80,781,336 |
| 星港编队 | 39 | 60.3 | 166,317,817 | 80,985,848 |

第一次返航后的纹理占用，由初版 135,205,422 bytes 降至 70,682,052 bytes，减少 **64,523,370 bytes**。导出副本将船舱大型纹理由 GDScript 的常量引用改为随场景加载，离站时同时清掉材质纹理缓存。回大厅后检查各站目录的 Godot 资源缓存，未发现解码估算超过 2 MB 的站点贴图。第三至第五次返航维持在 80.8–81.0 MB；设备进程峰值需真机复测。分包挂载表包含宿主替身的 35 ms 固定等待，网络下载耗时需另测。 [导出副本的船舱缓存释放](../../godot/export/wechat/prepare.mjs)

### 本机验证结果

- Node 宿主回归 27／27。覆盖首触与前后台静音、音效池、四态 Mock、CDN 校验失败重试及原子存档。
- Chromium 430×932 五站各一关、返航、重启恢复通过。用户档写入错误与脚本异常均为 0。测试用已签收解法驱动正式流程，手势精度留给真机验收。另用生产包完成 320×568 的大厅和船舱选关触控。查看两档运行截图，站牌、顶部设置以及大厅暖灯和水面保留可辨，真机色带及胶囊重叠待复测。
- macOS 以原生 Godot 4.7.2 运行 25／25 项现有测试。工具输出有沙箱系统证书读取和部分既有测试退出资源诊断，实际判定全部通过。星港 Node ↔ Godot 对照另通过 56 个夹具、322 个帧。
- 在隔离目录运行资源同步，得到 253 项，清单与仓库完全一致。
- 微信开发者工具 2.02.2609250 已打开 `packabunchas-wechat-production`。iPhone 12/13 Pro Max 模拟器已显示五站大厅，`godot_scene_ready` 为 3,378 ms。DevTools 当时显示 0 条错误、1 条警告。真机二维码待确认。

## 复现

准备阶段 1A 验过的官方 Web 单线程模板和固定 SHA-256 的 r2 ZIP，安装 Node、Godot 4.7.2、`unzip` 和 `ffmpeg`。使用项目已授权的 AppID 构建本地预览。

```sh
WECHAT_GAME_DIR=wechat node godot/export/wechat/build.mjs "$WEB_TEMPLATE" "$WECHAT_R2_TEMPLATE"
TEST_PACKAGE="$PWD/godot/export/wechat/generated/wechat" \
  node --test godot/export/wechat-smoke/host/tests/*.test.cjs godot/export/wechat/tests/host.test.cjs
WECHAT_QA_FLOW=1 WECHAT_BUILD_OUT=/private/tmp/wechat-stage1b-qa \
  node godot/export/wechat/build.mjs "$WEB_TEMPLATE" "$WECHAT_R2_TEMPLATE"
TEST_PACKAGE=/private/tmp/wechat-stage1b-qa/project QA=1 \
  node godot/export/wechat/tests/web-flow.cjs
```

浏览器脚本默认使用本机安装的 Playwright Chromium，也可通过 `CHROMIUM_BIN` 指定 Chrome。证据路径由 `TEST_EVIDENCE` 设置。指定 `PACKING_PERF=1` 使用同一 QA 包走 P06／P10 的拖动、旋转和返航采样。上述生产构建的微信导入目录为 `godot/export/wechat/generated/wechat/`。`WECHAT_CDN_MANIFEST` 可指向以站点 ID 为键、HTTPS URL 为值的 JSON。构建时另外写出 CDN 对应的原始 PCK，微信后台下载域名配置由实际上线环境提供。

## 真机验收清单

- [x] 开发者工具编译并进入五站大厅。
- [x] 生成当前真机预览二维码。
- [ ] 扫码验证 `73abe9af5ed5` 的 iPhone 真机表现。
- [ ] iPhone 与 Android 分别记录舷窗首帧、首次下载进厅、缓存冷启进厅时间与大厅 FPS。
- [ ] 五站各完成首关，使用共用设置和玩法说明。核对刘海、胶囊与底部手势区避让。
- [ ] 在大厅空白区域首次触碰，听音乐淡入。在五站各听一次操作和成功演出的短音效。切后台时静音，回前台恢复，音乐关闭时保持静音。
- [ ] 测一次半途续局、一次通关返航、一次杀进程重开。检查 `save_file_committed` / `save_files_restored` 及对应存档。
- [ ] 连切三站以上。保留 `station_pack_mounted`、`station_fps`、`scene_render_memory` 及 iOS 微信 `MemoryUsed` 峰值。
- [ ] 核对舷窗百分比接管、大厅暖灯和柔焦过渡，检查缩小遮罩后是否有锯齿、色带或黑边。

## 实现依据

[外部源码调取列表] `godotengine/godot` 的 `platform/web/os_web.cpp` 与 `core/io/file_access_pack.cpp`，使用 `web.run find` 读取 4.7.2 固定版本。 `OS_Web::get_user_data_dir` 从 `/userfs` 拼接项目目录，WebGL2 实际记录路径为 `/userfs/packabunchas`。 [External GitHub · platform/web/os_web.cpp#L1139](https://github.com/godotengine/godot/blob/4.7.2-stable/platform/web/os_web.cpp#L1139-L1144)

```cpp
String userfs = "/userfs";
return userfs.path_join(p_user_dir).replace_char('\\', '/');
```

PCK 读取规范使用官方 v4 头与索引。构建脚本重组文件目录并保留原入口内容，逐项比对原始 MD5。挂载使用 `ProjectSettings.load_resource_pack(path, false)`，在打开选关前执行。 [External GitHub · core/io/file_access_pack.cpp#L283](https://github.com/godotengine/godot/blob/4.7.2-stable/core/io/file_access_pack.cpp#L283) · [Local · 分包重组](../../godot/export/wechat/split-pck.mjs) · [Local · 存档和挂载适配](../../godot/export/wechat/source/platform.gd)

```cpp
uint64_t dir_offset = f->get_64() + pck_start_pos;
```
