# 三玩法 90 关 · 定向返修交接

## 2026-11-28 制作人二审与首章迁入登记

制作人已按 v2 方案放行 P、S、C 返修输入，并批准 C、B、S、P 各自前六关进入原生客户端。C06 保留艇起点设施，允许擦除其上的可编辑轨道。地图按本批六个可玩题面生成。其余题面仅供后续批次或本次指定的隔离验证使用。J 的签批范围为规则与构图任务书，本次保留原生产五关。[施工范围与裁决（审查时 L16）](../../dev/godot-five-routes-level-migration.md)

逐站按 UTF-8 文件名字典序排列 30 个 JSON。对每个文件依次追加文件名、一个 LF、未经解析的文件原始字节、一个 LF，再对整段计算 SHA-256。C、B、S、P 沿用 v2 §1.1。J 行登记本次明确授权的方案一重切与难度曲线输入；保留 WP-5B 已有提示对齐。新指纹仅代表当前输入登记，不冒称历史构图审批覆盖新切分；真实切片、原生验收与独立双人 S/U、盲识、真人试玩分别记录。

| 站点 | 输入目录 | SHA-256 |
|---|---|---|
| C | `starport-convoy/levels/` | `33859e733d3c14880a42236a1f199272f7c0d9ab346d60965404eb9be50a0c4f` |
| B | `bridge-workshop/levels/` | `482784f55840fb1d7e096ca1acc7c87d7d718ca08f50e2ab6bf50375318f4cf5` |
| S | `star-letter-weaving/levels/` | `6f794cb02822fac8b05bfeb8e89adc36160205df1e65a9c975facdc2355bb704` |
| P | `packing/levels/` | `eb005b92ba1fea6c6a4e880da5ee0c3afb30302303ad30d0bf0216c979c15cea` |
| J | `star-chart-puzzle/levels/` | `72bc17e4a81af3b4f6733cae18978edd8200eede01858f216acb5a3dd0f76f57` |

## 返修提交时的记录

2026-11-28，制作人完成独立终审，裁决为 **REVISE**。按裁决完成定向返修，等待制作人二审。暂存区交付三个玩法各 30 个 JSON 和 30 份题卡。当前分支 `main`，基线提交 `d7a53219`。

## 二审入口

从仓库根目录执行三条命令。三个 verifier 均直接导入当前规则模型。

```bash
node docs/review/level-design-staging/packing/verify/verify-packing.mjs
node docs/review/level-design-staging/star-letter-weaving/verify/verify-signal.mjs
node docs/review/level-design-staging/starport-convoy/verify/verify-convoy.mjs
```

| 玩法 | 规则回放 | 反例及恢复 | 跨关去重 | 实跑报告 |
| --- | ---: | ---: | ---: | --- |
| 船舱拼装 | 30/30 PASS | 61 | 435 对通过 | [拼装验算](packing/verify/verification-report.md) |
| 星讯编织 | 30/30 PASS | 57 | 435 对通过 | [星讯验算](star-letter-weaving/verify/verification-report.md) |
| 星港编队 | 30/30 PASS | 53 | 435 对通过 | [编队验算](starport-convoy/verify/verification-report.md) |

### 船舱拼装

- P13、P14、P25、P26、P28 重排棋盘有效格与伙伴轮廓，保留各自需要玩家理解的借转、保护或进出关系。27 个转舱题的无舱静态搜索全部穷尽零解。
- P25、P26、P27、P29 各自四种无锁相位均穷尽零解。P28 保持初始右锁实跑完整见证，零转舱穷尽零解。P12 蓝图与题面均为完整 5×4 矩形。
- 玩法中的误入与恢复继续从实际初态或失败态回放。新增必要性来自几何和现有规则。详见[拼装蓝图](packing/00-blueprint-30.md)和验算报告。

### 星讯编织

- 30 关的 A–I 确定性换号同步到题面与题卡。实际回放的弃牌形成 30 种不同两卡组合，每个卡位出现 6 或 7 次。两张弃牌都必须在反例中参与实际接缝，或参与完备证明的固定死路。
- 独立对照 2,276 个动作前缀，换号前后图案、位置、朝向及完成状态一致。空纸 S06、S18、S23 的合法首对分别为 18、15、18 / 1008，作者首对后的次步分别为 2、2、3，两个作者锚点仍在首屏托盘。
- S19、S20、S22 的提示分别聚焦两岸成对匹配、两道主缝接对后仍需检查的第三侧缝、过桥后连续补尾。另完成 S18 术语修正、七条初级提示收紧与 12 个蓝图难度字段补录。

### 星港编队

- C11、C23、C24 重排汇口朝向、起点关系和绕路，C30 换成两口上下串接的新棋盘，保留无预算和三拍连续归队，实跑为 `a@6、b@7、c@8`。C25 实跑为 `a@6、c@7、b@8`，C 多绕一段则错过窗口。
- C10 提供 B 的 5/7 拍两种可画成功方式。C07 保留制作人此前批准的三艇、两类碰撞和两个汇口，仅改提示用词。C11 提示移除代码词。C08、C14、C21、C29 的内部 `localId` 与题卡路径已统一到当前章节。
- 八道预算关按去掉预算上限后的真实成功轨穷举最少占格。C19/C20/C21/C22/C23/C24/C27/C29 的 `B_min` 依次为 **3、2、8、3、9、11、12、9**。C22、C24 各有一格余量，其余预算等于最少占格。
- 新增忽略装饰与轨道的起点／汇口／出口几何告警。C11/C09、C23/C15、C24/C18、C30/C28 的核心几何已区分。保留 **C03/C06、C04/C09、C10/C22、C13/C18** 四组同骨架告警供二审，四组均通过完整结构去重。

## 范围与后续

本轮工作限于 `docs/review/level-design-staging/`。按返修前快照核对未授权题面和题卡；`godot/`、`demo/`、`docs/game-design/` 与原有并行改动保持原样。本轮无 Git 提交。

产品验收聚焦可推理的时空因果、自主观察和失败可恢复。必要性由去掉机制后的完备对照证明，提示保留逐级请求，实跑错误局面都能修回成功。[产品宣言](../../game-design/product/brainstorm/product-manifesto.md)

30/30 为当前规则回放与数据检查。真人理解、运行视觉、Godot 原生接入和实体触控仍未验证，最短动作或路线最优未证明。八道编队题的最少占格证明仅覆盖当前规则及棋盘。

早期 Batch 2 实现过程见仓库根目录的 `.superpowers/sdd/batch2-plan.md` 和 `.superpowers/sdd/progress.md`。本次二审以当前题面和上表的各玩法验算报告为准。

## 拼合星图方案一输入登记

按本次制作人明确指令，仅重切与调整初向、必要预置和提示，三十幅原画保持原字节。J03 开始轻转向；J08、J10 中心预置，J09 预置迁移；J21 预置移至左上梁榫和右下齿堰，保持十八片零转向。旧构图终审原指纹保留在蓝图，不签发新的构图或真人通过结论。

当前统计：368 片，40 预置、328 待拼、85 转向、984 条提示。逐文件指纹与统计合同见 [recut-contract.json](star-chart-puzzle/verify/recut-contract.json)。验证入口：`node docs/review/level-design-staging/star-chart-puzzle/verify/verify-chart.mjs`。
