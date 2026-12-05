# Packing Batch 2 验证报告

- 一键命令为 `node docs/review/level-design-staging/packing/verify/verify-packing.mjs`。
- Node `v25.9.0`，真实规则由 `demo/core.js` 导入，完备对照使用 `verify/packing-search.mjs`。
- 当前验证范围为 P01、P02、P03、P04、P05、P06、P07、P08、P09、P10、P11、P12、P13、P14、P15、P16、P17、P18、P19、P20、P21、P22、P23、P24、P25、P26、P27、P28、P29、P30。
- 真人、视觉、Godot 原生及实体触控未运行。每关最少动作均未认证。
- 无舱完备对照强制覆盖除 P01/P02/P10 外全部 27 关；普通伙伴允许所有朝向，重型保持初始朝向，固定伙伴保持初态，穷尽全部满载摆法为零。
- P25/P26/P27/P29 的无锁对照以相位和不变量枚举四个可能相位，并放宽重型为全部朝向；更大的终局集合仍穷尽零解，证明完整无锁路径不存在。
- P28 单列零次转舱穷尽零解，并回放保留初始右锁、零换锁的真实见证。P02 的零次单体旋转对照另列。

## 完整实跑日志

```text
LOAD P01 ch1-p01.json sha256=c99458748a1036e9f89a4d8fa8d4bddab5a00a7b885c7a5de97b95f766621e85 cells=12 pieces=3 designCellPx=50
LOAD P02 ch1-p02.json sha256=1bcd5acfa37a5e21d205232a5b9daa4270f9b7eb08a9bd26e032b06f2b8cb727 cells=12 pieces=3 designCellPx=50
LOAD P03 ch1-p03.json sha256=40276ce61b9a41ecfe48bb25ca2dfffbcbf5262f6ed7f8b76a6e3a800365d7d1 cells=15 pieces=4 designCellPx=50
LOAD P04 ch1-p04.json sha256=cbbb0102b0cbde2d2bd9d07c42e6a7144b1361abdb327813097ba53eaa311ca6 cells=12 pieces=3 designCellPx=50
LOAD P05 ch1-p05.json sha256=ed2826609926a719ad4005d3f550535b7912191610bddc065822cf94da262e8b cells=15 pieces=4 designCellPx=50
LOAD P06 ch1-p06.json sha256=3e4ea289d3681fb3ce56df06abe3be0929209aac71a3aff6f51dd71aa14821f7 cells=15 pieces=4 designCellPx=46
LOAD P07 ch2-p07.json sha256=17b00808669c21409e5be98c0c90c8e97cedc35cd772ab6c6edf42ec454da6cf cells=16 pieces=4 designCellPx=50
LOAD P08 ch2-p08.json sha256=5fd765d59a37d644996c913bee129b7c858f6396fc034800781004fd3a077548 cells=16 pieces=4 designCellPx=50
LOAD P09 ch2-p09.json sha256=a648098b03066d17358252519c12bf76f7fdb2b9ca5d244da8cc19f1ce0924ca cells=18 pieces=5 designCellPx=50
LOAD P10 ch2-p10.json sha256=20e0648e4d88f5d0167b93ac570a5c4868e41af6fda25414abd4814cc0762526 cells=12 pieces=3 designCellPx=50
LOAD P11 ch2-p11.json sha256=f0bc25ffbfec5263f847feadd56f09edce3f6e982c8eb63601bb2fb316dff28a cells=18 pieces=5 designCellPx=50
LOAD P12 ch2-p12.json sha256=35f8c0080e54c676bf9a5993a291fd886a5370630927e07c30a3a0abf6af8923 cells=20 pieces=5 designCellPx=50
LOAD P13 ch3-p13.json sha256=38bbd0693121f55de8ba055add1e75196bda9027e9a1d158ab9dd0c21fcfa3e4 cells=17 pieces=4 designCellPx=46
LOAD P14 ch3-p14.json sha256=2bb99ae4aab12e602b11db08105d6879ab352e1de301684b583f793aa95501b4 cells=17 pieces=4 designCellPx=46
LOAD P15 ch3-p15.json sha256=093fec7e789c20435dff9a2fb24e398efce55c6a4edc346cd1ec08b2bb058b90 cells=18 pieces=4 designCellPx=46
LOAD P16 ch3-p16.json sha256=d6799a2b91f675b0dccda698f7e65344323a1617e8710a004c3e74f17723bfd1 cells=15 pieces=3 designCellPx=46
LOAD P17 ch3-p17.json sha256=c8ee037360eccd2888ab45215f5464618577e5a11d9f4c98c84ecc9035a79be4 cells=20 pieces=5 designCellPx=46
LOAD P18 ch3-p18.json sha256=8dbc631c999899f915fc113b112dda6538e75c0f43033f0af66062ebc23ed625 cells=20 pieces=5 designCellPx=46
LOAD P19 ch4-p19.json sha256=264beb63cbcc952cb2dd3706cad549181d73d3476f602bec73346851889519d6 cells=18 pieces=4 designCellPx=46
LOAD P20 ch4-p20.json sha256=323cef2b35232ab061f24ad80b13e71fce9799e48c3c75cca0f664afa846d9b7 cells=18 pieces=4 designCellPx=46
LOAD P21 ch4-p21.json sha256=43b8d072889831e35a76d134d2a516aff5119865319f559770d4f8b03208d7f4 cells=18 pieces=4 designCellPx=46
LOAD P22 ch4-p22.json sha256=f54d294998671211364adaf2459252cd4d87e611329fc64efffe2023d5c306d7 cells=16 pieces=4 designCellPx=46
LOAD P23 ch4-p23.json sha256=7d64c0276e707cc5e0ce193aabd771c5ea2f014729162a339b73525666ba669e cells=20 pieces=5 designCellPx=46
LOAD P24 ch4-p24.json sha256=46a79b60ab66f3153ce46882d82d987e4bc4fc1fb16d680b088686dd160d40f9 cells=20 pieces=5 designCellPx=46
LOAD P25 ch5-p25.json sha256=53ae811649d7aff6a3cc6971167796479266f1ffa731237b2f0b43ee27ebb2a7 cells=14 pieces=4 designCellPx=46
LOAD P26 ch5-p26.json sha256=497c5f2528a85ebe1a37b8ca06800bb1a6da9f7bc0f1cf7798812f01b84f8886 cells=16 pieces=5 designCellPx=46
LOAD P27 ch5-p27.json sha256=f53862a592ae26473c014acbf7dbac829f38b4be9056ebb340429632c1338b1e cells=20 pieces=5 designCellPx=46
LOAD P28 ch5-p28.json sha256=f925159977fefdec7cef8e9b463f8b7193f7d09b23d4d4303da6404aa012ddb1 cells=14 pieces=4 designCellPx=50
LOAD P29 ch5-p29.json sha256=ad0619ff1d1fd7df3721762cd2363cfcb9e941a2c4ef76aaccaded447042d749 cells=24 pieces=6 designCellPx=40
LOAD P30 ch5-p30.json sha256=1e3ba8ef7b80412aa3ee5b02b7e38fce901a640b3454e4c6efa5b5377462202c cells=18 pieces=4 designCellPx=46
PROBE normalization rotation=1 mirrored=false renamedIds=true equivalent=true
PROBE normalization rotation=0 mirrored=true renamedIds=true equivalent=true
PROBE normalization rotation=3 mirrored=true renamedIds=true equivalent=true
PASS P01 witness actions=3 moves=3 turns=[] held=none terminal=full
CONTROL P01/legal-off-witness-placement legalMisstep=true continuationsBefore=1 after=0
PASS P01/legal-off-witness-placement category=legal-misstep actions=1 recovery=4 rejected=0 recovered=true
CONTROL P01/geometry-outside-board category=geometry-rejection reason=missing-board-cell missing=[{"id":"C","x":5,"y":4},{"id":"C","x":6,"y":4},{"id":"C","x":7,"y":4},{"id":"C","x":8,"y":4}] overlap=[] crossSeamBlockers=[]
PASS P01/geometry-outside-board category=geometry-rejection actions=1 recovery=3 rejected=1 recovered=true
PASS P02 witness actions=4 moves=4 turns=[] held=none terminal=full
CONTROL P02/legal-unrotated-five-cell-piece legalMisstep=true continuationsBefore=1 after=0
PASS P02/legal-unrotated-five-cell-piece category=legal-misstep actions=1 recovery=5 rejected=0 recovered=true
CONTROL P02/geometry-outside-board category=geometry-rejection reason=missing-board-cell missing=[{"id":"C","x":7,"y":4},{"id":"C","x":7,"y":5},{"id":"C","x":6,"y":4},{"id":"C","x":6,"y":5},{"id":"C","x":5,"y":4}] overlap=[] crossSeamBlockers=[]
PASS P02/geometry-outside-board category=geometry-rejection actions=1 recovery=4 rejected=1 recovered=true
PASS P03 witness actions=5 moves=5 turns=[1] held=none terminal=full
CONTROL P03/legal-extra-turn-changes-fixed-pair legalMisstep=true continuationsBefore=1 after=0
PASS P03/legal-extra-turn-changes-fixed-pair category=legal-misstep actions=2 recovery=5 rejected=0 recovered=true
CONTROL P03/geometry-outside-board category=geometry-rejection reason=missing-board-cell missing=[{"id":"D","x":6,"y":4},{"id":"D","x":7,"y":4},{"id":"D","x":6,"y":5},{"id":"D","x":7,"y":5},{"id":"D","x":6,"y":6}] overlap=[] crossSeamBlockers=[]
PASS P03/geometry-outside-board category=geometry-rejection actions=1 recovery=5 rejected=1 recovered=true
PASS P04 witness actions=2 moves=2 turns=[1] held=none terminal=full
CONTROL P04/legal-extra-turn-changes-fixed-pair legalMisstep=true continuationsBefore=1 after=0
PASS P04/legal-extra-turn-changes-fixed-pair category=legal-misstep actions=2 recovery=2 rejected=0 recovered=true
CONTROL P04/geometry-fixed-pair-overlap category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"C","blocker":"A","x":0,"y":2},{"id":"C","blocker":"A","x":1,"y":2}] crossSeamBlockers=[]
PASS P04/geometry-fixed-pair-overlap category=geometry-rejection actions=1 recovery=2 rejected=1 recovered=true
PASS P05 witness actions=7 moves=7 turns=[1] held=none terminal=full
CONTROL P05/legal-greedy-blocks-cabin-turn legalMisstep=true affectedAction={"type":"turnCabin","index":0,"accepted":true} before=accepted after=cross-seam-blocker
PASS P05/legal-greedy-blocks-cabin-turn category=legal-misstep actions=1 recovery=8 rejected=0 recovered=true
CONTROL P05/geometry-greedy-blocks-cabin-turn category=geometry-rejection reason=cross-seam-blocker missing=[] overlap=[] crossSeamBlockers=["C"]
PASS P05/geometry-greedy-blocks-cabin-turn category=geometry-rejection actions=2 recovery=8 rejected=1 recovered=true
PASS P06 witness actions=6 moves=6 turns=[1] held=none terminal=full
PROOF P06 heavyBorrowCarried=true terminalCells=[[5,0],[4,0],[4,1]] allOutsideCabin=true
CONTROL P06/legal-heavy-stays-in-cabin legalMisstep=true continuationsBefore=1 after=0
PASS P06/legal-heavy-stays-in-cabin category=legal-misstep actions=4 recovery=4 rejected=0 recovered=true
CONTROL P06/geometry-outside-board category=geometry-rejection reason=missing-board-cell missing=[{"id":"C","x":7,"y":5},{"id":"C","x":8,"y":5},{"id":"C","x":9,"y":5}] overlap=[] crossSeamBlockers=[]
PASS P06/geometry-outside-board category=geometry-rejection actions=1 recovery=6 rejected=1 recovered=true
PASS P07 witness actions=4 moves=4 turns=[1] held=none terminal=full
PROOF P07 normal B rides turn from (0,0,r3) to (1,0,r0)
CONTROL P07/legal-reposition-after-carry legalMisstep=true continuationsBefore=1 after=0
PASS P07/legal-reposition-after-carry category=legal-misstep actions=3 recovery=3 rejected=0 recovered=true
CONTROL P07/geometry-straddling-passenger category=geometry-rejection reason=cross-seam-blocker missing=[] overlap=[] crossSeamBlockers=["B"]
PASS P07/geometry-straddling-passenger category=geometry-rejection actions=2 recovery=4 rejected=1 recovered=true
PASS P08 witness actions=5 moves=5 turns=[1] held=none terminal=full
PROOF P08 B blocks the turn before return, fits in new terminal after turn
CONTROL P08/legal-early-return-to-board legalMisstep=true affectedAction={"type":"turnCabin","index":0} before=accepted after=cross-seam-blocker
PASS P08/legal-early-return-to-board category=legal-misstep actions=2 recovery=5 rejected=0 recovered=true
CONTROL P08/geometry-initial-passenger-blocks category=geometry-rejection reason=cross-seam-blocker missing=[] overlap=[] crossSeamBlockers=["B"]
PASS P08/geometry-initial-passenger-blocks category=geometry-rejection actions=1 recovery=5 rejected=1 recovered=true
PASS P09 witness actions=11 moves=11 turns=[1] held=none terminal=full
CONTROL P09/legal-greedy-occupies-loading-port legalMisstep=true affectedAction={"type":"place","id":"H","x":2,"y":0} before=accepted after=overlap
PASS P09/legal-greedy-occupies-loading-port category=legal-misstep actions=1 recovery=12 rejected=0 recovered=true
CONTROL P09/geometry-greedy-occupies-loading-port category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"H","blocker":"D","x":3,"y":1},{"id":"H","blocker":"D","x":3,"y":0},{"id":"H","blocker":"D","x":2,"y":0}] crossSeamBlockers=[]
PASS P09/geometry-greedy-occupies-loading-port category=geometry-rejection actions=2 recovery=12 rejected=1 recovered=true
PASS P10 witness actions=3 moves=3 turns=[0] held=none terminal=full
PROOF P10 no turn, heavy H retains the initial orientation
CONTROL P10/legal-heavy-one-cell-too-far-left legalMisstep=true continuationsBefore=1 after=0
PASS P10/legal-heavy-one-cell-too-far-left category=legal-misstep actions=1 recovery=3 rejected=0 recovered=true
CONTROL P10/geometry-heavy-overhangs-rim category=geometry-rejection reason=missing-board-cell missing=[{"id":"H","x":4,"y":0},{"id":"H","x":4,"y":1}] overlap=[] crossSeamBlockers=[]
PASS P10/geometry-heavy-overhangs-rim category=geometry-rejection actions=1 recovery=3 rejected=1 recovered=true
PASS P11 witness actions=5 moves=5 turns=[1] held=none terminal=full
PROOF P11 moving C to its terminal frees the same H loading placement
CONTROL P11/geometry-initial-loading-port-occupied category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"H","blocker":"C","x":3,"y":0},{"id":"H","blocker":"C","x":2,"y":0}] crossSeamBlockers=[]
PASS P11/geometry-initial-loading-port-occupied category=geometry-rejection actions=1 recovery=5 rejected=1 recovered=true
CONTROL P11/legal-return-to-cleared-worktable legalMisstep=true affectedAction={"type":"place","id":"H","x":2,"y":0} before=accepted after=overlap
PASS P11/legal-return-to-cleared-worktable category=legal-misstep actions=2 recovery=5 rejected=0 recovered=true
PASS P12 witness actions=6 moves=6 turns=[2] held=none terminal=full
PROOF P12 unique loading position moves from (1,1) to (1,0); zero/one turn exact-cover exhausted with no terminal
CONTROL P12/geometry-stale-loading-port-after-first-turn category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"H","blocker":"A","x":3,"y":1}] crossSeamBlockers=[]
PASS P12/geometry-stale-loading-port-after-first-turn category=geometry-rejection actions=2 recovery=5 rejected=1 recovered=true
CONTROL P12/legal-filling-the-new-worktable legalMisstep=true affectedAction={"type":"place","id":"H","x":1,"y":0} before=accepted after=overlap
PASS P12/legal-filling-the-new-worktable category=legal-misstep actions=2 recovery=6 rejected=0 recovered=true
PASS P13 witness actions=3 moves=3 turns=[1,0] held=none terminal=full
PROOF P13 right cabin phase and B pose remain unchanged after left turn
CONTROL P13/legal-square-blocks-left-turn legalMisstep=true affectedAction={"type":"turnCabin","index":0} before=accepted after=missing-board-cell
PASS P13/legal-square-blocks-left-turn category=legal-misstep actions=1 recovery=4 rejected=0 recovered=true
CONTROL P13/geometry-left-pocket-before-turn category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"C","blocker":"A","x":0,"y":2},{"id":"C","blocker":"A","x":1,"y":2}] crossSeamBlockers=[]
PASS P13/geometry-left-pocket-before-turn category=geometry-rejection actions=1 recovery=3 rejected=1 recovered=true
PASS P14 witness actions=5 moves=5 turns=[1,0] held=none terminal=full
PROOF P14 H is rotated in left cabin and transferred to right terminal without another turn
CONTROL P14/legal-filler-uses-both-cabins legalMisstep=true continuationsBefore=1 after=0
PASS P14/legal-filler-uses-both-cabins category=legal-misstep actions=4 recovery=3 rejected=0 recovered=true
CONTROL P14/geometry-heavy-overlaps-fixed-left-rail category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"H","blocker":"A","x":0,"y":2},{"id":"H","blocker":"A","x":0,"y":1},{"id":"H","blocker":"A","x":0,"y":0}] crossSeamBlockers=[]
PASS P14/geometry-heavy-overlaps-fixed-left-rail category=geometry-rejection actions=1 recovery=5 rejected=1 recovered=true
PASS P15 witness actions=4 moves=4 turns=[1,1] held=none terminal=full
CONTROL P15/legal-early-cross-seam-blocks-right legalMisstep=true affectedAction={"type":"turnCabin","index":1,"accepted":true} before=accepted after=cross-seam-blocker
PASS P15/legal-early-cross-seam-blocks-right category=legal-misstep actions=2 recovery=4 rejected=0 recovered=true
CONTROL P15/geometry-early-cross-seam-blocks-right category=geometry-rejection reason=cross-seam-blocker missing=[] overlap=[] crossSeamBlockers=["D"]
PASS P15/geometry-early-cross-seam-blocks-right category=geometry-rejection actions=3 recovery=4 rejected=1 recovered=true
PASS P16 witness actions=2 moves=2 turns=[1,0] held=none terminal=full
PROOF P16 right cabin phase and B pose remain unchanged after left turn
CONTROL P16/legal-rotate-the-waiting-piece legalMisstep=true affectedAction={"type":"place","id":"C","x":0,"y":1} before=accepted after=missing-board-cell
PASS P16/legal-rotate-the-waiting-piece category=legal-misstep actions=2 recovery=2 rejected=0 recovered=true
CONTROL P16/geometry-right-side-has-no-turning-clearance category=geometry-rejection reason=missing-board-cell missing=[{"id":"B","x":5,"y":2},{"id":"B","x":4,"y":2}] overlap=[] crossSeamBlockers=[]
PASS P16/geometry-right-side-has-no-turning-clearance category=geometry-rejection actions=1 recovery=2 rejected=1 recovered=true
PASS P17 witness actions=6 moves=6 turns=[1,0] held=none terminal=full
PROOF P17 cross-seam H, heavy borrow required across 4 fixed phases
CONTROL P17/geometry-heavy-terminal-anchor-before-borrow category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"H","blocker":"A","x":1,"y":0}] crossSeamBlockers=[]
PASS P17/geometry-heavy-terminal-anchor-before-borrow category=geometry-rejection actions=1 recovery=6 rejected=1 recovered=true
CONTROL P17/legal-cross-seam-passenger-blocks-borrow legalMisstep=true affectedAction={"type":"turnCabin","index":0} before=accepted after=cross-seam-blocker
PASS P17/legal-cross-seam-passenger-blocks-borrow category=legal-misstep actions=2 recovery=6 rejected=0 recovered=true
PASS P18 witness actions=5 moves=5 turns=[1,1] held=none terminal=full
PROOF P18 cross-seam C, heavy borrow required across 16 fixed phases
PROOF P18 both sides must turn even with unrestricted heavy orientations
CONTROL P18/geometry-seal-before-right-cavity-ready category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"C","blocker":"B","x":3,"y":2}] crossSeamBlockers=[]
PASS P18/geometry-seal-before-right-cavity-ready category=geometry-rejection actions=3 recovery=3 rejected=1 recovered=true
CONTROL P18/legal-receiver-bridges-before-right-turn legalMisstep=true affectedAction={"type":"turnCabin","index":1} before=accepted after=cross-seam-blocker
PASS P18/legal-receiver-bridges-before-right-turn category=legal-misstep actions=5 recovery=6 rejected=0 recovered=true
PASS P19 witness actions=3 moves=3 turns=[1,3] held=none terminal=full
PROOF P19 active +1 and passive -1 in one linked turn; carried groups=[{"index":0,"turns":1,"carried":["A"]},{"index":1,"turns":3,"carried":["B"]}]
CONTROL P19/legal-wrong-active-side sameSetup=true wrongPhase=3,1 exhausted=true correctPhase=1,3 hasTerminal=true
PASS P19/legal-wrong-active-side category=legal-misstep actions=1 recovery=4 rejected=0 recovered=true
CONTROL P19/geometry-fill-before-linkage category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"C","blocker":"A","x":0,"y":2},{"id":"C","blocker":"A","x":1,"y":2}] crossSeamBlockers=[]
PASS P19/geometry-fill-before-linkage category=geometry-rejection actions=1 recovery=3 rejected=1 recovered=true
PASS P20 witness actions=4 moves=4 turns=[1,3] held=none terminal=full
PROOF P20 active +1 and passive -1 in one linked turn; carried groups=[{"index":0,"turns":1,"carried":["H"]},{"index":1,"turns":3,"carried":["B"]}]
CONTROL P20/legal-wrong-active-side sameSetup=true wrongPhase=3,1 exhausted=true correctPhase=1,3 hasTerminal=true
PASS P20/legal-wrong-active-side category=legal-misstep actions=2 recovery=4 rejected=0 recovered=true
CONTROL P20/geometry-square-before-tail-clears category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"D","blocker":"B","x":5,"y":1},{"id":"D","blocker":"B","x":5,"y":2}] crossSeamBlockers=[]
PASS P20/geometry-square-before-tail-clears category=geometry-rejection actions=2 recovery=3 rejected=1 recovered=true
PASS P21 witness actions=4 moves=4 turns=[1,3] held=none terminal=full
PROOF P21 active +1 and passive -1 in one linked turn; carried groups=[{"index":0,"turns":1,"carried":["A"]},{"index":1,"turns":3,"carried":["H"]}]
CONTROL P21/legal-wrong-active-side sameSetup=true wrongPhase=3,1 exhausted=true correctPhase=1,3 hasTerminal=true
PASS P21/legal-wrong-active-side category=legal-misstep actions=2 recovery=4 rejected=0 recovered=true
CONTROL P21/geometry-right-dock-still-occupied category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"D","blocker":"H","x":5,"y":1},{"id":"D","blocker":"H","x":5,"y":2}] crossSeamBlockers=[]
PASS P21/geometry-right-dock-still-occupied category=geometry-rejection actions=2 recovery=3 rejected=1 recovered=true
PASS P22 witness actions=2 moves=2 turns=[1,3] held=none terminal=full
PROOF P22 active +1 and passive -1 in one linked turn; carried groups=[{"index":0,"turns":1,"carried":["A"]},{"index":1,"turns":3,"carried":["B"]}]
CONTROL P22/legal-unneeded-turn-of-finishing-bar legalMisstep=true affectedAction={"type":"place","id":"C","x":0,"y":0} before=accepted after=missing-board-cell
PASS P22/legal-unneeded-turn-of-finishing-bar category=legal-misstep actions=2 recovery=2 rejected=0 recovered=true
CONTROL P22/geometry-before-linked-clearance category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"C","blocker":"A","x":1,"y":0},{"id":"C","blocker":"B","x":4,"y":0}] crossSeamBlockers=[]
PASS P22/geometry-before-linked-clearance category=geometry-rejection actions=1 recovery=2 rejected=1 recovered=true
PASS P23 witness actions=11 moves=11 turns=[1,3] held=none terminal=full
CONTROL P23/legal-wrong-passenger-orientation legalMisstep=true continuationsBefore=1 after=0
PASS P23/legal-wrong-passenger-orientation category=legal-misstep actions=3 recovery=10 rejected=0 recovered=true
CONTROL P23/geometry-driven-passenger-missing-cell category=geometry-rejection reason=missing-board-cell missing=[{"id":"A","x":4,"y":2}] overlap=[] crossSeamBlockers=[]
PASS P23/geometry-driven-passenger-missing-cell category=geometry-rejection actions=1 recovery=11 rejected=1 recovered=true
PASS P24 witness actions=7 moves=7 turns=[2,2] held=none terminal=full
PROOF P24 first linked turn opens H loader, second carries H, moving D clears receiver; zero/one-turn phases exhausted even with relaxed heavy rotation
CONTROL P24/geometry-receiver-not-cleared-after-second-link category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"H","blocker":"D","x":4,"y":0}] crossSeamBlockers=[]
PASS P24/geometry-receiver-not-cleared-after-second-link category=geometry-rejection actions=4 recovery=4 rejected=1 recovered=true
CONTROL P24/legal-early-filler-blocks-second-link legalMisstep=true affectedAction={"type":"turnCabin","index":0} before=accepted after=cross-seam-blocker
PASS P24/legal-early-filler-blocks-second-link category=legal-misstep actions=2 recovery=7 rejected=0 recovered=true
PASS P25 witness actions=4 moves=4 turns=[1,0] held=1 terminal=full
PROOF P25 protected right side stays at initial phase and lock
CONTROL P25/legal-release-the-protection legalMisstep=true affectedAction={"type":"turnCabin","index":0} before=accepted after=missing-board-cell
PASS P25/legal-release-the-protection category=legal-misstep actions=2 recovery=4 rejected=0 recovered=true
CONTROL P25/geometry-turn-without-holding category=geometry-rejection reason=missing-board-cell missing=[{"id":"B","x":3,"y":2}] overlap=[] crossSeamBlockers=[]
PASS P25/geometry-turn-without-holding category=geometry-rejection actions=1 recovery=4 rejected=1 recovered=true
PASS P26 witness actions=7 moves=7 turns=[1,0] held=1 terminal=full
PROOF P26 protected right side stays at initial phase and lock
PROOF P26 H enters, exits and re-enters a held cabin without changing its lock
CONTROL P26/legal-post-transfer-storage-blocks-filler legalMisstep=true continuationsBefore=1 after=0
PASS P26/legal-post-transfer-storage-blocks-filler category=legal-misstep actions=6 recovery=3 rejected=0 recovered=true
CONTROL P26/geometry-heavy-overlaps-fixed-left category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"H","blocker":"A","x":0,"y":1},{"id":"H","blocker":"A","x":0,"y":0}] crossSeamBlockers=[]
PASS P26/geometry-heavy-overlaps-fixed-left category=geometry-rejection actions=3 recovery=5 rejected=1 recovered=true
PASS P27 witness actions=7 moves=7 turns=[1,1] held=0 terminal=full
PROOF P27 H fits only 3x3 in all orientations; switch lock sides; ablate each side, clutch and heavy borrow
CONTROL P27/geometry-heavy-straddles-small-workstation category=geometry-rejection reason=cross-seam-blocker missing=[] overlap=[] crossSeamBlockers=["H"]
PASS P27/geometry-heavy-straddles-small-workstation category=geometry-rejection actions=2 recovery=8 rejected=1 recovered=true
CONTROL P27/legal-unlocking-large-side-reintroduces-cross-seam-blocker legalMisstep=true affectedAction={"type":"turnCabin","index":1} before=accepted after=cross-seam-blocker
PASS P27/legal-unlocking-large-side-reintroduces-cross-seam-blocker category=legal-misstep actions=6 recovery=3 rejected=0 recovered=true
PASS P28 witness actions=3 moves=3 turns=[1,0] held=1 terminal=full
PROOF P28 protected right side stays at initial phase and lock
PROOF P28 zero-cabin-turn exact-cover exhausted=true solutions=0 ordinaryRotations=all initialRightLock=retained
PROOF P28 uses the initial right lock and never changes lock state
CONTROL P28/legal-unlock-then-turn-as-if-protected sameSetup=true wrongPhase=1,3 exhausted=true correctPhase=1,0 hasTerminal=true
PASS P28/legal-unlock-then-turn-as-if-protected category=legal-misstep actions=2 recovery=5 rejected=0 recovered=true
CONTROL P28/geometry-try-loading-left-pocket-early category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"C","blocker":"A","x":0,"y":2},{"id":"C","blocker":"A","x":1,"y":2}] crossSeamBlockers=[]
PASS P28/geometry-try-loading-left-pocket-early category=geometry-rejection actions=1 recovery=3 rejected=1 recovered=true
PASS P29 witness actions=13 moves=13 turns=[1,2] held=1 terminal=full
CONTROL P29/legal-heavy-misses-terminal legalMisstep=true continuationsBefore=1 after=0
PASS P29/legal-heavy-misses-terminal category=legal-misstep actions=9 recovery=6 rejected=0 recovered=true
CONTROL P29/geometry-outside-board category=geometry-rejection reason=missing-board-cell missing=[{"id":"H","x":10,"y":5},{"id":"H","x":9,"y":5},{"id":"H","x":8,"y":5},{"id":"H","x":8,"y":6}] overlap=[] crossSeamBlockers=[]
PASS P29/geometry-outside-board category=geometry-rejection actions=1 recovery=13 rejected=1 recovered=true
CONTROL P29/rule-turn-locked-left-too-early category=rule-rejection reason=held-cabin missing=[] overlap=[] crossSeamBlockers=[]
PASS P29/rule-turn-locked-left-too-early category=rule-rejection actions=1 recovery=13 rejected=1 recovered=true
PASS P30 witness actions=5 moves=5 turns=[1,0] held=1 terminal=full
PROOF P30 protected right side stays at initial phase and lock
PROOF P30 PR-06 last placement completes with changed phase [1,0] and held side 1
CONTROL P30/legal-unlock-before-turn sameSetup=true wrongPhase=1,3 exhausted=true correctPhase=1,0 hasTerminal=true
PASS P30/legal-unlock-before-turn category=legal-misstep actions=4 recovery=5 rejected=0 recovered=true
CONTROL P30/geometry-filler-before-heavy-turn category=geometry-rejection reason=overlap missing=[] overlap=[{"id":"C","blocker":"H","x":0,"y":1},{"id":"C","blocker":"H","x":0,"y":2}] crossSeamBlockers=[]
PASS P30/geometry-filler-before-heavy-turn category=geometry-rejection actions=3 recovery=3 rejected=1 recovered=true
PROOF P03 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P04 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P05 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P06 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P07 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P08 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P09 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P11 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P12 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P13 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P14 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P15 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P16 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P17 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P18 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P19 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P20 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P21 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P22 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P23 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P24 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P25 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P26 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P27 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P28 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P29 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P30 cabin-disabled exact-cover exhausted=true solutions=0
PROOF P02 zero-turn exact-cover exhausted=true solutions=0
PROOF P25 clutch-free phase=[0,0] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P25 clutch-free phase=[1,3] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P25 clutch-free phase=[2,2] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P25 clutch-free phase=[3,1] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P25 every clutch-free turn preserves (left+right) mod 4; all four reachable phases exhausted with heavy rotations relaxed
PROOF P26 clutch-free phase=[0,0] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P26 clutch-free phase=[1,3] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P26 clutch-free phase=[2,2] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P26 clutch-free phase=[3,1] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P26 every clutch-free turn preserves (left+right) mod 4; all four reachable phases exhausted with heavy rotations relaxed
PROOF P27 clutch-free phase=[0,0] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P27 clutch-free phase=[1,3] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P27 clutch-free phase=[2,2] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P27 clutch-free phase=[3,1] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P27 every clutch-free turn preserves (left+right) mod 4; all four reachable phases exhausted with heavy rotations relaxed
PROOF P29 clutch-free phase=[0,0] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P29 clutch-free phase=[1,3] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P29 clutch-free phase=[2,2] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P29 clutch-free phase=[3,1] phaseSum=0 relaxedHeavyRotations=all solutions=0 exhausted=true
PROOF P29 every clutch-free turn preserves (left+right) mod 4; all four reachable phases exhausted with heavy rotations relaxed
PASS P15 legal cross-seam terminal accepted; undo restores pre-placement and recovery completes
PASS P01 non-isomorphic terminal fingerprint=fbf0b6e093894632
PASS P02 non-isomorphic terminal fingerprint=c7a7bfdd5e8e11ad
PASS P03 non-isomorphic terminal fingerprint=53a5689dd6d98654
PASS P04 non-isomorphic terminal fingerprint=ba0a81182bbb95bc
PASS P05 non-isomorphic terminal fingerprint=af44fcb0a7c8efd7
PASS P06 non-isomorphic terminal fingerprint=a5cbc8167d07ce4e
PASS P07 non-isomorphic terminal fingerprint=a83c5219e41658c1
PASS P08 non-isomorphic terminal fingerprint=61a4fc8711c4f87e
PASS P09 non-isomorphic terminal fingerprint=2e998f0889571ddd
PASS P10 non-isomorphic terminal fingerprint=535c6f55340265f8
PASS P11 non-isomorphic terminal fingerprint=b58470723e83b1c3
PASS P12 non-isomorphic terminal fingerprint=a1abccc005d9e48f
PASS P13 non-isomorphic terminal fingerprint=9cb946aa444289d0
PASS P14 non-isomorphic terminal fingerprint=45f13b5281ce629b
PASS P15 non-isomorphic terminal fingerprint=2a1237996fa998a7
PASS P16 non-isomorphic terminal fingerprint=580735a686cfc5ad
PASS P17 non-isomorphic terminal fingerprint=7553430893e8ca98
PASS P18 non-isomorphic terminal fingerprint=d2febfad7c4a8c41
PASS P19 non-isomorphic terminal fingerprint=00b2697d4cbdec7e
PASS P20 non-isomorphic terminal fingerprint=9473d8dbe7ee789d
PASS P21 non-isomorphic terminal fingerprint=0cd875ee66d1cc6d
PASS P22 non-isomorphic terminal fingerprint=956bade9ffcfc6b1
PASS P23 non-isomorphic terminal fingerprint=8ee6861eefbdd783
PASS P24 non-isomorphic terminal fingerprint=dd4b76d43100bbf1
PASS P25 non-isomorphic terminal fingerprint=0ad50308f16cb6aa
PASS P26 non-isomorphic terminal fingerprint=9a5e3abcf80d85df
PASS P27 non-isomorphic terminal fingerprint=1d2d2e82dc85c825
PASS P28 non-isomorphic terminal fingerprint=1e0844e7ad9e1d03
PASS P29 non-isomorphic terminal fingerprint=352c76c383cebd03
PASS P30 non-isomorphic terminal fingerprint=aa05e5553abc7855
SUMMARY PASS levels=30 witnesses=30 counterexamples=61 cabinAblations=27 zeroTurn=2 clutchInvariant=4 isomorphismPairs=435 optimal=unproven humanPlaytest=not-run
```
