# 陨石立交低保真生成源

用 Pillow 绘制策划线框，八张当前低保真（局内母版三尺寸、试跑分镜、成果交接、菜单与恢复、三步玩法说明、B01 首教、三层提示、提示商业化阶梯）全部由本脚本生成。脚本的输出目录显式指定，生成时不会改写游戏、存档或运行图册。

```sh
python3 -B demo/tools/bridge-workshop-planning/render.py --output /tmp/bw-lofi-review
```

核对无误后不带参数运行，写入[策划索引](../../../docs/game-design/gameplay/bridge-workshop/planning/README.md#当前低保真)对应的专项目录。

使用 Python 3、Pillow 与微软雅黑（`C:/Windows/Fonts/msyh.ttc`／`msyhbd.ttc`，缺省回退 simhei）。也可将 `BW_LOFI_FONT`／`BW_LOFI_FONT_BOLD` 指向兼容字体；字体替换后重新检查字形和布局。

构件体素、初始姿态、见证与反例取自 [B01／B04 rev.1 候选数据](../../phase-one/bridge-levels.js)：首教使用 B01 读层、见证落点与堵下路反例；提示、成果与玩法说明使用 B04 试跑未通过局面、合法拖入预览与通过局面。玩法说明截图由脚本生成的界面画面裁切，不冒充实机运行截图。保存、恢复、菜单、提示商业化与回执是目标规格示意，未接入真实存档、宿主广告或分享；保存中、轻动效与中断时延为待验行为。
