# 拼合星图 · 界面与状态速查

[策划索引](README.md) · [产品 PRD](PRD.md) · [交互契约](interaction-contract.md) · [生成器](../../../../../demo/tools/star-chart-puzzle-planning/README.md) · [manifest](lowfi-manifest.json)

本页把界面语义映射到专项文档、图稿和真实状态。`j04-*` 等 ID 来自 `design-data.mjs`；`commercial-*`、`completion-*` 和 `session-*` 来自 `design-transactions.mjs` 的事务场景。图稿是静态目标，不能据此宣称运行、宿主或真人验收。

## 1. 主界面与输入

| 界面语义 | 状态 ID／图稿 | 必须可见 | 恢复与边界 |
| --- | --- | --- | --- |
| 三尺寸开局 | `j04-initial` · [母版](board-states/board-master-lowfi.png) | 320／390／430、6/12、三片候选、无选择、旋转和撤销禁用 | 只验证静态锚点，安全区与触控待实测。 |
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

## 2. 高容量与索引

| 界面语义 | 状态 ID／图稿 | 必须可见 | 恢复与边界 |
| --- | --- | --- | --- |
| 高容量开局 | `j21-initial` · [容量](board-states/capacity-lowfi.png) | 0/20、1/7、三片／页、实际初向 | 三尺寸只改布局，不改片序。 |
| 末页两片与一片 | `j21-last`、`j21-place19` | 固定槽中心，末页不扩张 | 空槽不是进行中的空托盘。 |
| 压紧补位 | `j21-place20` | 2/20、6/6 | 不出现空页。 |
| 撤销回末页 | `j21-undo20` | 1/20、7/7、恢复选择和朝向 | 撤销仅成功落位。 |
| 索引打开 | `j21-index-open` | 七张页卡、真实朝向缩略、当前选择 | 只读浏览，不给答案。 |
| 选当前页 | `j21-index-current` | 保留选择与朝向 | 不重复跳页。 |
| 选异页 | `j21-index-other` | 清选择、保朝向 | 不自动揭示或计辅助。 |
| 5 页阈值 | `j21-index-five` → `j21-index-four` → `j21-index-five-restored` | 出现→隐藏→撤销恢复 | 索引不自动弹出；390／430 不生成该入口。 |

详见[高容量与索引](board-states/board-states.md#j21-高容量与索引)。

## 3. 首教与通用说明

| 界面语义 | 状态 ID／图稿 | 必须可见 | 恢复与边界 |
| --- | --- | --- | --- |
| 看画再拼 | `teaching-j01` · [首教](onboarding/onboarding-lowfi.png) | 全图观察与首次拖放 | 收起、跳过均可继续。 |
| 平边与角 | `teaching-j03` | 平边、相邻平边和图像关系 | 不代替玩家选片。 |
| 选中再转 | `teaching-j07` | 270°→0°、操作对象明确 | 已放后固定。 |
| 首教回看 | `teaching-menu`、`teaching-rules`、`teaching-review` | 菜单与已遇教学 | 不改原局、历史或辅助。 |
| 五步说明 | `guide-1-reference`～`guide-5-hint` · [说明](session-menu/gameplay-guide-lowfi.png) | 看全图／选片翻页／旋转／拖放撤销／提示；页点与 1/5～5/5 同步，页点有 `guide-page` 动作和 44×44 触区 | 每页均可关闭；第一页裁切自 `reference-open`，关闭回 `reference-closed`，其余回各自原状态。 |

详见[首教与回看](onboarding/onboarding.md)、[五步说明](session-menu/session-menu.md#五步玩法说明)。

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
| 全就位与空托盘 | `complete-reveal` | 12/12、完整画、候选退场 | 非完成态不得伪造空托盘。 |
| 保存确认中 | `completion-pending` | 完整画与回执分离 | 不提前宣称保存或解锁。 |
| 回执未知 | `completion-unknown` | 结果待确认，仍有出口 | 不断言成功或确定丢失。 |
| 明确保存失败 | `completion-failed` | 可重试或离开 | 完整画保留，不强制阻断。 |
| 已确认／迟到回执 | `completion-confirmed`、`completion-late` | 同一完成身份登记一次 | 不重复解锁、收藏或交接。 |
| 未知态离开 | `completion-exit-unknown` | 最近确认的 11/12 或本关开局 | 离开可继续，重新进入按真实记录恢复。 |
| 菜单 | `system-menu` · [菜单与恢复](session-menu/session-menu-lowfi.png) | 继续／玩法／设置／重玩 | 单层浮层，关闭不透传。 |
| 重玩确认 | `system-restart` | 整关一次轻确认 | 取消保留原局。 |
| 内存新局 | `session-restarted` | 确认后立即显示初局 | 不等保存成功才切换。 |
| 新局写失败 | `session-restart-failed` | 可继续、重试或回旧局 | 新旧快照都保留。 |
| 回旧局 | `session-restored-old` | 恢复最近确认旧局 | 旧回执不覆盖新尝试。 |
| 主动离开 | `session-leave` | 最近确认进度说明 | 保存失败不制造无意义阻断。 |
| 坏档恢复 | `session-corrupt` | 原始字节保留、独立新尝试 | 不宣称覆盖修复，可重玩或离开。 |

详见[完成与出口](completion/completion.md)、[菜单、离开与续局](session-menu/session-menu.md)。

## 7. 证据索引

- [低保真 manifest](lowfi-manifest.json)：每帧 `stateId + stateActions` 与 `transactionActions`、视口、源图哈希、区域、触区动作和输出哈希，可独立重放。
- [生成器说明](../../../../../demo/tools/star-chart-puzzle-planning/README.md)：临时评审、正式发布、字体、输出保护和失败拒绝。
- [后续走查](../../../../review/gameplay/star-chart-puzzle/game-design/walkthrough-checklist.md)：真实输入、设备、宿主和真人结果，静态图不替代这些记录。
