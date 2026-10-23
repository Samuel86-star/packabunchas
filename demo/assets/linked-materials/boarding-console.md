# 一体登船机台材质

2026-10-23。由内置 image_gen 生成，不使用 CLI/API fallback。

- 用户批准的概念图：docs/secondary-development/assets/concepts/boarding-console-approved.png
- 运行时空白材质：demo/assets/linked-materials/boarding-console.png（1536×1024，RGBA）
- 原始概念输出：/Users/maerun/.codex/generated_images/01a1629f-39e4-7be2-bc7a-6204e7e11a08/exec-5bd1a0eb-beac-4927-aad6-78af16f5964a.png
- 原始材质输出：/Users/maerun/.codex/generated_images/01a1629f-39e4-7be2-bc7a-6204e7e11a08/exec-2b20795b-e90c-482c-bf27-69b8b9272d08.png

材质保留提示玻璃、空白铭牌、托盘、壳体和三枚空白键。linked-materials.js 在 Canvas 中按区域采样：提示屏、铭牌、托盘分别适配高度，安静的连接区域拉伸，按键独立九宫格绘制。文字、图标、伙伴以及提示标记均为原有运行时逻辑，未烘焙进图片。玻璃有效高度24 CSS px，整体头部36 CSS px，复用原有提示行和托盘上沿；未缩小船舱、伙伴或44px点击区域。仅用于浏览器联动样板，不进入当前提审30关包。

## 概念图完整提示词

```text
Use case: ui-mockup / stylized-concept.
Create ONE polished, complete concept image of a friendly interstellar boarding GAME CONSOLE for a mobile polyomino puzzle game. This is a close-up of the integrated waiting-tray machine, not a full game screenshot and not an arcade cabinet.
Reference image 1 shows the current separate waiting tray and button bar: redesign them into ONE continuous, compact physical object. Reference image 2 supplies the desired premium toy-like spaceship enamel finish, soft crew volumes, cream/teal/warm gold materials. Do not reproduce its full spaceship or phone UI.

Composition: landscape approximately 3:2, one complete machine centered and fully visible with generous outer margins, against a restrained deep teal starfield. Near-frontal orthographic camera. The crew tray is front-facing without perspective distortion; only the lower control console has a subtle forward slope and visible physical thickness. The upper status screen, center crew tray, and lower buttons MUST share continuous side walls and one outer cream-and-teal shell. No gap of background between these three zones. No floor-standing arcade body.
Hierarchy: a slim recessed mission display across the top (about 15% of usable inner height); a spacious central teal crew tray (about 60%); a softly sloped lower control ledge (about 25%). Make this compact enough to belong in the lower half of a phone game interface; do not waste space on giant casing.

Top: a dark smoked teal glass status screen sunk into the upper bezel with a fine champagne metal rim and restrained pale mint light. One concise, highly legible Chinese instruction: "右舱转一次". To its left, a custom cream clockwise curved arrow turning around a small outlined square, matching the cabin-turn graphic language, NOT an emoji. The screen is an integral device component, not a floating caption.
Middle: inset matte-satin teal tray. Small beautifully engraved cream lettering "待命区" on its upper left rim; compact integrated counter "已登船 2/6" on upper right. Four delightful rounded solid polyomino crew arranged with comfortable empty space and equal unit thickness: a lavender zig-zag tetromino, a coral horizontal three-cell bar, a sky-blue horizontal three-cell bar, a pink vertical three-cell bar. The two horizontal bars and the vertical bar are the SAME physical size rotated 90 degrees, with exactly equal thickness and equal length. Soft sculpted beveled edges, rich subsurface-like pastel bodies, broad controlled specular highlights, convincing ambient occlusion/contact shadows, small dark eyes and smiling mouths, subtle blush. Each has a single face. No individual cell grid lines. All crew comfortably inset from tray walls, never touching a label or shell; no giant toy overshadowing others.
Bottom: three equal substantial inset physical keys in individual shallow sockets built directly into the SAME lower console, with consistent rounded silhouettes, satin warm ivory ceramic-enamel faces, teal depth beneath, delicate champagne edge bevels, carefully crafted soft shadows. All three share a quiet cohesive palette. Exact labels left to right: "撤销", "旋转", "提示". Left icon curved undo arrow; center clockwise rotation arrow; right a simple five-point star. Icons are sculpted dark teal inlays, crisp and intentional, text dark teal, no emoji. Strong readability. The buttons feel tactile and custom-built, not flat web rectangles or cheap metallic clip art.

Finish: exceptionally refined casual-game 3D art, cream enamel structural shell, lustrous deep teal inset panels, warm champagne hardware, just a few tiny amber accent lamps, delicate seams and tiny fasteners. Broad rounded bevels, consistent upper-left soft lighting, elegant restrained reflections, subtle material microtexture. Friendly and premium, never grungy or photoreal industrial. Enough breathing room around controls, practical mobile touch spacing.
No annotations, no callout arrows, no watermark, no title outside machine, no joystick, no coin slots, no unrelated knobs, no rainbow buttons, no harsh yellow button, no excessive LEDs, no large empty band. Only the specified Chinese text. The single complete machine is the hero.
```

## 空白材质完整提示词

```text
Edit the supplied accepted mobile-game console concept into a production-ready BLANK UI MATERIAL, faithfully preserving the approved physical materials and object silhouette. Retain exactly ONE complete integrated machine: upper dark smoked teal mission display, middle spacious teal crew tray with two small blank embedded nameplates, lower subtly sloped console containing THREE identical blank warm ivory rounded rectangular physical keycaps. Preserve the lustrous teal enamel, cream structural sidewalls, restrained champagne metal rims, amber accent lamps, soft studio highlights, sculpted premium toy-like finish and shallow depth. Orthographic front-facing view, no skew, no exaggerated perspective. The three lower keys must be identical size and evenly spaced. All labels, numbers, Chinese characters, icons, dividing symbols INSIDE the screen, ALL crew characters and their shadows must be REMOVED completely and naturally filled with the appropriate clean glass / tray / keyface material. The display must be blank, all keycaps blank, both small nameplates blank. The tray is completely empty. Keep the machine itself complete and uncut with a little transparent padding. Remove the entire space/planet backdrop to genuine transparent background. No black background, no checker pattern baked into the pixels, no text, no symbols, no watermark. Single machine only, nearly filling the landscape canvas. Preserve original material quality rather than simplifying to flat vectors.
```

材质生成输入是上述用户批准概念图，transparent_background=true。旧 deck.png 和 console-key.png 保留作历史源素材，当前联动页面不再请求这两张图。

