# 船舱拼装 · 机库高清母版

[无字机库原画](hangar-master.png) · [两档整屏回拼](../../concepts/packing/p04-hangar-master-review.png) · [P04 小屏两档提示](../../concepts/packing/p04-hints-320.png)

原画为 1440×3312，布局以 720×1280 的 9:16 核心框为基准。背景、船壳、角色、文字与提示纸签在回拼时各自绘制。此母版用于微信 P04 和 Godot P01，两个题面分别按实际棋盘与人数回拼。

| 区域 | 原画坐标 (x, y) | 尺寸 |
| --- | --- | --- |
| 上方接景 | (0, 0) | 1440×376 |
| 9:16 核心框 | (0, 376) | 1440×2560 |
| 下方接景 | (0, 2936) | 1440×376 |

核心布局坐标 `(x, y)` 对应原画像素 `(2x, 376 + 2y)`。原画等比居中取景。320×568 取原画 y=378 至 y=2934，390×844 约取 y=98 至 y=3214。

P04 的前景控件沿用认可布局。下列坐标是各视口左上起算的设计像素。坡道影和候船台承托随前景放置。

| 部件 | 320×568 | 390×844 |
| --- | --- | --- |
| 船壳外框 (x, y, w, h) | (5, 112, 310, 216) | (4, 141, 382, 317) |
| 4×3 棋盘 (x, y, w, h) | (60, 151, 200, 150) | (71, 228, 248, 186) |
| 候船口袋 (x, y, w, h) | (11, 399, 298, 100) | (14, 582, 362, 172) |
| 工具行 (x, y, w, h) | (19, 508, 282, 44) | (26, 776, 338, 52) |

320×568 的两档提示纸签共用 (12, 332, 296, 56)，展开时纸签底边到候船标题上缘为 8 px。[P04 正式入口浏览器适配层验收](../../../docs/review/gameplay/packing/development-handoff.md#p04-机库接入)记录实际触控与资源构建，复杂舱型和微信实体设备另行验证。

## Godot P01 回拼

复用本页无字母版与[透明船壳](../../concepts/packing/p04-harbor-cabin.png)的原始分辨率。船壳沿用 P04 的上下分片，保留完整轮廓、舷窗和坡道，坡脚叠接触影。P01 的 2×2 方格居中装在舱口，左右暗色导槽为固定结构。顶部目标签沿用 [board.png](../../../docs/game-design/gameplay/packing/ui-art/board.png) 的船徽、任务、计数三栏。小屏候船口袋保留 100 px 和自带标题签，导航与单行工具用原交互触区。 [Godot 绘制与布局](../../../godot/scenes/packing/packing_board.gd) · [P01 动效交接](../../motion/packing/p01-boarding.md)

## 原画来源

采用[认可的无字色稿](../../concepts/packing/p04-hangar-polished-background.png)确定构图。用内置 imagegen 分带重绘，四个分带均以 1464×1074 原生输出。生产原画以定稿几何为底，对位合入新绘的屋梁、拱门与石板细节。画布最上、最下的新增接景各 117 px 来自分带重绘。相邻分带在原画 y=752、1504、2256 开始交叠 304 px，边界附近降低重绘细节的混合权重以衔接原有梁线与砖缝。原画 PNG 的 SHA-256 为 `cf1a30f212dfd939997c6f973b01a37896a546f3217aef290dbe068a4483af5b`。

### 重绘提示词

**屋梁和屋顶**

```text
Edit this precise raster crop for production art, roof. The reference crop is 1440×1056 and carries the locked geometry for the same part of a full portrait painting. Preserve the exact crop, field of view, anchor, existing design, light direction, materials and border continuity. Deliver one full-bleed 1440×1056 landscape tile with newly painted native-resolution material detail. It will overlap other crops of the same art, so keep each seam, post, light and object where it is. The first 117 pixels (11.1%) are a temporary flat strip. Paint those first pixels as a proper continuation of the dark blue green overhead rafters and shadowed sides. Extend the source diagonals naturally upward. Preserve the existing roof apex, every silhouette, and all boundaries below that strip. Strengthen only close fine terracotta chips and fine directional oak fibers with controlled strokes. The material aesthetic is a polished hand-painted warm space harbor, matte historically textured stone and painted wood, nuanced cool blue ambient and muted amber. Fine directional, hand-placed texture. Use detail appropriate to painted original art, no oversharpened photograph, no global grade, no reframing, no extra scene elements, absolutely no words, guides, UI, sprite or watermark.
```

**拱门和舱内**

```text
Edit this precise raster crop for production art, interior. The reference crop is 1440×1056 and carries the locked geometry for the same part of a full portrait painting. Preserve the exact crop, field of view, anchor, existing design, light direction, materials and border continuity. Deliver one full-bleed 1440×1056 landscape tile with newly painted native-resolution material detail. It will overlap other crops of the same art, so keep each seam, post, light and object where it is. Keep exact same blue-green arch and bolt positions, blue opening, posts and the only warm amber lamp. Retain all object shapes and lighting. Repaint subtle real oak grain along the dark boards and fine satin metal details where they are present in the source. Keep large dark planes quiet. Add a few exquisite close marks to the stone frame. Avoid extra objects or bolts. The material aesthetic is a polished hand-painted warm space harbor, matte historically textured stone and painted wood, nuanced cool blue ambient and muted amber. Fine directional, hand-placed texture. Use detail appropriate to painted original art, no oversharpened photograph, no global grade, no reframing, no extra scene elements, absolutely no words, guides, UI, sprite or watermark.
```

**门槛和中段石板**

```text
Edit this precise raster crop for production art, threshold. The reference crop is 1440×1056 and carries the locked geometry for the same part of a full portrait painting. Preserve the exact crop, field of view, anchor, existing design, light direction, materials and border continuity. Deliver one full-bleed 1440×1056 landscape tile with newly painted native-resolution material detail. It will overlap other crops of the same art, so keep each seam, post, light and object where it is. Keep the floor-wall seam and the exact plants, timber and stone outlines at the upper corners. Keep the exact paving layout and position/brightness of the warm pool. Add restrained tactile high-resolution limestone/stone grain, shaded bevels and fine worn fracture lines to the EXISTING pavers, without growing contrast or changing their outlines. The material aesthetic is a polished hand-painted warm space harbor, matte historically textured stone and painted wood, nuanced cool blue ambient and muted amber. Fine directional, hand-placed texture. Use detail appropriate to painted original art, no oversharpened photograph, no global grade, no reframing, no extra scene elements, absolutely no words, guides, UI, sprite or watermark.
```

**前景石板**

```text
Edit this precise raster crop for production art, paving. The reference crop is 1440×1056 and carries the locked geometry for the same part of a full portrait painting. Preserve the exact crop, field of view, anchor, existing design, light direction, materials and border continuity. Deliver one full-bleed 1440×1056 landscape tile with newly painted native-resolution material detail. It will overlap other crops of the same art, so keep each seam, post, light and object where it is. The last 117 pixels (11.1%) are a temporary flat strip. Paint this area as a continuous continuation of the existing cold slate stone apron and seam perspective across the full width. Maintain all stone boundary shapes above that strip. Improve a few fine material details and seamlessly retain the quiet dark matte blue-violet floor. No new spotlight. The material aesthetic is a polished hand-painted warm space harbor, matte historically textured stone and painted wood, nuanced cool blue ambient and muted amber. Fine directional, hand-placed texture. Use detail appropriate to painted original art, no oversharpened photograph, no global grade, no reframing, no extra scene elements, absolutely no words, guides, UI, sprite or watermark.
```
