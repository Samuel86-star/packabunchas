# 船舱拼装 P04 美术评审

[定稿无字机库母版与核心框](../../backgrounds/packing/hangar-master.md) · [最新两档回拼](p04-hangar-master-review.png) · [认可的小屏两档提示](p04-hints-320.png)

P04 的机库方向、320×568 的 100 px 候船口袋和 56 px 提示纸签作为后续接入的美术基准。

## 机库整屏精修

[开局与试放精修稿](p04-hangar-polished-review.png) · [精修无字底图](p04-hangar-polished-background.png)

以[机库背景提案](p04-hangar-background.png)为底图，在本轮收低石板地上最亮的琥珀光斑，保留从右侧落下的暖光和左侧冷影。内置 imagegen 局部重绘，生成 858×1833 图层。与原图同坐标回拼，自原画像素 y=978 后在石板区渐入，输出 858×1834。上方 978 行与提案原图像素一致。坡道接触影与候船台下沿的承托、压地影为静态回拼图层。

320×568 按已确认尺寸将候船口袋外框由 82 px 加高至 100 px，底边固定在 y=499 px，三位伙伴按原尺寸在纸面内居中。两档检查开局和松手前试放，棋盘、格尺、工具行和 390×844 构图沿用现有布局。[小屏规格与低保真](../../../docs/game-design/gameplay/packing/planning/board-states/board-states.md)

本节记录母版制作前的整屏精修。当前 2× 无字原画和最新回拼见本页顶部。

```text
Precise local art polish on this already approved portrait hangar environment for a touch puzzle. Match exactly the reference 858×1834 tall composition, perspective, walls, roof, teal arch, window, planter, fixture, wall-ground seam, and every existing element. The full top 55% including the red roof and all wood and stone uprights is locked, no global color change. Edit just the stone paving below where the doorway meets the floor. Preserve every broad stone joint direction and the texture identity. Reduce the peak brightness and orange saturation of the hot amber patch that currently covers the middle-right paving by about a quarter, allowing the light to fall off naturally from the right lamp across the slate. Keep an attractive clearly visible local warm pool. Give the big stones quiet mattes, natural soft blues and muted lavender on the shadow side and a few warm stone highlights nearest the lamp. Keep chipped edges discreet, deepen only a few contact cracks near the bases of the existing posts. More understated painterly observation, fewer glossy orange highlights and uniformly sharp seams wherever a puzzle tray will overlay. Near and far ground share the original single plane, retain believable visible paving joints and an even broad stone scale. No changes to the canvas ratio or perspective, no objects, no wayfinding, no signs, no UI, no beams or posts added. Same full bleed composition.
```

## 独立机库背景提案

[无字机库底图](p04-hangar-background.png) · [320×568 与 390×844 整屏对照](p04-hangar-review.png)

本轮重绘整张 P04 背景。用同一空间内的屋梁、拱门、码头石板和局部灯光建立纵深，前景石板从坡道向候船区连续。左侧偏冷、右侧偏暖。坡道和候船托盘的接触阴影随既有定位在静态回拼中绘制。复用[第二版船壳](p04-harbor-cabin.png)和第三版程序化暖纸、皮革与字形。

以[正式首页无字母版](../../backgrounds/home/lobby-master.png)中从原画像素 (5, 1938) 开始的 850×585 机库裁图为材质和地点参考。另以第三版 390×844 开局图为前景构图区位参考。内置 imagegen 初稿为 992×1586，再以 992×2190 导引画幅扩绘上下，当前选用原画为 858×1834。这是色稿评审源图，正式 2× 母版仍待制作。两档使用同一原画等比居中取景。

按[现行 P04 低保真](../../../docs/game-design/gameplay/packing/planning/board-states/board-states.md)回拼开局和松手前试放。两档分别为每格 50 px 与 62 px，沿用棋盘坐标、伙伴占格和单行工具位置。未替换正式客户端的共用底图或其他玩法资产。

### 原画提示词

```text
Create a NEW original full-bleed portrait background painting for the P04 cargo-packing game in the same harbor as the first reference (approved Home hangar). Second reference is only a LOCKED on-screen placement guide for foreground layers that will be composited later. Never copy, draw, ghost or bake in the prominent vessel, puzzle grid, paper HUD, partners, tray or buttons from the second image. The output is the empty environment only.

Art direction: the real inside of Home's red tile and teal loading hangar, viewed front-on from the loading apron. Same miniature physical hand-painted 3D storybook finish as the first reference: hand-shaped honey stone footings, heavy dark oak timbers, large blue-green satin painted structural arch with sparse oxidized copper bolts, warm directional light, clean dark planes. Outer late blue evening light spills from an opening on the rear left, a single visible amber hanging industrial lamp is mounted under a beam high at upper right and lights the right post and the stone apron. Cast shadows make sense, the warm light catches selected upper floor edges and fades. Keep the shelter friendly, cozy, bright enough and spatially grounded like the Home art, as opposed to a futuristic dark bunker. No generic sci-fi panels or luminous strips. Soft but defined material boundaries. Rich cobalt/teal ambient darks, lavender-blue stone shadow planes, tawny stone in the local pool of lamp light. Keep bright highlights small and naturally sourced.

Composition, measured in percent of width and height of the final portrait: visual axis centered x=50%. Top 0–15% quiet dark blue-green timber/teal structural shade, suitable for high-contrast UI; allow real beam with subtle shadow and an airy sense of height, keep it understated. At y=13–31%, especially at x<22% and x>80%, visible shallow hangar arch and side structure frame the berth. Show a small area of deep cobalt evening light through the high rear-left openings, upper-right the amber fixture around x=87%, y=19%. Open unobstructed bay from y=19% to y=57%, where the separate full-width vessel must go, with only a simple darker interior behind it, no competing object. Floor runs continuously from just behind the future centered vessel through the bottom of the screen. At x=50%, y=54% a small softly lit empty stone area where an added ramp tip will rest, use proper stone support, eye-level full-frontal corridor with a slightly visible floor, a single coherent perspective. Between y=55% and 70% the foreground has a legible sloping warm pool and cool shadow, restrained broad stone shapes and grounded seams visible; this space must feel like the same bay, with no step, track or motif crossing it. At y=69–100% use calm low-contrast larger stones and softer shadow, leaving a clear area for the separate paper-lined staging tray and thin toolbar. Shallow hints of a timber/stone storage bay at the outer side edges only; tiny environmental details concentrated at visible corners. Center is always uncluttered.

Output one complete empty wide-dynamic-range game art plate, vertical around 1440×3120 / 390×844 aspect, no margins. The central 9:16 crop must still contain the functional setting. Paint continuous top and bottom margin space for longer displays. No typography, symbols, lettering, white outline, watermarks, UI, guides, puzzle, ship or characters. Ground and lighting continuity are the deliverable. Match Home's polished, tactile warm interstellar fairy-tale depth, avoid diffuse plastic shine or uniform microtexture.
```

### 上下接景提示词

```text
Outpaint the first reference vertically. The first reference is a LOCKED 992×2190 working guide with real painted wooden cargo hangar art in its middle, separated from temporary solid gray placeholders above and below. This is an edit of that guide. Preserve the center illustration's framing, scale, positions, geometry, teal arched door head, left tiny cobalt-lit opening, ONE amber hanging lamp, floor-wall seam, and the original light pool. Do not move or shrink the painted core. Fill ONLY the top and bottom placeholder bands on the first image so the full 992×2190 portrait canvas becomes a continuous environment painting. At the top, smoothly complete the abbreviated terracotta roof that currently touches the seam and reveal a quiet narrow upper area of dark evening cobalt and teal roof structure to hold future UI. Extend the slate and honey stone foreground at bottom using the same perspective and mortar spacing, lighting gets a little cooler and darker. The new parts should have the same art direction and line weight as the central painting, with no visible seam at either boundary. Preserve portrait ratio 0.453 wide by high of the guide and maintain the same horizontal width; portrait very tall around 992 × 2190 or taller. Full bleed. No typography, no new lights, no window enlargement, no characters, no outline, no blue solid graphic block or gray band, no ship or interface.
```

## 整屏材质与受光

[第三版整屏对照](p04-screen-review.png)展示 320×568 和 390×844 的开局、松手前试放。以[第二版船壳](p04-harbor-cabin.png)和[现行低保真](../../../docs/game-design/gameplay/packing/planning/board-states/board-states.md)继续回拼，作为待审美术稿。

- 背景复用[原水彩星空](../../../assets/art/journal-source/play/handmade/watercolor-sky.png)。船壳左侧和坡道外侧增加冷色环境影，坡道末端的暖光沿右侧背景过渡到候船区前方。图层位置随现有船壳锚点计算。
- 候船口袋采用薄皮革包边、哑光暖纸内衬和少量侧边铆钉。工具栏共用同样的皮革色和受光方向，三项工具以细隔线及图标字色表达分区和状态。纸面和皮革采样现有[拼装界面资产](../../../demo/assets/packing/ui/)。
- Canvas 静态回拼核对两档的棋盘位置、格尺、伙伴朝向、试放格和底部行位置，并查看四个整屏状态。正式客户端接入和触控实测留到母版确认后。

## 首页机库受光修订

[第二版整屏对照](p04-harbor-review.png) · [第二版透明船壳](p04-harbor-cabin.png)

对照首页机库，船壳左侧受冷蓝环境光，右侧由琥珀舱灯照亮。珊瑚红漆带、蓝色圆舷窗、带防滑踏面与嵌灯的坡道提供与首页载具相同的识别细节。回拼时在支撑脚与坡道末端加接触阴影和少量暖光，使用原水彩星空。

以第一版透明船壳作为编辑底图，以[首页无字母版](../../backgrounds/home/lobby-master.png)中从原画像素 (5, 1938) 开始的 850×585 机库裁图作对照。使用内置 imagegen，输出 PNG 1337×1176，带透明通道。第一版保留作布局对照。

320×568 与 390×844 各复核开局及试放状态，棋盘原点、格尺、占格、候船内容及工具区保持一致。整屏对照为静态设计评审稿。

```text
Edit only reference 1, a transparent front-on spaceship panel for a children's space harbor puzzle. Reference 2 is the approved Home hangar crop from the same game. The pictured Home rocket has coral-red plated banding, cream enameled metal, small round cobalt-blue windows, a yellow side-lit amber gangway and small fasteners. Make the existing front-on vehicle read as this same family of spacecraft from the point of view facing its open gangway. This is a restrained lighting and surface repaint, with the existing shell as a HARD stencil.

LOCK reference 1 projection, full alpha silhouette, relative scale, canvas aspect and border/padding, antenna, dome, body silhouette, twin lanterns, star badge, both porthole contours, lower utility fixtures, ramp hinges and ramp tip. The wide central dark teal opening must stay precisely where it is, straight-sided, solid dark blue-green and completely empty for a separately rendered four by three square grid, with x about 18% to 81% and y about 32% to 83%. Preserve the contours and transparency around the whole ship and ramp. Canvas similar to 1337x1176. Nothing outside the existing silhouette.

Paint a real atmospheric separation: cool cobalt-blue evening bounce on the unlit upper-left cream panels and their blue-green shadow planes, localized rich amber light from the right-hand lantern and the loading threshold. Make the lower edge where the gangway attaches reflect the amber strip, keep the left foot in cool shade. Readable warm and cool areas, not a sepia filter, no daylight white studio lighting. Take the richest amber color over only the narrow ramp side hardware and around the visible lantern housings, leave the middle ramp a dark matte gunmetal brown. Replace its woodgrain with clean segment joints and subtle transverse, matte non-slip treads across the existing shape. Add narrow integrated lights along the sides of the gangway in a few visible amber dashes, similar to reference 2, as part of the ramp rails, never across the board. Add a small, clear CORAL RED area of painted metal on each outer side stripe, taking ~8-12% of visible shell surface, following actual sheet seams and carrying a few tiny inset rivets. Do not paint the entire ship red. Use the distinct saturated cobalt glass on both existing portholes, small reflectance only. Satin cream enamel takes local color from the lights, feel like the body of the port rocket. Blue-green paint on lower shell/roof echoes the hangar. Reduce the thickness and specular shine of the copper around the central opening to a plain recessed hardware bevel. Keep warm shading around the contact between ramp and threshold, dark thin shadows at metal joints, medium-scale hand-painted shapes and restrained wear. Gallery-quality compact game illustration readable at phone size. Zero added objects, signs, text, grid paint, characters, scenery, pedestal, floor or floating FX. Transparent alpha outside the asset.
```

## 第一版布局对照

[两档整屏对照](p04-review.png) · [船壳绘制稿](p04-cabin.png) · [P04 低保真与操作规格](../../../docs/game-design/gameplay/packing/planning/board-states/board-states.md)

当前为设计提案，等待美术评审。320×568 和 390×844 各展示开局与松手前的试放预览。用独立 Canvas 回拼，页面未接入正式客户端。

## 低保真核对

- 沿用现行 P04，依次放置顶部目标签、4×3 船舱、按状态出现的反馈纸签、候船口袋和单行工具。两档棋盘分别按 50 与 62 像素一格回拼。拖到合法格时，原槽保留轮廓，计数维持 0 / 3。常态与试放共用棋盘坐标。
- 三位伙伴按正式 P04 初始朝向绘制。已验证示意中的 A 可按当前朝向放进左上四格。该示例用来表现单次落位合法性；按此位置放下后，需移动 A 才能完成本局。
- 船壳应用青绿漆面、哑光奶油白漆面与局部琥珀灯光。原画、格线、角色与可变文字在回拼中分别绘制。复用现有水彩星空、纸签纹理、皮革、字体、工具图标和伙伴布面绘制器。

## 船壳来源

内置 imagegen 编辑，生成输出 1337×1176，PNG 含透明通道。构图与身份参照 [旧版船壳](../../../demo/assets/packing/cabin/single-shell.png)，材质和受光参照 [首页暖光船坞实跑](../../../docs/review/home/client-motion/warm-dock-final-320.webp)。

```text
Use case: identity-preserve / game UI raster artwork.
Edit target = first image, the existing front-facing isolated cream-and-teal spaceship shell. Second image is the same project's approved warm space harbor, for surface material, restrained amber light, and teal-painted hardware only.
Redraw the first image as the SAME exact ship shell for an interactive 4-column by 3-row puzzle in a vertical mobile game. Match the original canvas framing and aspect ratio, head-on projection, outer contour, top finial, roofline, two lamp silhouettes, two circular portholes, small utility blocks, front ramp, and rectangular internal board opening. Preserve the position, 4:3 proportions and hard straight edges of the dark-teal central opening, with no geometry, no tile lines and no artwork painted over the dark basin. Aperture approximately from 18.2% to 81.4% of the image width and 32.7% to 82.9% of image height, as in the target. Keep all original elements inside canvas and same relative scale. Preserve truly transparent alpha outside all artwork, with no backdrop and no cast-shadow blob. 
Change the surface finish and light. Give the original shell the character of the approved port: softly shaded warm ivory painted metal plates, deep blue-green enamel around lower shell, subdued brushed copper metal only on the small fasteners and functional mounts, fine, believable panel seams and a softly painted, used wood/metal ramp with a stable contact edge. Muted ink-blue ambient shadows at the sides; two little amber lamps direct a local wash onto the adjacent rim, with restrained intensity and no bloom over the board. Flatten the current broad glossy gold edging into a thin aged bronze seam, matte blue-green on the inner lip. Keep the central star badge but matte, smaller highlight. Use fewer prominent highlights, subtle brush texture following the form, generous quiet panels. Premium hand-painted storybook game illustration with material separation, where edges and useful form read at 270px-wide rendering. 
Transparency outside shell and ramp; clear fill dark, low-variation muted blue-green inside board opening. Zero text, symbols other than the existing star badges, grid markings, UI, characters, plants or environment. Healthy material contrast with tactile surfaces and precise mechanical construction. PNG.
```
