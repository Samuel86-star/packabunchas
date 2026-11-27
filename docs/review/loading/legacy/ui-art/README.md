# 暖金罗盘 · 加载页美术定稿

三态共用暖金罗盘字标、缝线舱壁和同一片窗景。窗外的栈桥、斜梯和桥底泊位灯沿用环形工作船坞的坐标。

下图每屏为 320 × 568。原尺寸合图每屏为 960 × 1704，列间距为 36 像素，两张图从左到右的顺序相同。[打开原尺寸三态合图](../../../../maintenance/repo-cleanup-audit.md#archive-0772)

[[从左到右为正常加载、失败重试和重试中](../../../../maintenance/repo-cleanup-audit.md#archive-0771)](brass-compass-states-960.png)

| 位置 | 状态 | 画面与操作 |
| --- | --- | --- |
| 左 | 正常加载 | 「正在进入船坞」下方显示铜色进度槽。图中填充示意一个等待时刻，客户端按必需资源的实际就绪数绘制。 |
| 中 | 失败重试 | 「船坞暂未载入」下方显示皮革按钮「重新加载」，底部提示「重试会保留游玩进度」。 |
| 右 | 重试中 | 文案原位改为「正在重试」，按钮收暗并禁用，直到补载有结果。 |

## 表盘与铜针

字标上方的铜针以竖直姿态归零，盘圈、短星芒与左右横饰固定。失败页能保留途中任意角度。独立小样在半程停住，再从同一角度重试。示范用的进度槽取自母版。[320 × 568 独立动效小样](../../../../maintenance/repo-cleanup-audit.md#archive-0774)

下图从左到右为洁净表盘、透明铜针、归零回拼、19° 极限姿态、17° 对灯。归零回拼和原画逐像素一致。[源件与导出方法](../../../../../assets/art/journal-source/loading/brass-compass/README.md)

[罗盘拆件和关键姿态](../../../../maintenance/repo-cleanup-audit.md#archive-0775)

## 泊位灯与大厅首帧

左图是正常加载母版，右图是设计时用于对位的大厅首帧。看右侧桥底吊灯和它上方的栏杆，两侧灯芯都在单屏约 (206, 196) 处。

[暖金罗盘与大厅首帧的泊位灯对位](../../../../maintenance/repo-cleanup-audit.md#archive-0773)

当前微信模拟器实录中，铜针和近景从最后一帧一起淡去。0.3 秒后，船坞动效从同一幅画面接着播放。[正常加载实录](../../../../maintenance/repo-cleanup-audit.md#archive-0769) · [失败重试实录](../../../../maintenance/repo-cleanup-audit.md#archive-0770) · [验收记录](../runtime/README.md)

[生产分层与字标来源](../../../../../assets/art/journal-source/loading/brass-compass/README.md) · [加载与重试流程](../planning/porthole-flow.md)
