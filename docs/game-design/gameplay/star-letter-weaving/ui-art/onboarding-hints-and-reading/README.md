# 星讯编织台 · 首教、提示与译读

[首轮认可母版](../board-and-feedback/README.md) · [产品 PRD](../../planning/PRD.md) · [复用的材质和徽记来源](../../../../../../assets/art/journal-source/play/star-letter-weaving/review-materials.prompt.md)

用户已认可本轮修订稿，作为[后续局内界面](../menu-guide-and-resume/README.md)的共同视觉基准。

| 认可稿 | 图中内容 |
| --- | --- |
| [S01 首次引导](s01-onboarding.png) | 4/7 首次拖 E、5/7 接缝标注「两对都一样」、6/7「最后一张」、7/7 主动译读。只在首个节点给定具体卡和落点。 |
| [S01 分层提示](s01-layered-hints.png) | 同一个六张连通局面依次展示观察、关系、验证后可领取的一步。最后一帧展示玩家自己接好后的信签。 |
| [S03 译读失败与定位](s03-failure-location.png) | 失败牌面显示「纸面已标出」，随后展示原位 5+2 组、第二组在屏外、点「定位问题」后移到第二组。后两帧使用同一跨屏排布。 |
| [S03 翻牌与来信](s03-flip-and-letter.png) | 信封牌背、纸牌侧面、通过牌面、星港来信。来信页顶为「译读星讯」，展示实际七卡排布，使用正式航线出口「收好返航」。 |

## 2× 高清单帧

每张 PNG 为 640×1136，按上方各总图的阅读顺序排列。

| 流程 | 原排版 2× 导出 |
| --- | --- |
| S01 首次引导 | [4/7 第一次拖放](frames-2x/s01-onboarding-4of7.png) · [5/7 自己选下一张](frames-2x/s01-onboarding-5of7.png) · [6/7 最后一张](frames-2x/s01-onboarding-6of7.png) · [7/7 主动译读](frames-2x/s01-onboarding-7of7.png) |
| S01 分层提示 | [观察 1/3](frames-2x/s01-layered-hints-observe.png) · [关系 2/3](frames-2x/s01-layered-hints-relation.png) · [具体一步 3/3](frames-2x/s01-layered-hints-step.png) · [这一步已接好](frames-2x/s01-layered-hints-done.png) |
| S03 译读失败与定位 | [失败牌面](frames-2x/s03-failure-location-front.png) · [纸面原位 5+2](frames-2x/s03-failure-location-on-paper.png) · [第 2 组在屏外](frames-2x/s03-failure-location-offscreen.png) · [定位后](frames-2x/s03-failure-location-located.png) |
| S03 翻牌与来信 | [信封牌背](frames-2x/s03-flip-and-letter-back.png) · [纸牌侧面](frames-2x/s03-flip-and-letter-edge.png) · [通过牌面](frames-2x/s03-flip-and-letter-front.png) · [星港来信](frames-2x/s03-flip-and-letter-letter.png) |

## 设计依据

每格为 320×568 静态设计。局内纸面维持 280×254。托盘铭牌按后续修正放在上沿中央。顶部信签覆盖目标签时，纸面张数显示于铭牌下方的托盘中部固定槽，提示层级留在信签。小屏设计检查覆盖首教落点、具体一步落点、计数和翻页圆点、信签两行文字、52×52 的关闭区域及其与主操作的 16 px 间隔。开局示意取景留出 E 的三个完整格位，5/7、6/7 的示意取景保留末端接缝及下一张操作余量。

按现有规则核对 S01 的三步真实回放及提示求证。六张连通局面验证得到把 G 接到 F 下方的一步。S03 使用[真实反例与恢复回放](../../../../../../demo/phase-one/signal-levels.js)，失败有七张、两组和五条正确接缝，修复后七张以六条正确接缝相连。跨屏稿使用[定位规格](../../planning/signal-reading/signal-reading.md#跨屏定位和分组标记)给出的屏外坐标，镜头移动前后牌面相同。信文使用[已确认低保真图](../../planning/signal-reading/signal-reading-design.png)中的三句。

对应产品宪章的可读、可控与可恢复。首教之后由玩家自己比对，提示一次只揭示一个经验证的动作，译读失败给出可定位的问题并保留盘面，成功来信展示玩家完成的真实连接。本轮看过四张分镜及关键原尺寸画面。实际触控、动效时间、微信安全区和其他尺寸留待后续验证。

## 未接上纸签

从两档 S01 目标稿原排版补绘的 2× 静态状态稿。S01 的 F 卡已放下，实际为 6/7。卡侧的一行暖纸签与青色虚线一起指出要移动的卡，底部常驻提示仍在原位。再抓起该卡时，纸签立即收起。

| 状态 | 静态美术稿 |
| --- | --- |
| 320×568，底部 34 px，靠右下时将纸签换到卡片上方 | [2× 单帧](frames-2x/s01-placement-note-320x568.png) |
| 390×844，底部 0 px，纸签位于卡片右侧 | [2× 单帧](frames-2x/s01-placement-note-390x844.png) |
