# 拼合星图

[返回玩法目录](../README.md)

用户已选择**传统凹凸散片拼图**作为一期机制，以固定图框中的图像、轮廓与方向判断形成操作节奏。[一期 22 关策划](planning/level-design/overview.md)与[逐题任务书](planning/level-design/levels.md)已建立；当前只有 J01／J03／J04／J07／J21 五组代表净图和固定切分，正式 22 题生产包仍待制作。合组拖动未采用。

## 当前入口

Godot 已开放 J01、J03、J04、J07、J21。由大厅进入拼合星图选关，拼齐时自动点亮完整航图，玩家自行返航。进度存于本机，支持无损续局与重玩。已采集 320×568 和 390×844 局内图及 J04 连续帧。 [Godot 双尺寸实跑](../../../review/gameplay/star-chart-puzzle/godot/README.md)

环形工作船坞的隔离构建开放 J01「窗边第一颗星」。左列三片已就位，玩家从托盘拖动另外三片拼完整图。可中断、续拼、撤销，拼齐后从回执返回大厅。地图保留 J01 的完成记录，支持重玩。[小屏实玩与存档验收](../../../review/home/chart-save/README.md)

- [产品 PRD](planning/PRD.md) · [策划索引](planning/README.md) · [界面速查](planning/ui-states.md)
- [10 张现行低保真与 manifest](planning/lowfi-manifest.json) · [可复现生成器](../../../../demo/tools/star-chart-puzzle-planning/README.md)
- [研发接入与证据边界](../../../dev/gameplay/star-chart-puzzle/README.md)
- [代表题实际运行与两档验收](../../../review/gameplay/star-chart-puzzle/runtime/README.md)
- [局内美术概念及来源](ui-art/README.md) · [传统散片概念图](ui-art/traditional.png)

新 planning 图稿由五道代表题的真实片 ID、切分、合法动作和事务场景生成，覆盖三尺寸、提示商业阶梯、五步说明、完成与非阻断恢复。它们是**目标设计，不是运行验收**；旧 Phase A 的六个规则夹具、分页选择行为和工具布局另作差距说明。

独立微信试玩已用真实 J01／J04／J07／J21 接入三片分页、旋转落位、首教与三层提示、查看全图、菜单、直接重玩、续局和完成回执。完成回执使用独立柔化皮面、较圆暖纸角和随包文楷；6/12 与 12/12 共用可见计数轴。两档运行图从当前构建实采并存放临时验收目录，仓库保留轻量结果与复现入口；实体微信、原生商业能力和完整 22 关仍待各自验收。

## 美术与历史证据

`ui-art` 收录原网页美术与现行 Godot 规格。Godot 使用主美已签收的观星台木桌、黄铜暖灯、焦糖旧纸、皮革托盘和双尺寸回拼。 [美术与切件入口](ui-art/README.md)

- [历史设计图册](../../../review/gameplay/star-chart-puzzle/design-atlas/README.md)
- [原策划审查](../../../review/gameplay/star-chart-puzzle/README.md)
- [历史美术执行回复](../../../review/gameplay/star-chart-puzzle/art-fix-response.md)
- [开场与专项开发状态](../opening-development.md)

历史 93 帧和旧四工具布局继续作为归档证据，不与本轮同源 planning 图稿混算。
