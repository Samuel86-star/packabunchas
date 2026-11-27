# 共用节点独立实播证据

验证宿主为 Chromium / 仓库 Spine Canvas 4.2.119，非正式游戏客户端或微信实体机。真实版本、加载文件哈希与每条姿态数据记录在 [playback-checks.json](playback-checks.json)。

| 范围 | 结果与证据 |
| --- | --- |
| 原几何还原 | 勾记、锁件拆层再合成与 `route-preview.js` 原函数逐通道比较，差异为 0；无截图像素参与生产 |
| 关键帧 | 两档各覆盖勾记 F0/F5/F10、解锁 F0/F4/F10，固定根骨、勾记锚、锁环位移与槽位 alpha 断言通过 |
| 静态姿态 | 两档各覆盖完成、锁定、可玩；锁定从抬环恢复原位，可玩所有过渡槽透明 |
| 中断与减动效 | 两条动画各在中途取消并直接取终态；模拟 `prefers-reduced-motion: reduce` 启动时直接应用静态轨 |
| 实时播放 | 两档都通过 requestAnimationFrame 播放导出的解锁轨，到 F10 锁件完全隐藏 |
| 源工程 | 无原生 `.spine`，未测真实编辑器导入/再导出，保持 pending |
| 集成 | 未接 P4，未测真实回执/去重/宿主生命周期/实体微信；不以独立预览替代整页或真机验收 |

共 28 条姿态与实时播放记录，浏览器错误 0。两张九宫格从实际 Spine 渲染 Canvas 采集，分别保留实际显示尺寸与 4× 局部；第三行三种静态态。`static` 图为独立演示整页，盘面明确只是定位示意，不冒充封板完整页面。

- [390 关键帧](390-timeline.png) · [320 关键帧](320-timeline.png)
- [390 静态整页](390-static.png) · [320 静态整页](320-static.png)

实际运行命令使用 `PLAYWRIGHT_MODULE=/private/tmp/packabunchas-packing-polish.InrMcz/node_modules/playwright/index.mjs`，分别执行本目录上级的 `build.mjs` 和 `capture.mjs`，退出码均为 0。首次尝试使用 bundled Playwright 因缺对应 Chromium 1234 退出 1；改用已有 Playwright/Chromium 1248 后，沙箱启动受 macOS MachPort 权限限制退出 1，获工具授权本机启动后成功。未安装浏览器或付费服务。

实际开图核对：黄铜锁和绿金珐琅勾形与封板局部一致，锁环微抬而锁身不移，F10 完全消失；勾记仅局部短亮，两档无截断或溢出。仅挂件独立预览通过，完整地图上下文与原生工程仍待验。
