# 星讯编织 · 定向返修验算报告

**PASS 30/30 levels; 435 cross-level isomorphism pairs; human=not-run; optimality=unproven; viewport=self-check only**

运行日期为 2026-11-28。以下是从仓库根目录实际运行的一键命令。

```bash
node docs/review/level-design-staging/star-letter-weaving/verify/verify-signal.mjs
```

规则使用 `demo/fusion-lab/signal-rules.js`。九选七、实读错误、误入恢复、弃牌作用和枚举均以实际返回值校验。固定陷阱的无解仅证明保持该局面并继续加卡的范围。七张合法完成接受其他合法拓扑。

空纸首对全部计入，先按平移去重，再按整对四向旋转归一化。分母为 1008 种无重叠双接触几何，取自 36 个无序卡对与每对 28 种相对摆法。见证稀有锚点与作者次步见完整输出。

Godot 原生客户端仍只接入 `signal:01`。以下结果是 Node 规则和 320×568 数据自检。真人、视觉、设备触控、原生验收未运行，最优性未证明。

## 制作人终审后的定向返修

- 30 关逐关做确定性卡号双射，采用 30 个不同的弃牌组合。按 A 至 I 统计，弃牌次数为 **7、7、6、7、7、6、7、7、6**。验算从实际七卡见证反推出两张弃牌，逐张检查既有动作中的接缝和局部作用，合计 **60 个角色**；固定死路均完整穷尽。
- 独立对照返修前题面，按卡号映射比对 **2,276 个回放前缀**，牌面符号、预置、位置、朝向及完成状态一致。S06、S18、S23 的全部稀有首对与其他合法首对一并对照，分别保持 **18、15、18 / 1008**。三关的首页作者锚点次步保持 **2、2、3**。
- S19 的提示聚焦两岸的有序双格匹配，S20 聚焦两道主缝都对时擦到第三张的侧缝，S22 聚焦短桥接通后连续向外补尾。S18 改用待选托盘和纸卡；7 条指定 L1 只给观察线索。
- S01–S07、S09、S11、S13、S23、S30 补齐蓝图难度。实跑 30 份见证、57 个反例及恢复，跨关去重检查 435 对。

## 实际输出

```text
ENV node=v25.9.0 platform=darwin rulesVersion=1
ENGINE demo/fusion-lab/signal-rules.js (real create/reduce/inspect/readFeedback/extensions)
WITNESS S01 used=BCEFGHI discarded=AD seams=6 maxDegree=2 topology=chain bbox=2x21@(0,0)
COUNTEREXAMPLE S01:one-pair-is-not-a-seam layer=symbol count=7 bad=1 recovery=PASS
WITNESS S02 used=ACDFGHI discarded=BE seams=6 maxDegree=2 topology=bent-chain bbox=14x9@(0,0)
COUNTEREXAMPLE S02:unturned-order layer=symbol count=7 bad=1 recovery=PASS
WITNESS S03 used=ABDEGHI discarded=CF seams=6 maxDegree=2 topology=bent-chain bbox=8x9@(0,0)
COUNTEREXAMPLE S03:constructed-five-plus-two layer=groups count=7 bad=0 recovery=PASS
WITNESS S04 used=ABCEFGH discarded=DI seams=6 maxDegree=2 topology=chain bbox=2x21@(6,3)
COUNTEREXAMPLE S04:six-lawful-cards layer=quantity count=6 bad=0 recovery=PASS
WITNESS S05 used=ABCDEFI discarded=GH seams=6 maxDegree=2 topology=bent-chain bbox=8x12@(0,0)
COUNTEREXAMPLE S05:same-first-different-second layer=symbol count=7 bad=1 recovery=PASS
WITNESS S06 used=BCDEFGH discarded=AI seams=6 maxDegree=2 topology=bent-chain bbox=13x6@(0,0)
COUNTEREXAMPLE S06:dead-pair-leaves-an-island layer=groups count=7 bad=0 recovery=PASS
COUNTEREXAMPLE S06:first-pair-decoy layer=symbol count=7 bad=1 recovery=PASS
WITNESS S07 used=ABEFGHI discarded=CD seams=6 maxDegree=3 topology=Y-tree bbox=5x18@(0,-3)
COUNTEREXAMPLE S07:single-pair-branch-decoy layer=symbol count=7 bad=1 recovery=PASS
WITNESS S08 used=ABCEFHI discarded=DG seams=6 maxDegree=3 topology=Y-tree bbox=12x8@(-9,0)
COUNTEREXAMPLE S08:wide-branch-d-leaves-island layer=groups count=7 bad=0 recovery=PASS
COUNTEREXAMPLE S08:narrow-branch-g-leaves-islands layer=groups count=7 bad=0 recovery=PASS
COUNTEREXAMPLE S08:dual-use-h-spent-on-wide-branch layer=groups count=7 bad=0 recovery=PASS
WITNESS S09 used=ABCDEGI discarded=FH seams=6 maxDegree=3 topology=balanced-three-branch-tree bbox=6x15@(2,-4)
COUNTEREXAMPLE S09:six-card-third-branch-blocked layer=quantity count=6 bad=0 recovery=PASS
COUNTEREXAMPLE S09:false-hub-one-match layer=symbol count=7 bad=1 recovery=PASS
WITNESS S10 used=BCDEFHI discarded=AG seams=6 maxDegree=2 topology=bent-chain bbox=8x15@(0,0)
COUNTEREXAMPLE S10:locally-good-tail-has-no-successor layer=groups count=7 bad=0 recovery=PASS
COUNTEREXAMPLE S10:end-decoy-matches-only-first-cell layer=symbol count=7 bad=1 recovery=PASS
WITNESS S11 used=ACDEFGI discarded=BH seams=6 maxDegree=2 topology=bent-chain bbox=11x12@(0,0)
COUNTEREXAMPLE S11:h-six-card-dead-end layer=quantity count=6 bad=0 recovery=PASS
COUNTEREXAMPLE S11:b-six-card-dead-end layer=quantity count=6 bad=0 recovery=PASS
WITNESS S12 used=ABDEFGH discarded=CI seams=6 maxDegree=3 topology=double-fork-tree bbox=8x8@(0,-2)
COUNTEREXAMPLE S12:c-left-branch-dead-end layer=groups count=7 bad=0 recovery=PASS
COUNTEREXAMPLE S12:c-lower-branch-dead-end layer=groups count=7 bad=0 recovery=PASS
COUNTEREXAMPLE S12:first-pair-center-decoy layer=symbol count=7 bad=1 recovery=PASS
WITNESS S13 used=ABCDFGH discarded=EI seams=6 maxDegree=2 topology=chain bbox=8x15@(0,0)
COUNTEREXAMPLE S13:three-equal-contacts layer=length count=7 bad=1 recovery=PASS
COUNTEREXAMPLE S13:learned-first-pair-decoy layer=symbol count=7 bad=1 recovery=PASS
WITNESS S14 used=BCDFGHI discarded=AE seams=6 maxDegree=2 topology=bent-chain bbox=13x8@(-10,-5)
COUNTEREXAMPLE S14:main-seam-matches-but-extra-side-touches layer=symbol count=7 bad=1 recovery=PASS
COUNTEREXAMPLE S14:other-orientation-dead-end layer=groups count=7 bad=0 recovery=PASS
WITNESS S15 used=ACDEGHI discarded=BF seams=6 maxDegree=2 topology=bent-chain bbox=10x8@(-3,-5)
COUNTEREXAMPLE S15:main-seam-matches-but-extra-side-touches layer=length count=7 bad=1 recovery=PASS
COUNTEREXAMPLE S15:three-match-alignment-still-wrong layer=length count=7 bad=1 recovery=PASS
WITNESS S16 used=ABDEFHI discarded=CG seams=6 maxDegree=2 topology=bent-chain bbox=8x12@(0,0)
COUNTEREXAMPLE S16:six-with-clean-seams-still-need-one-card layer=quantity count=6 bad=0 recovery=PASS
COUNTEREXAMPLE S16:familiar-symbol-does-not-complete-seam layer=symbol count=7 bad=1 recovery=PASS
WITNESS S17 used=ABCDFHI discarded=EG seams=6 maxDegree=3 topology=Y-tree bbox=12x8@(-9,-1)
COUNTEREXAMPLE S17:main-seam-matches-but-extra-side-touches layer=length count=7 bad=1 recovery=PASS
COUNTEREXAMPLE S17:substitution-loses-one-branch-tail layer=groups count=7 bad=0 recovery=PASS
WITNESS S18 used=ACEFGHI discarded=BD seams=6 maxDegree=3 topology=dual-hub-tree bbox=8x9@(-6,-6)
COUNTEREXAMPLE S18:hub-1-side-contact layer=length count=7 bad=1 recovery=PASS
COUNTEREXAMPLE S18:hub-2-side-contact layer=length count=7 bad=1 recovery=PASS
WITNESS S19 used=CDEFGHI discarded=AB seams=6 maxDegree=2 topology=bridge-chain bbox=9x11@(0,-8)
COUNTEREXAMPLE S19:bridge-decoy-matches-one-cell layer=symbol count=7 bad=1 recovery=PASS
COUNTEREXAMPLE S19:seven-are-still-separate layer=groups count=7 bad=0 recovery=PASS
WITNESS S20 used=ABDFGHI discarded=CE seams=6 maxDegree=2 topology=bridge-chain bbox=12x8@(-1,-5)
COUNTEREXAMPLE S20:bridge-matches-with-extra-side-contact layer=length count=7 bad=1 recovery=PASS
COUNTEREXAMPLE S20:seven-are-still-separate layer=groups count=7 bad=0 recovery=PASS
COUNTEREXAMPLE S20:plain-substitute-leaves-remote-port-unmatched layer=symbol count=7 bad=1 recovery=PASS
WITNESS S21 used=ABCEFGI discarded=DH seams=6 maxDegree=3 topology=Y-tree bbox=10x10@(-2,-7)
COUNTEREXAMPLE S21:wrong-allocation-H-groups layer=groups count=7 bad=0 recovery=PASS
COUNTEREXAMPLE S21:wrong-allocation-D-groups layer=groups count=7 bad=0 recovery=PASS
WITNESS S22 used=ABCDEGH discarded=FI seams=6 maxDegree=2 topology=bridge-chain bbox=7x11@(-2,0)
COUNTEREXAMPLE S22:bridge-decoy-matches-one-cell layer=symbol count=7 bad=1 recovery=PASS
COUNTEREXAMPLE S22:seven-are-still-separate layer=groups count=7 bad=0 recovery=PASS
WITNESS S23 used=BCDEFGI discarded=AH seams=6 maxDegree=3 topology=Y-tree bbox=15x8@(-6,0)
COUNTEREXAMPLE S23:locally-perfect-global-dead-end layer=groups count=7 bad=0 recovery=PASS
WITNESS S24 used=ACDEFGH discarded=BI seams=6 maxDegree=3 topology=bridge-Y-tree bbox=10x8@(-2,0)
COUNTEREXAMPLE S24:near-bridge-main-correct-side-wrong layer=symbol count=7 bad=1 recovery=PASS
COUNTEREXAMPLE S24:near-allocation-disconnected-seven layer=groups count=7 bad=0 recovery=PASS
WITNESS S25 used=ABCFGHI discarded=DE seams=6 maxDegree=3 topology=Y-tree bbox=8x13@(-1,0)
COUNTEREXAMPLE S25:leaving-hub-in-place-cannot-finish layer=quantity count=6 bad=0 recovery=PASS
COUNTEREXAMPLE S25:wrong-outer-angle-makes-side-seam layer=length count=7 bad=1 recovery=PASS
WITNESS S26 used=ABCDEHI discarded=FG seams=7 maxDegree=2 topology=seven-node-ring bbox=8x8@(-5,-3)
COUNTEREXAMPLE S26:F-closure-side-seam layer=length count=7 bad=1 recovery=PASS
COUNTEREXAMPLE S26:G-closure-side-seam layer=length count=7 bad=1 recovery=PASS
WITNESS S27 used=BCDEGHI discarded=AF seams=6 maxDegree=2 topology=bent-chain bbox=11x9@(0,-3)
COUNTEREXAMPLE S27:fixed-orientation-identity-swap layer=symbol count=7 bad=1 recovery=PASS
COUNTEREXAMPLE S27:f-near-symbols-following-seam layer=symbol count=7 bad=1 recovery=PASS
COUNTEREXAMPLE S27:a-rotated-input-following-seam layer=symbol count=7 bad=1 recovery=PASS
WITNESS S28 used=ACDEFHI discarded=BG seams=6 maxDegree=3 topology=Y-tree bbox=11x9@(-6,-7)
COUNTEREXAMPLE S28:familiar-first-symbol-at-hub layer=symbol count=7 bad=1 recovery=PASS
COUNTEREXAMPLE S28:correct-main-seams-but-side-touches layer=length count=7 bad=1 recovery=PASS
WITNESS S29 used=ABDEFGI discarded=CH seams=6 maxDegree=3 topology=dual-hub-bridge-tree bbox=9x8@(-2,0)
COUNTEREXAMPLE S29:same-bait-takes-left-anchor layer=quantity count=2 bad=0 recovery=PASS
COUNTEREXAMPLE S29:same-bait-takes-right-anchor layer=quantity count=2 bad=0 recovery=PASS
COUNTEREXAMPLE S29:closing-near-both-hubs-touches-the-side layer=symbol count=7 bad=1 recovery=PASS
WITNESS S30 used=ABCDFGI discarded=EH seams=6 maxDegree=2 topology=tree-or-ring bbox=9x10@(0,-2)
COUNTEREXAMPLE S30:ring-closing-side-seam layer=symbol count=7 bad=1 recovery=PASS
PASS replay: 30 witnesses, all counterexamples and recoveries use real reduce/read
PASS S13: seven-card three-equal-contact decoy reports length; witness seams are all two cells
PASS feedback matrix: quantity="还差 1 张"; length="这里贴了 3 格，只能贴 2 格"; symbol="这一格图案不同"
DEAD-END S01:D pair=B-D count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S01:A pair=B-A count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S02:B pair=D-B count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S02:E pair=D-E count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S03:F pair=H-F count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S03:C pair=H-C count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S04:D pair=E-D count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S04:I pair=E-I count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S05:H pair=E-H count=6 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S05:G first-same/second-different reports symbol at seven cards
DECOY S06:A first-same/second-different reports symbol at seven cards
DEAD-END S06:I pair=E-I count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S07:D pair=G-D count=6 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S07:C first-same/second-different reports symbol at seven cards
DEAD-END S08:D pair=A-D count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S08:G pair=A-G count=5 visited=1 deduped=1 exhausted=TRUE found=0
PROOF S08 reserve-h-for-i: visited=1, exhausted=TRUE, solutions=0
PROOF S08 wide branch Ar3@5,2 Br1@2,2 Er1@6,4 Fr1@6,0 Hr0@7,6 Ir2@0,1 visited=1, exhausted=TRUE, solutions=0
PROOF S08 wide branch Ar3@5,2 Br1@2,2 Er1@6,4 Fr1@6,0 Hr1@5,6 Ir2@0,1 visited=1, exhausted=TRUE, solutions=0
DEAD-END S09:H pair=A-H count=6 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S09:F first-same/second-different reports symbol at seven cards
DEAD-END S10:A pair=B-A count=6 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S10:G first-same/second-different reports symbol at seven cards
DEAD-END S11:H pair=E-H count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S11:B pair=E-B count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S12:C pair=G-C count=5 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S12:I first-same/second-different reports symbol at seven cards
DEAD-END S12:C pair=G-C count=6 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S13:I three equal contacts report length at seven cards
DECOY S13:E first-same/second-different reports symbol at seven cards
DEAD-END S14:A pair=H-A count=6 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S14:E legal main seam plus 2-cell side seam reports symbol
DECOY S15:F three equal contacts report length at seven cards
DECOY S15:B legal main seam plus 1-cell side seam reports length
DEAD-END S16:C pair=F-C count=6 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S16:G first-same/second-different reports symbol at seven cards
DEAD-END S17:G pair=H-G count=6 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S17:E legal main seam plus 3-cell side seam reports length
DECOY S18:B legal main seam plus 1-cell side seam reports length
DECOY S18:D legal main seam plus 1-cell side seam reports length
DEAD-END S19:B pair=I-B count=6 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S19:A first-same/second-different reports symbol at seven cards
DEAD-END S20:C pair=D-C count=6 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S20:E legal main seam plus 1-cell side seam reports length
DEAD-END S21:H pair=G-H count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S21:D pair=G-D count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S22:F pair=B-F count=6 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S22:I first-same/second-different reports symbol at seven cards
DEAD-END S23:H pair=D-H count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S23:A pair=D-A count=6 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S24:B legal main seam plus 2-cell side seam reports symbol
DEAD-END S24:I pair=A-I count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S25:E pair=C-E count=5 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S25:D legal main seam plus 1-cell side seam reports length
DECOY S26:F legal main seam plus 1-cell side seam reports length
DECOY S26:G legal main seam plus 1-cell side seam reports length
DEAD-END S27:F pair=D-F count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S27:A pair=D-A count=6 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S27:C pair=C-D count=6 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S28:B first-same/second-different reports symbol at seven cards
DECOY S28:G legal main seam plus 1-cell side seam reports length
DEAD-END S29:H pair=F-H count=2 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S29:C legal main seam plus 2-cell side seam reports symbol
DEAD-END S29:H pair=A-H count=2 visited=1 deduped=1 exhausted=TRUE found=0
DEAD-END S30:E pair=F-E count=6 visited=1 deduped=1 exhausted=TRUE found=0
DECOY S30:H legal main seam plus 2-cell side seam reports symbol
PASS discards: 60 verified local roles across 30 distinct pairs; {"A":7,"B":7,"C":6,"D":7,"E":7,"F":6,"G":7,"H":7,"I":6}; all dead-end searches exhausted
PROOF S02 zero-turn: visited=27 deduped=27 exhausted=TRUE solutions=0 initialTurns={"A":0,"B":0,"C":0,"D":0,"E":0,"F":0,"G":1,"H":0,"I":0} maxAxis=15
PROOF S07 no max-degree<=2 terminal: visited=225 deduped=225 exhausted=TRUE solutions=0 maxAxis=18
PROOF S09 no non-balanced terminal: visited=152, exhausted=TRUE, solutions=0
PROOF S23 recorded six-card H trap: visited=1 exhausted=TRUE solutions=0 cap=NONE timeout=NONE
PROOF S21 two admissible placements of G, wrong-allocation visited=2, exhausted=TRUE, solutions=0
PROOF S24 two admissible placements of A, wrong-allocation visited=3, exhausted=TRUE, solutions=0
PROOF S25 fixed original presets: visited=5, exhausted=TRUE, solutions=0; moved B to (0,5)
PROOF S27 swapping the same-multiset C/E at unchanged orientations breaks only C-G; actual rotations restore a legal bend
PROOF S28 one actual in-place clockwise action creates two legal seams, D-I and E-I
PASS S30 same seven=ABCDFGI treeSeams=6 ringSeams=7; expectedTopology is descriptive only
OPENING S01 FIRST count=3
OPENING-LIST S01 Ar0@0,0 Br0@0,9 Cr0@0,12 Hr0@0,3 Ir0@0,6 | Br0@0,9 Cr0@0,12 Dr0@0,0 Hr0@0,3 Ir0@0,6 | Br0@0,6 Cr0@0,9 Er0@0,12 Hr0@0,0 Ir0@0,3
OPENING S01 AUTHOR-ANCHOR-SECOND count=4
OPENING-SECOND-LIST S01 Ar0@0,13 Br0@2,6 Cr0@2,9 Er0@2,12 Hr0@2,0 Ir0@2,3 | Ar0@0,0 Br0@0,9 Cr0@0,12 Er0@0,15 Hr0@0,3 Ir0@0,6 | Br0@0,9 Cr0@0,12 Dr0@0,0 Er0@0,15 Hr0@0,3 Ir0@0,6 | Br0@0,6 Cr0@0,9 Er0@0,12 Fr0@0,15 Hr0@0,0 Ir0@0,3
OPENING S02 FIRST count=4
OPENING-LIST S02 Ar0@0,3 Br0@0,0 Cr0@0,6 Dr0@0,9 | Ar0@0,3 Cr0@0,6 Dr0@0,9 Er0@0,0 | Ar0@0,0 Cr0@0,3 Dr0@0,6 Fr1@2,6 | Ar0@0,0 Cr0@0,3 Dr0@0,6 Ir3@2,7
OPENING S02 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S02 Ar0@0,3 Br0@0,0 Cr0@0,6 Dr0@0,9 Fr1@2,9 | Ar0@0,3 Cr0@0,6 Dr0@0,9 Er0@0,0 Fr1@2,9 | Ar0@0,0 Cr0@0,3 Dr0@0,6 Fr1@2,6 Gr1@5,6
OPENING S03 FIRST count=4
OPENING-LIST S03 Cr0@0,0 Er0@0,3 Gr0@0,6 Hr0@0,9 | Er0@0,3 Fr0@0,0 Gr0@0,6 Hr0@0,9 | Er0@0,0 Gr0@0,3 Hr0@0,6 Ir1@2,7 | Er0@3,0 Gr0@3,3 Hr0@3,6 Ir3@0,1
OPENING S03 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S03 Ar1@5,7 Er0@0,0 Gr0@0,3 Hr0@0,6 Ir1@2,7 | Cr0@0,0 Er0@0,3 Gr0@0,6 Hr0@0,9 Ir1@2,10 | Er0@0,3 Fr0@0,0 Gr0@0,6 Hr0@0,9 Ir1@2,10
OPENING S04 FIRST count=4
OPENING-LIST S04 Ar0@0,3 Br0@0,6 Cr0@0,9 Dr0@0,15 Er0@0,12 Hr0@0,0 | Ar0@0,3 Br0@0,6 Cr0@0,9 Er0@0,12 Fr0@0,15 Hr0@0,0 | Ar0@0,3 Br0@0,6 Cr0@0,9 Er0@0,12 Gr0@0,15 Hr0@0,0 | Ar0@0,3 Br0@0,6 Cr0@0,9 Er0@0,12 Hr0@0,0 Ir0@0,15
OPENING S04 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S04 Ar0@0,3 Br0@0,6 Cr0@0,9 Dr0@0,18 Er0@0,12 Fr0@0,15 Hr0@0,0 | Ar0@0,3 Br0@0,6 Cr0@0,9 Er0@0,12 Fr0@0,15 Gr0@0,18 Hr0@0,0 | Ar0@0,3 Br0@0,6 Cr0@0,9 Er0@0,12 Fr0@0,15 Hr0@0,0 Ir0@0,18
OPENING S05 FIRST count=4
OPENING-LIST S05 Br0@0,0 Cr0@0,3 Dr0@0,6 Er0@0,9 Fr0@0,12 | Cr0@0,3 Dr0@0,6 Er0@0,9 Fr0@0,12 Gr0@0,0 | Cr0@0,0 Dr0@0,3 Er0@0,6 Fr0@0,9 Hr1@2,10 | Cr0@0,0 Dr0@0,3 Er0@0,6 Fr0@0,9 Ir1@2,10
OPENING S05 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S05 Ar1@5,10 Cr0@0,0 Dr0@0,3 Er0@0,6 Fr0@0,9 Ir1@2,10 | Br0@0,0 Cr0@0,3 Dr0@0,6 Er0@0,9 Fr0@0,12 Ir1@2,13 | Cr0@0,3 Dr0@0,6 Er0@0,9 Fr0@0,12 Gr0@0,0 Ir1@2,13
OPENING S06 complete legal pairs translation=72/4032 translation+global-4-turn=18/1008
OPENING-LIST S06 [["A",0,0,0],["F",2,1,3]] | [["A",0,0,2],["G",2,1,2]] | [["A",0,0,3],["F",3,0,0]] | [["A",0,0,3],["I",1,2,3]] | [["B",0,0,0],["C",0,3,0]] | [["B",0,0,0],["F",2,0,3]] | [["C",0,0,0],["H",2,1,1]] | [["C",0,0,2],["H",2,1,0]] | [["D",0,0,0],["H",0,3,0]] | [["D",0,0,2],["E",2,0,1]] | [["D",0,0,2],["F",2,1,3]] | [["E",0,0,0],["F",2,0,1]] | [["E",0,0,0],["G",0,3,3]] | [["E",0,0,0],["I",2,0,1]] | [["E",0,0,1],["I",3,0,2]] | [["E",0,0,2],["G",2,0,3]] | [["F",0,0,1],["G",3,0,1]] | [["F",0,0,3],["I",3,0,2]]
OPENING-WITNESS-ANCHORS S06 B-C{1/4} | C-H{4/5} | D-H{1/3}
OPENING-RARE S06 unique non-uniform=6/18 A-F{1/5} second=5 | A-I{0/5} second=2 | B-C{1/4} second=2 | C-H{4/5} second=2 | C-H{3/4} second=0 | D-H{1/3} second=3
OPENING S06 AUTHOR-ANCHOR-SECOND count=2
OPENING-SECOND-LIST S06 Br0@0,0 Cr0@0,3 Fr3@2,0 | Br0@0,0 Cr0@0,3 Hr1@2,4
OPENING S07 FIRST count=3
OPENING-LIST S07 Ar1@2,4 Fr0@0,0 Gr0@0,3 Hr0@0,6 | Er0@0,0 Fr0@0,3 Gr0@0,6 Hr0@0,9 | Fr0@0,0 Gr0@0,3 Hr0@0,6 Ir0@0,9
OPENING S07 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S07 Ar1@2,7 Er0@0,0 Fr0@0,3 Gr0@0,6 Hr0@0,9 | Br0@0,0 Er0@0,3 Fr0@0,6 Gr0@0,9 Hr0@0,12 | Er0@0,0 Fr0@0,3 Gr0@0,6 Hr0@0,9 Ir0@0,12
OPENING S08 FIRST count=3
OPENING-LIST S08 Ar3@3,2 Br1@0,2 Dr0@3,4 Fr1@4,0 | Ar3@3,2 Br1@0,2 Er1@4,4 Fr1@4,0 | Ar3@5,2 Br1@2,2 Fr1@6,0 Ir2@0,1
OPENING-BRANCH-COUNTS S08 Ar3@3,2 Br1@0,2 Dr0@3,4 Fr1@4,0 -> 1 | Ar3@3,2 Br1@0,2 Er1@4,4 Fr1@4,0 -> 4 | Ar3@5,2 Br1@2,2 Fr1@6,0 Ir2@0,1 -> 3
OPENING S08 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S08 Ar3@5,2 Br1@2,2 Dr0@5,4 Fr1@6,0 Ir2@0,1 | Ar3@5,2 Br1@2,2 Er1@6,4 Fr1@6,0 Ir2@0,1 | Ar3@8,2 Br1@5,2 Fr1@9,0 Hr1@0,1 Ir2@3,1
OPENING S09 FIRST count=3
OPENING-LIST S09 Gr0@0,0 Ir1@2,1 | Gr1@0,2 Ir1@1,0 | Gr1@0,0 Ir1@3,0
OPENING-BRANCH-COUNTS S09 Gr0@0,0 Ir1@2,1 -> 4 | Gr1@0,2 Ir1@1,0 -> 3 | Gr1@0,0 Ir1@3,0 -> 4
OPENING S09 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S09 Ar0@0,1 Gr1@2,2 Ir1@3,0 | Gr1@2,2 Hr0@0,1 Ir1@3,0 | Gr1@3,2 Hr3@0,2 Ir1@4,0
OPENING S10 FIRST count=2
OPENING-LIST S10 Ar0@6,9 Br0@4,8 Er0@0,0 Fr0@0,3 Hr0@2,4 Ir0@4,5 | Br0@4,8 Cr0@6,9 Er0@0,0 Fr0@0,3 Hr0@2,4 Ir0@4,5
OPENING-BRANCH-COUNTS S10 Ar0@6,9 Br0@4,8 Er0@0,0 Fr0@0,3 Hr0@2,4 Ir0@4,5 -> 0 | Br0@4,8 Cr0@6,9 Er0@0,0 Fr0@0,3 Hr0@2,4 Ir0@4,5 -> 2
OPENING S10 AUTHOR-ANCHOR-SECOND count=2
OPENING-SECOND-LIST S10 Br0@4,8 Cr0@6,9 Dr0@8,10 Er0@0,0 Fr0@0,3 Hr0@2,4 Ir0@4,5 | Br0@4,8 Cr0@6,9 Dr0@6,12 Er0@0,0 Fr0@0,3 Hr0@2,4 Ir0@4,5
OPENING S11 FIRST count=2
OPENING-LIST S11 Ar0@0,3 Cr1@2,4 Dr1@5,4 Ir0@0,0 | Ar0@0,3 Cr1@2,4 Dr1@2,1 Ir0@0,0
OPENING-BRANCH-COUNTS S11 Ar0@0,3 Cr1@2,4 Dr1@5,4 Ir0@0,0 -> 3 | Ar0@0,3 Cr1@2,4 Dr1@2,1 Ir0@0,0 -> 2
OPENING S11 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S11 Ar0@0,3 Cr1@2,4 Dr1@5,4 Er0@6,6 Ir0@0,0 | Ar0@0,3 Cr1@2,4 Dr1@5,4 Er2@6,1 Ir0@0,0 | Ar0@0,3 Cr1@2,4 Dr1@5,4 Hr0@8,4 Ir0@0,0
OPENING S12 FIRST count=2
OPENING-LIST S12 Dr2@0,3 Fr0@2,4 Hr0@0,0 | Fr0@2,4 Gr2@0,3 Hr0@0,0
OPENING-BRANCH-COUNTS S12 Dr2@0,3 Fr0@2,4 Hr0@0,0 -> 4 | Fr0@2,4 Gr2@0,3 Hr0@0,0 -> 3
OPENING S12 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S12 Br0@2,0 Fr0@2,5 Gr2@0,4 Hr0@0,1 | Cr0@0,4 Fr0@4,4 Gr2@2,3 Hr0@2,0 | Er3@0,3 Fr0@5,4 Gr2@3,3 Hr0@3,0
OPENING S13 FIRST count=3
OPENING-LIST S13 Ar0@0,6 Br0@0,9 Cr0@0,12 Dr1@2,13 Gr0@0,0 Hr0@0,3 | Ar0@0,6 Br0@0,9 Cr0@0,12 Gr0@0,0 Hr0@0,3 Ir1@2,13 | Ar0@0,6 Br0@0,9 Cr0@0,12 Gr0@0,0 Hr0@0,3 Ir3@2,0
OPENING S13 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S13 Ar0@0,6 Br0@0,9 Cr0@0,12 Dr1@2,13 Er1@5,13 Gr0@0,0 Hr0@0,3 | Ar0@0,6 Br0@0,9 Cr0@0,12 Dr1@2,13 Fr1@5,13 Gr0@0,0 Hr0@0,3 | Ar0@0,6 Br0@0,9 Cr0@0,12 Dr1@2,13 Gr0@0,0 Hr0@0,3 Ir3@2,0
OPENING S14 FIRST count=2
OPENING-LIST S14 Ar2@0,0 Cr1@8,4 Dr0@6,4 Fr1@3,5 Gr0@3,2 Hr1@0,3 | Cr1@8,4 Dr0@6,4 Fr1@3,5 Gr0@3,2 Hr1@0,3 Ir0@0,0
OPENING-BRANCH-COUNTS S14 Ar2@0,0 Cr1@8,4 Dr0@6,4 Fr1@3,5 Gr0@3,2 Hr1@0,3 -> 0 | Cr1@8,4 Dr0@6,4 Fr1@3,5 Gr0@3,2 Hr1@0,3 Ir0@0,0 -> 2
OPENING S14 AUTHOR-ANCHOR-SECOND count=2
OPENING-SECOND-LIST S14 Br0@0,0 Cr1@10,5 Dr0@8,5 Fr1@5,6 Gr0@5,3 Hr1@2,4 Ir0@2,1 | Br0@0,0 Cr1@8,7 Dr0@6,7 Fr1@3,8 Gr0@3,5 Hr1@0,6 Ir0@0,3
OPENING S15 FIRST count=2
OPENING-LIST S15 Ar1@0,3 Br0@0,0 Gr0@3,8 Hr1@0,8 Ir2@0,5 | Ar1@0,0 Cr1@3,0 Gr0@3,5 Hr1@0,5 Ir2@0,2
OPENING-BRANCH-COUNTS S15 Ar1@0,3 Br0@0,0 Gr0@3,8 Hr1@0,8 Ir2@0,5 -> 5 | Ar1@0,0 Cr1@3,0 Gr0@3,5 Hr1@0,5 Ir2@0,2 -> 2
OPENING S15 AUTHOR-ANCHOR-SECOND count=2
OPENING-SECOND-LIST S15 Ar1@0,3 Br0@0,0 Cr1@3,3 Gr0@3,8 Hr1@0,8 Ir2@0,5 | Ar1@0,0 Cr1@3,0 Dr2@6,0 Gr0@3,5 Hr1@0,5 Ir2@0,2
OPENING S16 FIRST count=2
OPENING-LIST S16 Ar1@0,0 Br0@1,2 Cr0@6,2 Dr1@3,3 | Ar1@0,0 Br0@1,2 Dr1@3,3 Er0@4,5
OPENING-BRANCH-COUNTS S16 Ar1@0,0 Br0@1,2 Cr0@6,2 Dr1@3,3 -> 3 | Ar1@0,0 Br0@1,2 Dr1@3,3 Er0@4,5 -> 2
OPENING S16 AUTHOR-ANCHOR-SECOND count=2
OPENING-SECOND-LIST S16 Ar1@0,0 Br0@1,2 Cr0@6,2 Dr1@3,3 Er0@4,5 | Ar1@0,0 Br0@1,2 Dr1@3,3 Er0@4,5 Fr0@6,6
OPENING S17 FIRST count=3
OPENING-LIST S17 Br1@0,3 Dr1@5,0 Fr1@2,0 Hr2@0,0 | Dr1@8,0 Fr1@5,0 Gr1@0,1 Hr2@3,0 | Dr1@8,0 Fr1@5,0 Hr2@3,0 Ir1@0,1
OPENING-BRANCH-COUNTS S17 Br1@0,3 Dr1@5,0 Fr1@2,0 Hr2@0,0 -> 7 | Dr1@8,0 Fr1@5,0 Gr1@0,1 Hr2@3,0 -> 1 | Dr1@8,0 Fr1@5,0 Hr2@3,0 Ir1@0,1 -> 2
OPENING S17 AUTHOR-ANCHOR-SECOND count=2
OPENING-SECOND-LIST S17 Ar1@0,0 Dr1@9,1 Fr1@6,1 Hr2@4,1 Ir1@1,2 | Br1@3,3 Dr1@8,0 Fr1@5,0 Hr2@3,0 Ir1@0,1
OPENING S18 complete legal pairs translation=60/4032 translation+global-4-turn=15/1008
OPENING-LIST S18 [["A",0,0,1],["C",3,0,1]] | [["A",0,0,2],["G",2,1,0]] | [["B",0,0,2],["C",2,1,2]] | [["C",0,0,1],["F",3,0,3]] | [["C",0,0,2],["E",2,1,1]] | [["C",0,0,3],["E",1,2,1]] | [["D",0,0,0],["H",2,1,2]] | [["D",0,0,1],["G",3,0,1]] | [["E",0,0,0],["G",2,0,1]] | [["E",0,0,2],["G",2,0,3]] | [["E",0,0,2],["H",0,3,1]] | [["E",0,0,2],["H",2,1,1]] | [["E",0,0,3],["G",3,0,2]] | [["F",0,0,2],["I",2,0,1]] | [["H",0,0,0],["I",2,1,1]]
OPENING-RARE S18 unique non-uniform=2/15 A-C{0/1} second=2 | C-F{3/5} second=5
OPENING S18 AUTHOR-ANCHOR-SECOND count=2
OPENING-SECOND-LIST S18 Ar0@3,3 Cr0@3,0 Er3@0,0 | Ar0@0,6 Cr0@0,3 Fr2@0,0
OPENING S19 FIRST count=2
OPENING-LIST S19 Er0@0,5 Fr1@2,5 Gr1@5,5 Hr3@6,3 Ir2@7,0 | Er0@0,5 Fr1@2,5 Gr3@3,3 Hr3@6,3 Ir2@7,0
OPENING-BRANCH-COUNTS S19 Er0@0,5 Fr1@2,5 Gr1@5,5 Hr3@6,3 Ir2@7,0 -> 2 | Er0@0,5 Fr1@2,5 Gr3@3,3 Hr3@6,3 Ir2@7,0 -> 3
OPENING S19 AUTHOR-ANCHOR-SECOND count=2
OPENING-SECOND-LIST S19 Br0@7,0 Er0@0,8 Fr1@2,8 Gr1@5,8 Hr3@6,6 Ir2@7,3 | Cr0@7,0 Er0@0,8 Fr1@2,8 Gr1@5,8 Hr3@6,6 Ir2@7,3
OPENING S20 FIRST count=2
OPENING-LIST S20 Ar0@0,0 Br1@2,0 Dr0@5,0 Hr0@1,5 Ir1@0,3 | Br1@2,0 Dr0@5,0 Gr0@0,0 Hr0@1,5 Ir1@0,3
OPENING-BRANCH-COUNTS S20 Ar0@0,0 Br1@2,0 Dr0@5,0 Hr0@1,5 Ir1@0,3 -> 2 | Br1@2,0 Dr0@5,0 Gr0@0,0 Hr0@1,5 Ir1@0,3 -> 8
OPENING S20 AUTHOR-ANCHOR-SECOND count=2
OPENING-SECOND-LIST S20 Ar0@0,0 Br1@2,0 Cr3@7,1 Dr0@5,0 Hr0@1,5 Ir1@0,3 | Ar0@0,0 Br1@2,0 Dr0@5,0 Fr3@7,1 Hr0@1,5 Ir1@0,3
OPENING S21 FIRST count=2
OPENING-LIST S21 Br0@0,0 Cr0@2,1 Er0@6,1 Fr0@8,0 Gr0@4,0 | Br0@0,0 Cr0@2,1 Er0@6,1 Fr0@8,0 Gr0@4,2
OPENING-BRANCH-COUNTS S21 Br0@0,0 Cr0@2,1 Er0@6,1 Fr0@8,0 Gr0@4,0 -> 3 | Br0@0,0 Cr0@2,1 Er0@6,1 Fr0@8,0 Gr0@4,2 -> 1
OPENING S21 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S21 Br0@0,3 Cr0@2,4 Dr0@4,0 Er0@6,4 Fr0@8,3 Gr0@4,3 | Br0@0,2 Cr0@2,3 Er0@6,3 Fr0@8,2 Gr0@4,2 Hr3@4,0 | Br0@0,3 Cr0@2,4 Er0@6,4 Fr0@8,3 Gr0@4,3 Ir0@4,0
OPENING S22 FIRST count=2
OPENING-LIST S22 Ar3@2,6 Br2@3,8 Er0@0,0 Gr1@0,3 Hr0@3,3 | Ar3@2,6 Br2@3,8 Er0@0,0 Gr1@0,3 Hr2@0,5
OPENING-BRANCH-COUNTS S22 Ar3@2,6 Br2@3,8 Er0@0,0 Gr1@0,3 Hr0@3,3 -> 3 | Ar3@2,6 Br2@3,8 Er0@0,0 Gr1@0,3 Hr2@0,5 -> 2
OPENING S22 AUTHOR-ANCHOR-SECOND count=2
OPENING-SECOND-LIST S22 Ar3@2,6 Br2@3,8 Cr3@0,9 Er0@0,0 Gr1@0,3 Hr2@0,5 | Ar3@2,6 Br2@3,8 Er0@0,0 Fr3@0,9 Gr1@0,3 Hr2@0,5
OPENING S23 complete legal pairs translation=72/4032 translation+global-4-turn=18/1008
OPENING-LIST S23 [["A",0,0,0],["B",2,1,2]] | [["A",0,0,2],["D",0,3,3]] | [["A",0,0,2],["E",2,1,0]] | [["A",0,0,2],["H",0,3,3]] | [["B",0,0,0],["C",0,3,0]] | [["B",0,0,1],["D",3,0,1]] | [["B",0,0,1],["E",3,0,1]] | [["B",0,0,1],["H",3,0,1]] | [["D",0,0,0],["G",2,0,3]] | [["D",0,0,0],["H",2,0,3]] | [["D",0,0,1],["E",3,0,1]] | [["D",0,0,1],["H",3,0,1]] | [["D",0,0,2],["F",2,1,0]] | [["E",0,0,1],["F",3,0,1]] | [["E",0,0,2],["I",2,1,2]] | [["G",0,0,0],["I",0,3,0]] | [["G",0,0,2],["H",0,3,3]] | [["G",0,0,2],["I",2,1,1]]
OPENING-WITNESS-ANCHORS S23 B-C{4/5} | E-F{0/4} | G-I{2/5}
OPENING-RARE S23 unique non-uniform=6/18 A-B{3/4} second=6 | B-C{4/5} second=3 | D-F{0/2} second=5 | E-F{0/4} second=3 | G-I{2/5} second=3 | G-I{1/2} second=0
OPENING S23 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S23 Br1@3,0 Cr1@0,0 Dr1@6,0 | Br1@3,0 Cr1@0,0 Er1@6,0 | Br1@3,0 Cr1@0,0 Hr1@6,0
OPENING S24 FIRST count=3
OPENING-LIST S24 Ar0@4,0 Er0@0,2 Fr0@2,1 Gr0@6,1 Hr0@8,2 | Ar0@4,1 Er0@0,1 Fr0@2,0 Gr0@6,0 Hr0@8,1 | Br0@4,0 Er0@0,2 Fr0@2,1 Gr0@6,1 Hr0@8,2
OPENING-BRANCH-COUNTS S24 Ar0@4,0 Er0@0,2 Fr0@2,1 Gr0@6,1 Hr0@8,2 -> 2 | Ar0@4,1 Er0@0,1 Fr0@2,0 Gr0@6,0 Hr0@8,1 -> 2 | Br0@4,0 Er0@0,2 Fr0@2,1 Gr0@6,1 Hr0@8,2 -> 0
OPENING S24 AUTHOR-ANCHOR-SECOND count=2
OPENING-SECOND-LIST S24 Ar0@4,3 Br3@2,0 Er0@0,3 Fr0@2,2 Gr0@6,2 Hr0@8,3 | Ar0@4,1 Cr0@4,4 Er0@0,1 Fr0@2,0 Gr0@6,0 Hr0@8,1
OPENING S25 FIRST count=2
OPENING-LIST S25 Ar1@6,3 Br0@4,2 Cr0@2,3 Er0@0,4 Ir0@7,0 | Ar1@6,3 Br0@4,2 Cr0@2,3 Fr0@0,2 Ir0@7,0
OPENING-BRANCH-COUNTS S25 Ar1@6,3 Br0@4,2 Cr0@2,3 Er0@0,4 Ir0@7,0 -> 0 | Ar1@6,3 Br0@4,2 Cr0@2,3 Fr0@0,2 Ir0@7,0 -> 2
OPENING S25 AUTHOR-ANCHOR-SECOND count=2
OPENING-SECOND-LIST S25 Ar1@6,4 Br0@4,3 Cr0@2,4 Fr0@0,3 Gr0@0,0 Ir0@7,1 | Ar1@6,4 Br0@4,3 Cr0@2,4 Fr0@0,3 Hr0@0,0 Ir0@7,1
OPENING S26 FIRST count=2
OPENING-LIST S26 Ar1@1,6 Cr0@5,3 Dr1@5,1 Er0@3,0 Hr3@0,1 Ir0@1,3 | Br1@4,6 Cr0@5,3 Dr1@5,1 Er0@3,0 Hr3@0,1 Ir0@1,3
OPENING-BRANCH-COUNTS S26 Ar1@1,6 Cr0@5,3 Dr1@5,1 Er0@3,0 Hr3@0,1 Ir0@1,3 -> 3 | Br1@4,6 Cr0@5,3 Dr1@5,1 Er0@3,0 Hr3@0,1 Ir0@1,3 -> 1
OPENING S26 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S26 Ar1@1,6 Br1@4,6 Cr0@5,3 Dr1@5,1 Er0@3,0 Hr3@0,1 Ir0@1,3 | Ar1@1,6 Cr0@5,3 Dr1@5,1 Er0@3,0 Fr0@1,8 Hr3@0,1 Ir0@1,3 | Ar1@2,6 Cr0@6,3 Dr1@6,1 Er0@4,0 Gr0@0,6 Hr3@1,1 Ir0@2,3
OPENING S27 FIRST count=2
OPENING-LIST S27 Br1@0,0 Cr3@1,2 Dr2@1,4 Er3@3,5 | Cr3@0,0 Dr2@0,2 Er3@2,3 Gr2@5,3
OPENING-BRANCH-COUNTS S27 Br1@0,0 Cr3@1,2 Dr2@1,4 Er3@3,5 -> 3 | Cr3@0,0 Dr2@0,2 Er3@2,3 Gr2@5,3 -> 3
OPENING S27 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S27 Br1@0,0 Cr3@1,2 Dr2@1,4 Er3@3,5 Gr2@6,5 | Br1@0,3 Cr3@1,5 Dr2@1,7 Er3@3,8 Ir0@0,0 | Br1@2,1 Cr3@3,3 Dr2@3,5 Er3@5,6 Ir2@0,0
OPENING S28 FIRST count=2
OPENING-LIST S28 Cr1@6,7 Dr1@5,5 Er3@5,0 Fr2@3,0 Hr1@0,0 Ir0@6,2 | Cr1@6,7 Dr1@5,5 Er3@5,0 Fr2@3,0 Hr1@0,0 Ir2@6,2
OPENING-BRANCH-COUNTS S28 Cr1@6,7 Dr1@5,5 Er3@5,0 Fr2@3,0 Hr1@0,0 Ir0@6,2 -> 0 | Cr1@6,7 Dr1@5,5 Er3@5,0 Fr2@3,0 Hr1@0,0 Ir2@6,2 -> 2
OPENING S28 AUTHOR-ANCHOR-SECOND count=2
OPENING-SECOND-LIST S28 Ar1@8,3 Cr1@6,7 Dr1@5,5 Er3@5,0 Fr2@3,0 Hr1@0,0 Ir2@6,2 | Ar3@8,2 Cr1@6,7 Dr1@5,5 Er3@5,0 Fr2@3,0 Hr1@0,0 Ir2@6,2
OPENING S29 FIRST count=2
OPENING-LIST S29 Ar1@0,5 Fr0@2,0 Ir1@1,3 | Ar1@0,5 Fr0@2,0 Ir3@1,3
OPENING-BRANCH-COUNTS S29 Ar1@0,5 Fr0@2,0 Ir1@1,3 -> 0 | Ar1@0,5 Fr0@2,0 Ir3@1,3 -> 2
OPENING S29 AUTHOR-ANCHOR-SECOND count=2
OPENING-SECOND-LIST S29 Ar1@0,5 Dr0@4,3 Fr0@2,0 Ir3@1,3 | Ar1@0,5 Dr2@4,3 Fr0@2,0 Ir3@1,3
OPENING S30 FIRST count=4
OPENING-LIST S30 Ar1@3,2 Br3@4,0 Ir3@0,2 | Ar1@3,3 Fr2@0,0 Ir3@0,3 | Ar1@4,2 Gr3@0,0 Ir3@1,2 | Ar1@3,2 Hr3@4,0 Ir3@0,2
OPENING S30 AUTHOR-ANCHOR-SECOND count=3
OPENING-SECOND-LIST S30 Ar1@4,2 Br3@5,0 Gr3@0,0 Ir3@1,2 | Ar1@4,4 Fr3@1,0 Gr3@0,2 Ir3@1,4 | Ar1@4,2 Gr3@0,0 Hr3@5,0 Ir3@1,2
PASS isomorphism: 435 cross-level pairs checked for ID/symbol renaming, translation, rotation, presets, discard roles, geometry and seam graphs
VIEW320 S01 trayPages=2 pageSize=3 board=280x254 focusCamera=-5,0 visibleAnchors=H/I/B/C finalBBox=2x21 visualRuntime=NOT-RUN
VIEW320 S02 trayPages=2 pageSize=3 board=280x254 focusCamera=-5,-2 visibleAnchors=A/C/D finalBBox=14x9 visualRuntime=NOT-RUN
VIEW320 S03 trayPages=2 pageSize=3 board=280x254 focusCamera=-5,-2 visibleAnchors=E/G/H finalBBox=8x9 visualRuntime=NOT-RUN
VIEW320 S04 trayPages=2 pageSize=3 board=280x254 focusCamera=1,4 visibleAnchors=H/A/B/C/E finalBBox=2x21 visualRuntime=NOT-RUN
VIEW320 S05 trayPages=2 pageSize=3 board=280x254 focusCamera=-5,0 visibleAnchors=C/D/E/F finalBBox=8x12 visualRuntime=NOT-RUN
VIEW320 S06 trayPages=3 pageSize=3 board=280x254 focusCamera=0,0 visibleAnchors=tray:B/C finalBBox=13x6 visualRuntime=NOT-RUN
VIEW320 S07 trayPages=2 pageSize=3 board=280x254 focusCamera=-5,1 visibleAnchors=F/G/H finalBBox=5x18 visualRuntime=NOT-RUN
VIEW320 S08 trayPages=2 pageSize=3 board=280x254 focusCamera=-6,-4 visibleAnchors=F/A/B finalBBox=12x8 visualRuntime=NOT-RUN
VIEW320 S09 trayPages=3 pageSize=3 board=280x254 focusCamera=1,-4 visibleAnchors=I finalBBox=6x15 visualRuntime=NOT-RUN
VIEW320 S10 trayPages=2 pageSize=3 board=280x254 focusCamera=-3,-1 visibleAnchors=E/F/H/I/B finalBBox=8x15 visualRuntime=NOT-RUN
VIEW320 S11 trayPages=2 pageSize=3 board=280x254 focusCamera=-3,-3 visibleAnchors=I/A/C finalBBox=11x12 visualRuntime=NOT-RUN
VIEW320 S12 trayPages=3 pageSize=3 board=280x254 focusCamera=0,-4 visibleAnchors=F/H finalBBox=8x8 visualRuntime=NOT-RUN
VIEW320 S13 trayPages=2 pageSize=3 board=280x254 focusCamera=-5,1 visibleAnchors=G/H/A/B/C finalBBox=8x15 visualRuntime=NOT-RUN
VIEW320 S14 trayPages=2 pageSize=3 board=280x254 focusCamera=-8,-6 visibleAnchors=C/D/F/G/H finalBBox=13x8 visualRuntime=NOT-RUN
VIEW320 S15 trayPages=2 pageSize=3 board=280x254 focusCamera=-6,-7 visibleAnchors=G/H/I/A finalBBox=10x8 visualRuntime=NOT-RUN
VIEW320 S16 trayPages=2 pageSize=3 board=280x254 focusCamera=-3,-4 visibleAnchors=A/B/D finalBBox=8x12 visualRuntime=NOT-RUN
VIEW320 S17 trayPages=2 pageSize=3 board=280x254 focusCamera=-7,-5 visibleAnchors=D/F/H finalBBox=12x8 visualRuntime=NOT-RUN
VIEW320 S18 trayPages=3 pageSize=3 board=280x254 focusCamera=0,0 visibleAnchors=tray:A/C finalBBox=8x9 visualRuntime=NOT-RUN
VIEW320 S19 trayPages=2 pageSize=3 board=280x254 focusCamera=-1,-7 visibleAnchors=E/F/H/I finalBBox=9x11 visualRuntime=NOT-RUN
VIEW320 S20 trayPages=2 pageSize=3 board=280x254 focusCamera=-3,-7 visibleAnchors=H/I/B/D finalBBox=12x8 visualRuntime=NOT-RUN
VIEW320 S21 trayPages=2 pageSize=3 board=280x254 focusCamera=-3,-5 visibleAnchors=B/C/E/F finalBBox=10x10 visualRuntime=NOT-RUN
VIEW320 S22 trayPages=2 pageSize=3 board=280x254 focusCamera=-3,-1 visibleAnchors=E/G/A/B finalBBox=7x11 visualRuntime=NOT-RUN
VIEW320 S23 trayPages=3 pageSize=3 board=280x254 focusCamera=0,0 visibleAnchors=tray:C/B finalBBox=15x8 visualRuntime=NOT-RUN
VIEW320 S24 trayPages=2 pageSize=3 board=280x254 focusCamera=-3,-4 visibleAnchors=E/F/G/H finalBBox=10x8 visualRuntime=NOT-RUN
VIEW320 S25 trayPages=2 pageSize=3 board=280x254 focusCamera=-7,-3 visibleAnchors=I/A/B/C finalBBox=8x13 visualRuntime=NOT-RUN
VIEW320 S26 trayPages=2 pageSize=3 board=280x254 focusCamera=-7,-6 visibleAnchors=C/D/E/H/I finalBBox=8x8 visualRuntime=NOT-RUN
VIEW320 S27 trayPages=2 pageSize=3 board=280x254 focusCamera=1,-4 visibleAnchors=C/D/E finalBBox=11x9 visualRuntime=NOT-RUN
VIEW320 S28 trayPages=2 pageSize=3 board=280x254 focusCamera=-7,-9 visibleAnchors=C/D/E/F/H finalBBox=11x9 visualRuntime=NOT-RUN
VIEW320 S29 trayPages=3 pageSize=3 board=280x254 focusCamera=-6,-3 visibleAnchors=F/A finalBBox=9x8 visualRuntime=NOT-RUN
VIEW320 S30 trayPages=3 pageSize=3 board=280x254 focusCamera=-2,1 visibleAnchors=A/I finalBBox=9x10 visualRuntime=NOT-RUN
PASS static viewport data; Godot integration remains signal:01 only, human playtest NOT-RUN, optimality UNPROVEN
PASS 30/30 levels; 435 cross-level isomorphism pairs; human=not-run; optimality=unproven; viewport=self-check only
```
