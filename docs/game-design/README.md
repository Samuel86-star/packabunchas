# 星际拼客 · 游戏设计资料

[打开大厅与关卡地图总览](index.html)

一期规划目录为 **五类玩法共 150 关**，不等于当前已接入内容。Godot 4.7.2 是唯一客户端：当前可证实的原生范围为船舱 P01–P60、陨石立交 B01–B04、星讯 S01、拼合星图 J01/J03/J04/J07/J21 和星港 C01–C24；阶段 1 迁移与真机验证仍待完成。题目分配、学习链及原交错编号见[一期150关总策划](gameplay/phase-one-150.md)、[逐关航线表](gameplay/phase-one-route.md)和[CSV制作表](gameplay/phase-one-route.csv)。

## 加载页、大厅、关卡地图与设置

各界面的策划和美术按目录查阅，跨页面的设置集中在同一个入口。

| 界面 | 当前低保真与规则 | 已确认的 Godot 范围 |
| --- | --- | --- |
| [加载页](loading/README.md) | [加载、重试和抵港](loading/flow.md) | 暖光舷窗、桥灯对位和入港输入交接。 |
| [大厅](home/README.md) | [五站入口和两档低保真](home/lobby-flow.md) | 暖光船坞、五站打开各自选关页、设置和首访推荐。 |
| [关卡地图](route/README.md) | [五站连续地图及四态](route/map-layout.md) | 五站美术与选关实现，选关设置返回原地图，原生盘面到 P01。 |
| [设置](settings/README.md) | [四种弹窗两档低保真](settings/flow.md) | 共用暖纸组件、三项偏好、说明和对应位置的返回。 |

旧微信客户端的运行结果及发布证据保留在对应验收记录的[查阅归档](../maintenance/repo-cleanup-audit.md#查阅归档)；它们不代表当前原生客户端状态。

两档低保真可通过 `python3 godot/tools/design_wireframes.py` 重绘，需 Pillow 和带完整中文字形的字体。Mac 默认使用系统黑体，其他环境可设置 `PACKABUNCHAS_WIREFRAME_FONT` 指向本机字体文件。

## 玩法

[五玩法开发切片与当前验收](gameplay/development-slice.md)保留独立五站流程，并已增加[开场16关与专项练习](gameplay/opening-development.md)，共用五玩法规则说明与确认重开；研发截图按需输出临时目录，不维护整屏图册；[轻量验证记录与留存规则](shared/README.md#研发初期截图留存)与认可设计稿分开。当前 Godot 原生范围与测试命令以 [Godot 客户端说明](../../godot/README.md) 为准；切片与菜单接入均不代表150关已上线。

| 分类目录 | 当前内容与状态 |
| --- | --- |
| [原有1–60关 · 船舱拼装](gameplay/packing/README.md) | 正式六章60关已接生产界面与慢想规则；[三尺寸运行图册](../review/gameplay/packing/runtime/index.html)、规则与关卡设计 |
| [陨石立交](gameplay/bridge-workshop/README.md) | B01–B04 已在船坞构建接入，地图与局内使用共用设置；[认可美术与其他制作范围](gameplay/bridge-workshop/ui-art/README.md)分别记录 |
| [星讯编织](gameplay/star-letter-weaving/README.md) | 九选七、双接点配对原型可玩；完整局内UI已确认，尚未接入正式主线 |
| [拼合星图](gameplay/star-chart-puzzle/README.md) | J01 已接船坞，地图与局内使用共用设置；一期22题生产包仍待制作，合组稿保留为未采用对照 |
| [星港编队](gameplay/starport-convoy/README.md) | 船坞已有 C01、C02 及共用设置；独立网页24关仍单独维护，逐拍运行与正式同步试跑分别记录 |

各玩法的 `planning/` 存放产品 PRD、低保真设计稿、规则、学习链和逐关题卡。`ui-art/` 存放基于策划文件制作的界面美术图。五个核心玩法按用途归档。[玩法目录](gameplay/README.md)链接各玩法的产品设计、美术交付、研发接入和验收证据。文件名保持稳定，不新建日期版或 v1/v2 目录。原有来源证据与用户要求保留的对照稿明确标注用途。

## 系统

| 系统 | 入口 |
| --- | --- |
| 伙伴手记与归队 | [systems/friends](systems/friends/index.html) |
| 旅途相册与明信片 | [systems/album](systems/album/index.html) |
| 设置、说明与重玩确认 | [认可设计与入口边界](settings/README.md) · [当前运行验收](../review/settings/README.md) |
| 加载与重试 | [systems/loading](systems/loading/index.html) |
| 跨星飞行 | [systems/travel](systems/travel/index.html) |

## 共用资料与研究

- [产品约束](product/README.md)：锁定产品宣言、项目介绍及未实装的产品提案。
- [共用规则与截图维护](shared/README.md)：跨系统说明、布局约束、共用系统30场景／60张运行原图、packing另有87张三尺寸运行图、大厅首访与回访母版、关卡地图32张及本轮玩法65张设计图的索引、采集清单与验证边界。
- [竞品研究与其他实验](research/README.md)：调研、玩法证据与未选入本次四项扩充的原型，移出主交付入口但保留资料。
- [长期美术规范](../art-direction/README.md)与[项目美术资源](../../art/README.md)。大厅和冷启动的生产原画、UI 与动效交接归 `art/`，其余源素材沿用 `assets/art/`。

[大厅产品资料](home/README.md)、[暖光船坞母版](../../art/backgrounds/home/lobby-master.md)和[正式运行验收](../review/home/client-motion/README.md#暖光船坞)各自维护。刷新方式见[维护说明](shared/README.md)。
