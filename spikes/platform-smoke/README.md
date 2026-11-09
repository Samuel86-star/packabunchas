# Canvas 多宿主最小验证

这是隔离的技术探针，不是游戏界面或替换引擎提案。`smoke.mjs` 是浏览器与抖音源包共用的同一份 Canvas 程序：拖动一块方形、保存位置、后台取消未完成动作，并在手势后请求短音。只使用 `packabunchas.platform-smoke.v1`；不会读取或写入正式游戏存档。浏览器测试中的旧key哨兵仅存在于新建的隔离浏览器上下文。

## 当前结果与准确边界

2026-11-06 本机实际执行结果：

| 对象 | 已验证 | 尚未验证／阻塞 |
| --- | --- | --- |
| Desktop Chromium 156，390×844手机视口 | 真实CDP触摸拖放/取消、Canvas绘制、独立key、真实刷新恢复、坏数据保留、WebAudio状态到running；无pageerror | 非Android WebView、非iOS WKWebView；后台事件通过pagehide/pageshow注入，未验证操作系统挂起；没有人工听音 |
| 抖音适配层 | 5项Node契约测试：输入坐标、存储、取消/后台、音频请求/缺失、解绑；共用核心已打包为game.js并通过Node语法检查 | 使用注入API double，不能代替抖音IDE/真机。/Applications、~/Applications和PATH未找到抖音IDE/tt-ide；没有发布或登录 |
| Android | Java可用；检查PATH、ANDROID_HOME/ANDROID_SDK_ROOT及常见SDK位置 | 未找到SDK、adb、sdkmanager、gradle；未编译APK、未运行模拟器或真机 |
| iOS | xcode-select返回CommandLineTools | xcodebuild要求完整Xcode；simctl不存在。未编译IPA/模拟器包，未检查或使用签名证书 |

本次未安装SDK、引擎或大依赖。机器已有Cocos Creator并不代表上述平台SDK已齐备；此探针不启动或迁移到Cocos。

## 文件与复现

- `smoke.mjs`：独立状态、Canvas绘制、存储/输入/生命周期契约。
- `web-host.mjs`、`index.html`：浏览器宿主；相同内容以后可用于评估原生WebView承载，但本次未制作未经编译的原生壳。
- `tt-host.mjs`：抖音候选宿主适配器，不使用DOM。
- `host.test.mjs`：可执行的API契约double测试；不是平台设备测试。
- `probe.mjs`：只读工具链探测，不枚举账号、证书或完整环境变量。
- `build.mjs`：复制Web源包，合并自有模块为抖音源包，生成短音WAV与同一核心SHA256；不连接平台。
- `browser.test.mjs`：自动起127.0.0.1临时服务器和全新浏览器上下文，结束后关闭。

从项目根运行：

```sh
node spikes/platform-smoke/probe.mjs
node --test spikes/platform-smoke/host.test.mjs
node spikes/platform-smoke/build.mjs
node spikes/platform-smoke/browser.test.mjs
```

浏览器脚本需要已有Playwright和Chromium。如果当前Node无法解析Playwright，可用 `PLAYWRIGHT_MODULE` 指向本机已有的 `playwright/index.mjs`，`CHROMIUM_EXECUTABLE` 指向本机已有的浏览器；不自动安装。本次使用已有npm缓存的Playwright与已有chromium_headless_shell，浏览器版本156.0.8078.4。沙箱首次禁止监听本地端口；获自动审批后实际运行通过，未开放外网服务。

默认产物位于 `/tmp/packabunchas-platform-smoke/`，可给build传绝对输出目录；浏览器报告位置可用 `SMOKE_REPORT_DIR` 指定：

- `web/`：可由静态服务器运行的相同Canvas页面。
- `douyin/`：`game.js`、`game.json`、`project.config.json`、`tone.wav`；已生成、语法通过，**尚未导入IDE运行**。没有appid或凭据。
- `build-report.json`、`browser-report.json`、`canvas-smoke.png`。
- 工具探测报告由 `node spikes/platform-smoke/probe.mjs > /tmp/packabunchas-platform-smoke/toolchain-report.json` 写出。

后续具备工具链后，优先运行本探针验证宿主真实输入、进出后台、音频和存储，再接游戏；不把浏览器模拟结果标记为原生验收。

## 官方资料核对

以下为2026-11-06查阅的官方API/用法资料；只支持宿主契约选择，不证明本地产物已通过平台运行：

- [抖音小游戏开发指南](https://partner.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/dev-guide/bytedance-mini-game)：小游戏采用JS与tt API，没有浏览器DOM；使用game.js/game.json/project.config.json入口。
- [tt.createCanvas](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/drawing/picture/tt-create-canvas)：上屏Canvas和像素比尺寸处理。
- [tt.onHide](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/foundation/system/lifecycle/tt-on-hide)、[tt.setStorageSync](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/api/javascript-api/data-caching/tt-set-storage-sync)：后台通知与同步本地缓存接口。
- [小游戏音频](https://partner.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/basic-function/audio)：InnerAudio创建、播放和包内音频路径；本适配仅返回requested，不将调用play等同于已经可听。
- [Android加载应用内内容](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content)：WebViewAssetLoader可承载应用内Web资源。这里只记录后续验证路径，未决定正式封装架构。
- [Apple WKWebView本地文件请求](https://developer.apple.com/documentation/webkit/wkwebview/loadfilerequest(_:allowingreadaccessto:))：本地内容加载接口；本次未运行WKWebView。
