# 同一台 iPhone 的冷启动、拖动与起飞复测

## 两份真机日志

上次采样为 `vconsole_1796438857085.log`，构建 `94d467bdad1f`。本次为 `vconsole_1796442186364.log`，构建 `0e282ed66dd1`。两次均为 iOS 27.2.1、微信 8.0.80、基础库 3.18.2，各一次启动。毫秒数按同名事件比较。

| 观察位置 | 上次 | 本次 | 比较范围 |
|---|---:|---:|---|
| 启动到第一张启动图 | 33 ms | 34 ms | 启动画布可见 |
| Godot 主入口 | 5,138 ms | 5,134 ms | 其中 30 次同步查询图形程序链接结果分别花费 2,035、2,037 ms |
| 启动到可操作大厅 | 8,214 ms | 7,932 ms | 两次整段启动的实测 |
| 大厅点击船舱到航线首绘 | 2,844 ms | 2,507 ms | 同一入口 |
| 首次选关到可操作棋盘 | P09，2,443 ms | P11，2,676 ms | 首关不同。此次 P11 有 757 ms 用在棋盘场景读取 |
| P11 活动窗口的每绘制帧调用数 | 105.9 | 67.0 | 各窗口平均值的中位数，15 个与 5 个完整窗口 |
| 上述 P11 窗口的最长活动帧间隔 | 208 ms | 160 ms | 窗口同时包含移动、提示或落子，手势和游玩时长各异 |
| 起飞交接到下一关首绘 | P09→P11 两次，471、669 ms | P11→P18 七次，612–866 ms，中位 658 ms | 各次均保留起飞画面，未出现 loading 页 |

旧日志第 42、46、54–70、102–105、124–146 行，新日志第 44、48、56–79、82–99、119–121、131–133、148–150、163–165、172–175、190–195 行。两次都能看到静止窗口实际绘制 0 帧。新日志其他关卡仍有 207 ms 的活动帧间隔。17 对相邻的提示存档事件多数挨得很近，两次事件的间距含指引首帧、调度和其他工作，旧字段不足以归因一次具体拖动或一次同步写盘。

## 本轮优化与复测方法

- **冷启动。** 微信目标引擎按首次绘制需要编译图形程序。驱动仍返回真实链接结果，成功结果由 Godot 缓存。只换引擎、保持相同游戏包、宿主和大厅操作，本机 WebGL 的主入口同步链接检查从 25 次减至 12 次，到大厅动效时累计链接程序从 33 个减至 20 个。两组实际参与绘制的不同程序均为 15 个。预览在引擎主入口返回后也记录耗时达到 17 ms 的链接，可在同机复测时检查成本转移。[本地引擎源码补丁](../../../../godot/export/wechat/engine/web-gles3.cpp.patch) · [本地宿主测量](../../../../godot/export/wechat-smoke/host/runtime-adapter.js#L221)
- **拖动和提示。** 新预览按每次真实拖动记录一条 `packing_interaction_perf`，包含活动帧间隔、活动回调耗时和取消原因。首次提示授权和显示各自保存；当前内容与已验证字节完全一致时复用解析结果。隔离存档预置八个已完成关卡，原生 P09 重放 12 轮三次提示，授权、首次显示、应用动作的中位数分别从 2.053、1.863、1.462 ms 降到 1.397、1.200、1.163 ms。微信宿主另记写盘耗时，可与 `packing_hint_checkpoint` 对照。320 宽真实触摸回放验证了伙伴移动、取消恢复和三次提示用完后的重载。[本地读档逻辑](../../../../godot/scenes/packing/packing_attempt.gd#L266) · [本地拖动采样](../../../../godot/export/wechat/host/performance.js#L122)
- **起飞续关。** 手机上的七次交接中，姿态图集准备这段墙钟时间为 435–665 ms，包含解码及让帧；其中最慢的单步为 40–55 ms。新预览在玩家停手 600 ms 后，每 200 ms 最多解码下一关的一张图集。触摸、指引动画、翻页、后台等状态会阻止开始下一张。预备纹理封顶 12 MiB，快速完成时在交接中补齐，首绘已备齐全部伙伴。原生 29 次交接要当场解码的图集从 356 张降到 13 张（充分空闲），实测预备纹理峰值 12,538,432 B。已经开始的单张同步解码仍可能与下一次触摸相遇。[本地调度条件](../../../../godot/scenes/packing/packing_board.gd#L2894) · [本地图集缓存](../../../../godot/scenes/packing/packing_board_art.gd#L64)

产品仍由玩家完成拖动、转向和放置，测试版每关三次免费提示可用到收尾。落子、恢复及起飞按实际存档结果推进，继承自主解题和安全试错要求。图集提前解码属于运行优化。

## 可扫码的构建与本机验收

本轮普通预览构建为 `50e88d4e9d4b`。本机 WebGL 430 宽、相同关卡和操作，每关在棋盘上停留 5.8 秒。表内是起飞交接开始到完整下一关首绘的墙钟毫秒数。

| 测试构建 | 11→12 | 12→13 | 13→14 | 14→15 | 15→16 | 16→17 | 17→18 | 中位数 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 此次手机日志所用代码 | 319 | 246 | 364 | 360 | 196 | 257 | 132 | 257 |
| 新的真机预览代码 | 8 | 8 | 8 | 13 | 8 | 11 | 8 | 8 |

- 最终包的 P09 真实宿主触摸回放另测拖动。320 宽，关闭自动截图，整次约 6.2 秒的拖动平均绘制 59.1 FPS，最长活动帧间隔 23 ms，超过 50 ms 为 0 次。启用自动截图的另一次回放整段最慢达 184 ms，中间 5.6 秒的拖动仍是 23 ms；两次引擎回调本身最长均为 3 ms。两轮均核对取消后伙伴回到原位，重新读档后已使用的三次提示计数正确。
- 320、390 宽各走完 P01–P30。两档各 29 次关间交接均在完整棋盘画出后解锁，涵盖快速解题、跳过起飞、减动效、暂停、拒写后重试及 P30 返回航线。宿主和导出规则 52 项通过。QA 包与交付包的 7 个 PCK、69 个游戏脚本及微信引擎对照通过。独立运行交付包，模拟点选大厅船舱成功绘出航线。
- 五站首关、回大厅与重启读档通过。回归时还修正了一处跨分包缺图，星图签收使用的三张信封图移入共享包，约 58 KB；此前先玩星图会读不到它们。没有新增图片副本。大厅流星的极短尾迹改用四边形绘制，固定时间的两档六组对照中，旧版每档产生两次三角化错误，新版为零，单像素通道差异最多 1/255。[分包归属](../../../../godot/export/wechat/ownership.mjs#L18) · [大厅流星](../../../../godot/scenes/home/home_sky.gd#L244)
- 两份字体子集沿用上一真机预览的已验证输入，覆盖所需 1,158 个字形。导入和导出成功；隔离环境报告系统证书查询、用户编辑器偏好写入失败。五站回放保留 Chromium 的四条启动帧缓冲读回警告及预设拒写提示。微信开发者工具生成 27,312 KB 的开发预览。上传期间出现两条 WAGame.js 的 appServiceSDKScriptError，普通编译重进大厅显示零错误、一条警告。

本轮尚未收到构建 `50e88d4e9d4b` 的实体 iPhone 日志。可在同一台设备冷启、进入船舱、拖动数秒、连续过两关，再以 `engine_main_returned`、`engine_late_link_wait`、`packing_interaction_perf` 和 `packing_next_painted` 对照本次基线。

## 引擎源码依据

[外部源码调取列表]

| 来源 | 路径 | 调取方式 |
|---|---|---|
| godotengine/godot，4.7.2-stable，ed1daf0 | drivers/gles3/shader_gles3.cpp、shader_gles3.h；另核对同目录 effects/cubemap_filter.cpp、rasterizer_canvas_gles3.cpp | GitHub 文件接口、git clone，在固定提交中读取并用同版本工具链构建 |
| AnranS/godot_for_minigame，v0.3.3 | scripts/build_wasm_template.sh | GitHub 文件接口，核对微信 r2 模板构建参数 |

[External GitHub] godotengine/godot/drivers/gles3/shader_gles3.cpp 第 713 行在初始化循环中调用 `_compile_specialization(spec, i, p_version, specialization_default_mask);`。shader_gles3.h 第 202 行为首次实际绑定的分支，编译完成后立即登记该变体。微信导出采用后者。[初始化循环](https://github.com/godotengine/godot/blob/ed1daf0bf001b61586d9930840f2f1394092c079/drivers/gles3/shader_gles3.cpp#L703) · [绑定与缓存](https://github.com/godotengine/godot/blob/ed1daf0bf001b61586d9930840f2f1394092c079/drivers/gles3/shader_gles3.h#L193)

```cpp
_compile_specialization(s, p_variant, version, p_specialization);
version->variants[p_variant].insert(p_specialization, s);
```

[External GitHub] AnranS/godot_for_minigame/scripts/build_wasm_template.sh 的构建脚本将 longjmp 配置为 `SUPPORT_LONGJMP='emscripten'`。[微信模板源码](https://github.com/AnranS/godot_for_minigame/blob/v0.3.3/scripts/build_wasm_template.sh#L129)

[Local] 使用 Emscripten 4.0.3 和 SCons 4.9.1 重建，原 JS 工厂逐字节一致。导出时从固定的 r2 模板还原已校验的 WASM。空缓存和命中缓存都产生同一份 6,746,945 B 的 Brotli 压缩引擎。[本地构建说明](../../../../godot/export/wechat/engine/README.md) · [本地校验与还原](../../../../godot/export/wechat/engine/prepare-runtime.mjs#L12)
