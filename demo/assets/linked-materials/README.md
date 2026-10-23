# 联动试玩材质 · 2026-10-23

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
