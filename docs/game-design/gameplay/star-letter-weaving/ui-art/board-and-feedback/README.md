# 星讯编织台 · 局内母版与纸卡反馈

[美术基准](../board.png) · [已确认的产品稿](../../planning/README.md) · [生成源图与提示](../../../../../../assets/art/journal-source/play/star-letter-weaving/review-materials.prompt.md)

用户已认可本轮三张稿，作为[后续状态美术](../onboarding-hints-and-reading/README.md)的母版。

托盘标题按后续明确修正执行。320 和 390 均采用 [board.png](../board.png) 的托盘上沿居中铭牌。下方小屏整页仍记录首轮排版，其中的左上标题已被该修正替代。见[布局与验收要求](../../../../../dev/gameplay/star-letter-weaving/ui-handoff/layout.md)。

| 认可稿 | 图中内容 |
| --- | --- |
| [390×844 整页](s01-4of7-390x844.png) | S01 初局。A–D 纵向预置，E–I 同页显示。 |
| [320×568 整页](s01-4of7-320x568.png) | 同一初局独立排版。纸面外框 280×254，E、F、G 完整可见，H 露出 15 px，托盘以两枚只读圆点示意分页。 |
| [纸卡、接缝与拖放反馈](card-seam-drag-feedback.png) | 六个局部，涵盖选中、转向、可放虚影、重叠、双格匹配和符号错配。 |

## 2× 高清单帧

| 认可稿 | 原排版 2× 导出 |
| --- | --- |
| S01 初局 4/7 | [320×568 小屏（640×1136 PNG）](frames-2x/s01-4of7-320x568.png) · [390×844 标准屏（780×1688 PNG）](frames-2x/s01-4of7-390x844.png) |
| 纸卡与拖放反馈 | [选中纸卡](frames-2x/feedback-selected.png) · [转向 90°](frames-2x/feedback-turned.png) · [可放虚影](frames-2x/feedback-ghost.png) · [重叠回位](frames-2x/feedback-overlap.png) |
| 接缝反馈 | [双格接对](frames-2x/feedback-match.png) · [一格图案不同](frames-2x/feedback-mismatch.png) |

## 设计依据

两张整页以[小屏局内目标稿](../../planning/board-states/s01-4of7-320.png)的普通编辑态为基准，首教信签另属后续状态。4/7 表示纸面数量，三条合法接缝各以两枚铜夹标记。无选中时转向禁用，无历史时撤销禁用，译读保留入口。

版面和卡面由静态预览按 [S01 牌组与初始位置](../../../../../../demo/phase-one/signal-levels.js)绘制。规则检查确认 E 偏一格可落位、与 D 重叠一格会拒绝、E 正对 D 的两格都匹配、H 正对 D 的第二格错配。错配图取七张排布译读后的 D/H 局部。

对应产品宪章的可读、可控与可恢复。符号在各自格内，落位虚影、双铜夹及错配位置分别表达占格、接缝和诊断。已打开两档原尺寸 PNG 和反馈对照图检查排版。当前交付为评审设计，实际触区、微信安全区、动效及真人理解留待后续阶段验证。
