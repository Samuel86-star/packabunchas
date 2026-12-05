# 星际拼客 · 游戏设计资料

[打开大厅与关卡地图总览](index.html)

Godot 4.7.2 原生客户端底层保留五份玩法与数据、共 180 关（编队 60 关，其余各 30 关）；本期大厅开放四个入口：船舱拼装、星讯编织、拼合星图、星港编队。陨石立交实现与存档兼容仍保留，但大厅入口暂时隐藏，后续按需恢复。拼合星图 J01–J30 均使用制作人本批放行的独立净图。此前的 150 关与 38 轨音频已进入全本地微信正式包，共 27,288,945 B。独立双人 S/U、逐片盲识、真人试玩与实体微信验证待完成。[全界面点击音效](../review/ui-click-audio.md) · [原生接入](../review/gameplay/star-chart-puzzle/wp-5b.md) · [微信音画与包体验收](../review/wechat-package-optimization.md)

## 加载页、大厅、关卡地图与设置

各界面的策划和美术按目录查阅，跨页面的设置集中在同一个入口。

| 界面 | 当前低保真与规则 | 已确认的 Godot 范围 |
| --- | --- | --- |
| [加载页](loading/README.md) | [加载、重试和抵港](loading/flow.md) | 暖光舷窗、桥灯对位和入港输入交接。 |
| [大厅](home/README.md) | [四个开放入口和两档低保真](home/lobby-flow.md) | 暖光船坞、本期四个入口打开各自选关页、设置和首访推荐；陨石立交入口暂隐藏。 |
| [关卡地图](route/README.md) | [四个开放入口的连续地图及四态](route/map-layout.md) | 四个开放入口的美术与选关实现；底层五套路线数据仍保留，选关设置返回原地图。 |
| [设置](settings/README.md) | [四种弹窗两档低保真](settings/flow.md) | 共用暖纸组件、三项偏好、说明和对应位置的返回。 |

旧微信客户端的运行结果及发布证据保留在对应验收记录的[查阅归档](../maintenance/repo-cleanup-audit.md#查阅归档)；它们不代表当前原生客户端状态。

两档低保真可通过 `python3 godot/tools/design_wireframes.py` 重绘，需 Pillow 和带完整中文字形的字体。Mac 默认使用系统黑体，其他环境可设置 `PACKABUNCHAS_WIREFRAME_FONT` 指向本机字体文件。

## 玩法

[五玩法开发切片与当前验收](gameplay/development-slice.md)保留底层五套流程，并已增加[开场16关与专项练习](gameplay/opening-development.md)，共用五玩法规则说明与确认重开；本期大厅只开放四个入口，陨石立交暂隐藏但保留实现与存档兼容。研发截图按需输出临时目录，不维护整屏图册；[轻量验证记录与留存规则](shared/README.md#研发初期截图留存)与认可设计稿分开。当前 Godot 原生范围与测试命令以 [Godot 客户端说明](../../godot/README.md) 为准；切片与菜单接入均不代表150关已上线。

| 分类目录 | 当前内容与状态 |
| --- | --- |
| [船舱拼装](gameplay/packing/README.md) | P01–30，每六关使用章末起飞。 |
| [陨石立交 · 底层保留、入口暂隐藏](gameplay/bridge-workshop/README.md) | B01–30，可试跑、撤销和从对应关卡恢复。 |
| [星讯编织](gameplay/star-letter-weaving/README.md) | S01–30，各关独立存档、译读和返航。 |
| [拼合星图](gameplay/star-chart-puzzle/README.md) | J01–30，30 张独立净图、368 片、990 条提示。 |
| [星港编队](gameplay/starport-convoy/README.md) | C01–60，支持绘制、擦轨与逐拍试运行。 |

各玩法的 `planning/` 存放产品 PRD、低保真设计稿、规则、学习链和逐关题卡，`ui-art/` 存放基于策划文件制作的界面美术图；研发接入方案归 `docs/dev/gameplay/<玩法>/`，验收证据与运行图册归 `docs/review/gameplay/<玩法>/`，预览及导图模板归 `demo/tools/`。[玩法目录](gameplay/README.md)链接各玩法的产品设计、美术交付、研发接入和验收证据。

**同步与归档约定：** 本目录只保留当前版本，不新建日期版、v1/v2 目录或变更日志（由 `godot/tools/check_contracts.py` 校验）。修改界面、玩法、系统规则或导航流程后同步更新对应说明，认可概念图与运行截图严格区分，交付时说明目录已同步或列出采集阻塞；五站与开场流程的截图留存执行[研发初期截图留存](shared/README.md#研发初期截图留存)。原有来源证据、生产源素材与有效测试夹具继续保留，游戏代码不依赖文档目录中的图片。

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
