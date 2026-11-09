# 拼合星图 · 策划索引

[玩法说明](../README.md) · [美术交付](../ui-art/README.md) · [一期总规划](../../phase-one-150.md) · [航线表](../../phase-one-route.csv)

| 交付 | 用途 |
| --- | --- |
| [玩法总 PRD](PRD.md) | 玩家承诺、局内功能、状态权限、旅程交接与 P0／P1 验收。 |
| [局内母版、过程与容量](board-states/board-states.md) | J04 三尺寸主界面、落位与回弹、只读查看；J21 末页压紧与撤销。 |
| [选片、旋转与固定](piece-controls/piece-controls.md) | J07 方向、离页选择、已放片与撤销快照。 |
| [首次引导](onboarding/onboarding.md) | J01 的首试与恢复、J03 平边、J07 转向与菜单回看。 |
| [提示纸签](hint-drawer/hint-drawer.md) | 三级提示、主动跨页定位、收起、失效与中断恢复。 |
| [自动完成与返回](completion/completion.md) | 最后一片、写入失败、跳过演出与航线交接。 |
| [菜单、离开与续局](session-menu/session-menu.md) | 说明、设置、重开、取消、保存失败与坏档保护。 |
| [关卡设计总览](level-design/overview.md) · [22 道逐关题卡](level-design/levels.md) | 学习链、规则、难度与逐题制作验收。 |
| [分页与提示交互契约](interaction-contract.md) | JG-07／JG-08 的规则依据。 |
| [原画与切片生产任务书](../../../../../assets/art/journal-source/play/star-chart-puzzle/art-production-prompt.md) | 逐题净图、切分和资源交付要求。 |

## 当前低保真

| 验收入口 | 现行设计关键帧 | 待补证据 |
| --- | --- | --- |
| J04 · 320 | [58 px 开局、三层纸签、中性预览与回弹](board-states/board-states.md#j04-320-现行关键帧) | 最长文案、宿主安全区、实际抓取和新手势防连点。 |
| J04 · 390／430 | [99／111 px 横签开合、关系文案和朝向小样](board-states/board-states.md#j04-390430-提示展开关键帧) | 字形、凸边、触区、安全区和开合时的画面稳定。 |
| J21 · 320 | [38 px 侧签、普通索引／主动带路、3→2→1→0 及 5→4→5](hint-drawer/hint-drawer.md#j21-320-现行关键帧) · [索引页卡](hint-drawer/hint-drawer.md#j21-索引页卡与缩略图) | 四向缩略和实际触区，选中与辅助首帧，首次选对页和误选恢复。 |
| J04 · 完成与重开 | [保存等待与退出时间线](completion/completion.md#保存等待与退出时间线) · [重开确认](session-menu/session-menu.md#重开确认与返回路径) | 注入写入、回读与迟到回执，核对退出时限及续局。 |

### 原始图稿与历史对照

| 稿件 | 代表状态 |
| --- | --- |
| [01 局内主界面三尺寸](board-states/board-master-lowfi.png) | J04 6/12，三片候选和两行底板；320 的 48 px 为历史格尺。 |
| [02 落位、回弹、撤销与查看](board-states/board-states-lowfi.png) | J04 6→7→6、错误回原位和查看全图；松手前反馈以现行关键帧为准。 |
| [03 选中、转向与固定](piece-controls/piece-controls-lowfi.png) | J07 首教灯塔 270°→0°，与正式初向口径一致。 |
| [04 20 片容量与末页](board-states/capacity-lowfi.png) | J21 的 7/7 两片→一片→6/6→撤销回 7/7。 |
| [05 提示纸签与跨页定位](hint-drawer/hint-drawer-lowfi.png) | J21 历史横签、第 7 页和零转向。现行验收走右侧签和第 4 页三片满页。 |
| [06 首教与回看](onboarding/onboarding-lowfi.png) | J01 开局、首错与自行恢复，J03／J07 教学，菜单回看。 |
| [07 自动完成与返回](completion/completion-lowfi.png) | J04 11/12→12/12，短回应、成果重试与主动返回。 |
| [08 菜单、重开与恢复](session-menu/session-menu-lowfi.png) | J04 7/12 同局菜单和重开，J07 写入异常与恢复，另含坏档保护。 |

按船舱拼装的总 PRD、主界面母版和子规格组织；拼图候选采用压紧分页，旋转作用于当前页单片，撤销仅针对成功落位快照。图稿沿用[共用外壳](../../../shared/gameplay-ui-master/README.md)及[拼图当前美术参考](../ui-art/README.md)的布局方向，以代表题净图和[固定切分数据](../../../../../assets/art/journal-source/play/star-chart-puzzle/cut-config.json)确定图像与轮廓。图内数字、文字及禁用态用于说明目标行为，正式 UI 由运行数据渲染。

现行低保真按上表关键帧、[输入提交边界](interaction-contract.md#输入提交与恢复边界)及[小屏触区](interaction-contract.md#320568-提示并存的空间预算)验收。J14、J17 使用[实片走查题卡](level-design/levels.md#j14j17-实片走查题卡)，执行与证据回填统一走[评审清单](../../../../review/gameplay/star-chart-puzzle/game-design/walkthrough-checklist.md)。

本目录为静态设计评审交付。历史分镜与当前开发切片分别见[设计证据](../../../../review/gameplay/star-chart-puzzle/design-atlas/README.md)与[开发验收](../../opening-development.md)。生产切片、实体微信、用户试玩与最终美术评审各有独立验收。

## 检查与证据边界

- 原始八张 PNG 的尺寸和触区记录，以及历史回放与规则夹具结果，按[资料身份](PRD.md#6-题目与资料身份)引用。旧夹具的翻页保留选择属于已知差异。
- 现行关键帧为 Markdown 布局线框和状态规格。按[走查记录](../../../../review/gameplay/star-chart-puzzle/game-design/walkthrough-checklist.md)区分静态设计证据、设备结果和真人体验。
