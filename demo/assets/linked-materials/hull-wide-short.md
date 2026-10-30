# 短宽舱体材质（6×3 双舱关）

2026-10-26。由内置 imagegen 生成，两轮。

- 运行时材质：`demo/assets/linked-materials/hull-wide-short.png`（1284×1225，RGBA）
- 几何参考：`demo/assets/linked-materials/hull-wide-short-guide.png`（叠在实际图上的切片图）
- 验收脚本：`python3 demo/assets/linked-materials/check-short-shell.py`
- 风格参考：`demo/assets/linked-materials/hull-wide.png`

## 用途

4×3 关和 6×3 关原来共用一张 `hull-wide.png`。舱口在源图里是 836×312（2.68:1），
运行时按关卡比例把它拉成屏幕上的开口：

| 关卡 | 屏幕开口 | 舱口纵向拉伸 |
| --- | --- | --- |
| 4×3 | 264×198（1.33:1） | 2.0 倍 |
| 6×3 | 264×132（2.00:1） | 1.34 倍 |

两侧框壁、框角、侧翼星徽都要跟着这股拉伸变形，6×3 的舱看起来被挤过一遍。
这张图把舱口按接近 2:1 重画一遍，材质语言和零件一件没动：奶白瓷壳 #fff6e0、
青绿珐琅 #2fb3a8、黄铜 #f2c265、暖琥珀灯、正中青绿徽章配象牙五角星、
穹顶下的青绿弧管、带青绿星徽的奶白侧翼、两台圆发动机、宽坡道配黄铜扶手。

## 实际素材规格（以文件为准）

- 画布 1284 × 1225
- 顶带 y 69–440（371 高）：穹顶、星徽徽章、青绿弧管、顶横梁
- 舱口 x 229–1054、y 440–876（825 × 436，1.89:1，运行时画成 2:1 的屏幕开口）
- 底带 y 876–1188（312 高）：宽坡道 + 两台引擎
- 左侧轨 x 0–229、右侧轨 x 1054–1284（侧轨在 y 740 再切一刀）
- 顶带竖向分段 x 0 / 372 / 402 / 882 / 912 / 1284
- 底带竖向分段 x 0 / 402 / 422 / 862 / 882 / 1284
- 舱口内部透明，整张图真实透明背景

## 运行时切片

`demo/linked-materials.js` 的 `HULL_SHELLS['hull-wide-short']`：

```
size:    1284 × 1225
top:    x [0,372,402,882,912,1284]  y [69,440]
bottom: x [0,402,422,862,882,1284]  y [876,1188]
left:   x [0,229]                   y [440,740] / [740,876]
right:  x [1054,1284]               y [440,740] / [740,876]
aperture: x 229–1054, y 440–876（运行时不画这块）
```

切片规则：装饰列统一缩放，两个肩部条吃掉高度差；侧轨下段（翼片、星徽、灯槽）
保持统一缩放，上段只留素面框壁。

选图规则：舱口宽高比 > 1.6 用这张（5×3 / 6×3 / 7×3 双舱关），否则用 `hull-wide`
（4×3）。缺图时自动回退，行为不变。

## 生成记录

- 第一轮：原样使用下面的提示词，输出 1435×1096，几何不符合，未采用。
- 第二轮：追加画布尺寸、舱口坐标、保留透明边距的纠正要求；保存为
  `hull-wide-short.png`，实际输出 1284×1225 RGBA。
- 几何没有落在提示词要求的 1341×1279 上，运行时切片表改为按实际文件量过，
  源图不再要求像素级对齐。
- 验收：`check-short-shell.py` PASS。舱口内侧只有抗锯齿毛边，运行时本来就不画
  舱口区域，不影响成像。

## 出图提示词

```text
Use case: style-transfer. Production sprite sheet for a small-screen puzzle game.

Reference 1 (hull-wide.png) is the APPROVED cabin shell art: keep its material
language and every piece of hardware exactly as drawn - soft sculpted cream
porcelain shell #fff6e0, turquoise enamel structure #2fb3a8, brass trim #f2c265,
warm amber window lights, the central teal badge with its ivory five-point star,
the big turquoise tube arch under the dome, the small cream side fins with teal
star emblems, the two round downward engine thrusters, the wide teal boarding
ramp with brass rails, the same rounded corners, the same rivets and the same
soft toy-like matte finish. Lighting stays from the screen upper-left.

Reference 2 (hull-wide-short-guide.png) is the STRICT geometry map drawn over
the approved short shell. Follow it exactly.

What changes against Reference 1: ONLY the cargo opening gets taller. The
frame's two side walls grow so the opening reads close to 2:1 instead of 2.68:1;
everything below the opening (the two engine thrusters, the boarding ramp, the
lower turquoise pods) moves down and keeps its exact size; the dome, the star
badge, the tube arch and the top rail keep their size.

The upper part of each side wall stays plain cream with no ornaments - the
runtime stretches that strip vertically. Put the vertical light slots, the
cream side fins and their teal star emblems in the LOWER part of the side
walls, around the guide's y 740 line and below, so they keep their proportions.

True transparent background and a truly transparent cargo opening. Exact
orthographic front view, no perspective distortion, no tilt. The opening
interior carries no detail, no text, no symbols. Single isolated hull asset
only, no words, no UI buttons, no characters, no tiles, no background scenery.
```

第二轮追加的纠正约束（保留备查）：

```text
CORRECTION / OUTPUT ACCEPTANCE: Render on the EXACT reference 2 canvas, 1341 pixels wide by 1279 pixels tall (nearly square, NOT a landscape canvas). Reference 2 controls all placement. Do not crop the canvas or resize the composition to fit the shell. Keep the transparent margins at top and bottom. The cargo opening MUST be at x=252..1088, y=431..849, exactly a 2:1 rectangle. Do not make a shallow panoramic opening. Top of dome remains at y=60; the boarding ramp ends at y=1181, leaving 98 transparent pixels beneath it. The previous attempt wrongly returned 1435x1096 and a shallow opening; do not repeat this. Preserve source hardware sizes; lengthen only the side-wall plain strips. Deliver an exact 1341x1279 RGBA PNG.
```

## 验收与构建

```sh
python3 demo/assets/linked-materials/check-short-shell.py
node assets/art/build-linked-native.mjs
```

源图只进仓库；包里是 1/4 缩放 + pngquant 的版本。资源预算：linked 分包上限
512 KiB，当前 229.5 KiB（本图 27.5 KiB）。
