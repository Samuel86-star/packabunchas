# 星际拼客 · Godot 优化交接

**2026-12-12 · 当前包已取得首份 iOS 微信真机日志。** 授权改造已完成本地验收。本轮只更新文档，尚未批准新修复。下一步先只读核查星图 J10 起拖峰值，避免重复全站优化。

[最新真机复测](godot-project-audit-2026-12-12.md#二十二微信真机复测-d3c13ebf4498) · [新会话提示词](#新会话提示词) · [已完成的优化与取舍](godot-project-audit-2026-12-12.md#本次会话总结) · [最后四批的原始对照](godot-project-audit-2026-12-12.md#二十一第-11k-211l11j-311e-6-批验收--2026-12-12) · [仓库协作约定](../../AGENTS.md) · [客户端验证入口](../../godot/README.md#验证)

## 接手起点

| 项目 | 交接时的状态 |
| --- | --- |
| 源码 | `main` 的 `a89b744` 加本地未提交改动。单独检出这个提交无法还原本轮。先看 `git status --short`、`git diff` 和未跟踪文件，保留现有改动。运行入口为 Godot 4.7.2、GDScript、GL Compatibility。 |
| 当前微信包 | 开发者工具导入 `godot/export/wechat/generated/project/`。预览日志应有 `preview_build.id = d3c13ebf4498`。已启用性能追踪，`quietPreview=false`、`qa=false`、`baseline=false`。保留两份开发者配置，无试玩提示额度，未上传或提审。 |
| 包体 | `godot/export/wechat/generated/measurements.json` 记录主包 458,266 B、核心包 5,224,875 B、全本地 28,877,415 B。相比上一包增加 4,001 B。已核对六份玩法分包大小及 SHA-256。生成目录由 Git 忽略，换机器后先确认文件是否存在。 |
| 最新真机证据 | `vconsole_1797077758190.log` 第 4 行为 **`d3c13ebf4498`**。约 271 秒，覆盖星图、星讯、编队、船舱。对照包为 `d189bed021b1`。两次均恢复 42 个文件，关卡和分包到达时间不同。 |

## 下一次真机体验

**优先看 J10 起拖。** 先用现有日志和代码缩小范围。若需要补样，只补相应动作。记录设备、微信版本、构建号、冷启或热启、进度、减动效设置及卡感时间。保持同一关和调试设置，区分首通与重玩。测试和采图用隔离存档，关卡不具备时注明缺口，保留真实进度。

| 优先级与场景 | 本轮已知 | 下一步与判据 |
| --- | --- | --- |
| 首要 · 星图 J10 | 第 105、108 行分别为 78 和 51 ms，回调内 77 和 50 ms。第 109 行窗口峰值与第 105 行起拖估算时间相差约 2 ms。最后一拖最长间隔 26 ms。 | [先看证据和调用路径](godot-project-audit-2026-12-12.md#221-星图起拖与三站拖动)。隔离同一摆法，对比提起已选拼片与换片提起，尽量固定轨迹、停留和落点。分开看起拖、持续移动、松手。不能仅凭回调时长断定哪一函数慢。 |
| 观察 · 首次进入 | 航线加棋盘首绘分别为 J10 5,628、S09 4,352、C08 3,760、P12 4,998 ms。各站棋盘阶段的最长回调为 729–815 ms。 | 只在同关同进度下比较，分开记录分包到达、脚本读取和目标首绘。前一包跑的是 J09、S08、P11。暂停推广脚本拆分。 |
| 观察 · 星讯 S09 | 7 次拖动最长 41 ms。信纸预热 106 ms，约 30 秒后揭信首绘 102 ms，保存成功且占 39 ms。 | 需要复现时分别测试开局立即按住、预热完毕后再拖。查 `signal_read_prewarm`、`station_action` 和 `signal_read_painted`。保存准备 19 ms、替换提交 13 ms，保留同步核验。 |
| 按需 · 结算和交接 | J10 结果首绘 53 ms，进画册 733 ms。船舱 P12 → P13、P13 → P14 交接为 357、267 ms。 | 补 J06/J07 最后两片慢放与连放、继续和重玩。画册详情对照首次与再次打开同一非封面作品。船舱同关比较自然起飞和快速跳过。日志没有 `chart_detail_painted`、`chart_next_painted` 或明确的跳过标志。 |
| 待补 · 11F-2 | 本包第 130、176、214、275 行，四次返厅均为 72,974,145 B，与上一包三次相同。 | 星图固定进关 → 回地图 → 返厅，建议先看 10 轮。只比 `scene_render_memory` 中 `stage=return_home` 的纹理、缓冲区和总量。首轮单列。短测不能代表长时显存。 |

**暂不重测**　小船三个可见片段约 30 Hz，最大间隔 35、35、34 ms。没有复现此前模拟中的链接等待。除非玩家再次指出时间点，保留当前帧率。第 60 行的桥接告警前后两包均出现，尚无奖励失败证据。立交本轮未进，原生手机、实体小屏安全区及切后台恢复仍需独立验收。

### 日志判读与停止条件

1. **先按启动分组。** 读取 `[wechat-stage1b]` 后的 JSON，用 `preview_build` 分隔会话，按 `elapsedMs` 和日志行号定位。缺少事件时记为未采到，不能填 0。旧包缺少新增指标时不要跨包补齐。
2. **同一趟先相加。** [转场起点](../../godot/app/boot.gd#L2564)与[目标首绘](../../godot/app/boot.gd#L2587)按操作顺序配对。起点可能是中文文案，终点是 `station:signal`、`level:8` 等标识。每次分别算进航线、进关的首绘时间差，排除点选停留，再求和取中位数。撤罩与恢复输入发生在目标首绘之后。
3. **把最长间隔拆开。** 三站拖动看 `maxActiveFrameIntervalMs`，小船看 `maxIntervalMs`。[前一个回调耗时](../../godot/export/wechat/host/performance.js#L99)为 `peakIntervalCpuMs`，含同步阻塞。到下一回调开始的余量为 `peakIntervalWaitMs`。无完整间隔时二者可为 `null`。五秒 `perf_window` 仅作定位。没有额外证据时不把余量归因于 GPU、GC 或系统调度。
4. **避免重复计时。** [星讯保存](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L1269)的 `savePrepareMs`、`saveSerializeMs`、`saveCommitMs`、`saveVerifyMs`、`saveFinishMs` 依次对应准备、临时写入、替换、回读、确认或清理。`saveMs` 已含这些阶段。宿主提交也在其中。先查 `saved`，失败或提前退出可能没有完整分段。
5. **只重开有证据的问题。** 可重复的卡感和对应事件能定位到同一段时，再提出一个最小改动及对照。若局部变快而整段变慢、最长停顿未降，或差值落在重复试跑的波动内，停止扩大改造。存档破坏、重复奖励、崩溃等独立缺陷单列优先处理。

## 已有结论与边界

- **起拖归因**　以拖动结束的 `elapsedMs - seconds × 1000` 估算起点，以 `perf_window.elapsedMs - maxFrameAgeMs` 估算峰值回调起点。第 105 行约 76,003 ms，第 109 行约 76,001 ms。核对 [`_start_lift()`](../../godot/scenes/star-chart-puzzle/chart_board.gd#L1382)、[选中时保存](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L229)、[航线同步](../../godot/app/boot.gd#L1016)及[交互刷新](../../godot/scenes/star-chart-puzzle/chart_board.gd#L1121)。已有[拖动重绘测试](../../godot/tests/chart_board_test.gd#L120)检查纯移动，不足以排除起拖开销。
- **小船**　保留可见时 30 Hz、间歇 15 Hz、触摸唤醒 60 Hz。模拟提至 60 Hz 后单趟回调累计耗时增加约 65%。模拟中曾见一次 269 ms 停顿，其中 262 ms 为链接查询等待。本次真机未见同类事件，不由此推断手机功耗或主观流畅度。
- **已经结案或暂停**　7B、7C 已分别落为 10A、10B。5C 降缓存分辨率和 6B 进一步压缩试验未采纳。暂停 1B 蒸汽图合并、隐藏立交帧循环、再降原画规格和全站拆脚本。历轮“待办”只供追溯。
- **必须保留**　外部新增空档和坏档原字节保护、星图不明额度暂停新发、已获授权和待领可恢复、拒写停止轮询、持久化成功后签收、冷启补确认。保留关卡身份和首通条件。按[产品宪章](../game-design/product/brainstorm/product-manifesto.md)与[美术和 UI 规范](../art-direction/README.md)核对原画、手帐质感和触控安全区。

## 验证与复现

**上轮已通过**　原生 21 组、微信预处理副本 4 组、GL 双站渲染、宿主 76 项、完整冷热导出 2 项、五站 QA 和安装后 5 次启动。QA 有 3 次预期拒写告警，安装后 0 错误、0 告警。编队逐帧对照在此前批次通过，最后四批未重跑。详情见[验收记录](godot-project-audit-2026-12-12.md#216-验收与停止条件)。

**复现前**　日志分析无需重构建。在仓库根目录核对 `godot/export/wechat/generated/project/production-manifest.js` 与 `measurements.json`。源码对应[宿主调度](../../godot/export/wechat/host/game.js#L73)、[小船判定](../../godot/export/wechat/source/frame_activity.gd#L18)、[落牌避让](../../godot/scenes/star-letter-weaving/signal_board.gd#L1250)与[星图详情](../../godot/scenes/star-chart-puzzle/chart_album.gd#L275)。生成目录中不直接修代码。

**仅在获批改动后**　用隔离工程副本、独立用户数据目录和测试存档。以下为部分示例，工程合约和 Git 检查在对应 Git 工作区根目录运行。按影响面从[原生回归清单](../../godot/README.md#验证)选择脚本。资源从 `godot/source/` 和 `art/` 进入 `node godot/tools/sync_assets.mjs`，核对 `godot/assets/` 后再导入。编队规则改动加跑 `node godot/tests/convoy_parity.mjs`。

```sh
"$GODOT_BIN" --headless --path godot --import
"$GODOT_BIN" --headless --path godot --script res://tests/signal_attempt_test.gd
"$GODOT_BIN" --headless --path godot --script res://export/wechat/tests/frame_activity_test.gd
node --test godot/export/wechat/tests/host.test.cjs
python3 -B godot/tools/check_contracts.py --assets
git diff --check
```

**仅在需要复建时**　按[导出说明](../../godot/README.md#web-与微信导出)设置 `GODOT_BIN`、`WEB_TEMPLATE` 和 `WECHAT_TEMPLATE`，确认使用 4.7.2 单线程 Web 模板和兼容 ABI 1 r2 微信模板。以下命令输出到新的临时目录，保留当前体验包与开发者私有配置。

```sh
(
  set -e
  out="$(mktemp -d)"
  unset WECHAT_CDN_MANIFEST WECHAT_REWARDED_AD_UNIT_ID SHARE_FLAG
  export WECHAT_BUILD_OUT="$out" WECHAT_GAME_DIR=project
  export WECHAT_PERF_TRACE=1 WECHAT_QUIET_PREVIEW=0 WECHAT_QA_FLOW=0
  export WECHAT_TEST_THREE_FREE_HINTS=0 WECHAT_BENCH_BASELINE=0
  node godot/export/wechat/build.mjs "$WEB_TEMPLATE" "$WECHAT_TEMPLATE"
  printf '%s\n' "$out/project"
)
```

五站自动流程需将 `qa_out` 指向另一个新建的空目录，用 `WECHAT_BUILD_OUT="$qa_out" WECHAT_QA_FLOW=1` 构建，配置 Playwright 和 Chromium，运行 `QA=1 TEST_PACKAGE="$qa_out/project" node godot/export/wechat/tests/web-flow.cjs 390`。冷热对照用 `COLD_BUILD_FULL=1 node --test godot/export/wechat/tests/cold-build.test.mjs`。上轮微信 QA 并行导入出现跨线程通知错误和崩溃。复验时仅给临时微信及 Web 工程的导入阶段设置 `editor/import/use_multiple_threads=false`，导出前移除临时覆盖。默认并行导入稳定性尚未验证。

## 真机日志索引

以下仅记录已核对的文件名和版本。日志来自会话附件，未将微信私有目录、存档或原始日志写入仓库。

| vConsole 日志 | 日志中的构建号 | 对应报告 |
| --- | --- | --- |
| `vconsole_1797053481900.log` | `3d1375624411` | 第十二节，小船与首次进关 |
| `vconsole_1797056134179.log` | `355b0946d47d` | 第十三至十五节，局内峰值、返航显存、冷启与交接 |
| `vconsole_1797061884057.log` | `a4bd3b53575c` | 第十六节，首进、动效和交接 |
| `vconsole_1797064247077.log` | `3f8757d0f37c` | 第十七节，扫描、星图地图和结算 |
| `vconsole_1797067163348.log` | `77d9b1bc5c25` | 第十八、十九节，星图重玩、航线和揭信 |
| `vconsole_1797071429655.log` | `59da8a71c878` | 第二十节，脚本依赖、恢复和详情 |
| `vconsole_1797075475512.log` | `d189bed021b1` | 第二十一节，S08、拖动与小船 |
| `vconsole_1797077758190.log` | `d3c13ebf4498` | [第二十二节](godot-project-audit-2026-12-12.md#二十二微信真机复测-d3c13ebf4498)，J10 起拖、四站首进、S09 揭信、小船与返厅显存 |

**下次交付**　先写构建号、设备、操作与样本数，再列日志行号、玩家等待、最长停顿和未能归因的部分。明确给出可以结束、需要补证、建议改动的内容。没有复现且没有新证据时直接收尾。

## 新会话提示词

```text
请接手「星际拼客」Godot 4.7.2 微信小游戏性能复盘。先读 AGENTS.md、docs/review/godot-performance-handoff-2026-12-12.md 和 docs/review/godot-project-audit-2026-12-12.md 第二十二节。当前包 d3c13ebf4498，真机日志 vconsole_1797077758190.log。若附件不可用，先用报告中的行号和数据，注明未直接复核原日志。

本轮只读，优先查星图 J10 起拖。13 次拖动中有 78 和 51 ms 两次长间隔。请结合第 105、108、109 行和实际场景、调用方、存档、重绘及测试，区分换片提起、同片再提、持续移动和松手。不要预设保存或渲染是根因。

先给结论、证据和不确定项，再给一个最小对照方案、验收指标和停止条件，最后列剩余事项。若证据不足，说明最少还缺什么。不要重开全站优化，不改文件、不构建、不碰真实存档或已有改动。等我确认范围后再实施。
```
