# 陨石立交 · 母版与有效参考

[玩法说明](../README.md) · [界面状态规格](../planning/ui-states.md) · [来源与哈希](manifest.json) · **[Godot 局内重构美术规格](godot-art-direction.md)** · **[Godot 交互与通关演出动效规格](../../../../../art/motion/bridge-workshop/b04-motion.md)**

## 当前待装区美术稿

两列分别为 320×568 和 390×844。B01 的单件、B03 的不同形构件、B01 选中与六件分页示例共用浅色内纸面的中线。数构件看顶部铭牌，认构件看下方字母。纸内右上仅在可以翻页时显示圆点，拖放短句常驻纸内底部。

![陨石立交双尺寸待装区高保真稿](candidate-trays.png)

该分层排版稿使用峡谷、缝线边框、纸衬、铭牌及珐琅旋钮的正式素材。生成器在独立画板上绘制四组状态。正式关卡均为单页，六件用于展示两页间的切换。[画板源稿](../../../../../art/concepts/bridge-workshop/board/render-tray.gd) · [Godot 实采与验证](../../../../review/gameplay/bridge-workshop/godot/README.md)

## 整页风格与既有参考

> **Godot 重构入口（2026-11-27 已定调批准，准入 2× 切件与 Godot 接入）：** 围绕 Loading、Home（3 号跨河石桥）与[立交选关视觉封板](../../../../../art/concepts/route/bridge/level-select-final.png)一致性的全新峡谷跨河工坊界面方案、[风格锚定概念图](../../../../../art/concepts/bridge-workshop/board/style-anchor-concept.png)及「双路合奏 · 峡谷启航」三档通关演出规格已归档至 [godot-art-direction.md](godot-art-direction.md) 与 [b04-motion.md](../../../../../art/motion/bridge-workshop/b04-motion.md)。以下保留旧网页与独立试玩阶段母版索引。

[两档已认可整页稿](approved/README.md)覆盖 B04 开局、过程与试跑，B01 首教与提示，以及菜单、玩法说明和续局。研发接入见[两档美术交接](../../../../dev/gameplay/bridge-workshop/ui-handoff/README.md)。

新版玩法说明美术稿已获用户认可。两档沿用 B04 三步说明，第一屏用实线与虚线区分上层桥面和下层通道。 [390×844 与 320×568 三步美术稿](../../../../../art/concepts/bridge-workshop/rules/README.md)

`initial.png` 已按[共用组件方案](../../../shared/gameplay-ui-master/README.md)更新，保留三件开局、已安装0/3、观察与落层控件、构件身份和手势提示；底栏统一三工具加「试跑」。本轮替换获授权，不扩大为本批图片已最终认可；图稿非游戏实装证据。

![陨石立交设计母版](initial.png)

主图保留三件开局容量；观察只改变可见层，落层决定新构件高度。

- 独立手势原型放置后会收窄抽屉；当前设计采用最大容量固定外框，两者须分开说明。
- A/B各24、C共12种姿态属于原三件示例；22关不能按图反推体素或姿态数。

cover直接复制本主图；states-sheet说明区域变化；sizes-sheet只比较相同局面。详细规则与待补项见[图册规范](README.md)。不保留重复的screenshots整屏集，生产几何和动态文字仍需来自真实数据。

本轮更新ui-art与cover；现存状态／尺寸总图尚未重导，不作为新母版的验收证据。[提示词与来源](../../../../../assets/art/reference/gameplay-ui-master/concept-update-manifest.json)。

## 美术覆盖

[母版取景与同状态缩放工具](../../../../../demo/tools/gameplay-art-review/bridge-workshop/index.html) · [旧图册来源与哈希](../../../../review/gameplay/bridge-workshop/design-atlas-evidence.json)。工具按原区域规格展示规则，独立小屏重排和运行触区另行验收。
