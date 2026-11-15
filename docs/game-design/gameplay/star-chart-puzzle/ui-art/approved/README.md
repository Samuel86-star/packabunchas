# 拼合星图 · 已认可整页参考

原始像素整页及流程对照。图中的计数、文案和状态用于比对，游戏需要从题面及真实状态生成。布局与交互要求见[研发交接](../../../../../dev/gameplay/star-chart-puzzle/ui-handoff/README.md)。

## 开局、容量与查看全图

- J04 开局 [320×568](opening/j04-320x568.png) · [390×844](opening/j04-390x844.png) · [同片待拼、选中、预览、落位及撤销](opening/j04-piece-states.png)
- J21 20 片 [小屏总图](navigation/j21-capacity-320x568.png) · [首页](navigation/j21-capacity-01-320x568.png) · [第 2 页](navigation/j21-capacity-02-320x568.png) · [末页](navigation/j21-capacity-03-320x568.png)
- J04 查看全图 [小屏总图](navigation/j04-reference-flow-320x568.png) · [打开前](navigation/j04-reference-01-320x568.png) · [查看全图](navigation/j04-reference-02-320x568.png) · [收起后](navigation/j04-reference-03-320x568.png)

J21 容量与 J04 查看全图的独立整页已评审尺寸为 320×568。390 的容量与全图入口以小屏的交互结构和标准屏母版推导，标准屏五步说明有对应局部示意。

## J01 · 首教与三层提示

[两档整页总图](teaching-and-rotation/j01-paired.png)

| 状态 | 320×568 · 34 px | 390×844 |
| --- | --- | --- |
| 首教 | [单帧](teaching-and-rotation/frames/j01-01-320x568.png) | [单帧](teaching-and-rotation/frames/j01-01-390x844.png) |
| 收起首教 | [单帧](teaching-and-rotation/frames/j01-02-320x568.png) | [单帧](teaching-and-rotation/frames/j01-02-390x844.png) |
| 观察 | [单帧](teaching-and-rotation/frames/j01-03-320x568.png) | [单帧](teaching-and-rotation/frames/j01-03-390x844.png) |
| 关系 | [单帧](teaching-and-rotation/frames/j01-04-320x568.png) | [单帧](teaching-and-rotation/frames/j01-04-390x844.png) |
| 具体一步 · 待揭示 | [单帧](teaching-and-rotation/frames/j01-05-320x568.png) | [单帧](teaching-and-rotation/frames/j01-05-390x844.png) |
| 具体一步 · 已揭示 | [单帧](teaching-and-rotation/frames/j01-06-320x568.png) | [单帧](teaching-and-rotation/frames/j01-06-390x844.png) |

## J07 · 旋转与回弹

[两档整页总图](teaching-and-rotation/j07-paired.png)

| 状态 | 320×568 · 34 px | 390×844 |
| --- | --- | --- |
| 选中 | [单帧](teaching-and-rotation/frames/j07-01-320x568.png) | [单帧](teaching-and-rotation/frames/j07-01-390x844.png) |
| 错向中性预览 | [单帧](teaching-and-rotation/frames/j07-02-320x568.png) | [单帧](teaching-and-rotation/frames/j07-02-390x844.png) |
| 回弹 | [单帧](teaching-and-rotation/frames/j07-03-320x568.png) | [单帧](teaching-and-rotation/frames/j07-03-390x844.png) |
| 顺转归正 | [单帧](teaching-and-rotation/frames/j07-04-320x568.png) | [单帧](teaching-and-rotation/frames/j07-04-390x844.png) |
| 正确中性预览 | [单帧](teaching-and-rotation/frames/j07-05-320x568.png) | [单帧](teaching-and-rotation/frames/j07-05-390x844.png) |
| 正确落位 | [单帧](teaching-and-rotation/frames/j07-06-320x568.png) | [单帧](teaching-and-rotation/frames/j07-06-390x844.png) |

## J04 · 菜单、重玩与续局

[两档整页总图](session-and-completion/menu-replay.png)

| 状态 | 320×568 · 34 px | 390×844 |
| --- | --- | --- |
| 菜单 | [单帧](session-and-completion/frames/menu-replay-01-320x568.png) | [单帧](session-and-completion/frames/menu-replay-01-390x844.png) |
| 直接重开 | [单帧](session-and-completion/frames/menu-replay-02-320x568.png) | [单帧](session-and-completion/frames/menu-replay-02-390x844.png) |
| 撤销恢复 | [单帧](session-and-completion/frames/menu-replay-03-320x568.png) | [单帧](session-and-completion/frames/menu-replay-03-390x844.png) |
| 新局写入失败 | [单帧](session-and-completion/frames/menu-replay-04-320x568.png) | [单帧](session-and-completion/frames/menu-replay-04-390x844.png) |
| 回最近确认旧局 | [单帧](session-and-completion/frames/menu-replay-05-320x568.png) | [单帧](session-and-completion/frames/menu-replay-05-390x844.png) |
| 无感续局 | [单帧](session-and-completion/frames/menu-replay-06-320x568.png) | [单帧](session-and-completion/frames/menu-replay-06-390x844.png) |

## 五步玩法说明

[两档整页总图](session-and-completion/five-step-guide.png)

| 状态 | 320×568 · 34 px | 390×844 |
| --- | --- | --- |
| 看全图 | [单帧](session-and-completion/frames/five-step-guide-01-320x568.png) | [单帧](session-and-completion/frames/five-step-guide-01-390x844.png) |
| 选片与翻页 | [单帧](session-and-completion/frames/five-step-guide-02-320x568.png) | [单帧](session-and-completion/frames/five-step-guide-02-390x844.png) |
| 选中后旋转 | [单帧](session-and-completion/frames/five-step-guide-03-320x568.png) | [单帧](session-and-completion/frames/five-step-guide-03-390x844.png) |
| 拖放与撤销 | [单帧](session-and-completion/frames/five-step-guide-04-320x568.png) | [单帧](session-and-completion/frames/five-step-guide-04-390x844.png) |
| 按需使用提示 | [单帧](session-and-completion/frames/five-step-guide-05-320x568.png) | [单帧](session-and-completion/frames/five-step-guide-05-390x844.png) |

## J04 · 完成与回执

[两档整页总图](session-and-completion/completion.png)

| 状态 | 320×568 · 34 px | 390×844 |
| --- | --- | --- |
| 末片待拼 | [单帧](session-and-completion/frames/completion-01-320x568.png) | [单帧](session-and-completion/frames/completion-01-390x844.png) |
| 中性预览 | [单帧](session-and-completion/frames/completion-02-320x568.png) | [单帧](session-and-completion/frames/completion-02-390x844.png) |
| 完整航图 | [单帧](session-and-completion/frames/completion-03-320x568.png) | [单帧](session-and-completion/frames/completion-03-390x844.png) |
| 确认中 | [单帧](session-and-completion/frames/completion-04-320x568.png) | [单帧](session-and-completion/frames/completion-04-390x844.png) |
| 完成回执 | [单帧](session-and-completion/frames/completion-05-320x568.png) | [单帧](session-and-completion/frames/completion-05-390x844.png) |

[参考图尺寸、来源和 SHA-256](manifest.json)
