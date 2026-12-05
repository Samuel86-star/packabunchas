# 拼合星图候选区 · Godot 验收

点选待拼片，珐琅旋钮显示在这片拼图正上方。旋钮和拼片共用槽位中轴，直接点旋钮或再点拼片都顺时针转 90°。长引线已移除。开始拖动或翻页时收起旋钮。这个修改让玩家更容易看出操作对象，同时保留自行观察、判断方向和落位的过程。

## 实现与尺寸

| 在逻辑画布上测量 | 320×568，底部安全区 34 px | 390×844 |
| --- | --- | --- |
| 候选外框与纸面中线 | `(12,344,296,142)`，中线 415 | `(20,598,350,172)`，中线 684 |
| 三槽的中心 x | 92、160、228 | 104、195、286 |
| 拼片基准尺寸／旋钮直径 | 41／28 px | 62／32 px |
| 拼片抓区／旋钮触区 | 56×44／44×44 px | 78×68／44×44 px |
| 页点 | 最右点距外框右缘 18 px，点距 6 px | 最右点距外框右缘 22 px，点距 6 px |

旋钮完整触区的下缘比拼片抓区上缘高 8 px。绘制时按切片真实轮廓的最大宽或高，为四个朝向的凸耳预留 4 px，再把按钮面收进触区。连点期间触区与可见按钮的静止位置均保持不动。铭牌和页点避开旋转触区。320 档重新分配了纸签、画框和托盘的高度，30 关的棋盘格都至少 44 px。390 档采用宿主 34 px 底部安全区时按 810/844 等比显示。

每片按当前朝向的真实外轮廓对齐整张内纸面的中线。单页的 1／2／3 片整组水平居中，真实多页保留只读页点和相邻片露边。非空候选始终显示「- 拖拼片入图框 -」或「- 拖拼片入图框，横滑翻页 -」，纠错反馈仍在顶部。两档的完整对照见[四站待选区](../../../../game-design/shared/gameplay-ui-master/candidate-trays.md)。

## 实际验证

Godot 4.7.2 stable，macOS Compatibility，测试存档与截图位于临时目录。

| 检查 | 结果 |
| --- | --- |
| 候选区几何 | `chart_tray_test.gd` 通过 6,080 个状态，覆盖 30 关、两档尺寸、底部安全区 0／34、四向旋转，以及单页、多页与空态。真实轮廓中线最大误差 0.00000。检查按钮正上方对齐、连续转向位置稳定、触区与铭牌／实际页点分离，拼片光圈和常驻字行有净空。 |
| 实际输入 | `chart_board_test.gd` 通过 320／390／430 档。由大厅进关，经真实触摸点按可见钮面，和点拼片交替连转，拖起后旋转触区立即消失。还覆盖分页、看原图、提示、30 关完成、恢复与返航。 |
| 规则、提示与恢复 | `chart_hint_layout_test.gd`、`chart_attempt_test.gd`、`chart_replay_test.gd` 通过。30 关共 368 片，双开局共 60 次完成，以及 30 次错槽或错向后恢复完成。 |
| 图稿 | 低保真生成通过，高保真 16 张、100 项哈希与 20 个切件校验通过；J07 旋转扫掠最小钮面净距 4 px。[回拼清单](../../../../../art/concepts/star-chart-puzzle/board/manifest.json) |
| 原生运行图 | 两档各 19 态，帧缓冲 640×1136／780×1688，均为零失败。核对标准屏和小屏整页及候选局部，包括中槽选中、七页右槽和只剩一片。实体微信触控与宿主安全区待验。 |

采图目录为 `/tmp/chart-rotate-above-320` 和 `/tmp/chart-rotate-above-390`，每档包含 PNG 和 `measurements.json`。代表图为 `j07-selected-1.png`、`j29-selected-2.png`、`single-page-1-selected.png`。当前布局、棋盘、绘制、切片几何、候选测试、棋盘测试及采集脚本的合并 SHA-256 为 `1efebba8a81040483c3d8c39d976e94e179fe5299414154f5b4d00d7a05a5294`（依次连接相对路径、空字节和文件内容）。

```sh
godot --headless --path godot --script res://tests/chart_tray_test.gd
godot --headless --path godot --script res://tests/chart_board_test.gd
godot --path godot --rendering-method gl_compatibility --script res://tests/capture_chart.gd -- /tmp/chart-rotate-above-320 320 --tray
godot --path godot --rendering-method gl_compatibility --script res://tests/capture_chart.gd -- /tmp/chart-rotate-above-390 390 --tray
python3 art/concepts/star-chart-puzzle/board/verify.py
```

本轮沿用既有旋钮、铭牌、图框、字体和拼片运行资源。沙箱无图形测试仍有系统证书读取提示，完整棋盘回归退出时有三个 ObjectDB 实例警告；本轮图形采集正常退出。
