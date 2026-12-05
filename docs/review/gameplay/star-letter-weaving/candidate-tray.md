# 星讯待选区 · Godot 验收

本轮按用户认可的低保真接入：名称与真实总剩余、完整纸卡单行、全显居中、纸内常驻操作短句、多页纸内右上只读圆点。单页无点或露边，多页保留真实邻卡与连续横滑；选中、首教收起和横滑均不隐藏操作文字，不增加学习态。

## 设计与运行来源

- [高保真设计稿](../../../../art/concepts/star-letter-weaving/s01/README.md)：独立静态 Canvas 复用生产纹理和真实题面合成，主稿为选中 E；与运行截图区分。
- [低保真及产品规格](../../../game-design/gameplay/star-letter-weaving/planning/board-states/board-states.md)。
- 原生运行入口：`godot/tests/capture_signal_tray.gd`；内存 Attempt（空存档路径），2× SubViewport，320×568／安全区 34 px 与 390×844／0 px。
- 实采输出 `/tmp/signal-tray-runtime/`：两尺寸 `s01-normal`、`s01-first-teaching`、`s01-selected-A/D/E/F`、`s01-turn-midpoint`、`s01-five-placed`，以及九卡容量示例的 `nine-page-0/1/2`；对应 JSON 保存真实几何、选中与视野。九卡图明确为容量夹具，不是 S01 正常开局。
- 原始 2× PNG 的托盘裁取含铭牌：320 `(40,690,560,244)`；390 `(24,1162,732,300)`。宽高分别是 560×244、732×300 原图像素。

## 几何与视觉检查

操作文字使用真实字形包围盒验证：完整留在浅色纸面，完整卡面和直立牌号下方至少 4 逻辑 px。圆点整体四周保留至少 3 px 纸面，分别验证铭牌、卡面和四角铆钉净空；单页卡组中心对齐且没有点或露边。相关断言在三布局的全部可达分页及选中状态执行。静态高保真两尺寸整页与原生选态、旋转中点、所有容量页、单双页变化均实际看图。

320 首教目标的裁切由本轮托盘加高暴露并加重：旧纸面下缘 366、窗口下缘 350，E 目标为 303–351；现行托盘上移 20 后窗口下缘 330。已复用视野相机自动向上平移两格，使完整 E 目标在窗口内留至少 5 px。自动对焦只改变临时视野，不写存档、不标记 started、不关闭首教、不增加动作或撤销记录；用户仍亲自拖 E。原格尺不缩小，上方 H 允许随真实纸面视野部分离屏。小屏五张已放图另外通过既有移纸展示 E 完整落点。

## 验证命令与范围

```sh
/Applications/Godot.app/Contents/MacOS/Godot --headless --path godot --script res://tests/signal_board_test.gd
/Applications/Godot.app/Contents/MacOS/Godot --headless --path godot --script res://tests/signal_attempt_test.gd
/Applications/Godot.app/Contents/MacOS/Godot --path godot --script res://tests/capture_signal_tray.gd -- /tmp/signal-tray-runtime
```

`signal_attempt_test` 已通过：S01–S30 见证／反例／恢复、初始转向与签名、持久化通关、重试、撤销续局及损坏记录保护。测试日志中的保存失败和损坏记录告警来自刻意注入。`signal_board_test` 与原生采图均退出 0；其范围含三尺寸输入、转向、首教、自动译读、返航与减动效。完整临时日志分别为 `/tmp/signal-tray-regression.log`、`/tmp/signal-attempt-regression.log`、`/tmp/signal-tray-capture.log`。交互测试退出仍报告 3 个 ObjectDB 实例未释放警告，未作为功能通过证据忽略。

没有新运行素材、没有修改真实玩家记录；本轮未执行共享 sync/import，集成由主 Agent 串行执行。复用生产组件仍有运行引用，无可删除的孤立切件。实体手机与微信设备未验证。产品宪章对应自主操作、确定性反馈和安全试错：横滑不改盘面，转向保持真实符号关系，自动对焦不替玩家落卡。

## 执行版本

基于 Git HEAD `d7a53219cc880cba3ce3c6daba33bedd40d48233` 的未提交工作区；保留原有用户脏改。本轮关键文件哈希见同目录 `candidate-tray-inputs.json`。
