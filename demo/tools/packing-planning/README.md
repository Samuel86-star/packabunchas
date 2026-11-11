# 船舱拼装低保真生成源

用 Pillow 绘制策划线框。复用此前临时绘制源中的 P04 船壳、棋盘、伙伴、纸签和分镜布局，并按二次审批修订交互。脚本的输出目录显式指定，生成时不会改写游戏、存档或运行图册。

```sh
python3 -B demo/tools/packing-planning/render.py --output /tmp/packing-planning-review
```

使用 Python 3、Pillow 和 macOS 的 Hiragino Sans GB TTC。也可将 `PACKING_LOFI_FONT` 指向常规字与粗字分属前两个 face 的兼容字体集合。字体替换后重新检查字形和布局。脚本会对受检操作区验证最小尺寸、间距、边界和标签宽度。

`scenes.json` 整理自本轮前已有的 `packing-rectify-visual/data.json`、`packing-pr17-data.json` 与 `packing-p33-data.json`。这些文件是以正式 `packing-slow:1` 题和 core 规则复演后的设计快照。题号、有效格、占格和舱相位保留在夹具中。P01 具体动作对应其见证第一步，P51 具体动作对应正式见证第 2 步前的候船页和盘面。续局、大厅和交接面板是正常产品流程示意，不包含玩家可见的保存异常。

生成结果按[策划索引](../../../docs/game-design/gameplay/packing/planning/README.md#当前低保真)对应文件核对后更新。真实交互、宿主安全区、字体放大、命中、内部记录行为及真人理解分别验收。
