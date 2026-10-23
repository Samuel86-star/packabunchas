# 联动试玩材质 · 2026-10-23

当前版本已切换为用户批准的一体登船机台：`boarding-console.png`。完整生成提示词、来源及运行时切分说明见 [boarding-console.md](boarding-console.md)。下文保留历史材质记录；`deck.png`、`console-key.png`、`cream.png`、`gold.png` 已不在当前联动页加载。

用户要求参照第一版关卡概念图提升待命区、撤销/旋转/提示按钮的质感。
参考：`docs/secondary-development/assets/concepts/xingji-pinke-play-direction.png`。
使用内置 image_gen 工具生成，未使用 CLI/API fallback。透明 PNG 原样保存，运行时裁切透明留白并分段绘制，没有覆盖原有正式素材。

- `deck.png`：青绿登船平台；原文件 exec-8ef6d66f-b35f-49b4-aed8-f3c38275834d.png。
- `cream.png`：撤销/提示共用奶油白珐琅按钮；原文件 exec-18780822-7f88-4e90-a474-9f921c5133ee.png。
- `gold.png`：旋转暖金按钮；原文件 exec-ffbfd016-37c2-4ab7-bbba-add3a8905a00.png。

三个素材只由浏览器联动目录加载，不进入微信正式30关资源清单。文字、图标、禁用和按压状态仍由代码绘制；素材尚未加载或加载失败时使用原有矢量备用绘制。源图共约4 MiB；本轮未进行微信资源压缩和真机内存验收。

## 最终提示词

### deck.png（参考：原始概念图）

Use case: style-transfer. Production game UI sprite, not a mockup. Reference image is the approved game's material/style reference. Create ONLY its empty teal boarding platform (the tray near the bottom of the reference), isolated on real transparent background. No spaceship, no characters, no text, no icons, no buttons, no star background. Wide horizontal rounded rectangular platform, approximately 2.7:1 width/height, aligned top and bottom edges, near-orthographic overhead frontal view with only shallow visible front thickness. Faithfully match the reference's richly rendered sculpted turquoise enamel structure, cream porcelain corner bumpers, brushed gold fasteners, four subtle warm amber inset lamps, broad soft painted highlights and ambient occlusion. Thick dimensional rounded beveled rim, believable toy spacecraft material. Large calm uninterrupted dark teal flat interior for live draggable puzzle pieces: interior occupies about 84% width and 70% height; no divisions. Keep edges straight for nine-slice scaling; corners and lamps concentrated near the four corners, centre edge segments plain and repeatable. Crisp polished game production art, highly detailed but not dirty or worn. Platform fully visible, tightly framed with small uniform transparent margin. No cast shadow outside sprite, no text whatsoever.

### cream.png（参考：原始概念图）

Production game UI sprite. Reference is style reference only. Create ONE blank ivory porcelain pill button matching the reference game's bottom cream buttons. No words, symbols or icons. Horizontal rounded capsule 2.5:1 aspect ratio, straight-on front, shallow dimensional front edge. Rich sculpted cream enamel, broad soft upper white highlight, warm buttery ivory lower bevel, restrained fine brass seam, narrow dark teal underside with soft ambient occlusion. Beautiful rounded physical toy spacecraft control, premium polished painted illustration, not a flat vector gradient. Clean empty face for live Chinese label and icon. True transparent background, tightly framed with small even margin, no large outside shadow. Only one button.

### gold.png（编辑目标：cream.png）

Edit the single blank game button into its warm golden yellow primary-action variant. Preserve exactly the same capsule shape, position, canvas proportions, polished dimensional enamel material, teal underside and narrow brass seam, transparent background. Change only the ivory face to rich honey-yellow enamel with pale golden cream highlights and amber lower bevel. No words or symbols. One button only.

## 用户否定上一版后的重做 · 2026-10-23

当前使用 `deck.png`、`cream.png` 与新 `hull-wide.png`。`gold.png` 保留为历史源素材，已停止加载和使用；三个工具统一奶油白，禁用不再把整个底色压暗成灰褐色。

`hull-wide.png` 是内置 image_gen 依据同一概念图重新设计的横向船体，源文件 exec-45bf1ef0-9db9-4d33-9ff5-1425d3be39ee.png，原透明图直接保存。相比改装原竖船壳，新增完整高舱顶、下方双发动机和坡道。实际绘制保留各装饰完整等比段，只延展连接位置；小屏为可操作网格及待命区让出必要空间。

最终提示词（参考为原始局内概念图）：

Create one production game spacecraft frame sprite using this reference as style reference, NOT a screenshot. True transparent background and true transparent central opening. No words, no UI buttons, no characters, no tiles. Match the reference's soft sculpted cream porcelain, subdued turquoise enamel, amber lights, warm shadows and matte toy-like material, avoid mirror chrome or saturated neon. IMPORTANT: Redesign the body for a HORIZONTAL dual-cabin opening 7 units wide and 3 units tall. The inner opening must be a clean rectangular hole with straight horizontal and vertical sides, only slightly rounded corners, width/height exactly 7:3. The hole spans about 74% of full ship width. Despite this wide aperture the OUTER SHIP must remain a substantial tall rounded vessel, overall width/height about 1.15:1, NOT a flattened saucer or thin picture frame. A tall rounded upper dome with a large dimensional ivory five-point star on teal enamel, cream shoulders. The upper structure above the hole is about 34% total height. Below the hole show a generous 24%-height lower engine section and central boarding ramp, two visible downward thrusters. Narrow rounded teal side pods flanking the hole, small cream side fins, symmetrical. Front orthographic view with shallow depth, all three-dimensional details stay intact and not squashed. Crisp clean alpha silhouette, tightly framed, entire spaceship visible. Single isolated empty hull asset only.

伙伴沿用动态形状，以Canvas连续轮廓绘制圆角、内凹高光、底部厚度、柔和投影和脸部；没有将概念图人物直接截成固定图片。它们仍需兼容所有旋转形状与触摸格子，不能把通过行为检查解释为已达到概念图美术质量。

## 仪表按键材质 · 2026-10-23

用户仍不满意胶囊按钮的质感，三个工具现在统一使用 `console-key.png`。旧cream/gold保留源文件但不再加载。新图来自内置image_gen，透明PNG原样保存，未做离线编辑；来源exec-7e30e6d6-d870-4a0e-a6a3-6d066d8dfb96.png，2098×749，约1.4 MiB，仅浏览器试玩加载。运行时裁切透明边距并按九宫格绘制，文本/图标/状态独立绘制，加载失败使用同色备用绘制。

完整生成提示词：

Create one production-ready game UI button blank asset on transparent background. A refined miniature starship instrument key, face-on orthographic straight view, horizontal rounded rectangle aspect ratio 2.8:1 (NOT a pill). Entire button centered with small transparent margins. Face is cool ivory white satin ceramic coated metal, very restrained soft wide highlight across upper third, smooth almost flat central face with subtle material depth, rounded corners radius about 22% of height. Narrow polished desaturated champagne silver chamfer, thin dark petrol teal structural sidewall showing ONLY 4% height along bottom, tiny crisp inner bevel, clean tidy precision manufactured seams. No bright yellow or orange, no bulky gold border, no bubble shine, no gummy or plastic swollen face, no fake sparkle, no scratches, no screws, no science-fiction greeble. Lighting upper-left soft studio with restrained soft ambient occlusion. Premium approachable high quality stylized 3D game art, fits a friendly cream and teal spaceship. The wide central face is fully blank and calm to later overlay a dark teal icon and a two-character Chinese label in engine. NO text, NO icon, NO symbol, NO logo. Only ONE complete button, completely isolated with real transparent background, no mockup, no scenery, no extra samples. Render sharp and very high quality at 1536x1024 or wider, with the button itself occupying at least 90% of width; preserve generous enough transparent margin to keep the full silhouette visible.
