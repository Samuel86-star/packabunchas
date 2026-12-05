# 星讯编织台 · 母版与有效参考

[玩法说明](../README.md) · [界面状态规格](../planning/ui-states.md) · [来源与哈希](manifest.json)

**当前 Godot 待选区基准：** [青木工作台两尺寸高保真稿](../../../../../art/concepts/star-letter-weaving/s01/README.md)已按认可低保真同步纸内常驻操作文字、只读圆点与真实纸卡；[原生实采验收](../../../../review/gameplay/star-letter-weaving/candidate-tray.md)单独记录。下列 `s01-target` 为旧独立微信入口，不作为 Godot 托盘尺寸与分页基准。

**独立微信 S01 归档基准：** [两档已认可视觉目标稿](s01-target/README.md)覆盖普通 4/7 的 320×568／34 px 与 390×844／0 px，以及 320 首教 4/7、E 接入后的 5/7。下列旧同状态图的坐标不再作为这些状态的验收依据；其他状态仍按各自认可稿和当前 PRD。 当前四张 2× 美术稿已同步常驻提示、等大圆点、等距露头和加高后的工具键。

[局内母版与纸卡反馈](board-and-feedback/README.md)提供真实 S01 初局的两档高保真整页及纸卡反馈对照。[首教、提示与译读](onboarding-hints-and-reading/README.md)覆盖 S01 首教与提示，以及 S03 译读定位、翻牌和来信。[菜单、玩法说明与续局](menu-guide-and-resume/README.md)覆盖局内菜单、三步玩法说明、重玩恢复和无感续局。三轮原图和规则统一从[研发交接稿](../../../../dev/gameplay/star-letter-weaving/ui-handoff/README.md)进入。

以上三个索引均提供从认可版原排版渲染的 2× PNG 单帧。横向总图可查看流程，单帧可放大检查文字、接缝和按钮。

新版玩法说明美术稿已获用户认可。沿用三步说明和独立样例，在两档视口分别放大接缝特写，并展示七张纸卡通过铜夹连成一组的状态。 [390×844 与 320×568 三步美术稿](../../../../../art/concepts/star-letter-weaving/rules/README.md)

单帧用于核对实际局面的排版与状态。纸卡压边、铜夹、皮革和控件光影按 [board.png](board.png) 和下方原认可风格锚点检查，见[研发交接的成品质感验收](../../../../dev/gameplay/star-letter-weaving/ui-handoff/README.md#成品质感验收)。

`board.png` 已按[共用组件方案](../../../shared/gameplay-ui-master/README.md)更新纸面托盘和底栏工艺，保留已接入4/7、待选5张及四卡连接关系。原认可构图作为生成输入保留在[布局锚点](../../../../../assets/art/reference/gameplay-ui-master/references/weaving.png)。本轮替换获授权，不扩大为本批图片已最终认可；图稿非游戏实装证据。

![星讯编织台设计母版](board.png)

`initial-small.png`已同步纸面托盘和共用底栏，仍为九张开局0/7。图内三张一页、箭头与1/3仅保留容量取景，不是当前分页交互；横滑、圆点与相邻卡露头以[局内过程状态](../planning/board-states/board-states.md)为准。与4/7主图不是同一状态，不纳入同状态尺寸对照；实际PNG尺寸见清单，不冒充320×568原尺寸适配验证。

- initial-small.png为九张开局容量参考，不能与4/7母版冒充同状态尺寸对照。
- 候选每页容量是设计提案，运行规则与牌组以模型为准。

cover直接复制本主图；states-sheet说明区域变化；sizes-sheet只比较相同局面。详细规则与待补项见[图册规范](README.md)。不保留重复的screenshots整屏集，生产几何和动态文字仍需来自真实数据。

本轮更新ui-art与cover。现存状态／尺寸总图尚未重导，不能作为新母版的验收证据。图内动态计数、分页和按钮文字以策划当前规格为准。[提示词与来源](../../../../../assets/art/reference/gameplay-ui-master/concept-update-manifest.json)。

## 美术覆盖

[母版取景与同状态缩放工具](../../../../../demo/tools/gameplay-art-review/star-letter-weaving/index.html) · [旧图册来源与哈希](../../../../review/gameplay/star-letter-weaving/design-atlas-evidence.json)。工具按原区域规格展示规则，独立小屏重排和运行触区另行验收。
