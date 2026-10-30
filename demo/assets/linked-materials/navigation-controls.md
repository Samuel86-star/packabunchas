# 导航按钮美术资源 · 2026-10-25

使用内置 imagegen 生成，未使用 CLI/API fallback。沿用飞船的暖白釉面、青绿漆面和香槟金包边，独立生成无文字按钮图集，不再将提示屏纹理拉伸成导航按钮。

- 原始项目资源：`demo/assets/linked-materials/navigation-controls.png`，1536×1024。
- 微信优化资源：`assets/art/linked-native/linked-materials/navigation-controls.png`，512×341，33,679 B。
- 构建产物：`spikes/wechat-minigame/linked-assets/assets/linked-materials/navigation-controls.png`。
- 生成原文件：`/Users/maerun/.codex/generated_images/01a1629f-39e4-7be2-bc7a-6204e7e11a08/exec-457a7a4f-fa43-476c-b103-5cc68528cea8.png`。
- 输入参考为首轮图集 `exec-7593cc64-272b-4141-84d7-182bd34faa03.png`。两轮均请求透明背景，但实际输出仍有背景；运行时通过与按钮相同的胶囊/圆形轮廓裁切取材，不声称源图具备有效透明通道。
- 使用三段横向切片保护端头比例，中心只拉伸无文字的安静区域。圆形端头独立等比绘制；图标与中文由实时Canvas绘制，状态、文字和点击区域不烘焙进图。
- 优化沿用 `assets/art/build-linked-native.mjs` 的 sips + pngquant；这张图集单独按1/3缩放以保住小屏金属线条，既有资源继续1/4。

## 源图生成提示

Use case: stylized-concept. Asset type: production 2D game UI texture atlas, one coherent set for a premium cozy interstellar puzzle game. Create a clean orthographic front view transparent PNG sprite sheet, landscape 1536x1024. Exactly three separate EMPTY hardware controls, no text, no icons, no logos, no scenery. Composition: top row a long horizontal rounded rectangular ivory enamel pushbutton, width about 1300 pixels, height 220 pixels, centered at x768 y190. Middle row a matching long horizontal rounded rectangular deep teal enamel pushbutton, width1300 height220, centered x768 y510. Bottom row ONE circular ivory enamel medallion 230px diameter centered x768 y850. Clear transparent gutters between all objects and outer edges. Materials: beautifully sculpted warm ivory glazed ceramic/enamel face, thin brushed champagne gold metal retaining bezel, turquoise lacquer chassis visible as a slim outside lip, realistic ambient occlusion and gentle tactile thickness. Top-left large studio softbox creates precise restrained highlights, rounded edge reflections, satin broad clear faces with ample uncluttered space for game labels. Bottom and right bevel lightly shaded. Front-on geometry perfectly aligned, symmetric, NO perspective tilt. Soft small cast shadows limited to a few pixels around silhouette. Elegant jewel-like detail at the outer border, not gaudy. These need to look as polished as a high-end 3D rendered ivory and turquoise spaceship, usable in a charming mobile game. The middle button has a richly colored smooth teal enamel face with a gentle luminosity gradient but no streaking/no elongated light bars/no noise. The blank inner central faces must remain smooth and uniform for nine-slice horizontal resizing. All control corners fully in frame. Avoid thick clunky metallic frames, plastic flat gradient web buttons, sharp square corners, scratched or rusty surfaces, oversaturated yellow gold, symbols, letters, screws in the central faces. Genuine transparent background.

## 源图透明处理提示

Edit this UI atlas ONLY to remove the entire backdrop. Keep all three buttons EXACTLY in place, identical size, colors, material, front view, details. Produce genuine alpha transparency everywhere outside the solid button silhouettes. Remove ALL the green background, haze, drop shadows and black backdrop, no checkerboard painted into image. Preserve the warm ivory and teal faces and their gold/turquoise bezel edges. No text, no icons added. Keep image canvas1536x1024.
