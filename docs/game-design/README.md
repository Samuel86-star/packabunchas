# 星际拼客 · 游戏设计资料

[打开大厅与关卡地图总览](index.html)

当前方向：**五类玩法共同支撑一期150关，保留现有60道船舱题并交错编排；拼合星图采用传统凹凸散片。** 用户已确认总范围与拼图机制；具体分配、学习链及六章编排见[一期150关总策划](gameplay/phase-one-150.md)、[逐关航线表](gameplay/phase-one-route.md)和[CSV制作表](gameplay/phase-one-route.csv)。规划尚未接入正式游戏，原型、视觉稿与实际运行状态仍分别记录。

## 大厅与关卡地图

根目录仅保留入口索引与这两个一级界面目录，其他资料按玩法、系统或用途归档。

| 一级界面 | 图册与说明 | 扩充规划 |
| --- | --- | --- |
| 大厅 | [已认可视觉稿](home/index.html) · [设计说明](home/concepts/README.md) | 正式拼装大厅已接入；[三尺寸21张运行图](home/implementation/index.html)，[12张生成式设计图](home/runtime/index.html)仍单独保留 |
| 关卡地图 | [共用母版设计图册](route/index.html) · [状态图](route/states-sheet.png) · [尺寸图](route/sizes-sheet.png) | 11种原有状态与五类玩法对照，两尺寸共32张；尚未实装 |

## 玩法

[五玩法开发切片与当前验收](gameplay/development-slice.md)保留独立五站流程，并已增加[开场16关与专项练习](gameplay/opening-development.md)，共用五玩法规则说明与确认重开；研发截图按需输出临时目录，不维护整屏图册；[轻量验证记录与留存规则](shared/README.md#研发初期截图留存)与认可设计稿分开。正式入口仍为60关，切片不代表150关已上线。

| 分类目录 | 当前内容与状态 |
| --- | --- |
| [原有1–60关 · 船舱拼装](gameplay/packing/README.md) | 正式六章60关已接生产界面与慢想规则；[三尺寸运行图册](../review/gameplay/packing/runtime/index.html)、规则与关卡设计 |
| [陨石立交](gameplay/bridge-workshop/README.md) | 独立手势原型可玩；[三构件开局UI已确认](gameplay/bridge-workshop/ui-art/README.md)，视觉稿尚未实装 |
| [星讯编织](gameplay/star-letter-weaving/README.md) | 九选七、双接点配对原型可玩；完整局内UI已确认，尚未接入正式主线 |
| [拼合星图](gameplay/star-chart-puzzle/README.md) | 一期已选择传统凹凸散片，22关策划待制作；合组稿保留为未采用对照，尚未实装 |
| [星港编队](gameplay/starport-convoy/README.md) | 铺轨、顺序归队，独立网页24关；玩法、关卡和配套美术分别归档 |

各玩法的 `planning/` 存放产品 PRD、低保真设计稿、规则、学习链和逐关题卡。`ui-art/` 存放基于策划文件制作的界面美术图。五个核心玩法按用途归档。[玩法目录](gameplay/README.md)链接各玩法的产品设计、美术交付、研发接入和验收证据。文件名保持稳定，不新建日期版或 v1/v2 目录。原有来源证据与用户要求保留的对照稿明确标注用途。

## 系统

| 系统 | 入口 |
| --- | --- |
| 伙伴手记与归队 | [systems/friends](systems/friends/index.html) |
| 旅途相册与明信片 | [systems/album](systems/album/index.html) |
| 设置、说明与重玩确认 | [systems/settings](systems/settings/index.html) |
| 加载与重试 | [systems/loading](systems/loading/index.html) |
| 跨星飞行 | [systems/travel](systems/travel/index.html) |

## 共用资料与研究

- [产品约束](product/README.md)：锁定产品宣言、项目介绍及未实装的产品提案。
- [共用规则与截图维护](shared/README.md)：跨系统说明、布局约束、共用系统30场景／60张运行原图、packing另有87张三尺寸运行图、大厅12张、关卡地图32张及本轮玩法65张设计图的索引、采集清单与验证边界。
- [竞品研究与其他实验](research/README.md)：调研、玩法证据与未选入本次四项扩充的原型，移出主交付入口但保留资料。
- [长期美术规范](../art-direction/README.md)：生产源素材仍在 `assets/art/`，游戏代码不依赖文档图片。

本次完成目录整理，并补充大厅与五类玩法关卡地图的生成示意，大厅稿已获用户认可，其他新概念图仍待评审。大厅、地图以及船舱、星讯、星港状态图册已按新设计覆盖更新；船舱32张、星讯10张、星港22张及视频封面1张均为设计示意。其余系统真实运行图保留原采集时间和内容；大厅现另采集三尺寸21张真实运行图；未开展微信实机验收。刷新图册的方法见 [维护说明](shared/README.md)。
