# 窗外航行与水面波光 · 独立小样

从仓库根目录启动 `python3 -m http.server 8774 --bind 127.0.0.1`，打开[独立小样](http://127.0.0.1:8774/demo/tools/working-dock-environment/)。两份 WebGL2 效果分别运行，支持暂停、定位时间、原尺寸与大厅比例切换、减少动态效果。

默认 320 像素宽，对应 320×568 大厅中被裁出的实际区域。窗外样本约 320×182，水面样本约 320×269。源裁切分别为 `[0, 0, 941, 535]`、`[0, 880, 941, 792]`。前景用于检查遮挡和信息辨认，场景中的其他对象采用静止参照。

## 分层资源

[拆图和回拼预览](../../../assets/art/journal-source/home/handmade/working-dock/environment/layer-preview.png) · [来源清单](../../../assets/art/journal-source/home/handmade/working-dock/environment/manifest.json) · [可编辑切图路径](../../../assets/art/journal-source/home/handmade/working-dock/environment/source/cuts.json) · [内置 ImageGen 补绘提示](../../../assets/art/journal-source/home/handmade/working-dock/environment/source/prompts.md)

| 模块 | 交付文件 | 用途 |
| --- | --- | --- |
| 窗外 | `sky-depth.png` | 完整连续的深空底图，所有窗口共享同一张图与运动坐标，并留 96 源像素的画外延展 |
| 窗外 | `sky-openings.png`、`sky-foreground.png`、`sky-planets.png` | 窗口遮罩、固定窗框与建筑、独立远行星。铜框和望远镜由手工路径及边缘颜色保护保留在前景 |
| 窗外 | `sky-reference.png`、`sky-reassembled.png` | 原始裁切与静态回拼，核对切图定位 |
| 水面 | `water-base.png`、`water-openings.png` | 已整理水纹的透明水体与连通水域遮罩 |
| 水面 | `water-reflections.png`、`water-glints.png` | 从两岸取样的局部倒影，以及短小反光纹理 |
| 水面 | `water-foreground.png` | 保留石岸、栏杆、站台和两块入口的前景 |
| 水面 | `water-reference.png`、`water-reassembled.png` | 原始裁切与静态回拼，确认前景定位和新水面质感 |

`sky.frag` 处理深空位移和程序化近星，近星沿同一航向向窗边掠过。`water.frag` 对局部倒影作微幅扰动，让短反光错开明灭。画面从时间和固定种子确定性绘制，便于回看与录制。时间连续推进，播放器跨过 24 秒时延长滑杆范围。

当前小样加强了远景位移与景深推进，采用更大、更明亮的近星及短尾迹。水面增加反光纹理的覆盖和片段尺寸，并提高碎光明暗对比、岸边倒影的微幅扰动。以 320 像素宽的实际录屏复核可见性。

运动中的星空底图直接使用连续深空素材。原画中的窗框、建筑与行星通过固定图层组合，避免把窗口裁切残边带入运动纹理。静态回拼用于检查这一组合的画面，新回放使用连续视频观察跨窗运动。

## 制作与验证

分层由 `build-assets.mjs` 依据切图路径导出，保留补绘源和来源哈希。修改局部素材或路径后可运行该脚本重新回拼。脚本和浏览器检查使用 `DOCK_PLAYWRIGHT_MODULE`、`DOCK_CHROME_PATH` 指定现有 Playwright 模块和浏览器，默认沿用可用的 `playwright`。

已用禁用缓存的 Chrome 载入并编译两份 shader，星空修正版采集 12 秒、24 fps 的连续画面。小屏按 320 像素实际宽度检查了星空、连通水道、前景泊池，以及铭牌、灯罩、栏杆和望远镜。六处固定物件抽查区域在时间变化时像素一致，减少动态效果时跨时刻画面一致。动态区域检查采用超过 12 个色阶的像素变化，连续底图另行与源素材逐像素核对，防止场景残片进入移动纹理。最终视觉认可依照实际回放。

复核入口为 `demo/tests/working-dock-environment-browser.mjs`。可用 `DOCK_ENVIRONMENT_CAPTURE` 指定临时录帧目录。当前为浏览器独立模块，完整大厅接入与实体微信验收待后续阶段执行。

后续安排见[完整大厅动效方案](../../../docs/review/home/legacy-art/motion-design.md)。
