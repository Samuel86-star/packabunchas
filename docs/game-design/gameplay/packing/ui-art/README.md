# 船舱拼装 · 设计母版与局部源图

[产品设计](../planning/README.md) · [资料身份与编号](../planning/PRD.md#资料身份与编号引用) · [美术清单](manifest.json) · [研发接入与预览](../../../../dev/gameplay/packing/README.md)

`board.png` 已按用户要求更新为[五玩法共用组件方案](../../../shared/gameplay-ui-master/README.md)，仍是原第4关的4×3空舱、三位伙伴。左上保留返回／菜单；该美术母版来自旧双行结构，保留船壳、材质和构图参考身份。当前策划以[单行底板规格](../planning/board-states/board-states.md)为准，合法满载仍自动完成。开局撤销／旋转禁用，提示采用灯笼，旋转沿用「方块＋顺时针转向」。

![P04 当前待评美术参考，标准屏构图](board.png)

[initial-small.png](initial-small.png)示意同一开局与双层底栏的小屏构图，PNG 尺寸见清单。两张为当前待评美术参考，构图可引用，逐张最终认可与 320×568 原尺寸触区仍待验。已锁定的是[共用交互结构](../../../shared/gameplay-ui-master/README.md)。

## 局部源图与历史示意

引用时标注适用的状态、布局和编号。P04 是样例题号。正式慢想的玩家可见关号使用 P 编号；一期三位数号只用于一期路线或明确标注的一期样例。旧图中的计时、限步和单行底栏均为历史示意。相关 PNG 保留在现有位置，用于形状、材质、局部状态或历史口径对照。双行底栏尺寸与慢想 HUD 以[当前目标规格](../planning/board-states/board-states.md)验收。

| 局部源图 | 内容 |
| --- | --- |
| [cabin-sizes](details/cabin-sizes.png) | 六种舱格形状与不可用格的固定设施 |
| [cabin-controls](details/cabin-controls.png) | 独立双舱、支持锁定的联动解锁、锁左、锁右；旋转在舱角，锁在舱名牌 |
| [cabin-regions](details/cabin-regions.png) | 中央与非对称转区；可放置格统一深青，铜框只标旋转范围 |
| [goal-states](details/goal-states.png) | 历史目标栏示意。进度、旧挑战和一期全局关号，固定 800×153 旧取景。 |
| [pocket-states](details/pocket-states.png) | 原槽、分页和回袋等局部状态参考，806×436 旧取景。 |

新增局部状态与分页方案待用户确认。口袋人数只改变内部内容，不改变宽高；超过3位内部翻页。7位为容量预演，源60关最多4位可移动伙伴。底部旋转作用于普通伙伴，舱角旋转作用于整舱；锁定不改变合法空格底色。

[来源、提示词与素材](../../../../../assets/art/reference/packing-sample/manifest.json)。主设计、局部源图与尺寸稿各保留一份。

## 操作补图

新增六组局部图：[伙伴权限](details/partner-actions.png)、[拖放过程](details/placement-flow.png)、[舱转关系](details/cabin-motion.png)、[提示与教学](details/guidance.png)、[自动收尾](details/completion-flow.png)、[菜单与恢复](details/system-overlays.png)。拖放与自动收尾保留既有生成式源图；其余四组已改为共用美术素材与规则数据驱动的局部合成，模板位于 `demo/tools/packing-art-review/`。均未实装、待用户审阅，不用母版认可替代新状态认可。几何来自[规则校核分镜](../../../../../demo/tools/packing-art-review/states-sheet.html#operation-states)。

旧模板中的 800×153 目标区、806×436 口袋取景用于原单行底栏构图。当前双层底栏的三尺寸低保真见[局内母版](../planning/board-states/board-states.md)。

本批来源、提示与文件校验见[共用来源清单](../../../../../assets/art/reference/gameplay-ui-master/concept-update-manifest.json)。

## 组件交付

- 共用层复用指定的水彩星空与纸张。单舱和宽舱壳、纸面、候船口袋、皮革底板、布料和字体按组件交付。
- 船壳等比容纳，棋盘按题目格位独立绘制。纸面和按钮按资源清单的九宫格参数伸展。伙伴轮廓、表情、占格、文字、计数和状态由数据驱动，画面按层组合。
- 所有合法空格使用一致的深青舱底。铜框标示转区，固定设施标示不可放置位置。身份布签留在真实身体内，避开表情和边界。
- 目标与候船区域保持固定外框。标题、计数与说明按实际字形和各自容器对齐。标题签、分页与箭头的位置从口袋内框派生。旧局部取景和伙伴尺寸保存在[固定区域模板](../../../../../demo/tools/packing-art-review/component-states.html)与[源几何](../../../../../assets/art/reference/packing-sample/component-geometry.json)。

资源本体、裁切、字形授权和导出参数见[资源清单](../../../../../demo/assets/packing/manifest.json)。[旧版复杂关尺寸对照](../../../../../demo/tools/packing-art-review/sizes-sheet.html)保留 P35 分页、P39 展开说明和 P51 初始固定侧。既有尺寸及验收范围见[历史设计验收](../../../../review/gameplay/packing/design-atlas-evidence.json)。[正式运行图册](../../../../review/gameplay/packing/runtime/index.html)与[采集记录](../../../../review/gameplay/packing/runtime/verification.json)单独引用，按构建、宿主、状态和尺寸核验。后续补图须标注所属路线与资料身份，当前真机和最终美术认可仍按对应验收单取证。
