# 五类玩法 · 当前设计与覆盖

[并排查看母版](ui-review.html) · [玩法目录](README.md) · [来源提示](../../../assets/art/reference/gameplay-polish/README.md)

五个玩法的产品设计和美术交付分别维护在 `planning/`、`ui-art/`。玩法入口链接到研发接入、预览工具和既有验收证据。

| 玩法 | 当前母版 | 图册与覆盖 |
| --- | --- | --- |
| 船舱拼装 | [4×3开局](packing/ui-art/board.png) | [美术交付](packing/ui-art/README.md)：舱格、转区、双舱控制、固定目标栏与口袋；有同开局小屏稿 |
| 陨石立交 | [Godot 局内定案](bridge-workshop/ui-art/godot-art-direction.md) | [原生验收](../../review/gameplay/bridge-workshop/godot/README.md)：当前两层实时提示、九宫格纸签、2A 全件衔接、四拍新关入场按 320／390 双屏采集；旧三层母版仅为来源，当前结果以原生记录为准 |
| 星讯编织 | [4/7进度](star-letter-weaving/ui-art/board.png) | [美术交付](star-letter-weaving/ui-art/README.md)：计数、接缝、候选与译读；九卡开局小屏仅作容量参考 |
| 拼合星图 | [6/12进度](star-chart-puzzle/ui-art/traditional.png) | [美术交付](star-chart-puzzle/ui-art/README.md)：三工具及「查看全图」；20片小屏为容量参考；旧三尺寸分镜保留在验收目录 |
| 星港编队 | [正式 C07 原生开局](../../review/gameplay/starport-convoy/godot/approved/390-campaign-c07-opening.png) | [美术交付](starport-convoy/ui-art/README.md)：六张原生签收图覆盖正式开局、双屏美术对照、同拍碰撞及归队回执 |

## 共用约束

[四站待选区设计对照](../shared/gameplay-ui-master/candidate-trays.md)展示两档手机的最新策划稿，上表所列美术参考仍对应各自原有版本。

- 阅读顺序：顶部导航与微信预留 → 目标／进度 → 操作面 → 候选区（适用时）→ 工具与主动作。
- 同屏规格内状态数量不改容器外框；分页属于候选区内部，不能挤动主操作区。
- 伙伴／纸卡／轨道身份与图标语义跨状态一致；合法空格、静态障碍、编辑失败明确区分。
- 保留玩法差异：船舱与拼图自动完成；立交保留手动试跑，并在全件落稳且两路已通后自动试跑，未通时引导手动检查；星讯／星港主动验证。不能把packing删除重复返回的例外扩成删除试跑、译读或试运行。
- 五玩法由一期150关线性主线承载，不新增专属大厅或挑战入口。图中关号是排版例，真实顺序以[一期策划](phase-one-150.md)为准。

## 验收边界

陨石立交、星讯编织与星港编队的旧工具用同一母版做区域取景和等比缩放。拼合星图的历史设计分镜采用三尺寸独立排版，沿用旧四工具构图。当前母版的响应式排版、运行触区和真机体验分别验收。

星港以双屏原生实采为准。生产继续复用指定背景、真实字体、题目几何及状态数据，不能直接以整屏图片覆盖交互。

旧的重复整屏状态图与旧UI视频不再列为当前交付。真实原型检查写入临时目录；[开场开发证据](opening-development.md)及[五站切片证据](development-slice.md)另行维护。各玩法的原生动效和性能检查以对应报告范围为准；实体微信及真人体验仍待验证。

对应产品宪章：清晰因果、低压恢复、自主提示与可退出；不增加主线强制计时、体力或隐藏规则。
