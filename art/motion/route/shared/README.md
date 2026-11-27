# 共用节点 P3 动效交接

**运行导出与可编辑导入源已交，原生工程待交付，整行 `pending`。** 仓库无既有 `shared_node` 工程；制作过程中协同本站 Spine 负责人检查应用目录、PATH 与 Spotlight，未发现 Spine Editor。没有生成、改名或伪造 `.spine` 文件。`editor_version: null`；JSON 的 `4.2.00` 是格式声明，不是编辑器导出凭证。

范围仅限 [执行包](../../../../docs/dev/route/packing/packing-execution.md) 的共用勾记与挂锁。未修改正式游戏代码、状态机、存档、主台账或 P4。对应产品宪章的低压反馈、可靠恢复与成果留存：只表达已确认状态，播放终点不决定是否通关或开放，关闭动效仍能看懂结果。

| 文件 | 身份 |
| --- | --- |
| `source.mjs` | 可编辑几何源，逐函数继承封板预览的 `statusLatch`、`hangingLock` 与 `check` |
| `shared_node.import.json` + `images/*.png` | 可导入 Spine 4.2 的骨骼、槽位、独立图片与时间轴；尚未经真实编辑器导入验证 |
| `shared_node.json` / `.atlas` / `.png` | 已由仓库 Spine Canvas 4.2.119 实际解析与播放的运行包，图集 256×64 |
| `preview.html` / `preview.mjs` | 独立动效播放页，显示实际挂件尺寸及 4× 局部；盘面只是定位示意，不是正式 UI |
| `build.mjs` / `capture.mjs` | 从几何重建导出与实际运行验证；不读取概念图或截图生产贴图 |
| `manifest.json` / `ledger-patch.json` | 哈希、坐标及仅 `shared_node` 一行的补丁。主台账由总负责人合并 |

依据 [双尺寸封板](../../../concepts/route/packing/level-select-final.png) 和 [静态预览源](../../../../demo/tools/packing-route-recompose/route-preview.js)。保留黄铜挂锁、绿金珐琅框、原勾形、微缩尺寸、固定挂点；只有锁环位移与局部勾记亮度变化。生产 PNG 由可编辑 Canvas 原几何在 2× 画布生成，未使用局部放大截图。

根骨在徽章盘心，导出坐标为本挂件的 **2× 原生像素，Y 向上**。勾记骨 `(45.4, −40.2)`；挂锁骨 `(46, −44)`。按独立预览缩放 `0.5` 并翻 Y 后，分别是封板实际视口偏移 `(+22.7,+20.1)` 与 `(+23,+22)`。两档沿用封板现有挂件显示尺寸；后续客户端如转换到 720 逻辑坐标，须明确转换一次，不能再把原生 2× 坐标当逻辑坐标乘两次。48×48 独立透明图裁框中心 `(24,24)`，包含足够透明边距，未烘焙数字或文案。

| 轨道 / 30 fps | 帧与可见状态 |
| --- | --- |
| `node_check_reveal` | F0 静态勾记；F5 只在勾形叠加 0.40 alpha 暖亮纹理；F10 归零。勾记底板、盘面与关号不移动 |
| `node_unlock` | F0 原锁位；F4 锁环向上 2.4 原生像素（显示 1.2 px）；F10 锁环、锁身与阴影均为 alpha 0。F4 前保持全显，之后线性淡出 |
| `stable_complete` | 勾记全显、亮纹归零、所有锁槽隐藏 |
| `stable_locked` | 锁件全显、锁环归原位、勾记隐藏 |
| `stable_available` | 勾记与锁件全隐藏；当前/可玩盘面由客户端表达 |

锁影 → 锁环 → 锁身，锁身覆盖锁环下端。贴图都为普通 alpha 混合；Canvas 播放器不依赖 RGB tint 或 additive 模式，亮纹通过独立纹理与 alpha 表现。原挂件局部包络内无粒子、闪烁、全屏光罩或盘面移动。

后续客户端契约：实际进度先提交，再播放视觉轨道。取消旧轨道后从最新快照选择 `stable_complete` / `stable_locked` / `stable_available`，复位骨骼与槽位并应用静态轨一次。中断、减动效、恢复与重复回访不播放过渡，不复用 F4 的抬环姿态。动画结束只回收表现层，不写存档。独立预览只验证上述姿态与中断，不声称已验证真实回执去重或客户端生命周期。

复现（仓库根目录，使用已有 Playwright 与 Chromium）：

```sh
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs node art/motion/route/shared/build.mjs
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs node art/motion/route/shared/capture.mjs
```

用任意仓库本地静态服务打开 `art/motion/route/shared/preview.html?width=390` 或 `?width=320`。原生交付补齐时：在许可有效的 Spine 4.2 编辑器导入 `shared_node.import.json`，核对独立图、骨骼、槽位、5 条轨，保存真正的 `shared_node.spine`，记录编辑器实际版本，再导出并重跑本检查，不能仅改后缀。具体实播证据、命令和未覆盖范围见 [验证记录](evidence/README.md)。
