# Godot 4.7.2 微信小游戏冒烟报告

**CONDITIONAL GO（同提交兼容引擎已跑通 iPhone 启动和大厅）** · 2026-11-27

iPhone 微信已用兼容 WASM、真实 WXWebAssembly 和主画布 WebGL2 进入暖光大厅，船舱热区显示「入口测试通过」。iOS 27.2.1、微信 8.0.80 的冷启优化版实测为 **34 ms 出舷窗、6.807 秒进大厅、57.3 fps**，日志中 mbedTLS 报错 0 条。双纹理预览的 iPhone/Android 冷启、全进程内存峰值、真机音频与持久化待本轮复测。 [构建、导入和重跑说明](../../godot/export/wechat-smoke/README.md) · [路线图硬门禁](../game-design/product/wechat-launch-roadmap.md#21-单一客户端原则与技术硬门禁)

## 2026-11-28 进度条、双纹理分包与大厅懒加载

### 1. 进度条与百分比

原版金色填充的设计矩形为 `179,1211,362,18`。在 480×1104 的旧 JPEG 上，铜槽中轴的暗色像素从 y=806 延伸至 y=820；按 720×1656 设计坐标换算，填充调整为 `176,1208,368,24`，与圆角暗槽共用遮罩。暖象牙色数字与百分号来自现行中文字库的 11 枚字形，和原图共存于 **118,069 bytes** 的启动 JPEG。每次绘制使用真实分包和引擎阶段进度。

宿主和 Godot 使用同一片段着色器与同一整数画布矩形。启动、轻量 Godot 首帧到完整 Loading 保留同一套铜槽局部。抵港时与原 Loading 一起淡出。以 72% 捕获两个实际 WebGL 背缓冲，430×932 的金条中线边界为 x=52–368、顶缘 y=25，320×568 为 x=38–272、顶缘 y=18，均为裁切内坐标，交接前后相同。实际看图确认顶边暗缝消除，边缘像素的颜色存在细微采样差别。 [共享 Shader](../../godot/export/wechat-smoke/host/progress-shader.js) · [Godot 交接](../../godot/export/wechat-smoke/source/smoke.gd)

### 2. ETC2 能力、包体与实测

主画布查询 `WEBGL_compressed_texture_etc` 和支持的格式枚举，再分别上传 4×4 RGB、RGBA 测试块，两次必须返回 `NO_ERROR`。可用时加载 ETC2 分包，能力未通过或 ETC2 分包下载失败时加载 WebP。DevTools 和 Chromium 的 ETC2 路径实际记录 Godot 上传 **1 张 RGB + 7 张 RGBA** 压缩纹理。Chromium 模拟禁用该能力后只请求 WASM 分包和 WebP 分包，完成五站、设置与持久化回归。实体 iPhone 和 Android 的能力以新日志 `etc2_capability` 与 `engine_etc2_uploads` 记录为准。 [探针和分包选择](../../godot/export/wechat-smoke/host/bootstrap.js) · [Khronos ETC2 规范](https://registry.khronos.org/webgl/extensions/WEBGL_compressed_texture_etc/)

| 项目，同机 430×932 Chromium | WebP | ETC2 |
| --- | ---: | ---: |
| PCK 原始 bytes | 4,278,108 | 8,698,392 |
| PCK Brotli q11 bytes | 4,191,282 | 4,102,435 |
| PCK Gzip -9 bytes | 4,197,621 | 4,284,878 |
| dock / surround 读取 ms | 36 / 21 | 1 / 1 |
| home_motion 分片实际读入 ms，20 张预热 | 74 | 54 |
| 首个可交互大厅 textureBytes | 36,963,285 | 29,898,015 |
| 动效挂载完成、设置尚未打开的 textureBytes | 94,658,977 | 77,513,383 |

同一加载阶段的动效显存差 **17,145,594 bytes（18.1%）**。原真机的 **97,598,259 bytes** 含当时同步加载的设置，另列留作真机历史基线。ETC2 源包括 dock、surround 和六张大厅动效图。水面遮罩、暖灯反射、天幕柔边和 UI 保持原无损或 WebP 导入，细节比较保留这几处透明渐变。已查看 430×932 与 320×568 的舷窗和整厅，以及 430×932 的桥灯、船舱遮挡和水纹局部。对照中未见新黑边、显著灯光色带或文字损失。

主包 **167,755 bytes**，WASM 及共用分包 **7,256,457 bytes**，WebP 分包 **4,278,122 bytes**，ETC2 分包 **8,698,406 bytes**，预览工程合计 **20,400,740 bytes**。一次正常启动只请求共用分包和选中的纹理分包。ETC2 路径的原始分包字节更大，Brotli/Gzip 体积是本地分析数据，微信实际传输、缓存与真机 CPU 收益待分别采样。 [隔离导入配置](../../godot/export/wechat-smoke/prepare-project.mjs)

### 3. 大厅先可点，动效与设置后加载

导出器仅在临时工程的 `home.tscn` 解除对 `home_motion.tscn` 的静态依赖。背景、正式五站热区和设置按钮在首个大厅帧即可操作。之后按约 5 ms 已用预算分帧读动效贴图，页面在后台或弹窗打开期间暂停预热。设置及入口探针共用弹窗第一次使用时才装载，关闭后复用实例。

| 事件 | 上轮 iPhone WebP | 本轮 DevTools ETC2 |
| --- | ---: | ---: |
| 首个宿主舷窗 | 34 ms | 34.8 ms |
| Godot 首帧 | 3,699 ms | 1,871.1 ms |
| dock / surround 实际读入 | 406 / 438 ms | 1 / 0 ms |
| 五站可交互大厅 | **6,807 ms** | **2,462 ms** |
| 动效读入与挂载 | 1,166 ms 读入，发生在大厅前 | 95.2 ms 分片读入，2,745.1 ms 挂载 |
| 设置 | 大厅前同步读入 249 ms | 首次点击或站点探针按需读入 |
| 纹理显存计数 | 97,598,259 bytes | 可交互 25,690,367 bytes，动效挂载后 73,305,735 bytes |

两列来自不同宿主。Chromium 先于动效等待期间点开过设置和站点探针，关闭后动效续载。独立 Godot 测试覆盖五个入口在设置与动效尚未挂载时的点击、暂停和偏好恢复。iPhone 的 **4.5–5 秒**目标待同设备复测。 [大厅延后加载](../../godot/export/wechat-smoke/source/smoke.gd)

### 4. callMain 与内置 Shader

当前兼容 r2 构建元数据写作 `2d_full`，发布构建命令保留 3D，打包 WASM 中可定位 `DirectionalLight3D`、`MeshInstance3D` 和 `SceneShaderGLES3` 的类名字符串。Godot 的 GLES3 启动会构造 Canvas 和 Scene 渲染器、拷贝及后处理组件。项目已选 Compatibility。项目设置控制阴影或后处理功能的使用，裁掉启动期引擎组件需要重新编译 Web 模板。本轮保留已真机验证的 WASM，本机缺 `emcc` 和 `scons`，裁剪模板与性能收益待验证。GL 日志新增参数计数，将 `LINK_STATUS` 等状态查询分开调查。 [r2 对应构建命令](https://github.com/AnranS/godot_for_minigame/blob/v0.3.3/scripts/build_wasm_template.sh#L118) · [GLES3 启动构造](https://github.com/godotengine/godot/blob/4.7.2-stable/drivers/gles3/rasterizer_gles3.cpp#L341) · [GL 查询](https://github.com/godotengine/godot/blob/4.7.2-stable/drivers/gles3/shader_gles3.cpp#L396)

| 项目 autoload 前 | 上轮 iPhone | 上轮 DevTools | 本轮 DevTools |
| --- | ---: | ---: | ---: |
| compileShader 次数 / ms | 40 / 1 | 40 / 0 | 40 / 0 |
| linkProgram 次数 | 20 | 20 | 20 |
| getProgramParameter 次数 / ms | 38 / 2,117 | 38 / 39.3 | 38 / 4.4 |

本轮模拟器有 19 次 `LINK_STATUS` 和 19 次 `ACTIVE_UNIFORMS`。到 `callMain()` 返回时，编译次数由上轮模拟器的 44 降为 42，变化发生在项目首帧阶段。内置启动程序数保持 20。驱动等待随设备与缓存变化，下一轮须以 iPhone 与 Android 的同口径数据确认。

### 预览与验收

22 项 Node 宿主测试、r2 WASM 缺浏览器字段回归、隔离 Godot 冒烟与两档 WebGL2 实际画面通过。DevTools 常规编译显示 0 条错误，生成预览时工具控制台显示 2 条错误。预览工具显示 **20,314 KB**，二维码有效至 **2026-11-28 08:58**。本轮范围为独立冒烟工程和报告，正式五站逻辑、视觉母版和原存档保持原样。

iPhone 和 Android 复扫各保留 `host_startup_painted`、`godot_scene_ready`、`engine_project_entered`、`etc2_capability`、`texture_pack_selected`、`engine_etc2_uploads`、`scene_render_memory`，并记录音频外放、后台恢复、杀进程重进后的设置及稳态 FPS。

## iPhone 冷启与内存定向优化

| 包体，bytes | 优化前兼容包 | 优化后兼容包 |
| --- | ---: | ---: |
| 主包 | 36,468 | 158,563 |
| 分包 | 22,847,197 | 11,526,857 |
| 合计 | 22,883,665 | 11,685,420 |
| PCK 原始 | 15,590,740 | 4,270,400 |
| PCK Brotli q11 | 15,489,559 | 4,185,366 |
| PCK Gzip -9 | 15,477,270 | 4,191,199 |
| 协议内 WASM.br | 6,750,542 | 6,750,542 |

PCK 缩小 **72.6%**。主包首屏 JPEG 为 **115,524 bytes**。兼容 WASM.br 继续使用 SHA-256 `7f104d0523907ed3e6bd63c434cc6e2c73776677bd2e1e07c8d1102ee513fd78`。Godot 冒烟构建在独立导出目录应用导入参数，正式五站逻辑和 `art/` 母版沿用原件。 [导出和图像配置](../../godot/export/wechat-smoke/prepare-project.mjs)

### 1. callMain 分段取证

旧 iPhone 日志在 JS 入口后 **3,623 ms** 进入 `call_main`，**3,912 ms** 取得主 WebGL2 上下文，**8,374 ms** 接上 GDScript 桥，**10,045 ms** 返回 `callMain()`。中间 **4,462 ms** 同时包含引擎及项目启动、资源加载和场景进入，旧版缺少内部打点。

本机对旧 PCK 的临时诊断副本用实际 r2 WASM 拆开原本隐式读取的舱壁和字体，得到下表。预览版增加引擎项目进入、空壳进入、空壳 `_ready()`、首帧和 `callMain()` 返回的独立时间。Shader 调用由 JS 包装原生 GL 方法，覆盖同步调用及状态查询。状态查询可以包含驱动等待，GPU 后台工作和其他引擎任务计入对应区间的剩余时间。 [轻量 autoload 打点](../../godot/export/wechat-smoke/source/startup_profile.gd) · [WASM 与 GL 打点](../../godot/export/wechat-smoke/host/runtime-adapter.js)

| 同机 Chromium 430×932，ms | 旧版诊断副本 | 新版 WebP |
| --- | ---: | ---: |
| `callMain()` 到项目 autoload | 296 | 291 |
| GL 上下文到项目 autoload | 226 | 222 |
| 上一区间内统计到的 Shader / Program 同步调用 | 57 | 59 |
| autoload 到场景 `_enter_tree()` | 196 | 27 |
| 舱壁 / 字体资源首次读取 | 110 / 8 | 21 / 1，排到首帧后 |
| `callMain()` 经过的总时间 | 742 | 367 |

旧版 autoload 到场景入口的样本仍有 78 ms 包含场景解析、实例化和其他依赖。原 iPhone 的 4,462 ms 各部分占比须在新日志中重新采样，尤其是 GL 上下文到 autoload 的引擎段。r2 release 在本机接收 `--benchmark` 后没有产生内部 benchmark 表，使用上述打点对照。

### 2. 首帧与资源加载顺序

Godot 的首入口只建立轻量根场景，读取与宿主相同的舷窗 JPEG 后提交首帧。随后按帧加载 dock、surround、到港字体、完整 Loading、灯光 Shader、大厅动效、大厅与设置。加载完成后继续使用原 0.40 秒抵港动效，移除了额外 0.70 秒最低驻留。宿主和 Godot 使用同一构图与进度交接值，各自记录首帧。 [Godot 冒烟入口](../../godot/export/wechat-smoke/source/smoke.gd)

| 阶段，ms | 优化前 iPhone | 优化前 Chromium 430 | 优化后 Chromium 430 | 优化后微信模拟器 |
| --- | ---: | ---: | ---: | ---: |
| JS 入口到正式舷窗 | 10,044 | 789 | 164 | 22.2 |
| 分包就绪 | 3,482 | 73 | 538 | 649.5 |
| WASM 实例化成功 | 3,608 | 113 | 579 | 1,346.9 |
| Godot 首帧 | 10,044 | 789 | 948 | 1,848.7 |
| dock 读取耗时 | 1,506 | 137 | 35 | 47 |
| home 动效 + 场景读取耗时 | 1,428 | 96 | 75 + 12 | 109 + 16 |
| settings 读取耗时 | 270 | 27 | 22 | 31 |
| 资源全部就绪 | 11,805 | 916 | 1,249 | 2,353.4 |
| 大厅就绪 | **12,377** | **2,028** | **1,636** | **2,689.7** |

各列从 JS 入口计时，读取耗时为区间值。Chromium 对照使用本地 PCK，测试有意保持分包回调等待，实际网络时间以 iPhone 列为准。320×568 的新构建另测出正式舷窗 **11 ms**、首个 Godot 帧 **583 ms**、大厅 **1,252 ms**。本轮模拟器舷窗在 JS 后 11.4 ms 请求、19.1 ms 解码、22.2 ms 提交首帧。430 Chromium 样本显示解码后偶有首次 WebGL 绘制的等待。新版进大厅后约 2 秒的采样为 Chromium 58.7 fps、微信模拟器 47.1 fps。iPhone 的 100 ms 首屏和 4–5 秒大厅门槛待复扫。

### 3. 纹理方案与内存

三组保持同一布局。Godot 用 `size_limit=2208` 缩小两张 1440×3312 背景，导入结果为 960×2208。水面与暖光反射的透明遮罩保持无损压缩，限至 1080×1920。背景与两张遮罩关闭 mipmap，设置、按钮和字体继续沿用原资源导入设置。实际打开了小屏与长屏的舷窗、大厅、船舱提示和设置，并检查桥灯渐变、窗孔透明边缘、水面反射与汉字。WebP 版细小砖纹略柔，未观察到新的暖灯色带、透明黑边或文字缺字。 [纹理导入配置](../../godot/export/wechat-smoke/prepare-project.mjs) · [Godot 4.7 纹理导入](https://docs.godotengine.org/en/4.7/tutorials/assets_pipeline/importing_images.html)

| dock 导入方式 | PCK bytes | dock 本机读取 ms | 大厅 Godot 显存计数器 bytes | 选择 |
| --- | ---: | ---: | ---: | --- |
| Lossy WebP 0.84 | 4,270,400 | 35 | 106,091,899 | 真机预览采用。包体最小，沿用解码路径 |
| ETC2 | 4,873,812 | 1 | 99,026,629 | 本机 WebGL2 对照已跑通，待实体机确认压缩纹理支持 |
| Basis Universal | 5,716,816 | 27 | 100,439,989 | 本机对照已跑通，包体超过 5 MB 目标 |

本轮 Compatibility 测试采用 ETC2。Godot 的高质量 ASTC 分支适用于 Mobile/Forward+，后续采用对应渲染器时再行比较。 [Godot 高质量纹理分支](https://docs.godotengine.org/en/4.7/tutorials/assets_pipeline/importing_images.html#compress-high-quality)

同一 430×932 Chromium 设备模型上，旧版诊断副本进大厅后的 Godot 显存计数器为 **165,329,139 bytes**，新版 WebP 为 **106,091,899 bytes**，低 **59,237,240 bytes（35.8%）**。本机 `callMain()` 返回时 WASM heap 从 94,240,768 降至 40,304,640 bytes。显示画布 DPR 上限由 3 降到 2，使测试设备 backing buffer 从 1290×2796 变为 860×1864，单个 RGBA8 目标理论少占约 **8.02 MB**。PCK 在 WASM 实例化后才读取，`copyToFS` 完成后立即解除宿主侧临时引用，MEMFS 挂载继续供运行时资源读取。堆回收由宿主管理。上述数据属于不同计量口径，分别使用。旧 iPhone 的 **778 MB** 为微信读数，新包全进程实际峰值仍需同设备复验。 [画布和 PCK 缓冲](../../godot/export/wechat-smoke/host/runtime-adapter.js)

### 4. 主包舷窗与真机预览

主包使用离线渲染的正式舷窗窗景、字标、罗盘和空进度槽。舷窗出图后，金色进度按真实分包以及 WASM、引擎阶段更新，错误时仍有诊断弹窗。Godot 接管同一画布时删除宿主自己的纹理和程序。 [宿主启动画面](../../godot/export/wechat-smoke/host/startup-screen.js)

20 项宿主测试、实际 r2 WASM 缺浏览器 API 回归、隔离 Godot 回归和三种纹理的实际 WebGL2 渲染通过。微信常规编译显示 0 条错误和 1 条 HarmonyOS 平台提示。生成预览码时复现工具控制台的 2 条既有 WAGame 语法报错。新版预览工具显示 **11,798 KB**，有效期至 **2026-11-28 00:11**。同一台 iPhone 冷启复扫时记录从扫码起的首屏、大厅可点时间、最高 MemoryUsed、FPS，并导出含 `host_startup_painted`、`engine_project_entered`、`engine_shell_entered`、`scene_render_memory` 的日志。

## iPhone 复扫反馈与修补

用户最新 vConsole 对应 430×932 逻辑像素、DPR 3 的 iPhone，系统为 iOS 27.2.1、微信 8.0.80、基础库 3.18.1。该次实机在 JS 入口后 **9.508 秒**画出 Godot Loading 首帧，**11.800 秒**进入大厅，前两秒采样 **55.42 fps**。分包于 3.256 秒就绪，主画布 WebGL2 于 3.664 秒就绪，场景于 7.884 秒接上桥，Dock 载入耗时 1.463 秒。截图中的 1,312 MB 与 1,349 MB 是微信调试浮层单点读数。扫码到 JS 入口与冷启峰值未取到。

### Loading 前长时间黑屏

主包在发起分包前直接在主 WebGL2 画布画启动进度，进度值来自分包下载。Godot 接管同一个 WebGL2 context。原 Loading 首帧与大厅就绪继续各自计时。本机 Chromium 使用实际兼容 WASM，在分包测试回调放行前截图确认启动画面。430×932 路径在 JS 后 22 ms 提交主包画面、884 ms 画出 Godot Loading、2.138 秒进入大厅。320×568 路径分别为 4 ms、801 ms 和 1.672 秒。两项是本机数据。 [主画布首屏](../../godot/export/wechat-smoke/host/startup-screen.js) · [引擎接管](../../godot/export/wechat-smoke/host/runtime-adapter.js)

### mbedTLS 日志

实机在引擎初始化时报告 `get_entropy`、`mbedtls_hardware_poll -0x003C` 与 `Failed to initialize psa crypto`。导出的 r2 引擎通过 `crypto.getRandomValues` 读取同步安全随机数。微信适配优先沿用可用的 Web Crypto，也可用 `wx.getUserCryptoManager().getRandomValues` 异步准备 4 KiB 启动用量。引擎按需读取，已读取的字节即时清零，缺失、超时和耗尽仍留下诊断。本机禁用全局 Web Crypto，以微信接口模拟返回安全随机数，实际 WASM 报告 `engine_entropy_used`，两档屏幕日志均未出现原 mbedTLS 错误。iPhone 的安全随机数接入与后续 TLS 功能待各自验证。 [安全随机数适配](../../godot/export/wechat-smoke/host/entropy.js) · [微信小游戏 API 类型](https://github.com/wechat-miniprogram/minigame-api-typings/blob/master/types/wx/lib.wx.api.d.ts#L14833)

### 设置按钮对齐胶囊

实机日志记录胶囊纵向为 60–92 逻辑像素。按钮按胶囊中心 Y=76 定位，44 像素的点击热区保持在状态栏下方。430×932 和 320×568 的 Godot 回归核对中心线与热区，并实际点开设置。 [大厅定位](../../godot/export/wechat-smoke/source/smoke.gd)

### 设置与船舱弹窗尺寸

冒烟页以微信逻辑像素计算弹窗尺寸。430 屏上的纸卡宽 320 像素，320 小屏上的纸卡宽 272 像素，两侧各留至少 24 像素。实际打开并检查两档的设置和船舱回执截图，复用原面板素材、字形与关闭控件。 [布局回归](../../godot/export/wechat-smoke/source/smoke_test.gd)

20 项宿主测试、隔离 Godot 冒烟回归和上述两档 WebGL2 渲染回归通过。兼容包文件口径主包 **36,468 bytes**、分包 **22,847,197 bytes**、PCK **15,590,740 bytes**。兼容 WASM.br 为 **6,750,542 bytes**，SHA-256 为 `7f104d0523907ed3e6bd63c434cc6e2c73776677bd2e1e07c8d1102ee513fd78`。微信开发者工具常规编译重开工程后 **3.448 秒**到达大厅，显示 0 errors 和 1 warning。预览生成后工具本地的 WAGame 控制台出现语法错误，反复重编又出现本地分包超时。回退启动顺序同样超时，重开工程后常规编译恢复。新版预览显示 **22,732 KB**，二维码有效期至 **23:46**，实体机尚待复扫。

## iPhone 首次出图与启动优化复测

iOS 27.2.1、微信 8.0.80、基础库 3.18.1 的真机实采确认大厅与五块铭牌出图，点按船舱触发 station_pressed。以下均从小游戏 JS 入口计时，扫码到 JS 入口的耗时未计入。

| 真机事件 | JS 入口后 |
| --- | ---: |
| 微信分包载入 | 3.777 s |
| 引擎调用主函数 | 3.904 s |
| 主画布 WebGL2 建立 | 4.189 s |
| Godot 场景接上 JS Bridge | 8.535 s |
| Dock、Home、Settings 资源就绪 | 11.695 s |
| 大厅就绪 | **13.125 s** |

大厅前两秒 Godot 采样 **51.0 fps**。用户截图的微信调试浮层显示 **1,572 MB**，是画面当时的单点读数。实际峰值、低内存设备与连续重启仍待测。该日志仍有 mbedTLS get_entropy 初始化错误。WebGL 建立到场景接上桥约 4.35 s，之后读齐三项资源约 3.16 s。本次真机包没有记录 Loading 首帧时间。

### 船舱入口与中文缺字

原船舱热区配置为验证广告 Mock 超时，点击后显示「请求超时 · 可再次尝试」。实际日志在约 3.01 s 后返回设定的 Mock 超时。随包字库缺「求」「尝」，导致正文以替代字形显示。

当前冒烟包把船舱热区改为成功回执「入口测试通过」，超时场景保留在定向测试。所有接口提示使用随包字体实际覆盖的字符，隔离 Godot 测试逐字检查。正式五站玩法、字体和素材源沿用原版。 [运行入口与提示](../../godot/export/wechat-smoke/source/smoke.gd) · [字库覆盖检查](../../godot/export/wechat-smoke/source/smoke_test.gd)

### 让真实 Loading 先出图

启动先加载船坞底图，与认可的 Loading 画面合成，记录真实首帧 loading_frame_drawn。临时微信启动提示此时退出，主场景下一帧开始继续读取 Home 和 Settings，并逐件记录耗时。原版提示覆盖到大厅就绪。

模拟 iPhone 缺失浏览器字段的本机 Chromium WebGL2 实测，Loading 在 **0.811 s** 首次渲染，三个资源 **0.949 s** 就绪，**1.943 s** 到达大厅，点船舱显示「入口测试通过」。微信模拟器重编后 **3.424 s** 到达大厅。新预览包 **22,721 KB**，二维码 **23:18** 到期。主包文件口径 **31,479 bytes**，兼容 WASM 沿用上一版，PCK 因上述修补重导出为 **15,589,924 bytes**。真机的 Loading 首帧和大厅时间仍待复测。 [启动画布交接](../../godot/export/wechat-smoke/host/boot-status.js)

## iPhone 黑屏复测

iOS 27.2.1、微信 8.0.80、基础库 3.18.1 的诊断版在 `07 引擎` 失败。vConsole 记录了微信真实调用的先后顺序。失败屏幕的性能浮层显示 `drawcall:0`、`MemoryUsed:782MB`，这是失败时的一次读数。大厅帧率和启动峰值没有取到。

| 真机事件 | 从小游戏 JS 入口计时 | 结果 |
| --- | ---: | --- |
| `webgl_capability` | 7 ms | 第二画布 WebGL2 可用 |
| `subpackage_loaded` | 191 ms | 微信加载 `smoke-runtime` |
| `wx_wasm_probe_pass` | 193 ms | 本地小 WASM 返回 42 |
| `engine_pack_read` | 227 ms | PCK 读取 15,589,396 bytes |
| `runtime_start_failed` | 315 ms | `WXWebAssembly.instantiate` 返回 `Error: CompileError: invalid wasm file` |

标准产物含一个 WebAssembly tag 定义（section 13）。微信返回的错误没有指明具体指令、段或压缩层。已确定的故障边界是微信实例化标准 Godot WASM，引擎主函数和场景尚未开始运行。 [启动状态](../../godot/export/wechat-smoke/host/boot-status.js) · [WebAssembly tag section](https://webassembly.github.io/spec/core/binary/modules.html#tag-section)

### 同提交的微信兼容构建

使用同一 Godot 提交 `ed1daf0bf001b61586d9930840f2f1394092c079` 的社区微信 2D-full r2 模板。模板声明 Emscripten 4.0.3，关闭 SIMD、线程及 WASM 异常。实测解压二进制不含 tag section，模板 ZIP 的 SHA-256 与发布记录匹配（`19e4c1471f2b6001699b91194e1f4ed97a01fc1f74908250e9648bbaffcdf0d4`）。本机实际调用候选配套 JS 工厂完成 WASM 实例化与 PCK 挂载。对照包保留微信模式、适配逻辑和原 PCK 字节，PCK 的 SHA-256 为 `591cefc383dd72b4d6279f4a928a6c918409e1ed182f5e7e1eec06dcf57ee115`。候选与基线使用各自配套的引擎 JS 和 WASM。 [r2 发布包](https://github.com/AnranS/godot_for_minigame/releases/tag/template-4.7.2-stable-emsdk-4.0.3-2d-full-release-abi-1-r2) · [可复现打包](../../godot/export/wechat-smoke/build.mjs)

| 对照项 | 结果 |
| --- | --- |
| 兼容版 WASM | 原始 38,408,768 bytes，Brotli 6,750,542 bytes |
| 兼容包文件口径 | 主包 30,485 bytes，分包 22,845,332 bytes |
| 微信模拟器 | `godot_scene_ready` at 3.689 s |
| 微信预览 | 22,717 KB，已出码，工具显示 22:56 到期 |
| iPhone 真机 | WASM 已实例化，`09 运行` 报缺少 `performance` |

### iPhone 第二轮：引擎时钟

iPhone vConsole 显示兼容版 `godot_wasm_instantiate_pass` 为 **3,561 ms**，PCK 已挂载，**3,598 ms** 从 `call_main` 抛出 `ReferenceError: Can't find variable: performance`。Emscripten 4.0.3 的 `_emscripten_get_now` 调用了浏览器 `performance.now()`。该设备运行时缺少这个对象。时钟修补沿用可用的原生浏览器时钟，缺失时给引擎注入冒烟入口已有的非递减 `Date.now()` 毫秒计时。

本机禁用 `globalThis.performance` 后用同一 WASM 实际调用主函数，修补前复现该错误。修补后主函数返回并报告 `resources_loaded: 3`。微信模拟器的时钟修补版于 **4.437 秒** 报告 `godot_scene_ready`。WASM.br 和 PCK 的 SHA-256 与上一个兼容预览一致。新预览 **22,718 KB**，二维码显示 **23:00** 到期，iPhone 下一轮日志已确认时钟回退生效。 [时钟接入](../../godot/export/wechat-smoke/host/runtime-adapter.js) · [无浏览器时钟回归](../../godot/export/wechat-smoke/host/tests/verify-compatible-clock.cjs)

### iPhone 第三轮：设备标识和屏幕尺寸

时钟修补版在 iPhone 使用 `Date.now-clamped`，于 **3,822 ms** 实例化兼容 WASM。主函数在 **3,967 ms** 报 `TypeError: undefined is not an object (evaluating 'ua.indexOf')`。本机用真实 WASM 和缺少 `userAgent` 的部分 `navigator` 复现了同一调用点。兼容引擎的 `_godot_js_os_has_feature` 使用 `navigator.userAgent` 判断 Web 上的宿主平台。

修补包优先沿用可用的原生 UA，缺失时通过 `wx.getDeviceInfo` 给引擎提供平台标识。另补齐同一启动链读入的 `window.screen` 尺寸，来源为 `wx.getWindowInfo`。本机 Chromium 回归去掉浏览器 `performance`、`navigator.userAgent` 和 `screen`，使用真实 WebGL2 和当前兼容包映射，目视确认 Loading 与暖光大厅。该测试在 DPR 3、390×844 逻辑像素上于 **2.038 秒** 到达大厅，复跑时也通过了单指打开原设置弹窗的检查。微信模拟器重编后于 **3.554 秒** 到达大厅。两项均为本机验证。兼容 WASM.br 和 PCK 继续沿用原 SHA-256。预览工具显示新包 **22,720 KB**，二维码 **23:08** 到期，iPhone 复扫待回传。 [宿主字段适配](../../godot/export/wechat-smoke/host/runtime-adapter.js) · [缩减浏览器 API 后的真实引擎回归](../../godot/export/wechat-smoke/host/tests/verify-compatible-clock.cjs)

标准版与兼容版分别生成到 `generated/wechat/` 与 `generated/wechat-compatible/`。诊断弹窗在包加载到首个场景之间显示阶段及错误，日志 `engineVariant` 区分两者。16 项宿主测试通过。

## 1. 导出链与包体

| 产物 | 原始 bytes | Brotli q11 bytes | Gzip -9 bytes |
| --- | ---: | ---: | ---: |
| `game.wasm` | 39,514,754 | 7,095,787 | 10,054,758 |
| `game.js` | 279,815 | 59,854 | 68,471 |
| `game.pck` | 15,589,396 | 15,488,225 | 15,476,053 |

| 微信包 | 文件字节合计 | 说明 |
| --- | ---: | --- |
| 主包 | 26,038 | 本地引导和桥，低于 4,000,000 bytes。实际 Loading 首帧来自 PCK |
| `runtime/` 分包 | 23,116,534 | WASM.br、适配后的 JS、PCK、同一首 MP3 的微信宿主播放副本、39 字节 WASM 诊断模块 |
| 合计 | 23,142,572 | 文件字节口径，排除开发者工具工程配置。预览后端的计费口径单独记录 |

源闭包为 77 文件、19,157,766 bytes、1 条音轨。它复用 Loading、Home、设置、中文字体、船坞光照和动效，五站热区接到诊断回调。正式五站棋盘、正式启动树和其余资产未进入冒烟包。 `generated/source-manifest.json` 列出闭包字节数及 SHA-256，`generated/measurements.json` 记录实际导出文件 SHA-256 和压缩数据。 [闭包生成](../../godot/export/wechat-smoke/prepare-project.mjs) · [冒烟入口](../../godot/export/wechat-smoke/source/smoke.gd)

本机二进制为 `4.7.2.stable.official.ed1daf0bf`。标准安装位置 `~/Library/Application Support/Godot/export_templates/4.7.2.stable/web_nothreads_release.zip` 原先不存在。本机缓存中的官方 `.tpz` 内 `templates/version.txt` 为 `4.7.2.stable`。提取 `templates/web_nothreads_release.zip`，ZIP SHA-256 为 `d3ee2f08cef0cf3cf6678a6355a92a8db48ccdd35cbd2e8bfd5f0e8a0b4032a0`，用作 Web release custom template。原样导出保留 Compatibility 与 `variant/thread_support=false`。macOS 冷导入字体复现 `propagate_notification()`、SIGSEGV。临时自包含副本关闭导入多线程后导出通过。 [官方模板下载](https://godotengine.org/download/archive/4.7.2-stable/) · [官方 Web 导出要求](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)

小探针从分包返回 `42`，官方 WASM.br 另经 `WXWebAssembly.compile` 和真实的 Emscripten imports 实例化。直接读微信本地 `game.pck` 报 `readFileSync:fail permission denied`。将相同字节以 `game.zip` 放在分包，读取后以 `game.pck` 写入 Godot MEMFS，`callMain --main-pack game.pck` 加载实际场景。WASM 保持官方字节，Brotli 解压后 SHA-256 为 `fc74679e3b97f76878947fcd4fbe1268cbfa6188182a2e33bbc3f5dc9bfa57d0`。分包用本地路径送入 `WXWebAssembly`。CDN 资源路径本轮未用于启动。 [打包](../../godot/export/wechat-smoke/build.mjs) · [宿主适配](../../godot/export/wechat-smoke/host/runtime-adapter.js)

## 2. 无 DOM 宿主和渲染

| 宿主 | 启动至 Home | 帧率 | 渲染与诊断 |
| --- | ---: | ---: | --- |
| 微信开发者工具 2.02.2609250 Stable，基础库 3.18.1，iPhone 12/13 Pro Max 模拟 | 3.447 秒 | 46.3 fps | Compatibility 真画布，WebGL 2.0 / GLSL ES 3.00。实看暖光大厅、五站铭牌、设置汉字、透明层和水面反射 |
| Chrome 158，本机 HTTP，390×844 CSS / DPR 3 | 2.406 秒 | 60.5 fps | 标准 Web 导出，实际 Loading、Home 和设置。无 cross-origin isolation，`SharedArrayBuffer` 为 `undefined` |
| Chrome 158，本机 HTTP，320×568 CSS / DPR 2 | 1.776 秒 | 60.5 fps | 同上 |
| iPhone 微信（首次出图版） | 13.125 秒 | 51.0 fps | 主画布 WebGL2，真实大厅。首帧时标待新版复测 |
| Android 微信 | 待扫码 | 待测 | 同上，另记图形与音频差异 |

模拟器样本来自重新编译启动，宿主保留本地缓存。开发者工具耗时从主包 `game.js` 入口到 GDScript 的 `godot_scene_ready`。排除 IDE 启动和入口执行前的包下载。帧率取大厅约 2 秒的 Godot 运行窗口。Chrome 的启动时间从页面导航计时，帧率取页面两秒 rAF。样本供本次对照。实体机应从微信扫码或重新进入计冷启，分别记 Loading 首帧与 Home 可点。

现场日志记录 `wxPresent=true`、`wxWasmPresent=true`、`documentPresent=true`（模拟器包装）、`HTMLCanvasElement=false`、`Response=false`、`fetch=false`。标准引导在 `startGame` 即因 fetch 错误中断。适配版通过模块工厂连接微信 Canvas，用局部文档和事件接口承接引擎的 Canvas／IME 调用，在 Blob 缺失时跳过桌面窗口图标设置。WebGL1 路径只有能力诊断，Godot 4 Compatibility 的 Web 最低要求仍是 WebGL2。 [诊断源码](../../godot/export/wechat-smoke/host/bootstrap.js) · [WebGL 版本要求](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html#webgl-version)

模拟器有 `Failed to initialize psa crypto. The mbedTLS modules will not work.`，当前本地 PCK、设置、存档和 Mock 仍可运行。原始 Web 音频驱动曾报 `AudioWorkletNode is not defined`，当前微信包用 Godot Dummy driver 加微信 InnerAudioContext。两点均为平台适配约束。阶段 1B 需验证安全随机源和 CDN 下载完整性，资源传输先用微信下载接口。 [音频宿主](../../godot/export/wechat-smoke/host/music.js)

## 3. 触控与安全区

微信模拟器逐点触发五站及设置。DPR 由 CSS 逻辑像素到 Canvas backing buffer 的单次换算完成。Godot 生成的 JS 读取 Canvas rect 的 `x/y`，补齐这两个字段后五站与弹窗开关命中。微信 `wx.getWindowInfo()` 加胶囊区域提供原始和避让后矩形。GDScript 用当前视口比例换算后调用正式 `PortraitLayout.fit`。模拟器实看顶部胶囊外的设置按钮和底部手势区。Chrome 以 DPR 2 和 3、两档刘海／底部 inset 的 fixture 点击全部热区与设置。真实手机系统横纵比和手势区仍需扫码验证。 [触控与 Canvas](../../godot/export/wechat-smoke/host/runtime-adapter.js) · [布局调用](../../godot/export/wechat-smoke/source/smoke.gd)

## 4. 音频、存档与广告桥

| 项目 | 已验证 | 待完成 |
| --- | --- | --- |
| 音轨与生命周期 | 同一首 MP3，151,245 bytes，32 kHz 单声道，约 64 kbps。微信 InnerAudioContext 实际返回播放与暂停状态。存为关闭后重启，音频保持 idle，点开关开启后恢复播放。13 项 Node 测试覆盖偏好和后台暂停／恢复，Chrome 的 GDScript 模拟宿主回归验证两个生命周期回调 | 两台实机确认外放、切后台静音、恢复及耳机／静音键影响 |
| 读写与重启 | 设置中关闭音乐，日志为 `saved:true`。重新编译重进模拟器后显示「音乐 关闭」。冒烟偏好走 `wx.getStorageSync/setStorageSync` 的独立键，Godot 本机测试也验证隔离 `user://` 等效路径与坏档保护 | 真机结束微信小游戏进程后复查相同偏好 |
| 激励视频 | 微信模拟器和 Chrome 通过 GDScript ↔ JavaScriptBridge ↔ SDK 形状的广告 Mock。覆盖 load/show 成功、无填充 `1004`、`isEnded=false`、`isEnded=true`，另测超时。仅完整观看的 Mock 标志为 true，重复事件不重复结算 | 有权限的测试广告位按后续上线流程验 SDK 与广告库存 |

Node 测试覆盖独立分包、Canvas 能力、胶囊与安全区、读写错误、音频和广告状态。隔离 Godot headless smoke 退出码为 0，覆盖 320×568、390×844、正式设置与五热区、偏好读写及回调去重。Chrome 使用本地 HTTP 和独立浏览器 session，在两种 DPR 上跑完同一流程。 [GDScript 桥](../../godot/export/wechat-smoke/source/bridge.gd) · [SDK 形状 Mock](../../godot/export/wechat-smoke/host/rewarded-ad-mock.js) · [宿主回归](../../godot/export/wechat-smoke/host/tests/bridge.test.cjs)

## 5. 真机预览与阶段 1B 门槛

第一版真机预览已上传并生成二维码，开发者工具显示 Code Package **23,011 KB**（构建日志显示 **22.5 MB**）。上传历时 **11.932 秒**。二维码显示 11 月 27 日 22:35 到期。iPhone 首跑黑屏，随后定位到标准 WASM 实例化失败。兼容版实机已进大厅，启动优化待复测，Android 结果待回收。

1. 微信开发者工具打开 `godot/export/wechat-smoke/generated/wechat/`，使用有预览权限的小游戏 AppID，点「预览」。用一台 iPhone 和一台 Android 微信扫码。
2. 每端做 3 次冷启。诊断版若未进入大厅，先截取阶段和错误弹窗。进入后记录机型、系统、微信版本、扫码到 Loading 首帧、Home 可点秒数、首屏 10 秒 FPS、iOS 内存峰值、音频外放。点五站和设置，测试切后台／恢复、关闭音乐并退出进程重开，附控制台关键行和短录屏。

| 阶段 1B 建议 | 暂定规格 |
| --- | --- |
| 先封闭宿主适配 | 以 **24 工程小时** 排期。8 小时收敛 iOS/Android 画布、输入、音频与安全随机源差异，4 小时做包体和预览验证，8 小时采两端冷启、内存与持久化，4 小时固化版本与回归。估算以已有 4.7.2 冒烟适配为基础，实际平台兼容性待双端样本 |
| 引擎与首包 | 官方 WASM.br 已测 **7.096 MB**。主包目标 **≤2.5 MB**，硬线 **<4 MB**。核心 PCK 目标 **≤8 MB**，本轮现值约 15.59 MB。实际预览限额以 AppID 的工具／后端结果为准。若 iOS 内存或总包预算制约，才对照裁剪 2D-only 模板实编，记录多版本补丁和发布维护成本 |
| 纹理 | 先用 WebP 做磁盘预算。透明 UI 和字形边缘用 lossless，暖光大背景从 quality 85 试测。不得对源母版覆写。只有双端确认上传路径与扩展后启用 ETC2 RGBA8 或 ASTC 6×6，保留同图 WebP 回退。相同的 Godot import 结果和设备驻留显存需并列记录。以文字、透明贴图和 shader 的双端画面判断档位 |
| 分站资源 | 共用启动内容在 core，按五站路径划分内容 PCK，单站首块先以 **≤3 MB** 作为目标，大图按章拆。使用 `wx.downloadFile` 写入版本＋SHA-256 键的本地缓存，验长度及摘要后原子标记就绪。经桥拷入 Godot 可读路径，再调用 `ProjectSettings.load_resource_pack(path, false)`，挂载成功后再读取场景。每站使用独立 `res://` 前缀。预取下一站和卸载上一站纹理引用分别测峰值，避免宿主缓存、传输 buffer、MEMFS 与解码纹理同时堆积 |
| 音频 | 首试短音效 24–32 kHz 单声道、MP3 48–64 kbps，循环音乐 32–44.1 kHz、MP3 64–96 kbps。用双端播放器验证环点与后台恢复。素材原件继续保留 |

CDN PCK 不携带脚本或 WASM。将资源包接到已有版本和完整性校验链，再按授权的域名与资源规则做实体机验证。引擎升级必须重跑生成 JS 的两处定位校验、分包加载、输入及音频回归。 [Godot PCK 加载和完整性](https://docs.godotengine.org/en/stable/tutorials/export/exporting_pcks.html) · [Godot 图像导入](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/importing_images.html)

同版本裁剪模板已用于第二组真机对照。社区 4.7.2 r2 构建 ZIP 的登记大小 **6,834,638 bytes**，其运行 WASM 的压缩后体积见本页顶部。原生 iOS/Android 导出可保留 Godot 场景和规则，首发渠道与激励视频实现要重新对齐。另建 Cocos／Laya 客户端会带来 GDScript、五站和视觉全套迁移，当前只保留为技术对照。 [4.7.2 r2 模板发布页](https://github.com/AnranS/godot_for_minigame/releases/tag/template-4.7.2-stable-emsdk-4.0.3-2d-full-release-abi-1-r2) · [Godot iOS 导出](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_ios.html) · [Godot Android 导出](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html)

## 外部源码与本地证据

[外部源码调取列表]

| owner/repo | 路径 | 实际调取 |
| --- | --- | --- |
| `godotengine/godot` | `platform/web/js/engine/engine.js`、`platform/web/js/engine/config.js` | `web.run open` 固定 `4.7.2-stable` 的 raw 源码，与本机导出 `game.js` 核对 |
| `godotengine/godot` | `platform/web/display_server_web.cpp` | `web.run open` 固定 `4.7.2-stable`，核对引擎 WebGL2 上下文参数 |
| `godotengine/godot` | `main/main.cpp` | `web.run find` 固定 `4.7.2-stable`，核对 autoload、主场景与启动 benchmark 的执行顺序 |
| `godotengine/godot` | `drivers/gles3/rasterizer_gles3.cpp`、`drivers/gles3/shader_gles3.cpp`、`platform/web/export/export_plugin.cpp` | `web.run find` 固定 `4.7.2-stable`，核对内置渲染器、链接检查与 ETC2 导出特性 |
| `wechat-miniprogram/minigame-api-typings` | `types/wx/lib.wx.api.d.ts` | `web.run find` 读取 GitHub raw，核对安全随机数接口和返回类型 |
| `AnranS/godot_for_minigame` | `addons/godot_mini_game/exporter.gd`、`addons/godot_mini_game/core/certified_templates.json` | GitHub MCP `get_file_contents` 读取 `v0.3.3`，`get_release_by_tag` 核对 r2 资产 |
| `AnranS/godot_for_minigame` | `scripts/build_wasm_template.sh` | `web.run find` 固定 `v0.3.3` 核对 SCons 构建参数，Node Brotli 解压核对本机 r2 WASM 的类名字符串 |
| `nowasm/godot2wx` | `wxproj/tools/patch-export.js` | GitHub MCP `get_file_contents` 读取固定提交，核对将 PCK 改名为 `.zip` 的路径。仓库脚本未执行 |

[External GitHub] `Engine.init` 构造 browser response。`startGame` 预加载 PCK。本机标准引导出现 `fetch` 缺失。 [engine.js#L89](https://github.com/godotengine/godot/blob/4.7.2-stable/platform/web/js/engine/engine.js#L89) · [engine.js#L185](https://github.com/godotengine/godot/blob/4.7.2-stable/platform/web/js/engine/engine.js#L185)

```js
const cloned = new Response(response.clone().body,
```

[External GitHub] 标准配置直接检查浏览器 Canvas 类型。 [config.js#L328](https://github.com/godotengine/godot/blob/4.7.2-stable/platform/web/js/engine/config.js#L328)

```js
if (!(this.canvas instanceof HTMLCanvasElement)) {
```

[External GitHub] 项目脚本的计时锚点放在 autoload 实例化阶段，随后才进入主场景加载。 [main.cpp#L4213](https://github.com/godotengine/godot/blob/4.7.2-stable/main/main.cpp#L4213) · [main.cpp#L4297](https://github.com/godotengine/godot/blob/4.7.2-stable/main/main.cpp#L4297)

```cpp
OS::get_singleton()->benchmark_end_measure("Startup", "Load Autoloads");
```

[External GitHub] Compatibility 在引擎启动时创建 Scene 渲染器，并同步查询程序链接状态。 [rasterizer_gles3.cpp#L355](https://github.com/godotengine/godot/blob/4.7.2-stable/drivers/gles3/rasterizer_gles3.cpp#L355) · [shader_gles3.cpp#L396](https://github.com/godotengine/godot/blob/4.7.2-stable/drivers/gles3/shader_gles3.cpp#L396)

```cpp
scene = memnew(RasterizerSceneGLES3());
glGetProgramiv(spec.id, GL_LINK_STATUS, &status);
```

[External GitHub] Web 导出的 mobile 纹理选项激活 ETC2 特性，当前兼容模板的发布构建通过单线程 Web SCons 命令生成。 [export_plugin.cpp#L325](https://github.com/godotengine/godot/blob/4.7.2-stable/platform/web/export/export_plugin.cpp#L325) · [build_wasm_template.sh#L118](https://github.com/AnranS/godot_for_minigame/blob/v0.3.3/scripts/build_wasm_template.sh#L118)

```cpp
r_features->push_back("etc2");
```

```sh
scons platform=web target=template_release \
```

[External GitHub] Godot Web 选择 WebGL2，启动画布沿用同一上下文。微信安全随机数的返回值为 ArrayBuffer。 [display_server_web.cpp#L1058](https://github.com/godotengine/godot/blob/4.7.2-stable/platform/web/display_server_web.cpp#L1058) · [lib.wx.api.d.ts#L3452](https://github.com/wechat-miniprogram/minigame-api-typings/blob/master/types/wx/lib.wx.api.d.ts#L3452)

```cpp
attributes.majorVersion = 2;
```

```ts
randomValues: ArrayBuffer
```

[Local] `startup-screen.js:4` 建立主上下文并记录启动画面，`runtime-adapter.js:91` 把该上下文交给引擎，`entropy.js:7` 准备同步读取的数据。 [启动画面](../../godot/export/wechat-smoke/host/startup-screen.js#L4) · [引擎适配](../../godot/export/wechat-smoke/host/runtime-adapter.js#L91) · [随机数适配](../../godot/export/wechat-smoke/host/entropy.js#L7)

[External GitHub] 社区裁剪路线显式获取一组配套引擎文件与单独导出的资源包。 [exporter.gd#L583](https://github.com/AnranS/godot_for_minigame/blob/0e825e1cc782e78570b9056f9d851bd9dcf2a092/addons/godot_mini_game/exporter.gd#L583)

```gdscript
err = await _export_pck(preset_name, staging_dir.path_join("engine/godot.zip"))
err = _obtain_engine_files(staging_dir, bundle, platform)
```

[External GitHub] 标准 Web 补丁路线也处理了 PCK 的微信扩展名。 [patch-export.js#L58](https://github.com/nowasm/godot2wx/blob/142a0fbcd904ff0939df6e0f56c4196ce4a29a91/wxproj/tools/patch-export.js#L58)

[Local] `build.mjs:49` 对两处 Web glue 修改做唯一定位校验。`runtime-adapter.js:15` 连接微信 Canvas，`runtime-adapter.js:61` 启动实际引擎。`smoke.gd:118` 将安全区换算为 Godot 视口坐标。部分微信官方文档地址在本机无法访问，包限制以实际开发者工具返回及本次体积记录为准。 [打包源码](../../godot/export/wechat-smoke/build.mjs) · [引擎启动](../../godot/export/wechat-smoke/host/runtime-adapter.js) · [安全区](../../godot/export/wechat-smoke/source/smoke.gd)
