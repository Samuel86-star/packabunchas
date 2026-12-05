# 拼合星图 · 界面美术

当前采用「原图／提示」双键、双入口短按切换／长按速览的纯净原画、一级纯视觉缩域／跨页推荐，以及首次入局 ≤1.05 s 的可即时接手显影。覆图不显示内部拼缝，仅托盘与右侧提示键压暗 45%；左键保持可读并变为「返回拼图」。[原位覆图旧示意](j07-in-place-reference.png)仅作构图与材质造型参考，其中 25% 拼缝、旧底栏与文字线索不再适用。顶签三区继续按可见内容垂直居中；当前行为见[交互契约](../planning/interaction-contract.md)，实际构建与实采范围见[原生验收登记](../../../../review/gameplay/star-chart-puzzle/wp-5b.md)。旧认可与 PNG 均不证明本轮功能、美术或实体设备验收。

当前候选区已用既有分层素材重导 16 张双尺寸高保真，并同步 Godot：真实轮廓居中、两端短横常驻动作行、近侧随片旋钮、纸面只读页点与真实露边。[本轮高保真与来源](../../../../../art/concepts/star-chart-puzzle/board/README.md) · [双尺寸实际运行及验收](../../../../review/gameplay/star-chart-puzzle/godot/candidate-tray.md)。本次更动已执行者检查，尚未新增用户美术签批；原签收仅覆盖原版本。

[玩法说明](../README.md) · [共用组件规范](../../../shared/gameplay-ui-master/README.md) · [来源清单](manifest.json)

[早期网页两档认可稿及单帧](approved/README.md) · [研发交接](../../../../dev/gameplay/star-chart-puzzle/ui-handoff/README.md)

[Godot 局内美术规格](godot-art-direction.md)附跨界面统一方向、全屏观星台制图台画幅、2× 部件与资产台账，[动效与交付规格](../../../../../art/motion/star-chart-puzzle/j04-motion.md)覆盖三槽触区、全状态交互与三档通关演出。


**Godot 局内 2× 美术与 16 张双尺寸静态回拼已由主美签收。** 斜梁观星台、鹅颈灯、焦糖旧纸与缝线皮革沿用锚定稿。P0 局内修订包含物理像素字形、大拼片与厚铜框，已通过主美双尺寸实跑终审。四项精修的手机 2×、无底部预留情形和默认桌面精修图已更新，供复核。 [高保真锚定稿](../../../../../art/concepts/star-chart-puzzle/board/style-anchor-concept.png) · [签收回拼](../../../../../art/concepts/star-chart-puzzle/board/README.md) · [背景分层](../../../../../art/backgrounds/star-chart-puzzle/README.md) · [透明切件](../../../../../art/ui/star-chart-puzzle/README.md) · [Godot 实跑](../../../../review/gameplay/star-chart-puzzle/godot/README.md)

Godot 过关演出已重制为四幕「星盘启封 · 穹顶升辉」v2。双尺寸有声录像、10 fps 全程接触表、四幕关键帧与音效实测时标已归档，待主美终审。 [过关演出实跑](../../../../review/gameplay/star-chart-puzzle/godot/README.md#星盘启封--穹顶升辉)

新版玩法说明美术稿已获用户认可。采用共用深青铭牌和单行页脚，五个页点只指示进度，通过左右滑动翻页。 [390×844 与 320×568 五页美术稿](../../../../../art/concepts/star-chart-puzzle/rules/README.md)

当前 J01–J30 沿用签收的观星台、灯、铜框与托盘。本批新 J04 画的是月牙面包，首通采用通用点亮。上方旧 J04 的窗灯与星路演出记录归原画版本。[30 关三尺寸复核](../../../../review/gameplay/star-chart-puzzle/wp-5b.md)

## 早期共用组件构图（造型参考）

用户已授权将共用组件方案写回ui-art。本目录两张PNG已替换掉被否定的Canvas整页排版；采用原绘本构图和星讯编织台共用外壳，未改玩法、题目或运行代码。授权更新不等于本批图片已获最终美术认可。

![拼合星图主界面](traditional.png)

- `traditional.png`：第23关·第一张航图，3列4行，6片已拼／6片待拼，候选单排3片、1/2页。三个工具「旋转／撤销／提示」下方是「查看全图」主按钮；没有重复参考图工具或游玩中返回航线按钮。
- `capacity-small.png`：第142关·完整的旅程，4列5行空盘、0/20、候选3片、1/7页；保留旋转题的方向观察需求。它是小屏容量构图示意，实际PNG尺寸见清单，不是320×568原尺寸运行截图。

以上传统 PNG 的旧三工具／查看全图排版仅为造型参考，不是当前 Godot 操作布局。现行原图免费不限次、不提交答案；全部合法落位自动完成。片数、分页、选中与重玩恢复以[交互契约](../planning/interaction-contract.md)为准。

原认可绘本美术见[ui-reference.png](../../../../../assets/art/journal-source/play/star-chart-puzzle/ui-reference.png)。本轮生成图用于布局与材质评审，**不作为精确片ID、互补边、来源裁片或合法动作的同源证明**；这些仍以[切分数据](../../../../../assets/art/journal-source/play/star-chart-puzzle/cut-config.json)及[规则分镜](../../../../../demo/tools/star-chart-art-review/state-table.json)为准。当前生成式候选图像尚未绑定生产切分，不能直接当作可玩题目素材。

原状态／尺寸图册的Canvas布局尚未迁移到新外壳，其状态数据可以核对，构图不能继续作为美术依据。未接入正式游戏、未制作22关生产包、未通过新布局的三尺寸触区或实体手机验收。

[本轮提示词与文件来源](../../../../../assets/art/reference/gameplay-ui-master/concept-update-manifest.json)

[历史设计图册](../../../../review/gameplay/star-chart-puzzle/design-atlas/README.md)保留当时的分镜、三尺寸证据及原始清单。
