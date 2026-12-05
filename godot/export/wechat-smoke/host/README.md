# 隔离微信宿主诊断

本目录提供可重建的微信宿主输入。构建与导入见[冒烟入口](../README.md)。`build.mjs build` 生成真实 Godot 冒烟工程，`build.mjs host` 生成独立的 2D 诊断包。

`game.json` 声明 `smoke-runtime`，根 `runtime/`。其 39 字节 `probe.wasm` 返回 42。实际场景包还包含官方单线程 WASM 的 Brotli 字节、PCK 与适配后的 JS。PCK 以 `game.zip` 路径让微信文件系统读取，载入 Godot MEMFS 时恢复 `game.pck`。打开生成目录 `probe.config.js` 的 `diagnoseOfficialShell` 可额外复现官方 `Engine.startGame` 诊断。

`webgl_capability` 记录第二画布的 WebGL 能力。实际引擎使用首个画布。`elapsedMs` 从主包 JS 入口计时，独立于包下载与启动器。`godot_scene_ready` 由真实 GDScript 回调产生。

## 场景桥合同

`globalThis.WechatSmoke` 与 `GameGlobal.WechatSmoke` 指向同一对象。`JavaScriptBridge.get_interface("WechatSmoke")` 可以读取它；微信场景和本地浏览器模拟均使用相同接口。

| 方法 | 合同 |
| --- | --- |
| `getWindowInfoJson()` | JSON `windowWidth/windowHeight/pixelRatio/safeArea/safeAreaKnown`；另有 `safeAreaRaw` 原始系统矩形、`menuButtonRect` 原始胶囊矩形或 null、`adjustedSafeArea` 布局矩形（顶部避开胶囊底部 + 8 逻辑像素）。触摸与安全区均保持窗口逻辑像素，不乘 DPR。API 缺失或无效尺寸抛错。缺失 safeArea 时标为未知并回退窗口边界，不能声称刘海验证通过。 |
| `readSave(key)` | 仅 `packabunchas:wechat-smoke:<key>` 命名空间；返回字符串或 `null`，读取错误另报日志。 |
| `writeSave(key, value)` | 接受至多 16 KiB 字符串，成功 `true`，失败 `false` 并记录；不覆盖其他命名空间。 |
| `requestReward(mode, callback)` | 返回递增 requestId；mode 为 `completed/cancelled/failed/timeout`；通过独立 `createRewardedVideoAdMock` 的 load/show Promise、onClose/onError 事件异步回调一次 JSON `{requestId,mode,status,rewardGranted,mock:true}`。成功加载/展示分别报 loaded/shown；completed 对应 onClose.isEnded=true，cancelled 对应 false；failed 模拟 load 无填充错误 1004（onError 与 Promise reject 同时到达也只结算一次）；timeout 在加载/展示成功后不发 SDK 终态，3 秒 watchdog 收口。仅 completed 的诊断 rewardGranted=true，不实际发奖；不调用真实 wx.createRewardedVideoAd。切后台取消等待并清理 SDK 监听/定时器。 |
| `subscribe(callback)` / `unsubscribe(callback)` | JSON `{event,payload}`。touch_start/move/end/cancel 的点为 `{identifier,x,y}`；hide 发 cancelAll；另有 lifecycle_hide/show、window_resize、audio_state。GDScript 必须保存 create_callback 返回值，避免被回收。 |
| `setAudioActive(active)` / `getAudioStateJson()` | 微信包调用 InnerAudioContext 播放同一音轨。音频回调记录播放、暂停、错误，实际外放由真机验收。 |
| `report(event,payloadJson)` | 输出结构化 `[wechat-smoke]` 日志，保留最近 200 条。 |
| `setSceneReady()` | 仅实际 Godot 场景主动调用后输出一次 godot_scene_ready；宿主和 Wasm 探针不调用。 |

场景包将微信单指触摸交给真实 Godot Canvas，使用同一组逻辑像素为 PortraitLayout 提供安全区。2D 诊断包的四个按钮直接测试 SDK 形状的 Mock。

## 官方 4.7.2 shell 证据与已知阻塞

[外部源码调取列表]

- `godotengine/godot`，`platform/web/js/engine/engine.js`，实际工具 `web.run open` 读取固定 `4.7.2-stable` raw 源码。
- `godotengine/godot`，`platform/web/js/engine/config.js`，实际工具 `web.run open` 读取固定 `4.7.2-stable` raw 源码。

[External GitHub] [godotengine/godot/platform/web/js/engine/engine.js#L89-L90](https://github.com/godotengine/godot/blob/4.7.2-stable/platform/web/js/engine/engine.js#L89-L90)：`Engine.init` 将预加载响应重新构造为 Response，再调用 Godot 模块工厂；源码片段：

```js
const cloned = new Response(response.clone().body,
```

[External GitHub] [godotengine/godot/platform/web/js/engine/engine.js#L185-L198](https://github.com/godotengine/godot/blob/4.7.2-stable/platform/web/js/engine/engine.js#L185-L198)：公开 `startGame` 执行引擎初始化和 PCK 预加载，再启动。最小调用关系片段：

```js
this.init(exe),
this.preloadFile(pack, pack),
```

[External GitHub] [godotengine/godot/platform/web/js/engine/config.js#L288-L300](https://github.com/godotengine/godot/blob/4.7.2-stable/platform/web/js/engine/config.js#L288-L300)：实例化函数由内部 `getModuleConfig` 构造，不能假设 EngineConfig 暴露自定义 instantiateWasm；源码片段：

```js
'instantiateWasm': function (imports, onSuccess) {
```

[External GitHub] [godotengine/godot/platform/web/js/engine/config.js#L328-L330](https://github.com/godotengine/godot/blob/4.7.2-stable/platform/web/js/engine/config.js#L328-L330)：取得游戏配置时直接检查浏览器 Canvas 类型并查询 document；源码片段：

```js
if (!(this.canvas instanceof HTMLCanvasElement)) {
```

`runtime-adapter.js` 用微信文件系统将 PCK 放进 MEMFS，以官方 Emscripten 模块的 `instantiateWasm` 调用 `WXWebAssembly.instantiate`，并绑定真实 Canvas 和局部 DOM 接口。正式项目继续使用自己的音频、输入和存档流程。

## 本地回归

```sh
node --test godot/export/wechat-smoke/host/tests/*.test.cjs
```

16 项 Node 测试覆盖广告 load/show/onClose/onError 契约、四态一次结算、后台取消及晚到回调清理、触摸/安全区/胶囊坐标、生命周期、音频暂停／恢复、隔离存档及写入失败、无 DOM/no-wx、分包成功/失败、真实 Wasm 探针与可选 Godot 编译状态、WebGL2/GL1 降级、日志计时，以及 iPhone 启动状态／失败弹窗。它们验证宿主逻辑，不替代微信开发者工具或实体手机结果。
