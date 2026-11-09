# 拼合星图 · JG-01～JG-12执行回复

[策划原审查](README.md) · [原主美回复](art-response.md) · [交互契约](../../../game-design/gameplay/star-chart-puzzle/planning/interaction-contract.md) · [历史设计图册](design-atlas/README.md)

本轮已落实当前设计图册、代表题净图、同源切分和局部分镜，提交策划逐项复核。**不自行关闭JG-01～JG-12；不把执行授权写成用户美术认可。** 原审查与原回复保留。未接入正式游戏，未改运行规则、关卡、存档、正式加载器或其他四玩法图册。

## 交付口径

- 当前设计提案：J04第23关390×844母版；J21第142关320×568容量图。cover逐字节复制J04母版。
- 5张无文字净图：J01/J03首教示例，J04/J07/J21交互代表题。59片固定几何、身份、初向和预置可核验；不是22题276片正式生产包。
- 93帧、9组**局部连续分镜**；19个必要原尺寸整页组合、3张触区叠层。没有建立逐关或93帧全屏图库。
- 图册PNG是确定性排版结果：插画来自imagegen，几何、字形、计数、控制状态来自真实切分/状态数据，非每帧让生成模型猜图。
- 提示和首教使用固定纸签区；首教可跳过/收起，不强制锁操作。参考图、菜单使用既有纸/皮革组件素材。背景仍是指定watercolor-sky原图。

## 逐项证据

下表状态ID可在[状态HTML](design-atlas/states-sheet.html)、[预览](design-atlas/preview.html)与[state-table.json](design-atlas/state-table.json)一一对应。

| 编号 | 修改文件与画面位置／状态ID | 前后变化与实际检查 | 仍待验证 |
| --- | --- | --- | --- |
| JG-01 | concepts/traditional.png、capacity-small.png；screens/cover.png、spec.json；`j04-initial`、`j21-initial` | 删除底部返回整行，保留左上返回与四工具。实际看三尺寸；候选固定单排3片、工具贴安全区，未留下旧空底板。J04棋盘高度为220/366/454px（320/390/430屏），旧母版等比适配对应约216.6/321.9/355.4px。保持净图比例和方格，不把全屏母版contain缩小。 | 整体视觉由用户评审；各尺寸真实握持另验 |
| JG-02 | [同源切分页](design-atlas/cut-proof.html)、`evidence/cut-J04.png`及J01/J03/J07/J21；源目录cut-config.json、generation-prompts.json | 已实际看净图→切分标识→预置/乱序候选→完整画链。每片有ID、来源行列/像素单元、互补边、初向、预置；每帧复用净图裁剪。5张重组差异检查均通过设计阈值，数值见导出报告；未把抗锯齿边界称作逐像素零误差。 | 正式22题生产、运行压缩纹理及正式像素重建未执行 |
| JG-03 | `group-reference.png`；`reference-before/open/closed`，`reference-open-320.png` | 展开完整净图，有收起入口与“免费、不限次数、不计答案辅助”。前后保持6/12、2/2页及同一选中片。实际看小屏整页与连续局部；画面内参考/收起按钮分镜点击检查通过。 | 真机操作与原型接入另验 |
| JG-04 | `group-j07-rotation.png`；`j07-initial/selected/rotated/away/back/reselected/placed` | 同一灯塔片J07-r1c2从270°顺时针转到0°，图像和凸凹共同变换。翻页失选、回页保留朝向，重新点选才可转；已放后候选移除。逐帧对照候选身份与旋转按钮状态。 | 正式多指/手势尚未接入 |
| JG-05 | `group-j04-placement.png`、`group-drag-errors.png`；`j04-lift/valid/placed`、`drag-*`和`return-*` | 拿起留轻占位，幽影片与手指圆点分层；合法才计数加1。错槽、错向、占槽、框外、等距均原页原朝向回弹；等距示例用两个候选槽及真实等距锚点。看过拖片与错误局部，数据回放核对无丢片/换片/错误计数。 | 最近槽算法、容差、真实手指遮挡须研发运行验证 |
| JG-06 | spec.json、状态HTML/PNG、design-data.mjs；`j04-initial/placed/undo/fixed`、`j04-undo-snapshot` | 清除旧“同题0/12”描述。J04为6→7→6，预置不入历史；初局撤销禁用。补完整快照：落位后的其他片旋转也随撤销回退。固定反馈不使用大锁遮图。实际看计数、候选补位与恢复。 | 无设计规则冲突；正式撤销栈接入另验 |
| JG-07 | `group-j21-pagination.png`、J07旋转组、错误组；`j21-last/place19/place20/undo20` | 三尺寸同一乱序，预置从trayOrder排除，玩家已放片过滤压紧。末页两片→一片→6/6→撤销回7/7且20选中。朝向/选择/页均可复算；拖动时禁分页，无边缘自动翻页。实际看末页分镜与三尺寸分页区域。 | 七页搜索负担尚需真人试玩 |
| JG-08 | `group-hint-session.png`、`group-teaching.png`；`hint-observe/relation/locate/revealed/collapsed/reopened/away/return/rotated/resumed/resume-request`，`teaching-j01/j03/j07`、`teaching-menu/rules/review` | 下一层、收起、查看第7页均是画内入口。前两层无槽/答案朝向；主动定位后才显示同源片、正确朝向小样及一个槽。收起保留，离页暂藏，旋转/放置/撤销/改选清除，续局重请求第一层。补错误/保存暂藏与恢复。实际看320展开三层、首教、跨页、恢复局部；J04回看只到已遇J03，不提前给J07首教。 | 人类理解、提示是否恰当及正式交互接入未验 |
| JG-09 | `group-completion.png`；`complete-before/lift/valid/reveal/result/route` | 最后一片11→12，展示同一净图完整画，自动完成；短回应、跳过演出与主动返回。不加检查/领奖，不自动下一关。游玩四工具保留禁用反馈，完成出口放入完成区。已看完整画及出口局部。`complete-route`只表示返回请求，未绘制或宣称正式路由跳转。 | 完成演出时长、正式导航另验 |
| JG-10 | `group-system-recovery.png`；`system-menu/rules/settings/restart/cancel-restart/restarted`，`hint-interrupted`、`save-failed-error/retrying/success/resumed` | 复用纸/皮革素材；保留可辨的原候选。重开取消不改局面，确认回预置；拖动中断先回退。保存警告在HUD、短错误在纸签，不把未提交动作当保存成功；重试/成功与提示恢复分开。实际看小屏菜单、保存+错误及局部系统分镜。 | 全部是设计状态；存储IO、后台/电话中断未实测 |
| JG-11 | sizes-sheet.html/.png；`j04-initial-{320,390,430}`、`j21-initial-{320,390,430}`、`hint-revealed-{320,390,430}`、`touch-map-*` | 三尺寸独立计算布局；J04同一6/12，J21同一20片0预置10转向。实际原尺寸看图；320主动展开提示、参考图、菜单、首教与保存错误。小屏J21单格44px；工具/分页/提示入口触区≥44px。启用控件不重叠、不侵胶囊区；图册明确模拟安全区，未冒充原生API测量。 | 320的44px单元与七页搜索已到紧凑边界；真实手指和设备可读性需后续试玩 |
| JG-12 | 顶部goal区域；`goal-long-copy`局部及320整页；spec坐标 | 正确显示第23/43/142关与题名，不使用内部J号冒充全局号；不新增标题横条。长目标文案按组换行，不改变目标区外框，三尺寸字形边界检查通过，已看长文案局部和小屏组合。 | 更长本地化文案需另验；当前整套字体/美术待用户评审 |

## 实际命令与结果

在项目根目录执行，未构建或启动正式游戏：

```sh
node assets/art/journal-source/play/star-chart-puzzle/design-validation.mjs
node assets/art/journal-source/play/star-chart-puzzle/sync-design.mjs --source
PYTHONPATH=/Users/maerun/.cache/uv/archive-v0/PBXZhb80ZhiPL_-D8DN1E python3 assets/art/journal-source/play/star-chart-puzzle/prepare-font.py /private/tmp/starport-wenkai.ttf
PLAYWRIGHT_MODULE=/Users/maerun/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs node demo/tests/star-chart-design-atlas.mjs --audit
PLAYWRIGHT_MODULE=/Users/maerun/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs node demo/tests/star-chart-design-atlas.mjs --full
node assets/art/journal-source/play/star-chart-puzzle/sync-design.mjs
node demo/tests/star-chart-design-files.mjs --baseline /tmp/jigsaw-baseline.json
```

- 设计数据：2583项检查通过，8类定向变异被捕获；5题、93帧、9组。检查数仅说明自动覆盖，不作为审美结论。
- 导出：93状态×3尺寸＝279个布局检查；39个画面内分镜按钮鼠标点击检查；浏览器错误0、布局/文字/必需入口/触区错误0。正式游戏的触控没有由这些点击替代。
- 同源重组：5题平均通道差异约0.054～0.072/255，差异主要在Canvas抗锯齿裁边；报告保留最大差异65/255，不宣称逐像素完全相同或正式纹理重建通过。
- 字体：本轮中文、数字和标点子集检查无缺字；字体178,440B，来源和OFL记录在源目录ui/font-source.json。实际看过菜单、下一层、收起、保存警告与长目标文字。
- 引用与最终哈希：清单、输入源、PNG尺寸、封面同一性及文档链接校核；具体终检结果见下节。旧等比导出器已排除本玩法，不会再次恢复旧返回行和旧0/12状态。

## 执行者视觉自检与最终文件核对

实际通过浏览器打开设计预览、同源页和生成HTML后导出PNG，再打开PNG查看；没有用文件存在替代看图。自检范围包括：J04三尺寸、J21初局与提示组合三尺寸；320三层提示、完整参考图、菜单、三种首教、保存错误、长目标；同源净图、局部操作/旋转/错误/分页/参考/教学/系统/完成分镜及触区图。

检查中已修掉：候选标题签重复、完成计数换行、纸纹被纵向拉长、完成区底材重复绘制、小屏工具图标与文案间距、双行目标文案的纸面内位置，以及J04不应提前回看J07教学。最终输入/PNG均由相同导出器生成，区域边界保持每个尺寸固定。

**设计覆盖、同源数据校核和执行者视觉自检是本轮成果；用户美术认可、策划关闭审核项、22关生产、正式游戏接入、真实触控/保存和实体微信设备测试均未完成。** 当前不报告需要变更玩法规则的冲突；320紧凑尺寸与七页检索负担作为后续体验验证风险保留，不能靠自动检查消除。

产品支柱对应：固定身份与确定回退支持可观察因果；免费参考和主动分层提示保留自主判断；错误无损、可靠恢复表达与自然完成支持低压体验。本轮没有新增消耗、强制教程或领奖门槛。

## 文件终检补充

`node demo/tests/star-chart-design-files.mjs`退出0：529项文件/链接/尺寸/最终哈希检查通过，19项导出输入哈希一致，断链0。

附加`--baseline /tmp/jigsaw-baseline.json`检查退出1：任务开始时记录的465个保护文件中，19个packing运行文件、测试、微信dist及packing文档在共享工作区期间发生变化。这个失败没有被算成通过。本轮写入未涉及这些路径，未覆盖、清理或评判这些外部变更；独立执行不带基线的拼图交付检查仍通过。差异包含demo的core/packing-view/controller/linked-hint/packing-guidance及对应测试、dist派生文件，以及packing的README、planning、production、runtime文档。

最终看图记录与具体PNG哈希见[执行者自检记录](design-atlas/visual-review.json)；自动导出报告的manualVisualReview=false只表示导出器不执行人工审美判断，不代表用户认可。
