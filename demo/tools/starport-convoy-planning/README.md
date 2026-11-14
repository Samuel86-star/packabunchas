# 星港编队低保真生成源

用 Pillow 绘制策划线框，十张当前低保真（局内母版三尺寸、铺轨状态、试运行分镜、归队交接、菜单与续局、三步玩法说明、首教与迁移、三层提示、提示商业化阶梯、续局与中断恢复）全部由本脚本生成。脚本的输出目录显式指定，生成时不会改写游戏、存档或运行图册。

```sh
python3 -B demo/tools/starport-convoy-planning/render.py --output /tmp/sc-lofi-review
```

核对无误后不带参数运行，写入[策划索引](../../../docs/game-design/gameplay/starport-convoy/planning/README.md#当前低保真)对应的专项目录。

使用 Python 3、Pillow 与微软雅黑（`C:/Windows/Fonts/msyh.ttc`／`msyhbd.ttc`，缺省回退 simhei）。也可将 `SC_LOFI_FONT`／`SC_LOFI_FONT_BOLD` 指向兼容字体；字体替换后重新检查字形和布局。

棋盘几何、小艇位置、汇口方向、固定轨与额度取自 [C01／C02／C17／C24 真实关卡数据](../../starport-convoy/levels.js)：首教使用 C01 起步、C02 端口与错序反馈；铺轨状态以用户认可的 `board.png` 为母版，用 13 帧覆盖全分辨率全图直接编辑、2/17 首笔、拆除与撤销、拒绝定位、③首段 4/17、分段续接 7/17、满额 19/17 拒绝，以及 C17 额度首教与拆出口后 3/5；试运行使用 C02 错序／同拍和 C24 小屏定位；成果交接使用 C24 通过即完成；菜单、保存、提示商业化与续局是目标规格示意，未接入真实存档、宿主广告或分享。玩法说明截图由同源界面画面裁切，不冒充实机运行截图。

```sh
python3 -m unittest discover -s demo/tools/starport-convoy-planning -p 'test_*.py' -v
```

回归测试锁定 C24／C17 笔画与额度、拒绝定位、认可壳作用范围、三尺寸拼图宽度和 320 小屏编辑链。`approved_shell` 当前只用于 board-states 两个场景，避免本轮重绘其他专项稿。认可壳只继承 `board.png` 的布局与信息层级；星空、皮革、拟物车厢和复杂图标不进入工作低保真，视觉统一使用共享色板、简单几何伙伴和扁平按钮。

320 面板的棋盘纵向位置由 `panel_vertical_layout` 统一：题面行数少时（如 C17 的 6×4）在 HUD 底与工具区顶之间垂直居中，余量 24 px 以内保持 y=126 顶部锚点，使 7×7 母版像素不变。棋盘宽度始终按题面列数居中。
