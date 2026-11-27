# 暖光舷窗 · Godot 首阶段验收

当前 Godot 的 0.70 秒驻留与 0.40 秒分层推进见 [Round 1 实采与回归](../../home/godot/loading-home-art-review-response.md#round-1-交付记录)，失败重试按住反馈见 [Round 2 双尺寸实采](../../home/godot/loading-home-art-review-response.md#round-2-交付记录)。以下为首阶段历史验收记录。

基准为[加载状态与抵港流程](../../../game-design/loading/flow.md)、[原画来源](../../../../art/concepts/loading/source.md)、[罗盘动效交接](../../../../art/motion/loading/arrival.md)和[微信运行图册](../runtime/README.md)。Godot 4.7.2 通过 macOS Compatibility 图形渲染器采集，手机尺寸指实际渲染视口。

| 检查 | 结果 |
| --- | --- |
| 构图 | 320×568 和 390×844 已检查窗孔、暖铜内沿、固定铆钉、窗外左屋与天文台、桥灯、罗盘、字标及动作区。两档都使用一份高清母版，长屏上下露出已绘制的舱壁。 |
| 启动和重试 | 实际异步读取大厅底图、首页和设置场景。测试注入必需资源缺失后，用真实按钮重试，已就绪大厅底图继续保留。重试中按钮同位禁用。 |
| 交接与减动效 | 两档共享取景和背景节点。入港前后的右桥灯 11×11 像素取样在两档逐像素一致。罗盘等待后转向桥灯，加载层用 0.3 秒淡出。切后台暂停并恢复当前姿态，减动效直接进入首页首帧。 |
| 阶段边界 | 淡出结束后开放首页点按。已保存的减少动态效果在启动转场前生效。待处理成果恢复仍随 Godot 正式存档迁移。手机真机及移动端打包待验证。 |

本阶段落实可中断与进度保护。启动重试只处理资源读取，Godot 首阶段未接入正式存档目录。旧客户端启动与加载回归 15 项通过。

## Loading 精修

320×568 与 390×844 对照浅暖金字标、内槽厚度和窗框内沿，并检查正常加载、失败、重试中及抵港。窗沿仅在生产舱壁的全不透明区域回拼，校验 1440×3312 的窗孔 alpha 完全一致。 [素材与构建](../../../../art/concepts/loading/source.md#godot-字标与内沿精修)

逐帧复验发现旧版抵港淡出会短暂丢失窗景。改为直接淡出舱壁与界面子节点后，两档正常启动和失败重试共 277 帧均未复现。两档各自的右桥灯 11×11 像素取样在加载、开始淡出与首页一致。启动回归通过，覆盖后台暂停恢复与减动效直接进入首页。复验进程退出时仍报告 5 个 ObjectDB 泄漏实例，前后版本一致。采图与日志按阶段取证规则保留在本次临时目录。

首页暮色精修已接入同一窗景。当前两档均重新采集 Loading、抵港和首页，右桥灯 9×9 像素取样在三帧完全一致。 [共享受光与首帧](../../home/godot/README.md)

## 复现

先按 [Godot 工程入口](../../../../godot/README.md)准备素材并完成导入。用同一入口分别传入 `normal`、`retry` 和两组分辨率。

```sh
GODOT_BIN=/Applications/Godot.app/Contents/MacOS/Godot
CAPTURE_DIR="$(mktemp -d /private/tmp/packabunchas-godot-review.XXXXXX)"
"$GODOT_BIN" --path godot --fixed-fps 25 --script res://tests/capture_boot.gd -- normal "$CAPTURE_DIR" 390 844
```

录像来自实际 Godot 渲染帧。验收脚本延后读取首页资源任务的结果，以呈现等待和灰绿重试态。正式工程在资源就绪后立即交接。画面和完整检查输出按阶段取证规则保留在临时目录。
