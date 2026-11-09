# 共享游戏源码

此目录提供网页端与微信小游戏共用的 Canvas 2D 游戏实现。玩法、系统和截图统一见 [game-design](../docs/game-design/README.md)。

在项目根目录运行 `python3 -m http.server 8767 --directory .`，访问 `/demo/`。请使用 HTTP，不直接通过 file:// 加载 ES 模块。游戏只有正式旅程入口；正式设置不提供开发试玩，新关卡按需提供独立体验地址。

## 代码入口

- `packing-campaign.js`：当前正式60题慢想目录，复用 `production-campaign.js` 的源题身份及章节；不是150关混合路线。
- `levels.js`、`linked-campaign-data.js`、`relay-campaign-data.js`、`transfer-campaign-data.js`：正式关卡数据。
- `core.js`、`linked-hint.js`：规则与提示求解。
- `storage.js`、`packing-storage.js`、`controller.js`：旧成果保留、独立慢想存档、交互与保存成功后的结算。
- `packing-view.js`、`packing-draw.js`、`packing-guidance.js`：生产布局、真实规则投影、分页与三级提示；`render.js` 接入正式玩法并保留其他页面。
- `main.js`：浏览器适配；[微信工程](../spikes/wechat-minigame/README.md)使用同源模块。

浏览器只在 `localhost`／`127.0.0.1` 暴露 `window.advanceTime`；其他来源即使带 `preview`／`diagnostics` 参数也不开放手动推进。只读 `render_game_to_text` 保留用于诊断。这是入口契约，不是防篡改或服务端授权边界。

## 验证

在项目根目录执行 `node --test demo/tests/*.test.js`。`tests/fixtures/` 保留正式关卡的参考路径、机制样例及数据生成脚本，这些不进入运行包。

浏览器脚本 `tests/*.mjs` 需要 Playwright、Chromium 和 HTTP 服务。测试使用隔离存档；临时日志和截图不提交。其他系统说明图册用 `tests/current-guide-browser.mjs`；packing真实图册用 `tests/packing-runtime-browser.mjs`（先构建微信并使用隔离存档，设计母版不覆盖），方法见 [图册维护](../docs/game-design/README.md)。

现用素材保留在 `assets/`；其中 `crew-l-sample` 是沿用的紫色 L 材质路径，已被正式关卡和微信构建使用，属于生产素材。素材实验室与独立样板入口已移除。

发布接口回归：`tests/debug-api-browser.mjs` 用本地代理模拟正式来源并检查正常入关；渲染成本采样：`tests/render-cost-browser.mjs` 测六场景真实 RAF、弹窗与轻动效停绘、两种渐变创建和控件签名序列化，默认每场景采样12秒，输出到 `/tmp/render-cost/`。浏览器计时不代表手机 GPU 或耗电。

packing专项：`node --test demo/tests/packing-*.test.js`；`packing-interaction-browser.mjs` 验证三尺寸正式浏览器pointer/touch，`packing-performance-browser.mjs` 检查连续转舱、缓存与后台停绘。当前完整边界见[packing说明](../docs/game-design/gameplay/packing/README.md)。
