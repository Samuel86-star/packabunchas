# 拼合星图 · 界面与状态速查

> **早期网页／独立试玩资料。** 本页保留旧 22 题、三级入口、弹窗及商业事务的设计与验证背景；当前原生客户端为 J01–J30，纯净原位覆图、纯视觉提示→主动显示一步及暂停商业阶梯以[现行玩法说明](../README.md)和[交互契约](interaction-contract.md)为准。本页旧图及浏览器结果不构成本轮 Godot 验收。

[策划索引](README.md) · [产品 PRD](PRD.md) · [交互契约](interaction-contract.md) · [生成器](../../../../../demo/tools/star-chart-puzzle-planning/README.md) · [manifest](lowfi-manifest.json)

本页把界面语义映射到专项文档、图稿和真实状态。`j04-*` 等 ID 来自 `design-data.mjs`；`commercial-*`、`completion-*` 和 `session-*` 来自 `design-transactions.mjs` 的事务场景。图稿是静态目标，不能据此宣称运行、宿主或真人验收。

## 现行候选区状态（Godot 已接入）

| 条件 | 纸面右上 | 候选下方浅纸常驻提示 |
| --- | --- | --- |
| 全部放得下 | 空白，无页点露边 | 剩余整组水平居中，每片实际上下外缘对齐整块纸面垂直中线、片尺不变；「- 拖拼片入图框 -」。 |
| 多页首页／中页／末页 | 从首屏起始终显示只读圆点，当前页实心深色，其余点清晰；整颗避开框、铜边、铆钉、铭牌和拼片 | 「- 拖拼片入图框，横滑翻页 -」；首末端只露真实邻件。 |
| 选中、旋转或短时纠错 | 页点保持原位 | 常驻操作提示不隐藏、不被覆盖；拼片实形中线保持在整块纸面的中线，随片旋钮在选中片正上方固定且不画引线，连续点击不跳位、拖起收起，纠错使用顶部目标签反馈行。 |

[双尺寸专项图与证据边界](godot-board-draft/README.md) · [选片与上置旋钮](piece-controls/piece-controls.md#现行-godot-操作) · [四站共用规则](../../../shared/gameplay-ui-master/candidate-trays.md) · [原生候选区验收](../../../../review/gameplay/star-chart-puzzle/godot/candidate-tray.md)。实际输入已覆盖点旋钮／点已选片交替连转和拖起收钮；实体微信仍待验。下面状态 ID 与图稿属于早期网页设计，不能覆盖本节已采纳规则。

## 1. 主界面与输入

| 界面语义 | 状态 ID／图稿 | 必须可见 | 恢复与边界 |
| --- | --- | --- | --- |
| 三尺寸开局 | `j04-initial` · [母版](board-states/board-master-lowfi.png) | 320／390／430、6/12、三片候选、无选择、旋转和撤销禁用 | 320／390 已有浏览器对照；430 仅为规划适配。 |
| 部分完成 | `j04-placed` · [落位](board-states/board-states-lowfi.png) | 7/12、真实落位、候选压紧 | 撤销回完整快照，不只改计数。 |
| 选中与禁用 | `j04-selected`、`j07-away` · [选片](piece-controls/piece-controls-lowfi.png) | 可见选中才能旋转；离页旋转禁用 | 翻页清选择、保留朝向。 |
| 固定片 | `j04-fixed` | “已固定”短反馈 | 预置与已放片不可拖动、不入撤销历史。 |
| 中性预览 | `j04-valid`、`drag-wrong-slot`、`drag-wrong-turn` | 合法与非法同色同形 | 松手后才判正误，不能扫槽探答案。 |
| 无效释放 | `return-wrong-slot`、`return-wrong-turn`、`return-occupied`、`return-outside`、`return-equidistant` | 错槽、错向、占槽、框外、等距各有反例 | 回原页、原槽、原朝向，不改历史。 |
| 拿起占位 | `j04-lift` | 托盘原槽为中性占位，不是第二张完整图 | 拿起期间禁翻页、旋转、撤销和提示。 |
| 撤销复合快照 | `j04-undo-snapshot` | 其他片后续旋转也回退 | 一次按放只撤一步，稳定后才接下一次。 |
| 宿主中断 | `hint-interrupted` | 未提交手势取消 | 迟到释放无效；浮层关闭用新手势。 |
| 全图往返 | `reference-open`、`reference-closed` | 免费全图、原局背景 | 关闭保持页、合法选择、朝向与提示。 |

详见[局内母版与过程](board-states/board-states.md)、[选片与固定](piece-controls/piece-controls.md)。

## 2. 高容量与横滑

| 界面语义 | 状态 ID／图稿 | 必须可见 | 恢复与边界 |
| --- | --- | --- | --- |
| 高容量开局 | `j21-initial` · [容量](board-states/capacity-lowfi.png) | 0/20、三片／页、实际初向；两档覆盖第 1／2／7 页 | 三尺寸只改布局，不改片序。 |
| 末页两片与一片 | `j21-last`、`j21-place19` | 固定槽中心，末页不扩张 | 空槽不是进行中的空托盘。 |
| 压紧补位 | `j21-place20` | 2/20、6/6 | 不出现空页。 |
| 撤销回末页 | `j21-undo20` | 1/20、7/7、恢复选择和朝向 | 撤销仅成功落位。 |

详见[高容量与横滑](board-states/board-states.md#j21-高容量与横滑)。

## 3. 首教与通用说明

| 界面语义 | 状态 ID／图稿 | 必须可见 | 恢复与边界 |
| --- | --- | --- | --- |
| 看画再拼 | `teaching-j01` · [首教](onboarding/onboarding-lowfi.png) | 全图观察与首次拖放 | 收起、跳过均可继续。 |
| 平边与角 | `teaching-j03` | 平边、相邻平边和图像关系 | 不代替玩家选片。 |
| 选中再转 | `teaching-j07` | 270°→0°、操作对象明确 | 已放后固定。 |
| 首教回看 | `teaching-menu`、`teaching-rules`、`teaching-review` | 菜单与已遇教学 | 不改原局、历史或辅助。 |
| 五步说明 | `guide-1-reference`～`guide-5-hint` · [说明](session-menu/session-menu.md#五步玩法说明) | 看全图／选片翻页／旋转／拖放撤销／提示。横滑翻页，只读页点与 1/5～5/5 同排同步。 | 任一步关闭均回到原局。 |

详见[首教与回看](onboarding/onboarding.md)、[五步说明](session-menu/session-menu.md#五步玩法说明)及[五步说明低保真](session-menu/gameplay-guide-lowfi.png)。

## 4. 提示会话

| 界面语义 | 状态 ID／图稿 | 必须可见 | 恢复与边界 |
| --- | --- | --- | --- |
| 观察 | `j04-hint-observe` · [提示](hint-drawer/hint-drawer-lowfi.png) | 短观察句，无精确槽或答案朝向 | 免费。 |
| 关系 | `j04-hint-relation` | 两条可见依据的关系 | 免费，不自动翻页或落位。 |
| 同页待揭示 | `j04-hint-pending` | “显示一步”，尚未选答案 | 不计辅助或次数。 |
| 异页待定位 | `hint-locate` | 目标页，但无答案 | 浏览不商业化。 |
| 普通到页 | `hint-arrived` | 已到页、未自动选中 | 仍须主动揭示。 |
| 主动揭示 | `j04-hint-revealed`、`hint-revealed` | 真实片、0° 小样、唯一槽和剩余次数 | 实际可读才记辅助和计次。 |
| 连续转向 | `hint-turn-3` → `hint-turn-2` → `hint-turn-1` → `hint-turn-0` | 3→2→1→0，同一目标与槽 | 同目标合法旋转保留答案；`rotate-revealed` 登记别名，不新增计次。 |
| 收起与回看 | `hint-collapsed`、`hint-reopened` | 层级保留、同条免费回看 | 不新增商业次数。 |
| 离页与返回 | `hint-away`、`hint-return` | 离开暂藏，回页恢复轻标记 | 旋转须重新点片。 |
| 隐藏期 | 保存失败或重试中的揭示请求 | 不选中目标片、无小样、槽位或标记 | 不记辅助；恢复后须重新揭示。 |
| 数据失效 | `hint-invalid` | 免费参考与降级说明 | 不推测答案、不商业化。 |

详见[提示纸签](hint-drawer/hint-drawer.md)。

## 5. 具体一步权益

[商业化完整分镜](hint-drawer/hint-monetization-lowfi.png)

| 场景 ID | 权益语义 | 不得发生 |
| --- | --- | --- |
| `commercial-free` | 每关首次具体一步免费 | 浏览时提前计次。 |
| `commercial-share` | 第二次分享；分享卡无答案 | 包含目标片、槽位或朝向。 |
| `commercial-ad` | 第三次起激励广告 | 在基础通关前后自动插入。 |
| `commercial-pending` | 奖励完成、答案未展示，权益待领取 | 把奖励当成已展示。 |
| `commercial-reissued` | 中断后补发，不重复计次 | 再次要求分享或广告。 |
| `commercial-cancelled` | 取消／失败不扣次 | 伪造分享或广告成功。 |
| `commercial-host-unavailable` | 宿主不可用时继续免费观察与关系 | 宣称宿主资格或验收已确认。 |
| `commercial-review` | 同盘同条免费回看，撤销回旧盘仍免费 | 重玩刷新阶梯。 |
| `commercial-changed-review` | 奖励后改盘免费复核有效一步 | 指向其他目标。 |
| `commercial-no-valid` | 无有效一步 | 发起分享或广告。 |

## 6. 完成、菜单与恢复

| 界面语义 | 状态／场景 ID／图稿 | 必须可见 | 恢复与边界 |
| --- | --- | --- | --- |
| 最后一片 | `complete-before`、`complete-valid` · [完成](completion/completion-lowfi.png) | 11/12、中性预览 | 未提交不算完成。 |
| 全就位与空托盘 | `complete-reveal` | 12/12、完整画、候选退场，短演出可跳过 | 非完成态不得伪造空托盘。 |
| 保存确认中 | `completion-pending` | 完整画下方暖纸回执及「离开」 | 不提前宣称保存或解锁。 |
| 回执未知 | `completion-unknown` | 结果待确认，仍有出口 | 不断言成功或确定丢失。 |
| 明确保存失败 | `completion-failed` | 独立试玩提供「离开」；正式产品目标保留重试 | 完整画保留，不强制阻断。 |
| 已确认／迟到回执 | `completion-confirmed`、`completion-late` | 「成果已确认／第一张航图 · 已拼合 12/12」，独立「返回航线」 | 同一完成身份只登记一次。 |
| 未知态离开 | `completion-exit-unknown` | 直接回试玩航线 | 最近确认的 11/12 或本关开局是恢复点，正式产品目标需向玩家说明。 |
| 菜单 | `system-menu` · [菜单与恢复](session-menu/session-menu-lowfi.png) | 即时设置／玩法说明／重玩本关／继续游戏 | 单层浮层，关闭不透传。 |
| 直接重开 | `session-restarted` | 6/12 开局，顶部提示，撤销亮起 | 内存盘面立即切换。 |
| 撤销重玩 | `session-restart-undone` | 原局 7/12，原页与合法选择 | 恢复朝向及原落位历史，消费该次重玩记录。 |
| 新局写失败 | `session-restart-failed` | 顶部「保存失败／新局仍可继续」「重试」，仅有重玩记录时显示「回旧局」 | 一次撤销回内存旧局，「回旧局」读取最近确认快照。 |
| 回旧局 | `session-restored-old` | 恢复最近确认旧局 | 旧回执不覆盖新尝试。 |
| 无感续局 | `system-resumed` | 直接恢复最近确认局面 | 清掉短反馈及弹层。 |
| 主动离开 | `session-leave` | 独立试玩直接返回试玩航线 | 正式产品目标仍保留恢复点说明。 |
| 坏档恢复 | `session-corrupt` | 原始字节保留、独立新尝试 | 不宣称覆盖修复，可重玩或离开。 |

详见[完成与出口](completion/completion.md)、[菜单、离开与续局](session-menu/session-menu.md)。

## 7. 证据索引

- [低保真 manifest](lowfi-manifest.json)：每帧 `stateId + stateActions` 与 `transactionActions`、视口、源图哈希、区域、触区动作和输出哈希，可独立重放。
- [生成器说明](../../../../../demo/tools/star-chart-puzzle-planning/README.md)：临时评审、正式发布、字体、输出保护和失败拒绝。
- [后续走查](../../../../review/gameplay/star-chart-puzzle/game-design/walkthrough-checklist.md)：真实输入、设备、宿主和真人结果，静态图不替代这些记录。
