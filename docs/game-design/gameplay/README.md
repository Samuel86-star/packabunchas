# 玩法目录

[大厅与各站关卡范围](../README.md#玩法) · [提示规则](../shared/planning/gesture-hints/README.md) · [局内菜单](../settings/README.md) · [存档与恢复](../shared/systems.md#存档与恢复)

[打开逐关设计图册](level-book.html)查看当前关卡，可按客户端关号、标题和考点搜索。开局示意按逻辑格绘制。难度与递进是策划判断，参考解只展示一条可行路径，未做真人难度标定或最优认证。

| 现行说明 | 核心动作 | 逐关设计与图稿 |
| --- | --- | --- |
| [船舱拼装](packing/README.md) | 旋转伙伴、转舱并完成登船 | [P01–P30](level-book.html#P01) · [美术清单](packing/ui-art/manifest.json) |
| [星讯编织](star-letter-weaving/README.md) | 配对接缝、连成一张星讯并译读 | [S01–S30](level-book.html#S01) · [美术清单](star-letter-weaving/ui-art/manifest.json) |
| [拼合星图](star-chart-puzzle/README.md) | 转正拼片、还原画作并收录 | [J01–J30](level-book.html#J01) · [美术清单](star-chart-puzzle/ui-art/manifest.json) |
| [星港编队](starport-convoy/README.md) | 铺拆轨道、逐拍试运行并按序归队，C43 起有一拍停靠台 | [C01–C60](level-book.html#C01) · [低保真交互原型](starport-convoy/planning/interaction-redesign.html) · [60 关解法（剧透）](starport-convoy/solutions/C01-C60.pdf) · [美术清单](starport-convoy/ui-art/manifest.json) |
| [陨石立交](bridge-workshop/README.md) | 拼出两层通路并试跑，大厅暂时隐藏 | [B01–B30](level-book.html#B01) · [美术清单](bridge-workshop/ui-art/manifest.json) |

## 逐关查阅与更新

用 `node docs/review/level-design-staging/cards.mjs P03` 查看现行卡。按展示号查，船舱第 3、4 关分别使用原题 P04、P03 和存档 4、3。星港从正式题库读取 C01–C60，前 30 关已经改版，后 30 关直接在正式题库制作。

[生成器](level-cards.mjs)读取 Godot 运行资源、选关顺序与回放夹具。关卡策划按原题 `localId` 在对应玩法的 `level-design.json` 维护考点、难度依据、相邻衔接与误区恢复。改题或调整顺序时一并核对前后关。四站用手势演示，立交用两层本地提示，详见[正式配额与试玩差异](../shared/planning/gesture-hints/README.md)。

题库或规则改动后先按[关卡审计](../../prompts/puzzle-level-design-audit.md)同步并验证资源。复核策划判断后运行 `node docs/game-design/gameplay/level-cards.mjs --write` 刷新图册，再运行 `python3 godot/tools/check_contracts.py --assets`。不要手改生成的 HTML。提示或存档改动后，用 `godot --headless --path godot --script res://tests/level_cards_test.gd` 对照原生关卡身份与配额。

## 暂存题卡与签批

五站各保留 30 道迁移输入供签批复核。船舱 P05 已按 MAE-80 的 Alt1 签批同步题面、主解和备用路线，保留原存档编号。用 `node docs/review/level-design-staging/cards.mjs --staging C01` 按原题号查当时题卡。以下校验只覆盖当时的题面。旧分层文案、制作自检和客户端状态均按原批次保留。

[P 蓝图](../../review/level-design-staging/packing/00-blueprint-30.md) · [B 蓝图](../../review/level-design-staging/bridge-workshop/00-blueprint-30.md) · [J 蓝图](../../review/level-design-staging/star-chart-puzzle/00-blueprint-30.md) · [S 蓝图](../../review/level-design-staging/star-letter-weaving/00-blueprint-30.md) · [C 蓝图](../../review/level-design-staging/starport-convoy/00-blueprint-30.md)

2026-11-28 制作人首轮终审裁决为 `REVISE`，P、S、C 定向返修后进入待二审状态。当天制作人二审按 v2 放行 P、S、C 返修输入和 C、B、S、P 各前六关迁入。C06 保留艇起点，允许擦除其上的可编辑轨道。J 当时只签批规则与构图任务书并保留生产五关。后来单独授权方案一重切、调初向、必要预置和提示，保留三十幅原画原字节与 WP-5B 提示对齐。重切后共 368 片、40 预置、328 待拼、85 转向、984 条提示。原构图签批指纹与[本次输入登记](../../review/level-design-staging/star-chart-puzzle/verify/recut-contract.json)分开，题卡复原后仍按登记的逐文件 SHA-256 复核。

[五站输入指纹](../../review/level-design-staging/manifest.json)按各站 `levels/` 的 30 个 JSON 文件名以 UTF-8 字典序排列，逐个拼接文件名、LF、原字节、LF 后计算 SHA-256。用下列命令复跑暂存规则。P、B、J 输出临时报告路径，S、C 直接打印结果。每站验证 30 关、435 对去重，规则回放不证明最短解、运行画面、真人理解或设备触控。

```sh
staging=docs/review/level-design-staging
node "$staging/packing/verify/verify-packing.mjs"
node "$staging/star-letter-weaving/verify/verify-signal.mjs"
node "$staging/starport-convoy/verify/verify-convoy.mjs"
node "$staging/bridge-workshop/verify/verify-bridge.mjs" --strict-blueprint
node "$staging/star-chart-puzzle/verify/verify-chart.mjs"
```

- P 的 61 个反例含恢复。27 个转舱题的无舱对照均为零解，P25、26、27、29 的无锁四相位均零解。P28 可保持初始右锁，零转舱无解。
- S 的 57 个反例含恢复。原返修核对换号前后 2,276 个动作前缀，30 组弃牌各异，A–I 分别用 7、7、6、7、7、6、7、7、6 次。S06、18、23 首对数分别为 18、15、18（共 1,008 种），锚点次步数为 2、2、3。
- 暂存 C01–C30 的 53 个反例含恢复。以下数字只对应迁移输入。C07 延用制作人批准的三艇、两类碰撞和双汇口。C19、20、21、22、23、24、27、29 在不设预算的同规则棋盘中最少占格依次为 3、2、8、3、9、11、12、9，只有 C22、24 各余一格。C03/C06、C04/C09、C10/C22、C13/C18 仍有相同核心几何告警。

## 界面与验收

[五站母版](ui-review.html) · [共用布局与认可稿](../shared/README.md) · [原生实采和验收边界](../../review/README.md#界面实采与签收) · [关卡设计和审计](../../prompts/puzzle-level-design-audit.md)

首次进入、切后台回局、退关重进、冷启、错放恢复、有效求助、收尾与离开分别回放。手势演示、存档回读和渠道失败按各站验收。规则解法不能证明玩家看得懂。旧版三层纸签和原型界面仅用于解读存量图稿。
