# 暖光船坞 · 原画及分层来源

现行无字原画、裁切与挂点见[正式母版](../../backgrounds/home/lobby-master.md)，正式动效见[动效交接](../../motion/home/lobby-motion.md)。以下保留母版制作和切件的来源、坐标及提示词。

## 正式母版局部精修

以已合版的 1440×3312 无字原画为编辑目标，切出桥侧石岸及底部步道的高清局部交给内置 ImageGen。将结果重新对位，只回拼对应的岩面、植被和石板表面。避开桥拱、灯具、水域和站点动效补底，保留原画上已确定的砖缝方向、岸线与树影关系。前景修改贯穿核心框下缘和长屏延展，构建从同一张图裁出两块，避免材质接缝。

| 原画局部 | 原像素裁窗（x, y, 宽, 高） | 生成来源 | 绘制要求 |
| --- | --- | --- | --- |
| 桥两侧石岸 | 0, 1320, 1440, 640 | `exec-d680776e-d818-4365-bf0a-7afed9376f24.png` | 石头用暖灰和灰紫区分受光面，缩短金色亮边。植被收成安静的橄榄绿色块，保留部分亮叶和花簇。 |
| 前景石板 | 0, 2352, 1440, 960 | `exec-e74e4255-61b4-436b-8944-b34f65fbecd7.png` | 压低均匀碎纹及金色高光，保留原砖缝位置、透视和树影，石面以浅暖灰和灰紫低对比过渡。 |

现行母版 SHA-256 为 `a471ff6085651bbd40d9ca9062a128a16dc7fcab56ce3bb8d98142c76233bf77`。对应试稿已按 320×568、390×844 的同状态对比确认。 [正式母版](../../backgrounds/home/lobby-master.png) · [当前实跑](../../../docs/review/home/client-motion/README.md#暖光船坞)

## 构图与高清重绘来源

用内置 ImageGen 补画五个牌位、推荐签和设置键背后的场景，一并清掉手推车上的杂字。仅将补画区域回拼至母版，验证七个窗口以外的原尺寸 RGB 像素逐一相同。原尺寸和 320×568 均已打开检查。这一步形成了无字构图基准。

| 回拼区域 | 原尺寸像素窗口（左、上、右、下） | 羽化像素 |
| --- | --- | --- |
| 设置键 | 12, 10, 121, 122 | 9 |
| 星讯编织 | 170, 403, 357, 502 | 12 |
| 拼合星图 | 631, 406, 826, 488 | 11 |
| 陨石立交 | 319, 694, 604, 791 | 12 |
| 船舱拼装与推荐签 | 182, 1045, 539, 1168 | 12 |
| 星港编队 | 672, 1187, 919, 1290 | 12 |
| 手推车 | 155, 1349, 244, 1383 | 6 |

### 局部补画提示

```text
Use case: precise raster cleanup / background plate extraction from the EXACT provided 942×1670 portrait game lobby. This input is the approved LOCKED composition. Output ONE full-bleed full original aspect and dimensions. Keep the entire picture pixel-for-pixel as close and aligned as possible outside the tiny occluded regions. Do not redraw or restyle the scene overall, reframe, move, reshape, rotate, scale, or crop anything. Every building, arch, bridge pier, bridge rail, both existing staircases and paving seams, rock, tree, bank, and water boundary retains the EXACT pixel silhouette and position. The new illustration will be used behind UI by code.
Remove exactly the following overlaid/diegetic UI components completely, not just their text. (1) Upper-left gear/settings button, top left x20–110, y20–112: fill its small covered patch with the adjacent matching tree leaves, warm shadow and thin natural sky gaps. (2) Cream 星讯编织 plaque and its little attachment hooks on the wood eave, roughly x181–350, y414–490: paint in continuous dark wood planks and supports with exactly matching perspective under that eave, leave the wooden awning and glowing lamps, symbol cards and their drawn sun halves in their exact places. (3) Cream 拼合星图 plaque and its attachment hooks at right, roughly x640–816, y414–478: extend the telescope building's existing teal wall, shaded brass trim and curved masonry behind it, keeping the existing cyan constellation screen and its gold puzzle icon. (4) Cream 陨石立交 plaque with chevron at center, roughly x333–582, y704–779: remove the whole plaque and blend the hidden warm peach mortar and brickwork behind it, continuing the brick courses and the same arch top and shadow. The metal railing, both stairs, upper paving, two lanterns, underbridge footway and arch contours must stay pixel-aligned. (5) Large cream 船舱拼装 plaque with hooks AND attached orange 推荐 tag, roughly x194–520, y1050–1152: remove both tags and hanging hooks, reconstruct the exact existing teal and peach curved entrance frame, dusty wood and tiles only where covered. Match the curved beam of the open hangar with existing radial perspective, preserve roof line, rocket, ramp and two buddies. (6) Cream 星港编队 plaque and its hooks, roughly x682–908, y1193–1285: replace only the covered area with the same original wood beam and teal hanging wall behind, maintain actual contours of station roofing, lantern, cargo and rails. (7) Small incidental black letterlike markings on the fascia of the tiny orange handcart under the rocket, roughly x165–230, y1352–1377: replace letters with plain colored wood/paint while keeping the handcart design and position.
Important: leave ABSOLUTELY NO words, signs, empty decorative plaques, outline of former signs, gears/buttons, chevrons, stamps, detached mounting hooks or new markings anywhere in this single final image. Do not replace former labels with new design features. Keep the as-approved scene's symbol cards, abstract constellation and puzzle outline, so keep all functional scenery that carries no actual text. Keep the same late afternoon hue, materials, strong and restrained light, and every line of the original paving and water. Full portrait. No before and after, no inset, no borders, no visible text.
```

母版 SHA-256 为 `041c710d9709ee042ed7b54c2165409e86c1a107d0a91c70e0d505aa538622df`。底图 SHA-256 为 `73b4eb1282e9e7a4874f54696c21b1452229f076d0394ee28d83996b2ba0f239`。

## 720×1280 布局与高清无字母版

竖屏排布采用 720×1280 逻辑画布，试稿贴图为画布 2 倍。认可版上的 `(x, y)` 对应布局 `(x × 720/942, y × 1280/1670)`，高清像素坐标再乘 2。既有区域和挂点沿用同一换算。船舱拼装原先记录的两个挂点约为 (250, 1069)、(409, 1075)，换算后约为 (191.08, 819.35)、(312.61, 823.95)。五处铭牌仍为独立的 UI，画面上保留对应的干净挂靠区域。

用内置 ImageGen 将 942×1670 无字原画分上、中、下三个有重叠的区块，分别重绘木纹、铜件、桥石、灯笼、水纹、火箭漆面和伙伴绒布。三个生成区块原始尺寸均为 1514×1039。合成前以源图的局部边缘对齐，只在对应材质表面融合细节，并锁住五处挂靠带。合成与小屏导出采用同一构图；未新增文字、招牌、标签或符号。局部对照左为上一张底图按同尺寸采样的局部，右为高清试稿的同一区域。

检查了同尺寸挂靠带、整页、小屏和前景原像素细节。建筑、立交、台阶和水岸按认可构图复核。画面保留可识别的玩法道具和伙伴轮廓，延续产品宣言对船坞伙伴与可读场景的要求。这张高清试稿随后用于制作现行母版。

| 生成区块 | 942×1670 原画取样 y 范围 | 内置 ImageGen 结果 |
| --- | --- | --- |
| 上部天空和两座建筑 | 0–647 | `exec-b6cd49f3-ee33-439f-9c89-787b384403c7.png` |
| 立交、石岸和湖面 | 511–1158 | `exec-e76af3c8-c4fe-42db-9338-a6594b633ea7.png` |
| 船舱、编队与近景 | 1023–1670 | `exec-4f587238-c7cb-4f39-8e26-4045eaf08df2.png` |

### 高清重绘提示

每次生成使用同一段构图要求，并追加对应区域的材质要求。

```text
Image edit: high-resolution material repaint of the exact attached horizontal crop of the approved Star Dock portrait background. The attachment is the immutable layout/geometry and color guide. Repaint fine material details at the original viewing angle. Return one landscape image with the identical aspect ratio 942:647, full-bleed with exactly the same four crop boundaries, each existing landmark exactly in place, matching all occlusion boundaries, light direction and local color. Deliver high native raster resolution around 1536 by 1056 or greater for this crop. Only refine surface texture and small existing material transitions. Keep the warm amber lamps, cyan accents, late-sunset hand-painted cozy interstellar fairy-tale palette and density. No crop, reframing, perspective adjustment, lateral shift, zoom, lens change, layout redesign, stronger contrast, added bloom, new decorations, signage, characters, labels, UI, logo, borders, pseudotext, or global style change. Keep every edge of every structure exactly where it is, including unpainted margins. This crop will be registered against the original illustration with other overlapping crops.
```

#### 上部

```text
Refine fine oak grain on the planks and window casing, controlled leaf veins and chipped terracotta tile edges, copper telescope machining lines, fine seams in the teal sheet metal and the dome's antique copper patina. Within the same sky keep the exact crescent and crater silhouette, arch angle and thickness, existing star positions, and the soft brush boundaries of the existing pink clouds. Keep distant small structures quiet and the cobalt sky clean. Preserve the abstract constellation display and symbol panels exactly without adding glyphs.
```

#### 立交

```text
Retain the exact horizontal deck, two stair flights and all individual pier, railing and central arch positions. Refine the fine aggregate in the pink sandstone, very thin mortar and gentle edge wear, original bridge lantern cages, selected flower-leaf veins, and irregular horizontal slivers in the already present ripples and amber reflections. Preserve the exact waterline, lake shape, lower footway under the arch, contact shadows and direction of the reflections. Keep brick joint counts, main paving lines, all silhouettes and all traffic geometry at the same place.
```

#### 前景

```text
Refine fine paint seams and rivets on the cream and orange retro rocket, clear grain in teal-green wood, understated nap on the exact mint and coral plush buddies, paper and fabric texture on the adjacent gift, stratified joints in roof shingles, light edge wear on the pair of existing freight wagons, quartz flecks and hairline wear in the existing foreground paving, and very thin water ripples in the original canal. Keep the rocket porthole center, ramp edges, green buddy and gift adjacency, coral buddy facial proportions, trolley, both cars and their existing wheel-track contacts, all rail alignments, handrails and lamps locked. Preserve blank strips beneath the eaves. Do not draw lettering on the handcart or boxes.
```

## 船舱试拆来源

局部补画使用内置 ImageGen，原画和带牌母版沿用项目锁定版本。空泊位、伙伴与小推车遮住的船体、坡道及粉伙伴的表情底布分别补画。薄荷绿伙伴与礼盒改为一组后，仅替换原礼盒遮住的地砖，保持周围的拼缝、船体和台面结构。

### 礼盒补底提示

```text
Very small localized removal on the exact supplied 525×330 game background crop. Keep the empty hangar, its existing shelving and work table completely unchanged. The ONLY thing to erase is the existing small cream parcel with red tapes on the stone floor near x=265–322, y=276–319, and its local shadow. Make the covered area a continuous extension of the same adjacent pale warm square paving stones in matching scene perspective, keeping every other visible object and every unmasked area pixel-aligned with input. Deliver one identical landscape rectangular crop, same framing and exact aspect ratio, no resizing or tilting of content. No new mark, lettering or item. This is a background repair layer beneath a parcel that will be overlaid later.
```

```text
Very small localized removal on the exact supplied 525×330 game background crop. Keep the entire existing rocket, its boarding ramp and struts completely unchanged. The ONLY thing to erase is the existing small cream parcel with red tapes on the stone floor near x=265–322, y=276–319, and its local shadow. Make the covered area a continuous extension of the same adjacent pale warm square paving stones in matching scene perspective, keeping every other visible object and every unmasked area pixel-aligned with input. Deliver one identical landscape rectangular crop, same framing and exact aspect ratio, no resizing or tilting of content. No new mark, lettering or item. This is a background repair layer beneath a parcel that will be overlaid later.
```

## 生产切件与接景来源

### 船舱坡道补底来源

在高清母版的 804×507 舱口裁片上回拼既有伙伴补底，得到露出完整坡道的素材。在此基础上用内置 ImageGen 补画坡道的背后和贴地阴影，源结果为 `exec-f9a90dfc-5612-430a-bd86-61f9c0253658.png`。按原坡道轮廓制成两张 803×506 透明层。原画、门框、伙伴图集、五块铭牌与天空仍用项目中对应资源。

```text
Precise localized background inpainting on this EXACT 804 by 507 crop of the approved high resolution hand-painted game lobby. Remove ONLY the gold and wood boarding ramp that starts at the open rocket bay sill near (x416,y337) to (x548,y341) and reaches the stone ground near (x506,y452) to (x626,y438). Remove its sloping ramp deck, beveled ramp thickness, both ramp side rails, and its specific contact shadow. Keep the actual open cargo hatch, the lit cubby cargo, the stationary gold door collar and metal sill line in place and mechanically plausible. Reveal the continuous wooden and dark teal support and shelving behind the raised ramp, and fill the occluded pink-tan stone pavers in the existing perspective and existing warm shadow. This is the clean backing behind a separately animated ramp. Do not paint another ramp, stairs, ladder, letters, figures or any replacement objects. Same crop, colors, camera, exactly pixel aligned rocket fins, lamps, columns, right shelves, door lip, roof, and platform. No global repaint. Keep the arrow-like original rocket body, porthole, legs and all edges OUTSIDE the former ramp unchanged.
```

### 标准屏上下接景

[正式合版与挂点图](../../backgrounds/home/lobby-master.md)将天空、9:16 核心和前景作为同一张 1440×3312 生产原画交付。

两条接景只有画幅以外的新增内容。天空 1440×352 接在原画上缘，前景 1440×400 接在原画下缘。客户端按与原画相同的比例裁取当前视窗需要的高度，原 1440×2560 底图、五站、动效与铭牌坐标沿用原稿。新增天空留作安静的远景，原有云和星迹仍由独立动效层绘制。接景像素与裁切范围见正式母版。

使用内置 ImageGen 分别以原画顶部 608 px 和底部 560 px 作定位。天空接景的首图为 `exec-46ae3d8d-c514-4791-bc85-2a6c1798f81e.png`，右侧外环修补图为 `exec-57947165-e276-4a7f-a731-685a3a85189b.png`，前景为 `exec-4827e8fc-d9c2-4133-9175-6623689e2beb.png`。只保留新增画幅，并在新像素一侧校正外环与河岸切线、匹配近缝色调。

```text
Sky. Outpaint the top 352 pixels of the registered landscape guide. Continue the quiet cobalt sky, the top of the wide stone-and-bronze ring, and the left ivy at the original perspective. Match the existing right-edge ring. Keep the lower 608 reference pixels in place and omit text, UI, clouds, planets and star points from the added sky.
Sky repair. Reconnect the secondary right ring above the old horizontal edge. Carry its original curve, thickness and inner bronze rim through the seam. Keep the primary ring and the left foliage aligned.
Ground. Outpaint the bottom 400 pixels of the registered landscape guide. Continue the staggered flagstone joints, the left curved flower bed, and the far right canal coping at the original perspective. Keep the top 560 reference pixels in place and omit new props, paths, lights, buildings, text and UI.
```

### 独立天空来源

用内置 ImageGen 分别补画无云无星的天空与透明云纹。补画输入为高清母版顶部 1440×825 的裁片，原图作为遮挡与布局基准。生成结果分别为 `exec-83de1fab-b67f-4228-a902-aa92471bfb59.png` 和 `exec-1f759345-a6d3-4733-be78-48f9398fcce2.png`。完整动效背景为 1440×2560，舞台下部、铭牌挂靠区域与观星台立面复用原像素；行星保留在原位。

#### 天空补底

```text
Precise background plate edit of the exact supplied 1440×825 top crop of the locked game lobby scene. Keep the exact camera, crop, every architectural edge, ring, beams and braces, foliage, wooden and copper roofs, telescope, railings, background viaduct and line of hills, cyan puzzle screen and its decorative constellation, and the purple crescent planet in its exact position. In the SKY ONLY remove EVERY star, pinprick, comet-like sparkle and every pink/peach/lavender cloud across the entire crop including sky outside the sides of the large ring and behind the rooftops. Remove the diagonal pink atmospheric streaks as well. Paint their space with quiet continuous hand-painted cobalt evening blue with a slightly brighter blue at the low horizon, matching the local blue levels and softness of the input. Bare, cloudless, starless blue sky behind the original full-color scene. Absolutely no new light specks, clouds, gradients outside the sky, texture overlays on architecture, labels, or borders. Return ONE image with the exact input composition/aspect; preserve all elements except sky stars, sky clouds and the diagonal atmospheric streaks.
```

#### 独立云纹

```text
Create a horizontal transparent RGBA cloud texture for compositing over the exact reference game lobby sky. The reference is ONLY the style and texture guide, never draw its town, planet, night-blue background, trees, marks, stars, star trails or ring. Depict four separated, elongated, naturally shredded wisps of sunset clouds painted in restrained muted pink, pale apricot with a lavender shadow edge, like the small brush-painted evening cloud bands in the reference, thin in height, gently varied in length. Arrange them in a single row with clear transparent air between each. The actual empty gaps and outer background must be true transparent alpha, no checkerboard, no blue background, no paper or gradient behind them. A few irregular wispy tails, no outlined fluffy white cumulus pillows, no repetition, keep the highest density thin and broken, subtle naturally fading edges. Wide landscape strip, original game asset, no text or borders.
```

### 高清回拼来源

高清底图 SHA-256 为 `4cce7fbb30f0c7d21ab3aeea5b246671927f6a9461954ebb120706d912c05acf`。用内置 ImageGen 补出空站台、伙伴背后、行星背后和无字牌面。源结果分别为 `exec-ea2cbe00-6e8a-4ea1-ba18-67cac183c354.png`、`exec-38414862-a811-4d3a-a083-5875328f408b.png`、`exec-75b59e5c-5a08-4308-b199-c2749b07de11.png` 和 `exec-2edc7c72-7497-4056-8d2f-54ce202317b4.png`。

#### 空站台

```text
Localized removal on the exact supplied 600×391 crop of an approved hand-painted high-definition game lobby. Remove the two freight wagons, the boxes on both wagons, and the wagon shadows. Keep the station pillars, metal green-blue back wall, the existing cyan pool of light, window, water and the front fork plus stone paving unchanged. Precisely continue the original two rails under the cars from left to right. The visible near rail starts around y231 near x130 and must reach the right border around y288, with the same slight downward diagonal left-to-right and original sleepers and metal thickness. The farther rail is parallel where straight. Keep the existing junction intact, y positions and framing pixel aligned, no new rails, carts, signs, words or icons. Repaint only the area occluded by the cars in the same warm amber light and same blue-green wall texture, keep the full original aspect ratio and crop.
```

#### 舱口补底

```text
Localized removal on the exact supplied 804×507 crop of the approved HD game lobby. Keep the whole large rocket, porthole, two rear legs, open cabin and hatch, boarding ramp, teal and stone doorway, lamps, shelves and perspective unchanged. Remove only the small orange trolley at x139–296 y398–497, the mint-green plush buddy AND its red-ribbon gift at x310–493 y367–485, and the little coral plush at x597–710 y337–449, including their ground contact shadows. Inpaint only their backfill. Continue the visible teal rocket support and dark shelf right behind them, put the right ramp edges back in precisely, restore the tan paving pattern beneath their feet. Keep every original straight and curved edge, grounding, warm light and teal material. Same exact crop and aspect ratio. No substitute props, no text, no symbols, no redesign.
```

#### 天空补底

```text
Remove the purple-blue crescent planet in this exact 852×518 high-definition game background crop. Paint matching hand-painted cobalt sky and tiny soft atmosphere in its place. Keep the neighboring clouds in their original exact positions, all stars outside that halo, the ring at the four margins and the telescope observatory roof fully unaltered. No new stars, no sign, no letters, no other structural edits. Same exact crop and camera, unchanged palette.
```

#### 无字牌面

```text
Artwork edit for isolated UI extraction. The input is a fixed 680×386 contact sheet containing exactly five mounted wood-and-cream enamel plaques. Preserve entire contact sheet framing, all five crop cells, each outer plaque's position, size, angle, profile, rounded ends, wood bevel, fine filigree, original empty holes and existing brass hooks. Remove the black Chinese typography from EACH plaque and the black chevron from the middle plaque, repaint the cleared faces as creamy warm parchment with faint real wood/paper texture and clean enough for typesetting. On the large lower-left plaque remove the small overlapping bright orange tag with white text, reconstruct the underlying cream plaque's rounded right end to match its left end, preserve the two existing brass hanger pivots. Do not add text, pseudo lettering, extra symbols, new panels, borders, or badges. Preserve neutral dark background gaps and the shapes behind the signs for registration. Output the same contact sheet aspect and alignment as a high-detail bitmap.
```
