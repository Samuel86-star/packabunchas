# 船舱拼装 · 起飞后自动衔接下一关 · 本轮改动评审

- 日期：2026-12-04
- 状态：**已复核并收口（未提交）**。第 1–9 节保留首轮独立评审原文，第 10 节记录复核决策、落地改动与轻量验证结果。
- 仓库：`/Users/maerun/Projects/maerun-games/packabunchas`
- 基线提交：`d7a53219cc880cba3ce3c6daba33bedd40d48233`（`refactor(godot): consolidate external sources into godot and art`）
- 引擎：Godot `4.7.2.stable.official.ed1daf0bf`
- 行号：全部以 2026-12-04 工作区磁盘文件为准。本轮改动**未提交**；工作区同时含有更早的未提交改动，`git diff` 对照 HEAD 会混入这些更早改动，复核时请按第 2 节列出的函数和行号定位。

## 1. 评审范围

本轮目标：船舱拼装满载并落盘确认后立即播放起飞；起飞自然播完、点击「跳过起飞」、或减少动态效果的短静泊淡出结束后，直接进入同站下一关（含跨章与重玩），P30 返回航线；不再停留在静态机库「全员就位 + 继续第X关」结果页。同时要求：不闪回旧机库、不连点跳关、写盘失败可重试并自动衔接、冷恢复保留兜底出口、顶部返回与宿主返回直达航线。

不在本轮范围：更早的未提交改动（`godot/app/boot.gd`、`godot/scenes/packing/packing_board.gd` 相对 HEAD 的大额差异）、微信 Chromium 与实体设备验证。

## 2. 本轮改动内容

### 2.1 行为变化

| 场景 | 变更前 | 变更后 |
| --- | --- | --- |
| 起飞自然播完 | `cancel_takeoff()` 回到静态结果页 | 直接进入下一关；P30 返回航线 |
| 起飞中点「跳过起飞」 | 回到静态结果页 | 直接进入下一关；P30 返回航线 |
| 减动效短静泊淡出结束 | 静态结果页 | 直接进入下一关；P30 返回航线 |
| 起飞中顶部返回／宿主返回 | 直达航线 | 直达航线（不变），并保持离场终帧直到隐藏 |
| 写盘失败 | 满载盘面 + 「重试保存／返回航线」 | 不变；重试成功后起飞并自动衔接 |
| 冷恢复／异常打开满载且未起飞 | 静态结果页 + 「继续第X关／返回航线」 | 不变 |

### 2.2 代码

`godot/scenes/packing/packing_board.gd`

- `:91` 新增 `var _completion_handoff := false`。
- `:244-250` `request_back()`：新增 `_completion_handoff` 守卫；起飞中先 `_hold_takeoff_for_handoff()` 再发 `back_requested`。
- `:260-275` `_completion_action()`：起飞中转 `_finish_takeoff()`；未落盘发 `back_requested` 且不锁；兜底分支（`:270-275`）置闩后发 `continue_requested` 或 `back_requested`。
- `:278-289` `_finish_takeoff()`：守卫 `_taking_off` 与 `_completion_handoff`；异常态回 `cancel_takeoff()`；正常态保持终帧后发 `continue_requested`（`next_level() > 0`）或 `back_requested`。
- `:292-301` 新增 `_hold_takeoff_for_handoff()`：置闩、在 `stop()` 前读取 `current_animation_length`、停止动画与音轨、把 `takeoff_time` 设为终值并刷新底栏。
- `:514` `set_active()` 恢复播放增加 `not _completion_handoff` 条件。
- `:539` `set_reduced_motion()` 重播起飞增加 `not _completion_handoff` 条件。
- `:607` `cancel_takeoff()` 复位 `_completion_handoff`。

`godot/app/boot.gd`

- `:91` 新增 `var _packing_continuing := false`。
- `:1106-1122` `_continue_packing_level()` 重写：去掉 `_packing_board._taking_off` 拦截；保留其余守卫；`next == 0` 走 `_return_to_packing_route()`；`_update_packing_progress()` 后置 `_packing_continuing = true`，微信走 `await _wechat_continue_packing_level(next)`，原生走 `_show_packing_board(next, next in _packing_cleared, true)`，结束置回 `false`。
- `_wechat_continue_packing_level()`（`:1125-1136`）本轮未改，但现在是自动衔接的主路径。

### 2.3 测试

- `godot/tests/packing_motion_test.gd`：`_verify_stage_board`（`:461` 起）改为断言一次动作直达（`:584`）、终帧保持（`:586`）、冷恢复兜底（`:597`）；新增 `_verify_takeoff_back`（`:607-622`）；`_verify_save_retry` 增加「重试成功后播完只续关一次」（`:661`）；`_verify_click_audio` 改为断言自动交接静默（`:779-781`）。
- `godot/tests/packing_menu_test.gd`：P01 跳过直达 P02（`:196`）、重玩减动效直达 P02（`:214`）、`_verify_completion_boundaries` 扩为 `6 / 12 / 29 / 30`（`:227`）并断言自然结束直达（`:251`、`:260`）；退出前新增 0.15 秒音频排空等待。
- `godot/tests/next_level_boot_test.gd`（未跟踪新文件）：船舱分支改为起飞后 `advance` 再断言直达（`:93`、`:109`、`:136-137`）。
- `godot/export/wechat/tests/qa_flow.gd`（未跟踪）：等待自动续关，不再第二次点击 `Return`（`:400-405`）。
- `godot/export/wechat/tests/packing_perf_flow.gd`、 `long_flow.gd`（未跟踪）：改为起飞中直接 `request_back()`，保留返航采样（`:59`、`:62`）。

### 2.4 文档

`docs/game-design/shared/gameplay-ui-master/README.md:21`、`docs/game-design/gameplay/packing/README.md:5,36,55`、`docs/game-design/gameplay/packing/planning/completion/completion.md`（满载后的输入和反馈、满载记录与成果防重复、满载离开、成果交接与恢复引言）、`docs/game-design/gameplay/packing/planning/PRD.md:14,24,109`、`docs/game-design/gameplay/packing/planning/art-motion.md:29`、`docs/game-design/route/packing-12-to-13.md`（整篇重写）、`docs/game-design/route/README.md:25`、`art/motion/packing/tiered-takeoff.md:17-18,40-41,65,73`、`art/motion/packing/p01-boarding.md:36-39`。

## 3. 评审方法

1. 四个互相独立的只读审查方向，各自只拿到改动范围与变更前行为，不拿到结论：
   - 约定合规（全局 `~/.claude/CLAUDE.md`、`~/.codex/instructions/visual-fidelity.md`、仓库 `CLAUDE.md` 与 `AGENTS.md`）；
   - 缺陷扫描（改动函数、调用方、信号连接、测试是否可能空转）；
   - 历史回归（`git log` / `git blame`，以及已退役网页/微信原型的完成结算契约）；
   - 注释与文档一致性。
2. 每条候选由评审者逐条读磁盘原文复核，再按下列规则打分：
   - 0：确定为误报或先前已存在的问题；
   - 25：可能是问题，但未能证实，或属于未被约定明确要求的风格项；
   - 50：已证实，但影响小或不易触发；
   - 75：已证实，且很可能在实践中发生，或约定明确点名；
   - 100：已证实，且会频繁发生。
3. 阈值：只把 ≥ 80 的条目列为确认问题；50–79 列为观察项；< 50 记录在第 7 节供复核者挑战。
4. 评审阶段**未运行** Godot、构建或测试。下文引用的测试结果来自本轮实现阶段的实际运行，见第 8 节。

## 4. 确认问题（评分 ≥ 80）

### R-01 · `docs/game-design/route/route-flow.md:16` 仍写旧去向

- 原文：`| 在船舱局内退出或满载后返回 | 回原选关图。首通写盘成功后更新泊位、轨道与已开放下一关。P06 首通解锁 P07，P30 使用章末起飞且回到末关。重玩保留主线。 |`
- 问题：本轮之后，「满载后回原选关图」只对 P30 和起飞中主动返回成立；P01–P29 自然结束或跳过后直接进入下一关，不再显示选关图。`docs/game-design/` 内因此同时存在互斥的现行说明（本轮已改 `docs/game-design/route/README.md:25` 为自动衔接）。
- 依据：`AGENTS.md:67`「每次修改界面、玩法、系统规则、关卡章节或导航流程，交付前同步更新该目录对应说明」。
- 复核方法：`sed -n '14,18p' docs/game-design/route/route-flow.md`，对照 `docs/game-design/route/README.md:25` 与 `godot/app/boot.gd:1106-1122`。
- 建议处理：把该行拆成「起飞中顶部／宿主返回」与「满载自动衔接」两种情形。
- 评分：85。提出方向：约定合规。

### R-02 · `art/motion/route/packing/README.md` 的「Godot 返航庆祝」未同步

- 原文：`:60`「合法满载时记录本次返航类型，显示选关页后消费一次。」；`:55`「十个显式 `grand` 关首通叠加星芒、慢飘余烬和额外泊位回响。P60 在本关收尾。」
- 问题：`_update_packing_progress()` 在完成时设置 `_packing_return`（`godot/app/boot.gd:1192-1193`），但自动衔接走 `_show_packing_board()`，其首行 `_packing_return = PackingReturn.NONE`（`godot/app/boot.gd:1035`）把该状态清零；`celebrate_return()` 只在两条返回航线路径调用（`godot/app/boot.gd:1152`、`:1182`）。结果是 P01–P29 的首通返航庆祝（含章末 1.80 秒庆祝）在自然结束与跳过路径上不再播放，只有起飞中主动返回和 P30 会播。这是「直接衔接下一关」的必然结果，但航线侧动效规格仍把它写成标准结果。
- 附带：`:55` 的「十个 `grand` 关」「P60」在现行 30 关题库中不存在（见 O-03），属先前已存在的不准确。
- 依据：`AGENTS.md:67`（同步对应说明）、`AGENTS.md:13-14`（同步移除已失效的清单条目）。
- 复核方法：读 `godot/app/boot.gd:1034-1035`、`:1139-1182`、`:1182-1195`；读 `art/motion/route/packing/README.md:48-60`。
- 建议处理：在该节写明返航庆祝现在只在起飞中主动返回与 P30 触发；同时确认产品是否接受首通庆祝不再出现。
- 评分：80。提出方向：历史回归。

### R-03 · `art/concepts/route/packing/departure/README.md:3` 链接文字失效

- 原文：「实际操作见[Godot 第 12 关返航与第 13 关出发](../../../../../docs/game-design/route/packing-12-to-13.md)。」
- 问题：目标文档本轮已整篇重写为「第 12 关起飞与第 13 关自动衔接」，正文明确「不停留在静态成果页，也不要求返回航线后再次点击」。链接文字本身陈述的正是被删除的旧行为。
- 依据：`AGENTS.md:14`「同步移除已失效的清单条目、文档链接和过时设计图」。
- 复核方法：`sed -n '1,5p' art/concepts/route/packing/departure/README.md`，对照 `docs/game-design/route/packing-12-to-13.md:1-3`。
- 建议处理：改链接文字。
- 评分：80。提出方向：约定合规。

## 5. 观察项（评分 50–79，未达确认阈值）

### O-01 · `_completion_handoff` 是单向闩，宿主拒绝时无释放路径（评分 55）

- 位置：`godot/scenes/packing/packing_board.gd:245`、`:261`、`:279`、`:293-295`；唯一复位在 `cancel_takeoff()`（`:607`），其调用方为 `begin()`、`restart()` 与两条宿主返回路径。
- 现象：闩置位后顶部返回、底部按钮与 `_finish_takeoff()` 全部提前返回。若宿主 `_continue_packing_level()`（`godot/app/boot.gd:1107-1111`）或 `_wechat_return_to_packing_route()`（`:1155-1157`）因守卫提前返回，请求被静默丢弃，盘面停在终帧且两个出口失效。
- 现状判断：宿主守卫与盘面 `_active` 同源（`_sync_home_activity()`），当前未找到可实际触发的输入序列；微信路径上 `_wechat_packing_route_active(route_id, true)` 与 `_packing_attempt == source` 的失败条件同样未找到可达路径。属潜在健壮性缺口，非已证实缺陷。
- 复核建议：尝试构造宿主拒绝路径；或评估增加宿主确认／超时复位。
- 提出方向：缺陷扫描、历史回归、注释一致性（三方独立指出）。

### O-02 · 兜底「继续第X关／返回航线」在正式流程中不可达，`completion.md:30` 表述不准确（评分 60）

- 代码：`godot/scenes/packing/packing_board.gd:270-275` 仅在「满载 + 已落盘 + 未起飞」时可达。`_start_takeoff()` 与最后一次落位同帧执行；写盘失败时 `persisted_clear` 为假；重新打开已通关关卡时宿主执行 `_packing_attempt.restart()`（`godot/app/boot.gd:1074-1077`），盘面不满载。
- 文档：`docs/game-design/gameplay/packing/planning/completion/completion.md:30` 写「若已记录满载但起飞或衔接中断，则通过上述兜底出口继续或返航」。实际冷恢复路径是航线显示该关已通关、进入后作为重玩。
- 判断：兜底分支本身是用户明确要求的边界，代码与单测（`godot/tests/packing_motion_test.gd:594-600`）存在；问题只在文档对触发条件的描述。
- 提出方向：注释一致性。

### O-03 · `art/motion/packing/tiered-takeoff.md:20-26` 的 `grand` 名单与现行配置不符（评分 70）

- 原文：`:20`「首版 `grand` 名单（显式配置，共 10 关，严格间隔 5–6 关）」，列出 P12、P18、P24、P30、P35、P40、P45、P50、P55、P60。
- 现行：`godot/tools/packing_takeoff_tiers.json` 为 `6 / 12 / 18 / 24 / 30`；`godot/assets/packing-route/catalog.tres` 同样只有这 5 关 `takeoff_tier: "grand"`。
- 关系：本轮新写的 `:41`「章末关进入下一章首关，P30 返回航线」与该名单冲突（名单中 P30 不是末关）。名单本身先前已存在，本轮未改。
- 复核方法：`cat godot/tools/packing_takeoff_tiers.json`；`sed -n '20,26p' art/motion/packing/tiered-takeoff.md`。
- 提出方向：约定合规、历史回归、注释一致性。

### O-04 · `docs/review/ui-click-audio.md:20` 记录已过期（评分 65）

- 原文：`| 6 船舱拼装 | 左上返回、设置、成果返回航线、手动跳过起飞 | 无 | 补通用。自然起飞结束自动返航静默。 |`
- 问题：「成果返回航线」指本轮删除的静态结果页；「自然起飞结束自动返航」现在只对 P30 成立。该文件未跟踪，可能属于更早一轮。
- 提出方向：注释一致性。

### O-05 · `docs/game-design/route/map-layout.md:13`「首通返航通知只消费一次」（评分 60）

- 自动衔接后，P01–P29 在正常完成路径上没有返航通知可消费，只有主动返回和 P30 有。措辞不矛盾，但已不反映主路径。
- 提出方向：历史回归。

### O-06 · 交接保持期切换减动效会重绘旧机库（评分 50）

- 位置：`godot/scenes/packing/packing_board.gd:539` 在闩置位时跳过 `_play_takeoff()`，但 `:535` 仍翻转 `_reduced`；`_draw()` 的 `_taking_off and not _reduced` 分支随之走回静态绘制，在 0.73 遮罩下画出停泊的飞船。
- 现状判断：闩保持期在原生路径是同帧完成，在微信路径被过渡遮罩覆盖；实际可见的闪回窗口未证实。
- 提出方向：缺陷扫描。

### O-07 · 仓库内未留本轮轻量验证记录（评分 50）

- `AGENTS.md:68` 要求仓库保留轻量验证范围、结果、真实版本依据与未解决问题。本轮验证结果只写在交付说明中，未落仓库；`docs/review/gameplay/packing/runtime/verification.json` 仍是已退役浏览器构建的记录。
- 提出方向：约定合规。

## 6. 已核对且未发现问题

- 信号单次发射：`_hold_takeoff_for_handoff()` 先置闩再发信号；`AnimationPlayer.stop()` 不触发 `animation_finished`；自然结束、跳过、顶部返回三者互斥。
- 终帧保持：`current_animation_length` 在 `stop()` 之前读取（`:296-297`），`takeoff_time` 终值在 `begin()` 的 `cancel_takeoff()` 或宿主隐藏前不会被归零。
- `_packing_continuing` 在 `:1117` 置位、`:1122` 复位，中间无提前返回。
- P30：`next_level()` 返回 0 时发 `back_requested`，不构造 P31。
- 减动效：`reduced` / `reduced_grand` 片段结束时走同一 `_finish_takeoff()`。
- 保存重试：沿用同一 `completion_id`，成功后起飞并自动衔接。
- 重玩：自动进入已通关的下一关时走 `replay=true` 与 `restart()`，不产生第二张收据。
- 切关期间选关页保持隐藏；`cancel_takeoff()` 仍在两条宿主返回路径的隐藏／释放之前调用。
- 资源：本轮未增删或替换任何资源，`sync_assets.mjs` 不适用。
- 约定：底部出口、动静分离、提交边界、产品宪章一致性未发现违反。

## 7. 已丢弃候选（评分 < 50）

| 候选 | 评分 | 丢弃理由 |
| --- | --- | --- |
| `art/motion/packing/tiered-takeoff.md:64`「进入同一返航结算」与 `:65` 冲突 | 35 | 按「顶部返回与宿主返回彼此同一结算」理解仍成立；该行本轮未改。 |
| `art/motion/packing/tiered-takeoff.md:7` 链接旧构建验收记录 | 40 | 先前已存在；`docs/game-design/gameplay/packing/README.md:63` 已声明该记录对应旧构建。 |
| `art/motion/packing/tiered-takeoff.md:73` 未列 `next_level_boot_test.gd` | 45 | 该入口已在 `godot/README.md:59` 登记；三项清单为本轮之前的原文。 |
| `docs/game-design/shared/systems.md:98`「普通关约 2.4 秒后返回航线」 | 35 | 段落整体描述已退役网页／微信音频流程，本轮之前已与 Godot 不符。 |
| `godot/app/boot.gd` 移除 `_packing_attempt.cleared = true` | 25 | 属更早的未提交改动，不在本轮范围。 |
| 宿主级「重复点击」断言空转（`packing_menu_test.gd:254`、`next_level_boot_test.gd:113`） | 25 | 断言在进入下一关后触发，此时 `Return` 不可见，按钮包装层提前返回；该写法本轮之前已存在。 |
| 后台暂停／续播与起飞不改写存档的断言缺失 | 30 | `packing_motion_test.gd` 在更早未提交轮次已大幅重写，无法归因本轮。 |
| `_packing_continuing` 只在宿主侧防重入 | 30 | 盘面闩已阻止二次发射；属加固建议。 |
| `_continue_packing_level()` 中 `next == 0` 分支不可达 | 30 | 盘面只在 `next_level() > 0` 时发 `continue_requested`；无害。 |

## 8. 独立复核指引

### 8.1 定位本轮改动

- `git diff` 对照 HEAD 会混入更早未提交改动；未跟踪文件（`godot/tests/next_level_boot_test.gd`、`godot/export/wechat/tests/qa_flow.gd`、`packing_perf_flow.gd`、`long_flow.gd`、`docs/review/ui-click-audio.md`）不会出现在 `git diff` 中。
- 按第 2 节的函数名与行号直接读磁盘文件最可靠。

### 8.2 建议复核命令（只读）

```sh
sed -n '240,302p' godot/scenes/packing/packing_board.gd
sed -n '505,545p' godot/scenes/packing/packing_board.gd
sed -n '600,615p' godot/scenes/packing/packing_board.gd
sed -n '1034,1036p;1070,1080p;1104,1137p;1139,1195p' godot/app/boot.gd
sed -n '14,18p' docs/game-design/route/route-flow.md
sed -n '48,60p' art/motion/route/packing/README.md
sed -n '1,5p' art/concepts/route/packing/departure/README.md
cat godot/tools/packing_takeoff_tiers.json
sed -n '20,26p' art/motion/packing/tiered-takeoff.md
sed -n '26,32p' docs/game-design/gameplay/packing/planning/completion/completion.md
```

### 8.3 实现阶段的实际运行结果（评审未重跑）

```sh
GODOT_BIN=/Applications/Godot.app/Contents/MacOS/Godot
"$GODOT_BIN" --headless --path godot --import
"$GODOT_BIN" --headless --path godot --script res://tests/packing_motion_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/packing_menu_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/next_level_boot_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/packing_route_test.gd
"$GODOT_BIN" --headless --path godot --script res://tests/ch1_durability_test.gd
```

- 五项均 `exit=0`、输出 `PASS`，无 `SCRIPT ERROR`、无 `ERROR`、无失败断言。
- 四项宿主测试退出时各有 5 个 `RefCounted` 实例泄漏警告，未影响断言。
- 另运行采图并实际查看 320／390 两档：`packing_motion_test.gd -- /tmp/packing-auto-handoff-motion`、`packing_menu_test.gd -- /tmp/packing-auto-handoff-menu`（临时目录，未入库）。P01／P08 终帧为空机库，P30 终帧为星海，P06／P12 为减动效淡出态；自动衔接后分别显示 P02、P07、P13。
- `git diff --check` 通过。

### 8.4 复核时的注意事项

- 不要提交、覆盖或删除工作区中既有的未提交文件（`AGENTS.md:48`）。
- 本轮没有任何代码缺陷达到 80 分；如果复核者认为 O-01 可达，请给出具体输入序列。
- R-02 涉及产品判断：首通返航庆祝不再出现是否是预期结果，需要制作人确认，不是纯文档问题。

## 9. 未验证边界

- 微信 Chromium 宿主与实体设备均未运行。三份微信流程脚本（`qa_flow.gd`、`packing_perf_flow.gd`、`long_flow.gd`）只做了源码同步。
- `_wechat_continue_packing_level()` 的自动衔接路径未在真实宿主中执行；原生路径由 `packing_menu_test.gd` 与 `next_level_boot_test.gd` 覆盖。
- 交接终帧与自动衔接画面只查看了 320×568 与 390×844 两档；430×932 由 `packing_motion_test.gd` 采出到临时目录，但未查看。

## 10. 复核与收口记录（2026-12-04）

### 10.1 复核结论与产品决策

- **R-01 / R-03**：确认成立，统一为现行自动衔接行为与目标文档。
- **R-02（产品确认）**：
  - 航线返航庆祝（1.15s / 1.80s / 0.40s）确认改为仅在「起飞中顶部／宿主主动返回」与「P30 起飞结束／跳过」触发，同步文档。
  - 连带行为确认：经自动衔接进入下一关后（含主线推进与重玩自动衔接），后续在新关点左上／宿主返回且未触发返航庆祝时，航线自动聚焦**主线当前关**（30 关全通时由 `focus_current()` 聚焦末关 P30）；未经过自动衔接直接返回时保持航线原卷动位置。
- **O-01 / O-06**：独立复核确认在现行宿主挂起同步（`_sync_home_activity()`）与微信 `cancellable = false` 过渡遮罩下均不可达，维持不改。
- **O-02～O-05 + 补充项**：均确认成立并一并完成文档同步；**O-07** 由本节轻量验证记录收口。

### 10.2 收口改动清单

- **代码（`godot/app/boot.gd`）**：
  - `:92` 新增 `var _packing_auto_advanced := false`；`:993` `_close_packing()` 复位；`:1101` `_show_packing_board()` 在 `_packing_board.show()` 前置 `_packing_auto_advanced = continuing`。
  - `:1150-1151`、`:1158-1159` `_return_to_packing_route()` 与 `:1174-1175`、`:1186-1187` `_wechat_return_to_packing_route()` 读取并清零该标记；当 `completed == PackingReturn.NONE and auto_advanced` 时调用 `_packing_route.focus_current()`（微信端置于 `_packing_route.show()` 之后、`_wechat_finish_travel()` 淡出之前）。
- **测试（`godot/tests/packing_menu_test.gd`）**：
  - `:106-107` 新增 `_focus_offset()`；`:205-207` 重玩前显式 `focus_level(1)`；`:266`、`:272-299` 新增 `_verify_return_focus()`，在主线 P07 处覆盖「主线 P06→P07 自动续关后返回聚焦 P07」「重玩 P01→P02 自动续关后返回聚焦主线 P07」「未自动续关离开 P01 重玩保持原卷动位置」三项断言（避开 320/390 下 P01/P02 共享 `_max_offset` 的恒真边界），并完成红绿验证。
- **文档（8 处）**：
  - `docs/game-design/route/route-flow.md:16-17`（R-01）
  - `art/concepts/route/packing/departure/README.md:3`（R-03）
  - `art/motion/route/packing/README.md:55,60`（R-02 及 5 关 `grand` 同步）
  - `docs/game-design/gameplay/packing/planning/completion/completion.md:30`（O-02）
  - `art/motion/packing/tiered-takeoff.md:3,20-26`（O-03，5 关 `grand` 同步）
  - `docs/review/ui-click-audio.md:20`（O-04）
  - `docs/game-design/route/map-layout.md:13`（O-05）
  - `art/motion/packing/p01-boarding.md:9`（同步旧表 `full` 行至现行 P01 3/3 自动起飞与续关）

### 10.3 收口验证结果与剩余边界

- **版本依据**：基线 HEAD `d7a53219cc880cba3ce3c6daba33bedd40d48233` 之上的当前工作区（未提交），Godot `4.7.2.stable.official.ed1daf0bf`。
- **实跑结果**：五项无头回归（`packing_motion_test.gd`、`packing_menu_test.gd`、`next_level_boot_test.gd`、`packing_route_test.gd`、`ch1_durability_test.gd`）均 `exit=0`、`PASS`，无 `SCRIPT ERROR`、无失败断言；`git diff --check` 通过。收口后另由复核者独立重跑 `packing_menu_test.gd`（`PASS`）与 `git diff --check`（通过）。四项宿主测试退出仍有既有的 5 个 `RefCounted` 泄漏警告。
- **剩余未验证边界**：微信 Chromium 与实体设备未实跑（`_wechat_continue_packing_level()`、`_wechat_return_to_packing_route()` 淡出前聚焦及三份微信流程脚本留待下次微信出包顺手验证）；430×932 采图与聚焦视觉未单独看图。
- **保留不修的轻微项**：`art/motion/packing/tiered-takeoff.md:72` 旧示例 `P40`、`godot/tests/packing_menu_test.gd:266` 对非协程函数写的 `await`、O-01/O-06。
