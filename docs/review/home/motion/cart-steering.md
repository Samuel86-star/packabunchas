# 弯轨小车 · 当前独立连续转向验证

[资源、制作与复验说明](../../../../demo/tools/working-dock-cart/README.md)

本轮 Codex 负责原画／切件、几何模型、转向与滚动、独立浏览器接入和检查。独立效果已获用户认可；正式大厅与组合预览均未接入。

- 车身由前后轮轴连线求朝向；两轴分别沿轨道切线转向，四轮按各自内／外轨行程滚动，底点固定在标定轨道上。
- 同一份可编辑模型与材质连续投影，先看八方向回拼与轮轨标定，再在母版上看完整动作。原母版的空轨直接作为洁净底图，楼梯、石柱与编队牌单独遮挡。
- 5 项 Node 检查通过，覆盖连续朝向、轴距及四轮接点、内外轨滚动、循环空档、资源哈希。
- 禁用缓存的 Chrome 检查 320×568／390×844／430×932，DPR1。五块牌及船壳六处抽查区域相对静止母版的变化均为 0；起点与终点的轨道区域变化为 0，实际行车帧有 1643 个源像素变化（阈值大于 4 色阶）。减动效下跨时刻画面相同。
- 实际查看小屏整页、两种标准竖屏、轮轨与方向局部。导出 30fps、9 秒连续录屏，覆盖两次通行；另提供三倍局部放大。导出帧率不代表手机运行性能。
- 当前资产与独立浏览器演示已交，待最终视觉认可。正式宿主、导航、真实调度与设备性能未验收。

| 当前文件 | SHA-256 |
| --- | --- |
| `demo/tools/working-dock-cart/rig.js` | `d3c65e75178ea78fe63beaf82a41fbec2a511796a625e7847c93cd92c3a4cfec` |
| `demo/tools/working-dock-cart/render.js` | `631958262ecaf88c00e1de62dfe19bf7a105db857040d4c98cae9e9c7919f1f9` |
| `demo/tools/working-dock-cart/preview.js` | `1520fd7c9564e33242330e0a6eb524f932716311d8719b48eff24b393a0176c7` |
| `assets/art/journal-source/home/handmade/working-dock/cart/source/model.json` | `079cee1bd35d968218e950acbce485c264b1800f9e40607000bf6ec93ef5d1bc` |
| `assets/art/journal-source/home/handmade/working-dock/cart/manifest.json` | `92402121ee8d6d852e0410c62259eb95a63e8eb7374f8190661a2deb58ab7f1e` |
