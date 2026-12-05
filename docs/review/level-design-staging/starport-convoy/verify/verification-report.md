# 星港编队 · 制作人 REVISE 验证报告

## 本轮结论与范围

2026-11-28，真实 Node 模型验证 **30/30 PASS，435 对完整题面同构比较通过，退出码 0**。八道预算题全部独立完成无预算穷举，强制断言 B_min 与公开预算差额。核心几何去重另产生四组告警，保留在下文，不能把完整签名不同宣传为全部内容互不近似。

本轮仅重做 C10/C11/C23/C24/C25/C30 的点名内容、修正 C07 玩家提示，以及 C08/C14/C21/C29 的内部 ID／卡片路径。`verify/build-batch2.mjs` 中对应作者定义同步。C19/C20/C22/C27 的 JSON 与题卡按任务前快照逐字节核对相同；C21/C29 除内部 ID／路径外保留原文；其余未点名题面与题卡未改。不接入正式客户端，不修改产品宪章或正式玩法目录。

## 点名关卡复核

| 关卡 | 实际几何与选择 | 真实模型结果 |
| --- | --- | --- |
| C07 | 原题面不变，L1 改为“下一拍要去的格／互换位置” | 两种碰撞与恢复仍通过；玩家提示不再暴露 `attempts` |
| C10 | 5×5 不变，放开 `(2,0)/(2,1)`，新增 `(3,0)/(3,1)` 小弯 | B 有 5/7 两档且都可成功，作者仍 A4/B5 一拍跟车；对向换位反例保留 |
| C11 | 起点 A(0,2)、B(4,2) 对向；汇口 `(2,2):W/E→S`；出口 (2,5)；左右两支路分别下绕／上绕 | 双直路相撞，只绕 A 则错序，只绕 B 为 A5/B7；与 C09 的直角入口不同，D4 命题不变 |
| C23 | A(1,0)、B(5,0) 在顶排对向；两口 `(2,0):W/E→S`、`(2,3):N/S→E`；C(0,4) 绕底部回接；出口 (5,3) | 两口间右绕 +2 为 A9/C10/B11；同样两格用于右尾线仍错序；C 独立加绕要 11 格，预算 9；与 C15 的同侧起点／水平双口不同 |
| C24 | A(0,3)、B(2,5)、C(5,1)；两口 `(2,3):W/S→N`、`(2,1):S/E→W`；免费竖轨接左转尾线，出口 (0,1) | A6/C7/B8，成本 11/12；C 短接抢先，A 也绕则 13 格超额；区别于 C18 的双口水平直通，保留 D4 调时与省格 |
| C25 | A/B 固定出港路径各一条；C 改为 (1,4)，下方支路 7/9 两档；目标明确 `[a,c,b]` | 作者为 **A6/C7/B8**。C 加两格后 B 在 t8 抢先，真实错序；旧左廊使 A/C 在 t2 对向换位相撞 |
| C30 | A(0,4)、B(4,5)、C(6,2)；下口 `(2,4):W/E→N`，上口 `(2,2):S/E→N`；顶部出口 (2,0) | 无预算、普通固定轨为空；**A6/B7/C8** 连续三拍且真实跟车；C 直达在上口撞 A。下口是对向双入口，不能仅由旋转 C28 的直角双入口得到 |

C25 的 C 与 A/B 起点奇偶不同，同步每拍一格下不能伪造同格碰撞。本轮用真实同边换位作为碰撞对照，并另证加绕会错过中间一拍。所有失败结果的 code/tick/cells/attempts、逐笔局部恢复与成功到达拍均由模型重跑，不手填。

C08/C14/C21/C29 的 `localId` 和卡片配置索引已分别指向 `ch2-c08`、`ch3-c14`、`ch4-c21`、`ch5-c29`；其 JSON 结构比较除 localId 外相同。

## 八道预算题：独立完整穷举

verifier 对每艇枚举全部合法简单起终点路径，取全组合、生成端口字典，再在 `budget:null` 副本调用真实 `validateTracks/simulate`。不按作者路线、节点数量或时间截断候选；运行命令的 120 秒外部超时只会让任务失败，不能生成证明。所有实际搜索均正常结束。每题强制断言下表 B_min 与差额，C22 严格保留 1 格余量。

| 关卡 | 全组合 | 无预算端口有效 | 无预算成功 | 成功占格集合 | B_min | 公开预算 | 实际差额 |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| C19 | 4 | 4 | 4 | `[3, 5]` | 3 | 3 | 0 |
| C20 | 2 | 2 | 2 | `[2, 4]` | 2 | 2 | 0 |
| C21 | 4 | 4 | 1 | `[8]` | 8 | 8 | 0 |
| C22 | 3 | 3 | 3 | `[3, 5]` | 3 | 4 | 1 |
| C23 | 1568 | 12 | 2 | `[9, 11]` | 9 | 9 | 0 |
| C24 | 32 | 8 | 1 | `[11]` | 11 | 12 | 1 |
| C27 | 64 | 16 | 2 | `[12, 13]` | 12 | 12 | 0 |
| C29 | 16 | 8 | 1 | `[9]` | 9 | 9 | 0 |

证明边界：成功艇在普通二端口格上的路线确定，进入固定汇口后也只有一个出口。重复经过同格会进入无法离开的确定性环；故成功路径可由简单路径代表。最少占格布局不需要任何航线以外的额外轨格。八题初轨均为空，因此全简单路径组合覆盖当前模型的最少成功可编辑占格。

**旧证书口径保留：** C19/C20/C22 原文件仍写 `minimum=unproven`，本轮新增证明来自独立 verifier 与本报告，不改已接受文件。C21/C27/C29 原 `budgetProof` 统计预算内有效组合，分别 3/8/6、成功各 1；verifier 另外按原预算复核旧证书，同时完成上表不受预算筛选的全量证明。C23/C24 是本轮重做题，JSON 记录新无预算证书及实际差额。两类计数不能混用。

最少占格不等于最短拍数、最少编辑动作或唯一解；所有路线 `optimality=unproven` 保持不变。

## 近重复告警

除原有含障碍、固定轨、初轨、预算的完整规范化签名，新增只比较起点、汇口坐标／方向、出口的核心签名。它忽略固定轨、装饰、答案、艇名和目标队列，并规范化旋转／镜像／平移；小改障碍、固定轨或答案不能掩盖核心重复。另断言 C11/C09、C23/C15、C24/C18、C30/C28 的核心签名不同；C30 必须具有对向输入汇口。

本次仍输出：

- **C03/C06**：起点／汇口／出口核心几何相同。未点名，不改。
- **C04/C09**：起点／汇口／出口核心几何相同。未点名，不改。
- **C13/C18**：起点／汇口／出口核心几何相同。未点名，不改。
- **C10/C22**：核心几何相同；当前分别为安全跟车呼吸与预算余量命题。按本轮授权只轻增 C10 选择，保留告警，不扩大改题。

告警是需人工评估内容差异的信号，不等于已证明完全同构；435 对完整题面比较仍全部通过。

## 实际命令与完整输出

```bash
node docs/review/level-design-staging/starport-convoy/verify/verify-convoy.mjs
```

通过 Python `subprocess.run(..., timeout=120)` 运行，退出码 **0**，无后台会话或遗留进程。对应生成器仅对 C07/C10/C11/C23/C24/C25/C30 指定 ID 运行，每次 `timeout=45`、退出码 0；生成前后逐字节相同，证明当前作者定义与交付 JSON／题卡同步，没有批量重生成已接受关卡。

```text
Convoy Batch 2 verifier (30/30) | Node v25.9.0
Real model: /Users/maerun/Projects/maerun-games/packabunchas/godot/source/starport-convoy/model.js
Exports used: DIRS, applyStroke, cellKey, initialTracks, simulate, validateTracks
C01 PASS | arrivals={"a":5}; ticks=5; counterexamples=2; paths={"a":8}; lengths={"a":[5,7,9]}
C02 PASS | arrivals={"a":4}; ticks=4; counterexamples=2; paths={"a":3}; lengths={"a":[4,6]}
C03 PASS | arrivals={"a":6,"b":8}; ticks=8; counterexamples=2; paths={"a":1,"b":3}; lengths={"a":[6],"b":[4,6,8]}
C04 PASS | arrivals={"a":4,"b":6}; ticks=6; counterexamples=1; paths={"a":1,"b":3}; lengths={"a":[4],"b":[4,6,8]}
C05 PASS | arrivals={"a":6,"b":11}; ticks=11; counterexamples=1; paths={"a":3,"b":2}; lengths={"a":[6,8],"b":[5,11]}
C06 PASS | arrivals={"a":6,"b":8}; ticks=8; counterexamples=1; paths={"a":1,"b":4}; lengths={"a":[6],"b":[4,6,8]}
C07 PASS | arrivals={"a":7,"b":5,"c":4}; ticks=7; counterexamples=2; paths={"a":2,"b":1,"c":1}; lengths={"a":[5,7],"b":[5],"c":[4]}
C08 PASS | arrivals={"a":6,"b":7}; ticks=7; counterexamples=1; paths={"a":1,"b":2}; lengths={"a":[6],"b":[5,7]}
C09 PASS | arrivals={"a":4,"b":6}; ticks=6; counterexamples=2; paths={"a":2,"b":2}; lengths={"a":[4,6],"b":[4,6]}
C10 PASS | arrivals={"a":4,"b":5}; ticks=5; counterexamples=1; paths={"a":1,"b":2}; lengths={"a":[4],"b":[5,7]}
C11 PASS | arrivals={"a":5,"b":7}; ticks=7; counterexamples=2; paths={"a":2,"b":2}; lengths={"a":[5,7],"b":[5,7]}
C12 PASS | arrivals={"a":6,"b":7}; ticks=7; counterexamples=3; paths={"a":1,"b":2}; lengths={"a":[6],"b":[5,7]}
C13 PASS | arrivals={"a":7,"b":9,"c":8}; ticks=9; counterexamples=2; paths={"a":1,"b":3,"c":1}; lengths={"a":[7],"b":[5,7,9],"c":[8]}
C14 PASS | arrivals={"a":7,"b":9,"c":8}; ticks=9; counterexamples=1; paths={"a":2,"b":2,"c":1}; lengths={"a":[5,7],"b":[7,9],"c":[8]}
C15 PASS | arrivals={"a":9,"b":11,"c":10}; ticks=11; counterexamples=2; paths={"a":4,"b":4,"c":2}; lengths={"a":[7,9,11],"b":[9,11,13],"c":[10,12]}
C16 PASS | arrivals={"a":9,"b":11,"c":10}; ticks=11; counterexamples=2; paths={"a":1,"b":1,"c":1}; lengths={"a":[9],"b":[11],"c":[10]}
C17 PASS | arrivals={"a":10,"b":12,"c":9}; ticks=12; counterexamples=2; paths={"a":4,"b":4,"c":6}; lengths={"a":[8,10,12],"b":[10,12,14],"c":[5,9,11]}
C18 PASS | arrivals={"a":5,"b":7,"c":6}; ticks=7; counterexamples=2; paths={"a":1,"b":4,"c":2}; lengths={"a":[5],"b":[5,7],"c":[4,6]}
C19 PASS | arrivals={"a":3}; ticks=3; counterexamples=1; paths={"a":4}; lengths={"a":[3,5]}; exhaustive combos=4, success=4, B_min=3, budgetOffset=0
C20 PASS | arrivals={"a":5,"b":4}; ticks=5; counterexamples=1; paths={"a":2,"b":1}; lengths={"a":[5,7],"b":[4]}; exhaustive combos=2, success=2, B_min=2, budgetOffset=0
C21 PASS | arrivals={"a":6,"b":7}; ticks=7; counterexamples=2; paths={"a":2,"b":2}; lengths={"a":[6,8],"b":[5,7]}; exhaustive combos=4, success=1, B_min=8, budgetOffset=0
C22 PASS | arrivals={"a":4,"b":5}; ticks=5; counterexamples=2; paths={"a":1,"b":3}; lengths={"a":[4],"b":[5,7]}; exhaustive combos=3, success=3, B_min=3, budgetOffset=1
C23 PASS | arrivals={"a":9,"b":11,"c":10}; ticks=11; counterexamples=2; paths={"a":14,"b":14,"c":8}; lengths={"a":[7,9,11],"b":[9,11,13],"c":[10,12,14]}; exhaustive combos=1568, success=2, B_min=9, budgetOffset=0
C24 PASS | arrivals={"a":6,"b":8,"c":7}; ticks=8; counterexamples=2; paths={"a":4,"b":4,"c":2}; lengths={"a":[6,8],"b":[6,8,10],"c":[5,7]}; exhaustive combos=32, success=1, B_min=11, budgetOffset=1
C25 PASS | arrivals={"a":6,"b":8,"c":7}; ticks=8; counterexamples=2; paths={"a":1,"b":1,"c":2}; lengths={"a":[6],"b":[8],"c":[7,9]}
C26 PASS | arrivals={"a":7,"b":12,"c":11}; ticks=12; counterexamples=2; paths={"a":3,"b":3,"c":2}; lengths={"a":[7,9],"b":[6,12,14],"c":[7,11]}
C27 PASS | arrivals={"a":8,"b":10,"c":9}; ticks=10; counterexamples=3; paths={"a":4,"b":4,"c":4}; lengths={"a":[8,10,12],"b":[8,10,12],"c":[7,9,11]}; exhaustive combos=64, success=2, B_min=12, budgetOffset=0
C28 PASS | arrivals={"a":6,"b":7,"c":8}; ticks=8; counterexamples=1; paths={"a":1,"b":1,"c":2}; lengths={"a":[6],"b":[7],"c":[6,8]}
C29 PASS | arrivals={"a":9,"b":11,"c":10}; ticks=11; counterexamples=3; paths={"a":2,"b":4,"c":2}; lengths={"a":[7,9],"b":[7,9,11],"c":[10,12]}; exhaustive combos=16, success=1, B_min=9, budgetOffset=0
C30 PASS | arrivals={"a":6,"b":7,"c":8}; ticks=8; counterexamples=1; paths={"a":1,"b":1,"c":2}; lengths={"a":[6],"b":[7],"c":[6,8]}
CLONE WARNING C03/C06: same source/junction/exit geometry (review remaining differences)
CLONE WARNING C04/C09: same source/junction/exit geometry (review remaining differences)
CLONE WARNING C13/C18: same source/junction/exit geometry (review remaining differences)
CLONE WARNING C10/C22: same source/junction/exit geometry (review remaining differences)
PASS 30/30 levels; 435 cross-level isomorphism pairs passed; human=not-run; optimality=unproven; viewport=self-check only
```

## 验证版本

- Node：v25.9.0。
- 真实模型 `godot/source/starport-convoy/model.js` SHA-256：`1c840f0c219c325449548f21205fcdd12ef5bd31a12219e8d8fc46d3e688bbee`。
- verifier SHA-256：`bb467f06c22ec52ec4191c03674849aa62562a8eb0e969515ac5ee911aeec848`。
- 作者构建源 SHA-256：`b70341116834ae7ec4a55a0c2af47f25d01d079532c9e9ea419d7c05c6969820`。
- 30 题 JSON 内容集合 SHA-256：`b3a3c3b786ba794cae90679376ec78315cdf614a9219d657d3df88aa65f5a3ec`。计算顺序为文件名升序，对每个文件拼接“文件名 UTF-8、NUL、完整文件字节”。
- 所有题面与脚本仍在暂存设计目录；未修改引擎，无提交。

## 产品宪章与未运行边界

本次对应支柱一／二的可解释因果和低成本恢复，以及支柱五的新命题、结构去重与可信证明：真实反例和逐笔恢复保留；不通过固定作者答案判通关；最少占格由完整搜索核验。难度 D1–D5 仍是设计标签。

真人理解、愿意继续、视觉和手机触控均 **未运行**；320×568／44 px 只是尺寸自检。Godot 原生场景、GDScript 对照和实体微信验收 **未运行**。Node 功能通过不替代这些验收。
