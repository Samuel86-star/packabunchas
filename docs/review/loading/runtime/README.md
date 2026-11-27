# 暖光舷窗 · 正式冷启动实采

两档画面取自正式 `game.js` 的微信浏览器适配层。用隔离的 P24 存档，第一次真实读取大厅底图返回 HTTP 503，实点「重新加载」后同一项读取成功。四列依次为加载中、失败、重试中和返回首页的首帧。

[320×568 冷启动与重试实采](../../../maintenance/repo-cleanup-audit.md#archive-0776)

[390×844 冷启动与重试实采](../../../maintenance/repo-cleanup-audit.md#archive-0777)

| 范围 | 结果 |
| --- | --- |
| 正常与快速启动 | 两档分别通过快速读取和人为延迟必需底图，五个入口在淡出结束后可点。 |
| 重试与续玩 | 两档的失败底图共读两次，已成功的入口贴图只读一次。重试中拒绝重复点按，首页显示 P24，隔离存档字节一致。 |
| 窗景与动效 | 两档的舱壁和首页使用同一取景变换。右桥灯取样区在入港前后每色道实测平均差约 7.41／4.44 个色阶。首页入口可点时环境动效仍可稍后接入，并从第零秒姿态开始。 |
| 减动态效果 | 两档均从加载直接进首页，记录到零次部分透明度的启动层绘制。 |
| 微信开发者工具 | 同一项目在 2.02.2609250 的 iPhone 12/13 Pro Max 模拟器重新编译并进入原续玩首页。实体手机扫码验收待完成。 |

当前首包舷窗贴图 SHA-256 前缀为 `d7dda818248c`。原画、交接和正式裁切归[加载页美术资源](../../../../art/README.md#加载页)。浏览器验证含真实资源读取及故障注入，结果与实体微信的加载时长分开记录。

> 下述微信原工程的命令属于历史复现。原文件可从 [保护标签归档](../../../maintenance/repo-cleanup-audit.md#查阅归档) 取回。

```sh
node spikes/wechat-minigame/build.mjs
node spikes/wechat-minigame/tests/arrival-outdoor-browser.mjs /tmp/packabunchas-loading-review --record
```

截图、状态证据和正常／重试实录会写入指定目录。可用 `DOCK_PLAYWRIGHT_MODULE` 和 `DOCK_CHROME_PATH` 指定本机 Playwright 与 Chromium。 [产品状态](../../../game-design/loading/flow.md) · [旧环形船坞启动记录](../legacy/README.md)
