# B 沿途接送示意图提示

工具：内置 image_gen。2026-10-31。

## 初次生成

Create a precise Chinese illustrated game-design comparison sheet for Packabunchas, B "沿途接送". Warm parchment paper, gentle watercolor, embroidered plush geometric companions, cream spaceship rims, clean readable brown Chinese lettering. Landscape 3:2 image, high resolution. Low-fi explanatory layout, not a phone UI. Geometric accuracy more important than decoration. ZERO doors or ramps: this concept concerns planning future vacancies, not sliding paths.

MAIN TITLE: “B · 现在都装得下，下一站呢？”
A prominent itinerary card across top, visible BEFORE the diagrams, three segments with arrows:
“起点：五位伙伴登船” → “第一站：A、B下船；Y登船” → “第二站：全员送达”.
Below itinerary show clearly “Y：四格直条” and a single yellow horizontal 4-cell-long bar icon with ONE smiling face, no division into separate characters.
Rule strip: “名单提前公开｜下客按名单移出，不考出舱路径｜留船伙伴可重排，不能退回候船区”.
Small extra note: “可撤销出发，回到上一站”.

MAIN BODY: two parallel rows, each with three equal large panels, reading left to right. Top row is “摆法甲 · 预留整排”, bottom row “摆法乙 · 另一种合法摆法”.
Top row contains THREE exact 4x4 grids. Bottom row contains TWO exact 4x4 grids plus ONE explanatory comparison card. Each grid same size, axis-aligned, square cells. Brown fine border, dark desaturated blue empty cells. Discrete empty cell grid visible, but NO hard grid lines inside a single plush character. Same-letter contiguous cells form ONE solid body with one face and one small letter identity tag. No perspective, no extra cells. Index columns 1 2 3 4 above grids.
Character identities and dimensions:
H = mint green L tetromino FOUR cells.
J = dusty blue L tetromino FOUR cells.
C = cream peach square tetromino FOUR cells, 2x2.
A = lavender horizontal domino TWO cells.
B = coral pink horizontal domino TWO cells.
Y = golden yellow straight tetromino FOUR cells, 1x4.
All characters maintain EXACT area and shape across panels. H is rotated between the two alternative starting layouts, which is legal BEFORE departure. No bodies change size or bend. Keep H and J clearly distinct colors. A and B have labels to match itinerary. Avoid drawing faces in holes.

Top-left panel heading “1 · 起点，满载”
EXACT occupancy, row1 to row4:
HHHJ
CCHJ
CCJJ
AABB
Caption: “把同站下船的 A、B 拼成一整排”.
A and B horizontal dominoes sit side-by-side across bottom row.

Top-middle panel heading “2 · 第一站，A、B下船”
EXACT occupancy:
HHHJ
CCHJ
CCJJ
....
Caption: “四格空位连成直线”.
Bottom row four EMPTY grid cells have subtle dotted golden outline around the WHOLE 1x4 vacancy, no body or face. H J C exactly unchanged from top-left.
Small arrow between first and second grid with “下客”.

Top-right panel heading “3 · Y直接登船”
EXACT occupancy:
HHHJ
CCHJ
CCJJ
YYYY
Caption: “三位留船伙伴都不用搬”.
Y is one unbroken straight horizontal FOUR-cell body with ONE face; fills bottom row. No gaps, no internal grid seams. Small tasteful travel note under caption: “继续前往第二站，全员送达”. Do not add extra board or random passengers.

Bottom-left panel heading “1 · 起点，同样满载”
EXACT occupancy:
HHCC
HJCC
HJAA
JJBB
Caption: “A、B叠放，也能装满”.
H green cells row1 cols1,2 plus row2 col1 row3 col1.
J blue cells row2 col2 row3 col2 row4 cols1,2.
C peach row1,2 cols3,4.
A lavender row3 cols3,4.
B coral row4 cols3,4.
This is a legal arrangement of EXACT same five pieces as above, not a wrong initial board.

Bottom-middle panel heading “2 · 第一站，A、B下船”
EXACT occupancy:
HHCC
HJCC
HJ..
JJ..
Caption: “也是四格空位，却是方形”.
Only bottom-right 2x2 is EMPTY, subtly outlined with golden dashed square. H J C exactly unchanged from bottom-left.

Bottom-right panel heading “3 · Y不能直接放入”
NOT a cabin grid: a clear small shape comparison on parchment.
Show one horizontal golden yellow 4-cell-long plush Y, four equal cell intervals marked by a tiny ruler BELOW, not lines inside body; label “需要：四格直线”.
Below show EMPTY dark blue 2x2 square hole with visible cross grid and dashed outer border, label “现有：2×2空位”.
Text: “面积够，形状不合适”
Then smaller: “需要重排；未证明无解”.
Do NOT cram yellow Y into the hole, shrink it, bend it, split it, or show a failure stamp. No fake extra gameplay state or made-up optimal move count.

BOTTOM conclusion paper strip, very readable: “提前规划：让这一站离开的伙伴，为下一位留下合适的空位。”
Smaller note: “换成方块乘客，合适的预留形状也会改变。”
Small corner footer: “纸面候选 · 非实装 · 未验证重排成本”
Keep calm, warm, cozy, analytic. No clocks, punishments, scores, leaderboards, locks, magnets, doors, path arrows inside boards, glowing neon or glossy plastic. Diagram arrows between panels mean time progressing, not spatial movement.

## 几何修正

编辑目标为初次生成图；最终仅采用修正后的结果。

Correct the attached diagram's puzzle geometry. Preserve all Chinese text, layout, empty slots, palette and warm paper style. The previous image has WRONG bodies: upper H bends at wrong end; upper C became 3 cells instead of 4; lower H is missing a cell. Fix ALL FIVE cabin grids precisely. These are 4x4 grids, cell coordinates 1-based. Prioritize exact connected silhouettes over watercolor flourish. No grid lines through bodies, but shape boundaries lie exactly on cell boundaries. Do not add other boards or cells. Preserve J, A, B, Y shapes. Delete small decorative free-floating H/C/J characters at right edge, leave watercolor space there so their non-grid poses do not confuse shape invariance.

TOP LEFT, TOP MIDDLE, TOP RIGHT:
H green must occupy (row1,col1),(row1,col2),(row1,col3),(row2,col3): THREE cells across top, one hanging DOWN ON RIGHT. Its inside empty corner is on LOWER LEFT, NOT LOWER RIGHT. This is essential! No green at row2col1 or row2col2.
C peach must occupy (row2,col1),(row2,col2),(row3,col1),(row3,col2): a complete FOUR-cell square 2x2 at LEFT side BELOW H. No notch, no L. Top edge of C runs full two cells at row2.
J blue unchanged: row1col4, row2col4, row3col3, row3col4.
Top-left row4: AA BB.
Top-middle row4: four EMPTY cells.
Top-right row4: YYYY continuous straight 4cell golden yellow.
Exact matrices:
TOPLEFT:
HHHJ
CCHJ
CCJJ
AABB
TOPMIDDLE:
HHHJ
CCHJ
CCJJ
....
TOPRIGHT:
HHHJ
CCHJ
CCJJ
YYYY

BOTTOM LEFT and BOTTOM MIDDLE:
H green must occupy row1col1,row1col2,row2col1,row3col1. LENGTH THREE vertically down the LEFT EDGE, top arm two wide. Existing H in source ends too early at row2; EXTEND DOWN into row3col1. It must have FOUR cells, not three!
J blue unchanged row2col2,row3col2,row4col1,row4col2.
C peach unchanged square rows1,2 cols3,4.
Bottom-left A row3cols3,4; B row4cols3,4.
Bottom-middle row3cols3,4 and row4cols3,4 EMPTY 2x2.
Exact matrices:
BOTTOMLEFT:
HHCC
HJCC
HJAA
JJBB
BOTTOMMIDDLE:
HHCC
HJCC
HJ..
JJ..
Use solid seamless plush body silhouettes with one face and a single small identity letter, do not substitute plush seat cushions. Maintain same exact cell scale across ALL grids. Each full initial grid has ZERO empty cells. Topmiddle has ONLY its bottom row empty. Bottommiddle has ONLY lower-right2x2 empty. All H and J are four cells and congruent between alternatives by rotation/translation, C four, A/B two, Y four. Keep all text unchanged.
