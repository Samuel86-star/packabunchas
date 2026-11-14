# 陨石立交低保真生成源

用 Pillow 绘制策划线框，局内母版、过程状态、试跑、回执，以及既有菜单、说明、首教和提示低保真均由本脚本生成。脚本的输出目录显式指定，生成时不会改写游戏、存档或运行图册。

```sh
python3 -B demo/tools/bridge-workshop-planning/render.py --current-only --output /tmp/bw-lofi-review
```

核对无误后，保留 `--current-only` 并去掉 `--output` 写入[策划索引](../../../docs/game-design/gameplay/bridge-workshop/planning/README.md#当前低保真)对应的专项目录。省略 `--current-only` 会生成全套线框。

使用 Python 3、Pillow 与微软雅黑（`C:/Windows/Fonts/msyh.ttc`／`msyhbd.ttc`，macOS 回退华文黑体，Windows 可回退 simhei）。也可将 `BW_LOFI_FONT`／`BW_LOFI_FONT_BOLD` 指向兼容字体；字体替换后重新检查字形和布局。

构件体素、初始姿态、见证与反例取自 [B01／B04 rev.1 候选数据](../../phase-one/bridge-levels.js)：首教使用 B01 读层、见证落点与堵下路反例；试跑与回执使用 B04 真实缺件、装齐与通过局面，局内过程按两档认可实装绘制。玩法说明截图由脚本生成的界面画面裁切，不冒充实机运行截图。独立试玩已验的行为见[实采图](../../../docs/review/gameplay/bridge-workshop/runtime/README.md)。提示商业化低保真仍为目标规格。
