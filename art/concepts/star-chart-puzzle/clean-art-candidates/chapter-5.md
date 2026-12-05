# 拼合星图 · 第五章候选净图 J25–J30

制图时用作伙伴造型母版的原 J01 保存在[历史净图](../../../../assets/art/journal-source/play/star-chart-puzzle/j01.png)。以下原始提示词中的旧路径记录当时的输入。

六幅独立的 ImageGen 水彩与水粉候选画，供第五章制作人和审图员对照暂存题面。原画单独导出为 8 位 RGB PNG。J28 的半只耳朵和 J30 的绒爪沿用正式伙伴的鼠尾草绿色织物与暖色光照。

| 关卡与原图 | 尺寸 | 片数 | 盲辨页数 | 文件 SHA-256 |
| --- | --- | ---: | ---: | --- |
| [J25 · 山渠第一次放水](../../../source/star-chart-puzzle/j25.png) | 1200 × 1200 | 16 | 6 | `68fc2d6ff9cc8002787d073ff4c005e4d5d04e7bf76d451c314570b1efd924e2` |
| [J26 · 小乐队排练的午后](../../../source/star-chart-puzzle/j26.png) | 1200 × 1200 | 16 | 6 | `bd2f426e81d8f199f0530bb10b006a72eb492fe78c535d8d7a026a85a6c7a50e` |
| [J27 · 归航艇转进检修台](../../../source/star-chart-puzzle/j27.png) | 1200 × 1200 | 16 | 6 | `120ff7e7d2e5771a22e75e82eeee1b37960c007ae95932634e9ccb0c354b3c7f` |
| [J28 · 吊床轻轻晃](../../../source/star-chart-puzzle/j28.png) | 1200 × 1600 | 12 | 4 | `d1396e21f327768a6b78f72d024948ffe3168467c5f7f12d8516c01736fc1524` |
| [J29 · 潮门为夜航船打开](../../../source/star-chart-puzzle/j29.png) | 1200 × 1500 | 20 | 7 | `59df5c6ce28abf3b64df397df0ec41431834ed845d1f24c5f7332c0094464d4d` |
| [J30 · 给窗边留一个位子](../../../source/star-chart-puzzle/j30.png) | 1200 × 1600 | 12 | 4 | `641803b6b9bbb6260fa088c2a08baea943651e7d6a11ead82ef0a8661885efd6` |

正式图像统一读取 [生产源目录](../../../source/star-chart-puzzle/)，不再保留重复候选 PNG；签收范围及哈希见 [来源清单](../../../source/star-chart-puzzle/signed-sources.json)。以下复跑命令仅为本章六幅正式源建立临时符号链接，章内提示与当时检查记录保留。

## 原生切块与审图

Godot 4.7.2.stable.official.ed1daf0bf 使用 `ch5-j25.json` 至 `ch5-j30.json` 的轮廓和初始转向生成了 33 页 320 × 568 盲辨图板。在 41 px 槽位查看了全部 92 枚散片。六幅重建的最大通道误差均为 0，未覆盖像素均为 0。两位审图员的独立 S/U 标注、逐片盲辨及制作人签批仍待完成。本次质检入口（当次临时路径：`/private/tmp/chapter5-star-art-8u81cgpu/delivery/review/index.html`） · 逐题重建报告（当次临时路径：`/private/tmp/chapter5-star-art-8u81cgpu/delivery/review/manifest-draft.json`）

J27 在原生图板上复核并移动了排水槽，使槽口落在左下角单片内。按最终 1200 px 净图两道铜边的明暗交界取样，用带边缘离群点剔除的最小二乘圆拟合带宽中线。船缘与齿轨的拟合半径约为 402.3 和 403.2 px，两者带宽中位数均约 29.5 px。J29 的横梁遮住一段绷紧的缆绳，缆绳再沿船灯左侧穿向系环；水上的金色短线在闸槽竖影前中断。J30 底排分别容纳布袖绒爪、带开口杯把的第二只茶杯和座椅毯角。

在仓库根目录复跑时使用新的临时输出目录。

```sh
chart_inputs=$(mktemp -d /tmp/chart-ch5-inputs.XXXXXX)
for number in 25 26 27 28 29 30; do
  ln -s "$PWD/art/source/star-chart-puzzle/j${number}.png" "$chart_inputs/j${number}.png"
done
python3 godot/tools/chart_art_batch.py --images "$chart_inputs" --levels docs/review/level-design-staging/star-chart-puzzle/levels --out "$(mktemp -d)/chapter-5-review"
```

## 采用的绘制提示

J25、J26、J28、J29 和 J30 均以构图草图开稿，以下共用段与对应关卡的首稿段一并提供给 ImageGen。J27 的采用稿从双弧定位图单独起稿。各稿在着色后按上表尺寸重采样。

One full-bleed scenic storybook gouache painting for an heirloom space-traveler's picture journal. First attached image is a VERY rough shape/placement map; use its spatial distribution for the hidden puzzle regions. In the finished painting replace all of its flat shapes with believable, beautifully observed surfaces, physically intelligible joins and a coherent lit space. Remaining images are from the same book, reference for hand-painted watercolor wash and dry-brushed opaque gouache, warm brass, age-darkened wood, muted gold, blue-indigo shadow, atmosphere and natural illumination. A complete immersive painting right to the edges; do not paint a page margin. One composition, no panels, captions, text/letters/numbers, watermark, ornamental frame, grid lines, cut lines, plastic 3D gloss, or neon. Important clues must be big enough to interpret as 41px cut-outs. The row/column specifications are PLACEMENT instructions, never graphic marks.

### J25 · 山渠第一次放水

美术参考包括 `departure-cabin-porthole.png`、`chapter-3/j15.png`、`chapter-4/j20.png`。

**首稿**

Square daylight terrace irrigation study. Make the five wet margins distinguishable by scale without changing the masonry thickness: upper-left nearly fine charcoal thread, notch a small strip, spout landing a curved fan stain, right sluice a much wider wet band and lower-right elbow an unmistakably darkest/widest base ribbon. Keep a dry golden lip visible alongside each dark margin. Main current actually runs through the small horizontal WOODEN scoop. The separate little trickle below it surrounds a dry stone. Hayfork only TWO prongs downward. Plant roots are naturally hanging earthy ROOTS. Organic working terraces with mountain air and generous foreground texture.

Director’s exact brief
J25 (`j25.png`, 1200×1200, 4×4): 山渠第一次放水 (First Water Through the Mountain Terraces)
- Scene & lighting: Elevated warm daylight look down over terraced mountain stone irrigation channels at the exact moment spring water is first released. Water enters from upper-left spring (r0c0) → narrows across first stone step (r1c0) → square stone notch (r1c1) → horizontal wooden water-dividing scoop (r1c2) → right receiving stone lip (r1c3) → wide lower stone channel (r2c3) → wet terrace base (r3c3) folding left into wet earth (r3c2).
- CRITICAL VISUAL PROGRESSION: Keep dry stone borders uniform thickness, while ONLY the dark water-facing WET MARGIN widens noticeably step-by-step downstream (`r1c0` 1-finger narrow wet edge → `r1c1` slightly wider → `r1c3` curved splash stain → `r2c3` wide wet wall band → `r3c3` widest wet base band)!
- Exact 4×4 cell layout:
  - r0c0 (preplaced): Downward-opening rocky mountain spring cavity in upper-left with a flat stone spring lip — top of lip stays completely dry while first clear water slips off its bottom edge into r1c0.
  - r0c1: Stacked dry capstones extending right from the spring, splitting cleanly in cell center into a dry DOVETAIL CRACK opening RIGHT (both sides dry & pale), with grass roots peeking at right edge.
  - r0c2: Two distinct bundles of long earthy grass roots gripping the east rocky side, right root probing downward over a curved dry stone shoulder below.
  - r0c3: Distant upper terrace soil ridge tapering from higher-left down to a pointed tip on the right, crowned by a fresh clump of turned soil casting a short shadow along its front edge.
  - r1c0 (NARROW WET STEP): Spring water drops from top edge and turns down-right across the first shallow stone step toward r1c1, leaving ONLY a crisp NARROW 1-finger dark wet band along the stone edge.
  - r1c1: Narrow stream enters left and flows through a cleanly chiseled SQUARE STONE NOTCH on the lower-right feeding the wooden scoop in r1c2; dark wet edge beside the notch is slightly wider than in r1c0.
  - r1c2: Horizontal carved WOODEN DIVIDING SCOOP — broad scoop belly on left catches water from r1c1, eccentric thin WOODEN SPOUT extends RIGHT into r1c3, while a thin secondary trickle drips from underneath the scoop down into r2c2.
  - r1c3: Receiving stone step lip aligns with the wooden spout on the left, turns downward into r2c3, and bears a crisp fan/arc-shaped DARK WET SPLASH STAIN (narrow left end pointing at spout, spreading wider underneath!).
  - r2c0: Two dry-stacked stone retaining steps stepping down-right (ZERO wet edges!), with a dry grass stalk perched atop the step corner casting a crisp shadow only beneath the step corner.
  - r2c1: Horizontal wooden stop-peg wedged across a narrow earthen ridge gap separating two shallow dry/damp grooves — left peg tail sits in dry earth, dark water touches ONLY the right end of the peg!
  - r2c2: Secondary trickle from r1c2 winds across rough fieldstone downward into r3c2, forming a clear CRESCENT-SHAPED SHALLOW PUDDLE wrapping mostly around ONE small exposed dry island stone!
  - r2c3 (WIDE DOWNSTREAM CHANNEL): Wide stone channel descends from r1c3 with walls flaring gently outward toward bottom; a BROAD DARK WET BAND climbs high up the right channel wall (dramatically wider than r1c0's narrow wet strip, with a crisp dry-vs-wet boundary!).
  - r3c0: Two-pronged wooden/iron HAYFORK leaning against the dry terrace slope (two blunt prongs stuck downward into soil with earth clearly visible between them, handle leaning up-right, loose clods below).
  - r3c1: Soft muddy terrace ridge bearing ONE closed oval BOOT-HEEL PRINT tilted left, with ONLY its right side darkened by creeping water from the lower right terrace.
  - r3c2: Water from r2c2 above and r3c3 right meets inside r3c2, where a raised DRY POINTED EARTH SPINE splits the spreading wet mud cleanly into TWO fan-shaped wet lobes!
  - r3c3 (preplaced): Downstream channel enters from top and bends left along the terrace base, leaving the WIDEST dark wet line along the thick stone root while outer soil slope stays pale and dry.

**修订 1**

Refine this sunlight-and-water gouache so objects register in their intended four equal horizontal bands. Keep the rich organic terraces and the nice real rivulet. The lower landmarks currently sit a quarter tile too high. In the third band the horizontal wooden stop peg should be fully inside the middle-left square at x=.375,y=.615 across a small narrow earthy groove; its left half dusty, only its right end dark wet. Move the single closed oval heel impression well DOWN into the BOTTOM-center-left square centered x=.365,y=.855; dark moisture creeps in only at the print's RIGHT side, left rim light. Move hayfork so both short blunt DOWNWARD iron tines and the earth gap between them fit easily inside bottom LEFT; long handle leans up-right. Clearly carve the main stone channel's elbow around x=.865,y=.835 INSIDE bottom right before it turns left to x=.62,y=.87. At that meeting paint a raised light dry pointed earth spine between TWO dark fan-shaped wet lobes. At left in second band let the first flow cross stone at y=.345 leaving a hairline damp edge; actual SQUARE chiseled notch in second column at x=.43,y=.39; afterward the horizontal warm wooden SCOOP in third column must read as a broad rounded bowl on LEFT and slim eccentric spout on RIGHT. Paint a truly distinct curved dark splash stain on receiving stone inside second row far-right. Thin trickle from under wooden bowl winds into a shiny CRESCENT puddle wrapping mostly around a small high dry rock inside third row third column. The right-run wet margin becomes visibly a broad several-finger band on the right stone face, then widest dark strip around the bottom-right bend; maintain roughly same width of dry stone caps all along. Preserve dry stacked steps and single perched grass stalk in third-row left, spring rock, top roots, and full-bleed brushwork. No text or grid.

### J26 · 小乐队排练的午后

美术参考包括 `departure-cabin-porthole.png`、`chapter-4/j22.png`、`chapter-2/j10.png`。

**首稿**

Square close view of a sunny rehearsal bench under awning. Brass horn left and small drum right. Include only two human hands and their sleeves, entering naturally from the sides: horn player's hand wraps fingers under the collar; drummer's other hand comes in from the right gripping a raised slender wooden stick with felt mallet head hovering over taut cream drumskin. No figures crowd the composition. Leave visible sky or dark air under the hovering ivory felt head and paint ONE separate soft elliptical cast shadow down on the drum. Tension ring attached to drum has a taut line angled down-right; contrast that with the horn collar surrounded by gripping fingers. Three distinct little heirloom instrument cases along bottom. Wide open brass U-loop framing the wooden bench. No visible music score, no writing.

Director’s exact brief
J26 (`j26.png`, 1200×1200, 4×4): 小乐队排练的午后 (Afternoon Rehearsal of the Little Band)
- Scene & lighting: Warm golden afternoon side-view under a canvas rehearsal awning. A long wooden bench spans the middle; warm brass horn tubing & player's hand occupy the left half, a taut wooden snare/frame drum with hovering felt mallet & drummer's hand occupy the right half, awning poles & sagging canvas span top, and three distinct instrument cases sit along the bottom.
- CRITICAL CONFUSION DISTINCTION (`r1c1` vs `r2c3`): BOTH show antique brass rings — in `r1c1`, a thick brass COLLAR encircles the solid horn pipe with fingers & thumb gripping right beside it; in `r2c3`, a brass TENSION RING bolts beneath the wooden drum hoop with a TAUT ROPE pulling straight down-right!
- Exact 4×4 cell layout:
  - r0c0 (preplaced): Folded canvas awning edge clamped onto a heavy horizontal wooden beam by ONE large wooden clothespin (clothespin legs pointing downward); top rim of the brass horn bell peeks below.
  - r0c1: Horizontal beam enters left and splits into TWO slim wooden awning struts forming a clean V-fork supporting the canvas roof upward-right.
  - r0c2: Soft canvas awning sags gently downward into a loose fabric belly between struts (with one thin strut shadow pressed underneath the cloth — soft sagging curve, contrasting with taut flat drumhead below!).
  - r0c3: Heavy right awning corner wraps downward around a vertical wooden post, tied with loose short rope ends fluttering naturally outward to the right against a slice of afternoon sky.
  - r1c0: Flared antique brass horn bell opening UPPER-LEFT, showing ONLY TWO crisp dark finger holes along the horizontal brass tube exiting right into r1c1.
  - r1c1 (BRASS COLLAR + HAND): Brass horn tube enters left, wrapped by a thick antique brass PIPE COLLAR, gripped cleanly from underneath by warm human/character fingers and supporting thumb!
  - r1c2: Wide flat cream FELT DRUM MALLET HEAD hovering at lower-left with a CLEAR 1-FINGER AIR GAP above the drumhead below (wooden mallet stick angles up-right into r1c3).
  - r1c3: Drummer's hand gripping the slender wooden mallet handle entering lower-left, thumb and forefinger leaving a crisp small WEDGE GAP around the stick, loose sleeve cuff drooping below the wrist on right.
  - r2c0: Large rounded lower brass U-LOOP of the horn sweeping across bottom-left, with the horizontal wooden bench edge clearly visible THROUGH the open loop!
  - r2c1: Long horizontal wooden bench crosses left-to-right, cleanly OCCLUDED mid-span by a hanging corner of a draped cloth towel (bench leg remains visible below the draped cloth corner).
  - r2c2: Flat taut oval pale DRUMHEAD sloping gently toward the right wooden drum rim, bearing ONE distinct soft oval detached SHADOW of the hovering mallet head (no stick attached to the shadow!).
  - r2c3 (BRASS RING + TAUT ROPE): Wooden drum hoop sits atop the vertical drum shell with an antique brass RING fixed beneath the hoop and a TAUT ROPE pulling straight down-right toward the bottom-right case!
  - r3c0: Long wooden instrument case in lower-left with its lid propped open toward the left, revealing dark velvet lining with a wide instrument impression and a solid brass HINGE along the bottom edge.
  - r3c1: Closed flat-topped middle instrument case featuring an upright arched leather CARRY HANDLE passing through TWO round metal mounts casting narrow leather shadows beneath.
  - r3c2: Small square instrument box on right-center with a metal TONGUE CLASP hanging straight down across the horizontal lid seam (clasp slightly right, keyhole facing downward), meeting the leather corner right.
  - r3c3 (preplaced): Triangular stitched leather case-corner reinforcement in lower-right (stitching follows corner edge cleanly), with the narrow diagonal shadow of the taut drum rope crossing the upper case lid.

**修订 1**

Register the instruments more clearly across the four rows in this warm canvas-awning painting. (1) The flared horn bell is too high. Lower the BELL of the brass horn so its full elliptical dark mouth, thick rim and upper-left-facing opening are inside the SECOND-row FAR-LEFT tile, centered around x=.10,y=.315; just top-most rim can peek across top seam. Keep the two small finger holes clearly visible before the pipe collar at x=.34,y=.39. Use a natural horn-player's grip with distinct fingers curled UNDER and thumb resting above the tube, connected to a credible sleeve/forearm continuing left/below behind the big horn loop, rather than a disembodied hand. Towel remains on bench in third row second column. (2) LOWER the entire snare drum a little so the flat oval head and detached oval shadow both sit FULLY INSIDE the THIRD horizontal quarter, drumskin centered around x=.69,y=.573; a small detached soft oval mallet shadow at x=.605, y=.555. Felt mallet head stays directly over it in row two with a clear narrow AIR GAP above the drumhead (head center around x=.61, y=.47), handle angled up-right to drummer's real grip. Drum tension ring and bolted lug stay clear UNDER drum hoop in third-row far-right at x=.875,y=.655; taut rope down-right to case. (3) Along BOTTOM row, bring down three different cases enough for the open lid/velvet impression and brass hinge on left, full arched two-mount middle handle and clasp/right stitched corner to fit completely within bottom quarter, retaining some floor. Existing warm late-afternoon setting, soft cloth and brass, no text, no panel lines.

### J27 · 归航艇转进检修台

美术参考包括 `chapter-4/j24.png`。

先按同半径、同带宽的定位图绘制。其后分别用排水槽位置图与铜弧校准图作为修订参考，最终绘制保留原有木纹和铜边的笔触。

**首稿**

Paint OVER the first layout drawing directly, keeping its structure fixed, converting shapes into fine weathered hand-painted wood, brass, stone and iron. Preserve placement, scale and outlines very carefully. The second image is a lighting/materials reference ONLY. Square, straight overhead warmly lit watercolor-gouache painting of a graceful handmade launch gliding onto a maintenance turntable. Flush plank deck with rich ochre wood grain and two copper gunwales converging DOWN at stern; big bright crescent trim outlining left bow with INSIDE row of round rivets, tuck those round beads into the upper-right/deck half of the band. Tow claw, chain, pier above. Upper middle bronze hub with off-left axle hole. Right-side tooth rack has deep dark tracking groove along its concave left edge, clean contrasting pits BETWEEN its big square brass teeth facing RIGHT. Substantial slot in maintenance plank. Lower-right wooden stop wedge set directly against vertical brake rack base with matching short set of square teeth stopped by wedge, clearly INSIDE the bottom quarter of image, bottom-left dark drain, triangular chock and twin well-separated trumpet-mouth rails joining the track. The dimensionality of the metal and wood should be softly painted, with cast shadows and patina, warm golden late sun and deep muted indigo in shade. A functional maritime dock, no water visible, matte natural materials. Fill every part of the square page. Invisible puzzle guide only; no frame, diagram lines, symbols or lettering.

**修订 1**

Use the supplied painting as a locked composition. Restore only the bottom quarter of the dock: the black rectangular drain in the lower LEFT corner must stay at this exact position well away from the crop lines. Replace the multiple narrow grate slits with one clean broad dark rectangular recess, on a fading curved wear-and-oil trail that crosses the recess left-to-right. Change the small loose rectangular wood block just to its right into a convincing triangular wheel chock, sharp tapered toe toward upper left and tall end-grain heel toward lower right, deep triangular cast shadow below it. Keep the bottom-right wooden brake wedge but extend its pointed left tip into the gap between the square brake teeth. Leave the open twin rails, pronged tow claw, radial slotted plank, offset axle hole and boat geometry aligned exactly as shown. Maintain the matched sweeps of the riveted bronze gunwale and toothed bronze rack; smooth inside groove of the rack faces hub. Crisp hand-painted copper and oak, deep cobalt-umber shadows, full-bleed square artwork. No text or graphic marks.

**修订 2**

Gently finish this square watercolor and gouache painting for print. The silhouette registration is locked. Keep the existing dock painting, wood grain, all the game landmarks and the precise outlines and widths of BOTH brass arc fragments absolutely fixed. The left arc carries round hull rivets inside the deck and the right arc has blunt outward-facing gear teeth. The reference arcs have been calibrated to the same radius. Give the single central axle bore a subtle inner penumbra and put a tiny lick of warm reflected light along the inside wall of the rectangular drain. Every other painted edge, including the gap in the gear teeth and the slotted plank, stays registered with this image at the same position and size. Match the same angle, framing, detail and colors. No extra decoration, text or grid.

### J28 · 吊床轻轻晃

美术参考包括 `departure-cabin-porthole.png`、`chapter-3/j16.png`、`chapter-2/j08.png`、`art/source/star-chart-puzzle/j01.png`。

**首稿**

Portrait 3:4. A cabin hammock in golden afternoon light. Keep almost all of the official sage-green plush companion tucked out of sight by soft hammock fabric; ONE soft floppy tufted green ear, only half visible just ABOVE the hammock edge in the second band's center. This tiny ear alone suggests the napping creature; no face, eyes or other limbs. Other pictures show its official material and silhouette. Make the left fabric knot large with a distinct ear sticking left; at the right attach a SEPARATE freely dangling tassel splitting into exactly THREE soft substantial ends in the third row. Low broad hammock belly hanging in mid-air. Boot, two horizontal rug stripes, and upturned fringe corner on floor in fourth band. Natural, cozy, quiet; no alien character besides the hidden one.

Director’s exact brief
J28 (`j28.png`, 1200×1600, 3×4): 吊床轻轻晃 (Gently Swaying Hammock)
- Scene & lighting: Warm, cozy afternoon cabin-doorway breather view of a soft woven hammock hung between left and right wooden cabin walls, gently cradling our napping official sage-green plush companion (half a fuzzy green plush ear peeks warmly above the cloth rim in r1c1!). Golden window sunbeam falls onto the hammock and striped woven floor mat below.
- CRITICAL DISTINCTION (`r1c0` vs `r2c2`): `r1c0` = chunky tied HAMMOCK FABRIC KNOT (knot ear sticking LEFT, two bunched cloth strands tying up to hanging rope); `r2c2` = neat wrapped 3-STRAND TASSEL hanging freely downward from right hammock edge!
- Exact 3×4 cell layout:
  - r0c0: Sturdy thick round metal WALL HOOK mounted on left cabin paneling (hook tip curling UP-RIGHT), holding a single rope loop dropping straight down to r1c0.
  - r0c1: Crisp 90° rectangular CABIN WINDOW FRAME corner (vertical frame bar on left, half of a round porthole vent peeking at top edge) streaming a warm diagonal shaft of golden afternoon sunlight down-right onto the hammock.
  - r0c2 (preplaced): Right cabin wall hook sending a taut hanging cord diagonally down-left to r1c2's hammock shoulder, backed by a wide patch of warm golden window light.
  - r1c0 (HAMMOCK KNOT): Hanging rope enters top and cinches tightly around two thick bunched cloth strands in a chunky knot (knot loop/ear sticking LEFT), releasing the wide woven hammock cloth drooping down-right.
  - r1c1 (preplaced): Concave sagging center of the woven hammock cloth cradling the napping companion, with ONE soft fuzzy SAGE-GREEN PLUSH EAR (matching J01/J08/J16) peeking cozily above the cloth edge!
  - r1c2: Right hammock shoulder rising smoothly from wide cloth (lower-left) and tapering cleanly into a narrow hanging cord (upper-right to r0c2 hook), lower edge joining the tassel neck below.
  - r2c0 (preplaced): Lower left folded belly of the swaying hammock cloth dipping toward center with soft warm underside shadow.
  - r2c1 (preplaced): Weighted rounded bottom arc of the woven hammock floating clearly above the floor with a visible bright air gap beneath!
  - r2c2 (3-STRAND TASSEL): Narrow wrapped tassel neck stitched neatly to the right hammock edge, fanning out into THREE chunky soft tassel tips hanging freely downward toward the floor mat.
  - r3c0: One soft cozy BOOT lying sideways on the left end of the floor mat — dark oval open boot cuff facing UPPER-RIGHT, boot sole facing LEFT, pressing down cleanly over the mat stripes.
  - r3c1: Flat woven cabin floor mat running left-to-right with TWO distinct horizontal stripes (narrow upper stripe, WIDE lower stripe) continuing cleanly right through the soft hammock shadow cast across the floor.
  - r3c2: Lower-right corner of the woven floor mat curled cleanly UPWARD revealing a plain UNSTRIPED underside + short soft fringe gathered along the curled outer edge (sunbeam stops right before the mat).

**修订 1**

Keep this quiet hammock painting and the framing. Give the sling's upper edge and belly a little more natural weight in the middle; the left fabric knot needs its fat loop pointing left and two bunched cloth strands. In the second-row CENTER make the tiny sage-green plush ear PROPERLY FLOP like the official bunny in reference 2: lay the rounded, slightly bent-over tufted tip diagonally on its side, soft sewn body with a few fluffy fibers, only HALF the ear peeking above the cloth. The rest of the little sleeper is hidden. On the right keep a single neat wrapped NECK and three distinct thick free tassel tips. More importantly move floor mat and boot LOWER: the boot is clipped at the 75% height line. Its ENTIRE dark oval cuff and soft boot body must sit clearly inside the BOTTOM-LEFT tile, leaning sideways, rounded dark open cuff faces UPPER-RIGHT, sole points LEFT, centered x=.20, y=.855. Keep the bottom CENTER tile filled with the striping of a woven floor mat; upper stripe narrow, lower stripe visibly broad, both horizontal, with the soft hammock shadow falling across. On the bottom-right curl the mat corner visibly upward and paint plain UNSTRIPED fabric on its exposed underside, with a few short fringe tassels. Golden window, bright air between weighted hammock underside and floor, warm gouache, no text or graphic overlay.

### J29 · 潮门为夜航船打开

美术参考包括 `departure-cabin-porthole.png`、`chapter-4/j19.png`、`chapter-3/j14.png`。

末轮以缆绳、船灯和前景绞盘重新定位后的构图为参考。

**首稿**

Vertical 4:5, five distinct bands. Hero silhouette is a heavy horizontal gate crossbeam visibly occluding a taut copper-bronze cable. In band 2 a closed eye feeds cable to a small high guide pulley, then a straight descending diagonal cable with constant width behind the beam. Both ends of the hidden stretch must be straight-line continuations across timber, touching its actual edges. Follow line in sketch to big mooring ring on a dark stone wall in third band. Keep the cable well LEFT of, and completely distinct from, the lantern. Boat's bow lantern in THIRD band, its shortened sparkling horizontal dashes in FOURTH. A strictly vertical dark slot shadow chops those water glints off on the left. We still see details in blue night values. Bottom band plank and large woven knot, coils and separate end-disc with real off-center crank pointing up-right, no extraneous rope coils.

Director’s exact brief
J29 (`j29.png`, 1200×1500, 4×5): 潮门为夜航船打开 (Tide Gate Opening for the Night Ferry)
- Scene & lighting: Luminous twilight-indigo harbor view from a single shore vantage as a massive wooden-and-stone tide gate swings slowly open for an arriving night ferry with a warm glowing brass bow lantern. Clear top-to-bottom bands: dusk sky/roof → gate beam & rigging → ferry bow & lantern → tidal water & broken reflections → foreground gangplank & winch.
- CRITICAL DUAL-OCCLUSION & REFLECTION PUZZLE:
  1. `r1c2` (HORIZONTAL BEAM OVER CABLE): Heavy HORIZONTAL gate beam spans unbroken left-to-right; bronze tension cable enters left from `r1c1`, bends around a small guide pulley ABOVE the beam to run diagonally DOWN-LEFT, DISAPPEARS behind the beam's upper edge, and REAPPEARS below the beam's lower edge at the EXACT SAME WIDTH & SLOPE exiting bottom-left into `r2c2`!
  2. `r2c2` → `r2c1` (SOLID CABLE): The true solid bronze cable passes cleanly down the narrow left side of `r2c2` (clearly separated from the bow lantern!) and continues with CRISP UNIFORM DOUBLE EDGES across dark gate interior in `r2c1` to a stone mooring ring!
  3. `r3c2` → `r3c1` (BROKEN REFLECTION vs VERTICAL GATE SHADOW): Below the bow lantern in `r3c2`, the warm bronze water reflection is SLICED into staggered, variable-width horizontal glowing dashes by dark waves; in `r3c1`, that rippling reflection STOPS ABRUPTLY against a crisp strictly VERTICAL dark gate-slot shadow!
- Exact 4×5 cell layout:
  - r0c0: Complete shore-mounted GEAR HINGE housing sitting on stone — ONE crisp MISSING GEAR TOOTH facing LOWER-RIGHT (bright tooth faces, dark empty gap), thick vertical gate shaft exiting bottom.
  - r0c1: Round bronze GATE-SHAFT CAP facing upward on top of thick vertical shaft (cap rim meets left hinge beam, narrow dark shadow band directly under rim).
  - r0c2: Distant twilight mountain pass dipping into a clear low U-shaped saddle in center — bright amber-blue dusk sky above the valley, dark mountain silhouette below.
  - r0c3: Harbor-house sloped roof ridge entering upper-right with a bold overhanging ROOF EAVE jutting LEFT over a thick dark eave shadow and vertical support bracket descending bottom.
  - r1c0: Thick vertical tide-gate leaf edge descending cleanly (continuous bright vertical side edge on left, thick dark inner gate leaf face opening rightward).
  - r1c1: Heavy bronze LIFTING EYE-LUG with clear central hole sending a crisp uniform-width bronze tension cable diagonally down-right into r1c2.
  - r1c2 (HORIZONTAL BEAM OCCLUDING CABLE): Heavy HORIZONTAL timber gate beam spans straight left-to-right unbroken; bronze cable enters left, loops around a small visible guide pulley ABOVE the beam, angles straight DOWN-LEFT, disappears cleanly behind the beam's top edge, and reappears below the beam's bottom edge with identical width & diagonal slope exiting bottom-left!
  - r1c3: Slender vertical MAST TIP of the arriving night ferry rising straight into bright dusk sky, with diagonal rigging stays against open sky and top edge of the boat canopy peeking at bottom.
  - r2c0: Massive stone gate groove with a thick dark NOTCHED CUTOUT opening RIGHT inside r2c0 and a narrow continuous waterline along the groove floor.
  - r2c1 (SOLID CABLE REAPPEARING): Crisp uniform-width bronze tension cable enters from right (from r2c2) and angles straight down-left against dark gate interior (ZERO water waves!) to clip onto a stone wall mooring ring inside r2c1.
  - r2c2 (BOW LANTERN + SIDE CABLE): Curved night-ferry prow tapers up-left from right carrying a warm glowing hooded BRASS BOW LANTERN on a bracket; in the narrow left strip of r2c2 (clearly separated by air gap from the lantern!), the solid bronze tension cable passes straight down-left from r1c2 into r2c1!
  - r2c3: Heavy wooden boat GUNWALE entering left and turning sharply UP-RIGHT with a continuous bright rail edge over a deep dark hull (never fragmented like water waves).
  - r3c0: Crisp HORIZONTAL TIDELINE crossing left-to-right across a stepped stone quay — dry pale stone above tideline, dark wet stone below with clear step thickness.
  - r3c1 (VERTICAL GATE SHADOW STOPPING REFLECTION): Rippled warm bronze lantern reflection enters from right across water and STOPS ABRUPTLY against a crisp strictly VERTICAL straight dark gate-slot shadow descending from top!
  - r3c2 (WAVE-SLICED LANTERN REFLECTION): Warm glowing bronze reflection of the bow lantern enters from top and is SLICED into horizontally staggered, varying-width shimmering dashes by dark horizontal harbor ripples (zero continuous double cable edges!).
  - r3c3: Sturdy vertical shore MOORING BOLLARD rising from a stone base (cap slightly offset left, mooring line angling down-left, dark cast shadow under bollard foot).
  - r4c0: Foreground wooden gangplank angling down-left, its thick lower-left end wrapped in a solid METAL CORNER BRACKET with hollow dark shadow underneath the end.
  - r4c1: Flat woven ROPE KNOT pressed cleanly onto the wooden gangplank surface (crisp over-under weave, plank grain hidden under rope), rope extending left and right toward the winch.
  - r4c2: Neat uniform coils of rope wrapped snugly around a horizontal wooden/iron WINCH DRUM extending toward right end-disc, casting a flat shadow onto the ground below.
  - r4c3: Circular winch END-DISC centered inside r4c3 on a sturdy lower support bracket, featuring a complete eccentric WOODEN CRANK HANDLE angling cleanly UPPER-RIGHT (clear grip end & hub root).

**修订 1**

Repaint the functional rigging geometry on this harbor painting. Use the second image as an exact PLACEMENT BLOCK-IN. Five horizontal bands. The lower diagonal cable currently goes directly into the left side and disappears before the lantern tile; shift pulley a little RIGHT and DOWN, shift ring slightly RIGHT and DOWN. The true lift cable path must be one connected round bronze rope: from pierced lifting lug at (.385,.247) go slightly DOWN-RIGHT to small guide pulley at (.667,.277). It loops OVER pulley then runs straight downward-LEFT to mooring ring at (.435,.555). Heavy HORIZONTAL timber beam at y=.318.. .355 runs left-to-right across the middle of the second row and is opaque across the diagonal rope, so rope is visible over clear dark air ABOVE it and REAPPEARS precisely aligned at same slope and width BELOW it. At height y=.40 the slanted rope must STILL be at x=.565, visibly INSIDE the left portion of the third-column lantern tile, before it crosses the x=.50 seam around height .48 and clips to the ring in the dark gate. Make dark wall visible immediately behind this segment, NOT blue water and distinct from the lantern. Move ferry bow lantern so the complete glowing hooded brass lantern and its bracket sit to the right of the cable in THIRD-row third-column centered (.67,.505). Lower the white-orange glints of its reflection to FOURTH band; several visibly staggered unequal-width horizontal dashes spread toward the LEFT and stop at a rigid VERTICAL dark slot-shadow in fourth-row second-column. In top-left the one missing tooth on the metal hinge gear must point down-right with a clear gap. In top-right leave full projecting roof eave. Lower foreground gangplank/winch slightly; rope-over-rope flat knot in fourth fifth? Precisely in the LAST (bottom) fifth at x=.39,y=.885, solid textured rope crossing itself on plank, full end disc and the off-center crank handle angling up-RIGHT entirely inside bottom-right square. Preserve the night harbor atmosphere and continuous raised gunwale, wide soft painted sunset, no graphic marks.

**修订 2**

Use this compositional proof as the registered base. Finish at 4:5 portrait as a rich watercolor-and-gouache storybook painting. Keep ALL object silhouettes, placements and proportions exactly as shown. ONE correction: straighten the outgoing golden-bronze cable into a perfectly taut diagonal that crosses BEHIND the broad straight crossbeam. It must descend from the little pulley above the beam down to the ring below at identical slope on BOTH sides of the beam, with the beam hiding its middle; deck wall visible on BOTH sides of its lower end. Preserve the wide separation from the full hooded bow lantern, whose top is two-fifths down the canvas. Retain the cable in the left sixth of the lantern’s square and its parallel outer edges. Make the sunset peaceful, reveal the valleys, rich indigo wave glints and wood grain. Bottom-right crank end must stay safely inside its square. Top-left hinge wheel has one clearly MISSING tooth at 4:30 (lower right). Preserve strictly horizontal broken lantern reflections disappearing at the straight dark vertical gate-slot shadow. No annotations, no letters, no numbers or visible grid. End-to-end painting.

### J30 · 给窗边留一个位子

美术参考包括 `departure-cabin-porthole.png`、`chapter-2/j08.png`、`chapter-3/j16.png`、`art/source/star-chart-puzzle/j01.png`。

**首稿**

Portrait 3:4, the HOMEWARD FINAL PAGE. Warm interior wraps around the twilight window. Wrought copper arch like the porthole style reference, huge sky beyond, empty wooden chair right. Close view over table, no faces or whole bodies: only the companion's soft SAGE-GREEN WOVEN PAW from the lower left, reaching out of its warm linen sleeve toward the second cup, visibly TOUCHING the cup's left wall. First saucer partly cropped at far left; one warm cup front-center with clear open small handle ON RIGHT and ONE straight gently curling plume of steam. Through window, one distant ship trail FORKS at an asymmetric Y in second-row center; thin upper arm arcs over small moon with generous visible dark sky gap and wide lower branch fans gently down through the bay. Large quiet brushstrokes, no scattered star confetti. Starlight and brush-worn table make the offered seat feel welcoming. Horizontal windowsill third row, chair shoulder in front. No live person or full mascot.

Director’s exact brief
J30 (`j30.png`, 1200×1600, 3×4): 给窗边留一个位子 (Saving a Seat by the Window — Homecoming Finale)
- Scene & lighting: Heartwarming homecoming finale inside the cozy returning cabin (a tender callback to J01's porthole!), looking from the aisle toward a wide warm copper-framed arched starlight window. Outside across rows 1–2 glows a luminous twilight-indigo star-sea with a distant ship contrail forking around a small golden moon; inside on the foreground table (row 3), our official sage-green plush companion gently pushes a second steaming warm teacup toward the empty seat by the window.
- CRITICAL DISTINCTION (`r0c0` vs `r3c1`): Wide gentle copper window arch framing distant mountain & sky (`r0c0`) vs tight small ceramic cup rim with crisp open cup handle on right & rising thick steam (`r3c1`)!
- Exact 3×4 cell layout:
  - r0c0: Wide gentle curved warm-copper ARCHED WINDOW HEADER sweeping across upper-left, framing a dark distant mountain shoulder inside the arch, with ONE broad flat dark rivet on the outer cabin wall frame.
  - r0c1: Copper window arch continues horizontally across top; underneath, TWO soft warm-cream clouds part cleanly to open a bright wedge of twilight sky opening RIGHT.
  - r0c2: Fluffy cream cloud body enters from left and curls its cloud tail INWARD-LEFT in upper-right; straight vertical copper right window frame runs down the right edge.
  - r1c0: Luminous distant starship CONTRAIL enters high on the left (WIDER end) and tapers gracefully down-right toward r1c1 before forking, beside ONE clear dark floating island silhouette.
  - r1c1 (FORKED CONTRAIL): Contrail enters left and FORKS cleanly inside r1c1 into TWO distinct branches: a THIN delicate upper branch exiting right toward the moon, and a WIDER glowing lower branch flowing down bottom edge into the star-sea!
  - r1c2: Thin upper contrail branch enters left and arcs smoothly high ABOVE a small pale-gold moon — leaving a clear wide gap (~3 fingers) between arc and moon before tapering out inside r1c2; vertical cabin window wall borders far right.
  - r2c0 (preplaced): Left vertical copper window post meets the thick flat horizontal windowsill at a crisp corner, framing a distant mountain saddle dip just above the sill.
  - r2c1: Wide silver-gold starlight band enters from top (r1c1) and fans gently down-right across a painterly star-bay built from broad luminous warm/cool atmospheric sweeps (avoid tiny noisy dots!), anchored cleanly along bottom by the solid flat windowsill!
  - r2c2: Rounded warm wooden BACKREST SHOULDER of the empty window seat rises on the right side in front of the window, cleanly overlapping and blocking a section of the windowsill & starlight bay!
  - r3c0 (COMPANION'S PAW): Left side of the foreground wooden table shows half of a first teacup saucer + the official SAGE-GREEN PLUSH COMPANION'S cute furry green hand/paw reaching gently rightward (warm cream/linen sleeve cuff on left!), soft fingertips touching the right seam to nudge the second cup!
  - r3c1 (SECOND STEAMING CUP): Cozy warm ceramic TEACUP resting securely on the wooden table edge (companion's green fingertips nudging its left side!), with a crisp curved CUP HANDLE ON THE RIGHT enclosing a clear open gap, and ONE bold cozy ribbon of thick pale STEAM rising straight up from the cup!
  - r3c2 (preplaced): Wooden table edge continues from left; a soft cozy woven BLANKET CORNER draped over the empty seat hangs down beneath the table edge with gentle fringe in the lower-right, connecting upward to the empty wooden chair!

**修订 1**

Reframe this heartwarming homecoming so the bottom puzzle row contains the actual OFFERED CUP and GREEN PAW. Currently the table, cup and paw are one row too high and the bottom squares mainly show table edge. Make the tabletop occupy only the bottom quarter. The solid window sill should clearly sit around y=.715–.75 (three quarters of the way DOWN the full portrait), with the star-bay reaching all the way to y=.715. Left upright meets the sill at a crisp corner INSIDE the third row. Chair back in THIRD row on the right, visibly OCCLUDING the sill. Position the whole cup INSIDE the bottom CENTER tile: oval ceramic cup rim around y=.862, base around y=.935; center x=.50, small round open handle on RIGHT within x=.59–.65. A single upward-curling thick cream steam ribbon in the dark gap above the cup, starting at rim and ending y=.76, also within bottom-center. Touching its left side is the curled sage plush paw reaching horizontally from the left, emerging from a cream linen cuff in the BOTTOM-LEFT tile, entire forepaw centered at x=.25,y=.89, green fingertips at x=.355 physically nudging the cup. First saucer's half edge at far left on table; wooden table edge low at y=.96 and fringed blanket hangs over chair lower-right. Use the artist's official plush paw reference; short rounded soft fingers rather than a flat mitten. Nothing human. Preserve cozy copper arch, space beyond, NO second head or face. Keep fork of distant trail in second-row center but continue its WIDER LOWER branch down across y=.50 into third-row center as a BROAD SILVER-GOLD FAN opening and slowly melting into the starlit bay. Thin upper branch well above gold moon. Clouds should be warm parting cloud banks with a distinctly right-opening sky wedge in top-center. The second reference shows desired placement; upscale it into the atmospheric brushwork of the first painting. No lettering, borders or grids.
