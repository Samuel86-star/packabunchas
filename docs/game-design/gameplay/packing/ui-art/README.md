# 船舱拼装 · 设计母版与局部源图

[产品设计](../planning/README.md) · [资料身份与编号](../planning/PRD.md#资料身份与编号引用) · [美术清单](manifest.json) · [研发接入与预览](../../../../dev/gameplay/packing/README.md)

[P04 定稿机库](../../../../../art/backgrounds/packing/hangar-master.md)已接入正式客户端。单行工具和两档提示见[P04 客户端验收](../../../../review/gameplay/packing/development-handoff.md#p04-机库接入)。本页下方的旧船壳和双行图用于共用组件、材质与其他题型的既有参考。

[选关玩法说明](../../../../../art/ui/guides/README.md)使用五站共用弹窗和独立三页图示，关闭回到原选关位置。[局内玩法纸签美术稿](../../../../../art/concepts/packing/rules/README.md)以定稿 P04 机库示例展示展开说明及合法试放，320×568 与 390×844 已认可。[Godot 局内 P01](../../../../../godot/README.md#玩法说明)沿用纸签结构、合法试放和独立收起按钮。

`board.png` 以 P04 的 4×3 空舱与三位伙伴展示[五玩法共用组件](../../../shared/gameplay-ui-master/README.md)。目标签的三栏、完整船壳、布面伙伴和皮革口袋继续作为 Godot 局内美术参考。实际编辑采用[单行底板](../planning/board-states/board-states.md)和按状态出现的纸签。开局撤销／旋转禁用，合法满载自动完成。

Godot 局内由同一套布偶绘制承接候船、试放、旋转和落位。手机口袋高度按视口缩放单位计算，紧凑屏为 `160 × _unit`、长屏为 `190 × _unit`，保留铭牌与皮边比例；伙伴最大轮廓边按 `48 × _unit`／`56 × _unit` 等比适配，最终纸面、裁切和投放区对齐，棋盘格尺保持。异形舱的不可用格用铜棕铆钉封板，双舱预览在舱角提示转向。「固／重」仍是织物布签，底栏用不同图标和皮面区分操作及禁用态。 [Godot 第一轮双尺寸验收](../../../../review/gameplay/packing/godot-ui-art-review-response.md#round-1--实施与复验)

Godot 目标卡保留船徽、任务与登船计数三栏。P01 在大格子内仍用细浅金虚线显示选中，合法试放仅压暗虚影下方的内部格线。重玩用深青状态签，起飞在目标签下缘向上渐隐，播放期间保留底部「跳过起飞」。 [Godot 第二轮双尺寸复验](../../../../review/gameplay/packing/godot-ui-art-review-response.md#round-2--实施与复验)

**现行编辑界面：** P01采用4×3与三伙伴槽；编辑态采用「撤销／提示」两键皮革底板与选中伙伴专属旋转钮。带转区的题面另用船舱上沿的铜边文字和回转箭头标出转舱入口。当前验证范围见[运行说明](../README.md)。

## 手机旋转与候船口袋美术图

![正式 P09 首末页与选中、P01 单件与空袋，320×568 与 390×844 独立静态美术稿](details/mobile-controls.png)

双尺寸美术稿由独立素材画板直接绘制皮框、纸衬、布偶、文字与旋钮；不实例化游戏场景，不输入运行截图。正式 P09 用于多页首屏、选中和末页；正式 P01 用于纸面整组居中的单件、选中和空袋。状态、所选伙伴与两档尺寸可在 [JSON 规格](../../../../../demo/tools/packing-art-review/candidate-trays.json) 中编辑，伙伴真实轮廓和初始朝向读取正式题库。

伙伴轮廓对齐完整浅纸中线；水平方向以浅纸宽度为基准，每页最多三件、槽宽固定为纸宽三分之一，不足三件按当前数量整组居中。上沿标题按实际字形双轴居中，圆点和完整描边都位于右上浅纸内。暖褐常驻说明带两端半角短横线；选中旋钮统一贴近伙伴正上方并按包围框中心对齐，只保留短竖线，不侧移或斜连；至少 44×44 实际像素触区与整行文字相隔至少 8 px。选中不改变袋框或身体中心。

制作入口是[当前静态画板](../../../../../demo/tools/packing-art-review/candidate-trays.html)，由 `candidate-trays.gd` 直接绘制生产素材，再由 `candidate-trays.py` 排版为本页 PNG。旧网页的固定区域美术入口继续保留、互不覆盖。12 张局部画板均已导出并实看；P09 纸面中线和旋钮框与已验运行几何平移后的偏差不超过 0.0001 px。来源与导出命令见[本站验收](../../../../review/gameplay/packing/candidate-trays.md#独立静态美术稿)。本图身份为静态美术设计稿；运行实采另存临时目录及跨站运行对照，不将两者互相冒充，也不代表实体手机或用户最终美术认可。 [低保真](../planning/board-states/board-states.md#手机--伙伴旋转与候船横滑)

![P04 当前待评美术参考，标准屏构图](board.png)

[initial-small.png](initial-small.png)示意同一开局与双层底栏的小屏构图，PNG 尺寸见清单。两张为当前待评美术参考，构图可引用，逐张最终认可与 320×568 原尺寸触区仍待验。已锁定的是[共用交互结构](../../../shared/gameplay-ui-master/README.md)。

## 局部源图与历史示意

引用时标注适用的状态、布局和编号。P04 是样例题号。正式慢想的玩家可见关号使用 P 编号。一期三位数号用于一期路线和相应样例。旧图的计时、限步和双行工具属于历史示意。运行布局按[当前单行底栏和慢想 HUD](../planning/board-states/board-states.md)验收。

| 局部源图 | 内容 |
| --- | --- |
| [cabin-sizes](details/cabin-sizes.png) | 六种舱格形状与不可用格的固定设施 |
| [cabin-controls](details/cabin-controls.png) | 独立双舱、支持锁定的联动解锁、锁左、锁右；旋转在舱角，锁在舱名牌 |
| [cabin-regions](details/cabin-regions.png) | 中央与非对称转区；可放置格统一深青，铜框只标旋转范围 |
| [goal-states](details/goal-states.png) | 历史目标栏示意。进度、旧挑战和一期全局关号，固定 800×153 旧取景。 |
| [pocket-states](details/pocket-states.png) | 原槽、分页和回袋等局部状态参考，806×436 旧取景。 |

下表旧局部图保留为材质与规则参考；手机候船布局以本页当前状态图和规划稿为准。口袋人数只改变内部内容，不改变宽高；超过3位内部翻页。7位为容量预演，源60关最多4位可移动伙伴。选中伙伴正上方居中贴近的旋转钮作用于该普通伙伴，舱角旋转作用于整舱；锁定不改变合法空格底色。

[来源、提示词与素材](../../../../../assets/art/reference/packing-sample/manifest.json)。主设计、局部源图与尺寸稿各保留一份。

## 操作补图

新增六组局部图：[伙伴权限](details/partner-actions.png)、[拖放过程](details/placement-flow.png)、[舱转关系](details/cabin-motion.png)、[提示与教学](details/guidance.png)、[自动收尾](details/completion-flow.png)、[菜单与恢复](details/system-overlays.png)。拖放与自动收尾保留既有生成式源图；其余四组已改为共用美术素材与规则数据驱动的局部合成，模板位于 `demo/tools/packing-art-review/`。均未实装、待用户审阅，不用母版认可替代新状态认可。几何来自[规则校核分镜](../../../../../demo/tools/packing-art-review/states-sheet.html#operation-states)。

旧模板中的 800×153 目标区、806×436 口袋取景用于局部素材对照。三尺寸单行底栏低保真见[局内母版](../planning/board-states/board-states.md)。

本批来源、提示与文件校验见[共用来源清单](../../../../../assets/art/reference/gameplay-ui-master/concept-update-manifest.json)。

## 组件交付

- 共用层复用指定的水彩星空与纸张。单舱和宽舱壳、纸面、候船口袋、皮革底板、布料和字体按组件交付。
- 船壳等比容纳，棋盘按题目格位独立绘制。纸面和按钮按资源清单的九宫格参数伸展。伙伴轮廓、表情、占格、文字、计数和状态由数据驱动，画面按层组合。
- 所有合法空格使用一致的深青舱底。铜框标示转区，固定设施标示不可放置位置。身份布签留在真实身体内，避开表情和边界。
- 目标与候船区域保持固定外框。标题、计数与说明按实际字形和各自容器对齐。标题签、分页与箭头的位置从口袋内框派生。旧局部取景和伙伴尺寸保存在[固定区域模板](../../../../../demo/tools/packing-art-review/component-states.html)与[源几何](../../../../../assets/art/reference/packing-sample/component-geometry.json)。

资源本体、裁切、字形授权和导出参数见[资源清单](../../../../../demo/assets/packing/manifest.json)。[旧版复杂关尺寸对照](../../../../../demo/tools/packing-art-review/sizes-sheet.html)保留 P35 分页、P39 展开说明和 P51 初始固定侧。既有尺寸及验收范围见[历史设计验收](../../../../review/gameplay/packing/design-atlas-evidence.json)。[正式运行图册](../../../../review/gameplay/packing/runtime/index.html)与[采集记录](../../../../review/gameplay/packing/runtime/verification.json)单独引用，按构建、宿主、状态和尺寸核验。后续补图须标注所属路线与资料身份，当前真机和最终美术认可仍按对应验收单取证。
