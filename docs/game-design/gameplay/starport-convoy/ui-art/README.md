# 星港编队 · 母版与有效参考

[玩法说明](../README.md) · [界面状态规格](../planning/ui-states.md) · [来源与哈希](manifest.json) · **[Godot 局内重构美术规格](godot-art-direction.md)** · **[Godot 交互与通关演出动效规格](../../../../../art/motion/starport-convoy/c02-motion.md)**

> **Godot 重构入口（2026-11-27 已定调批准，准入 2× 切件与 Godot 接入）：** 围绕 Loading、Home（5 号货站双轨）与[星港编队选关视觉封板](../../../../../art/concepts/route/starport-level-select-final.png)一致性的全新星港编组站台界面方案、[风格锚定概念图](../../../../../art/concepts/starport-convoy/board/style-anchor-concept.png)及「鸣笛启航」三档通关演出规格已归档至 [godot-art-direction.md](godot-art-direction.md) 与 [c02-motion.md](../../../../../art/motion/starport-convoy/c02-motion.md)。以下保留旧网页与独立原型阶段母版索引。

三步玩法说明美术稿已获用户认可。采用共用深青珐琅铭牌和单行页脚，分别展示铺轨、同拍移动及按序归队。 [390×844 与 320×568 三步美术稿](../../../../../art/concepts/starport-convoy/rules/README.md)

`board.png` 已按[共用组件方案](../../../shared/gameplay-ui-master/README.md)更新，保留目标2→3→1、已归队0/3、轨道预览、固定货箱与出口。新增同款纸面「行车说明」区，承载拖动铺轨图解，不新增轨道库存或玩法入口。底栏保留铺轨／拆除／撤销／提示与「试运行」。本轮替换获授权，不扩大为本批图片已最终认可；图稿非游戏实装证据。

![星港编队设计母版](board.png)

`victory.png`、`pause.png`、`retry.png`、`tutorial.png`、`hint.png`均已同步新版棋盘外壳与底栏，保留对应系统浮层和原动作关系。教学仍为两车0/2示例，胜利为3/3、14格示例；这些状态不代表真实题目已接入。`board-timer.png`同步相同外壳，只替换HUD次级计时指标，不代表主线计时。

- 旧24关独立首页与选关是原型流程；一期五玩法复用统一大厅和线性航线，不复制专属入口。
- 胜利星章是完成装饰，不代表已实现三星或认证最优；各弹窗的示例数字须由真实数据替换。

cover直接复制本主图；states-sheet说明区域变化；sizes-sheet只比较相同局面。详细规则与待补项见[图册规范](README.md)。不保留重复的screenshots整屏集，生产几何和动态文字仍需来自真实数据。

本轮更新全部7张ui-art整页图与cover；现存状态／尺寸总图尚未重导，不作为新母版的验收证据。[提示词与来源](../../../../../assets/art/reference/gameplay-ui-master/concept-update-manifest.json)。

## 美术覆盖

[母版取景与同状态缩放工具](../../../../../demo/tools/gameplay-art-review/starport-convoy/index.html) · [旧图册来源与哈希](../../../../review/gameplay/starport-convoy/design-atlas-evidence.json)。工具按原区域规格展示规则，独立小屏重排和运行触区另行验收。

## C24 首轮设计预览

[两档真实题面整页、铺轨对照及触区验算](c24-preview/README.md)用于本轮评审。当前母版继续以本页 board.png 为准。

## C02 试运行设计预览

[运行／暂停／单步、两种失败、回编辑与按序归队](c02-preview/README.md)按 C02 的真实逻辑拍排版，含两种失败的目标格定位与「上次试运行」回看。
