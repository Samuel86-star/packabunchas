# 星讯编织台 · 菜单、玩法说明与续局

[首轮认可母版](../board-and-feedback/README.md) · [第二轮认可稿](../onboarding-hints-and-reading/README.md) · [菜单与续局规格](../../planning/session-menu/session-menu.md) · [产品 PRD](../../planning/PRD.md#6-菜单直接重玩与无感续局)

用户已认可本轮九个小屏画面。规格入口见[三轮研发交接稿](../../../../../dev/gameplay/star-letter-weaving/ui-handoff/README.md)。

| 认可稿 | 图中内容 |
| --- | --- |
| [局内菜单](session-menu.png) | 暖纸单层菜单。音乐、音效、轻动效平铺，状态为开、开、关。「玩法说明」「重玩」并列，「继续游戏」是唯一回局主按钮。 |
| [三步玩法说明](gameplay-guide.png) | 单层独立弹窗，使用低保真中确认的步骤名、短句、示例标签、页点和页码。右上「×」与底部「继续游戏」直接回原局。 |
| [重玩与一次恢复](replay-and-restore.png) | 重玩后的 4/7 初局显示非模态「已重玩／恢复」。点恢复回 5/7 与托盘第 2 页。第三帧展示从重玩初局直接完成一次新摆放，恢复入口随之消失。 |
| [无感续局](quiet-resume.png) | 有有效记录时恢复 5/7 与托盘第 2 页，目标签短暂显示「已找回上次排布」。无有效记录时直接进 4/7 初局。 |

## 2× 高清单帧

每张 PNG 为 640×1136，按上方各组的阅读顺序排列。

| 流程 | 原排版 2× 导出 |
| --- | --- |
| 局内菜单 | [局内菜单](frames-2x/session-menu.png) |
| 三步玩法说明 | [选卡与摆放](frames-2x/gameplay-guide-1.png) · [对齐接缝](frames-2x/gameplay-guide-2.png) · [连通后译读](frames-2x/gameplay-guide-3.png) |
| 重玩与一次恢复 | [重玩后 4/7](frames-2x/replay-and-restore-replayed.png) · [恢复后 5/7](frames-2x/replay-and-restore-restored.png) · [首次新改盘后](frames-2x/replay-and-restore-edited.png) |
| 无感续局 | [有有效记录](frames-2x/quiet-resume-saved.png) · [无有效记录](frames-2x/quiet-resume-new.png) |

## 设计依据

每帧 320×568，沿用认可的水彩星空、暖纸、薄铜夹和皮革控件。局内纸面维持 280×254。玩法说明使用独立图例，局内背景与重玩、恢复、续局画面使用 S01 真实牌组。恢复和续局使用同一个 5/7 布局、朝向、取景和待选页。待选第 2 页完整显示 I 卡，左侧露出上一页末尾的 H 卡。

已逐帧查看原尺寸并核对文字和按钮。静态布局检查覆盖设置行高 44 px、相邻间距 8 px、说明关闭区域 44×44 px、主按钮高度 44 px、页点与页码、恢复入口及计数。对应产品宪章的可读、可控、可退出与可中断回归。实际点击、横滑、存档、微信安全区与其他尺寸留待研发和真机验证。
