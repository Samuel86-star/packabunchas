# 拼合星图 · UI 材质生成记录

使用 Codex 内置 ImageGen。首要视觉输入为 `style-anchor-concept.png`。制图台、托盘、纸材、珐琅另参照 `s01-390x844@2x.png`。

## brass-frame.png

Draw a single production game sprite of an empty portrait tabletop puzzle frame, isolated on true transparent alpha, matching the beautiful thick dark wood, inset worn brass angled measuring trim and four thick cast brass corner fittings of the attached hero image. Straight overhead orthographic view, no perspective skew, absolutely straight horizontal/vertical sides. Narrow delineated multilayer frame: rich dark brown wood outer rail with visible sculpted wood grain and deep edge, warm brushed old brass inset with an irregular precise unnumbered measuring rule, narrow warm highlights and real soft dark depth. Four brass overlapping cast L-shaped corner jackets with engraved arc ticks and 2 tiny rounded hammered rivets each. Keep caps mostly on the rails, because the central rectangular picture aperture must be absolutely empty transparent. No parchment, no picture, no pieces, no stars, no printed text or numerals. No backdrop. Symmetric mechanical structure, exactly one clean frame facing the camera, positioned as large as possible with generous margin at all sides. Portrait 3:4 outside dimension, crisp soft hand-painted bevels, corner metal physically wrapping rails. Edge bands approximately 5% of total frame width. Color and value of wood and bronze follow the star chart anchor - matte, rich, warmly aged, no high gloss. An elegant antique astronomical instrument frame rendered in warm physically shaded storybook 3D.

## saddle-tray.png

Draw a single empty and completely UNLETTERED tabletop tray game sprite for the provided star chart. Straight overhead orthographic, matching the large chestnut stitched tray frame in the style anchor and Star Letter S01. Outer shape a wide 3.15:1 rounded oblong rectangle with a deep, substantial chestnut brown saddle-leather rolled cushion rim, one fine continuous path of tan saddle stitches near edge and four realistic round dark brass rivets at corners, visible muted scuffed leather grain and contact shadows. The face in the inner depression is bare matte warm caramel tawny old vellum with restrained fibrous tooth, naturally browned edges especially under lip, lighter center, empty and smooth. The width of border plus inner recess bevel is only about 5% of short side on long sides, more material at the four corners. No plaque, text, game pieces, numbers, dot icons, tags, emblems, navigation, overlays. Exactly one centered horizontal object with modest even padding, real alpha outside. The full tray is parallel to the screen, its rails are reliably straight, consistent corner radius and no perspective tilt. Dimensions wide enough for narrow mobile game row. Antique leather and brass rendered with material depth and softness, hand-painted miniature matching attached photos, finish clean and handsome. Leave the center visually quiet.

## parchment-atlas.png

Production material atlas with exactly THREE SEPARATE fully rectangular miniature parchment plates, separated with large empty space, on real transparent alpha; no captions, labels, marks or text. All overhead facing camera and without perspective. Match the material finish of the attached wooden nautical star chart and S01. First TOP object: a WIDE 5.8:1 blank thick butter cream / caramel antique vellum label, rounded subtly, worn browned edge gradient with narrow rounded warm contact lip. No outer hardware on this first object. Second MIDDLE object: a WIDE 5.8:1 blank warm cream parchment plaque with two small hammered copper rivets centered at left and right ends ONLY (both rivets embedded in the plate), not anywhere in center. Third BOTTOM object: big tall 3:4 plain flat unmarked caramel vellum/paper mat panel (perfectly square corners and straight edge), smooth laid-paper texture, subtle warm age mottling, muted but clearly warm tawny tone, slightly darker from thin recessed edges. The margin and blank space must be generous between pieces and on canvas edge. Image arrangement portrait, 3 stacked separable shapes, each entire shape within frame. Fine parchment fibers, depth primarily at rounded bevel, no excessive scratches, no wet shine. The objects themselves are art source for PNG slices and must be completely blank. No additional objects, characters, font, letters, numerals, compass marks or ornate illustrations. Carefully hand-painted authentic antique paper materials, warm star-fable miniature.

## enamel-disk.png

Produce one blank antique compass-like dark teal enamel round pushbutton for the attached hand-painted nautical star chart miniature. Circular face exactly centered and square-on overhead, dark petrol blue-green vitreous enamel, subtle fine aged brushed texture with no reflections like plastic, ring of substantial beveled oxidized brass with finely modeled narrow warm highlight at upper right and dark recoverable shadow on opposite bevel. Clean rounded edge, old high quality craftsmanship. Across face equally dark and empty for a separate ivory arrow icon. ONE round button, true transparent alpha outside, ample padding, full shape. No glyph, no central hardware or studs, no type, no glow, no grid, no extra shapes, no shadow cast onto an external ground. Texture and dimensional lip exactly match the warm, tactile UI in the attached target visual and S01 enamel design.

## 「星盘启明」三件增量：精确几何与同源铜材质

这三件由 `build.py` 的 `ceremony_effects()` 作者化生成，没有调用新一轮 ImageGen，也未修改上述母版。外刻度环和内双弧从现有 `enamel-disk.png` 黄铜环带采样真实绘画颜色、做旧纹理和方向光，映射到三倍采样的独立仪器轮廓后抗锯齿缩回 2×。几何与阴影可编辑、输出可复现。

- 外环 512×512：96 等分刻度位置；每个方位预留三分位给一颗四角星，余 84 条细刻度。两条同心边、四向星标和浅铜压边，中央透明。
- 内弧 448×448：两段 270° 铜仪轨反向错口，四枚端部铜销与两组共八颗星座点；不新增文字或数码界面纹理。
- 扫带 256×512：相对竖直线 30°，下左至上右的奶油暖金光带，以高斯亮芯和宽柔晕叠加 alpha；四边 smoothstep 羽化至零，v2 亮芯 `#FFF0C8` alpha 0.78、两侧 `#E8A842` alpha 0.45，禁止纯白硬边或整屏闪白。沿用既有 `effects()` 光学切片的确定性生成方式。

运行 `python3 art/ui/star-chart-puzzle/source/build.py --ceremony-only` 重建双星盘、扫带与火漆星章；原 16 件先验证清单 SHA-256 并保持字节不变。缩放、旋转、透明度与裁切由 Godot 独立调度，PNG 不烘焙任何运行状态。

## v2 实体观星火漆星章与晨光强化

依照 `art/motion/star-chart-puzzle/j04-motion.md` §§3–6 制作。明确沿用确定性作者化配方，没有发起新的生成调用。`observatory_seal()` 在 3 倍采样画布上定义不规则手工压蜡边界、圆润蜡唇、凹陷印面、嵌入式黄铜双环和八角观星星盘；蜡的细微笔触取自 `parchment-atlas.png`，金属做旧色纹取自 `enamel-disk.png` 铜环带。朱红蜡面保持哑光，左上暖光、右下暖暗压边；烫金星芒有明暗浮雕面，不含文字。透明 RGBA 256×256；动效在卡面右上使用 48／58 逻辑 px。

`ceremony_sheen()` 独立保留 30° 轴线，将亮芯与光晕按色彩和透明度插值，避免叠加烧白；中心 `#FFF0C8` alpha 0.78，外围 `#E8A842` alpha 0.45，四边 smoothstep 衰减为透明。`--ceremony-v2-only` 只改这两件并更新 manifest 和 SHA，保留既有双星盘及其他 PNG 的原始字节。
