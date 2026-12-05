# 玩法目录

[返回设计目录](../README.md) · [五类玩法局内美术评审](ui-review.html) · [设计说明与覆盖](ui-review.md)

## 微信真机试玩的提示次数

本轮测试包中，船舱拼装、星讯编织、拼合星图和星港编队每关各有 3 次免费查看新动作的机会。重看已揭示的同一步、看一般线索或打开提示面板均不额外扣次。新动作由玩家亲自执行。重开和退出后再进沿用本关余额。

船舱可以把剩余次数用在最后一两步。船舱和星图会计入旧档里已有的揭示次数，星讯和星港从首次记录试玩次数起累计。包内通过 `playtest/three_free_hints` 启用；构建时设置 `WECHAT_TEST_THREE_FREE_HINTS=1`，恢复正式规则时去掉该选项并重新打包。

[一期150关总策划](phase-one-150.md) · [逐关航线表](phase-one-route.md) · [CSV制作表](phase-one-route.csv) · [首批研发状态与验收](development.md) · [五玩法开发切片、独立包与内容检查](development-slice.md) · [开场16关与专项练习](opening-development.md)。这些资料保留一期交错规划。当前 Godot 客户端按站独立推进，星港编队 60 关，其余四条航线各 30 关，共 180 关。星图 J01–J30 各有独立净图。[星图验收](../../review/gameplay/star-chart-puzzle/wp-5b.md)

`planning/` 存放产品 PRD、低保真设计稿和逐关策划。`ui-art/` 存放基于这些策划文件制作的界面美术图，图稿的用途和验收状态见各目录说明。

| 玩法 | 玩法说明 | 策划 | 界面美术 | 研发与验收 |
| --- | --- | --- | --- | --- |
| 船舱拼装 · 当前 P01–P30 | [当前玩法](packing/README.md) | [原策划资料](packing/planning/README.md) | [美术图](packing/ui-art/README.md) | [研发](../../dev/gameplay/packing/README.md) · [验收](../../review/gameplay/packing/runtime/index.html) |
| 陨石立交 · 底层保留、入口暂隐藏 | [当前玩法](bridge-workshop/README.md) | [策划／22题](bridge-workshop/planning/README.md) | [美术图](bridge-workshop/ui-art/README.md) | [研发](../../dev/gameplay/bridge-workshop/README.md) · [验收](../../review/gameplay/bridge-workshop/README.md) |
| 星讯编织 | [当前玩法](star-letter-weaving/README.md) | [策划／22题](star-letter-weaving/planning/README.md) | [美术图](star-letter-weaving/ui-art/README.md) | [研发](../../dev/gameplay/star-letter-weaving/README.md) · [验收](../../review/gameplay/star-letter-weaving/README.md) |
| 拼合星图 | [当前方向](star-chart-puzzle/README.md) | [策划／22题](star-chart-puzzle/planning/README.md) | [美术图](star-chart-puzzle/ui-art/README.md) | [研发](../../dev/gameplay/star-chart-puzzle/README.md) · [验收](../../review/gameplay/star-chart-puzzle/README.md) |
| 星港编队 | [当前玩法](starport-convoy/README.md) | [策划](starport-convoy/planning/README.md) | [美术图](starport-convoy/ui-art/README.md) | [研发](../../dev/gameplay/starport-convoy/README.md) · [原生验收](../../review/gameplay/starport-convoy/godot/native-redesign.md) |

本期四项开放玩法通过同一大厅与线性关卡地图承载，不新增独立游戏入口；陨石立交作为第五套底层玩法与数据保留但暂不显示大厅入口。每项文档区分原型、视觉确认与正式接入状态。
