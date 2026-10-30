# 紫色 L 伙伴生产材质

此目录名称沿用现有资源路径。四个朝向已用于正式关卡，与 [全员材质](../crew-family/README.md) 共同构成生产素材；微信由 build-linked-native.mjs 生成优化版本。图像保持屏幕左上受光，Canvas 按实际格子轮廓裁切，碰撞不由图片决定。

|文件|像素尺寸|占用格（x,y）|生成文件标识|
|---|---|---|---|
|turn-0.png|1054×1493|(0,0),(1,0),(0,1),(0,2)|exec-6a858fe8-8e5f-4d76-872a-b056bc02df9b.png|
|turn-1.png|1493×1054|(0,0),(1,0),(2,0),(2,1)|exec-85aaa48d-0493-411f-b8f7-c8df8cba99fb.png|
|turn-2.png|1024×1536|(1,0),(1,1),(0,2),(1,2)|exec-4fda4feb-b9bb-4371-9e84-c2459bc6130b.png|
|turn-3.png|1493×1054|(0,0),(0,1),(1,1),(2,1)|exec-403aea4b-5e8b-4afc-9806-8cf4d13ea56a.png|

原始输出目录：`/Users/maerun/.codex/generated_images/01a1629f-39e4-7be2-bc7a-6204e7e11a08/`。

材质参考：`assets/art/reference/concepts/xingji-pinke-play-direction.png`。轮廓参考使用现有 `orient` 与 `cellContourCommands` 绘制的等宽格子 L；四张 guide PNG 保存在本目录。光线按屏幕左上方处理，非直接旋转同一张贴图。

## 最终提示词

先生成 turn-2，引用 `guide-2.png` 和原概念图：

```text
Reference 1 is a STRICT silhouette/registration template. Reference 2 is material reference. Turn ONLY the purple shape in reference 1 into the reference-2 companion's softly sculpted satin vinyl toy BODY, no face. Preserve the template's exact aspect ratio, equal unit thickness and occupied silhouette: RIGHT vertical column three squares tall, one LEFT foot at bottom; bounding box exactly 2:3. Keep the body in the same position relative to the canvas with the same margins. Remove all dark teal background to real transparent alpha. The empty upper-left notch must be fully transparent. Soft lavender, broad rounded bevels, slightly convex face surface, gentle upper-left light, subtle lower purple thickness and close contact shadow. Polished hand-painted toy render, NOT glossy neon, NOT metallic. No glowing halo whatsoever, no purple fog, no environment, no background, no thick black outline. Rounded corners may be softened without changing arm thickness or overall dimensions. Seamless body without cell borders. NO face, NO eyes, NO cheeks, NO mouth, NO accessories, no text. Only one precisely aligned isolated body sprite.
```

其他三个朝向引用对应 guide 与 turn-2 原图。完整公共提示词（将 `{ORIENTATION}` 替换成下列对应文本）：

```text
Create one faceless purple L-puzzle toy BODY sprite. Reference 1 is the EXACT target geometry and orientation. Reference 2 is the same toy's MATERIAL reference only; do not copy its orientation. Preserve reference 1 silhouette, arm thickness, occupied grid squares, proportions and margins exactly. This orientation is {ORIENTATION}. Replace flat purple with matching softly convex lavender satin vinyl, soft curved bevel, upper-left light, subtle purple bottom thickness and close contact shadow. No face, no eyes, no cheeks, no mouth. No cell seams, no outline, no accessories or text. True transparent background and transparent missing cells, remove dark teal guide background. No colored fog or halo. Light ALWAYS from screen upper-left, do not simply rotate or mirror existing lighting. Shape MUST fill the same four equal unit squares as reference 1.
```

- turn-0: `two-column three-row grid occupied (0,0),(1,0),(0,1),(0,2), a LEFT tall column with a RIGHT foot at TOP`
- turn-1: `three-column two-row grid occupied (0,0),(1,0),(2,0),(2,1), a long TOP bar with a foot DOWN at RIGHT`
- turn-3: `three-column two-row grid occupied (0,0),(0,1),(1,1),(2,1), a long BOTTOM bar with a foot UP at LEFT`
