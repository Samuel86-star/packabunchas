# 紫色 L 伙伴材质样板

后续：用户认可此方向后，其他伙伴已扩展为 [全员材质](../crew-family/README.md)。以下保留首轮单伙伴样板的制作记录；当前对照页与试玩已包含全员。

2026-10-23，内置 imagegen 模式，`transparent_background: true`。仅浏览器联动样板加载，未进入正式 30 关微信包。生成结果原样复制，未改写 PNG；Canvas 按实际格子轮廓裁切绘制，动态表情仍由游戏绘制。

## 文件与朝向

|文件|像素尺寸|占用格（x,y）|生成文件标识|
|---|---|---|---|
|turn-0.png|1054×1493|(0,0),(1,0),(0,1),(0,2)|exec-6a858fe8-8e5f-4d76-872a-b056bc02df9b.png|
|turn-1.png|1493×1054|(0,0),(1,0),(2,0),(2,1)|exec-85aaa48d-0493-411f-b8f7-c8df8cba99fb.png|
|turn-2.png|1024×1536|(1,0),(1,1),(0,2),(1,2)|exec-4fda4feb-b9bb-4371-9e84-c2459bc6130b.png|
|turn-3.png|1493×1054|(0,0),(0,1),(1,1),(2,1)|exec-403aea4b-5e8b-4afc-9806-8cf4d13ea56a.png|

原始输出目录：`/Users/maerun/.codex/generated_images/01a1629f-39e4-7be2-bc7a-6204e7e11a08/`。

材质参考：`docs/secondary-development/assets/concepts/xingji-pinke-play-direction.png`。轮廓参考使用现有 `orient` 与 `cellContourCommands` 绘制的等宽格子 L；四张 guide PNG 保存在本目录。光线按屏幕左上方处理，非直接旋转同一张贴图。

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

## 验收范围与后续

- `/demo/crew-material-lab.html` 对照现有程序材质与样板，四朝向、放大/31px 每格、18px 待命区尺寸、选中描边。
- `/demo/?sample=linked40&v=crew-material` 实际旋转与拖拽。碰撞、解法、布局与原来相同；纹理失败保留旧材质。
- 四张原始 PNG 合计约 5.3 MiB，属于美术试验素材。正式资源尺寸/图集/微信包预算与真机性能未在本轮解决；不能直接将此样板视为可发布素材。
- 浏览器验证通过只能证明功能与布局，不代表用户已认可美术质量。18px 每格下的精细度提升有限；其他伙伴仍是程序材质。
