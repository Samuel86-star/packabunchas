# 全仓文件与资源清理审计

**2026-11-27 · 第二轮，已完成执行。** 基准为 Git `9d6ea22fcf9f` 加审计开始时的工作树。采用 [Godot 唯一客户端路线](../game-design/product/wechat-launch-roadmap.md#21-单一客户端原则与技术硬门禁)，以批准编号和逐文件清单为执行边界。

## 第二轮执行记录

已按批准的 1A–1F、2A–2D、3A–3D 白名单移除 **1,754 件，665,750,456 B（665.75 MB）**。数值是工作区移除文件的逻辑大小。下方审批表及附录保留第一轮的盘点依据。

| 范围 | 实际删除 | 逻辑字节 |
| --- | ---: | ---: |
| 档 1 | 918 | 66,361,463 |
| 档 2 | 53 | 5,023,483 |
| 档 3 | 783 | 594,365,510 |
| 合计 | 1,754 | 665,750,456 |

- 先建保护提交 `1ffe6ed0738535a13dd0589fcb707c0a04e70511` 及标签 `archive-before-godot-only-cleanup`，逐字节核对清单中全部 1,231 件受版本管理候选，含 663 件原先未提交的文件。523 件忽略的生成产物及本机元数据已另存临时校验备份。微信私有配置保留原位，真实玩家存档未参与验证。
- 221 件档 4 依赖与 A 级母版通过逐字节复核。96 件现行 Godot 终审代表全部保留，其中 89 件原样，另 7 份说明仅重定向历史链接。7 份美术来源说明另有经批准的 13 条链接调整。签收内容、JSON、时标和哈希保留原样。
- 现行文档、HTML 图册和状态 JSON 使用保护标签索引回查原件。索引含 727 项，24 份状态与证据 JSON 中的 605 条归档定位逐条核对。扫描 342 份文档、HTML 和样式共 5,930 条相对链接，**新增断链 0**。原有 98 条目标路径或锚点问题沿用审计前基线。
- 11 份共享测试文件移出已归档的宿主夹具，61 项对应检查全过。退役 39 项仅针对老微信宿主的检查，保留共享规则、触控状态和资源合同断言。归档图册检查 11/11 通过。

| 验证 | 实际结果 |
| --- | --- |
| `node godot/tools/sync_assets.mjs` | 退出 0，253 项生成物和清单 SHA-256 全匹配，签收真源的脚本内置验签通过 |
| `godot --headless --path godot --import` | 隔离项目首次空缓存并行导入在引擎字体导入阶段崩溃。以临时项目覆盖关闭导入多线程后完整重导入成功，恢复默认导入配置后的再次运行退出 0，导入日志无错误。工作区和隔离副本均有 234 个有效 `.import`、95 个有效 `.uid`，孤立 0。[Godot 导入线程设置](https://docs.godotengine.org/en/4.5/classes/class_projectsettings.html#class-projectsettings-property-editor-import-use-multiple-threads) |
| Godot 25 份 `*_test.gd` | **25/25 退出 0**。日志含 11 条故障注入的存档保护提示、14 条退出对象诊断及 6 条退出资源诊断 |
| `node godot/tests/convoy_parity.mjs` | 退出 0，24 关、32 个反例、56 个夹具、322 个合法帧比对通过 |
| 共享与设计验证 `demo/tests/*.test.js`、`demo/tests/*.test.mjs` | **1,093/1,095 通过，0 跳过。** 两个同样在保护前失败的旧船坞素材哈希断言仍失败，涉及 `working-dock-cart.test.js` 的 `source/model.json` 和 `working-dock-motion.test.js` 的 `source/prompts.json`。保留现有素材与来源清单 |
| Git 范围 | 受版本管理的删除集合等于已批准清单与保护标签树的交集，私有配置及临时日志未纳入提交 |

## 查阅归档

历史链接下列每一项对应本机 Git 保护标签 `archive-before-godot-only-cleanup`（提交 `1ffe6ed`）内的原路径。使用 `git show archive-before-godot-only-cleanup:<路径>` 读取文本，或将输出重定向到临时目录后打开原图、音频或视频。SHA-256、采集时标和签收记录沿用原样。

| 原始路径 | 保护版本 |
| --- | --- |
| <a id="archive-0055"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-arrivals.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0056"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-board-geometry.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0057"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-changed-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0058"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-collision-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0059"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-collision-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0060"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-edit-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0061"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-edit-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0062"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-edit-history.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0063"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-failures.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0064"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-first-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0065"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-history-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0066"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-master-frame-comparison.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0067"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-order-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0068"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-paused-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0069"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-paused-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0070"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-playback.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0071"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-running-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0072"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-running-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0073"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-stepped-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0074"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c24-preview/c24-opening-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0075"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c24-preview/c24-opening-comparison.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0076"></a>`docs/game-design/gameplay/starport-convoy/ui-art/c24-preview/c24-track-states.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0081"></a>`docs/game-design/systems/loading/cover.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0082"></a>`docs/game-design/systems/loading/screenshots/390-loading-failed.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0083"></a>`docs/game-design/systems/loading/screenshots/390-loading.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0084"></a>`docs/game-design/systems/settings/cover.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0085"></a>`docs/game-design/systems/settings/screenshots/320-rules.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0086"></a>`docs/game-design/systems/settings/screenshots/320-settings-home.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0087"></a>`docs/game-design/systems/settings/screenshots/320-settings-route.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0088"></a>`docs/game-design/systems/settings/screenshots/390-restart.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0089"></a>`docs/game-design/systems/settings/screenshots/390-rules.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0090"></a>`docs/game-design/systems/settings/screenshots/390-settings-home.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0091"></a>`docs/game-design/systems/settings/screenshots/390-settings-play.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0092"></a>`docs/game-design/systems/settings/screenshots/390-settings-route.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0096"></a>`docs/review/gameplay/bridge-workshop/godot/motion/320-b01.mp4` | `archive-before-godot-only-cleanup` |
| <a id="archive-0097"></a>`docs/review/gameplay/bridge-workshop/godot/motion/320-b04.mp4` | `archive-before-godot-only-cleanup` |
| <a id="archive-0098"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-burst-sweep.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0099"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-first-teaching.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0100"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-hint-1.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0101"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-hint-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0102"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-hint-3.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0103"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-1.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0104"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0105"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-3.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0106"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-4.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0107"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-5.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0108"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-6.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0109"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-rules-1.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0110"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-rules-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0111"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-rules-3.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0112"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-settings.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0113"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-stamp-start.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0114"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-burst-sweep.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0115"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-000-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0116"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-000.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0117"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-090-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0118"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-090.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0119"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-180-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0120"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-180.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0121"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-270-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0122"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-270.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0123"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-deselected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0124"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-drop-upper.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0125"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-1.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0126"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0127"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-3.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0128"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-4.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0129"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-5.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0130"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-6.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0131"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-loaded-full.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0132"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-lower-insets.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0133"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-rotate.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0134"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-stamp-start.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0135"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-straighten.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0136"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-upper-route.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0137"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-failure-01.45.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0138"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-failure-01.70.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0139"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/320-goal-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0140"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-burst-sweep.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0141"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-first-teaching.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0142"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-hint-1.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0143"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-hint-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0144"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-hint-3.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0145"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-1.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0146"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0147"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-3.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0148"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-4.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0149"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-5.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0150"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-6.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0151"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-rules-1.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0152"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-rules-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0153"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-rules-3.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0154"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-settings.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0155"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-stamp-start.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0156"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-burst-sweep.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0157"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-000-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0158"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-000.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0159"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-090-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0160"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-090.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0161"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-180-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0162"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-180.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0163"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-270-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0164"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-270.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0165"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-deselected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0166"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-drop-upper.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0167"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-1.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0168"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0169"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-3.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0170"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-4.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0171"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-5.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0172"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-6.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0173"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-loaded-full.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0174"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-lower-insets.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0175"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-rotate.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0176"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-stamp-start.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0177"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-straighten.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0178"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-upper-route.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0179"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-failure-01.45.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0180"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-failure-01.70.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0181"></a>`docs/review/gameplay/bridge-workshop/godot/screenshots/390-goal-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0182"></a>`docs/review/gameplay/bridge-workshop/runtime/b01-01-read-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0183"></a>`docs/review/gameplay/bridge-workshop/runtime/b01-01-read-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0184"></a>`docs/review/gameplay/bridge-workshop/runtime/b01-03-straighten-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0185"></a>`docs/review/gameplay/bridge-workshop/runtime/b01-03-straighten-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0186"></a>`docs/review/gameplay/bridge-workshop/runtime/b01-04-blocked-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0187"></a>`docs/review/gameplay/bridge-workshop/runtime/b01-04-blocked-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0188"></a>`docs/review/gameplay/bridge-workshop/runtime/b01-hint-03-step-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0189"></a>`docs/review/gameplay/bridge-workshop/runtime/b01-hint-03-step-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0190"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-00-opening-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0191"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-00-opening-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0192"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-02-lower-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0193"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-02-lower-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0194"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-05-two-routes-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0195"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-05-two-routes-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0196"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-06-legal-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0197"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-06-legal-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0198"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-08-receipt-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0199"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-08-receipt-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0200"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-held-feedback-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0201"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-held-feedback-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0202"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-0deg-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0203"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-0deg-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0204"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-180deg-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0205"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-180deg-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0206"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-270deg-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0207"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-270deg-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0208"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-90deg-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0209"></a>`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-90deg-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0210"></a>`docs/review/gameplay/bridge-workshop/runtime/comparison-b04-invalid-0deg-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0211"></a>`docs/review/gameplay/bridge-workshop/runtime/comparison-b04-invalid-0deg-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0212"></a>`docs/review/gameplay/bridge-workshop/runtime/layer-up-selected-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0213"></a>`docs/review/gameplay/bridge-workshop/runtime/layer-up-selected-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0214"></a>`docs/review/gameplay/bridge-workshop/runtime/session-01-menu-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0215"></a>`docs/review/gameplay/bridge-workshop/runtime/session-01-menu-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0216"></a>`docs/review/gameplay/bridge-workshop/runtime/session-05-replay-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0217"></a>`docs/review/gameplay/bridge-workshop/runtime/session-05-replay-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0218"></a>`docs/review/gameplay/bridge-workshop/runtime/session-06-undo-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0219"></a>`docs/review/gameplay/bridge-workshop/runtime/session-06-undo-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0220"></a>`docs/review/gameplay/bridge-workshop/runtime/session-07-resume-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0221"></a>`docs/review/gameplay/bridge-workshop/runtime/session-07-resume-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0222"></a>`docs/review/gameplay/bridge-workshop/runtime/trial-lower-lower-2of3-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0223"></a>`docs/review/gameplay/bridge-workshop/runtime/trial-lower-lower-2of3-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0224"></a>`docs/review/gameplay/bridge-workshop/runtime/trial-lower-upper-2of3-320x568.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0225"></a>`docs/review/gameplay/bridge-workshop/runtime/trial-lower-upper-2of3-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0226"></a>`docs/review/gameplay/packing/runtime/320-asymmetric-expanded.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0227"></a>`docs/review/gameplay/packing/runtime/320-asymmetric.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0228"></a>`docs/review/gameplay/packing/runtime/320-basic.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0229"></a>`docs/review/gameplay/packing/runtime/320-blocked.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0230"></a>`docs/review/gameplay/packing/runtime/320-closing.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0231"></a>`docs/review/gameplay/packing/runtime/320-clutch.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0232"></a>`docs/review/gameplay/packing/runtime/320-departing.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0233"></a>`docs/review/gameplay/packing/runtime/320-fixed.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0234"></a>`docs/review/gameplay/packing/runtime/320-folded.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0235"></a>`docs/review/gameplay/packing/runtime/320-heavy-selected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0236"></a>`docs/review/gameplay/packing/runtime/320-heavy.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0237"></a>`docs/review/gameplay/packing/runtime/320-held.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0238"></a>`docs/review/gameplay/packing/runtime/320-independent.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0239"></a>`docs/review/gameplay/packing/runtime/320-inspection.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0240"></a>`docs/review/gameplay/packing/runtime/320-linked.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0241"></a>`docs/review/gameplay/packing/runtime/320-locked.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0242"></a>`docs/review/gameplay/packing/runtime/320-menu.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0243"></a>`docs/review/gameplay/packing/runtime/320-observe.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0244"></a>`docs/review/gameplay/packing/runtime/320-opening.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0245"></a>`docs/review/gameplay/packing/runtime/320-p01-cold-home.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0246"></a>`docs/review/gameplay/packing/runtime/320-p01-pending.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0247"></a>`docs/review/gameplay/packing/runtime/320-p01-resuming.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0248"></a>`docs/review/gameplay/packing/runtime/320-p01-switch-confirm.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0249"></a>`docs/review/gameplay/packing/runtime/320-p01-switch-failed.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0250"></a>`docs/review/gameplay/packing/runtime/320-p02-after-switch.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0251"></a>`docs/review/gameplay/packing/runtime/320-p39-before-release.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0252"></a>`docs/review/gameplay/packing/runtime/320-p39-blocked.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0253"></a>`docs/review/gameplay/packing/runtime/320-page2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0254"></a>`docs/review/gameplay/packing/runtime/320-placement.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0255"></a>`docs/review/gameplay/packing/runtime/320-preview.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0256"></a>`docs/review/gameplay/packing/runtime/320-recovered.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0257"></a>`docs/review/gameplay/packing/runtime/320-relation.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0258"></a>`docs/review/gameplay/packing/runtime/320-restart.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0259"></a>`docs/review/gameplay/packing/runtime/320-resumed-hint.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0260"></a>`docs/review/gameplay/packing/runtime/320-selected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0261"></a>`docs/review/gameplay/packing/runtime/320-settings.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0262"></a>`docs/review/gameplay/packing/runtime/320-teaching.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0263"></a>`docs/review/gameplay/packing/runtime/320-unsaved.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0264"></a>`docs/review/gameplay/packing/runtime/390-asymmetric-expanded.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0265"></a>`docs/review/gameplay/packing/runtime/390-asymmetric.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0266"></a>`docs/review/gameplay/packing/runtime/390-basic.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0267"></a>`docs/review/gameplay/packing/runtime/390-blocked.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0268"></a>`docs/review/gameplay/packing/runtime/390-closing.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0269"></a>`docs/review/gameplay/packing/runtime/390-clutch.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0270"></a>`docs/review/gameplay/packing/runtime/390-departing.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0271"></a>`docs/review/gameplay/packing/runtime/390-fixed.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0272"></a>`docs/review/gameplay/packing/runtime/390-folded.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0273"></a>`docs/review/gameplay/packing/runtime/390-heavy-selected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0274"></a>`docs/review/gameplay/packing/runtime/390-heavy.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0275"></a>`docs/review/gameplay/packing/runtime/390-held.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0276"></a>`docs/review/gameplay/packing/runtime/390-independent.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0277"></a>`docs/review/gameplay/packing/runtime/390-inspection.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0278"></a>`docs/review/gameplay/packing/runtime/390-linked.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0279"></a>`docs/review/gameplay/packing/runtime/390-locked.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0280"></a>`docs/review/gameplay/packing/runtime/390-menu.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0281"></a>`docs/review/gameplay/packing/runtime/390-observe.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0282"></a>`docs/review/gameplay/packing/runtime/390-opening.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0283"></a>`docs/review/gameplay/packing/runtime/390-p01-pending.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0284"></a>`docs/review/gameplay/packing/runtime/390-p01-switch-confirm.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0285"></a>`docs/review/gameplay/packing/runtime/390-p39-before-release.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0286"></a>`docs/review/gameplay/packing/runtime/390-page2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0287"></a>`docs/review/gameplay/packing/runtime/390-placement.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0288"></a>`docs/review/gameplay/packing/runtime/390-preview.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0289"></a>`docs/review/gameplay/packing/runtime/390-recovered.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0290"></a>`docs/review/gameplay/packing/runtime/390-relation.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0291"></a>`docs/review/gameplay/packing/runtime/390-restart.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0292"></a>`docs/review/gameplay/packing/runtime/390-resumed-hint.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0293"></a>`docs/review/gameplay/packing/runtime/390-selected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0294"></a>`docs/review/gameplay/packing/runtime/390-settings.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0295"></a>`docs/review/gameplay/packing/runtime/390-teaching.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0296"></a>`docs/review/gameplay/packing/runtime/390-unsaved.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0297"></a>`docs/review/gameplay/packing/runtime/430-asymmetric-expanded.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0298"></a>`docs/review/gameplay/packing/runtime/430-asymmetric.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0299"></a>`docs/review/gameplay/packing/runtime/430-basic.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0300"></a>`docs/review/gameplay/packing/runtime/430-blocked.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0301"></a>`docs/review/gameplay/packing/runtime/430-closing.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0302"></a>`docs/review/gameplay/packing/runtime/430-clutch.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0303"></a>`docs/review/gameplay/packing/runtime/430-departing.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0304"></a>`docs/review/gameplay/packing/runtime/430-fixed.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0305"></a>`docs/review/gameplay/packing/runtime/430-folded.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0306"></a>`docs/review/gameplay/packing/runtime/430-heavy-selected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0307"></a>`docs/review/gameplay/packing/runtime/430-heavy.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0308"></a>`docs/review/gameplay/packing/runtime/430-held.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0309"></a>`docs/review/gameplay/packing/runtime/430-independent.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0310"></a>`docs/review/gameplay/packing/runtime/430-inspection.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0311"></a>`docs/review/gameplay/packing/runtime/430-linked.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0312"></a>`docs/review/gameplay/packing/runtime/430-locked.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0313"></a>`docs/review/gameplay/packing/runtime/430-menu.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0314"></a>`docs/review/gameplay/packing/runtime/430-observe.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0315"></a>`docs/review/gameplay/packing/runtime/430-opening.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0316"></a>`docs/review/gameplay/packing/runtime/430-page2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0317"></a>`docs/review/gameplay/packing/runtime/430-placement.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0318"></a>`docs/review/gameplay/packing/runtime/430-preview.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0319"></a>`docs/review/gameplay/packing/runtime/430-recovered.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0320"></a>`docs/review/gameplay/packing/runtime/430-relation.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0321"></a>`docs/review/gameplay/packing/runtime/430-restart.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0322"></a>`docs/review/gameplay/packing/runtime/430-resumed-hint.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0323"></a>`docs/review/gameplay/packing/runtime/430-selected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0324"></a>`docs/review/gameplay/packing/runtime/430-settings.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0325"></a>`docs/review/gameplay/packing/runtime/430-teaching.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0326"></a>`docs/review/gameplay/packing/runtime/430-unsaved.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0327"></a>`docs/review/gameplay/packing/runtime/complex-board-baseline.jpg` | `archive-before-godot-only-cleanup` |
| <a id="archive-0329"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-before-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0330"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-lift-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0331"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-result-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0332"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-reveal-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0333"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-route-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0334"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-valid-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0335"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J01.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0336"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J03.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0337"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J04.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0338"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J07.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0339"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J21.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0340"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-equidistant-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0341"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-occupied-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0342"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-outside-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0343"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-wrong-slot-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0344"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-wrong-turn-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0345"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/goal-long-copy-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0346"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/goal-long-copy-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0347"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-completion.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0348"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-drag-errors.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0349"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-hint-session.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0350"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j04-placement.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0351"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j07-rotation.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0352"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j21-pagination.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0353"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-reference.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0354"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-system-recovery.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0355"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-teaching.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0356"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-after-place-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0357"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-away-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0358"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-clear-selection-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0359"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-collapsed-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0360"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-drag-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0361"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-drag-wrong-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0362"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-error-cleared-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0363"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-error-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0364"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-interrupted-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0365"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-invalid-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0366"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-locate-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0367"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-locate-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0368"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-observe-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0369"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-observe-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0370"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-other-selected-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0371"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-placed-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0372"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-relation-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0373"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-relation-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0374"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-reopened-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0375"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-reselected-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0376"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-resume-request-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0377"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-resumed-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0378"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-return-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0379"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0380"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0381"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-430.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0382"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0383"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-rotate-request-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0384"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-rotated-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0385"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-teaching-closed-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0386"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-teaching-open-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0387"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-undo-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0388"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-fixed-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0389"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0390"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0391"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-430.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0392"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0393"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-lift-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0394"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-other-rotated-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0395"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-other-selected-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0396"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-placed-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0397"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-selected-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0398"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-undo-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0399"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-undo-snapshot-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0400"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-valid-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0401"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-away-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0402"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-back-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0403"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-initial-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0404"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-lift-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0405"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-placed-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0406"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-reselected-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0407"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-rotated-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0408"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-selected-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0409"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-valid-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0410"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0411"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0412"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-430.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0413"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0414"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-last-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0415"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-place19-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0416"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-place20-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0417"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-undo20-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0418"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-before-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0419"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-closed-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0420"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-open-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0421"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-open-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0422"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-equidistant-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0423"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-occupied-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0424"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-outside-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0425"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-wrong-slot-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0426"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-wrong-turn-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0427"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-error-expired-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0428"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-failed-error-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0429"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-failed-error-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0430"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-only-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0431"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-restored-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0432"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-retrying-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0433"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-resumed-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0434"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-retrying-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0435"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-success-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0436"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-before-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0437"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-cancel-restart-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0438"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-menu-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0439"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-menu-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0440"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-restart-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0441"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-restarted-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0442"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-rules-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0443"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-settings-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0444"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-collapsed-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0445"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j01-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0446"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j01-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0447"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j03-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0448"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j03-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0449"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j07-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0450"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j07-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0451"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-menu-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0452"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-review-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0453"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-rules-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0454"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-skipped-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0455"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0456"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0457"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-430.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0458"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0459"></a>`docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0460"></a>`docs/review/gameplay/star-chart-puzzle/godot/details/660-type.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0461"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-022.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0462"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-085.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0463"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-112.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0464"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-127.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0465"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-stamp.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0466"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-hint-revealed.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0467"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-illuminate.mp4` | `archive-before-godot-only-cleanup` |
| <a id="archive-0468"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-022.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0469"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-085.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0470"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-112.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0471"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-127.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0472"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-214.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0473"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-stamp.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0474"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-idle-safe0.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0475"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-illuminate.mp4` | `archive-before-godot-only-cleanup` |
| <a id="archive-0476"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j07-270-selected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0477"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j07-zero-selected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0478"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j21-page7-selected2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0479"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-022.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0480"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-085.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0481"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-112.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0482"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-127.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0483"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-stamp.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0484"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-hint-revealed.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0485"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-022.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0486"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-085.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0487"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-112.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0488"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-127.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0489"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-214.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0490"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-stamp.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0491"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j07-270-selected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0492"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j07-zero-selected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0493"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j21-page7-selected2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0494"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/660-j01-teaching.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0495"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/660-j04-idle.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0496"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/660-j07-270-selected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0497"></a>`docs/review/gameplay/star-chart-puzzle/godot/screens/660-j21-page7-selected2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0498"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-finish-generic-peak.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0499"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-finish-generic-receipt.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0500"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-finish-generic-wave.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0501"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-step-revealed.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0502"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-cold-11-of-12.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0503"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-cold-resume.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0504"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-completion-confirmed.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0505"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-finish-illuminated.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0506"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-finish-peak.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0507"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-last-piece-drag.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0508"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-opening.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0509"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-reference.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0510"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-restart-undone.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0511"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j07-rebound.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0512"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j21-page-07.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0513"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j21-swipe-mid.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0514"></a>`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j21-swipe-settled.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0515"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-finish-generic-peak.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0516"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-finish-generic-receipt.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0517"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-finish-generic-wave.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0518"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-step-revealed.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0519"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-cold-11-of-12.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0520"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-cold-resume.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0521"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-completion-confirmed.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0522"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-finish-illuminated.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0523"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-finish-peak.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0524"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-last-piece-drag.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0525"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-opening.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0526"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-reference.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0527"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-restart-undone.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0528"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j07-rebound.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0529"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j21-page-07.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0530"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j21-swipe-mid.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0531"></a>`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j21-swipe-settled.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0532"></a>`docs/review/gameplay/star-chart-puzzle/runtime/count-detail-paired.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0560"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-320-safe0.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0561"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0562"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0564"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-note.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0566"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/detail-e-sequence.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0567"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/detail-tutorial-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0568"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/detail-tutorial-annotated.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0570"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/quiet-resume.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0572"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/restored.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0573"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-4of7-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0575"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-4of7.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0578"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-hint-relation-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0580"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-mismatch-located.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0585"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-onboard-4of7.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0588"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-onboard-7of7.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0589"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-ordinary-safe34-4of7.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0592"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-safe34-4of7.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0593"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-safe34-5of7.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0597"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-tray-page-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0599"></a>`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s03-letter.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0600"></a>`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/320-letter.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0601"></a>`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/320-page-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0602"></a>`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/390-letter.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0603"></a>`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-4of7-390x844.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0604"></a>`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-d-card-over-tray-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0605"></a>`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-d-card-over-tray-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0606"></a>`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-ordinary-safe34-4of7.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0607"></a>`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-placement-note-centered-tray-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0608"></a>`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-placement-note-centered-tray-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0609"></a>`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-safe34-4of7.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0610"></a>`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-safe34-5of7.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0611"></a>`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/tools.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0612"></a>`docs/review/gameplay/starport-convoy/godot/motion/320-a.mp4` | `archive-before-godot-only-cleanup` |
| <a id="archive-0616"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-a-key-04.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0621"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-a-receding.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0622"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-a-return-sheen.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0624"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-a-seal-contact.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0626"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-a-stamp-settled.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0627"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-a-wave-early.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0628"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-a-wave-late.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0629"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-guide-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0630"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-guide-3.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0631"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-guide.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0632"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-hint-1.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0633"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-hint-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0634"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-hint-3.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0635"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-menu.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0636"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-return-route.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0637"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-return-signal.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0638"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-check-approaches.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0639"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-find-problem.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0640"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-opening.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0641"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-previous-trial.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0642"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-trial-running.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0643"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c17-budget.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0644"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c24-erase.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0645"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c24-rail-preview.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0646"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c24-route-interfaces.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0647"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/320-c24-single-step.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0652"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-key-04.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0656"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-paper-rest.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0657"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-receding.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0658"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-return-sheen.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0659"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-seal-before.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0660"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-seal-contact.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0661"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-seal-first.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0662"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-stamp-settled.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0663"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-wave-early.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0664"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-wave-late.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0666"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-b-key-02.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0667"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-b-key-03.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0676"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-b-seal-contact.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0678"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-b-sky-lights.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0679"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-b-sky-train.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0680"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-b-stamp-settled.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0685"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c-key-03.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0689"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c-paper-rest.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0693"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c-seal-contact.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0698"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-guide-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0699"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-guide-3.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0700"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-guide.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0701"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-hint-1.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0702"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-hint-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0703"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-hint-3.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0704"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-menu.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0705"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-return-route.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0706"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-return-signal.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0707"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-check-approaches.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0708"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-find-problem.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0709"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-opening.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0710"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-previous-trial.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0711"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-trial-running.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0712"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c17-budget.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0713"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c24-erase.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0714"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c24-rail-preview.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0715"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c24-route-interfaces.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0716"></a>`docs/review/gameplay/starport-convoy/godot/screenshots/390-c24-single-step.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0718"></a>`docs/review/home/bridge-save/small-screen.webp` | `archive-before-godot-only-cleanup` |
| <a id="archive-0719"></a>`docs/review/home/chart-save/small-screen.webp` | `archive-before-godot-only-cleanup` |
| <a id="archive-0720"></a>`docs/review/home/client-motion/production-small.webp` | `archive-before-godot-only-cleanup` |
| <a id="archive-0721"></a>`docs/review/home/client-motion/small-screen.webp` | `archive-before-godot-only-cleanup` |
| <a id="archive-0722"></a>`docs/review/home/client-motion/warm-dock-final.webp` | `archive-before-godot-only-cleanup` |
| <a id="archive-0723"></a>`docs/review/home/convoy-save/small-screen.webp` | `archive-before-godot-only-cleanup` |
| <a id="archive-0725"></a>`docs/review/home/design-atlas/cover.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0726"></a>`docs/review/home/design-atlas/screenshots/320-home-chapter.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0727"></a>`docs/review/home/design-atlas/screenshots/320-home-complete.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0728"></a>`docs/review/home/design-atlas/screenshots/320-home-living.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0729"></a>`docs/review/home/design-atlas/screenshots/320-home-progress.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0730"></a>`docs/review/home/design-atlas/screenshots/320-home-save-protected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0731"></a>`docs/review/home/design-atlas/screenshots/320-home.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0732"></a>`docs/review/home/design-atlas/screenshots/390-home-chapter.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0733"></a>`docs/review/home/design-atlas/screenshots/390-home-complete.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0734"></a>`docs/review/home/design-atlas/screenshots/390-home-living.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0735"></a>`docs/review/home/design-atlas/screenshots/390-home-progress.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0736"></a>`docs/review/home/design-atlas/screenshots/390-home-save-protected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0737"></a>`docs/review/home/design-atlas/screenshots/390-home.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0738"></a>`docs/review/home/design-atlas/sizes-sheet.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0739"></a>`docs/review/home/design-atlas/states-sheet.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0740"></a>`docs/review/home/legacy-art/lobby-first-visit.mp4` | `archive-before-godot-only-cleanup` |
| <a id="archive-0741"></a>`docs/review/home/legacy-art/lobby-return-visit.mp4` | `archive-before-godot-only-cleanup` |
| <a id="archive-0742"></a>`docs/review/home/runtime/320-chapter.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0743"></a>`docs/review/home/runtime/320-complete.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0744"></a>`docs/review/home/runtime/320-new.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0745"></a>`docs/review/home/runtime/320-progress.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0746"></a>`docs/review/home/runtime/320-protected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0747"></a>`docs/review/home/runtime/320-settings.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0748"></a>`docs/review/home/runtime/320-warning.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0749"></a>`docs/review/home/runtime/390-chapter.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0750"></a>`docs/review/home/runtime/390-complete.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0751"></a>`docs/review/home/runtime/390-new.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0752"></a>`docs/review/home/runtime/390-progress.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0753"></a>`docs/review/home/runtime/390-protected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0754"></a>`docs/review/home/runtime/390-settings.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0755"></a>`docs/review/home/runtime/390-warning.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0756"></a>`docs/review/home/runtime/430-chapter.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0757"></a>`docs/review/home/runtime/430-complete.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0758"></a>`docs/review/home/runtime/430-new.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0759"></a>`docs/review/home/runtime/430-progress.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0760"></a>`docs/review/home/runtime/430-protected.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0761"></a>`docs/review/home/runtime/430-settings.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0762"></a>`docs/review/home/runtime/430-warning.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0763"></a>`docs/review/home/static-dock/320-states.webp` | `archive-before-godot-only-cleanup` |
| <a id="archive-0764"></a>`docs/review/home/static-dock/390-states.webp` | `archive-before-godot-only-cleanup` |
| <a id="archive-0765"></a>`docs/review/home/static-dock/430-states.webp` | `archive-before-godot-only-cleanup` |
| <a id="archive-0766"></a>`docs/review/loading/legacy/planning/porthole-flow.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0767"></a>`docs/review/loading/legacy/planning/porthole-flow.svg` | `archive-before-godot-only-cleanup` |
| <a id="archive-0768"></a>`docs/review/loading/legacy/runtime/long-screen-fit.jpg` | `archive-before-godot-only-cleanup` |
| <a id="archive-0769"></a>`docs/review/loading/legacy/runtime/normal-320.mp4` | `archive-before-godot-only-cleanup` |
| <a id="archive-0770"></a>`docs/review/loading/legacy/runtime/retry-320.mp4` | `archive-before-godot-only-cleanup` |
| <a id="archive-0771"></a>`docs/review/loading/legacy/ui-art/brass-compass-states-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0772"></a>`docs/review/loading/legacy/ui-art/brass-compass-states-960.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0773"></a>`docs/review/loading/legacy/ui-art/brass-compass-to-lobby-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0774"></a>`docs/review/loading/legacy/ui-art/compass-needle-320.mp4` | `archive-before-godot-only-cleanup` |
| <a id="archive-0775"></a>`docs/review/loading/legacy/ui-art/compass-needle-parts.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0776"></a>`docs/review/loading/runtime/states-320x568.webp` | `archive-before-godot-only-cleanup` |
| <a id="archive-0777"></a>`docs/review/loading/runtime/states-390x844.webp` | `archive-before-godot-only-cleanup` |
| <a id="archive-0779"></a>`docs/review/route/legacy-planning/route-mint-stopover-wireframe-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0780"></a>`docs/review/route/legacy-planning/route-mint-stopover-wireframe-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0781"></a>`docs/review/route/legacy-planning/route-replay-wireframe-320.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0782"></a>`docs/review/route/legacy-planning/route-replay-wireframe-390.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0784"></a>`docs/review/route/packing/320-continue.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0785"></a>`docs/review/route/packing/320-depart.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0786"></a>`docs/review/route/packing/320-empty.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0787"></a>`docs/review/route/packing/320-frame-off.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0788"></a>`docs/review/route/packing/320-hatch-off.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0789"></a>`docs/review/route/packing/320-lights-off.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0790"></a>`docs/review/route/packing/320-ramp-off.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0791"></a>`docs/review/route/packing/320-seam-1.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0792"></a>`docs/review/route/packing/320-seam-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0793"></a>`docs/review/route/packing/320-three-digits.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0794"></a>`docs/review/route/packing/390-badge-detail.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0795"></a>`docs/review/route/packing/390-continue.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0796"></a>`docs/review/route/packing/390-depart.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0797"></a>`docs/review/route/packing/390-empty.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0798"></a>`docs/review/route/packing/390-frame-off.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0799"></a>`docs/review/route/packing/390-hatch-off.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0800"></a>`docs/review/route/packing/390-lights-off.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0801"></a>`docs/review/route/packing/390-ramp-off.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0802"></a>`docs/review/route/packing/390-seam-1.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0803"></a>`docs/review/route/packing/390-seam-2.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0804"></a>`docs/review/route/packing/390-three-digits.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0805"></a>`docs/review/route/packing/full-three-tiles.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0806"></a>`docs/review/route/packing/p4/packing-A-renderer-fixture-320x568-three-digits.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0807"></a>`docs/review/route/packing/p4/packing-A-web-320x568-resume.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0808"></a>`docs/review/route/packing/p4/packing-A-web-390x844-resume.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0809"></a>`docs/review/route/packing/p4/packing-A-wechat-adapter-320x568-depart.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0810"></a>`docs/review/route/packing/p4/packing-A-wechat-adapter-320x568-resume.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0811"></a>`docs/review/route/packing/p4/packing-A-wechat-adapter-390x844-resume.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0812"></a>`docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-first-limit.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0813"></a>`docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-hit-edge.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0814"></a>`docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-last-limit.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0815"></a>`docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-real-checkpoint24.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0816"></a>`docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-seam-1.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0817"></a>`docs/review/route/packing/p5/320-p18-advance.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0818"></a>`docs/review/route/packing/p5/320-p24-advance.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0819"></a>`docs/review/route/packing/p5/320-p24-close.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0820"></a>`docs/review/route/packing/p5/320-p24-reduced-stable.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0821"></a>`docs/review/route/packing/p5/320-p24-stable.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0822"></a>`docs/review/route/packing/p5/390-p18-advance.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0823"></a>`docs/review/route/packing/p5/390-p24-advance.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0824"></a>`docs/review/route/packing/p5/390-p24-close.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0825"></a>`docs/review/route/packing/p5/390-p24-reduced-stable.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0826"></a>`docs/review/route/packing/p5/390-p24-stable.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0827"></a>`docs/review/route/packing/p5/packing-route-p5-reduced.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0828"></a>`docs/review/route/packing/p5/packing-route-p5-synced.mp4` | `archive-before-godot-only-cleanup` |
| <a id="archive-0829"></a>`docs/review/route/packing/packing-320x568-compare.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0830"></a>`docs/review/route/packing/packing-390x844-compare.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0831"></a>`docs/review/route/packing/scene-three-tiles.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0832"></a>`docs/review/route/packing/tile-empty-berth-proof.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0833"></a>`docs/review/route/packing/tile-independent-layers.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0834"></a>`docs/review/route/packing/tile-retained-rack.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0835"></a>`docs/review/route/packing/tile-retained-tools.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0836"></a>`docs/review/settings/wechat-art/gameplay-settings-panel-8k.png` | `archive-before-godot-only-cleanup` |
| <a id="archive-0838"></a>`spikes/platform-smoke/README.md` | `archive-before-godot-only-cleanup` |
| <a id="archive-0848"></a>`spikes/wechat-bridge/browser-harness.html` | `archive-before-godot-only-cleanup` |
| <a id="archive-0856"></a>`spikes/wechat-bridge/layout.js` | `archive-before-godot-only-cleanup` |
| <a id="archive-0980"></a>`spikes/wechat-minigame/README.md` | `archive-before-godot-only-cleanup` |
| <a id="archive-1030"></a>`spikes/wechat-minigame/build.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1151"></a>`spikes/wechat-minigame/game.js` | `archive-before-godot-only-cleanup` |
| <a id="archive-1201"></a>`spikes/wechat-minigame/journey.js` | `archive-before-godot-only-cleanup` |
| <a id="archive-1205"></a>`spikes/wechat-minigame/motion-spine.js` | `archive-before-godot-only-cleanup` |
| <a id="archive-1269"></a>`spikes/wechat-minigame/packing-route-assets/manifest.json` | `archive-before-godot-only-cleanup` |
| <a id="archive-1273"></a>`spikes/wechat-minigame/packing-route-motion/manifest.json` | `archive-before-godot-only-cleanup` |
| <a id="archive-1275"></a>`spikes/wechat-minigame/runtime.js` | `archive-before-godot-only-cleanup` |
| <a id="archive-1278"></a>`spikes/wechat-minigame/tests/arrival-record.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1279"></a>`spikes/wechat-minigame/tests/arrival.test.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1281"></a>`spikes/wechat-minigame/tests/browser-harness.html` | `archive-before-godot-only-cleanup` |
| <a id="archive-1298"></a>`spikes/wechat-minigame/tests/navigation-touch.test.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1303"></a>`spikes/wechat-minigame/tests/prepare-arrival-device.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1316"></a>`spikes/wechat-minigame/tests/settings-record.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1322"></a>`spikes/wechat-signal/build.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1330"></a>`spikes/wechat-signal/presentation.js` | `archive-before-godot-only-cleanup` |
| <a id="archive-1410"></a>`spikes/wechat-signal/runtime.js` | `archive-before-godot-only-cleanup` |
| <a id="archive-1411"></a>`spikes/wechat-signal/runtime.test.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1412"></a>`spikes/wechat-signal/tutorial.js` | `archive-before-godot-only-cleanup` |
| <a id="archive-1413"></a>`spikes/working-dock-static/arrival-art.py` | `archive-before-godot-only-cleanup` |
| <a id="archive-1414"></a>`spikes/working-dock-static/arrival-needle.js` | `archive-before-godot-only-cleanup` |
| <a id="archive-1415"></a>`spikes/working-dock-static/arrival-outdoor-art.py` | `archive-before-godot-only-cleanup` |
| <a id="archive-1416"></a>`spikes/working-dock-static/arrival-outdoor.js` | `archive-before-godot-only-cleanup` |
| <a id="archive-1417"></a>`spikes/working-dock-static/arrival.js` | `archive-before-godot-only-cleanup` |
| <a id="archive-1420"></a>`spikes/working-dock-static/bridge-check.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1423"></a>`spikes/working-dock-static/build.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1425"></a>`spikes/working-dock-static/chart-check.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1429"></a>`spikes/working-dock-static/check.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1430"></a>`spikes/working-dock-static/compass-proof.py` | `archive-before-godot-only-cleanup` |
| <a id="archive-1431"></a>`spikes/working-dock-static/compass_art.py` | `archive-before-godot-only-cleanup` |
| <a id="archive-1433"></a>`spikes/working-dock-static/convoy-check.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1437"></a>`spikes/working-dock-static/export-art.py` | `archive-before-godot-only-cleanup` |
| <a id="archive-1438"></a>`spikes/working-dock-static/export-rest.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1440"></a>`spikes/working-dock-static/journey.js` | `archive-before-godot-only-cleanup` |
| <a id="archive-1444"></a>`spikes/working-dock-static/motion-check.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1451"></a>`spikes/working-dock-static/outdoor-build.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1452"></a>`spikes/working-dock-static/outdoor-check.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1453"></a>`spikes/working-dock-static/outdoor-view.js` | `archive-before-godot-only-cleanup` |
| <a id="archive-1751"></a>`spikes/working-dock-static/settings-routes-check.mjs` | `archive-before-godot-only-cleanup` |
| <a id="archive-1753"></a>`spikes/working-dock-static/split-compass.py` | `archive-before-godot-only-cleanup` |
| <a id="archive-1754"></a>`spikes/working-dock-static/view.js` | `archive-before-godot-only-cleanup` |

## 审批总表

| 档位 | 审批范围 | 预计释放 | 文件数 | 未提交 | 执行前提 |
| --- | --- | --- | --- | --- | --- |
| 1 | 1A–1F 旧工程和生成副本 | 66.36 MB | 918 | 294 | 保全独有资料，避开私有配置，修复旧入口 |
| 2 | 2A–2D 附录白名单 | 5.02 MB | 53 | 0 | 2C 随旧宿主退役 |
| 3 | 3A–3D 历史图册及可选终审精简 | 594.37 MB | 783 | 369 | 现行链接同步。3B 单独确认 |
| 4 | 外部依赖待迁移 | 0.00 MB | 221 | 69 | 阶段 1 迁移，现阶段保护 |
| 合计 | 1–3 理论上限 | 665.75 MB | 1754 | 663 | 各组互斥，不含 Git 历史 |

**工作区风险。** 可选清单有 **663 件未提交文件**，档 3B 的 **230 件**全部未提交。当前 HEAD 无法还原未跟踪交付。保护提交和标签应覆盖需保全的工作区成果，忽略文件中须保全的内容另行验证可恢复。逐文件表用粗体标记未提交项。

### 统计与验证

- 盘点 5,427 个文件，共 2,127,786,514 B（2,127.79 MB）。大小为工作树逻辑字节，MB = 1,000,000 B。时间为北京时间文件 mtime，聚合取组内最新。Git 历史、APFS 分配空间与缓存另计。
- 解析 GDScript、场景、资源、项目设置、UID、ESM、Python、清单及本地 Markdown／HTML／CSS 引用。精确路径和保守的名称／后缀匹配分别记录。动态路径用实际导出和清单展开，未确认的候选暂缓。重复用文件 SHA-256 判定。
- 在 `/private/tmp` 运行原始 `sync_assets.mjs`、星图 Godot 草图和大厅演员转换，记录 ESM 解析与实际读入。隔离副本省略整棵 `spikes/`。同步生成 253 项清单，与工作区清单同内容，两边 253 份产物逐项匹配 SHA-256。清单 SHA-256 为 `04b752876ab5e4faa0c4ad1bc2f807459a5765657bb612c341c32e6dbd5cd4d0`。另核对其他 Godot 工具／测试的默认路径和前置导出配方。
- 工作树盘点排除 Git 内部、CodeGraph、依赖与 Python 缓存，`.godot/imported/` 单独核对映射。设置全量再导出、Godot 无头导入、全量功能回归与真机验证留在执行轮。真实用户存档内容不读取。

### A 级保护

- `AGENTS.md`、`LICENSE`、`docs/art-direction/`、`art/style-guide.md`、[锁定产品宣言](../game-design/product/brainstorm/product-manifesto.md)与[首发路线图](../game-design/product/wechat-launch-roadmap.md)。
- `godot/` 场景、脚本、工具、测试和有效导入元数据。`art/backgrounds/`、`art/ui/`、`art/motion/` 和可追溯的生产提示、授权、原件受保护。实际外部依赖见附录 D。
- 实际找到三个名为 `style-anchor-concept.png` 的定稿，分别归陨石立交、拼合星图、星港编队。船舱锚点为 `art/concepts/packing/source.md`、P04 无字母版和定稿回拼，星讯锚点为 `art/concepts/star-letter-weaving/s01/manifest.json` 及双屏首教／选中图。
- `docs/game-design/gameplay/packing/ui-art/details/mobile-controls.png` 是星图签收输入，`godot/tools/sync_assets.mjs:61–64` 实际读入验签。`docs/game-design/gameplay/starport-convoy/ui-art/board.png` 是星港石纹取样原件，见 `art/ui/starport-convoy/build_layers.py:15,167–173` 和 `art/ui/starport-convoy/manifest.json:142`。两份都受 A 级保护。
- `spikes/wechat-minigame/project.private.config.json` 是本机忽略配置，原路径保护。真实存档含 `user://` 全部保护。星图签收、微信旧档行为与今后真机迁移都有保全价值。

## 档位 1 · 废弃 spikes 工程

`spikes/` 全目录 919 个文件，66,362,028 B（66.36 MB）。无 `spikes/` 的隔离同步成功。Godot 两处旧目录命中是 `godot/README.md:64` 的旧入口和 `godot/tools/sync_assets.mjs:341` 的沿革注释。旧浏览器仍有旧宿主测试，素材说明仍有导出脚本链接。逐路径清理以避开私有配置，父目录仍需容纳它。

| 编号 | 路径／用途 | 文件 | 字节 / MB | 最新 mtime | 未提交 / 忽略 | 建议动作 |
| --- | --- | --- | --- | --- | --- | --- |
| 1A | `spikes/wechat-minigame/` | 338 | 22,384,695 B（22.38 MB） | 2026-11-24 23:23 | 237 / 0 | 退役宿主入口、渲染适配、配置模板、生成包或旧回归。归档唯一行为及其来源后，按清单删。 |
| 1B | `spikes/wechat-signal/` | 96 | 2,533,740 B（2.53 MB） | 2026-11-20 21:58 | 8 / 76 | 旧小游戏适配、Canvas 判定交互和独立采集。保全早期存档与提示接口证据后，按清单删。 |
| 1C | `spikes/wechat-jigsaw/` | 71 | 17,997,614 B（18.00 MB） | 2026-11-19 12:04 | 0 / 61 | 退役小游戏适配和预览。保全独有旧存档／输入／布局证据后，按清单删。 |
| 1D | `spikes/wechat-bridge/` | 61 | 2,233,946 B（2.23 MB） | 2026-11-20 21:50 | 2 / 42 | 退役宿主、剖层交互与旧采集。保全旧试跑证据后，按清单删。 |
| 1E | `spikes/working-dock-static/` | 343 | 21,188,876 B（21.19 MB） | 2026-11-23 16:31 | 47 / 296 | 旧船坞壳、一次性生产脚本及预览。先将独有导出与来源链记录入受保护快照，再按清单删。 |
| 1F | `spikes/platform-smoke/` | 9 | 22,592 B（0.02 MB） | 2026-11-09 12:29 | 0 / 0 | 过时的 Web／抖音 Canvas 冒烟。留历史复现资料，按清单删。 |

| 编号 | 已吸收或保留的真源 | 仍独有且须保全的内容 |
| --- | --- | --- |
| 1A | Godot 启动和五站场景，demo/ 共用规则和关卡 | 旧微信宿主胶水、调试入口和存档协议。`outdoor-base/base.jpg`、`arrival-assets/porthole.jpg`、`packing-route-assets/assets/scene_tile.webp` 无仓内同哈希外部成品，先留配方和代表样本。 |
| 1B | `demo/phase-one/signal-levels.js` 及各批题，`signal.js`／`signal-hint.js`，Godot S01 | 独立微信提示保底、S02–S22 入口和旧存档迁移行为存在差异。保全宿主行为和对照记录。 |
| 1C | 星图 `cut-config.json`、`demo/star-chart-puzzle/` 与 Godot 五题 | 原 Canvas 手势、视口、历史恢复和专用 `touch-regression.mjs`。保存复现入口。 |
| 1D | `demo/phase-one/bridge-levels.js`、`demo/bridge-workshop/` 与 Godot B01–B04 | 独立宿主试跑、剖层呈现、布局与测试。归档旧宿主。 |
| 1E | Godot 原生大厅时间轴与 `art/motion/home/` 编辑源 | `export-art.py`、`split-compass.py`、`compass_art.py`、`export-rest.mjs` 仍是已有 Loading 原料的历史来源。`stage.jpg`、`parts.png` 是旧工程独有的生成字节。保护可复现原料与输出样本。 |
| 1F | Godot 微信冒烟列入阶段 1A | `tt-host.mjs` 和 `probe.mjs` 是未移植的旧抖音／Web 探针。归档试验。 |

| 工程 | 媒体／字体／图集 | 目录外同哈希 | 其中有确定保留副本 | 仅旧工程内份数 | 其体积 |
| --- | --- | --- | --- | --- | --- |
| `wechat-minigame` | 165 | 148 | 148 | 17 | 4.87 MB |
| `wechat-signal` | 38 | 38 | 38 | 0 | 0.00 MB |
| `wechat-jigsaw` | 41 | 41 | 41 | 0 | 0.00 MB |
| `wechat-bridge` | 21 | 21 | 21 | 0 | 0.00 MB |
| `working-dock-static` | 161 | 144 | 144 | 17 | 4.11 MB |
| `platform-smoke` | 0 | 0 | 0 | 0 | 0.00 MB |

同哈希确认字节可替换。旧宿主的输入、存档、提示及发布行为仍需单独复验。旧包中的授权存在同字节母本，Spine 母本为 `demo/tools/working-dock-hero/vendor/LICENSE`。四个 `preview/` 随档 1 计量。

### 旧入口与脚本影响

- 更新 `Readme.md:15,25–29`、`AGENTS.md:5–6`、`godot/README.md:64` 和 `docs/dev/` 独立宿主说明，以及旧游戏设计入口。历史发布与真机记录可链接保护快照。详见附录 C。
- `npm --prefix demo test` 有 11 个直接依赖旧宿主的 `.test.js`。包括 `canvas-path.test.js`、`resource-loading.test.js`、`hint-deadline.test.js` 和打包资源检查。混合断言先迁到共享夹具或退出旧入口。
- `demo/tools/star-chart-puzzle-planning/render.py:773` 是旧复现说明。星图 Godot 草图导出仍读取该文件用于摘要，文件受保护。`assets/art/build-packing.mjs:41–42` 和关联素材清单含旧微信映射。

## 档位 2 · 零风险直清

| 编号 | 路径／用途 | 文件 | 字节 / MB | 最新 mtime | 未提交 / 忽略 | 建议动作 |
| --- | --- | --- | --- | --- | --- | --- |
| 2A | Finder 元数据 | 34 | 333,960 B（0.33 MB） | 2026-11-26 10:02 | 0 / 34 | 文件系统生成。确认无被产品读取的路径后，逐个移除。 |
| 2B | 旧浏览器本机验证产物 | 14 | 4,122,670 B（4.12 MB） | 2026-11-27 15:27 | 0 / 14 | 已忽略的 demo/validation 临时输出。留住当前复核和生产源，删除已确认可再生成副本。 |
| 2C | 旧微信专用浏览器测试 | 2 | 13,973 B（0.01 MB） | 2026-11-09 13:04 | 0 / 0 | 仅在退役微信 Web harness 使用、无当前输入或生产台账引用。随档 1 协调退役，清理旧测试入口。 |
| 2D | 历史对比中不再引用的派生 | 3 | 552,880 B（0.55 MB） | 2026-10-30 11:04 | 0 / 0 | 有正证据支持的无消费者副本。留同哈希母版或同目录原成品，删派生。 |

孤立元数据 **0 件**。234 个 `.import`、95 个 `.uid` 均有同路径源文件。`.godot/imported/` 234 个导入主产物均有映射。四个预览目录随档 1。

`assets/art/journal-source/`、`assets/art/reference/` 与 `art/concepts/` 实测分别为 225.38 MB、217.09 MB 和 136.16 MB。审计只确认 3 份营销压缩衍生图可提列，后两处未找到有充分证据的零风险媒体。旧浏览器首页、共享设置和画板工具仍有现行文档或生产清单入口。`demo/render.js` 经 `demo/linked-hint-ui.js` 进入同步的 ESM 闭包。暂缓下列内容，待复核其入口及来源。无精确引用还需有退役、重复或可再生证据。

| 暂缓路径 | 字节 | mtime | Git | 引用及判断 |
| --- | --- | --- | --- | --- |
| `demo/index.html` | 4,798 | 2026-11-09 13:04 | 跟踪 | Godot 无，保留文档 `docs/review/frontend-audit-2026-10-29.md:65`。保留，待确认入口或可再生成来源。 |
| `demo/phase-one/index.html` | 1,830 | 2026-11-09 12:29 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `demo/tests/phase-one-package.test.js:43,48`（另 1 个文件）。保留，待确认入口或可再生成来源。 |
| `demo/starport-convoy/index.html` | 12,702 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `demo/starport-convoy/CONTRACT.md:18`、`docs/game-design/gameplay/starport-convoy/planning/level-design/prototype-levels.md:3`。保留，待确认入口或可再生成来源。 |
| `demo/tools/packing-production-preview/index.html` | 2,479 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/dev/gameplay/packing/README.md:22`、`docs/review/gameplay/packing/production-handoff.md:3`（另 1 个文件），脚本／清单 `assets/art/journal-source/play/packing/drawing-contract.json:76`（另 1 个文件）。保留，待确认入口或可再生成来源。 |
| `assets/art/journal-source/home/handmade/working-dock/transit/source/ringed-planet.png` | 1,322,334 | 2026-11-18 23:18 | **未提交 ??** | Godot 无，有效文档无精确命中。保留，待确认入口或可再生成来源。 |
| `assets/art/journal-source/home/handmade/working-dock/transit/planet.png` | 539,621 | 2026-11-18 23:30 | **未提交 ??** | Godot 无，有效文档无精确命中。保留，待确认入口或可再生成来源。 |
| `assets/art/reference/route-refinement/references/puzzle-island.png` | 2,547,968 | 2026-11-09 12:29 | 跟踪 | Godot 无，有效文档无精确命中。保留，待确认入口或可再生成来源。 |
| `art/concepts/packing/p04-hangar-polished-background.png` | 2,056,654 | 2026-11-23 18:27 | **未提交 ??** | Godot 无，保留文档 `art/backgrounds/packing/hangar-master.md:32`、`art/concepts/packing/source.md:9`。保留，待确认入口或可再生成来源。 |

## 档位 3 · 高体积文档与复核归档

| 范围 | 当前精确体积 | 拟释放 | 精简后保留 | 依据 |
| --- | --- | --- | --- | --- |
| `docs/review/` | 712,841,609 B（712.84 MB） | 554,380,988 B（554.38 MB） | 158,460,621 B（158.46 MB） | 3A 与 3B。Finder 元数据另计档 2 |
| Loading／Home／选关／五站＋设置现行 Godot 证据 | 385,707,779 B（385.71 MB） | 268,966,913 B（268.97 MB） | 116,740,866 B（116.74 MB） | 保留签收、代表图、验证 JSON、时标和哈希 |
| 3A · 旧宿主、历史轮次和设置 8K 过程附件 | 285,414,075 B（285.41 MB） | 285,414,075 B（285.41 MB） | 保留旧 README／JSON、授权、母版及实机证据 | 逐路径清理旧媒介 |
| `docs/game-design/` | 485,677,685 B（485.68 MB） | 39,984,522 B（39.98 MB） | 445,693,163 B（445.69 MB） | 3C 和 3D。Finder 元数据另计档 2 |
| 3C · Loading／设置、星港旧画面 | 29,052,488 B（29.05 MB） | 29,052,488 B（29.05 MB） | 明确的旧对照及生产取样原件 | 迁移链接至原生证据 |
| 3D · 同字节重复大图 | 10,932,034 B（10.93 MB） | 10,932,034 B（10.93 MB） | 每组一个原件 | 合并链接，保留不同状态语义 |

**建议先精简旧档。** 保留完整 Godot 终审附件时，3A／3C／3D 范围为 325,398,597 B（325.40 MB）。3B 可另释放 268,966,913 B（268.97 MB），全部涉及未提交终审附件，单独拍板。3A 可以全清列出的历史媒介，保留原始台账、实机证据、授权、母版与当前说明。较轻选项仅合并 3D 同哈希重复，或仅移除 3A 的 6 支旧 MP4（6.73 MB）。

`docs/review/` 共有 19 个 MP4，合计 30,619,275 B（30.62 MB），单支最大 3,013,242 B，原像素 PNG 合计 660.85 MB。体积主要来自 PNG，星港单张接触表超过 8 MB。8K 旧设置图单列，确认同目录两档图和透明母版足以复现后再批。

- Loading 和 Home 保留现行 Godot 说明、验收回执与 `home-390.png`。更多双屏原图记录于既往临时输出。选关保留两档船舱代表及其余四站验收入口。
- 船舱保留开发交接和两份 Godot 专项复核、旧 iOS `ios-mirror-*` 的唯一实机存档恢复证据。星讯当前双尺寸有声录屏位于 `runtime/s01-auto-read-dual-size.mp4`，随 README 保留。
- 立交保留双屏像素、B04 盘面、分页及失败、四张接触表与两支有声代表。星图保留 J04 双屏编辑、J01/J04 成果与接触表。编队保留双屏 C01/C24、失败／减动效与 A/B/C 有声代表。全部现行验证 JSON、声音时标和来源哈希保留。
- Loading／设置旧图册先换原生同状态证据。星港 C02/C24 保留 Godot 规格引用的旧页对照代表。独立玩法研究、伙伴、相册和跨星移动仍有独立证据或缺同状态替换，暂留。

## 档位 4 · 阶段 1 单源收拢

| 路径 | 直接或传递依赖 | 前置配方／来源 | 体积 | 主要用途 |
| --- | --- | --- | --- | --- |
| `demo/` | 72 | 11 | 2,120,648 B（2.12 MB） | 交互 ESM 闭包、关卡、导出工具、夹具、两站资源 |
| `assets/art/` | 40 | 82 | 92,582,946 B（92.58 MB） | 设置、星讯、星图、起飞、进港与暖光大厅来源 |
| `assets/fonts/` | 5 | 8 | 668,628 B（0.67 MB） | 在用字体、授权及再生台账 |
| `assets/audio/` | 3 | 0 | 327,303 B（0.33 MB） | 船舱音乐与满载反馈 |

- 关卡与测试真源收拢至 `godot/`。保留 P01–P60 编号、章节、关卡有效性与 P31–P40 金标，保留 C01–C24 的逐拍对照，星图保留切图数据与旧档合同。外部调用点详见附录 D。
- 签收原图、派生配方、裁切、提示词和授权收拢至 `art/`。`settings-*.png` 仍依赖 `assets/art/build-journal.mjs` 的整套生产导出。拆出 Godot 六项设置输入后复算闭包。
- 关键入口为 `godot/tests/packing_attempt_test.gd:77`、`packing_motion_test.gd:206`、`chart_attempt_test.gd:24`、`convoy_parity.mjs:8–15`、`godot/tools/star_chart_board_draft.py:16–23,364,736` 和 `export_packing_route_ui.mjs:4–5`。

### 阶段 1B-lite 单源收拢记录

**2026-11-27 · 已完成收拢。** 以 Git `ad873430` 和阶段 0 的 253 项产物为冻结基线。附录 D 的 221 项全部核对，153 个旧路径对应新的主源，68 个旧闭包入口经剥离退出。另两处文档生产原件逐字节复制到 `art/source/`。原 `demo/`、`assets/` 与文档图片保留。

船舱 P01–P60、五站选关目录、陨石立交、星讯、星港及星图设计数据保持序列化数据。船舱和星讯从各自旧入口提取可审阅的关卡数据，精简旧 Canvas 主流程的传递导入。星港保留对照模型和存档协议，双端逐拍比较。设置只读取经签收的六个 PNG；源裁切、提示与哈希由独立的设置清单记录。

已签收的星图清单和三项含历史来源文字的运行资源保持原字节。新签收映射将每个历史标识指向现行艺术原件或签收工具快照。运行时与构建只读取当前主源或本地生成物。

#### 新主源按目录统计

| 目录 | 新增文件 | 逻辑体积 | 用途 |
| --- | --- | --- | --- |
| `art/audio/` | 10 | 482,839 B（0.48 MB） | 船舱音乐、音效和来源配方 |
| `art/fonts/` | 21 | 1,255,159 B（1.26 MB） | 生产字体、授权、字形与来源工具 |
| `art/reference/` | 4 | 1,388,370 B（1.39 MB） | 设置提示与船舱配方直接引用的参考 |
| `art/source/` | 100 | 81,605,611 B（81.61 MB） | 无转码的原件与导出件、两张文档生产原件、签收映射与历史工具快照 |
| `art/ui/settings/` | 8 | 56,060 B（0.06 MB） | 六项 PNG、签收清单和说明 |
| `godot/source/` | 14 | 552,182 B（0.55 MB） | 关卡、规则对照、规划数据和夹具 |
| 合计 | 157 | 85,340,221 B（85.34 MB） | Godot 生成缓存另计 |

#### 同步、导入与回归

| 验收 | 执行证据 |
| --- | --- |
| 静态路径检查 | Godot 工具、测试、场景、共用代码、应用与产物清单中，对三个旧目录的可执行输入引用为 0。保留的旧路径文字来自历史注释、签收资料或题目证据。 |
| 253 项产物 | 原工作区与隔离副本均逐项匹配基线 SHA-256。生成清单自身的来源字段更新到 Godot 和 art，清单不计入这 253 项。 |
| 隔离副本 | 根目录只有 godot/ 与 art/，首次同步前无 godot/assets/。Node 与 Python 文件追踪无旧目录读取。星图签收复核覆盖 76 项哈希、20 个透明切件和 16 张证明图。 |
| Godot 导入 | 在空缓存隔离副本按阶段 0 的诊断验收口径临时关闭并行导入，完整导入退出 0，再用默认配置复跑退出 0。234 个有效 .import 和 95 个有效 .uid，孤立 0。 |
| Godot 全量回归 | 25/25 个原生测试及星港 parity 退出 0。对照 24 关、32 个反例、56 个夹具和 322 个合法帧。保留既有退出资源诊断及测试主动触发的存档保护提示。 |
| 辅助工具 | 五站数据和星图规划导出序列化对照通过。星图两张校验草图、八张结构线框、船舱航线图集在同工具环境中与迁移前生成物逐字节一致。 |

本轮保持产品宣言中的确定性因果与安全试错。原有局面、规则、存档恢复、出发与返航行为通过同一批产物哈希、隔离局内用例与星港对照验证。微信真机冒烟仍属于阶段 1A。

#### 旧目录可退役评估

| 目录 | 盘点件数 | 工作区逻辑体积 | 下轮清理边界 |
| --- | --- | --- | --- |
| `demo/` | 587 | 24,810,255 B（24.81 MB） | 对 Godot 可脱离。旧网页历史入口、研究复现、共享证据测试和 art/motion/route 的 Spine 预览工具仍有调用。 |
| `assets/` | 793 | 455,468,086 B（455.47 MB） | 对 Godot 可脱离。旧网页资源、历史文档图例、制作工具与其他许可记录仍有读入；本轮保留完整目录。 |

可批准停用的 Godot 输入链见下方逐项映射。整目录删除前需把旧网页入口、流程文档、可执行研究证据与剩余授权作相应归档处理。其中 `art/motion/route/shared/preview.mjs`、`art/motion/route/packing/check.mjs` 仍使用旧 Canvas Spine 流程。

#### 221 项与两处文档输入逐路径映射

<details>
<summary>展开迁移和解绑清单（223 个旧路径）</summary>

| 旧路径 | 旧大小（B） | 当前主源或解绑结果 |
| --- | --- | --- |
| `assets/art/build-journal.mjs` | 5,670 | 旧 Web 全量导出/预算入口；当前 Godot 同步使用已签收资源，不迁移旧生产入口。 |
| `assets/art/build-packing.mjs` | 10,964 | 旧 Web 全量导出/预算入口；当前 Godot 同步使用已签收资源，不迁移旧生产入口。 |
| `assets/art/journal-native/crumpled-paper.jpg` | 57,028 | `art/source/shared/exports/crumpled-paper.jpg` |
| `assets/art/journal-native/manifest.json` | 27,783 | `art/ui/settings/manifest.json` |
| `assets/art/journal-native/play-sky.jpg` | 95,961 | `art/source/shared/exports/play-sky.jpg` |
| `assets/art/journal-native/settings-compass-thumb.png` | 9,416 | `art/ui/settings/settings-compass-thumb.png` |
| `assets/art/journal-native/settings-green-track.png` | 11,469 | `art/ui/settings/settings-green-track.png` |
| `assets/art/journal-native/settings-restart.png` | 4,982 | `art/ui/settings/settings-restart.png` |
| `assets/art/journal-native/settings-resume.png` | 8,028 | `art/ui/settings/settings-resume.png` |
| `assets/art/journal-native/settings-rules.png` | 5,816 | `art/ui/settings/settings-rules.png` |
| `assets/art/journal-native/settings-saddle-track.png` | 11,226 | `art/ui/settings/settings-saddle-track.png` |
| `assets/art/journal-source/album/handmade/journal-paper.png` | 2,611,442 | `art/source/album/handmade/journal-paper.png` |
| `assets/art/journal-source/album/handmade/mint-postcard.png` | 3,466,492 | `art/source/album/handmade/mint-postcard.png` |
| `assets/art/journal-source/album/handmade/planet-watercolors.png` | 3,688,852 | `art/source/album/handmade/planet-watercolors.png` |
| `assets/art/journal-source/friends/handmade/crumpled-paper.png` | 2,955,323 | `art/source/friends/handmade/crumpled-paper.png` |
| `assets/art/journal-source/friends/handmade/journal-components.png` | 2,377,867 | `art/source/friends/handmade/journal-components.png` |
| `assets/art/journal-source/friends/handmade/portraits/buddy-04.png` | 2,904,271 | `art/source/friends/handmade/portraits/buddy-04.png` |
| `assets/art/journal-source/friends/handmade/portraits/buddy-08.png` | 2,758,699 | `art/source/friends/handmade/portraits/buddy-08.png` |
| `assets/art/journal-source/friends/handmade/portraits/buddy-12.png` | 2,742,767 | `art/source/friends/handmade/portraits/buddy-12.png` |
| `assets/art/journal-source/friends/handmade/portraits/buddy-16.png` | 2,681,137 | `art/source/friends/handmade/portraits/buddy-16.png` |
| `assets/art/journal-source/friends/handmade/portraits/buddy-19.png` | 2,787,295 | `art/source/friends/handmade/portraits/buddy-19.png` |
| `assets/art/journal-source/friends/handmade/portraits/buddy-25.png` | 2,714,872 | `art/source/friends/handmade/portraits/buddy-25.png` |
| `assets/art/journal-source/friends/prompts.json` | 9,156 | `art/source/friends/prompts.json` |
| `assets/art/journal-source/home/handmade/approved-lobby-reference.png` | 2,504,509 | `art/source/home/handmade/approved-lobby-reference.png` |
| `assets/art/journal-source/home/handmade/approved-lobby-reference.source.json` | 245 | `art/source/home/handmade/approved-lobby-reference.source.json` |
| `assets/art/journal-source/home/handmade/lobby-material-components.png` | 2,826,933 | `art/source/home/handmade/lobby-material-components.png` |
| `assets/art/journal-source/home/handmade/lobby-material-components.source.json` | 1,479 | `art/source/home/handmade/lobby-material-components.source.json` |
| `assets/art/journal-source/home/handmade/working-dock/hero/audio/cloth.wav` | 8,684 | `art/audio/packing/cloth.wav` |
| `assets/art/journal-source/home/handmade/working-dock/life/OFL.txt` | 4,350 | `art/fonts/storybook-OFL.txt` |
| `assets/art/journal-source/home/handmade/working-dock/life/dock-display.ttf` | 12,568 | `art/fonts/dock-display.ttf` |
| `assets/art/journal-source/home/handmade/working-dock/life/manifest.json` | 8,111 | `art/source/home/handmade/working-dock/life/manifest.json` |
| `assets/art/journal-source/home/handmade/working-dock/life/source/font.json` | 466 | `art/source/home/handmade/working-dock/life/source/font.json` |
| `assets/art/journal-source/loading/brass-compass/type/arrival.ttf` | 11,336 | `art/fonts/arrival.ttf` |
| `assets/art/journal-source/play/bridge-workshop/manifest.json` | 19,941 | `art/source/bridge-workshop/manifest.json` |
| `assets/art/journal-source/play/bridge-workshop/production/bridge-journal.ttf` | 123,492 | `art/fonts/bridge-workshop/bridge-journal.ttf` |
| `assets/art/journal-source/play/bridge-workshop/production/guide-01-320.png` | 146,189 | `art/source/bridge-workshop/production/guide-01-320.png` |
| `assets/art/journal-source/play/bridge-workshop/production/guide-02-320.png` | 144,681 | `art/source/bridge-workshop/production/guide-02-320.png` |
| `assets/art/journal-source/play/bridge-workshop/production/guide-03-320.png` | 147,702 | `art/source/bridge-workshop/production/guide-03-320.png` |
| `assets/art/journal-source/play/handmade/approved-dual.png` | 2,629,515 | `art/source/handmade/approved-dual.png` |
| `assets/art/journal-source/play/handmade/single-ui.png` | 2,443,273 | `art/source/handmade/single-ui.png` |
| `assets/art/journal-source/play/handmade/watercolor-sky.png` | 2,876,010 | `art/source/handmade/watercolor-sky.png` |
| `assets/art/journal-source/play/packing/draw.mjs` | 27,232 | `art/source/packing/draw.mjs` |
| `assets/art/journal-source/play/packing/drawing-contract.json` | 7,924 | `art/source/packing/drawing-contract.json` |
| `assets/art/journal-source/play/packing/manifest.json` | 5,203 | `art/source/packing/manifest.json` |
| `assets/art/journal-source/play/packing/prompts.json` | 2,198 | `art/source/packing/prompts.json` |
| `assets/art/journal-source/play/packing/resource-spec.json` | 21,767 | `art/source/packing/resource-spec.json` |
| `assets/art/journal-source/play/packing/single-shell.png` | 1,692,630 | `art/source/packing/single-shell.png` |
| `assets/art/journal-source/play/packing/takeoff/README.md` | 3,185 | `art/source/packing/takeoff/README.md` |
| `assets/art/journal-source/play/packing/takeoff/compose_takeoff.py` | 2,195 | `art/audio/packing/compose_takeoff.py` |
| `assets/art/journal-source/play/packing/takeoff/ship_distant_single.png` | 41,171 | `art/source/packing/takeoff/ship_distant_single.png` |
| `assets/art/journal-source/play/packing/takeoff/ship_distant_wide.png` | 35,016 | `art/source/packing/takeoff/ship_distant_wide.png` |
| `assets/art/journal-source/play/packing/takeoff/sky_breakout.png` | 1,560,923 | `art/source/packing/takeoff/sky_breakout.png` |
| `assets/art/journal-source/play/packing/takeoff/steam_puff.png` | 21,487 | `art/source/packing/takeoff/steam_puff.png` |
| `assets/art/journal-source/play/packing/takeoff/takeoff.wav` | 132,044 | `art/audio/packing/takeoff.wav` |
| `assets/art/journal-source/play/packing/typography/packing-journal.ttf` | 242,712 | `art/fonts/packing/packing-journal.ttf` |
| `assets/art/journal-source/play/packing/typography/source.json` | 7,193 | `art/source/packing/typography/source.json` |
| `assets/art/journal-source/play/packing/ui-materials.png` | 2,306,687 | `art/source/packing/ui-materials.png` |
| `assets/art/journal-source/play/packing/ui-materials.source.json` | 640 | `art/source/packing/ui-materials.source.json` |
| `assets/art/journal-source/play/packing/wide-shell.png` | 2,010,464 | `art/source/packing/wide-shell.png` |
| `assets/art/journal-source/play/prompts.json` | 2,947 | `art/source/prompts.json` |
| `assets/art/journal-source/play/star-chart-puzzle/cut-config.json` | 46,906 | `art/source/star-chart-puzzle/cut-config.json` |
| `assets/art/journal-source/play/star-chart-puzzle/design-data.mjs` | 28,786 | `art/source/star-chart-puzzle/design-data.mjs` |
| `assets/art/journal-source/play/star-chart-puzzle/design-transactions.mjs` | 9,649 | `art/source/star-chart-puzzle/design-transactions.mjs` |
| `assets/art/journal-source/play/star-chart-puzzle/design-validation.mjs` | 22,094 | `art/source/star-chart-puzzle/design-validation.mjs` |
| `assets/art/journal-source/play/star-chart-puzzle/j01.png` | 2,958,131 | `art/source/star-chart-puzzle/j01.png` |
| `assets/art/journal-source/play/star-chart-puzzle/j03.png` | 3,254,605 | `art/source/star-chart-puzzle/j03.png` |
| `assets/art/journal-source/play/star-chart-puzzle/j04.png` | 3,062,914 | `art/source/star-chart-puzzle/j04.png` |
| `assets/art/journal-source/play/star-chart-puzzle/j07.png` | 3,058,434 | `art/source/star-chart-puzzle/j07.png` |
| `assets/art/journal-source/play/star-chart-puzzle/j21.png` | 3,435,952 | `art/source/star-chart-puzzle/j21.png` |
| `assets/art/journal-source/play/star-chart-puzzle/ui/journal.ttf` | 185,824 | `art/fonts/star-chart-puzzle/journal.ttf` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/README.md` | 5,345 | `art/source/star-letter-weaving/finish-components/README.md` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/copper-clip.png` | 1,661 | `art/source/star-letter-weaving/finish-components/copper-clip.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-disabled.png` | 3,646 | `art/source/star-letter-weaving/finish-components/leather-tool-disabled.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-pressed.png` | 5,019 | `art/source/star-letter-weaving/finish-components/leather-tool-pressed.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool.png` | 10,067 | `art/source/star-letter-weaving/finish-components/leather-tool.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/manifest.json` | 8,529 | `art/source/star-letter-weaving/finish-components/manifest.json` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-0-moon.png` | 1,598 | `art/source/star-letter-weaving/finish-components/symbol-0-moon.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-1-sun.png` | 948 | `art/source/star-letter-weaving/finish-components/symbol-1-sun.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-2-star.png` | 1,495 | `art/source/star-letter-weaving/finish-components/symbol-2-star.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-3-waves.png` | 1,245 | `art/source/star-letter-weaving/finish-components/symbol-3-waves.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-4-leaf.png` | 1,770 | `art/source/star-letter-weaving/finish-components/symbol-4-leaf.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-5-diamond.png` | 1,251 | `art/source/star-letter-weaving/finish-components/symbol-5-diamond.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-hint.png` | 2,238 | `art/source/star-letter-weaving/finish-components/tool-hint.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-read.png` | 1,030 | `art/source/star-letter-weaving/finish-components/tool-read.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-undo.png` | 1,029 | `art/source/star-letter-weaving/finish-components/tool-undo.png` |
| `assets/art/journal-source/play/star-letter-weaving/review-materials.png` | 2,441,014 | `art/source/star-letter-weaving/review-materials.png` |
| `assets/art/journal-source/play/star-letter-weaving/review-materials.prompt.md` | 2,124 | `art/source/star-letter-weaving/review-materials.prompt.md` |
| `assets/art/journal-source/route/handmade/components.png` | 620,315 | `art/source/route/handmade/components.png` |
| `assets/art/journal-source/route/handmade/islands.png` | 2,794,237 | `art/source/route/handmade/islands.png` |
| `assets/art/journal-source/route/handmade/ring-planet.png` | 1,569,987 | `art/source/route/handmade/ring-planet.png` |
| `assets/art/journal-source/settings/asset-manifest.json` | 13,035 | `art/source/settings/asset-manifest.json` |
| `assets/art/journal-source/settings/handmade/action-book.webp` | 53,962 | `art/source/settings/handmade/action-book.webp` |
| `assets/art/journal-source/settings/handmade/action-restart.webp` | 51,744 | `art/source/settings/handmade/action-restart.webp` |
| `assets/art/journal-source/settings/handmade/action-rocket.webp` | 47,606 | `art/source/settings/handmade/action-rocket.webp` |
| `assets/art/journal-source/settings/handmade/brass-lever-handle.webp` | 58,392 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/brass-lever-mount.webp` | 103,104 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/close-key.webp` | 6,874 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/compass-frame.webp` | 200,344 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/compass-plaque.webp` | 36,226 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/compass-primary.webp` | 42,634 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/compass-secondary.webp` | 21,310 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/compass-switch-thumb.webp` | 58,816 | `art/source/settings/handmade/compass-switch-thumb.webp` |
| `assets/art/journal-source/settings/handmade/compass-switches.webp` | 33,796 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/controls.png` | 1,684,382 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/dock-clipboard.webp` | 464,198 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/green-switch-track.webp` | 139,708 | `art/source/settings/handmade/green-switch-track.webp` |
| `assets/art/journal-source/settings/handmade/instrument-toggle-handle.webp` | 90,396 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/instrument-toggle-plate.webp` | 238,508 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/instrument-window-dark.webp` | 77,502 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/panel.png` | 2,188,118 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/recessed-compass-frame.webp` | 470,204 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/journal-source/settings/handmade/saddle-switch-track.webp` | 151,408 | `art/source/settings/handmade/saddle-switch-track.webp` |
| `assets/art/journal-source/settings/prompts.json` | 25,567 | `art/source/settings/prompts.json` |
| `assets/art/reference/packing-sample/component-assets/partners.png` | 1,243,323 | `art/reference/packing-sample/component-assets/partners.png` |
| `assets/art/reference/packing-sample/fixed-component-inputs.json` | 2,916 | `art/reference/packing-sample/fixed-component-inputs.json` |
| `assets/art/reference/settings/compass-menu-lettering-reference.png` | 1,466,491 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/reference/settings/compass-menu-user-reference.png` | 4,052,437 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/reference/settings/dock-menu-lever-reference.png` | 1,663,241 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/reference/settings/instrument-lit-window-reference.png` | 217,581 | 仅服务旧 Web 设置面板或已替代控件，不属于六项有效设置 PNG 的来源闭包。 |
| `assets/art/reference/settings/leather-switch-user-reference.png` | 24,806 | `art/reference/settings/leather-switch-user-reference.png` |
| `assets/art/reference/settings/menu-actions-user-reference.png` | 117,325 | `art/reference/settings/menu-actions-user-reference.png` |
| `assets/art/resource-budget.mjs` | 19,531 | 旧 Web 全量导出/预算入口；当前 Godot 同步使用已签收资源，不迁移旧生产入口。 |
| `assets/audio/level-complete.mp3` | 24,813 | `art/audio/level-complete.mp3` |
| `assets/audio/quiet-orbit.mp3` | 151,245 | `art/audio/quiet-orbit.mp3` |
| `assets/audio/star-voyage.mp3` | 151,245 | `art/audio/star-voyage.mp3` |
| `assets/fonts/OFL.txt` | 5,171 | `art/fonts/OFL.txt` |
| `assets/fonts/add-settings-glyph.py` | 2,937 | `art/fonts/add-settings-glyph.py` |
| `assets/fonts/build-storybook-subset.py` | 3,415 | `art/fonts/build-storybook-subset.py` |
| `assets/fonts/build-subset.py` | 2,319 | `art/fonts/build-subset.py` |
| `assets/fonts/journal-glyphs.txt` | 2,090 | `art/fonts/journal-glyphs.txt` |
| `assets/fonts/manifest.json` | 24,325 | `art/fonts/manifest.json` |
| `assets/fonts/star-journal.ttf` | 295,384 | `art/fonts/star-journal.ttf` |
| `assets/fonts/starport-convoy/OFL.txt` | 5,171 | `art/fonts/starport-convoy/OFL.txt` |
| `assets/fonts/starport-convoy/manifest.json` | 7,245 | `art/fonts/starport-convoy/manifest.json` |
| `assets/fonts/starport-convoy/starport-journal.ttf` | 242,952 | `art/fonts/starport-convoy/starport-journal.ttf` |
| `assets/fonts/storybook-OFL.txt` | 4,350 | `art/fonts/storybook-OFL.txt` |
| `assets/fonts/storybook-display.ttf` | 72,484 | `art/fonts/storybook-display.ttf` |
| `assets/fonts/storybook-glyphs.txt` | 785 | `art/fonts/storybook-glyphs.txt` |
| `demo/art-assets.js` | 2,987 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/assets/packing/cabin/single-shell.png` | 214,099 | `art/source/packing/exports/cabin/single-shell.png` |
| `demo/assets/packing/cabin/wide-shell.png` | 222,217 | `art/source/packing/exports/cabin/wide-shell.png` |
| `demo/assets/packing/manifest.json` | 78,693 | `art/source/packing/exports/manifest.json` |
| `demo/assets/packing/partners/cloth.png` | 1,280 | `art/source/packing/exports/partners/cloth.png` |
| `demo/assets/packing/ui/leather-button.png` | 66,062 | `art/source/packing/exports/ui/leather-button.png` |
| `demo/assets/packing/ui/packing-journal.ttf` | 242,712 | `art/fonts/packing/packing-journal.ttf` |
| `demo/assets/packing/ui/paper-panel.png` | 24,900 | `art/source/packing/exports/ui/paper-panel.png` |
| `demo/assets/packing/ui/pocket-panel.png` | 88,980 | `art/source/packing/exports/ui/pocket-panel.png` |
| `demo/assets/star-letter-weaving/card-back-stars.jpg` | 130,515 | `art/source/star-letter-weaving/exports/card-back-stars.jpg` |
| `demo/assets/star-letter-weaving/envelope-emblem.jpg` | 141,579 | `art/source/star-letter-weaving/exports/envelope-emblem.jpg` |
| `demo/assets/star-letter-weaving/manifest.json` | 6,888 | `art/source/star-letter-weaving/exports/manifest.json` |
| `demo/assets/star-letter-weaving/warm-paper.jpg` | 99,800 | `art/source/star-letter-weaving/exports/warm-paper.jpg` |
| `demo/canvas-path.js` | 3,669 | `godot/source/canvas-path.js` |
| `demo/core.js` | 15,263 | 旧浏览器规则/存档/引导闭包不被 Godot 导出器消费；船舱完整可序列化数据已物化到 godot/source/packing-campaign.js，原生规则、提示和隔离存档由 Godot packing_attempt.gd 及测试维护。旧文件仍保留，不迁移浏览器适配实现。 |
| `demo/crew-family-data.js` | 2,698 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/crew-family-materials.js` | 2,328 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/crew-l-sample.js` | 2,047 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/crew-surface.js` | 4,433 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/fusion-lab/signal-rules.js` | 7,914 | 信号牌组常量与规则版本已物化进 godot/source/phase-one/signal-levels.js，运行规则由 Godot signal_attempt.gd 执行；旧浏览器模拟器不属于本次原生构建或 parity 输入。旧文件仍保留。 |
| `demo/journal-art.js` | 6,243 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/journal-atmosphere.js` | 12,183 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/journal-collections.js` | 21,139 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/journal-home-view.js` | 6,687 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/journal-home.js` | 6,772 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/journal-navigation.js` | 1,211 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/journal-ui.js` | 50,993 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/levels.js` | 8,997 | `godot/source/packing-campaign.js` |
| `demo/linked-campaign-data.js` | 11,596 | `godot/source/packing-campaign.js` |
| `demo/linked-clutch.js` | 3,777 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/linked-creature.js` | 1,545 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/linked-dock.js` | 5,900 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/linked-feel.js` | 10,454 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/linked-guide.js` | 4,662 | 旧浏览器规则/存档/引导闭包不被 Godot 导出器消费；船舱完整可序列化数据已物化到 godot/source/packing-campaign.js，原生规则、提示和隔离存档由 Godot packing_attempt.gd 及测试维护。旧文件仍保留，不迁移浏览器适配实现。 |
| `demo/linked-hint-ui.js` | 4,820 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/linked-hint.js` | 11,115 | 旧浏览器规则/存档/引导闭包不被 Godot 导出器消费；船舱完整可序列化数据已物化到 godot/source/packing-campaign.js，原生规则、提示和隔离存档由 Godot packing_attempt.gd 及测试维护。旧文件仍保留，不迁移浏览器适配实现。 |
| `demo/linked-materials.js` | 7,687 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/linked-ui.js` | 17,587 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/package.json` | 620 | `godot/source/package.json` |
| `demo/packing-art.js` | 4,726 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/packing-campaign.js` | 756 | `godot/source/packing-campaign.js` |
| `demo/packing-draw.js` | 41,052 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/packing-hangar.js` | 4,408 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/packing-plush.js` | 8,746 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/packing-route-badges.js` | 7,625 | `godot/source/packing-route-badges.js` |
| `demo/packing-route-spine-data.js` | 10,622 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/packing-route-spine.js` | 5,091 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/packing-route-trim.js` | 6,427 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/packing-route.js` | 12,127 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/packing-storage.js` | 12,942 | 旧浏览器规则/存档/引导闭包不被 Godot 导出器消费；船舱完整可序列化数据已物化到 godot/source/packing-campaign.js，原生规则、提示和隔离存档由 Godot packing_attempt.gd 及测试维护。旧文件仍保留，不迁移浏览器适配实现。 |
| `demo/packing-view.js` | 9,446 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/phase-one/bridge-levels.js` | 4,074 | `godot/source/phase-one/bridge-levels.js` |
| `demo/phase-one/route-data.js` | 28,246 | `godot/source/phase-one/route-data.js` |
| `demo/phase-one/signal-levels.js` | 8,406 | `godot/source/phase-one/signal-levels.js` |
| `demo/phase-one/signal-levels/s05-s07.js` | 6,714 | `godot/source/phase-one/signal-levels.js` |
| `demo/phase-one/signal-levels/s08-s11.js` | 17,805 | `godot/source/phase-one/signal-levels.js` |
| `demo/phase-one/signal-levels/s12-s14.js` | 13,567 | `godot/source/phase-one/signal-levels.js` |
| `demo/phase-one/signal-levels/s15-s18.js` | 18,245 | `godot/source/phase-one/signal-levels.js` |
| `demo/phase-one/signal-levels/s19-s22.js` | 19,668 | `godot/source/phase-one/signal-levels.js` |
| `demo/production-campaign.js` | 2,646 | `godot/source/packing-campaign.js` |
| `demo/relay-campaign-data.js` | 12,734 | `godot/source/packing-campaign.js` |
| `demo/render.js` | 41,404 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/resource-loading.js` | 7,900 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/settings-art.js` | 1,762 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/settings-panel.js` | 11,689 | 旧 Canvas 界面/素材装配依赖曾随 packing-campaign 的 production-campaign 导入链加载；Godot 仅消费已物化的关卡数据，原生场景和 art 生产素材另有独立输入。此模块未被新的 Godot 数据/工具闭包引用，不重复迁入；旧文件仍保留。 |
| `demo/star-chart-puzzle/art.js` | 4,907 | `godot/source/star-chart-puzzle/art.js` |
| `demo/starport-convoy/art.js` | 5,407 | 旧浏览器启动、宿主或 Canvas 表现层不属于原生运行入口；24 关、规则模型、存档参考实现已单独迁入 godot/source/starport-convoy/ 供目录导出与 parity 使用，原生表现由 Godot 场景负责。旧文件仍保留。 |
| `demo/starport-convoy/audio.js` | 5,407 | 旧浏览器启动、宿主或 Canvas 表现层不属于原生运行入口；24 关、规则模型、存档参考实现已单独迁入 godot/source/starport-convoy/ 供目录导出与 parity 使用，原生表现由 Godot 场景负责。旧文件仍保留。 |
| `demo/starport-convoy/boot.js` | 502 | 旧浏览器启动、宿主或 Canvas 表现层不属于原生运行入口；24 关、规则模型、存档参考实现已单独迁入 godot/source/starport-convoy/ 供目录导出与 parity 使用，原生表现由 Godot 场景负责。旧文件仍保留。 |
| `demo/starport-convoy/index.html` | 12,702 | 旧浏览器启动、宿主或 Canvas 表现层不属于原生运行入口；24 关、规则模型、存档参考实现已单独迁入 godot/source/starport-convoy/ 供目录导出与 parity 使用，原生表现由 Godot 场景负责。旧文件仍保留。 |
| `demo/starport-convoy/levels.js` | 22,655 | `godot/source/starport-convoy/levels.js` |
| `demo/starport-convoy/model.js` | 10,686 | `godot/source/starport-convoy/model.js` |
| `demo/starport-convoy/play.js` | 30,762 | 旧浏览器启动、宿主或 Canvas 表现层不属于原生运行入口；24 关、规则模型、存档参考实现已单独迁入 godot/source/starport-convoy/ 供目录导出与 parity 使用，原生表现由 Godot 场景负责。旧文件仍保留。 |
| `demo/starport-convoy/preferences.js` | 1,691 | 旧浏览器启动、宿主或 Canvas 表现层不属于原生运行入口；24 关、规则模型、存档参考实现已单独迁入 godot/source/starport-convoy/ 供目录导出与 parity 使用，原生表现由 Godot 场景负责。旧文件仍保留。 |
| `demo/starport-convoy/renderer.js` | 11,357 | 旧浏览器启动、宿主或 Canvas 表现层不属于原生运行入口；24 关、规则模型、存档参考实现已单独迁入 godot/source/starport-convoy/ 供目录导出与 parity 使用，原生表现由 Godot 场景负责。旧文件仍保留。 |
| `demo/starport-convoy/storage.js` | 2,361 | `godot/source/starport-convoy/storage.js` |
| `demo/storage.js` | 6,493 | 旧浏览器规则/存档/引导闭包不被 Godot 导出器消费；船舱完整可序列化数据已物化到 godot/source/packing-campaign.js，原生规则、提示和隔离存档由 Godot packing_attempt.gd 及测试维护。旧文件仍保留，不迁移浏览器适配实现。 |
| `demo/tests/fixtures/levels-31-40.json` | 52,073 | `godot/source/tests/fixtures/levels-31-40.json` |
| `demo/tools/build-starport-convoy-font.py` | 2,025 | `art/fonts/starport-convoy/build-subset.py` |
| `demo/tools/star-chart-puzzle-planning/export-data.mjs` | 9,387 | `godot/source/tools/star-chart-puzzle-planning/export-data.mjs` |
| `demo/tools/star-chart-puzzle-planning/planning-panels.mjs` | 11,472 | `godot/source/tools/star-chart-puzzle-planning/planning-panels.mjs` |
| `demo/tools/star-chart-puzzle-planning/render.py` | 45,829 | 旧企划整页 Python 渲染器不在 Godot 草图调用链；当前草图由 godot/tools/star_chart_board_draft.py 生成，设计状态、交互与交易模型保留在迁移后的 exporter/设计模块。旧文件仍保留，仅退出独立来源闭包。 |
| `demo/transfer-campaign-data.js` | 13,052 | `godot/source/packing-campaign.js` |
| `docs/game-design/gameplay/packing/ui-art/details/mobile-controls.png` | 895,584 | `art/source/packing/approved-mobile-controls.png` |
| `docs/game-design/gameplay/starport-convoy/ui-art/board.png` | 2,326,007 | `art/source/starport-convoy/approved-board.png` |

</details>

## 审批后的执行与验收

1. 冻结批准编号和例外路径，复查工作区和 SHA-256。建立经授权的保护提交和标签，例如 `archive-before-godot-only-cleanup`。验证应留的未跟踪、忽略及独有旧工程成果可恢复。
2. 按白名单清理，修复旧入口、`docs/game-design/` 与总索引。核查 HTML 动态图册、状态 JSON 和 SHA256SUMS，并同步处理引用旧宿主的测试。
3. 用 `node godot/tools/sync_assets.mjs` 重建，核对产物和签收输入 SHA-256。运行 `godot --headless --path godot --import`，复查 .import、.uid 与缓存源路径。
4. 用隔离存档运行 25 份 `godot/tests/*_test.gd` 及 `node godot/tests/convoy_parity.mjs`。替换界面证据时按项目规则采集双屏与局部，再验文档和实际变更边界。


## 附录 A · 档 1／2 逐文件清单

路径为仓库相对路径。每组以组动作作为默认建议，逐路径列出命中和例外。**未提交**表示 Git 当前未跟踪或已修改。忽略项属于本机，按用途另判。

<details>
<summary>1A · 历史微信客户端（338 件，22,384,695 B（22.38 MB），237 件未提交，0 件忽略）</summary>

退役宿主入口、渲染适配、配置模板、生成包或旧回归。归档唯一行为及其来源后，按清单删。

| 路径 | 字节 | mtime | Git | 引用扫描 | 理由 / 建议 |
| --- | --- | --- | --- | --- | --- |
| `spikes/wechat-minigame/LICENSE.txt` | 1,073 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中 | 授权母本 `LICENSE` |
| `spikes/wechat-minigame/README.md` | 6,103 | 2026-11-23 14:40 | **未提交 M** | Godot 无，保留文档 `Readme.md:15`、`demo/README.md:14`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/arrival-assets/OFL.txt` | 5,171 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 授权母本 `assets/fonts/OFL.txt` |
| `spikes/wechat-minigame/arrival-assets/arrival.ttf` | 11,336 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/loading/brass-compass/type/arrival.ttf` |
| `spikes/wechat-minigame/arrival-assets/porthole.jpg` | 536,584 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/arrival-assets/retry-disabled.png` | 12,429 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/arrival-assets/retry.png` | 23,171 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/arrival-assets/track.png` | 1,224 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/ui/loading/progress-track.png` |
| `spikes/wechat-minigame/arrival-layout.js` | 245 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/arrival-needle.js` | 3,079 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/arrival-outdoor.js` | 5,803 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/arrival.js` | 8,191 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/assets/art/p1/loading-button.png` | 73,211 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/p1/loading-button.png` |
| `spikes/wechat-minigame/assets/art/p1/loading-plate.png` | 616,086 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/p1/loading-plate.png` |
| `spikes/wechat-minigame/assets/audio/level-complete.mp3` | 24,813 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/audio/level-complete.mp3` |
| `spikes/wechat-minigame/assets/audio/quiet-orbit.mp3` | 151,245 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，路径待核 `godot/tests/lobby_navigation_test.gd:64` | 同字节保留 `assets/audio/quiet-orbit.mp3` |
| `spikes/wechat-minigame/assets/audio/star-voyage.mp3` | 151,245 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，路径待核 `godot/tests/lobby_navigation_test.gd:63` | 同字节保留 `assets/audio/star-voyage.mp3` |
| `spikes/wechat-minigame/assets/xingji-pinke-icon.png` | 90,326 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/p1/icon.png` |
| `spikes/wechat-minigame/bridge-art.js` | 5,485 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/bridge-assets/OFL.txt` | 5,171 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 授权母本 `assets/fonts/OFL.txt` |
| `spikes/wechat-minigame/bridge-assets/bridge-display.ttf` | 48,752 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/bridge-display.ttf` |
| `spikes/wechat-minigame/bridge-assets/bridge-emblem.png` | 24,860 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/bridge-emblem.png` |
| `spikes/wechat-minigame/bridge-assets/bridge-journal.ttf` | 123,492 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/bridge-journal.ttf` |
| `spikes/wechat-minigame/bridge-assets/game.js` | 28 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/bridge-assets/guide-01-320.png` | 146,189 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-01-320.png` |
| `spikes/wechat-minigame/bridge-assets/guide-01-390.png` | 225,871 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-01-390.png` |
| `spikes/wechat-minigame/bridge-assets/guide-02-320.png` | 144,681 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-02-320.png` |
| `spikes/wechat-minigame/bridge-assets/guide-02-390.png` | 243,230 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-02-390.png` |
| `spikes/wechat-minigame/bridge-assets/guide-03-320.png` | 147,702 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-03-320.png` |
| `spikes/wechat-minigame/bridge-assets/guide-03-390.png` | 253,524 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-03-390.png` |
| `spikes/wechat-minigame/bridge-assets/leather-base.png` | 37,747 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:15` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-base.png` |
| `spikes/wechat-minigame/bridge-assets/leather-tool-disabled.png` | 3,646 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:18` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-disabled.png` |
| `spikes/wechat-minigame/bridge-assets/leather-tool-pressed.png` | 5,019 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:17` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-pressed.png` |
| `spikes/wechat-minigame/bridge-assets/leather-tool.png` | 10,067 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:16` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool.png` |
| `spikes/wechat-minigame/bridge-assets/manifest.json` | 4,643 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/tests/star-chart-design-files.mjs:14`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/bridge-assets/paper.jpg` | 99,800 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `demo/assets/star-letter-weaving/warm-paper.jpg` |
| `spikes/wechat-minigame/bridge-assets/sky.jpg` | 95,961 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/play-sky.jpg` |
| `spikes/wechat-minigame/bridge-assets/storybook-OFL.txt` | 4,350 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/bridge-assets/tool-hint.png` | 2,238 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:26` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-hint.png` |
| `spikes/wechat-minigame/bridge-assets/tool-rotate.png` | 1,520 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:24` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-rotate.png` |
| `spikes/wechat-minigame/bridge-assets/tool-undo.png` | 1,029 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:25` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-undo.png` |
| `spikes/wechat-minigame/bridge-finish-components.js` | 2,129 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/bridge-geometry.js` | 3,792 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/bridge-history.js` | 1,033 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/bridge-layout.js` | 3,549 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/bridge-levels.js` | 2,221 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/bridge-model.js` | 6,962 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/bridge-presentation.js` | 33,454 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/bridge-route.js` | 14,696 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/bridge-save.js` | 1,000 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/bridge-voxel.js` | 4,141 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/build.mjs` | 14,623 | 2026-11-24 23:18 | **未提交 M** | Godot 无，保留文档 `AGENTS.md:5`、`Readme.md:25`（另 10 个文件），脚本／清单 `assets/art/build-packing.mjs:41`（另 5 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/chart-art.js` | 7,304 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/chart-assets/OFL.txt` | 5,171 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 授权母本 `assets/fonts/OFL.txt` |
| `spikes/wechat-minigame/chart-assets/background.jpg` | 529,950 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/chart-assets/board-copper-rim.png` | 1,262 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:8` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/board-copper-rim.png` |
| `spikes/wechat-minigame/chart-assets/board-shadow.png` | 4,481 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:7` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/board-shadow.png` |
| `spikes/wechat-minigame/chart-assets/board-warm-paper.png` | 192,376 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:9` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/board-warm-paper.png` |
| `spikes/wechat-minigame/chart-assets/count-font.ttf` | 72,484 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/fonts/storybook-display.ttf` |
| `spikes/wechat-minigame/chart-assets/game.js` | 32 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/chart-assets/journal.ttf` | 185,824 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/ui/journal.ttf` |
| `spikes/wechat-minigame/chart-assets/leather-base.png` | 37,747 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:15` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-base.png` |
| `spikes/wechat-minigame/chart-assets/leather-primary-disabled.png` | 5,238 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:21` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-primary-disabled.png` |
| `spikes/wechat-minigame/chart-assets/leather-primary-pressed.png` | 7,750 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:20` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-primary-pressed.png` |
| `spikes/wechat-minigame/chart-assets/leather-primary.png` | 17,515 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:19` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-primary.png` |
| `spikes/wechat-minigame/chart-assets/leather-receipt-pressed.png` | 18,347 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:23` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/leather-receipt-pressed.png` |
| `spikes/wechat-minigame/chart-assets/leather-receipt.png` | 47,453 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:22` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/leather-receipt.png` |
| `spikes/wechat-minigame/chart-assets/leather-tool-disabled.png` | 3,646 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:18` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-disabled.png` |
| `spikes/wechat-minigame/chart-assets/leather-tool-pressed.png` | 5,019 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:17` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-pressed.png` |
| `spikes/wechat-minigame/chart-assets/leather-tool.png` | 10,067 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:16` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool.png` |
| `spikes/wechat-minigame/chart-assets/manifest.json` | 9,270 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/tests/star-chart-design-files.mjs:14`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/chart-assets/menu-switch-off.png` | 507 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:14` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/menu-switch-off.png` |
| `spikes/wechat-minigame/chart-assets/menu-switch-on.png` | 521 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:13` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/menu-switch-on.png` |
| `spikes/wechat-minigame/chart-assets/net-j01.jpg` | 286,890 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/chart-assets/storybook-OFL.txt` | 4,350 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/chart-assets/tool-hint.png` | 2,238 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:26` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-hint.png` |
| `spikes/wechat-minigame/chart-assets/tool-rotate.png` | 1,520 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:24` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-rotate.png` |
| `spikes/wechat-minigame/chart-assets/tool-undo.png` | 1,029 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:25` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-undo.png` |
| `spikes/wechat-minigame/chart-assets/tray-paper-inlay.png` | 35,768 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:10` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/tray-paper-inlay.png` |
| `spikes/wechat-minigame/chart-assets/tray-plaque-blank.png` | 4,578 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:11` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/tray-plaque-blank.png` |
| `spikes/wechat-minigame/chart-assets/tray-rivet.png` | 191 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:12` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/tray-rivet.png` |
| `spikes/wechat-minigame/chart-assets/warm-paper-panel.png` | 24,900 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/pk-paper-panel.png` |
| `spikes/wechat-minigame/chart-data.js` | 14,444 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/chart-guides/game.js` | 32 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/chart-guides/guide-01-320.png` | 104,958 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-01-320.png` |
| `spikes/wechat-minigame/chart-guides/guide-01-390.png` | 210,727 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-01-390.png` |
| `spikes/wechat-minigame/chart-guides/guide-02-320.png` | 83,086 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-02-320.png` |
| `spikes/wechat-minigame/chart-guides/guide-02-390.png` | 157,680 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-02-390.png` |
| `spikes/wechat-minigame/chart-guides/guide-03-320.png` | 84,392 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-03-320.png` |
| `spikes/wechat-minigame/chart-guides/guide-03-390.png` | 154,474 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-03-390.png` |
| `spikes/wechat-minigame/chart-guides/guide-04-320.png` | 90,135 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-04-320.png` |
| `spikes/wechat-minigame/chart-guides/guide-04-390.png` | 162,146 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-04-390.png` |
| `spikes/wechat-minigame/chart-guides/guide-05-320.png` | 96,576 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-05-320.png` |
| `spikes/wechat-minigame/chart-guides/guide-05-390.png` | 177,724 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-05-390.png` |
| `spikes/wechat-minigame/chart-guides/manifest.json` | 3,658 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/tests/star-chart-design-files.mjs:14`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/chart-layout.js` | 3,862 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/chart-levels.js` | 2,699 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/chart-model.js` | 12,744 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/chart-pieces.js` | 2,398 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/chart-presentation.js` | 28,350 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/chart-route.js` | 10,546 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/chart-save.js` | 1,449 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/chart-session.js` | 21,105 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/chart-transactions.js` | 9,747 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/convoy-assets/boat-1.png` | 23,208 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/convoy-assets/boat-2.png` | 25,367 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/convoy-assets/crate.png` | 27,565 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/convoy-assets/exit-portal.png` | 24,994 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/convoy-assets/felt.png` | 1,213 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/convoy-assets/frame.png` | 3,445 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/convoy-assets/game.js` | 33 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/convoy-assets/paper.png` | 37,781 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/convoy-assets/sky.jpg` | 108,081 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/convoy-levels.js` | 1,471 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/convoy-model.js` | 10,726 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/convoy-route.js` | 6,472 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/convoy-view.js` | 8,531 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/dist/art-assets.js` | 3,079 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:9`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/audio.js` | 4,137 | 2026-11-23 19:17 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:10`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/canvas-path.js` | 3,771 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:11`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/controller.js` | 78,363 | 2026-11-24 23:19 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `demo/tests/packing-route-motion-browser.mjs:212`（另 3 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/core.js` | 15,486 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:13`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/crew-family-data.js` | 2,792 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:14`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/crew-family-materials.js` | 2,469 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:15`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/crew-l-sample.js` | 2,153 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:16`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/crew-surface.js` | 4,531 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:17`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/image-resources.js` | 3,290 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:18`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/journal-art.js` | 6,369 | 2026-11-23 19:17 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:19`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/journal-atmosphere.js` | 12,524 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:20`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/journal-collections.js` | 21,250 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:21`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/journal-home-view.js` | 6,801 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:22`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/journal-home.js` | 6,877 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:23`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/journal-navigation.js` | 1,339 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:24`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/journal-ui.js` | 51,131 | 2026-11-24 23:19 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:25`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/levels.js` | 9,121 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:26`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/linked-campaign-data.js` | 11,705 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:27`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/linked-clutch.js` | 3,908 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:28`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/linked-creature.js` | 1,672 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:29`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/linked-dock.js` | 6,008 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:30`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/linked-feel.js` | 10,570 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:31`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/linked-guide.js` | 4,762 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:32`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/linked-hint-ui.js` | 4,948 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:33`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/linked-hint.js` | 11,264 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:34`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/linked-materials.js` | 7,852 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:35`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/linked-ui.js` | 17,708 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:36`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/music.js` | 9,557 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:37`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/packing-art.js` | 4,837 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:38`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/packing-campaign.js` | 913 | 2026-11-23 19:17 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:39`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/packing-draw.js` | 41,221 | 2026-11-23 19:17 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:40`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/packing-guidance.js` | 9,594 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:41`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/packing-hangar.js` | 4,570 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/packing-plush.js` | 8,852 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:42`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/packing-route-badges.js` | 7,739 | 2026-11-24 23:19 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/packing-route-spine-data.js` | 10,748 | 2026-11-24 23:19 | **未提交 ??** | Godot 无，有效文档无精确命中，脚本／清单 `demo/tests/packing-route-motion-browser.mjs:212`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/packing-route-spine.js` | 5,259 | 2026-11-24 23:23 | **未提交 ??** | Godot 无，有效文档无精确命中，脚本／清单 `demo/tests/packing-route-motion-browser.mjs:212`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/packing-route-trim.js` | 6,548 | 2026-11-24 22:36 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/packing-route.js` | 12,350 | 2026-11-24 23:19 | **未提交 ??** | Godot 无，有效文档无精确命中，脚本／清单 `demo/tests/packing-route-motion-browser.mjs:212`（另 2 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/packing-storage.js` | 13,119 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:43`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/packing-view.js` | 9,570 | 2026-11-23 19:17 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:44`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/production-campaign.js` | 2,775 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:45`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/relay-campaign-data.js` | 12,841 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:46`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/render.js` | 41,621 | 2026-11-24 23:19 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:47`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/resource-loading.js` | 8,040 | 2026-11-24 23:19 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:48`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/settings-art.js` | 1,883 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/settings-panel.js` | 11,823 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/sound.js` | 7,945 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:49`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/storage.js` | 6,657 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:50`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dist/transfer-campaign-data.js` | 13,165 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:51`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dock-assets/OFL.txt` | 4,350 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 授权母本 `assets/art/journal-source/home/handmade/working-dock/life/OFL.txt` |
| `spikes/wechat-minigame/dock-assets/dock-display.ttf` | 12,568 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/life/dock-display.ttf` |
| `spikes/wechat-minigame/dock-assets/game.js` | 16 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/dock-boot.js` | 6,283 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/game.js` | 678 | 2026-11-23 14:32 | **未提交 M** | Godot 无，保留文档 `docs/review/device-performance.md:7`、`docs/review/frontend-audit-2026-10-29.md:93`（另 1 个文件），脚本／清单 `demo/tests/packing-route-motion-browser.mjs:212`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/game.json` | 1,243 | 2026-11-24 23:17 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `demo/tests/home-lobby-browser.mjs:57`（另 4 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/journal-assets/assets/journal/album-paper.jpg` | 75,270 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:53`（另 1 个文件） | 同字节保留 `assets/art/journal-native/album-paper.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/buddy-04.jpg` | 269,538 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:54`（另 1 个文件） | 同字节保留 `assets/art/journal-native/buddy-04.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/buddy-08.jpg` | 272,882 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:55`（另 1 个文件） | 同字节保留 `assets/art/journal-native/buddy-08.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/buddy-12.jpg` | 268,595 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:56`（另 1 个文件） | 同字节保留 `assets/art/journal-native/buddy-12.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/buddy-16.jpg` | 263,913 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:57`（另 1 个文件） | 同字节保留 `assets/art/journal-native/buddy-16.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/buddy-19.jpg` | 270,177 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:58`（另 1 个文件） | 同字节保留 `assets/art/journal-native/buddy-19.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/buddy-25.jpg` | 270,016 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:59`（另 1 个文件） | 同字节保留 `assets/art/journal-native/buddy-25.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/crumpled-paper.jpg` | 57,028 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:60`（另 1 个文件） | 同字节保留 `assets/art/journal-native/crumpled-paper.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/friends-ui.png` | 701,499 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:61`（另 1 个文件） | 同字节保留 `assets/art/journal-native/friends-ui.png` |
| `spikes/wechat-minigame/journal-assets/assets/journal/home-icons.png` | 28,016 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:62`（另 1 个文件） | 同字节保留 `assets/art/journal-native/home-icons.png` |
| `spikes/wechat-minigame/journal-assets/assets/journal/home-ui.png` | 179,841 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:63`（另 1 个文件） | 同字节保留 `assets/art/journal-native/home-ui.png` |
| `spikes/wechat-minigame/journal-assets/assets/journal/pk-cabin-single.png` | 214,099 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:64`（另 1 个文件） | 同字节保留 `assets/art/journal-native/pk-cabin-single.png` |
| `spikes/wechat-minigame/journal-assets/assets/journal/pk-cabin-wide.png` | 222,217 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:65`（另 1 个文件） | 同字节保留 `assets/art/journal-native/pk-cabin-wide.png` |
| `spikes/wechat-minigame/journal-assets/assets/journal/pk-cloth.png` | 1,280 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:66`（另 1 个文件） | 同字节保留 `assets/art/journal-native/pk-cloth.png` |
| `spikes/wechat-minigame/journal-assets/assets/journal/play-sky.jpg` | 95,961 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:67`（另 1 个文件） | 同字节保留 `assets/art/journal-native/play-sky.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/postcard-1.jpg` | 174,488 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:68`（另 1 个文件） | 同字节保留 `assets/art/journal-native/postcard-1.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/postcard-2.jpg` | 51,906 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:69`（另 1 个文件） | 同字节保留 `assets/art/journal-native/postcard-2.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/postcard-3.jpg` | 51,292 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:70`（另 1 个文件） | 同字节保留 `assets/art/journal-native/postcard-3.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/postcard-4.jpg` | 52,239 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:71`（另 1 个文件） | 同字节保留 `assets/art/journal-native/postcard-4.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/postcard-5.jpg` | 49,313 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:72`（另 1 个文件） | 同字节保留 `assets/art/journal-native/postcard-5.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/postcard-6.jpg` | 51,698 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:73`（另 1 个文件） | 同字节保留 `assets/art/journal-native/postcard-6.jpg` |
| `spikes/wechat-minigame/journal-assets/assets/journal/route-islands.png` | 140,312 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:74`（另 1 个文件） | 同字节保留 `assets/art/journal-native/route-islands.png` |
| `spikes/wechat-minigame/journal-assets/assets/journal/route-ring.png` | 8,197 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:75`（另 1 个文件） | 同字节保留 `assets/art/journal-native/route-ring.png` |
| `spikes/wechat-minigame/journal-assets/assets/journal/route-ui.png` | 30,560 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:76`（另 1 个文件） | 同字节保留 `assets/art/journal-native/route-ui.png` |
| `spikes/wechat-minigame/journal-assets/assets/journal/settings-panel.png` | 193,025 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:77`（另 1 个文件） | 同字节保留 `assets/art/journal-native/settings-panel.png` |
| `spikes/wechat-minigame/journal-assets/assets/journal/settings-ui.png` | 60,253 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:78`（另 1 个文件） | 同字节保留 `assets/art/journal-native/settings-ui.png` |
| `spikes/wechat-minigame/journal-assets/assets/journal/washes.png` | 9,042 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:79`（另 1 个文件） | 同字节保留 `assets/art/journal-native/washes.png` |
| `spikes/wechat-minigame/journal-assets/game.js` | 49 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `demo/tests/packing-production-resources.mjs:24`（另 2 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/journey-assets/assets/fonts/OFL.txt` | 5,171 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `demo/tests/packing-runtime-resources.test.js:45`（另 2 个文件） | 授权母本 `assets/fonts/OFL.txt` |
| `spikes/wechat-minigame/journey-assets/assets/fonts/packing-journal.ttf` | 256,352 | 2026-11-23 19:17 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `assets/art/build-packing.mjs:42`（另 4 个文件） | 同字节保留 `assets/fonts/packing-journal.ttf` |
| `spikes/wechat-minigame/journey-assets/assets/fonts/star-journal.ttf` | 295,384 | 2026-11-23 19:17 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:82`（另 1 个文件） | 同字节保留 `assets/fonts/star-journal.ttf` |
| `spikes/wechat-minigame/journey-assets/assets/fonts/storybook-OFL.txt` | 4,350 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:83`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/journey-assets/assets/fonts/storybook-display.ttf` | 72,484 | 2026-11-23 19:17 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:84`（另 1 个文件） | 同字节保留 `assets/fonts/storybook-display.ttf` |
| `spikes/wechat-minigame/journey-assets/assets/journal/pk-leather-button.png` | 66,062 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:85`（另 1 个文件） | 同字节保留 `assets/art/journal-native/pk-leather-button.png` |
| `spikes/wechat-minigame/journey-assets/assets/journal/pk-paper-panel.png` | 24,900 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:86`（另 1 个文件） | 同字节保留 `assets/art/journal-native/pk-paper-panel.png` |
| `spikes/wechat-minigame/journey-assets/assets/journal/pk-pocket-panel.png` | 88,980 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/packing/runtime/verification.json:87`（另 1 个文件） | 同字节保留 `assets/art/journal-native/pk-pocket-panel.png` |
| `spikes/wechat-minigame/journey-assets/assets/journal/settings-close.png` | 7,215 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-close.png` |
| `spikes/wechat-minigame/journey-assets/assets/journal/settings-compass-thumb.png` | 9,416 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-compass-thumb.png` |
| `spikes/wechat-minigame/journey-assets/assets/journal/settings-frame.png` | 363,972 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/tests/settings-resource-wait-browser.mjs:17` | 同字节保留 `assets/art/journal-native/settings-frame.png` |
| `spikes/wechat-minigame/journey-assets/assets/journal/settings-green-track.png` | 11,469 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-green-track.png` |
| `spikes/wechat-minigame/journey-assets/assets/journal/settings-plaque.png` | 49,042 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-plaque.png` |
| `spikes/wechat-minigame/journey-assets/assets/journal/settings-primary.png` | 55,708 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-primary.png` |
| `spikes/wechat-minigame/journey-assets/assets/journal/settings-restart.png` | 4,982 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-restart.png` |
| `spikes/wechat-minigame/journey-assets/assets/journal/settings-resume.png` | 8,028 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-resume.png` |
| `spikes/wechat-minigame/journey-assets/assets/journal/settings-rules.png` | 5,816 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-rules.png` |
| `spikes/wechat-minigame/journey-assets/assets/journal/settings-saddle-track.png` | 11,226 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-saddle-track.png` |
| `spikes/wechat-minigame/journey-assets/assets/journal/settings-secondary.png` | 26,286 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-secondary.png` |
| `spikes/wechat-minigame/journey-assets/game.js` | 45 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `demo/tests/packing-runtime-resources.test.js:46`（另 2 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-minigame/journey.js` | 4,518 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，保留文档 `docs/dev/route/production-handoff.md:60` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/linked-assets/assets/linked-materials/boarding-console.png` | 39,836 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中，路径待核 `assets/art/build-linked-native.mjs:14`（另 1 个文件） | 同字节保留 `assets/art/linked-native/linked-materials/boarding-console.png` |
| `spikes/wechat-minigame/linked-assets/game.js` | 45 | 2026-11-23 19:17 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/motion-spine-LICENSE` | 1,468 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 授权母本 `demo/tools/working-dock-hero/vendor/LICENSE` |
| `spikes/wechat-minigame/motion-spine.js` | 125,850 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，保留文档 `docs/dev/route/packing/packing-execution.md:19`、`docs/dev/route/packing/packing-production-handoff.md:46`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/outdoor-assets.js` | 17,613 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/outdoor-assets/cabin-packing.png` | 87,754 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/ui/home/lobby-plaques/cabin-packing.png` |
| `spikes/wechat-minigame/outdoor-assets/continue.png` | 65,492 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，保留文档 `docs/review/home/godot/loading-home-art-review-response.md:49` | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/hero/continue-tag.png` |
| `spikes/wechat-minigame/outdoor-assets/game.js` | 25 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/outdoor-assets/ground-extension.jpg` | 207,743 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/outdoor-assets/manifest.json` | 3,463 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/tests/star-chart-design-files.mjs:14`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/outdoor-assets/meteor-bridge.png` | 71,541 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/ui/home/lobby-plaques/meteor-bridge.png` |
| `spikes/wechat-minigame/outdoor-assets/recommend.png` | 21,598 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `docs/review/home/godot/loading-home-art-review-checklist.md:44,75,82,171` | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/life/recommend-blank.png` |
| `spikes/wechat-minigame/outdoor-assets/settings.png` | 13,838 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/ui/home/lobby-plaques/settings.png` |
| `spikes/wechat-minigame/outdoor-assets/sky-extension.jpg` | 137,745 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/outdoor-assets/star-chart.png` | 39,302 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/ui/home/lobby-plaques/star-chart.png` |
| `spikes/wechat-minigame/outdoor-assets/star-letter.png` | 45,320 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/ui/home/lobby-plaques/star-letter.png` |
| `spikes/wechat-minigame/outdoor-assets/starport-convoy.png` | 75,508 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/ui/home/lobby-plaques/starport-convoy.png` |
| `spikes/wechat-minigame/outdoor-base/base.jpg` | 1,842,749 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/outdoor-base/game.js` | 25 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/outdoor-base/manifest.json` | 383 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/tests/star-chart-design-files.mjs:14`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/outdoor-motion/cargo-skiff.png` | 24,770 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/lobby/hd/cargo-skiff.png` |
| `spikes/wechat-minigame/outdoor-motion/cloud-1.png` | 159,219 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/lobby/hd/cloud-1.png` |
| `spikes/wechat-minigame/outdoor-motion/cloud-2.png` | 49,858 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/lobby/hd/cloud-2.png` |
| `spikes/wechat-minigame/outdoor-motion/cloud-3.png` | 75,051 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/lobby/hd/cloud-3.png` |
| `spikes/wechat-minigame/outdoor-motion/cloud-4.png` | 70,311 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/lobby/hd/cloud-4.png` |
| `spikes/wechat-minigame/outdoor-motion/cloud-opening.png` | 134,127 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/lobby/hd/cloud-opening.png` |
| `spikes/wechat-minigame/outdoor-motion/game.js` | 25 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/outdoor-motion/manifest.json` | 3,969 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/tests/star-chart-design-files.mjs:14`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/outdoor-motion/skiff-empty.png` | 28,405 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/lobby/hd/skiff-empty.png` |
| `spikes/wechat-minigame/outdoor-motion/skiff-return-water.png` | 46,169 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/lobby/hd/skiff-return-water.png` |
| `spikes/wechat-minigame/outdoor-motion/sky-extension-opening.png` | 15,741 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `godot/assets/sky-extension-opening.png` |
| `spikes/wechat-minigame/outdoor-motion/sky-opening.png` | 144,667 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/lobby/hd/sky-opening.png` |
| `spikes/wechat-minigame/outdoor-motion/warm-reflections.png` | 145,378 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/lobby/hd/warm-reflections.png` |
| `spikes/wechat-minigame/outdoor-motion/water-mask.png` | 262,431 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/lobby/hd/water-mask.png` |
| `spikes/wechat-minigame/outdoor-packing/cart-gold.png` | 64,034 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/lobby/hd/cart-gold.png` |
| `spikes/wechat-minigame/outdoor-packing/cart-red.png` | 77,938 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/lobby/hd/cart-red.png` |
| `spikes/wechat-minigame/outdoor-packing/game.js` | 25 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/outdoor-packing/manifest.json` | 2,634 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/tests/star-chart-design-files.mjs:14`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/outdoor-packing/packing-actor-backfill.png` | 200,919 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/packing-actor-backfill.png` |
| `spikes/wechat-minigame/outdoor-packing/packing-doorframe-occlusion.png` | 231,757 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/packing-doorframe-occlusion.png` |
| `spikes/wechat-minigame/outdoor-packing/packing-ramp-backfill.png` | 92,330 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/packing-ramp-backfill.png` |
| `spikes/wechat-minigame/outdoor-packing/packing-ramp.png` | 61,705 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/packing-ramp.png` |
| `spikes/wechat-minigame/outdoor-packing/packing.png` | 136,931 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/packing.png` |
| `spikes/wechat-minigame/outdoor-packing/platform-clean.png` | 263,475 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/home/lobby/hd/platform-clean.png` |
| `spikes/wechat-minigame/outdoor-painter.js` | 18,618 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/outdoor-plaques.js` | 2,365 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/outdoor-ramp.js` | 2,091 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/outdoor-sky.js` | 10,795 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/outdoor-view.js` | 15,388 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/package.json` | 315 | 2026-10-26 10:06 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/packing-hangar-assets/assets/journal/hangar-hull.png` | 989,468 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `demo/assets/packing/hangar/hangar-hull.png` |
| `spikes/wechat-minigame/packing-hangar-assets/assets/journal/hangar-scene.jpg` | 425,487 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `demo/assets/packing/hangar/hangar-scene.jpg` |
| `spikes/wechat-minigame/packing-hangar-assets/game.js` | 44 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/packing-hangar-assets/manifest.json` | 726 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/tests/star-chart-design-files.mjs:14`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/packing-route-assets/assets/back.png` | 56,081 | 2026-11-24 22:23 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/ui/route/starport/back.png` |
| `spikes/wechat-minigame/packing-route-assets/assets/berth-lantern-static.png` | 83,160 | 2026-11-24 22:23 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/backgrounds/route/packing/berth-lantern-static.png` |
| `spikes/wechat-minigame/packing-route-assets/assets/occluder_hatch_frame.png` | 26,536 | 2026-11-24 22:23 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/backgrounds/route/packing/occluder_hatch_frame.png` |
| `spikes/wechat-minigame/packing-route-assets/assets/occluder_ramp.png` | 68,361 | 2026-11-24 22:23 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/backgrounds/route/packing/occluder_ramp.png` |
| `spikes/wechat-minigame/packing-route-assets/assets/paint_rocket_fixed_body.png` | 560,025 | 2026-11-24 22:23 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/backgrounds/route/packing/paint_rocket_fixed_body.png` |
| `spikes/wechat-minigame/packing-route-assets/assets/paint_rocket_hatch_interior.png` | 28,534 | 2026-11-24 22:23 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/backgrounds/route/packing/paint_rocket_hatch_interior.png` |
| `spikes/wechat-minigame/packing-route-assets/assets/paint_rocket_panel.png` | 32,065 | 2026-11-24 22:23 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/backgrounds/route/packing/paint_rocket_panel.png` |
| `spikes/wechat-minigame/packing-route-assets/assets/paint_rocket_porthole_glass.png` | 29,533 | 2026-11-24 22:23 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/backgrounds/route/packing/paint_rocket_porthole_glass.png` |
| `spikes/wechat-minigame/packing-route-assets/assets/rocket_movable_glow.png` | 40,373 | 2026-11-24 22:23 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/backgrounds/route/packing/rocket_movable_glow.png` |
| `spikes/wechat-minigame/packing-route-assets/assets/rocket_porthole_light.png` | 20,992 | 2026-11-24 22:23 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/backgrounds/route/packing/rocket_porthole_light.png` |
| `spikes/wechat-minigame/packing-route-assets/assets/scene_tile.webp` | 1,043,990 | 2026-11-24 22:23 | **未提交 ??** | Godot 无，有效文档无精确命中，路径待核 `demo/packing-route.js:13`（另 1 个文件） | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/wechat-minigame/packing-route-assets/assets/settings.png` | 13,838 | 2026-11-24 22:23 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/ui/home/lobby-plaques/settings.png` |
| `spikes/wechat-minigame/packing-route-assets/game.js` | 36 | 2026-11-24 22:23 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/packing-route-assets/manifest.json` | 5,004 | 2026-11-24 22:23 | **未提交 ??** | Godot 无，保留文档 `docs/dev/route/packing/packing-p3-p4-delivery.md:30`，脚本／清单 `docs/review/route/packing/p4/build.json:17` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/packing-route-motion/assets/packing_berth.png` | 815,577 | 2026-11-24 23:19 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/route/packing/packing_berth.png` |
| `spikes/wechat-minigame/packing-route-motion/assets/shared_node.png` | 5,495 | 2026-11-24 23:19 | **未提交 ??** | Godot 无，有效文档无精确命中 | 同字节保留 `art/motion/route/shared/shared_node.png` |
| `spikes/wechat-minigame/packing-route-motion/game.js` | 43 | 2026-11-24 23:19 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/packing-route-motion/manifest.json` | 554 | 2026-11-24 23:19 | **未提交 ??** | Godot 无，保留文档 `docs/dev/route/packing/packing-p5-delivery.md:13` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/project.config.json` | 3,051 | 2026-11-23 09:36 | **未提交 M** | Godot 无，保留文档 `docs/review/release-readiness.md:35` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/runtime.js` | 18,037 | 2026-11-24 23:17 | **未提交 M** | Godot 无，保留文档 `docs/dev/home/README.md:71`、`docs/dev/route/packing/packing-execution.md:52`（另 5 个文件），脚本／清单 `demo/tests/home-lobby-browser.mjs:54,57`（另 4 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/arrival-device-game.cjs` | 3,198 | 2026-11-23 14:37 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/arrival-outdoor-browser.mjs` | 10,278 | 2026-11-23 16:30 | **未提交 ??** | Godot 无，历史文档 `docs/review/loading/runtime/README.md:21` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/arrival-record.mjs` | 16,064 | 2026-11-23 14:37 | **未提交 ??** | Godot 无，历史文档 `docs/review/loading/legacy/runtime/README.md:15` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/arrival.test.mjs` | 9,087 | 2026-11-23 16:28 | **未提交 ??** | Godot 无，保留文档 `docs/review/loading-home-device-fit.md:9` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/auto-flow.test.mjs` | 5,161 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/browser-harness.html` | 7,599 | 2026-11-24 23:18 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `demo/tests/art-consistency-browser.mjs:14`（另 50 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/build.test.mjs` | 6,290 | 2026-11-23 19:06 | **未提交 M** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/campaign-only.test.mjs` | 1,639 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/challenges.test.mjs` | 11,138 | 2026-11-20 22:10 | **未提交 M** | Godot 无，保留文档 `docs/review/frontend-audit-2026-10-29.md:67` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/chapter-transition.test.mjs` | 8,897 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/collection.test.mjs` | 9,370 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/context-recovery.test.mjs` | 2,752 | 2026-11-19 21:13 | **未提交 M** | Godot 无，保留文档 `docs/review/frontend-audit-2026-10-29.md:42` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/debug-api.test.mjs` | 4,659 | 2026-11-19 17:22 | **未提交 M** | Godot 无，有效文档无精确命中，路径待核 `docs/review/frontend-audit-2026-10-29.md:74` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/dock-modules.json` | 631 | 2026-11-23 19:17 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/foundation-continuation.test.mjs` | 3,489 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/fragment-flight.test.mjs` | 5,426 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/hint-panel.test.mjs` | 4,485 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/home-art.test.mjs` | 18,210 | 2026-11-20 22:10 | **未提交 M** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/journal-font.test.mjs` | 8,545 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/level-discovery.test.mjs` | 3,568 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/linked-touch-helpers.mjs` | 2,369 | 2026-10-23 23:14 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/music.test.mjs` | 8,363 | 2026-11-09 13:04 | 跟踪 | Godot 无，保留文档 `docs/review/frontend-audit-2026-10-29.md:114,130` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/navigation-touch.test.mjs` | 5,658 | 2026-11-23 14:32 | **未提交 M** | Godot 无，保留文档 `docs/dev/route/packing/packing-p3-p4-delivery.md:41`、`docs/review/settings/README.md:54` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/nearby-rotation.test.mjs` | 2,193 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/packing-native-controls.test.mjs` | 3,202 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/page-resources.test.mjs` | 9,311 | 2026-11-23 19:10 | **未提交 M** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/postcard-fragments.test.mjs` | 4,753 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/prepare-arrival-device.mjs` | 2,489 | 2026-11-23 13:43 | **未提交 ??** | Godot 无，历史文档 `docs/review/loading/legacy/runtime/README.md:35` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/production-40.test.mjs` | 6,422 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/production-50.test.mjs` | 5,935 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/production-60.test.mjs` | 5,010 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/relay-landing.test.mjs` | 4,313 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/relay-rapid.test.mjs` | 5,348 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/release-ending.test.mjs` | 7,001 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/render-cache.test.mjs` | 2,429 | 2026-10-28 23:04 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/resource-budget.test.mjs` | 6,841 | 2026-10-28 23:21 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/route.test.mjs` | 3,096 | 2026-10-28 23:15 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/runtime-harness.mjs` | 12,012 | 2026-11-20 22:09 | **未提交 M** | Godot 无，有效文档无精确命中，脚本／清单 `demo/tests/canvas-path.test.js:2`（另 8 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/runtime.test.mjs` | 18,420 | 2026-11-20 22:09 | **未提交 M** | Godot 无，保留文档 `docs/review/frontend-audit-2026-10-29.md:39,68` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/settings-panel.test.mjs` | 3,939 | 2026-11-20 22:09 | **未提交 M** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-minigame/tests/settings-record.mjs` | 13,412 | 2026-11-21 08:47 | **未提交 ??** | Godot 无，保留文档 `docs/review/settings/README.md:70` | 旧宿主源码／配置模板／测试，保全快照再清理 |

</details>

<details>
<summary>1B · 独立星讯微信试玩（96 件，2,533,740 B（2.53 MB），8 件未提交，76 件忽略）</summary>

旧小游戏适配、Canvas 判定交互和独立采集。保全早期存档与提示接口证据后，按清单删。

| 路径 | 字节 | mtime | Git | 引用扫描 | 理由 / 建议 |
| --- | --- | --- | --- | --- | --- |
| `spikes/wechat-signal/art.js` | 10,174 | 2026-11-14 11:33 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-12-star-letter-weaving-runtime.md:66`、`docs/superpowers/plans/2026-11-13-star-letter-finish-components.md:71,119` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/art.test.mjs` | 3,425 | 2026-11-14 09:12 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-13-star-letter-finish-components.md:75,92,113` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/board.js` | 18,885 | 2026-11-14 18:12 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-12-star-letter-weaving-runtime.md:67`、`docs/superpowers/plans/2026-11-13-star-letter-finish-components.md:72,120` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/board.test.mjs` | 13,933 | 2026-11-14 18:11 | 跟踪 | Godot 无，保留文档 `docs/dev/gameplay/star-letter-weaving/README.md:52`、`docs/review/gameplay/star-letter-weaving/README.md:101`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/browser-harness.html` | 6,431 | 2026-11-20 21:55 | **未提交 M** | Godot 无，保留文档 `docs/superpowers/plans/2026-11-13-star-letter-finish-components.md:18`，脚本／清单 `demo/assets/star-letter-weaving/manifest.json:8` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/build.mjs` | 6,159 | 2026-11-20 21:51 | **未提交 M** | Godot 无，保留文档 `AGENTS.md:5`、`docs/dev/gameplay/star-letter-weaving/README.md:9,35,45`（另 5 个文件），脚本／清单 `demo/assets/star-letter-weaving/manifest.json:7` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/capture.mjs` | 28,606 | 2026-11-20 21:57 | **未提交 M** | Godot 无，保留文档 `docs/dev/gameplay/star-letter-weaving/README.md:36`、`docs/review/gameplay/star-letter-weaving/README.md:104`（另 2 个文件），脚本／清单 `demo/assets/star-letter-weaving/manifest.json:9` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/compare-evidence.py` | 11,960 | 2026-11-14 09:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:17` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/finish-components.js` | 2,129 | 2026-11-13 11:58 | 跟踪 | Godot 无，保留文档 `assets/art/journal-source/play/star-letter-weaving/finish-components/README.md:3`、`docs/superpowers/plans/2026-11-13-star-letter-finish-components.md:7`，脚本／清单 `assets/art/journal-source/play/star-letter-weaving/finish-components/manifest.json:4`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/framing.js` | 841 | 2026-11-14 00:18 | 跟踪 | Godot 无，保留文档 `docs/dev/gameplay/star-letter-weaving/README.md:20` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/game.js` | 1,389 | 2026-11-09 12:29 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/layout.js` | 1,946 | 2026-11-13 23:42 | 跟踪 | Godot 无，保留文档 `docs/dev/gameplay/star-letter-weaving/README.md:19`、`docs/superpowers/plans/2026-11-12-star-letter-weaving-runtime.md:65` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/layout.test.mjs` | 3,922 | 2026-11-13 23:24 | 跟踪 | Godot 无，保留文档 `docs/dev/gameplay/star-letter-weaving/README.md:52`、`docs/review/gameplay/star-letter-weaving/README.md:101` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/presentation.js` | 34,695 | 2026-11-20 21:56 | **未提交 M** | Godot 无，保留文档 `docs/dev/gameplay/star-letter-weaving/ui-handoff/README.md:76`、`docs/superpowers/plans/2026-11-12-star-letter-weaving-runtime.md:68,111,155`（另 1 个文件），脚本／清单 `assets/fonts/star-letter-weaving-copy.json:439` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/presentation.test.mjs` | 21,889 | 2026-11-20 21:58 | **未提交 M** | Godot 无，保留文档 `docs/dev/gameplay/star-letter-weaving/README.md:52`、`docs/review/gameplay/star-letter-weaving/README.md:101`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/preview/LICENSE.txt` | 1,073 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 授权母本 `LICENSE` |
| `spikes/wechat-signal/preview/art.js` | 10,174 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/assets/OFL.txt` | 5,171 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/starport-convoy-package.test.js:49`（另 1 个文件） | 授权母本 `assets/fonts/OFL.txt` |
| `spikes/wechat-signal/preview/assets/audio/level-complete.mp3` | 24,813 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/audio/level-complete.mp3` |
| `spikes/wechat-signal/preview/assets/audio/quiet-orbit.mp3` | 151,245 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `godot/tests/lobby_navigation_test.gd:64` | 同字节保留 `assets/audio/quiet-orbit.mp3` |
| `spikes/wechat-signal/preview/assets/audio/star-voyage.mp3` | 151,245 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `godot/tests/lobby_navigation_test.gd:63` | 同字节保留 `assets/audio/star-voyage.mp3` |
| `spikes/wechat-signal/preview/assets/card-back-stars.jpg` | 130,515 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/assets/star-letter-weaving/manifest.json:13` | 同字节保留 `demo/assets/star-letter-weaving/card-back-stars.jpg` |
| `spikes/wechat-signal/preview/assets/envelope-emblem.jpg` | 141,579 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/assets/star-letter-weaving/manifest.json:14` | 同字节保留 `demo/assets/star-letter-weaving/envelope-emblem.jpg` |
| `spikes/wechat-signal/preview/assets/finish-components/copper-clip.png` | 1,661 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/copper-clip.png` |
| `spikes/wechat-signal/preview/assets/finish-components/leather-base.png` | 37,747 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:15` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-base.png` |
| `spikes/wechat-signal/preview/assets/finish-components/leather-primary-disabled.png` | 5,238 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:21` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-primary-disabled.png` |
| `spikes/wechat-signal/preview/assets/finish-components/leather-primary-pressed.png` | 7,750 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:20` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-primary-pressed.png` |
| `spikes/wechat-signal/preview/assets/finish-components/leather-primary.png` | 17,515 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:19` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-primary.png` |
| `spikes/wechat-signal/preview/assets/finish-components/leather-tool-disabled.png` | 3,646 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:18` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-disabled.png` |
| `spikes/wechat-signal/preview/assets/finish-components/leather-tool-pressed.png` | 5,019 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:17` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-pressed.png` |
| `spikes/wechat-signal/preview/assets/finish-components/leather-tool.png` | 10,067 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:16` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool.png` |
| `spikes/wechat-signal/preview/assets/finish-components/symbol-0-moon.png` | 1,598 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-0-moon.png` |
| `spikes/wechat-signal/preview/assets/finish-components/symbol-1-sun.png` | 948 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-1-sun.png` |
| `spikes/wechat-signal/preview/assets/finish-components/symbol-2-star.png` | 1,495 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-2-star.png` |
| `spikes/wechat-signal/preview/assets/finish-components/symbol-3-waves.png` | 1,245 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-3-waves.png` |
| `spikes/wechat-signal/preview/assets/finish-components/symbol-4-leaf.png` | 1,770 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-4-leaf.png` |
| `spikes/wechat-signal/preview/assets/finish-components/symbol-5-diamond.png` | 1,251 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-5-diamond.png` |
| `spikes/wechat-signal/preview/assets/finish-components/tool-hint.png` | 2,238 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:26` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-hint.png` |
| `spikes/wechat-signal/preview/assets/finish-components/tool-read.png` | 1,030 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-read.png` |
| `spikes/wechat-signal/preview/assets/finish-components/tool-rotate.png` | 1,520 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:24` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-rotate.png` |
| `spikes/wechat-signal/preview/assets/finish-components/tool-undo.png` | 1,029 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:25` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-undo.png` |
| `spikes/wechat-signal/preview/assets/leather.jpg` | 165,574 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/assets/star-letter-weaving/manifest.json:12` | 同字节保留 `demo/assets/star-letter-weaving/leather.jpg` |
| `spikes/wechat-signal/preview/assets/play-sky.jpg` | 95,961 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/assets/star-letter-weaving/manifest.json:17`（另 2 个文件） | 同字节保留 `assets/art/journal-native/play-sky.jpg` |
| `spikes/wechat-signal/preview/assets/star-journal.ttf` | 295,384 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/assets/star-letter-weaving/manifest.json:15` | 同字节保留 `assets/fonts/star-journal.ttf` |
| `spikes/wechat-signal/preview/assets/storybook-OFL.txt` | 4,350 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/assets/storybook-display.ttf` | 72,484 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/assets/star-letter-weaving/manifest.json:16` | 同字节保留 `assets/fonts/storybook-display.ttf` |
| `spikes/wechat-signal/preview/assets/warm-paper.jpg` | 99,800 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/assets/star-letter-weaving/manifest.json:11` | 同字节保留 `demo/assets/star-letter-weaving/warm-paper.jpg` |
| `spikes/wechat-signal/preview/board.js` | 18,885 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/audio.js` | 4,098 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:37` | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/canvas-path.js` | 3,722 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tools/packing-route-recompose/sync-runtime.mjs:11`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/fusion-lab/session.js` | 1,005 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/fusion-lab/signal-rules.js` | 7,993 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/music.js` | 9,514 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:64` | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/catalog.js` | 2,338 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/games.js` | 10,938 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/journey-storage.js` | 8,002 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/journey.js` | 16,975 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/route-data.js` | 3,572 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/signal-hint.js` | 10,675 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/signal-levels.js` | 8,492 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/signal-levels/s05-s07.js` | 6,797 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/signal-levels/s08-s11.js` | 17,888 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/signal-levels/s12-s14.js` | 13,650 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/signal-levels/s15-s18.js` | 18,328 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/signal-levels/s19-s22.js` | 19,751 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/signal.js` | 4,726 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/phase-one-slice-browser.mjs:16` | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/slice-input.js` | 4,326 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/phase-one/slice-view.js` | 23,952 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/settings-art.js` | 1,833 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/settings-panel.js` | 10,846 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/dist/sound.js` | 7,902 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:76` | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/finish-components.js` | 2,129 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/superpowers/plans/2026-11-13-star-letter-finish-components.md:28,55` | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/framing.js` | 841 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/game.js` | 1,389 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/game.json` | 158 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/layout.js` | 1,946 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/presentation.js` | 34,695 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/project.config.json` | 193 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/runtime.js` | 20,341 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/settings-assets/game.js` | 30 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/preview/settings-assets/settings-compass-thumb.png` | 9,416 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-compass-thumb.png` |
| `spikes/wechat-signal/preview/settings-assets/settings-frame.png` | 363,972 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/settings-resource-wait-browser.mjs:17` | 同字节保留 `assets/art/journal-native/settings-frame.png` |
| `spikes/wechat-signal/preview/settings-assets/settings-green-track.png` | 11,469 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-green-track.png` |
| `spikes/wechat-signal/preview/settings-assets/settings-plaque.png` | 49,042 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-plaque.png` |
| `spikes/wechat-signal/preview/settings-assets/settings-primary.png` | 55,708 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-primary.png` |
| `spikes/wechat-signal/preview/settings-assets/settings-restart.png` | 4,982 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-restart.png` |
| `spikes/wechat-signal/preview/settings-assets/settings-resume.png` | 8,028 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-resume.png` |
| `spikes/wechat-signal/preview/settings-assets/settings-rules.png` | 5,816 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-rules.png` |
| `spikes/wechat-signal/preview/settings-assets/settings-saddle-track.png` | 11,226 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-saddle-track.png` |
| `spikes/wechat-signal/preview/settings-assets/settings-secondary.png` | 26,286 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-secondary.png` |
| `spikes/wechat-signal/preview/tutorial.js` | 3,512 | 2026-11-20 21:57 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-signal/resources.test.mjs` | 5,192 | 2026-11-20 21:57 | **未提交 M** | Godot 无，保留文档 `docs/dev/gameplay/star-letter-weaving/README.md:52`、`docs/review/gameplay/star-letter-weaving/README.md:101`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/runtime-acceptance.test.mjs` | 25,827 | 2026-11-20 21:57 | **未提交 M** | Godot 无，保留文档 `docs/superpowers/plans/2026-11-13-star-letter-finish-components.md:124,155` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/runtime.js` | 20,341 | 2026-11-20 21:56 | **未提交 M** | Godot 无，保留文档 `docs/dev/gameplay/star-letter-weaving/ui-handoff/README.md:76`、`docs/superpowers/plans/2026-11-12-star-letter-weaving-runtime.md:70,109,154`（另 1 个文件），脚本／清单 `assets/fonts/star-letter-weaving-copy.json:441` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/runtime.test.mjs` | 12,962 | 2026-11-14 17:34 | 跟踪 | Godot 无，保留文档 `docs/dev/gameplay/star-letter-weaving/README.md:49`、`docs/dev/gameplay/star-letter-weaving/ui-handoff/README.md:106,109`（另 2 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-signal/tutorial.js` | 3,512 | 2026-11-14 17:33 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-12-star-letter-weaving-runtime.md:110`，脚本／清单 `assets/fonts/star-letter-weaving-copy.json:440` | 旧宿主源码／配置模板／测试，保全快照再清理 |

</details>

<details>
<summary>1C · 独立拼合星图微信试玩（71 件，17,997,614 B（18.00 MB），0 件未提交，61 件忽略）</summary>

退役小游戏适配和预览。保全独有旧存档／输入／布局证据后，按清单删。

| 路径 | 字节 | mtime | Git | 引用扫描 | 理由 / 建议 |
| --- | --- | --- | --- | --- | --- |
| `spikes/wechat-jigsaw/browser-harness.html` | 6,802 | 2026-11-15 18:51 | 跟踪 | Godot 无，保留文档 `docs/dev/gameplay/star-chart-puzzle/README.md:37`、`docs/superpowers/plans/2026-11-15-star-chart-puzzle-runtime.md:83` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-jigsaw/build.mjs` | 4,711 | 2026-11-15 18:51 | 跟踪 | Godot 无，保留文档 `docs/dev/gameplay/star-chart-puzzle/README.md:37,40`、`docs/superpowers/plans/2026-11-15-star-chart-puzzle-runtime.md:64,71,77` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-jigsaw/capture.mjs` | 23,177 | 2026-11-15 20:28 | 跟踪 | Godot 无，保留文档 `docs/dev/gameplay/star-chart-puzzle/README.md:44`、`docs/superpowers/plans/2026-11-15-star-chart-puzzle-runtime.md:113` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-jigsaw/compare-evidence.py` | 8,019 | 2026-11-15 18:16 | 跟踪 | Godot 无，保留文档 `docs/dev/gameplay/star-chart-puzzle/README.md:45`、`docs/superpowers/plans/2026-11-15-star-chart-puzzle-runtime.md:114` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-jigsaw/game.js` | 406 | 2026-11-15 15:09 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-15-star-chart-puzzle-runtime.md:65` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-jigsaw/preview/LICENSE.txt` | 1,073 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 授权母本 `LICENSE` |
| `spikes/wechat-jigsaw/preview/assets/OFL.txt` | 5,171 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/starport-convoy-package.test.js:49`（另 1 个文件） | 授权母本 `assets/fonts/OFL.txt` |
| `spikes/wechat-jigsaw/preview/assets/audio/level-complete.mp3` | 24,813 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/audio/level-complete.mp3` |
| `spikes/wechat-jigsaw/preview/assets/audio/quiet-orbit.mp3` | 151,245 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `godot/tests/lobby_navigation_test.gd:64` | 同字节保留 `assets/audio/quiet-orbit.mp3` |
| `spikes/wechat-jigsaw/preview/assets/audio/star-voyage.mp3` | 151,245 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `godot/tests/lobby_navigation_test.gd:63` | 同字节保留 `assets/audio/star-voyage.mp3` |
| `spikes/wechat-jigsaw/preview/assets/board-copper-rim.png` | 1,262 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:8` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/board-copper-rim.png` |
| `spikes/wechat-jigsaw/preview/assets/board-shadow.png` | 4,481 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:7` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/board-shadow.png` |
| `spikes/wechat-jigsaw/preview/assets/board-warm-paper.png` | 192,376 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:9` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/board-warm-paper.png` |
| `spikes/wechat-jigsaw/preview/assets/finish/leather-base.png` | 37,747 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:15` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-base.png` |
| `spikes/wechat-jigsaw/preview/assets/finish/leather-primary-disabled.png` | 5,238 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:21` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-primary-disabled.png` |
| `spikes/wechat-jigsaw/preview/assets/finish/leather-primary-pressed.png` | 7,750 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:20` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-primary-pressed.png` |
| `spikes/wechat-jigsaw/preview/assets/finish/leather-primary.png` | 17,515 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:19` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-primary.png` |
| `spikes/wechat-jigsaw/preview/assets/finish/leather-tool-disabled.png` | 3,646 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:18` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-disabled.png` |
| `spikes/wechat-jigsaw/preview/assets/finish/leather-tool-pressed.png` | 5,019 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:17` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-pressed.png` |
| `spikes/wechat-jigsaw/preview/assets/finish/leather-tool.png` | 10,067 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:16` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool.png` |
| `spikes/wechat-jigsaw/preview/assets/finish/tool-hint.png` | 2,238 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:26` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-hint.png` |
| `spikes/wechat-jigsaw/preview/assets/finish/tool-rotate.png` | 1,520 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:24` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-rotate.png` |
| `spikes/wechat-jigsaw/preview/assets/finish/tool-undo.png` | 1,029 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:25` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-undo.png` |
| `spikes/wechat-jigsaw/preview/assets/guide-01-320.png` | 104,958 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-01-320.png` |
| `spikes/wechat-jigsaw/preview/assets/guide-01-390.png` | 210,727 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-01-390.png` |
| `spikes/wechat-jigsaw/preview/assets/guide-02-320.png` | 83,086 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-02-320.png` |
| `spikes/wechat-jigsaw/preview/assets/guide-02-390.png` | 157,680 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-02-390.png` |
| `spikes/wechat-jigsaw/preview/assets/guide-03-320.png` | 84,392 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-03-320.png` |
| `spikes/wechat-jigsaw/preview/assets/guide-03-390.png` | 154,474 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-03-390.png` |
| `spikes/wechat-jigsaw/preview/assets/guide-04-320.png` | 90,135 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-04-320.png` |
| `spikes/wechat-jigsaw/preview/assets/guide-04-390.png` | 162,146 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-04-390.png` |
| `spikes/wechat-jigsaw/preview/assets/guide-05-320.png` | 96,576 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-05-320.png` |
| `spikes/wechat-jigsaw/preview/assets/guide-05-390.png` | 177,724 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-05-390.png` |
| `spikes/wechat-jigsaw/preview/assets/j01.png` | 2,958,131 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/j01.png` |
| `spikes/wechat-jigsaw/preview/assets/j04.png` | 3,062,914 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/j04.png` |
| `spikes/wechat-jigsaw/preview/assets/j07.png` | 3,058,434 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/j07.png` |
| `spikes/wechat-jigsaw/preview/assets/j21.png` | 3,435,952 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/j21.png` |
| `spikes/wechat-jigsaw/preview/assets/journal.ttf` | 185,824 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/ui/journal.ttf` |
| `spikes/wechat-jigsaw/preview/assets/leather-receipt-pressed.png` | 18,347 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:23` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/leather-receipt-pressed.png` |
| `spikes/wechat-jigsaw/preview/assets/leather-receipt.png` | 47,453 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:22` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/leather-receipt.png` |
| `spikes/wechat-jigsaw/preview/assets/menu-switch-off.png` | 507 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:14` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/menu-switch-off.png` |
| `spikes/wechat-jigsaw/preview/assets/menu-switch-on.png` | 521 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:13` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/menu-switch-on.png` |
| `spikes/wechat-jigsaw/preview/assets/storybook-OFL.txt` | 4,350 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/assets/storybook-display.ttf` | 72,484 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/assets/star-letter-weaving/manifest.json:16` | 同字节保留 `assets/fonts/storybook-display.ttf` |
| `spikes/wechat-jigsaw/preview/assets/tray-paper-inlay.png` | 35,768 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:10` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/tray-paper-inlay.png` |
| `spikes/wechat-jigsaw/preview/assets/tray-plaque-blank.png` | 4,578 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:11` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/tray-plaque-blank.png` |
| `spikes/wechat-jigsaw/preview/assets/tray-rivet.png` | 191 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:12` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/tray-rivet.png` |
| `spikes/wechat-jigsaw/preview/assets/warm-paper-panel.png` | 24,900 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/pk-paper-panel.png` |
| `spikes/wechat-jigsaw/preview/assets/watercolor-sky.png` | 2,876,010 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/handmade/watercolor-sky.png` |
| `spikes/wechat-jigsaw/preview/build-manifest.json` | 13,484 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:38` | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/dist/assets/art/journal-source/play/star-chart-puzzle/design-data.js` | 28,876 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/dist/assets/art/journal-source/play/star-chart-puzzle/design-transactions.js` | 9,752 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/dist/demo/audio.js` | 3,817 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/dist/demo/music.js` | 9,514 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/dist/demo/phase-one/jigsaw.js` | 12,760 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/phase-one-slice-browser.mjs:16` | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/dist/demo/sound.js` | 7,902 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/dist/demo/star-chart-puzzle/art.js` | 4,967 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/dist/demo/star-chart-puzzle/layout.js` | 3,850 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/dist/demo/star-chart-puzzle/levels.js` | 843 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/dist/demo/star-chart-puzzle/pieces.js` | 2,414 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/dist/demo/star-chart-puzzle/presentation.js` | 28,318 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/dist/demo/star-chart-puzzle/session.js` | 21,230 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/game.js` | 406 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/game.json` | 63 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/project.config.json` | 202 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/preview/runtime.js` | 14,627 | 2026-11-19 12:04 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-jigsaw/regression-fixes.test.mjs` | 15,533 | 2026-11-15 20:15 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:83` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-jigsaw/resources.test.mjs` | 4,283 | 2026-11-15 18:51 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-15-star-chart-puzzle-runtime.md:67` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-jigsaw/runtime.js` | 14,627 | 2026-11-15 20:22 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-15-star-chart-puzzle-runtime.md:82` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-jigsaw/runtime.test.mjs` | 12,767 | 2026-11-15 20:15 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-15-star-chart-puzzle-runtime.md:84` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-jigsaw/touch-regression.mjs` | 12,567 | 2026-11-15 20:28 | 跟踪 | Godot 无，保留文档 `docs/dev/gameplay/star-chart-puzzle/README.md:43`、`docs/superpowers/plans/2026-11-15-star-chart-puzzle-runtime.md:100` | 旧宿主源码／配置模板／测试，保全快照再清理 |

</details>

<details>
<summary>1D · 独立陨石立交微信试玩（61 件，2,233,946 B（2.23 MB），2 件未提交，42 件忽略）</summary>

退役宿主、剖层交互与旧采集。保全旧试跑证据后，按清单删。

| 路径 | 字节 | mtime | Git | 引用扫描 | 理由 / 建议 |
| --- | --- | --- | --- | --- | --- |
| `spikes/wechat-bridge/art.js` | 5,478 | 2026-11-14 22:05 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:66` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/browser-harness.html` | 6,010 | 2026-11-14 19:34 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/bridge-workshop/README.md:21`、`docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:68` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/build.mjs` | 4,629 | 2026-11-14 19:40 | 跟踪 | Godot 无，保留文档 `Readme.md:29`、`docs/dev/gameplay/bridge-workshop/README.md:24`（另 4 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/capture.mjs` | 14,517 | 2026-11-14 22:29 | 跟踪 | Godot 无，保留文档 `docs/dev/gameplay/bridge-workshop/README.md:29`、`docs/review/gameplay/bridge-workshop/README.md:34`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/compare-evidence.py` | 5,132 | 2026-11-14 22:29 | 跟踪 | Godot 无，保留文档 `docs/dev/gameplay/bridge-workshop/README.md:30`、`docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:116` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/finish-components.js` | 2,129 | 2026-11-14 19:27 | 跟踪 | Godot 无，有效文档无精确命中，路径待核 `docs/superpowers/plans/2026-11-13-star-letter-finish-components.md:55` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/game.js` | 396 | 2026-11-14 19:34 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:65` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/geometry.js` | 3,792 | 2026-11-14 19:23 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:46` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/geometry.test.mjs` | 2,432 | 2026-11-14 19:23 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:48` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/layout.js` | 3,549 | 2026-11-20 21:50 | **未提交 M** | Godot 无，保留文档 `art/concepts/bridge-workshop/rules/README.md:18`、`docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:45` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/layout.test.mjs` | 4,959 | 2026-11-14 20:49 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:47` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/presentation.js` | 33,433 | 2026-11-20 21:50 | **未提交 M** | Godot 无，保留文档 `docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:67` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/presentation.test.mjs` | 10,329 | 2026-11-14 22:25 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:70` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/preview/LICENSE.txt` | 1,073 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 授权母本 `LICENSE` |
| `spikes/wechat-bridge/preview/art.js` | 5,478 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/assets/OFL.txt` | 5,171 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/starport-convoy-package.test.js:49`（另 1 个文件） | 授权母本 `assets/fonts/OFL.txt` |
| `spikes/wechat-bridge/preview/assets/audio/level-complete.mp3` | 24,813 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/audio/level-complete.mp3` |
| `spikes/wechat-bridge/preview/assets/audio/quiet-orbit.mp3` | 151,245 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `godot/tests/lobby_navigation_test.gd:64` | 同字节保留 `assets/audio/quiet-orbit.mp3` |
| `spikes/wechat-bridge/preview/assets/audio/star-voyage.mp3` | 151,245 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `godot/tests/lobby_navigation_test.gd:63` | 同字节保留 `assets/audio/star-voyage.mp3` |
| `spikes/wechat-bridge/preview/assets/bridge-display.ttf` | 48,752 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/bridge-display.ttf` |
| `spikes/wechat-bridge/preview/assets/bridge-emblem.png` | 24,860 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/bridge-emblem.png` |
| `spikes/wechat-bridge/preview/assets/bridge-journal.ttf` | 123,492 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/bridge-journal.ttf` |
| `spikes/wechat-bridge/preview/assets/finish-components/leather-base.png` | 37,747 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:15` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-base.png` |
| `spikes/wechat-bridge/preview/assets/finish-components/leather-tool-disabled.png` | 3,646 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:18` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-disabled.png` |
| `spikes/wechat-bridge/preview/assets/finish-components/leather-tool-pressed.png` | 5,019 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:17` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-pressed.png` |
| `spikes/wechat-bridge/preview/assets/finish-components/leather-tool.png` | 10,067 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:16` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool.png` |
| `spikes/wechat-bridge/preview/assets/finish-components/tool-hint.png` | 2,238 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:26` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-hint.png` |
| `spikes/wechat-bridge/preview/assets/finish-components/tool-rotate.png` | 1,520 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:24` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-rotate.png` |
| `spikes/wechat-bridge/preview/assets/finish-components/tool-undo.png` | 1,029 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:25` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-undo.png` |
| `spikes/wechat-bridge/preview/assets/guide-01-320.png` | 146,189 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-01-320.png` |
| `spikes/wechat-bridge/preview/assets/guide-01-390.png` | 225,871 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-01-390.png` |
| `spikes/wechat-bridge/preview/assets/guide-02-320.png` | 144,681 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-02-320.png` |
| `spikes/wechat-bridge/preview/assets/guide-02-390.png` | 243,230 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-02-390.png` |
| `spikes/wechat-bridge/preview/assets/guide-03-320.png` | 147,702 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-03-320.png` |
| `spikes/wechat-bridge/preview/assets/guide-03-390.png` | 253,524 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-03-390.png` |
| `spikes/wechat-bridge/preview/assets/play-sky.jpg` | 95,961 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/assets/star-letter-weaving/manifest.json:17`（另 2 个文件） | 同字节保留 `assets/art/journal-native/play-sky.jpg` |
| `spikes/wechat-bridge/preview/assets/storybook-OFL.txt` | 4,350 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/assets/warm-paper.jpg` | 99,800 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/assets/star-letter-weaving/manifest.json:11` | 同字节保留 `demo/assets/star-letter-weaving/warm-paper.jpg` |
| `spikes/wechat-bridge/preview/build-manifest.json` | 6,099 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:38` | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/dist/audio.js` | 3,817 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:37` | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/dist/fusion-lab/session.js` | 1,005 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/dist/fusion-lab/voxel-rules.js` | 4,103 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/dist/music.js` | 9,514 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:64` | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/dist/phase-one/bridge-levels.js` | 4,138 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/dist/phase-one/bridge.js` | 6,968 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/phase-one-slice-browser.mjs:16` | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/dist/sound.js` | 7,902 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:76` | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/finish-components.js` | 2,129 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/superpowers/plans/2026-11-13-star-letter-finish-components.md:28,55` | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/game.js` | 396 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/game.json` | 63 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/geometry.js` | 3,792 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/layout.js` | 3,509 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/presentation.js` | 33,339 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/project.config.json` | 190 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/runtime.js` | 15,286 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/preview/session.js` | 9,848 | 2026-11-14 22:36 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/wechat-bridge/resources.test.mjs` | 3,707 | 2026-11-14 19:26 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:69` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/runtime.js` | 15,286 | 2026-11-14 21:34 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:87` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/runtime.test.mjs` | 17,202 | 2026-11-14 21:32 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:88` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/session.js` | 9,848 | 2026-11-14 20:07 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:7,27` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/session.test.mjs` | 11,173 | 2026-11-14 19:44 | 跟踪 | Godot 无，保留文档 `docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md:28,36` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/wechat-bridge/touch-regression.mjs` | 9,144 | 2026-11-14 21:42 | 跟踪 | Godot 无，保留文档 `docs/dev/gameplay/bridge-workshop/README.md:28`、`docs/review/gameplay/bridge-workshop/README.md:33`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |

</details>

<details>
<summary>1E · 历史船坞静态工程（343 件，21,188,876 B（21.19 MB），47 件未提交，296 件忽略）</summary>

旧船坞壳、一次性生产脚本及预览。先将独有导出与来源链记录入受保护快照，再按清单删。

| 路径 | 字节 | mtime | Git | 引用扫描 | 理由 / 建议 |
| --- | --- | --- | --- | --- | --- |
| `spikes/.DS_Store` | 6,148 | 2026-10-30 11:24 | 忽略／本地 | Godot 无，有效文档无精确命中 | spikes 根目录的 Finder 元数据；随档 1 收口 |
| `spikes/working-dock-static/arrival-art.py` | 2,013 | 2026-11-19 22:55 | **未提交 ??** | Godot 无，保留文档 `assets/art/journal-source/loading/brass-compass/README.md:22` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/arrival-needle.js` | 3,079 | 2026-11-23 16:22 | **未提交 ??** | Godot 无，保留文档 `art/motion/loading/arrival.md:19`、`assets/art/journal-source/loading/brass-compass/README.md:18` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/arrival-outdoor-art.py` | 1,853 | 2026-11-23 16:25 | **未提交 ??** | Godot 无，保留文档 `art/concepts/loading/source.md:14` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/arrival-outdoor.js` | 5,803 | 2026-11-23 16:23 | **未提交 ??** | Godot 无，保留文档 `art/motion/loading/arrival.md:19` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/arrival.js` | 8,191 | 2026-11-23 16:28 | **未提交 ??** | Godot 无，保留文档 `docs/review/loading-home-device-fit.md:7` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/boot.js` | 6,283 | 2026-11-23 16:28 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/bridge-build.mjs` | 3,715 | 2026-11-19 11:49 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/bridge-check.mjs` | 13,460 | 2026-11-19 11:55 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/bridge-save/README.md:19` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/bridge-route.js` | 14,696 | 2026-11-20 21:56 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/bridge-save.js` | 1,000 | 2026-11-19 11:42 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/build.mjs` | 2,944 | 2026-11-23 09:36 | **未提交 ??** | Godot 无，保留文档 `docs/dev/gameplay/star-chart-puzzle/README.md:35` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/chart-build.mjs` | 5,021 | 2026-11-19 11:59 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/chart-check.mjs` | 14,696 | 2026-11-19 12:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/chart-save/README.md:20` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/chart-route.js` | 10,546 | 2026-11-20 22:07 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/chart-route.test.mjs` | 4,326 | 2026-11-20 21:56 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/chart-save.js` | 1,449 | 2026-11-19 11:56 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/check.mjs` | 7,189 | 2026-11-19 12:19 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/convoy-save/README.md:23`（另 1 个文件） | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/compass-proof.py` | 3,219 | 2026-11-23 16:27 | **未提交 ??** | Godot 无，保留文档 `assets/art/journal-source/loading/brass-compass/README.md:16` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/compass_art.py` | 2,825 | 2026-11-20 09:13 | **未提交 ??** | Godot 无，保留文档 `assets/art/journal-source/loading/brass-compass/README.md:18` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/convoy-art.py` | 1,036 | 2026-11-19 17:25 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/convoy-check.mjs` | 7,648 | 2026-11-19 11:35 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/convoy-save/README.md:23` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/convoy-route.js` | 6,472 | 2026-11-20 21:51 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/convoy-view.js` | 8,531 | 2026-11-20 22:06 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/draft-fixtures.mjs` | 2,489 | 2026-11-19 11:55 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/export-art.py` | 4,999 | 2026-11-23 15:04 | **未提交 ??** | Godot 无，保留文档 `assets/art/journal-source/loading/README.md:7`、`assets/art/journal-source/loading/berth-gallery/README.md:5` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/export-rest.mjs` | 2,603 | 2026-11-23 13:43 | **未提交 ??** | Godot 无，保留文档 `assets/art/journal-source/loading/brass-compass/README.md:6` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/fixture-boot.js` | 1,400 | 2026-11-23 14:37 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/journey.js` | 4,518 | 2026-11-19 12:19 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/home/route-migration.md:42` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/journey.test.mjs` | 5,825 | 2026-11-19 11:59 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/convoy-save/README.md:23` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/motion-art.py` | 578 | 2026-11-19 12:13 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/motion-build.mjs` | 7,929 | 2026-11-23 14:32 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/motion-check.mjs` | 17,047 | 2026-11-23 15:05 | **未提交 ??** | Godot 无，保留文档 `docs/review/loading-home-device-fit.md:15` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/motion-effects.js` | 1,576 | 2026-11-19 14:50 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/motion-scene.js` | 5,455 | 2026-11-19 21:57 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/motion-scene.test.mjs` | 2,455 | 2026-11-19 12:26 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/motion-spine-build.mjs` | 2,264 | 2026-11-19 12:19 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/motion-spine-runtime.js` | 125,850 | 2026-11-19 12:19 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/motion-spine-runtime.json` | 654 | 2026-11-19 12:19 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/outdoor-build.mjs` | 8,838 | 2026-11-23 15:04 | **未提交 ??** | Godot 无，保留文档 `art/backgrounds/home/lobby-master.md:13`、`docs/review/home/godot/loading-home-art-review-response.md:49` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/outdoor-check.mjs` | 12,740 | 2026-11-23 13:54 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/client-motion/README.md:11,28,30,34` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/outdoor-view.js` | 15,388 | 2026-11-23 16:22 | **未提交 ??** | Godot 无，保留文档 `art/backgrounds/home/lobby-master.md:27`、`docs/review/home/godot/loading-home-art-review-response.md:38` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/package-dock.mjs` | 5,687 | 2026-11-23 16:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/play.html` | 641 | 2026-11-19 12:14 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/preview/LICENSE.txt` | 1,073 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 授权母本 `LICENSE` |
| `spikes/working-dock-static/preview/arrival-assets/OFL.txt` | 5,171 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 授权母本 `assets/fonts/OFL.txt` |
| `spikes/working-dock-static/preview/arrival-assets/arrival.ttf` | 11,336 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/loading/brass-compass/type/arrival.ttf` |
| `spikes/working-dock-static/preview/arrival-assets/muted.png` | 46,910 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/arrival-assets/porthole.jpg` | 664,353 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/arrival-assets/track.png` | 1,224 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `art/ui/loading/progress-track.png` |
| `spikes/working-dock-static/preview/arrival-layout.js` | 245 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/arrival-needle.js` | 3,025 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/arrival.js` | 7,595 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/assets/art/p1/loading-button.png` | 73,211 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/p1/loading-button.png` |
| `spikes/working-dock-static/preview/assets/art/p1/loading-plate.png` | 616,086 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/p1/loading-plate.png` |
| `spikes/working-dock-static/preview/assets/audio/level-complete.mp3` | 24,813 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/audio/level-complete.mp3` |
| `spikes/working-dock-static/preview/assets/audio/quiet-orbit.mp3` | 151,245 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `godot/tests/lobby_navigation_test.gd:64` | 同字节保留 `assets/audio/quiet-orbit.mp3` |
| `spikes/working-dock-static/preview/assets/audio/star-voyage.mp3` | 151,245 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `godot/tests/lobby_navigation_test.gd:63` | 同字节保留 `assets/audio/star-voyage.mp3` |
| `spikes/working-dock-static/preview/assets/xingji-pinke-icon.png` | 90,326 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/p1/icon.png` |
| `spikes/working-dock-static/preview/bridge-art.js` | 5,485 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/bridge-assets/OFL.txt` | 5,171 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 授权母本 `assets/fonts/OFL.txt` |
| `spikes/working-dock-static/preview/bridge-assets/bridge-display.ttf` | 48,752 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/bridge-display.ttf` |
| `spikes/working-dock-static/preview/bridge-assets/bridge-emblem.png` | 24,860 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/bridge-emblem.png` |
| `spikes/working-dock-static/preview/bridge-assets/bridge-journal.ttf` | 123,492 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/bridge-journal.ttf` |
| `spikes/working-dock-static/preview/bridge-assets/game.js` | 28 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/bridge-assets/guide-01-320.png` | 146,189 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-01-320.png` |
| `spikes/working-dock-static/preview/bridge-assets/guide-01-390.png` | 225,871 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-01-390.png` |
| `spikes/working-dock-static/preview/bridge-assets/guide-02-320.png` | 144,681 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-02-320.png` |
| `spikes/working-dock-static/preview/bridge-assets/guide-02-390.png` | 243,230 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-02-390.png` |
| `spikes/working-dock-static/preview/bridge-assets/guide-03-320.png` | 147,702 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-03-320.png` |
| `spikes/working-dock-static/preview/bridge-assets/guide-03-390.png` | 253,524 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/bridge-workshop/production/guide-03-390.png` |
| `spikes/working-dock-static/preview/bridge-assets/leather-base.png` | 37,747 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:15` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-base.png` |
| `spikes/working-dock-static/preview/bridge-assets/leather-tool-disabled.png` | 3,646 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:18` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-disabled.png` |
| `spikes/working-dock-static/preview/bridge-assets/leather-tool-pressed.png` | 5,019 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:17` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-pressed.png` |
| `spikes/working-dock-static/preview/bridge-assets/leather-tool.png` | 10,067 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:16` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool.png` |
| `spikes/working-dock-static/preview/bridge-assets/manifest.json` | 4,643 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/star-chart-design-files.mjs:14`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/bridge-assets/paper.jpg` | 99,800 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `demo/assets/star-letter-weaving/warm-paper.jpg` |
| `spikes/working-dock-static/preview/bridge-assets/sky.jpg` | 95,961 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/play-sky.jpg` |
| `spikes/working-dock-static/preview/bridge-assets/storybook-OFL.txt` | 4,350 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/bridge-assets/tool-hint.png` | 2,238 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:26` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-hint.png` |
| `spikes/working-dock-static/preview/bridge-assets/tool-rotate.png` | 1,520 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:24` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-rotate.png` |
| `spikes/working-dock-static/preview/bridge-assets/tool-undo.png` | 1,029 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:25` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-undo.png` |
| `spikes/working-dock-static/preview/bridge-finish-components.js` | 2,129 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/bridge-geometry.js` | 3,792 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/bridge-history.js` | 1,033 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/bridge-layout.js` | 3,549 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/bridge-levels.js` | 2,221 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/bridge-model.js` | 6,962 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/bridge-presentation.js` | 33,454 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/bridge-route.js` | 14,696 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/bridge-save.js` | 1,000 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/bridge-voxel.js` | 4,141 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/build.mjs` | 12,345 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-art.js` | 7,304 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-assets/OFL.txt` | 5,171 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 授权母本 `assets/fonts/OFL.txt` |
| `spikes/working-dock-static/preview/chart-assets/background.jpg` | 529,950 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/chart-assets/board-copper-rim.png` | 1,262 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:8` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/board-copper-rim.png` |
| `spikes/working-dock-static/preview/chart-assets/board-shadow.png` | 4,481 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:7` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/board-shadow.png` |
| `spikes/working-dock-static/preview/chart-assets/board-warm-paper.png` | 192,376 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:9` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/board-warm-paper.png` |
| `spikes/working-dock-static/preview/chart-assets/count-font.ttf` | 72,484 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/fonts/storybook-display.ttf` |
| `spikes/working-dock-static/preview/chart-assets/game.js` | 32 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-assets/journal.ttf` | 185,824 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/ui/journal.ttf` |
| `spikes/working-dock-static/preview/chart-assets/leather-base.png` | 37,747 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:15` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-base.png` |
| `spikes/working-dock-static/preview/chart-assets/leather-primary-disabled.png` | 5,238 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:21` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-primary-disabled.png` |
| `spikes/working-dock-static/preview/chart-assets/leather-primary-pressed.png` | 7,750 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:20` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-primary-pressed.png` |
| `spikes/working-dock-static/preview/chart-assets/leather-primary.png` | 17,515 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:19` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-primary.png` |
| `spikes/working-dock-static/preview/chart-assets/leather-receipt-pressed.png` | 18,347 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:23` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/leather-receipt-pressed.png` |
| `spikes/working-dock-static/preview/chart-assets/leather-receipt.png` | 47,453 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:22` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/leather-receipt.png` |
| `spikes/working-dock-static/preview/chart-assets/leather-tool-disabled.png` | 3,646 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:18` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-disabled.png` |
| `spikes/working-dock-static/preview/chart-assets/leather-tool-pressed.png` | 5,019 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:17` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-pressed.png` |
| `spikes/working-dock-static/preview/chart-assets/leather-tool.png` | 10,067 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:16` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool.png` |
| `spikes/working-dock-static/preview/chart-assets/manifest.json` | 9,270 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/star-chart-design-files.mjs:14`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-assets/menu-switch-off.png` | 507 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:14` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/menu-switch-off.png` |
| `spikes/working-dock-static/preview/chart-assets/menu-switch-on.png` | 521 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:13` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/menu-switch-on.png` |
| `spikes/working-dock-static/preview/chart-assets/net-j01.jpg` | 286,890 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/chart-assets/storybook-OFL.txt` | 4,350 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-assets/tool-hint.png` | 2,238 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:26` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-hint.png` |
| `spikes/working-dock-static/preview/chart-assets/tool-rotate.png` | 1,520 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:24` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-rotate.png` |
| `spikes/working-dock-static/preview/chart-assets/tool-undo.png` | 1,029 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:25` | 同字节保留 `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-undo.png` |
| `spikes/working-dock-static/preview/chart-assets/tray-paper-inlay.png` | 35,768 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:10` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/tray-paper-inlay.png` |
| `spikes/working-dock-static/preview/chart-assets/tray-plaque-blank.png` | 4,578 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:11` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/tray-plaque-blank.png` |
| `spikes/working-dock-static/preview/chart-assets/tray-rivet.png` | 191 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/star-chart-puzzle/art.js:12` | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/tray-rivet.png` |
| `spikes/working-dock-static/preview/chart-assets/warm-paper-panel.png` | 24,900 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/pk-paper-panel.png` |
| `spikes/working-dock-static/preview/chart-data.js` | 14,444 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-guides/game.js` | 32 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-guides/guide-01-320.png` | 104,958 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-01-320.png` |
| `spikes/working-dock-static/preview/chart-guides/guide-01-390.png` | 210,727 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-01-390.png` |
| `spikes/working-dock-static/preview/chart-guides/guide-02-320.png` | 83,086 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-02-320.png` |
| `spikes/working-dock-static/preview/chart-guides/guide-02-390.png` | 157,680 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-02-390.png` |
| `spikes/working-dock-static/preview/chart-guides/guide-03-320.png` | 84,392 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-03-320.png` |
| `spikes/working-dock-static/preview/chart-guides/guide-03-390.png` | 154,474 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-03-390.png` |
| `spikes/working-dock-static/preview/chart-guides/guide-04-320.png` | 90,135 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-04-320.png` |
| `spikes/working-dock-static/preview/chart-guides/guide-04-390.png` | 162,146 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-04-390.png` |
| `spikes/working-dock-static/preview/chart-guides/guide-05-320.png` | 96,576 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-05-320.png` |
| `spikes/working-dock-static/preview/chart-guides/guide-05-390.png` | 177,724 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/play/star-chart-puzzle/production/guide-05-390.png` |
| `spikes/working-dock-static/preview/chart-guides/manifest.json` | 3,658 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/star-chart-design-files.mjs:14`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-layout.js` | 3,862 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-levels.js` | 2,699 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-model.js` | 12,744 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-pieces.js` | 2,398 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-presentation.js` | 28,350 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-route.js` | 10,546 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-save.js` | 1,449 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-session.js` | 21,105 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/chart-transactions.js` | 9,747 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/convoy-assets/boat-1.png` | 23,208 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/convoy-assets/boat-2.png` | 25,367 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/convoy-assets/crate.png` | 27,565 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/convoy-assets/exit-portal.png` | 24,994 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/convoy-assets/felt.png` | 1,213 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/convoy-assets/frame.png` | 3,445 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/convoy-assets/game.js` | 33 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/convoy-assets/paper.png` | 37,781 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/convoy-assets/sky.jpg` | 108,081 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/convoy-levels.js` | 1,471 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/convoy-model.js` | 10,726 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/convoy-route.js` | 6,472 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/convoy-view.js` | 8,531 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/art-assets.js` | 3,079 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:36` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/audio.js` | 4,137 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:37` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/canvas-path.js` | 3,771 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tools/packing-route-recompose/sync-runtime.mjs:11`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/controller.js` | 73,352 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/fragment-performance.mjs:16`（另 2 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/core.js` | 15,486 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:40` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/crew-family-data.js` | 2,792 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:41` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/crew-family-materials.js` | 2,469 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:42` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/crew-l-sample.js` | 2,153 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:43` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/crew-surface.js` | 4,531 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:44` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/image-resources.js` | 3,290 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:45` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/journal-art.js` | 6,369 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:46` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/journal-atmosphere.js` | 12,524 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:47` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/journal-collections.js` | 21,250 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:48` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/journal-home-view.js` | 6,801 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:49` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/journal-home.js` | 6,877 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/journal-interface.test.js:12`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/journal-navigation.js` | 1,339 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:51` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/journal-ui.js` | 50,629 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:52` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/levels.js` | 9,121 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:53` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/linked-campaign-data.js` | 11,705 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:54` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/linked-clutch.js` | 3,908 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:55` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/linked-creature.js` | 1,672 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:56` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/linked-dock.js` | 6,008 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:57` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/linked-feel.js` | 10,570 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tools/build-phase-one-slice.mjs:25`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/linked-guide.js` | 4,762 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tools/build-phase-one-slice.mjs:26`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/linked-hint-ui.js` | 4,948 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:60` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/linked-hint.js` | 11,264 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:61` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/linked-materials.js` | 7,852 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:62` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/linked-ui.js` | 17,708 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tools/build-phase-one-slice.mjs:24`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/music.js` | 9,557 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:64` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/packing-art.js` | 4,837 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:65` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/packing-campaign.js` | 899 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:66` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/packing-draw.js` | 37,369 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:67` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/packing-guidance.js` | 9,594 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:68` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/packing-plush.js` | 8,852 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:69` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/packing-storage.js` | 13,119 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:70` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/packing-view.js` | 9,371 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/development-handoff.md:64`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/production-campaign.js` | 2,775 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/journal-interface.test.js:8`（另 2 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/relay-campaign-data.js` | 12,841 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:73` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/render.js` | 41,358 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/settings-resource-wait-browser.mjs:45`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/resource-loading.js` | 7,309 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:75` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/settings-art.js` | 1,883 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/settings-panel.js` | 11,823 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/sound.js` | 7,945 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:76` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/storage.js` | 6,657 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:77` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dist/transfer-campaign-data.js` | 13,165 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:78` | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dock-assets/OFL.txt` | 4,350 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 授权母本 `assets/art/journal-source/home/handmade/working-dock/life/OFL.txt` |
| `spikes/working-dock-static/preview/dock-assets/dock-display.ttf` | 12,568 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/life/dock-display.ttf` |
| `spikes/working-dock-static/preview/dock-assets/game.js` | 16 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dock-assets/margins.jpg` | 55,078 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/home/static-dock/README.md:20` | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/dock-assets/parts.png` | 720,547 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/home/static-dock/README.md:20` | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/dock-assets/rest.jpg` | 535,499 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/loading/brass-compass/dock-rest.jpg` |
| `spikes/working-dock-static/preview/dock-assets/stage.jpg` | 708,082 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `assets/art/journal-source/loading/README.md:7`（另 2 个文件） | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/dock-boot.js` | 6,135 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dock-layout.js` | 1,203 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dock-legacy.js` | 318 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dock-motion-0/environment-sky-depth.png` | 1,317,621 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/environment/sky-depth.png` |
| `spikes/working-dock-static/preview/dock-motion-0/environment-sky-foreground.png` | 594,484 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/dock-motion-0/environment-water-reflections.png` | 155,239 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/environment/water-reflections.png` |
| `spikes/working-dock-static/preview/dock-motion-0/game.js` | 32 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dock-motion-0/manifest.json` | 1,558 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/star-chart-design-files.mjs:14`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dock-motion-0/transit-port-moon.png` | 4,572 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/transit/port-moon.png` |
| `spikes/working-dock-static/preview/dock-motion-1/assembly-assembly.png` | 374,074 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/assembly/assembly.png` |
| `spikes/working-dock-static/preview/dock-motion-1/environment-water-glints.png` | 98,850 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/environment/water-glints.png` |
| `spikes/working-dock-static/preview/dock-motion-1/game.js` | 32 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dock-motion-1/life-berth-clean.png` | 720,066 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/life/berth-clean.png` |
| `spikes/working-dock-static/preview/dock-motion-1/life-berth-foreground.png` | 31,831 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/life/berth-foreground.png` |
| `spikes/working-dock-static/preview/dock-motion-1/life-scene-patches.png` | 844,276 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/life/scene-patches.png` |
| `spikes/working-dock-static/preview/dock-motion-1/manifest.json` | 2,211 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/star-chart-design-files.mjs:14`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dock-motion-1/transit-mini-eyes.png` | 1,533 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/transit/mini-eyes.png` |
| `spikes/working-dock-static/preview/dock-motion-2/cart-brass.png` | 152,827 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/cart/brass.png` |
| `spikes/working-dock-static/preview/dock-motion-2/cart-canvas.png` | 177,373 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/cart/canvas.png` |
| `spikes/working-dock-static/preview/dock-motion-2/cart-foreground.png` | 276,973 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/cart/foreground.png` |
| `spikes/working-dock-static/preview/dock-motion-2/cart-iron.png` | 152,985 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/cart/iron.png` |
| `spikes/working-dock-static/preview/dock-motion-2/cart-wheel-face.png` | 25,270 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/cart/wheel-face.png` |
| `spikes/working-dock-static/preview/dock-motion-2/cart-wood.png` | 153,488 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/cart/wood.png` |
| `spikes/working-dock-static/preview/dock-motion-2/game.js` | 32 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dock-motion-2/hero-continue-tag.png` | 65,492 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/hero/continue-tag.png` |
| `spikes/working-dock-static/preview/dock-motion-2/hero-packing-partner.png` | 14,132 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/hero/packing-partner.png` |
| `spikes/working-dock-static/preview/dock-motion-2/hero-packing-underpaint.png` | 16,834 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/hero/packing-underpaint.png` |
| `spikes/working-dock-static/preview/dock-motion-2/manifest.json` | 5,815 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/star-chart-design-files.mjs:14`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/dock-motion-2/transit-companions.png` | 41,826 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/hero/companions.png` |
| `spikes/working-dock-static/preview/dock-motion-2/transit-distant-planet.png` | 122,254 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/transit/distant-planet.png` |
| `spikes/working-dock-static/preview/dock-motion-2/transit-mini-rest-cloth.png` | 13,805 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/transit/mini-rest-cloth.png` |
| `spikes/working-dock-static/preview/dock-motion-2/transit-port-planet.png` | 19,396 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/transit/port-planet.png` |
| `spikes/working-dock-static/preview/dock-motion-2/transit-rim-left.png` | 38,329 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/transit/rim-left.png` |
| `spikes/working-dock-static/preview/dock-motion-2/transit-rim-right.png` | 34,995 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/transit/rim-right.png` |
| `spikes/working-dock-static/preview/dock-motion-2/transit-window-mask.png` | 21,146 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-source/home/handmade/working-dock/transit/window-mask.png` |
| `spikes/working-dock-static/preview/dock-view.js` | 10,989 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/home/client-motion/README.md:73`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/fixture-boot.js` | 1,400 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/game.js` | 328 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/game.json` | 897 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/album-paper.jpg` | 75,270 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/album-paper.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/buddy-04.jpg` | 269,538 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/buddy-04.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/buddy-08.jpg` | 272,882 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/buddy-08.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/buddy-12.jpg` | 268,595 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/buddy-12.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/buddy-16.jpg` | 263,913 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/buddy-16.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/buddy-19.jpg` | 270,177 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/buddy-19.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/buddy-25.jpg` | 270,016 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/buddy-25.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/crumpled-paper.jpg` | 57,028 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/crumpled-paper.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/friends-ui.png` | 701,499 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/friends-ui.png` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/home-icons.png` | 28,016 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/home-icons.png` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/home-ui.png` | 179,841 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/loading-guide-browser.mjs:12`（另 1 个文件） | 同字节保留 `assets/art/journal-native/home-ui.png` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/pk-cabin-single.png` | 214,099 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/phase-one-slice-browser.mjs:134,136` | 同字节保留 `assets/art/journal-native/pk-cabin-single.png` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/pk-cabin-wide.png` | 222,217 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/pk-cabin-wide.png` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/pk-cloth.png` | 1,280 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/pk-cloth.png` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/play-sky.jpg` | 95,961 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/play-sky.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/postcard-1.jpg` | 174,488 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/postcard-1.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/postcard-2.jpg` | 51,906 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/postcard-2.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/postcard-3.jpg` | 51,292 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/postcard-3.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/postcard-4.jpg` | 52,239 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/postcard-4.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/postcard-5.jpg` | 49,313 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/postcard-5.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/postcard-6.jpg` | 51,698 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/postcard-6.jpg` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/route-islands.png` | 140,312 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/route-islands.png` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/route-ring.png` | 8,197 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/route-ring.png` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/route-ui.png` | 30,560 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/route-ui.png` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/settings-panel.png` | 193,025 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-panel.png` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/settings-ui.png` | 60,253 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-ui.png` |
| `spikes/working-dock-static/preview/journal-assets/assets/journal/washes.png` | 9,042 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/washes.png` |
| `spikes/working-dock-static/preview/journal-assets/game.js` | 49 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/journey-assets/assets/fonts/OFL.txt` | 5,171 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `assets/art/journal-source/play/star-chart-puzzle/prepare-font.py:17` | 授权母本 `assets/fonts/OFL.txt` |
| `spikes/working-dock-static/preview/journey-assets/assets/fonts/packing-journal.ttf` | 254,772 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧编码／旧工程内副本，确认可再生或保全样本 |
| `spikes/working-dock-static/preview/journey-assets/assets/fonts/star-journal.ttf` | 295,384 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:124` | 同字节保留 `assets/fonts/star-journal.ttf` |
| `spikes/working-dock-static/preview/journey-assets/assets/fonts/storybook-OFL.txt` | 4,350 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/journey-assets/assets/fonts/storybook-display.ttf` | 72,484 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/fonts/storybook-display.ttf` |
| `spikes/working-dock-static/preview/journey-assets/assets/journal/pk-leather-button.png` | 66,062 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/pk-leather-button.png` |
| `spikes/working-dock-static/preview/journey-assets/assets/journal/pk-paper-panel.png` | 24,900 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/pk-paper-panel.png` |
| `spikes/working-dock-static/preview/journey-assets/assets/journal/pk-pocket-panel.png` | 88,980 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/pk-pocket-panel.png` |
| `spikes/working-dock-static/preview/journey-assets/assets/journal/settings-close.png` | 7,215 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-close.png` |
| `spikes/working-dock-static/preview/journey-assets/assets/journal/settings-compass-thumb.png` | 9,416 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-compass-thumb.png` |
| `spikes/working-dock-static/preview/journey-assets/assets/journal/settings-frame.png` | 363,972 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/settings-resource-wait-browser.mjs:17` | 同字节保留 `assets/art/journal-native/settings-frame.png` |
| `spikes/working-dock-static/preview/journey-assets/assets/journal/settings-green-track.png` | 11,469 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-green-track.png` |
| `spikes/working-dock-static/preview/journey-assets/assets/journal/settings-plaque.png` | 49,042 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-plaque.png` |
| `spikes/working-dock-static/preview/journey-assets/assets/journal/settings-primary.png` | 55,708 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-primary.png` |
| `spikes/working-dock-static/preview/journey-assets/assets/journal/settings-restart.png` | 4,982 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-restart.png` |
| `spikes/working-dock-static/preview/journey-assets/assets/journal/settings-resume.png` | 8,028 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-resume.png` |
| `spikes/working-dock-static/preview/journey-assets/assets/journal/settings-rules.png` | 5,816 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-rules.png` |
| `spikes/working-dock-static/preview/journey-assets/assets/journal/settings-saddle-track.png` | 11,226 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-saddle-track.png` |
| `spikes/working-dock-static/preview/journey-assets/assets/journal/settings-secondary.png` | 26,286 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/journal-native/settings-secondary.png` |
| `spikes/working-dock-static/preview/journey-assets/game.js` | 45 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/journey.js` | 4,518 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/linked-assets/assets/crew-family/A.png` | 9,110 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/linked-native/crew-family/A.png` |
| `spikes/working-dock-static/preview/linked-assets/assets/crew-family/B.png` | 2,378 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/linked-native/crew-family/B.png` |
| `spikes/working-dock-static/preview/linked-assets/assets/crew-family/C.png` | 5,871 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/linked-native/crew-family/C.png` |
| `spikes/working-dock-static/preview/linked-assets/assets/crew-family/D.png` | 7,803 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/linked-native/crew-family/D.png` |
| `spikes/working-dock-static/preview/linked-assets/assets/crew-family/E.png` | 3,166 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/linked-native/crew-family/E.png` |
| `spikes/working-dock-static/preview/linked-assets/assets/crew-family/F.png` | 6,832 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/linked-native/crew-family/F.png` |
| `spikes/working-dock-static/preview/linked-assets/assets/crew-family/G.png` | 14,721 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/linked-native/crew-family/G.png` |
| `spikes/working-dock-static/preview/linked-assets/assets/crew-l-sample/turn-0.png` | 14,771 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/linked-native/crew-l-sample/turn-0.png` |
| `spikes/working-dock-static/preview/linked-assets/assets/crew-l-sample/turn-1.png` | 13,251 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/linked-native/crew-l-sample/turn-1.png` |
| `spikes/working-dock-static/preview/linked-assets/assets/crew-l-sample/turn-2.png` | 13,927 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/linked-native/crew-l-sample/turn-2.png` |
| `spikes/working-dock-static/preview/linked-assets/assets/crew-l-sample/turn-3.png` | 13,101 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 同字节保留 `assets/art/linked-native/crew-l-sample/turn-3.png` |
| `spikes/working-dock-static/preview/linked-assets/assets/linked-materials/boarding-console.png` | 39,836 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `assets/art/build-linked-native.mjs:14`（另 1 个文件） | 同字节保留 `assets/art/linked-native/linked-materials/boarding-console.png` |
| `spikes/working-dock-static/preview/linked-assets/assets/linked-materials/hull-wide-short.png` | 28,122 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `assets/art/build-linked-native.mjs:15`（另 1 个文件） | 同字节保留 `assets/art/linked-native/linked-materials/hull-wide-short.png` |
| `spikes/working-dock-static/preview/linked-assets/assets/linked-materials/hull-wide.png` | 28,464 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `assets/art/build-linked-native.mjs:14`（另 1 个文件） | 同字节保留 `assets/art/linked-native/linked-materials/hull-wide.png` |
| `spikes/working-dock-static/preview/linked-assets/assets/linked-materials/navigation-controls.png` | 33,679 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `assets/art/build-linked-native.mjs:14`（另 1 个文件） | 同字节保留 `assets/art/linked-native/linked-materials/navigation-controls.png` |
| `spikes/working-dock-static/preview/linked-assets/game.js` | 45 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/motion-assets.js` | 1,684 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/motion-cart-render.js` | 8,134 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/motion-cart-rig.js` | 4,001 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/motion-crew-pose.js` | 823 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/motion-data.js` | 8,118 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/motion-effects.js` | 1,576 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/motion-flight.js` | 2,746 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/motion-hero.js` | 4,577 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/motion-lobby.js` | 3,150 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/motion-presentation.js` | 5,883 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/motion-scene.js` | 5,455 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/motion-spine-LICENSE` | 1,468 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 授权母本 `demo/tools/working-dock-hero/vendor/LICENSE` |
| `spikes/working-dock-static/preview/motion-spine.js` | 125,850 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/motion-timeline.js` | 4,235 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/outdoor-assets.js` | 10,329 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/outdoor-painter.js` | 18,618 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/outdoor-plaques.js` | 2,365 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/outdoor-ramp.js` | 2,091 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/outdoor-sky.js` | 10,795 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/outdoor-view.js` | 15,357 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/project.config.json` | 2,958 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/runtime.js` | 17,115 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/tests/browser-harness.html` | 7,455 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中，路径待核 `demo/tests/settings-resource-wait-browser.mjs:22,45`（另 1 个文件） | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/tests/dock-modules.json` | 900 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/preview/tests/play.html` | 641 | 2026-11-23 15:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | 旧构建产物，确认源与配方归档 |
| `spikes/working-dock-static/settings-routes-check.mjs` | 9,139 | 2026-11-20 22:07 | **未提交 ??** | Godot 无，保留文档 `docs/review/settings/README.md:70` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/settings-routes.test.mjs` | 10,508 | 2026-11-20 21:56 | **未提交 ??** | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/split-compass.py` | 3,314 | 2026-11-19 22:33 | **未提交 ??** | Godot 无，保留文档 `assets/art/journal-source/loading/brass-compass/README.md:16` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/working-dock-static/view.js` | 10,989 | 2026-11-22 10:45 | **未提交 ??** | Godot 无，保留文档 `docs/review/loading-home-device-fit.md:15` | 旧宿主源码／配置模板／测试，保全快照再清理 |

</details>

<details>
<summary>1F · 宿主冒烟试验（9 件，22,592 B（0.02 MB），0 件未提交，0 件忽略）</summary>

过时的 Web／抖音 Canvas 冒烟。留历史复现资料，按清单删。

| 路径 | 字节 | mtime | Git | 引用扫描 | 理由 / 建议 |
| --- | --- | --- | --- | --- | --- |
| `spikes/platform-smoke/README.md` | 5,409 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/development-slice.md:84` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/platform-smoke/browser.test.mjs` | 4,163 | 2026-11-09 12:29 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/platform-smoke/build.mjs` | 2,172 | 2026-11-09 12:29 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/platform-smoke/host.test.mjs` | 3,148 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/development-slice.md:37` | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/platform-smoke/index.html` | 594 | 2026-11-09 12:29 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/platform-smoke/probe.mjs` | 1,346 | 2026-11-09 12:29 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/platform-smoke/smoke.mjs` | 2,670 | 2026-11-09 12:29 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/platform-smoke/tt-host.mjs` | 1,358 | 2026-11-09 12:29 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |
| `spikes/platform-smoke/web-host.mjs` | 1,732 | 2026-11-09 12:29 | 跟踪 | Godot 无，有效文档无精确命中 | 旧宿主源码／配置模板／测试，保全快照再清理 |

</details>

<details>
<summary>2A · Finder 元数据（34 件，333,960 B（0.33 MB），0 件未提交，34 件忽略）</summary>

文件系统生成。确认无被产品读取的路径后，逐个移除。

| 路径 | 字节 | mtime | Git | 引用扫描 | 理由 / 建议 |
| --- | --- | --- | --- | --- | --- |
| `.DS_Store` | 16,388 | 2026-11-26 10:02 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `art/.DS_Store` | 18,436 | 2026-11-24 22:01 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `assets/.DS_Store` | 10,244 | 2026-10-30 22:25 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `assets/art/.DS_Store` | 8,196 | 2026-10-30 22:26 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `assets/art/reference/.DS_Store` | 6,148 | 2026-10-30 22:26 | 忽略／本地 | Godot 无，历史文档 `docs/maintenance/cleanup-audit.md:88`，脚本／清单 `docs/maintenance/cleanup-audit.json:330` | Finder 元数据 |
| `assets/art/reference/concepts/.DS_Store` | 10,244 | 2026-11-02 20:44 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `assets/audio/.DS_Store` | 6,148 | 2026-10-29 23:05 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `demo/.DS_Store` | 10,244 | 2026-10-30 11:24 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `demo/assets/.DS_Store` | 10,244 | 2026-10-30 11:24 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/.DS_Store` | 18,436 | 2026-11-24 22:02 | 忽略／本地 | Godot 无，历史文档 `docs/maintenance/cleanup-audit.md:87`，脚本／清单 `docs/maintenance/cleanup-audit.json:324` | Finder 元数据 |
| `docs/dev/.DS_Store` | 6,148 | 2026-11-24 22:02 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/dev/route/.DS_Store` | 6,148 | 2026-11-24 22:02 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/dev/route/packing/.DS_Store` | 6,148 | 2026-11-24 18:07 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/.DS_Store` | 18,436 | 2026-11-16 22:31 | 忽略／本地 | Godot 无，历史文档 `docs/maintenance/cleanup-audit.md:89`，脚本／清单 `docs/maintenance/cleanup-audit.json:336` | Finder 元数据 |
| `docs/game-design/gameplay/.DS_Store` | 14,340 | 2026-11-09 09:25 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/gameplay/packing/.DS_Store` | 10,244 | 2026-11-08 16:01 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/gameplay/packing/planning/.DS_Store` | 12,292 | 2026-11-11 10:00 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/gameplay/star-chart-puzzle/.DS_Store` | 8,196 | 2026-11-08 19:30 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/gameplay/star-chart-puzzle/planning/.DS_Store` | 12,292 | 2026-11-08 19:32 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/gameplay/star-letter-weaving/.DS_Store` | 10,244 | 2026-11-08 14:47 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/gameplay/star-letter-weaving/planning/.DS_Store` | 12,292 | 2026-11-08 12:17 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/gameplay/star-letter-weaving/planning/board-states/.DS_Store` | 6,148 | 2026-11-08 12:17 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/gameplay/star-letter-weaving/planning/hint-drawer/.DS_Store` | 6,148 | 2026-11-08 12:17 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/gameplay/star-letter-weaving/planning/onboarding/.DS_Store` | 6,148 | 2026-11-08 14:02 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/gameplay/star-letter-weaving/planning/session-menu/.DS_Store` | 6,148 | 2026-11-08 14:02 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/gameplay/star-letter-weaving/planning/signal-reading/.DS_Store` | 6,148 | 2026-11-08 14:02 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/gameplay/starport-convoy/.DS_Store` | 10,244 | 2026-11-09 09:28 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/gameplay/starport-convoy/planning/.DS_Store` | 12,292 | 2026-11-09 12:14 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/game-design/route/.DS_Store` | 8,196 | 2026-11-06 12:50 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/review/.DS_Store` | 10,244 | 2026-11-24 23:29 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/review/gameplay/.DS_Store` | 8,196 | 2026-11-09 09:25 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/review/gameplay/star-chart-puzzle/.DS_Store` | 8,196 | 2026-11-09 09:25 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/review/home/design-atlas/.DS_Store` | 8,196 | 2026-11-06 12:49 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |
| `docs/review/route/.DS_Store` | 6,148 | 2026-11-24 23:29 | 忽略／本地 | Godot 无，有效文档无精确命中 | Finder 元数据 |

</details>

<details>
<summary>2B · 旧浏览器本机验证产物（14 件，4,122,670 B（4.12 MB），0 件未提交，14 件忽略）</summary>

已忽略的 demo/validation 临时输出。留住当前复核和生产源，删除已确认可再生成副本。

| 路径 | 字节 | mtime | Git | 引用扫描 | 理由 / 建议 |
| --- | --- | --- | --- | --- | --- |
| `demo/validation/home-arrival/approach.png` | 655,094 | 2026-10-29 21:03 | 忽略／本地 | Godot 无，有效文档无精确命中 | 临时导出目录的文件／压缩包；同批产物的相互加载随本组退役 |
| `demo/validation/home-arrival/home.png` | 654,369 | 2026-10-29 21:03 | 忽略／本地 | Godot 无，有效文档无精确命中 | 临时导出目录的文件／压缩包；同批产物的相互加载随本组退役 |
| `demo/validation/home-arrival/settle.png` | 653,722 | 2026-10-29 21:03 | 忽略／本地 | Godot 无，有效文档无精确命中 | 临时导出目录的文件／压缩包；同批产物的相互加载随本组退役 |
| `demo/validation/home-arrival/start.png` | 655,080 | 2026-10-29 21:03 | 忽略／本地 | Godot 无，有效文档无精确命中 | 临时导出目录的文件／压缩包；同批产物的相互加载随本组退役 |
| `demo/validation/starport-convoy-web.zip` | 934,466 | 2026-11-27 15:27 | 忽略／本地 | Godot 无，有效文档无精确命中 | 临时导出目录的文件／压缩包；同批产物的相互加载随本组退役 |
| `demo/validation/starport-convoy-web/LICENSE` | 1,073 | 2026-11-27 15:27 | 忽略／本地 | Godot 无，有效文档无精确命中，脚本／清单 `demo/validation/starport-convoy-web/release-manifest.json:112` | 临时导出目录的文件／压缩包；同批产物的相互加载随本组退役 |
| `demo/validation/starport-convoy-web/assets/cabin-complete.webp` | 121,316 | 2026-11-27 15:27 | 忽略／本地 | Godot 无，有效文档无精确命中，脚本／清单 `demo/validation/starport-convoy-web/art.js:24`（另 2 个文件） | 临时导出目录的文件／压缩包；同批产物的相互加载随本组退役 |
| `demo/validation/starport-convoy-web/assets/cargo-crate.webp` | 25,894 | 2026-11-27 15:27 | 忽略／本地 | Godot 无，有效文档无精确命中，脚本／清单 `demo/validation/starport-convoy-web/art.js:39`（另 2 个文件） | 临时导出目录的文件／压缩包；同批产物的相互加载随本组退役 |
| `demo/validation/starport-convoy-web/assets/friends-ui.webp` | 7,200 | 2026-11-27 15:27 | 忽略／本地 | Godot 无，有效文档无精确命中，脚本／清单 `demo/validation/starport-convoy-web/art.js:14`（另 2 个文件） | 临时导出目录的文件／压缩包；同批产物的相互加载随本组退役 |
| `demo/validation/starport-convoy-web/assets/home-ui.webp` | 202,310 | 2026-11-27 15:27 | 忽略／本地 | Godot 无，有效文档无精确命中，脚本／清单 `demo/validation/starport-convoy-web/art.js:9`（另 2 个文件） | 临时导出目录的文件／压缩包；同批产物的相互加载随本组退役 |
| `demo/validation/starport-convoy-web/assets/play-single.webp` | 92,034 | 2026-11-27 15:27 | 忽略／本地 | Godot 无，有效文档无精确命中，脚本／清单 `demo/validation/starport-convoy-web/art.js:4`（另 2 个文件） | 临时导出目录的文件／压缩包；同批产物的相互加载随本组退役 |
| `demo/validation/starport-convoy-web/assets/settings-panel.webp` | 103,552 | 2026-11-27 15:27 | 忽略／本地 | Godot 无，有效文档无精确命中，脚本／清单 `demo/validation/starport-convoy-web/art.js:19`（另 2 个文件） | 临时导出目录的文件／压缩包；同批产物的相互加载随本组退役 |
| `demo/validation/starport-convoy-web/assets/washes.webp` | 3,858 | 2026-11-27 15:27 | 忽略／本地 | Godot 无，有效文档无精确命中，脚本／清单 `demo/validation/starport-convoy-web/art.js:29`（另 2 个文件） | 临时导出目录的文件／压缩包；同批产物的相互加载随本组退役 |
| `demo/validation/starport-convoy-web/index.html` | 12,702 | 2026-11-27 15:27 | 忽略／本地 | Godot 无，有效文档无精确命中，脚本／清单 `demo/validation/starport-convoy-web/DEPLOY.txt:3,6`（另 1 个文件） | 临时导出目录的文件／压缩包；同批产物的相互加载随本组退役 |

</details>

<details>
<summary>2C · 旧微信专用浏览器测试（2 件，13,973 B（0.01 MB），0 件未提交，0 件忽略）</summary>

仅在退役微信 Web harness 使用、无当前输入或生产台账引用。随档 1 协调退役，清理旧测试入口。

| 路径 | 字节 | mtime | Git | 引用扫描 | 理由 / 建议 |
| --- | --- | --- | --- | --- | --- |
| `demo/tests/relay-native-small.mjs` | 9,229 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 只读扫描未见 Godot 链或现行说明依赖；随原宿主退出 |
| `demo/tests/wechat-visual.mjs` | 4,744 | 2026-11-09 13:04 | 跟踪 | Godot 无，有效文档无精确命中 | 只读扫描未见 Godot 链或现行说明依赖；随原宿主退出 |

</details>

<details>
<summary>2D · 历史对比中不再引用的派生（3 件，552,880 B（0.55 MB），0 件未提交，0 件忽略）</summary>

有正证据支持的无消费者副本。留同哈希母版或同目录原成品，删派生。

| 路径 | 字节 | mtime | Git | 引用扫描 | 理由 / 建议 |
| --- | --- | --- | --- | --- | --- |
| `assets/art/journal-source/marketing/packabunchas-fairytale-poster-revised-720x1280-under200kb.jpg` | 178,193 | 2026-10-30 11:04 | 跟踪 | Godot 无，有效文档无精确命中 | 尺寸名证实压缩投放副本，保留同名前缀 PNG 原图及 .prompt.txt |
| `assets/art/journal-source/marketing/packabunchas-gameplay-poster-720x1280-under200kb.jpg` | 181,821 | 2026-10-30 11:04 | 跟踪 | Godot 无，有效文档无精确命中 | 尺寸名证实压缩投放副本，保留同名前缀 PNG 原图及 .prompt.txt |
| `assets/art/journal-source/marketing/packabunchas-route-poster-720x1280-under200kb.jpg` | 192,866 | 2026-10-30 11:04 | 跟踪 | Godot 无，有效文档无精确命中 | 尺寸名证实压缩投放副本，保留同名前缀 PNG 原图及 .prompt.txt |

</details>

## 附录 B · 档 3 逐文件与代表保留

<details>
<summary>3A · 旧运行、历史过程与历史设计图册（508 件，285,414,075 B（285.41 MB），117 件未提交，0 件忽略）</summary>

精简历史媒介。保留索引、已定稿源和唯一真机／功能证据。清理后更新保留文档链接。

| 路径 | 字节 | mtime | Git | 引用扫描 | 理由 / 建议 |
| --- | --- | --- | --- | --- | --- |
| `docs/review/gameplay/bridge-workshop/runtime/b01-01-read-320x568.png` | 195,333 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:41`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:620` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b01-01-read-390x844.png` | 334,817 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:41`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:632` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b01-03-straighten-320x568.png` | 195,782 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:42`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:644` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b01-03-straighten-390x844.png` | 335,806 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:42`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:658` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b01-04-blocked-320x568.png` | 194,149 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:43`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:672` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b01-04-blocked-390x844.png` | 334,234 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:43`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:691` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b01-hint-03-step-320x568.png` | 196,119 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:44`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:710` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b01-hint-03-step-390x844.png` | 338,915 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:44`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:729` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-00-opening-320x568.png` | 196,605 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:13`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:22` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-00-opening-390x844.png` | 334,394 | 2026-11-14 22:44 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/bridge-workshop/ui-art/godot-art-direction.md:32`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:34` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-02-lower-320x568.png` | 190,210 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:14`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:46` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-02-lower-390x844.png` | 326,482 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:14`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:69` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-05-two-routes-320x568.png` | 190,765 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:25`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:322` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-05-two-routes-390x844.png` | 323,567 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:25`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:353` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-06-legal-320x568.png` | 191,409 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:22`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:174` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-06-legal-390x844.png` | 327,811 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:22`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:207` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-08-receipt-320x568.png` | 190,866 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:26`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:384` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-08-receipt-390x844.png` | 326,998 | 2026-11-14 22:44 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/bridge-workshop/ui-art/godot-art-direction.md:32`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:422` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-held-feedback-320x568.png` | 188,001 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:21`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:122` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-held-feedback-390x844.png` | 321,621 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:21`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:148` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-invalid-0deg-320x568.png` | 192,532 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:32`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:460` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-invalid-0deg-390x844.png` | 330,295 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:32`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:477` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-invalid-180deg-320x568.png` | 192,386 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:34`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:532` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-invalid-180deg-390x844.png` | 330,637 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:34`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:553` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-invalid-270deg-320x568.png` | 191,602 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:35`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:574` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-invalid-270deg-390x844.png` | 328,605 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:35`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:597` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-invalid-90deg-320x568.png` | 193,500 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:33`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:494` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/b04-invalid-90deg-390x844.png` | 332,598 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:33`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:513` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/comparison-b04-invalid-0deg-320x568.png` | 411,314 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:7`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:14` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/comparison-b04-invalid-0deg-390x844.png` | 701,462 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:7`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:18` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/layer-up-selected-320x568.png` | 196,605 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:15`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:92` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/layer-up-selected-390x844.png` | 334,384 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:15`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:107` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/session-01-menu-320x568.png` | 216,104 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:50`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:748` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/session-01-menu-390x844.png` | 373,536 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:50`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:765` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/session-05-replay-320x568.png` | 203,595 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:51`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:782` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/session-05-replay-390x844.png` | 332,674 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:51`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:809` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/session-06-undo-320x568.png` | 195,022 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:52`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:836` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/session-06-undo-390x844.png` | 322,942 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:52`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:865` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/session-07-resume-320x568.png` | 195,022 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:53`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:894` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/session-07-resume-390x844.png` | 322,942 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:53`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:924` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/trial-lower-lower-2of3-320x568.png` | 187,373 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:24`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:280` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/trial-lower-lower-2of3-390x844.png` | 318,251 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:24`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:301` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/trial-lower-upper-2of3-320x568.png` | 190,110 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:23`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:240` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/bridge-workshop/runtime/trial-lower-upper-2of3-390x844.png` | 323,248 | 2026-11-14 22:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/bridge-workshop/runtime/README.md:23`，脚本／清单 `docs/review/gameplay/bridge-workshop/runtime/verification.json:260` | gameplay/bridge-workshop/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-asymmetric-expanded.png` | 297,064 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:24262`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-asymmetric.png` | 294,431 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:22243`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-basic.png` | 301,447 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/game-design/shared/material-review.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:18513`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-blocked.png` | 307,177 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:33495`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-closing.png` | 300,165 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:35173`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-clutch.png` | 291,387 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:21507`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-departing.png` | 289,465 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:35654`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-fixed.png` | 297,789 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:18971`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-folded.png` | 301,770 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:29965`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-heavy-selected.png` | 299,297 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:25129`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-heavy.png` | 298,102 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:19549`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-held.png` | 296,818 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:23064`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-independent.png` | 293,431 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:20155`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-inspection.png` | 181,909 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:23833`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-linked.png` | 293,857 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:20831`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-locked.png` | 295,702 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:32759`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-menu.png` | 235,447 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:26730`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-observe.png` | 303,653 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:28306`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-opening.png` | 301,611 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:18069`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-p01-cold-home.png` | 333,297 | 2026-11-09 21:25 | 跟踪 | Godot 无，保留文档 `docs/review/gameplay/packing/development-handoff.md:75`，脚本／清单 `docs/review/gameplay/packing/runtime/bc-verification.json:66` | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-p01-pending.png` | 302,603 | 2026-11-09 21:25 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/packing/README.md:21`、`docs/review/gameplay/packing/development-handoff.md:75`，脚本／清单 `docs/review/gameplay/packing/runtime/bc-verification.json:65` | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-p01-resuming.png` | 302,412 | 2026-11-09 21:25 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/packing/README.md:21`、`docs/review/gameplay/packing/development-handoff.md:75`，脚本／清单 `docs/review/gameplay/packing/runtime/bc-verification.json:67` | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-p01-switch-confirm.png` | 294,972 | 2026-11-09 21:25 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/packing/README.md:22`、`docs/review/gameplay/packing/development-handoff.md:76`，脚本／清单 `docs/review/gameplay/packing/runtime/bc-verification.json:69` | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-p01-switch-failed.png` | 297,548 | 2026-11-09 21:25 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/packing/README.md:22`、`docs/review/gameplay/packing/development-handoff.md:76`，脚本／清单 `docs/review/gameplay/packing/runtime/bc-verification.json:70` | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-p02-after-switch.png` | 298,038 | 2026-11-09 21:25 | 跟踪 | Godot 无，保留文档 `docs/review/gameplay/packing/development-handoff.md:76`，脚本／清单 `docs/review/gameplay/packing/runtime/bc-verification.json:71` | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-p39-before-release.png` | 293,978 | 2026-11-09 21:25 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/packing/README.md:20`、`docs/review/gameplay/packing/development-handoff.md:74`，脚本／清单 `docs/review/gameplay/packing/runtime/bc-verification.json:62` | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-p39-blocked.png` | 294,743 | 2026-11-09 21:25 | 跟踪 | Godot 无，保留文档 `docs/review/gameplay/packing/development-handoff.md:74`，脚本／清单 `docs/review/gameplay/packing/runtime/bc-verification.json:63` | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-page2.png` | 291,804 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:31344`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-placement.png` | 303,028 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:29422`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-preview.png` | 292,582 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:32006`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-recovered.png` | 302,846 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:34088`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-relation.png` | 303,864 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:28864`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-restart.png` | 233,485 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `demo/tools/settings-art-review/settings-context.html:58`（另 2 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-resumed-hint.png` | 299,935 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:30478`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-selected.png` | 301,405 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:26231`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-settings.png` | 235,465 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:27268`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-teaching.png` | 304,046 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:25741`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/320-unsaved.png` | 302,444 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:34659`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-asymmetric-expanded.png` | 527,172 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:6196`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-asymmetric.png` | 523,088 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:4177`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-basic.png` | 526,787 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/game-design/shared/material-review.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:447`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-blocked.png` | 532,064 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:15429`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-closing.png` | 515,232 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:17107`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-clutch.png` | 518,249 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:3441`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-departing.png` | 500,638 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:17588`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-fixed.png` | 526,265 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:905`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-folded.png` | 523,222 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:11899`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-heavy-selected.png` | 528,558 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:7063`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-heavy.png` | 526,651 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:1483`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-held.png` | 524,257 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:4998`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-independent.png` | 519,170 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:2089`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-inspection.png` | 316,571 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:5767`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-linked.png` | 519,843 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:2765`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-locked.png` | 518,400 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:14693`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-menu.png` | 409,831 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:8664`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-observe.png` | 526,691 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:10240`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-opening.png` | 527,070 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:3`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-p01-pending.png` | 522,532 | 2026-11-09 21:25 | 跟踪 | Godot 无，保留文档 `docs/review/gameplay/packing/development-handoff.md:75`，脚本／清单 `docs/review/gameplay/packing/runtime/bc-verification.json:68` | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-p01-switch-confirm.png` | 489,710 | 2026-11-09 21:25 | 跟踪 | Godot 无，保留文档 `docs/review/gameplay/packing/development-handoff.md:76`，脚本／清单 `docs/review/gameplay/packing/runtime/bc-verification.json:72` | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-p39-before-release.png` | 512,276 | 2026-11-09 21:25 | 跟踪 | Godot 无，保留文档 `docs/review/gameplay/packing/development-handoff.md:74`，脚本／清单 `docs/review/gameplay/packing/runtime/bc-verification.json:64` | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-page2.png` | 516,058 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:13278`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-placement.png` | 525,185 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:11356`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-preview.png` | 519,552 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:13940`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-recovered.png` | 520,188 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:16022`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-relation.png` | 527,060 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:10798`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-restart.png` | 402,668 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:9740`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-resumed-hint.png` | 528,350 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:12412`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-selected.png` | 522,822 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:8165`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-settings.png` | 409,645 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:9202`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-teaching.png` | 531,086 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:7675`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/390-unsaved.png` | 517,692 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:16593`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-asymmetric-expanded.png` | 623,472 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:42328`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-asymmetric.png` | 619,515 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:40309`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-basic.png` | 630,149 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:36579`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-blocked.png` | 641,286 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:51561`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-closing.png` | 624,351 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:53239`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-clutch.png` | 614,238 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:39573`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-departing.png` | 602,325 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:53720`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-fixed.png` | 622,527 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:37037`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-folded.png` | 634,352 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:48031`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-heavy-selected.png` | 624,792 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:43195`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-heavy.png` | 622,903 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:37615`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-held.png` | 619,661 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:41130`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-independent.png` | 615,545 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:38221`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-inspection.png` | 372,945 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:41899`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-linked.png` | 615,780 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:38897`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-locked.png` | 618,893 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:50825`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-menu.png` | 493,168 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:44796`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-observe.png` | 638,013 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:46372`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-opening.png` | 632,709 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:36135`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-page2.png` | 612,878 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:49410`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-placement.png` | 636,295 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:47488`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-preview.png` | 615,438 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:50072`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-recovered.png` | 635,149 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:52154`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-relation.png` | 638,256 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:46930`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-restart.png` | 482,052 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:45872`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-resumed-hint.png` | 625,037 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:48544`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-selected.png` | 634,096 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:44297`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-settings.png` | 492,965 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:45334`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-teaching.png` | 636,723 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:43807`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/430-unsaved.png` | 634,402 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/packing/runtime/index.html:1`，脚本／清单 `docs/review/gameplay/packing/runtime/states.json:52725`（另 1 个文件） | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/packing/runtime/complex-board-baseline.jpg` | 694,053 | 2026-11-10 14:47 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/packing/planning/board-states/board-states.md:133`，脚本／清单 `docs/review/gameplay/packing/runtime/complex-board-baseline.json:84` | gameplay/packing/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-before-detail.png` | 263,793 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/index.html:1`（另 1 个文件），脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129793`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-lift-detail.png` | 316,667 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129833`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-result-detail.png` | 655,200 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129932`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-reveal-detail.png` | 655,121 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129913`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-route-detail.png` | 655,953 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129951`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-valid-detail.png` | 286,602 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129873`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J01.png` | 279,584 | 2026-11-09 12:29 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130388`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J03.png` | 325,825 | 2026-11-09 12:29 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130396`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J04.png` | 352,112 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/game-design/walkthrough-checklist.md:193`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130404`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J07.png` | 400,801 | 2026-11-09 12:29 | 跟踪 | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130412`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J21.png` | 516,105 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/game-design/walkthrough-checklist.md:196,206`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130420`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-equidistant-detail.png` | 261,896 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127868`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-occupied-detail.png` | 265,595 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127722`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-outside-detail.png` | 281,508 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127795`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-wrong-slot-detail.png` | 256,835 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/index.html:1`（另 1 个文件），脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127576`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-wrong-turn-detail.png` | 257,533 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127649`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/goal-long-copy-320.png` | 419,968 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130312`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/goal-long-copy-detail.png` | 149,149 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127217`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-completion.png` | 1,279,288 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130498`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-drag-errors.png` | 1,555,253 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130463`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-hint-session.png` | 4,350,263 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130477`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j04-placement.png` | 1,779,481 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130442`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j07-rotation.png` | 1,237,014 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130456`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j21-pagination.png` | 715,896 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130470`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-reference.png` | 606,487 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130449`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-system-recovery.png` | 3,397,905 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130491`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-teaching.png` | 1,574,601 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130484`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-after-place-detail.png` | 287,927 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128912`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-away-detail.png` | 299,906 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128325`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-clear-selection-detail.png` | 222,655 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128490`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-collapsed-detail.png` | 223,367 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128252`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-drag-detail.png` | 293,170 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128714`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-drag-wrong-detail.png` | 252,104 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128747`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-error-cleared-detail.png` | 295,929 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128820`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-error-detail.png` | 293,765 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128780`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-interrupted-detail.png` | 354,782 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128860`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-invalid-detail.png` | 288,435 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128516`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-locate-320.png` | 371,396 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130179`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-locate-detail.png` | 299,374 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128179`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-observe-320.png` | 371,158 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130141`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-observe-detail.png` | 299,247 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128113`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-other-selected-detail.png` | 217,207 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128464`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-placed-detail.png` | 284,195 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128879`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-relation-320.png` | 371,748 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130160`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-relation-detail.png` | 300,399 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128146`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-reopened-detail.png` | 295,929 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128285`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-reselected-detail.png` | 295,929 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128398`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-resume-request-detail.png` | 291,840 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128575`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-resumed-detail.png` | 217,036 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128549`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-return-detail.png` | 301,212 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128358`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-320.png` | 368,533 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130084`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-390.png` | 577,740 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130103`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-430.png` | 605,796 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130122`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-detail.png` | 295,929 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128212`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-rotate-request-detail.png` | 291,554 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128608`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-rotated-detail.png` | 216,784 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128438`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-teaching-closed-detail.png` | 295,929 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128674`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-teaching-open-detail.png` | 291,867 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128641`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-undo-detail.png` | 217,036 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128945`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-fixed-detail.png` | 358,094 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127050`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-320.png` | 419,103 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129970`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-390.png` | 716,455 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129989`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-430.png` | 815,954 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130008`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-detail.png` | 234,926 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/index.html:1`（另 1 个文件），脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:126817`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-lift-detail.png` | 362,998 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:126890`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-other-rotated-detail.png` | 245,405 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127137`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-other-selected-detail.png` | 246,079 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127097`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-placed-detail.png` | 266,650 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:126970`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-selected-detail.png` | 244,879 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:126850`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-undo-detail.png` | 244,879 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127010`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-undo-snapshot-detail.png` | 244,879 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127177`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-valid-detail.png` | 268,707 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:126930`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-away-detail.png` | 223,629 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127406`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-back-detail.png` | 222,507 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127432`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-initial-detail.png` | 222,361 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/index.html:1`（另 1 个文件），脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127328`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-lift-detail.png` | 423,550 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127484`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-placed-detail.png` | 216,060 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127550`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-reselected-detail.png` | 216,892 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127458`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-rotated-detail.png` | 216,892 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127380`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-selected-detail.png` | 216,766 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127354`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-valid-detail.png` | 257,979 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127517`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-320.png` | 369,960 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130027`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-390.png` | 581,587 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130046`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-430.png` | 609,006 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130065`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-detail.png` | 224,819 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/index.html:1`（另 1 个文件），脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128087`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-last-detail.png` | 232,929 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/index.html:1`（另 1 个文件），脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127941`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-place19-detail.png` | 293,743 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127974`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-place20-detail.png` | 300,263 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128014`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-undo20-detail.png` | 216,557 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128054`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-before-detail.png` | 229,987 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/index.html:1`（另 1 个文件），脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127243`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-closed-detail.png` | 229,987 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127295`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-open-320.png` | 434,324 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130198`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-open-detail.png` | 581,578 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127276`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-equidistant-detail.png` | 302,462 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127901`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-occupied-detail.png` | 301,898 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127755`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-outside-detail.png` | 301,634 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127828`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-wrong-slot-detail.png` | 302,565 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127609`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-wrong-turn-detail.png` | 302,363 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:127682`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-error-expired-detail.png` | 400,342 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129544`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-failed-error-320.png` | 376,968 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130236`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-failed-error-detail.png` | 372,926 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129396`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-only-detail.png` | 376,453 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129645`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-restored-detail.png` | 400,342 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129739`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-retrying-detail.png` | 375,818 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129692`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-resumed-detail.png` | 372,749 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129598`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-retrying-detail.png` | 372,266 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129443`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-success-detail.png` | 397,397 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129490`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-before-detail.png` | 293,425 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/index.html:1`（另 1 个文件），脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129200`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-cancel-restart-detail.png` | 293,425 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129316`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-menu-320.png` | 402,566 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130217`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-menu-detail.png` | 355,444 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129240`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-restart-detail.png` | 347,940 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129297`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-restarted-detail.png` | 305,150 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129356`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-rules-detail.png` | 337,386 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129259`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-settings-detail.png` | 343,403 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129278`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-collapsed-detail.png` | 292,388 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129004`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j01-320.png` | 421,714 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130255`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j01-detail.png` | 295,860 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/index.html:1`（另 1 个文件），脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:128971`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j03-320.png` | 356,777 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130274`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j03-detail.png` | 297,712 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129063`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j07-320.png` | 381,409 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130293`（另 2 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j07-detail.png` | 297,035 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129096`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-menu-detail.png` | 355,076 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129129`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-review-detail.png` | 291,568 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129167`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-rules-detail.png` | 334,572 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129148`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-skipped-detail.png` | 221,340 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:129037`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-320.png` | 374,821 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130331`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-390.png` | 583,631 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130350`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-430.png` | 612,047 | 2026-11-09 12:29 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html:1`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130369`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.png` | 5,959,869 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/README.md:32`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130435`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.png` | 594,490 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/README.md:32`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json:130428`（另 1 个文件） | gameplay/star-chart-puzzle/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-finish-generic-peak.png` | 328,838 | 2026-11-15 20:24 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:23`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-completion-manifest.json:27` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-finish-generic-receipt.png` | 327,014 | 2026-11-15 20:24 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:24`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-completion-manifest.json:38` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-finish-generic-wave.png` | 329,812 | 2026-11-15 20:24 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:22`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-completion-manifest.json:16` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-step-revealed.png` | 310,754 | 2026-11-15 19:08 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:18`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-manifest.json:53` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-cold-11-of-12.png` | 337,597 | 2026-11-15 20:33 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:21`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-cold-resume-manifest.json:16` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-cold-resume.png` | 323,041 | 2026-11-15 19:08 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:20`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-manifest.json:77` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-completion-confirmed.png` | 340,946 | 2026-11-15 20:24 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:27`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-cold-resume-manifest.json:39`（另 1 个文件） | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-finish-illuminated.png` | 343,941 | 2026-11-15 20:24 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:25`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-completion-manifest.json:49` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-finish-peak.png` | 343,336 | 2026-11-15 20:24 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:26`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-cold-resume-manifest.json:33`（另 1 个文件） | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-last-piece-drag.png` | 331,422 | 2026-11-15 20:04 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:14`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-tray-manifest.json:49` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-opening.png` | 313,576 | 2026-11-15 20:04 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:11`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-tray-manifest.json:16` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-reference.png` | 306,417 | 2026-11-15 19:08 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:15`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-manifest.json:17` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-restart-undone.png` | 323,041 | 2026-11-15 19:08 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:19`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-manifest.json:65` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j07-rebound.png` | 297,773 | 2026-11-15 19:08 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:17`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-manifest.json:41` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j21-page-07.png` | 288,101 | 2026-11-15 19:08 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:16`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-manifest.json:29` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j21-swipe-mid.png` | 289,398 | 2026-11-15 20:04 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:12`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-tray-manifest.json:27` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j21-swipe-settled.png` | 289,417 | 2026-11-15 20:04 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:13`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-tray-manifest.json:38` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-finish-generic-peak.png` | 599,082 | 2026-11-15 20:24 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:23`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-completion-manifest.json:93` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-finish-generic-receipt.png` | 595,334 | 2026-11-15 20:24 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:24`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-completion-manifest.json:104` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-finish-generic-wave.png` | 602,542 | 2026-11-15 20:24 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:22`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-completion-manifest.json:82` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-step-revealed.png` | 557,992 | 2026-11-15 19:08 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:18`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-manifest.json:125` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-cold-11-of-12.png` | 608,395 | 2026-11-15 20:33 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:21`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-cold-resume-manifest.json:27` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-cold-resume.png` | 569,711 | 2026-11-15 19:08 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:20`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-manifest.json:149` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-completion-confirmed.png` | 620,286 | 2026-11-15 20:24 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:27`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-cold-resume-manifest.json:51`（另 1 个文件） | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-finish-illuminated.png` | 629,712 | 2026-11-15 20:24 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:25`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-completion-manifest.json:115` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-finish-peak.png` | 626,936 | 2026-11-15 20:24 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:26`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-cold-resume-manifest.json:45`（另 1 个文件） | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-last-piece-drag.png` | 602,685 | 2026-11-15 20:04 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:14`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-tray-manifest.json:93` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-opening.png` | 551,337 | 2026-11-15 20:04 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:11`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-tray-manifest.json:60` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-reference.png` | 509,897 | 2026-11-15 19:08 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:15`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-manifest.json:89` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-restart-undone.png` | 569,711 | 2026-11-15 19:08 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:19`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-manifest.json:137` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j07-rebound.png` | 508,338 | 2026-11-15 19:08 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:17`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-manifest.json:113` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j21-page-07.png` | 487,688 | 2026-11-15 19:08 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:16`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-manifest.json:101` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j21-swipe-mid.png` | 490,316 | 2026-11-15 20:04 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:12`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-tray-manifest.json:71` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/390x844/j21-swipe-settled.png` | 490,598 | 2026-11-15 20:04 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:13`，脚本／清单 `docs/review/gameplay/star-chart-puzzle/runtime/capture-tray-manifest.json:82` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-chart-puzzle/runtime/count-detail-paired.png` | 91,486 | 2026-11-15 19:08 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-chart-puzzle/runtime/README.md:31` | gameplay/star-chart-puzzle/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/comparison-320.png` | 1,224,663 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:25,37` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/comparison-390.png` | 2,046,791 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:25,37` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/comparison-mismatch.png` | 1,131,531 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:24,37` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/comparison-note.png` | 1,865,674 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:23,37` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/comparison-tray-safe34.png` | 559,425 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:25,37` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/detail-mismatch.png` | 19,469 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:24,36` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/detail-note-320.png` | 34,378 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:23,36` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/detail-tray-safe34.png` | 64,584 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:25,36` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-4of7-390x844.png` | 428,731 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:25,31` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-4of7-430x932.png` | 517,948 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:25,31` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-4of7.png` | 249,535 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:25,31` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-contact-length.png` | 248,803 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:24,34` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-hint-more-390x844.png` | 438,066 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:23,33` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-hint-relation-390x844.png` | 437,873 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:23,33` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-mismatch-located.png` | 253,219 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:24,34` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-mismatch-paper.png` | 254,685 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:24,34` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-mismatch.png` | 252,127 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:24,34` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-onboard-390x844-6of7.png` | 437,481 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:23,33` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-onboard-4of7.png` | 248,739 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:23,25,32` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-onboard-5of7.png` | 247,044 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:32` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-onboard-6of7.png` | 248,305 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:23,32` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-onboard-7of7.png` | 248,709 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:32` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-overlap.png` | 250,402 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:24,34` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-safe34-4of7.png` | 247,529 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:23,25,32` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-safe34-6of7.png` | 247,135 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:23,32` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-tray-page-2.png` | 248,965 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:25,35` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s03-failure-location.png` | 251,574 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md:24,34` | gameplay/star-letter-weaving/runtime-2026-11-13 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-320-safe0.png` | 807,337 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:34,47` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-320.png` | 1,184,231 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:28,43` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-390.png` | 2,117,140 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:27,28,42` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-mismatch.png` | 1,133,936 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-note.png` | 2,716,449 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:30,44,45` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-tray-safe34.png` | 573,343 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:31` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/detail-e-sequence.png` | 343,294 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:30,48` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/detail-tutorial-320.png` | 177,776 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:48` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/detail-tutorial-annotated.png` | 188,845 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:30,34,48` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/menu.png` | 251,125 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/quiet-resume.png` | 253,131 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:49` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/replay-restore.png` | 254,466 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/restored.png` | 253,320 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:49` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-4of7-390x844.png` | 433,197 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:27,32,42` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-4of7-430x932.png` | 524,044 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-4of7.png` | 251,792 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:47` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-contact-length.png` | 250,339 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-hint-more-390x844.png` | 440,432 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-hint-relation-390x844.png` | 440,339 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:49` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-legal-ghost.png` | 252,897 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-mismatch-located.png` | 254,330 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:49` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-mismatch-paper.png` | 255,347 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-mismatch.png` | 252,225 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-onboard-390x844-4of7.png` | 430,611 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-onboard-390x844-6of7.png` | 440,027 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-onboard-4of7.png` | 251,283 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:47` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-onboard-5of7.png` | 252,017 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-onboard-6of7.png` | 251,994 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-onboard-7of7.png` | 252,575 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:33,49` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-ordinary-safe34-4of7.png` | 251,174 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:27,43` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-overlap.png` | 252,784 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-rotated.png` | 252,906 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-safe34-4of7.png` | 250,527 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:30,31,44` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-safe34-5of7.png` | 251,398 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:30,33,45` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-safe34-6of7.png` | 251,353 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-safe34-7of7.png` | 251,952 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-safe34-legal-ghost.png` | 251,573 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:30` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-tray-page-2.png` | 252,447 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:32,49` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s03-failure-location.png` | 253,534 | 2026-11-14 13:18 | 跟踪 | Godot 无，有效文档无精确命中 | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s03-letter.png` | 278,450 | 2026-11-14 13:18 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md:33,49` | gameplay/star-letter-weaving/runtime-2026-11-14 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/320-letter.png` | 276,880 | 2026-11-14 12:06 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/README.md:22` | gameplay/star-letter-weaving/runtime-tray-footer 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/320-page-2.png` | 254,403 | 2026-11-14 15:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/README.md:21` | gameplay/star-letter-weaving/runtime-tray-footer 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/390-letter.png` | 444,996 | 2026-11-14 12:06 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/README.md:22` | gameplay/star-letter-weaving/runtime-tray-footer 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-4of7-390x844.png` | 426,851 | 2026-11-14 15:39 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/README.md:10` | gameplay/star-letter-weaving/runtime-tray-footer 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-d-card-over-tray-320.png` | 253,314 | 2026-11-14 17:25 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/README.md:34` | gameplay/star-letter-weaving/runtime-tray-footer 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-d-card-over-tray-390.png` | 428,024 | 2026-11-14 17:25 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/README.md:35` | gameplay/star-letter-weaving/runtime-tray-footer 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-ordinary-safe34-4of7.png` | 254,311 | 2026-11-14 15:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/README.md:7` | gameplay/star-letter-weaving/runtime-tray-footer 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-placement-note-centered-tray-320.png` | 258,104 | 2026-11-14 18:15 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/README.md:45` | gameplay/star-letter-weaving/runtime-tray-footer 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-placement-note-centered-tray-390.png` | 440,757 | 2026-11-14 18:15 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/README.md:46` | gameplay/star-letter-weaving/runtime-tray-footer 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-safe34-4of7.png` | 253,238 | 2026-11-14 15:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/README.md:8` | gameplay/star-letter-weaving/runtime-tray-footer 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-safe34-5of7.png` | 253,782 | 2026-11-14 15:44 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/README.md:9` | gameplay/star-letter-weaving/runtime-tray-footer 的旧宿主／旧轮次媒介 |
| `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/tools.png` | 122,263 | 2026-11-14 12:06 | 跟踪 | Godot 无，历史文档 `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/README.md:20` | gameplay/star-letter-weaving/runtime-tray-footer 的旧宿主／旧轮次媒介 |
| `docs/review/home/bridge-save/small-screen.webp` | 190,178 | 2026-11-19 11:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/bridge-save/README.md:5` | home/bridge-save 的旧宿主／旧轮次媒介 |
| `docs/review/home/chart-save/small-screen.webp` | 190,828 | 2026-11-19 12:05 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/chart-save/README.md:5` | home/chart-save 的旧宿主／旧轮次媒介 |
| `docs/review/home/client-motion/production-small.webp` | 221,344 | 2026-11-19 17:27 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/client-motion/README.md:65`，脚本／清单 `demo/tools/settings-art-review/settings-context.html:48` | home/client-motion 的旧宿主／旧轮次媒介 |
| `docs/review/home/client-motion/small-screen.webp` | 249,754 | 2026-11-19 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/client-motion/README.md:89` | home/client-motion 的旧宿主／旧轮次媒介 |
| `docs/review/home/client-motion/warm-dock-final.webp` | 528,730 | 2026-11-23 15:34 | **未提交 ??** | Godot 无，保留文档 `art/concepts/route/packing/source.md:3`、`art/style-guide.md:5` | home/client-motion 的旧宿主／旧轮次媒介 |
| `docs/review/home/convoy-save/small-screen.webp` | 202,302 | 2026-11-19 11:36 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/convoy-save/README.md:5`，脚本／清单 `demo/tools/settings-art-review/settings-context.html:68,70` | home/convoy-save 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/cover.png` | 1,880,321 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/README.md:8`（另 1 个文件） | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/screenshots/320-home-chapter.png` | 1,193,968 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/index.html:1` | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/screenshots/320-home-complete.png` | 1,158,366 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/index.html:1` | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/screenshots/320-home-living.png` | 1,162,655 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/index.html:1` | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/screenshots/320-home-progress.png` | 1,153,716 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/index.html:1` | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/screenshots/320-home-save-protected.png` | 1,171,126 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/index.html:1` | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/screenshots/320-home.png` | 1,177,478 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/index.html:1` | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/screenshots/390-home-chapter.png` | 1,880,321 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/index.html:1`，脚本／清单 `docs/review/home/design-atlas/cover.json:3` | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/screenshots/390-home-complete.png` | 1,834,591 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/index.html:1` | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/screenshots/390-home-living.png` | 1,854,587 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/index.html:1` | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/screenshots/390-home-progress.png` | 1,776,633 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/index.html:1` | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/screenshots/390-home-save-protected.png` | 1,879,721 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/index.html:1` | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/screenshots/390-home.png` | 1,839,003 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/index.html:1` | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/sizes-sheet.png` | 2,528,352 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/README.md:10`（另 1 个文件） | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/design-atlas/states-sheet.png` | 2,031,682 | 2026-11-09 12:29 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/design-atlas/README.md:9`（另 1 个文件） | home/design-atlas 的旧宿主／旧轮次媒介 |
| `docs/review/home/legacy-art/lobby-first-visit.mp4` | 2,771,378 | 2026-11-19 10:45 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/legacy-art/README.md:11`（另 1 个文件），脚本／清单 `docs/review/home/legacy-art/manifest.json:40` | home/legacy-art 的旧宿主／旧轮次媒介 |
| `docs/review/home/legacy-art/lobby-return-visit.mp4` | 2,729,998 | 2026-11-19 10:45 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/legacy-art/README.md:12`（另 1 个文件），脚本／清单 `docs/review/home/legacy-art/manifest.json:46` | home/legacy-art 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/320-chapter.png` | 331,926 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:2889`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/320-complete.png` | 331,826 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:4157`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/320-new.png` | 331,532 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:3`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/320-progress.png` | 332,058 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/shared/material-review.html:1`，脚本／清单 `docs/review/home/runtime/states.json:1434`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/320-protected.png` | 337,577 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:5371`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/320-settings.png` | 295,747 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:980`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/320-warning.png` | 336,764 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:6345`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/390-chapter.png` | 563,294 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:10669`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/390-complete.png` | 563,053 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:11937`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/390-new.png` | 562,803 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:7783`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/390-progress.png` | 563,321 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/shared/material-review.html:1`，脚本／清单 `docs/review/home/runtime/states.json:9214`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/390-protected.png` | 575,181 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/shared/systems.md:112`，脚本／清单 `docs/review/home/runtime/states.json:13151`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/390-settings.png` | 494,471 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:8760`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/390-warning.png` | 573,845 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:14111`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/430-chapter.png` | 653,055 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:18421`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/430-complete.png` | 652,682 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:19689`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/430-new.png` | 652,593 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:15535`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/430-progress.png` | 653,122 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:16966`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/430-protected.png` | 672,169 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:20903`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/430-settings.png` | 582,393 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:16512`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/runtime/430-warning.png` | 670,530 | 2026-11-09 13:04 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/runtime/index.html:1`，脚本／清单 `docs/review/home/runtime/states.json:21863`（另 1 个文件） | home/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/home/static-dock/320-states.webp` | 665,990 | 2026-11-19 11:10 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/static-dock/README.md:5` | home/static-dock 的旧宿主／旧轮次媒介 |
| `docs/review/home/static-dock/390-states.webp` | 898,274 | 2026-11-19 11:10 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/static-dock/README.md:5`，脚本／清单 `demo/tools/settings-art-review/skin.js:34` | home/static-dock 的旧宿主／旧轮次媒介 |
| `docs/review/home/static-dock/430-states.webp` | 1,196,218 | 2026-11-19 11:10 | **未提交 ??** | Godot 无，历史文档 `docs/review/home/static-dock/README.md:5` | home/static-dock 的旧宿主／旧轮次媒介 |
| `docs/review/loading/legacy/planning/porthole-flow.png` | 117,579 | 2026-11-19 17:47 | **未提交 ??** | Godot 无，历史文档 `docs/review/loading/legacy/planning/README.md:6`（另 1 个文件） | loading/legacy 的旧宿主／旧轮次媒介 |
| `docs/review/loading/legacy/planning/porthole-flow.svg` | 12,119 | 2026-11-19 17:47 | **未提交 ??** | Godot 无，历史文档 `docs/review/loading/legacy/planning/README.md:6`（另 1 个文件） | loading/legacy 的旧宿主／旧轮次媒介 |
| `docs/review/loading/legacy/runtime/long-screen-fit.jpg` | 227,261 | 2026-11-20 09:17 | **未提交 ??** | Godot 无，历史文档 `docs/review/loading/legacy/planning/porthole-flow.md:15`（另 1 个文件） | loading/legacy 的旧宿主／旧轮次媒介 |
| `docs/review/loading/legacy/runtime/normal-320.mp4` | 366,746 | 2026-11-19 22:50 | **未提交 ??** | Godot 无，历史文档 `docs/review/loading/legacy/planning/README.md:10`（另 3 个文件） | loading/legacy 的旧宿主／旧轮次媒介 |
| `docs/review/loading/legacy/runtime/retry-320.mp4` | 338,036 | 2026-11-19 22:50 | **未提交 ??** | Godot 无，历史文档 `docs/review/loading/legacy/planning/README.md:10`（另 3 个文件） | loading/legacy 的旧宿主／旧轮次媒介 |
| `docs/review/loading/legacy/ui-art/brass-compass-states-320.png` | 521,546 | 2026-11-19 20:11 | **未提交 ??** | Godot 无，历史文档 `docs/review/loading/legacy/ui-art/README.md:7`，脚本／清单 `assets/art/journal-source/settings/prompts.json:116` | loading/legacy 的旧宿主／旧轮次媒介 |
| `docs/review/loading/legacy/ui-art/brass-compass-states-960.png` | 3,383,221 | 2026-11-20 09:44 | **未提交 ??** | Godot 无，历史文档 `docs/review/loading/legacy/ui-art/README.md:5,7` | loading/legacy 的旧宿主／旧轮次媒介 |
| `docs/review/loading/legacy/ui-art/brass-compass-to-lobby-320.png` | 968,179 | 2026-11-19 19:28 | **未提交 ??** | Godot 无，历史文档 `docs/review/loading/legacy/planning/porthole-flow.md:11`（另 1 个文件），脚本／清单 `assets/art/reference/route-packing-departure/manifest.json:11,168` | loading/legacy 的旧宿主／旧轮次媒介 |
| `docs/review/loading/legacy/ui-art/compass-needle-320.mp4` | 115,439 | 2026-11-19 22:57 | **未提交 ??** | Godot 无，历史文档 `docs/review/loading/legacy/planning/compass-motion.md:30`（另 1 个文件） | loading/legacy 的旧宿主／旧轮次媒介 |
| `docs/review/loading/legacy/ui-art/compass-needle-parts.png` | 39,765 | 2026-11-19 22:57 | **未提交 ??** | Godot 无，历史文档 `docs/review/loading/legacy/planning/compass-motion.md:30`（另 1 个文件） | loading/legacy 的旧宿主／旧轮次媒介 |
| `docs/review/loading/runtime/states-320x568.webp` | 210,950 | 2026-11-23 16:33 | **未提交 ??** | Godot 无，保留文档 `art/ui/route/starport/source.md:5`、`docs/review/home/godot/loading-home-art-review-checklist.md:6` | loading/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/loading/runtime/states-390x844.webp` | 342,776 | 2026-11-23 16:33 | **未提交 ??** | Godot 无，保留文档 `docs/review/home/godot/loading-home-art-review-checklist.md:6,78` | loading/runtime 的旧宿主／旧轮次媒介 |
| `docs/review/route/legacy-planning/route-mint-stopover-wireframe-320.png` | 331,756 | 2026-11-16 08:54 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/legacy-planning/mint-stopover.md:3` | route/legacy-planning 的旧宿主／旧轮次媒介 |
| `docs/review/route/legacy-planning/route-mint-stopover-wireframe-390.png` | 573,395 | 2026-11-16 08:54 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/legacy-planning/mint-stopover.md:3` | route/legacy-planning 的旧宿主／旧轮次媒介 |
| `docs/review/route/legacy-planning/route-replay-wireframe-320.png` | 148,465 | 2026-11-15 20:42 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/legacy-planning/replay.md:3` | route/legacy-planning 的旧宿主／旧轮次媒介 |
| `docs/review/route/legacy-planning/route-replay-wireframe-390.png` | 157,268 | 2026-11-15 20:42 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/legacy-planning/replay.md:3` | route/legacy-planning 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/320-badge-detail.png` | 44,253 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，有效文档无精确命中 | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/320-continue.png` | 310,066 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/README.md:26`（另 1 个文件），脚本／清单 `docs/review/route/packing/capture-manifest.json:121` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/320-depart.png` | 309,804 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/index.html:12`，脚本／清单 `docs/review/route/packing/capture-manifest.json:148` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/320-empty.png` | 327,318 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/README.md:28`，脚本／清单 `docs/review/route/packing/capture-manifest.json:166` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/320-frame-off.png` | 310,043 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/index.html:14`，脚本／清单 `docs/review/route/packing/capture-manifest.json:202` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/320-hatch-off.png` | 309,945 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/index.html:14`，脚本／清单 `docs/review/route/packing/capture-manifest.json:184` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/320-lights-off.png` | 310,029 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/index.html:14`，脚本／清单 `docs/review/route/packing/capture-manifest.json:175` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/320-ramp-off.png` | 309,492 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/index.html:14`，脚本／清单 `docs/review/route/packing/capture-manifest.json:193` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/320-seam-1.png` | 308,695 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/route/packing/capture-manifest.json:130` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/320-seam-2.png` | 307,210 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/route/packing/capture-manifest.json:139` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/320-three-digits.png` | 310,277 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/index.html:12`，脚本／清单 `docs/review/route/packing/capture-manifest.json:157` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/390-badge-detail.png` | 54,164 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/index.html:16` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/390-continue.png` | 579,382 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/README.md:26`（另 1 个文件），脚本／清单 `docs/review/route/packing/capture-manifest.json:31` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/390-depart.png` | 579,119 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/index.html:12`，脚本／清单 `docs/review/route/packing/capture-manifest.json:58` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/390-empty.png` | 600,383 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/index.html:14`，脚本／清单 `docs/review/route/packing/capture-manifest.json:76` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/390-frame-off.png` | 579,339 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/route/packing/capture-manifest.json:112` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/390-hatch-off.png` | 579,201 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/route/packing/capture-manifest.json:94` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/390-lights-off.png` | 579,017 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/route/packing/capture-manifest.json:85` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/390-ramp-off.png` | 578,486 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/route/packing/capture-manifest.json:103` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/390-seam-1.png` | 579,395 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/README.md:30`（另 1 个文件），脚本／清单 `docs/review/route/packing/capture-manifest.json:40` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/390-seam-2.png` | 578,396 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/README.md:30`（另 1 个文件），脚本／清单 `docs/review/route/packing/capture-manifest.json:49` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/390-three-digits.png` | 579,661 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，有效文档无精确命中，脚本／清单 `docs/review/route/packing/capture-manifest.json:67` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/full-three-tiles.png` | 3,352,990 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/index.html:17`，脚本／清单 `docs/review/route/packing/capture-manifest.json:220` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p4/packing-A-renderer-fixture-320x568-three-digits.png` | 300,136 | 2026-11-24 22:45 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p4/README.md:12` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p4/packing-A-web-320x568-resume.png` | 299,670 | 2026-11-24 22:45 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p4/README.md:8` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p4/packing-A-web-390x844-resume.png` | 591,075 | 2026-11-24 22:45 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p4/README.md:7` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p4/packing-A-wechat-adapter-320x568-depart.png` | 302,084 | 2026-11-24 22:45 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p4/README.md:10` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p4/packing-A-wechat-adapter-320x568-resume.png` | 302,310 | 2026-11-24 22:45 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p4/README.md:10` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p4/packing-A-wechat-adapter-390x844-resume.png` | 585,067 | 2026-11-24 22:45 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p4/README.md:9` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-first-limit.png` | 298,805 | 2026-11-24 22:45 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p4/README.md:11` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-hit-edge.png` | 320,062 | 2026-11-24 22:45 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p4/README.md:11` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-last-limit.png` | 296,399 | 2026-11-24 22:45 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p4/README.md:11` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-real-checkpoint24.png` | 300,487 | 2026-11-24 22:45 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p4/README.md:10` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-seam-1.png` | 294,136 | 2026-11-24 22:45 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p4/README.md:11` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p5/320-p18-advance.png` | 297,735 | 2026-11-24 23:25 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p5/README.md:11`，脚本／清单 `docs/review/route/packing/p5/report.json:10` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p5/320-p24-advance.png` | 299,711 | 2026-11-24 23:25 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p5/README.md:12`，脚本／清单 `docs/review/route/packing/p5/report.json:14` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p5/320-p24-close.png` | 299,715 | 2026-11-24 23:25 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p5/README.md:13`，脚本／清单 `docs/review/route/packing/p5/report.json:15` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p5/320-p24-reduced-stable.png` | 299,747 | 2026-11-24 23:25 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p5/README.md:15`，脚本／清单 `docs/review/route/packing/p5/report.json:18` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p5/320-p24-stable.png` | 299,735 | 2026-11-24 23:25 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p5/README.md:14`，脚本／清单 `docs/review/route/packing/p5/report.json:16` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p5/390-p18-advance.png` | 581,620 | 2026-11-24 23:25 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p5/README.md:11`，脚本／清单 `docs/review/route/packing/p5/report.json:9` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p5/390-p24-advance.png` | 584,837 | 2026-11-24 23:25 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p5/README.md:12`，脚本／清单 `docs/review/route/packing/p5/report.json:11` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p5/390-p24-close.png` | 584,847 | 2026-11-24 23:25 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p5/README.md:13`，脚本／清单 `docs/review/route/packing/p5/report.json:12` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p5/390-p24-reduced-stable.png` | 584,862 | 2026-11-24 23:25 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p5/README.md:15`，脚本／清单 `docs/review/route/packing/p5/report.json:17` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p5/390-p24-stable.png` | 584,847 | 2026-11-24 23:25 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p5/README.md:14`，脚本／清单 `docs/review/route/packing/p5/report.json:13` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p5/packing-route-p5-reduced.png` | 847,313 | 2026-11-24 23:26 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p5/README.md:17` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/p5/packing-route-p5-synced.mp4` | 411,800 | 2026-11-24 23:25 | **未提交 ??** | Godot 无，历史文档 `docs/review/route/packing/p5/README.md:7` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/packing-320x568-compare.png` | 527,457 | 2026-11-24 21:54 | **未提交 ??** | Godot 无，保留文档 `docs/dev/route/packing/packing-p1-p2-delivery.md:47` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/packing-390x844-compare.png` | 977,413 | 2026-11-24 21:54 | **未提交 ??** | Godot 无，保留文档 `docs/dev/route/packing/packing-p1-p2-delivery.md:47` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/scene-three-tiles.png` | 3,326,971 | 2026-11-24 21:53 | **未提交 ??** | Godot 无，保留文档 `art/backgrounds/route/packing/SOURCE.md:9`，脚本／清单 `docs/review/route/packing/capture-manifest.json:211` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/tile-empty-berth-proof.png` | 456,437 | 2026-11-24 21:44 | **未提交 ??** | Godot 无，保留文档 `art/backgrounds/route/packing/SOURCE.md:9` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/tile-independent-layers.png` | 308,267 | 2026-11-24 21:51 | **未提交 ??** | Godot 无，保留文档 `art/backgrounds/route/packing/SOURCE.md:9`、`docs/dev/route/packing/packing-p1-p2-delivery.md:19` | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/tile-retained-rack.png` | 119,513 | 2026-11-24 21:51 | **未提交 ??** | Godot 无，保留文档 `art/backgrounds/route/packing/SOURCE.md:9`、`docs/dev/route/packing/packing-p1-p2-delivery.md:19`，脚本／清单 `art/backgrounds/route/packing/ledger-patch.json:92`（另 1 个文件） | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/route/packing/tile-retained-tools.png` | 43,731 | 2026-11-24 21:51 | **未提交 ??** | Godot 无，保留文档 `art/backgrounds/route/packing/SOURCE.md:9`、`docs/dev/route/packing/packing-p1-p2-delivery.md:19`，脚本／清单 `art/backgrounds/route/packing/ledger-patch.json:106`（另 1 个文件） | route/packing 的旧宿主／旧轮次媒介 |
| `docs/review/settings/wechat-art/gameplay-settings-panel-8k.png` | 32,805,827 | 2026-11-20 21:41 | **未提交 ??** | Godot 无，保留文档 `docs/review/settings/README.md:31` | 8K 旧页透底导出，待主美确认同目录两档及透明母版足以替代，先存档可再输出证据 |

</details>

<details>
<summary>3B · 当前 Godot 终审附件的精简候选（230 件，268,966,913 B（268.97 MB），230 件未提交，0 件忽略）</summary>

将完整证据与签收哈希保存在受保护快照。保留双屏代表、关键演出、JSON 和签收 README，逐个判定附件。

| 路径 | 字节 | mtime | Git | 引用扫描 | 理由 / 建议 |
| --- | --- | --- | --- | --- | --- |
| `docs/review/gameplay/bridge-workshop/godot/motion/320-b01.mp4` | 1,128,687 | 2026-11-27 12:16 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:89` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/motion/320-b04.mp4` | 1,233,287 | 2026-11-27 12:16 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:91` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-burst-sweep.png` | 667,415 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:101` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-first-teaching.png` | 819,931 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:64` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-hint-1.png` | 819,842 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:76` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-hint-2.png` | 824,812 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:76` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-hint-3.png` | 821,500 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:76` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-1.png` | 789,619 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:89` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-2.png` | 787,994 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:89` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-3.png` | 603,645 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:89` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-4.png` | 579,222 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:89` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-5.png` | 760,905 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:89` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-6.png` | 764,416 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:89` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-rules-1.png` | 736,252 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:78` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-rules-2.png` | 749,863 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:78` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-rules-3.png` | 745,237 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:78` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-settings.png` | 687,106 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:77` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-stamp-start.png` | 777,299 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:102` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-burst-sweep.png` | 680,810 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:103` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-000-detail.png` | 68,492 | 2026-11-27 12:16 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:75` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-000.png` | 818,403 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:74` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-090-detail.png` | 60,758 | 2026-11-27 12:16 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:75` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-090.png` | 808,616 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:74` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-180-detail.png` | 70,467 | 2026-11-27 12:16 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:75` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-180.png` | 820,564 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:74` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-270-detail.png` | 68,962 | 2026-11-27 12:16 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:75` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-270.png` | 820,497 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:74` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-deselected.png` | 816,452 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:70` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-drop-upper.png` | 823,152 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:66` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-1.png` | 801,757 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:91` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-2.png` | 796,229 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:91` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-3.png` | 615,630 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:91` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-4.png` | 582,604 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:91` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-5.png` | 771,882 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:91` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-6.png` | 775,329 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:91` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-loaded-full.png` | 832,530 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:67` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-lower-insets.png` | 813,103 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:73` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-rotate.png` | 825,261 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:68` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-stamp-start.png` | 787,702 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:104` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-straighten.png` | 821,392 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:69` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-upper-route.png` | 814,476 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:72` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-failure-01.45.png` | 829,182 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:81` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-failure-01.70.png` | 824,747 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:81` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-goal-detail.png` | 90,655 | 2026-11-27 12:16 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:80` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-burst-sweep.png` | 996,471 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:101` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-first-teaching.png` | 1,338,680 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:64` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-hint-1.png` | 1,338,878 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:76` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-hint-2.png` | 1,344,421 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:76` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-hint-3.png` | 1,341,785 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:76` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-1.png` | 1,262,183 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:90` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-2.png` | 1,260,779 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:90` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-3.png` | 937,583 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:90` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-4.png` | 867,484 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:90` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-5.png` | 1,228,675 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:90` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-6.png` | 1,232,626 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:90` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-rules-1.png` | 1,087,920 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:78` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-rules-2.png` | 1,098,349 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:78` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-rules-3.png` | 1,102,239 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:78` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-settings.png` | 1,085,731 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:77` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-stamp-start.png` | 1,243,354 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:102` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-burst-sweep.png` | 1,020,201 | 2026-11-27 12:16 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:103` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-000-detail.png` | 116,489 | 2026-11-27 12:16 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:75` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-000.png` | 1,348,939 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:74` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-090-detail.png` | 99,262 | 2026-11-27 12:16 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:75` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-090.png` | 1,326,488 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:74` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-180-detail.png` | 117,266 | 2026-11-27 12:16 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:75` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-180.png` | 1,352,008 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:74` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-270-detail.png` | 117,499 | 2026-11-27 12:16 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:75` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-270.png` | 1,353,208 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:74` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-deselected.png` | 1,338,190 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:70` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-drop-upper.png` | 1,346,058 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:66` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-1.png` | 1,287,478 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:92` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-2.png` | 1,279,190 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:92` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-3.png` | 960,390 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:92` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-4.png` | 877,050 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:92` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-5.png` | 1,251,942 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:92` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-6.png` | 1,255,865 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:92` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-loaded-full.png` | 1,367,165 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:67` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-lower-insets.png` | 1,330,181 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:73` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-rotate.png` | 1,349,751 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:68` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-stamp-start.png` | 1,265,884 | 2026-11-27 12:15 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:104` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-straighten.png` | 1,345,359 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:69` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-upper-route.png` | 1,333,856 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:72` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-failure-01.45.png` | 1,341,668 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:81` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-failure-01.70.png` | 1,343,946 | 2026-11-27 12:14 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:81` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-goal-detail.png` | 135,037 | 2026-11-27 12:16 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/bridge-workshop/godot/README.md:80` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/details/660-type.png` | 333,097 | 2026-11-26 21:55 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:59` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-022.png` | 968,879 | 2026-11-26 23:07 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:13` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-085.png` | 702,545 | 2026-11-26 23:07 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:14` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-112.png` | 909,731 | 2026-11-27 08:09 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:15` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-127.png` | 929,962 | 2026-11-27 08:09 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:16` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-stamp.png` | 1,030,179 | 2026-11-26 23:07 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:18` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-hint-revealed.png` | 1,086,899 | 2026-11-26 21:55 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:47` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-illuminate.mp4` | 1,557,374 | 2026-11-27 08:09 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:11` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-022.png` | 1,014,310 | 2026-11-26 23:07 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:13` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-085.png` | 721,025 | 2026-11-26 23:07 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:14` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-112.png` | 950,481 | 2026-11-27 08:09 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:15,33` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-127.png` | 976,367 | 2026-11-27 08:09 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:16,33` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-214.png` | 890,774 | 2026-11-27 08:09 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:17,35` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-stamp.png` | 1,080,040 | 2026-11-26 23:07 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:18` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-idle-safe0.png` | 1,157,443 | 2026-11-26 21:55 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:52,62` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-illuminate.mp4` | 1,979,113 | 2026-11-27 08:09 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:11` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j07-270-selected.png` | 1,046,481 | 2026-11-26 21:55 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:48` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j07-zero-selected.png` | 1,047,077 | 2026-11-26 21:55 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:49` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j21-page7-selected2.png` | 1,039,549 | 2026-11-26 21:55 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:50` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-022.png` | 1,895,456 | 2026-11-26 23:08 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:13` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-085.png` | 1,386,239 | 2026-11-26 23:08 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:14` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-112.png` | 1,673,958 | 2026-11-27 08:08 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:15` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-127.png` | 1,707,544 | 2026-11-27 08:08 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:16` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-stamp.png` | 1,990,088 | 2026-11-26 23:08 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:18` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-hint-revealed.png` | 2,055,482 | 2026-11-26 21:55 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:47` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-022.png` | 2,015,458 | 2026-11-26 23:09 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:13` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-085.png` | 1,447,184 | 2026-11-26 23:09 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:14` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-112.png` | 1,793,023 | 2026-11-27 08:08 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:15,34` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-127.png` | 1,847,959 | 2026-11-27 08:08 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:16,34` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-214.png` | 1,748,942 | 2026-11-27 08:08 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:17,35` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-stamp.png` | 2,118,536 | 2026-11-26 23:09 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:18` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j07-270-selected.png` | 1,974,731 | 2026-11-26 21:55 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:48` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j07-zero-selected.png` | 1,976,002 | 2026-11-26 21:55 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:49` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j21-page7-selected2.png` | 1,951,026 | 2026-11-26 21:55 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:50` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/660-j01-teaching.png` | 1,486,086 | 2026-11-26 21:55 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:46` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/660-j04-idle.png` | 1,535,152 | 2026-11-26 21:55 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:51` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/660-j07-270-selected.png` | 1,412,187 | 2026-11-26 21:55 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:48` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/660-j21-page7-selected2.png` | 1,395,914 | 2026-11-26 21:55 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/star-chart-puzzle/godot/README.md:50` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/motion/320-a.mp4` | 1,440,292 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:67` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-key-01.png` | 862,377 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-key-02.png` | 788,262 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-key-03.png` | 847,668 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-key-04.png` | 886,012 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:67` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-key-05.png` | 880,600 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-key-06.png` | 894,255 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-key-07.png` | 888,189 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-paper-rest.png` | 887,426 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-receding.png` | 881,677 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:67` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-return-sheen.png` | 888,441 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:117` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-seal-before.png` | 887,348 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-seal-contact.png` | 894,929 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:67` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-seal-first.png` | 905,906 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-stamp-settled.png` | 888,189 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:34,121` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-wave-early.png` | 857,627 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:67` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-a-wave-late.png` | 780,851 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:67` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-guide-2.png` | 527,197 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:33` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-guide-3.png` | 528,532 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:33` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-guide.png` | 536,838 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:33,124` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-hint-1.png` | 906,968 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:32` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-hint-2.png` | 913,273 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:32` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-hint-3.png` | 916,470 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:32` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-menu.png` | 846,443 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:33` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-return-route.png` | 1,138,206 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:34` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-return-signal.png` | 1,137,089 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:34` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-check-approaches.png` | 923,341 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:30` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-find-problem.png` | 918,954 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:30` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-opening.png` | 892,309 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:25` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-previous-trial.png` | 907,514 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:31` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-trial-running.png` | 943,117 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:29` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c17-budget.png` | 893,169 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:28` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c24-erase.png` | 726,505 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:27` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c24-rail-preview.png` | 711,835 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:27` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c24-route-interfaces.png` | 730,593 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:16` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c24-single-step.png` | 765,665 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:29` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c24-trial-running.png` | 767,345 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-key-01.png` | 1,682,131 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-key-02.png` | 1,519,605 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-key-03.png` | 1,523,443 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-key-04.png` | 1,563,862 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:68` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-key-05.png` | 1,662,113 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-key-06.png` | 1,696,462 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-key-07.png` | 1,688,264 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-paper-rest.png` | 1,684,698 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:113` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-receding.png` | 1,661,564 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:68,114` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-return-sheen.png` | 1,688,410 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:117` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-seal-before.png` | 1,684,652 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:113` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-seal-contact.png` | 1,698,418 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:68` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-seal-first.png` | 1,707,493 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:113` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-stamp-settled.png` | 1,688,264 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:34` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-wave-early.png` | 1,668,379 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:68` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-a-wave-late.png` | 1,503,700 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:68` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-key-01.png` | 1,301,415 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-key-02.png` | 1,418,394 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:69` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-key-03.png` | 1,470,082 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:69,80,116` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-key-04.png` | 1,240,688 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-key-05.png` | 1,440,190 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-key-06.png` | 1,451,864 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-key-07.png` | 1,443,881 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-paper-rest.png` | 1,440,190 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-receding.png` | 1,308,770 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-return-sheen.png` | 1,443,998 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-seal-before.png` | 1,439,924 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-seal-contact.png` | 1,454,245 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:69` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-seal-first.png` | 1,470,574 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-sky-lights.png` | 1,284,811 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:69,116` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-sky-train.png` | 1,195,753 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:69,116` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-stamp-settled.png` | 1,443,881 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:121` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-wave-early.png` | 1,416,414 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-b-wave-late.png` | 1,288,848 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-key-01.png` | 1,672,522 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-key-02.png` | 1,599,233 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-key-03.png` | 1,608,989 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:70` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-key-04.png` | 1,629,417 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-key-05.png` | 1,635,580 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-key-06.png` | 1,620,165 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-paper-rest.png` | 1,629,268 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:70` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-receding.png` | 1,538,613 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-return-sheen.png` | 1,625,971 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-seal-before.png` | 1,623,654 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-seal-contact.png` | 1,636,140 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:70` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-seal-first.png` | 1,646,493 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-stamp-settled.png` | 1,620,165 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-wave-early.png` | 1,672,269 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c-wave-late.png` | 1,641,020 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-guide-2.png` | 933,677 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:33` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-guide-3.png` | 935,021 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:33,124` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-guide.png` | 954,398 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:33` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-hint-1.png` | 1,773,436 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:32` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-hint-2.png` | 1,780,842 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:32` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-hint-3.png` | 1,783,003 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:32,118` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-menu.png` | 1,455,505 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:33` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-return-route.png` | 2,039,415 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:13,34` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-return-signal.png` | 2,037,943 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:34` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-check-approaches.png` | 1,685,682 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:30` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-find-problem.png` | 1,681,377 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:30` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-opening.png` | 1,662,770 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:25,119` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-previous-trial.png` | 1,667,143 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:31` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-trial-running.png` | 1,739,143 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:29` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c17-budget.png` | 1,671,436 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:28` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c24-erase.png` | 1,477,044 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:27` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c24-rail-preview.png` | 1,461,635 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:27` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c24-route-interfaces.png` | 1,482,039 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:16` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c24-single-step.png` | 1,539,936 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，保留文档 `docs/review/gameplay/starport-convoy/godot/README.md:29` | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c24-trial-running.png` | 1,542,672 | 2026-11-27 15:31 | **未提交 ??** | Godot 无，有效文档无精确命中 | 当前 Godot 已签收的全集附件，删前冻结原版证据和链接 |

</details>

<details>
<summary>3C · 已被 Godot 覆盖的旧页面图册（34 件，29,052,488 B（29.05 MB），22 件未提交，0 件忽略）</summary>

改用当前 Godot 同状态证据；保留程序采样原件和规则示意。涉及现行链接或台账必须同步改链。

| 路径 | 字节 | mtime | Git | 引用扫描 | 理由 / 建议 |
| --- | --- | --- | --- | --- | --- |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-arrivals.png` | 711,490 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:53` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-board-geometry.png` | 773,793 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:20` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-changed-390.png` | 505,813 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:47` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-collision-320.png` | 284,980 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:34` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-collision-390.png` | 502,102 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:34` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-edit-320.png` | 283,415 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:9` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-edit-390.png` | 510,549 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:47` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-edit-history.png` | 766,679 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:45` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-failures.png` | 974,138 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:32` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-first-390.png` | 496,273 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:55` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-history-390.png` | 499,292 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:47` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-master-frame-comparison.png` | 889,745 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:7` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-order-390.png` | 498,384 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:34` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-paused-320.png` | 281,390 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:9,26` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-paused-390.png` | 499,452 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:9,26` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-playback.png` | 644,794 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:24` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-running-320.png` | 278,464 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:26` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-running-390.png` | 495,918 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:26` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-stepped-390.png` | 500,071 | 2026-11-15 09:56 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md:26` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c24-preview/c24-opening-320.png` | 287,456 | 2026-11-15 09:23 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c24-preview/README.md:5` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c24-preview/c24-opening-comparison.png` | 923,321 | 2026-11-15 09:23 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c24-preview/README.md:3` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/gameplay/starport-convoy/ui-art/c24-preview/c24-track-states.png` | 216,338 | 2026-11-15 09:23 | **未提交 ??** | Godot 无，保留文档 `docs/game-design/gameplay/starport-convoy/ui-art/c24-preview/README.md:7` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/systems/loading/cover.png` | 1,852,180 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/game-design/systems/loading/README.md:10`、`docs/game-design/systems/loading/index.html:1` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/systems/loading/screenshots/390-loading-failed.png` | 1,893,116 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/game-design/shared/core-ui-index.md:27`、`docs/game-design/shared/systems.md:12`（另 1 个文件） | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/systems/loading/screenshots/390-loading.png` | 1,852,180 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/game-design/shared/core-ui-index.md:26`、`docs/game-design/shared/systems.md:11`（另 1 个文件），脚本／清单 `docs/game-design/systems/loading/cover.json:2` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/systems/settings/cover.png` | 1,284,889 | 2026-11-09 13:04 | 跟踪 | Godot 无，保留文档 `docs/game-design/systems/settings/README.md:10`、`docs/game-design/systems/settings/index.html:1` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/systems/settings/screenshots/320-rules.png` | 1,065,439 | 2026-11-09 13:04 | 跟踪 | Godot 无，保留文档 `docs/game-design/systems/settings/index.html:1` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/systems/settings/screenshots/320-settings-home.png` | 983,298 | 2026-11-09 13:04 | 跟踪 | Godot 无，保留文档 `docs/game-design/systems/settings/index.html:1` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/systems/settings/screenshots/320-settings-route.png` | 943,877 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/game-design/systems/settings/index.html:1` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/systems/settings/screenshots/390-restart.png` | 1,271,690 | 2026-11-09 13:04 | 跟踪 | Godot 无，保留文档 `docs/game-design/systems/settings/index.html:1` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/systems/settings/screenshots/390-rules.png` | 1,690,107 | 2026-11-09 13:04 | 跟踪 | Godot 无，保留文档 `docs/game-design/systems/settings/index.html:1` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/systems/settings/screenshots/390-settings-home.png` | 1,575,370 | 2026-11-09 13:04 | 跟踪 | Godot 无，保留文档 `docs/game-design/systems/settings/index.html:1` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/systems/settings/screenshots/390-settings-play.png` | 1,284,889 | 2026-11-09 13:04 | 跟踪 | Godot 无，保留文档 `docs/game-design/systems/settings/index.html:1`，脚本／清单 `docs/game-design/systems/settings/cover.json:2` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |
| `docs/game-design/systems/settings/screenshots/390-settings-route.png` | 1,531,596 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/game-design/systems/settings/index.html:1` | 旧加载／设置 Web 图册或星港 C02/C24 浏览器原型预览，保留历史对照代表 |

</details>

<details>
<summary>3D · 旧规格内的同字节大图（11 件，10,932,034 B（10.93 MB），0 件未提交，0 件忽略）</summary>

SHA-256 相同。保留一个物理文件与全部语义标签，合并链接后再按批准范围移除副本。

| 路径 | 字节 | mtime | Git | 引用扫描 | 理由 / 建议 |
| --- | --- | --- | --- | --- | --- |
| `docs/game-design/gameplay/bridge-workshop/ui-art/approved/session/07-resume-320x568-2x.png` | 605,510 | 2026-11-14 18:54 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/bridge-workshop/ui-art/approved/README.md:50`，脚本／清单 `docs/game-design/gameplay/bridge-workshop/ui-art/approved/manifest.json:639` | 同 SHA-256 保留 docs/game-design/gameplay/bridge-workshop/ui-art/approved/session/06-undo-320x568-2x.png，台账／图册改为复用此路径 |
| `docs/game-design/gameplay/bridge-workshop/ui-art/approved/session/07-resume-390x844-2x.png` | 952,245 | 2026-11-14 18:54 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/bridge-workshop/ui-art/approved/README.md:50`，脚本／清单 `docs/game-design/gameplay/bridge-workshop/ui-art/approved/manifest.json:652` | 同 SHA-256 保留 docs/game-design/gameplay/bridge-workshop/ui-art/approved/session/06-undo-390x844-2x.png，台账／图册改为复用此路径 |
| `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/navigation/j04-reference-03-320x568.png` | 321,437 | 2026-11-14 23:59 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/README.md:9`，脚本／清单 `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/manifest.json:24` | 同 SHA-256 保留 docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/navigation/j04-reference-01-320x568.png，台账／图册改为复用此路径 |
| `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-05-320x568.png` | 327,093 | 2026-11-14 23:59 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/README.md:49`，脚本／清单 `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/manifest.json:297` | 同 SHA-256 保留 docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-03-320x568.png，台账／图册改为复用此路径 |
| `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-05-390x844.png` | 577,983 | 2026-11-14 23:59 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/README.md:49`，脚本／清单 `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/manifest.json:304` | 同 SHA-256 保留 docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-03-390x844.png，台账／图册改为复用此路径 |
| `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-06-320x568.png` | 327,093 | 2026-11-14 23:59 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/README.md:50`，脚本／清单 `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/manifest.json:311` | 同 SHA-256 保留 docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-03-320x568.png，台账／图册改为复用此路径 |
| `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-06-390x844.png` | 577,983 | 2026-11-14 23:59 | 跟踪 | Godot 无，保留文档 `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/README.md:50`，脚本／清单 `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/manifest.json:318` | 同 SHA-256 保留 docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-03-390x844.png，台账／图册改为复用此路径 |
| `docs/game-design/shared/gameplay-ui-master/jigsaw-preview.png` | 2,323,606 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/game-design/shared/gameplay-ui-master/README.md:9,13`，脚本／清单 `docs/game-design/shared/gameplay-ui-master/manifest.json:57,120` | 同 SHA-256 保留 docs/game-design/gameplay/star-chart-puzzle/ui-art/traditional.png，台账／图册改为复用此路径 |
| `docs/game-design/systems/album/cover.png` | 1,623,495 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/game-design/systems/album/README.md:8`、`docs/game-design/systems/album/index.html:1` | 同 SHA-256 保留 docs/game-design/systems/album/screenshots/390-album-partial.png，台账／图册改为复用此路径 |
| `docs/game-design/systems/friends/cover.png` | 1,704,229 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/game-design/systems/friends/README.md:8`、`docs/game-design/systems/friends/index.html:1` | 同 SHA-256 保留 docs/game-design/systems/friends/screenshots/390-friends.png，台账／图册改为复用此路径 |
| `docs/game-design/systems/travel/cover.png` | 1,591,360 | 2026-11-09 12:29 | 跟踪 | Godot 无，保留文档 `docs/game-design/systems/travel/README.md:8`、`docs/game-design/systems/travel/index.html:1` | 同 SHA-256 保留 docs/game-design/systems/travel/screenshots/390-travel.png，台账／图册改为复用此路径 |

</details>

<details>
<summary>保留的现行 Godot 代表与复核说明（96 件，116,740,866 B（116.74 MB），96 件未提交，0 件忽略）</summary>

| 路径 | 字节 | mtime | Git | 保留理由 |
| --- | --- | --- | --- | --- |
| `docs/review/gameplay/bridge-workshop/godot/README.md` | 15,138 | 2026-11-27 12:19 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/bridge-workshop/godot/measurements.json` | 2,179 | 2026-11-27 12:16 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/bridge-workshop/godot/motion/320-b01-10fps.png` | 3,756,221 | 2026-11-27 12:16 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/motion/320-b01-cues.json` | 399 | 2026-11-27 12:16 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/bridge-workshop/godot/motion/320-b04-10fps.png` | 4,185,426 | 2026-11-27 12:16 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/motion/320-b04-cues.json` | 466 | 2026-11-27 12:16 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/bridge-workshop/godot/motion/390-b01-10fps.png` | 6,097,651 | 2026-11-27 12:16 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/motion/390-b01-cues.json` | 399 | 2026-11-27 12:16 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/bridge-workshop/godot/motion/390-b01.mp4` | 1,701,516 | 2026-11-27 12:16 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/motion/390-b04-10fps.png` | 6,712,652 | 2026-11-27 12:16 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/motion/390-b04-cues.json` | 466 | 2026-11-27 12:16 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/bridge-workshop/godot/motion/390-b04.mp4` | 1,924,152 | 2026-11-27 12:16 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-opening.png` | 823,091 | 2026-11-27 12:14 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-paged-tray-second.png` | 815,845 | 2026-11-27 12:14 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-paged-tray.png` | 817,456 | 2026-11-27 12:14 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-two-pending.png` | 818,651 | 2026-11-27 12:14 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-failure-00.45.png` | 839,297 | 2026-11-27 12:14 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-pixel-review.png` | 863,336 | 2026-11-27 12:16 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/320-tray-detail.png` | 149,059 | 2026-11-27 12:16 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-opening.png` | 1,346,087 | 2026-11-27 12:14 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-paged-tray-second.png` | 1,336,421 | 2026-11-27 12:14 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-paged-tray.png` | 1,337,983 | 2026-11-27 12:14 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-two-pending.png` | 1,345,863 | 2026-11-27 12:14 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-failure-00.45.png` | 1,373,657 | 2026-11-27 12:14 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-pixel-review.png` | 1,405,164 | 2026-11-27 12:16 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/screenshots/390-tray-detail.png` | 272,287 | 2026-11-27 12:16 | **未提交 ??** | 双屏原像素／分栏终审与连续接触表，保留两场景有声代表 |
| `docs/review/gameplay/bridge-workshop/godot/verification.json` | 18,568 | 2026-11-27 12:16 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/packing/development-handoff.md` | 28,963 | 2026-11-26 17:52 | **未提交 M** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/packing/godot-ui-art-review-checklist.md` | 23,529 | 2026-11-26 13:08 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/packing/godot-ui-art-review-response.md` | 49,342 | 2026-11-26 14:39 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/star-chart-puzzle/godot/README.md` | 11,709 | 2026-11-27 08:12 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/star-chart-puzzle/godot/SHA256SUMS` | 6,458 | 2026-11-27 08:09 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/star-chart-puzzle/godot/details/320-frame.png` | 314,451 | 2026-11-26 21:55 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/details/320-j01-contact.jpg` | 1,005,525 | 2026-11-27 08:09 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/details/320-j04-contact.jpg` | 1,257,187 | 2026-11-27 08:09 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/details/320-tray.png` | 970,671 | 2026-11-26 21:55 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/details/320-type.png` | 336,201 | 2026-11-26 21:55 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/details/390-frame.png` | 989,984 | 2026-11-26 21:55 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/details/390-j01-contact.jpg` | 1,284,513 | 2026-11-27 08:09 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/details/390-j04-contact.jpg` | 1,686,568 | 2026-11-27 08:09 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/details/390-tray.png` | 1,433,555 | 2026-11-26 21:55 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/details/390-type.png` | 488,856 | 2026-11-26 21:55 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/details/anchor-parallel.jpg` | 294,785 | 2026-11-26 21:55 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/details/editor-pixel-parity.json` | 906 | 2026-11-26 23:09 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-cues.json` | 503 | 2026-11-26 23:09 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-end.png` | 1,073,453 | 2026-11-26 23:07 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-c-cues.json` | 393 | 2026-11-26 23:07 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-teaching.png` | 1,089,740 | 2026-11-26 21:55 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-cues.json` | 504 | 2026-11-26 23:09 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-end.png` | 1,123,107 | 2026-11-26 23:07 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-idle.png` | 1,117,828 | 2026-11-26 21:55 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-reference.png` | 1,236,148 | 2026-11-26 21:55 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-cues.json` | 503 | 2026-11-26 23:09 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-end.png` | 2,044,787 | 2026-11-26 23:08 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-c-cues.json` | 393 | 2026-11-26 23:08 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-illuminate.mp4` | 2,457,548 | 2026-11-27 08:09 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-teaching.png` | 2,054,975 | 2026-11-26 21:55 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-cues.json` | 504 | 2026-11-26 23:09 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-end.png` | 2,173,073 | 2026-11-26 23:09 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-idle.png` | 2,121,073 | 2026-11-26 21:55 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-illuminate.mp4` | 3,013,242 | 2026-11-27 08:09 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-reference.png` | 2,016,005 | 2026-11-26 21:55 | **未提交 ??** | 双屏编辑／终审收束、四张接触表与两支有声代表 |
| `docs/review/gameplay/star-letter-weaving/README.md` | 17,647 | 2026-11-26 16:48 | **未提交 M** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/star-letter-weaving/runtime/s01-auto-read-dual-size.mp4` | 1,320,166 | 2026-11-26 16:47 | **未提交 ??** | Loading／Home／选关或星讯当前最小画面证据 |
| `docs/review/gameplay/starport-convoy/godot/README.md` | 21,950 | 2026-11-27 15:39 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/starport-convoy/godot/measurements.json` | 67,406 | 2026-11-27 15:34 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/starport-convoy/godot/motion/320-a-10fps.png` | 4,780,743 | 2026-11-27 15:31 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/motion/320-a-cues.json` | 233 | 2026-11-27 15:31 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/starport-convoy/godot/motion/390-a-10fps.png` | 8,666,005 | 2026-11-27 15:32 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/motion/390-a-cues.json` | 233 | 2026-11-27 15:32 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/starport-convoy/godot/motion/390-a.mp4` | 2,264,949 | 2026-11-27 15:31 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/motion/390-b-10fps.png` | 8,368,500 | 2026-11-27 15:32 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/motion/390-b-cues.json` | 233 | 2026-11-27 15:32 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/starport-convoy/godot/motion/390-b.mp4` | 2,375,597 | 2026-11-27 15:32 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/motion/390-c-10fps.png` | 4,790,714 | 2026-11-27 15:32 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/motion/390-c-cues.json` | 181 | 2026-11-27 15:32 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/gameplay/starport-convoy/godot/motion/390-c.mp4` | 1,489,955 | 2026-11-27 15:32 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-opening.png` | 895,256 | 2026-11-27 15:31 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-reduced-result.png` | 951,335 | 2026-11-27 15:31 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-failure.png` | 921,445 | 2026-11-27 15:31 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-c24-opening.png` | 697,947 | 2026-11-27 15:31 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/320-pixel-review.png` | 506,708 | 2026-11-27 15:31 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-opening.png` | 1,744,941 | 2026-11-27 15:31 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-reduced-result.png` | 1,845,275 | 2026-11-27 15:31 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-failure.png` | 1,686,196 | 2026-11-27 15:31 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-c24-opening.png` | 1,446,330 | 2026-11-27 15:31 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/screenshots/390-pixel-review.png` | 658,105 | 2026-11-27 15:31 | **未提交 ??** | 双屏双锚点、失败／减动效、四张接触表与 A/B/C 有声代表 |
| `docs/review/gameplay/starport-convoy/godot/verification.json` | 23,800 | 2026-11-27 15:34 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/home/godot/README.md` | 5,627 | 2026-11-27 16:43 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/home/godot/home-390.png` | 548,183 | 2026-11-25 21:43 | **未提交 ??** | Loading／Home／选关或星讯当前最小画面证据 |
| `docs/review/home/godot/loading-home-art-review-checklist.md` | 25,496 | 2026-11-27 16:48 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/home/godot/loading-home-art-review-response.md` | 48,584 | 2026-11-27 16:50 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/loading/godot/README.md` | 3,534 | 2026-11-27 16:43 | **未提交 ??** | 签收／复现说明、验证 JSON 或 SHA-256 清单 |
| `docs/review/route/godot/packing-390.png` | 570,211 | 2026-11-26 17:52 | **未提交 ??** | Loading／Home／选关或星讯当前最小画面证据 |
| `docs/review/route/godot/packing-current-320.png` | 321,273 | 2026-11-26 17:52 | **未提交 ??** | Loading／Home／选关或星讯当前最小画面证据 |
| `docs/review/settings/README.md` | 9,696 | 2026-11-27 13:54 | **未提交 ??** | 设置目前 Godot 终验与旧授权母版混合，保持完整 |

</details>

<details>
<summary>3A 历史候选按目录分组</summary>

| 目录 | 候选件数 | 字节 / MB | 最新 mtime | 未提交 / 忽略 | 同目录保留 |
| --- | --- | --- | --- | --- | --- |
| `docs/review/gameplay/bridge-workshop/runtime/` | 44 | 12,150,623 B（12.15 MB） | 2026-11-14 22:44 | 0 / 0 | 32,304 B（0.03 MB） |
| `docs/review/gameplay/packing/runtime/` | 102 | 46,527,568 B（46.53 MB） | 2026-11-10 14:47 | 0 / 0 | 3,405,858 B（3.41 MB） |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/` | 131 | 63,481,928 B（63.48 MB） | 2026-11-09 12:29 | 0 / 0 | 5,713,163 B（5.71 MB） |
| `docs/review/gameplay/star-chart-puzzle/runtime/` | 35 | 15,136,470 B（15.14 MB） | 2026-11-15 20:33 | 0 / 0 | 28,838 B（0.03 MB） |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/` | 27 | 12,703,385 B（12.70 MB） | 2026-11-14 13:18 | 0 / 0 | 19,340 B（0.02 MB） |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/` | 40 | 18,285,940 B（18.29 MB） | 2026-11-14 13:18 | 0 / 0 | 21,271 B（0.02 MB） |
| `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/` | 12 | 3,666,923 B（3.67 MB） | 2026-11-14 18:15 | 0 / 0 | 4,948 B（0.00 MB） |
| `docs/review/home/bridge-save/` | 1 | 190,178 B（0.19 MB） | 2026-11-19 11:53 | 1 / 0 | 2,589 B（0.00 MB） |
| `docs/review/home/chart-save/` | 1 | 190,828 B（0.19 MB） | 2026-11-19 12:05 | 1 / 0 | 2,508 B（0.00 MB） |
| `docs/review/home/client-motion/` | 3 | 999,828 B（1.00 MB） | 2026-11-23 15:34 | 3 / 0 | 309,738 B（0.31 MB） |
| `docs/review/home/convoy-save/` | 1 | 202,302 B（0.20 MB） | 2026-11-19 11:36 | 1 / 0 | 3,089 B（0.00 MB） |
| `docs/review/home/design-atlas/` | 15 | 24,522,520 B（24.52 MB） | 2026-11-09 12:29 | 15 / 0 | 22,697 B（0.02 MB） |
| `docs/review/home/legacy-art/` | 2 | 5,501,376 B（5.50 MB） | 2026-11-19 10:45 | 2 / 0 | 7,686,446 B（7.69 MB） |
| `docs/review/home/runtime/` | 21 | 10,729,942 B（10.73 MB） | 2026-11-09 13:04 | 21 / 0 | 623,840 B（0.62 MB） |
| `docs/review/home/static-dock/` | 3 | 2,760,482 B（2.76 MB） | 2026-11-19 11:10 | 3 / 0 | 3,041 B（0.00 MB） |
| `docs/review/loading/legacy/` | 10 | 6,089,891 B（6.09 MB） | 2026-11-20 09:44 | 10 / 0 | 16,605 B（0.02 MB） |
| `docs/review/loading/runtime/` | 2 | 553,726 B（0.55 MB） | 2026-11-23 16:33 | 2 / 0 | 1,970 B（0.00 MB） |
| `docs/review/route/legacy-planning/` | 4 | 1,210,884 B（1.21 MB） | 2026-11-16 08:54 | 4 / 0 | 3,443 B（0.00 MB） |
| `docs/review/route/packing/` | 53 | 27,703,454 B（27.70 MB） | 2026-11-24 23:26 | 53 / 0 | 242,654 B（0.24 MB） |
| `docs/review/settings/wechat-art/` | 1 | 32,805,827 B（32.81 MB） | 2026-11-20 21:41 | 1 / 0 | 2,827,718 B（2.83 MB） |

</details>

## 附录 C · 受影响引用和变更保护

档 1 共 139 个旧工程外部引用源。精确路径、文档命令及历史提及均列。保留文档可改指现行 Godot 或保护快照，历史描述按身份处理。

<details>
<summary>档 1 · 精确旧入口和代码行</summary>

| 引用源 | Git | 建议 | 行号与引用 |
| --- | --- | --- | --- |
| `.gitignore` | **未提交 M** | 说明／链接，按目前或历史用途处理 | 6 `spikes/wechat-minigame/project.private.config.json`、12 `spikes/wechat-signal/preview/`、13 `spikes/wechat-signal/preview.building/`、14 `spikes/wechat-bridge/preview/`、15 `spikes/wechat-bridge/preview.building/`、16 `spikes/wechat-jigsaw/preview/`、17 `spikes/wechat-jigsaw/preview.building/`、22 `spikes/working-dock-static/preview/`、23 `spikes/working-dock-static/preview.building-` |
| `AGENTS.md` | **未提交 M** | 保留源及更新历史链接 | 5 `spikes/wechat-minigame/build.mjs`、5 `spikes/wechat-minigame/dist/`、5 `spikes/wechat-signal/build.mjs`、5 `spikes/wechat-signal/preview/`、6 `spikes/wechat-minigame/` |
| `Readme.md` | **未提交 M** | 说明／链接，按目前或历史用途处理 | 15 `spikes/wechat-minigame/README.md`、25 `spikes/wechat-minigame/build.mjs`、26 `spikes/wechat-minigame/tests/`、29 `spikes/wechat-bridge/`、29 `spikes/wechat-bridge/build.mjs` |
| `art/backgrounds/home/lobby-master.md` | **未提交 ??** | 保留源及更新历史链接 | 13 `../../../spikes/working-dock-static/outdoor-build.mjs`、27 `../../../spikes/working-dock-static/outdoor-view.js` |
| `art/concepts/bridge-workshop/rules/README.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 18 `../../../../spikes/wechat-bridge/layout.js` |
| `art/concepts/loading/source.md` | **未提交 ??** | 保留源及更新历史链接 | 14 `../../../spikes/working-dock-static/arrival-outdoor-art.py` |
| `art/motion/loading/arrival.md` | **未提交 ??** | 保留源及更新历史链接 | 19 `../../../spikes/working-dock-static/arrival-needle.js`、19 `../../../spikes/working-dock-static/arrival-outdoor.js` |
| `assets/art/build-packing.mjs` | 跟踪 | 保留源及更新历史链接 | 41 `spikes/wechat-minigame/build.mjs`、41 `spikes/wechat-minigame/journal-assets/assets/journal/`、42 `spikes/wechat-minigame/journey-assets/assets/fonts/packing-journal.ttf` |
| `assets/art/journal-source/README.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 11 `spikes/wechat-minigame/build.mjs` |
| `assets/art/journal-source/loading/README.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 7 `../../../../spikes/working-dock-static/export-art.py` |
| `assets/art/journal-source/loading/berth-gallery/README.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 5 `../../../../../spikes/working-dock-static/export-art.py` |
| `assets/art/journal-source/loading/brass-compass/README.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 6 `../../../../../spikes/working-dock-static/export-rest.mjs`、16 `../../../../../spikes/working-dock-static/compass-proof.py`、16 `../../../../../spikes/working-dock-static/split-compass.py`、18 `../../../../../spikes/working-dock-static/arrival-needle.js`、18 `../../../../../spikes/working-dock-static/compass_art.py`、22 `../../../../../spikes/working-dock-static/arrival-art.py` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/README.md` | 跟踪 | 保留源及更新历史链接 | 3 `spikes/wechat-signal/finish-components.js`、34 `spikes/wechat-signal/preview` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/manifest.json` | 跟踪 | 保留源及更新历史链接 | 4 `spikes/wechat-signal/finish-components.js` |
| `assets/art/reference/route-packing-departure/manifest.json` | **未提交 ??** | 旧宿主路径配置或台账 | 172 `spikes/wechat-minigame/dock-assets/parts.png`、212 `spikes/wechat-minigame/dock-assets/stage.jpg` |
| `assets/fonts/star-letter-weaving-copy.json` | 跟踪 | 旧宿主路径配置或台账 | 439 `spikes/wechat-signal/presentation.js`、440 `spikes/wechat-signal/tutorial.js`、441 `spikes/wechat-signal/runtime.js` |
| `demo/README.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 14 `../spikes/wechat-minigame/README.md` |
| `demo/assets/linked-materials/navigation-controls.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 7 `spikes/wechat-minigame/linked-assets/assets/linked-materials/navigation-controls.png` |
| `demo/assets/packing/manifest.json` | 跟踪 | 保留源及更新历史链接 | 2603 `spikes/wechat-minigame/build.mjs`、2604 `spikes/wechat-minigame/journal-assets/assets/journal/`、2715 `spikes/wechat-minigame/journey-assets/assets/fonts/packing-journal.ttf` |
| `demo/assets/star-letter-weaving/manifest.json` | 跟踪 | 保留源及更新历史链接 | 6 `spikes/wechat-signal/preview`、7 `spikes/wechat-signal/build.mjs`、8 `spikes/wechat-signal/browser-harness.html`、9 `spikes/wechat-signal/capture.mjs`、21 `spikes/wechat-signal/finish-components.js` |
| `demo/tests/art-consistency-browser.mjs` | **未提交 M** | 旧宿主测试／采集，确认边界 | 14 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/canvas-path.test.js` | 跟踪 | 旧宿主测试／采集，确认边界 | 2 `../../spikes/wechat-minigame/tests/runtime-harness.mjs` |
| `demo/tests/challenges-browser.mjs` | **未提交 M** | 旧宿主测试／采集，确认边界 | 14 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/chapter-transition.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 18 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/collection-polish.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 24 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/companion-cards.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 14 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/companion-journal-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 27 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/current-guide-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 29 `spikes/wechat-minigame/build.mjs`、51 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/departure-smooth-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 24 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/hint-deadline-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 23 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/hint-deadline.test.js` | 跟踪 | 旧宿主测试／采集，确认边界 | 62 `../../spikes/wechat-minigame/tests/runtime-harness.mjs` |
| `demo/tests/hint-panel.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 19 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/home-arrival.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 13 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/home-living-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 17 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/home-lobby-browser.mjs` | **未提交 M** | 旧宿主测试／采集，确认边界 | 54 `spikes/wechat-minigame/build.mjs`、54 `spikes/wechat-minigame/runtime.js`、54 `spikes/wechat-minigame/tests/browser-harness.html`、57 `spikes/wechat-minigame/game.json`、57 `spikes/wechat-minigame/runtime.js`、57 `spikes/wechat-minigame/tests/browser-harness.html`、58 `spikes/wechat-minigame/dist`、58 `spikes/wechat-minigame/journal-assets`、58 `spikes/wechat-minigame/journey-assets`、67 `spikes/wechat-minigame/build.mjs`、112 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/interaction-profile-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 24 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/journal-ambient-browser.mjs` | **未提交 M** | 旧宿主测试／采集，确认边界 | 23 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/journal-interface.test.js` | **未提交 M** | 旧宿主测试／采集，确认边界 | 6 `../../spikes/wechat-minigame/tests/runtime-harness.mjs` |
| `demo/tests/journal-live-browser.mjs` | **未提交 M** | 旧宿主测试／采集，确认边界 | 12 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/journal-sky-browser.mjs` | **未提交 M** | 旧宿主测试／采集，确认边界 | 18 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/journey-craft-browser.mjs` | **未提交 M** | 旧宿主测试／采集，确认边界 | 25 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/journey-interface.test.js` | **未提交 M** | 旧宿主测试／采集，确认边界 | 7 `../../spikes/wechat-minigame/tests/runtime-harness.mjs` |
| `demo/tests/level-discovery.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 20 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/loading-guide-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 15 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/music-browser.mjs` | **未提交 M** | 旧宿主测试／采集，确认边界 | 38 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/navigation-polish-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 30 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/navigation-polish.test.js` | **未提交 M** | 旧宿主测试／采集，确认边界 | 8 `../../spikes/wechat-minigame/tests/runtime-harness.mjs` |
| `demo/tests/navigation-touch-browser.mjs` | **未提交 M** | 旧宿主测试／采集，确认边界 | 27 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/nearby-rotation-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 18 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/packing-bc-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 15 `spikes/wechat-minigame/`、29 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/packing-production-resources.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 24 `spikes/wechat-minigame/journal-assets/game.js` |
| `demo/tests/packing-route-live-browser.mjs` | **未提交 ??** | 旧宿主测试／采集，确认边界 | 66 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/packing-route-motion-browser.mjs` | **未提交 ??** | 旧宿主测试／采集，确认边界 | 26 `spikes/wechat-minigame/tests/browser-harness.html`、212 `spikes/wechat-minigame/dist/controller.js`、212 `spikes/wechat-minigame/dist/packing-route-spine-data.js`、212 `spikes/wechat-minigame/dist/packing-route-spine.js`、212 `spikes/wechat-minigame/dist/packing-route.js`、212 `spikes/wechat-minigame/game.js` |
| `demo/tests/packing-runtime-browser.mjs` | **未提交 M** | 旧宿主测试／采集，确认边界 | 51 `spikes/wechat-minigame/game.json`、51 `spikes/wechat-minigame/runtime.js`、51 `spikes/wechat-minigame/tests/browser-harness.html`、52 `spikes/wechat-minigame/dist`、52 `spikes/wechat-minigame/journal-assets/assets/journal`、52 `spikes/wechat-minigame/journey-assets/assets/fonts`、52 `spikes/wechat-minigame/journey-assets/assets/journal`、56 `spikes/wechat-minigame/build.mjs`、72 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/packing-runtime-resources.test.js` | 跟踪 | 旧宿主测试／采集，确认边界 | 24 `spikes/wechat-minigame/`、30 `spikes/wechat-minigame/journal-assets/assets/journal`、33 `spikes/wechat-minigame/journal-assets/game.js`、44 `spikes/wechat-minigame/journey-assets/assets/fonts/packing-journal.ttf`、45 `spikes/wechat-minigame/journey-assets/assets/fonts/OFL.txt`、46 `spikes/wechat-minigame/journey-assets/game.js` |
| `demo/tests/play-entry-browser.mjs` | **未提交 M** | 旧宿主测试／采集，确认边界 | 24 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/play-living-browser.mjs` | **未提交 M** | 旧宿主测试／采集，确认边界 | 19 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/postcard-fragments.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 20 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/postcard-leaf-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 29 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/printed-stars-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 12 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/production-cabin-motion.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 15 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/production40-native-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 14 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/relay-native-small.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 30 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/render-cost-browser.mjs` | **未提交 M** | 旧宿主测试／采集，确认边界 | 40 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/resource-loading.test.js` | 跟踪 | 旧宿主测试／采集，确认边界 | 11 `../../spikes/wechat-minigame/tests/runtime-harness.mjs` |
| `demo/tests/result-departure.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 21 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/route-departure-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 21 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/route-focus-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 20 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/route-focus.test.js` | **未提交 M** | 旧宿主测试／采集，确认边界 | 4 `../../spikes/wechat-minigame/tests/runtime-harness.mjs`、52 `../../spikes/wechat-minigame/tests/runtime-harness.mjs` |
| `demo/tests/route-idle-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 21 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/route-journey-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 20 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/route.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 23 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/save-guide-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 17 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/save-scheduling.test.js` | 跟踪 | 旧宿主测试／采集，确认边界 | 8 `../../spikes/wechat-minigame/tests/runtime-harness.mjs` |
| `demo/tests/settings-materials.test.js` | **未提交 ??** | 旧宿主测试／采集，确认边界 | 20 `spikes/wechat-minigame/journey-assets/assets/fonts/`、35 `spikes/wechat-minigame/journey-assets/assets/journal/`、44 `spikes/wechat-minigame/journey-assets/game.js` |
| `demo/tests/settings-panel.mjs` | **未提交 M** | 旧宿主测试／采集，确认边界 | 12 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/settings-resource-wait-browser.mjs` | **未提交 ??** | 旧宿主测试／采集，确认边界 | 7 `../../spikes/wechat-minigame` |
| `demo/tests/settings-resource-wait.test.js` | **未提交 ??** | 旧宿主测试／采集，确认边界 | 7 `../../spikes/wechat-minigame/tests/runtime-harness.mjs` |
| `demo/tests/star-chart-planning-files.test.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 84 `spikes/wechat-minigame` |
| `demo/tests/victory-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 20 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tests/victory-guide-browser.mjs` | 跟踪 | 旧宿主测试／采集，确认边界 | 16 `spikes/wechat-minigame/tests/browser-harness.html` |
| `demo/tools/star-chart-puzzle-planning/render.py` | 跟踪 | 保留源及更新历史链接 | 773 `spikes/wechat-minigame` |
| `docs/dev/gameplay/bridge-workshop/README.md` | **未提交 M** | 说明／链接，按目前或历史用途处理 | 15 `spikes/wechat-bridge/`、24 `spikes/wechat-bridge/build.mjs`、25 `spikes/wechat-bridge/`、28 `spikes/wechat-bridge/touch-regression.mjs`、29 `spikes/wechat-bridge/capture.mjs`、30 `spikes/wechat-bridge/compare-evidence.py` |
| `docs/dev/gameplay/bridge-workshop/ui-handoff/README.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 28 `spikes/wechat-bridge/`、28 `spikes/wechat-bridge/build.mjs` |
| `docs/dev/gameplay/star-chart-puzzle/README.md` | **未提交 M** | 说明／链接，按目前或历史用途处理 | 35 `spikes/working-dock-static/build.mjs`、37 `spikes/wechat-jigsaw/browser-harness.html`、37 `spikes/wechat-jigsaw/build.mjs`、37 `spikes/wechat-jigsaw/preview/`、40 `spikes/wechat-jigsaw/build.mjs`、41 `spikes/wechat-jigsaw/`、43 `spikes/wechat-jigsaw/touch-regression.mjs`、44 `spikes/wechat-jigsaw/capture.mjs`、45 `spikes/wechat-jigsaw/compare-evidence.py` |
| `docs/dev/gameplay/star-letter-weaving/README.md` | **未提交 M** | 说明／链接，按目前或历史用途处理 | 9 `spikes/wechat-signal/build.mjs`、9 `spikes/wechat-signal/preview/`、10 `spikes/wechat-signal/preview/`、19 `spikes/wechat-signal/layout.js`、20 `spikes/wechat-signal/framing.js`、35 `spikes/wechat-signal/build.mjs`、36 `spikes/wechat-signal/capture.mjs`、45 `spikes/wechat-signal/build.mjs`、49 `spikes/wechat-signal/runtime.test.mjs`、52 `spikes/wechat-signal/board.test.mjs`、52 `spikes/wechat-signal/layout.test.mjs`、52 `spikes/wechat-signal/presentation.test.mjs`、52 `spikes/wechat-signal/resources.test.mjs` |
| `docs/dev/gameplay/star-letter-weaving/ui-handoff/README.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 76 `../../../../../spikes/wechat-signal/presentation.js`、76 `../../../../../spikes/wechat-signal/runtime.js`、77 `../../../../../spikes/wechat-signal/build.mjs`、106 `../../../../../spikes/wechat-signal/runtime.test.mjs`、109 `spikes/wechat-signal/build.mjs`、109 `spikes/wechat-signal/runtime.test.mjs` |
| `docs/dev/home/README.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 71 `../../../spikes/wechat-minigame/runtime.js`、72 `../../../spikes/wechat-minigame/build.mjs` |
| `docs/dev/route/packing/packing-asset-dispatch.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 60 `spikes/wechat-minigame/build.mjs` |
| `docs/dev/route/packing/packing-execution.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 19 `../../../../spikes/wechat-minigame/motion-spine.js`、52 `../../../../spikes/wechat-minigame/runtime.js`、84 `spikes/wechat-minigame/build.mjs` |
| `docs/dev/route/packing/packing-p3-p4-delivery.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 29 `../../../../spikes/wechat-minigame/runtime.js`、30 `../../../../spikes/wechat-minigame/build.mjs`、30 `../../../../spikes/wechat-minigame/packing-route-assets/manifest.json`、40 `spikes/wechat-minigame/build.mjs`、41 `spikes/wechat-minigame/tests/navigation-touch.test.mjs` |
| `docs/dev/route/packing/packing-p5-delivery.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 13 `../../../../spikes/wechat-minigame/packing-route-motion/manifest.json` |
| `docs/dev/route/packing/packing-production-handoff.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 46 `../../../../spikes/wechat-minigame/motion-spine.js`、59 `../../../../spikes/wechat-minigame/runtime.js` |
| `docs/dev/route/production-handoff.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 60 `../../../spikes/wechat-minigame/journey.js`、60 `../../../spikes/wechat-minigame/motion-spine.js`、60 `../../../spikes/wechat-minigame/runtime.js` |
| `docs/game-design/gameplay/bridge-workshop/README.md` | **未提交 M** | 说明／链接，按目前或历史用途处理 | 21 `../../../../spikes/wechat-bridge/browser-harness.html`、21 `spikes/wechat-bridge/build.mjs`、21 `spikes/wechat-bridge/preview/` |
| `docs/game-design/gameplay/development-slice.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 37 `spikes/platform-smoke/host.test.mjs`、37 `spikes/wechat-minigame/tests/`、39 `spikes/wechat-minigame/build.mjs`、84 `../../../spikes/platform-smoke/README.md` |
| `docs/game-design/home/route-migration.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 42 `../../../spikes/working-dock-static/journey.js` |
| `docs/game-design/product/project-brief.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 90 `../../../spikes/wechat-minigame/README.md` |
| `docs/game-design/product/wechat-launch-roadmap.md` | **未提交 ??** | 保留源及更新历史链接 | 13 `spikes/`、24 `spikes/`、42 `spikes/`、148 `spikes/旧图`、156 `spikes/`、160 `spikes/` |
| `docs/maintenance/cleanup-audit.json` | 跟踪 | 旧宿主路径配置或台账 | 355 `spikes/wechat-minigame/assets/art/p1/postcard-caption.png`、986 `spikes/wechat-minigame/assets/art/p1/space.png`、998 `spikes/wechat-minigame/assets/art/p1/logo.png`、1010 `spikes/wechat-minigame/assets/art/p1/ship.png`、1022 `spikes/wechat-minigame/linked-assets/assets/art/p1/hull.png`、1034 `spikes/wechat-minigame/assets/art/p1/route.png`、1046 `spikes/wechat-minigame/assets/art/p1/crew.png`、1058 `spikes/wechat-minigame/assets/art/p1/album.png`、1070 `spikes/wechat-minigame/assets/art/p1/island.png`、1082 `spikes/wechat-minigame/assets/art/p1/island-lighthouse.png`、1094 `spikes/wechat-minigame/assets/art/p1/island-waterfall.png`、1106 `spikes/wechat-minigame/assets/art/p1/island-cabin.png`、1118 `spikes/wechat-minigame/assets/art/p1/island-grove.png`、1130 `spikes/wechat-minigame/assets/art/p1/cabin.png`、1142 `spikes/wechat-minigame/assets/art/p1/postcard-desk.png`、1154 `spikes/wechat-minigame/assets/art/p1/postcard-mint.png`、1166 `spikes/wechat-minigame/assets/art/p1/postcard-title.png`、1178 `spikes/wechat-minigame/assets/art/p1/postcard-echo.png`、1190 `spikes/wechat-minigame/assets/art/p1/postcard-ring.png`、1256 `spikes/wechat-minigame/journey-assets/assets/journey/planet-ring.png`、1262 `spikes/wechat-minigame/journey-assets/assets/journey/postcard-dawn.png`、1268 `spikes/wechat-minigame/journey-assets/assets/journey/planet-dawn.png`、1274 `spikes/wechat-minigame/journey-assets/assets/journey/planet-twin.png`、1280 `spikes/wechat-minigame/journey-assets/assets/journey/postcard-twin.png`、1286 `spikes/wechat-minigame/journey-assets/assets/journey/planet-turntable.png`、1292 `spikes/wechat-minigame/journey-assets/assets/journey/postcard-turntable.png`、1298 `spikes/wechat-minigame/journey-assets/assets/journey/companion-journal.png`、1304 `spikes/wechat-minigame/journey-assets/assets/journey/planet-mint.png`、1310 `spikes/wechat-minigame/journey-assets/assets/journey/planet-echo.png`、1334 `spikes/wechat-minigame/dist/journey-art.js` |
| `docs/maintenance/cleanup-audit.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 92 `spikes/wechat-minigame/assets/art/p1/postcard-caption.png`、197 `spikes/wechat-minigame/assets/art/p1/space.png`、199 `spikes/wechat-minigame/assets/art/p1/logo.png`、201 `spikes/wechat-minigame/assets/art/p1/ship.png`、203 `spikes/wechat-minigame/linked-assets/assets/art/p1/hull.png`、205 `spikes/wechat-minigame/assets/art/p1/route.png`、207 `spikes/wechat-minigame/assets/art/p1/crew.png`、209 `spikes/wechat-minigame/assets/art/p1/album.png`、211 `spikes/wechat-minigame/assets/art/p1/island.png`、213 `spikes/wechat-minigame/assets/art/p1/island-lighthouse.png`、215 `spikes/wechat-minigame/assets/art/p1/island-waterfall.png`、217 `spikes/wechat-minigame/assets/art/p1/island-cabin.png`、219 `spikes/wechat-minigame/assets/art/p1/island-grove.png`、221 `spikes/wechat-minigame/assets/art/p1/cabin.png`、223 `spikes/wechat-minigame/assets/art/p1/postcard-desk.png`、225 `spikes/wechat-minigame/assets/art/p1/postcard-mint.png`、227 `spikes/wechat-minigame/assets/art/p1/postcard-title.png`、229 `spikes/wechat-minigame/assets/art/p1/postcard-echo.png`、231 `spikes/wechat-minigame/assets/art/p1/postcard-ring.png`、242 `spikes/wechat-minigame/journey-assets/assets/journey/planet-ring.png`、243 `spikes/wechat-minigame/journey-assets/assets/journey/postcard-dawn.png`、244 `spikes/wechat-minigame/journey-assets/assets/journey/planet-dawn.png`、245 `spikes/wechat-minigame/journey-assets/assets/journey/planet-twin.png`、246 `spikes/wechat-minigame/journey-assets/assets/journey/postcard-twin.png`、247 `spikes/wechat-minigame/journey-assets/assets/journey/planet-turntable.png`、248 `spikes/wechat-minigame/journey-assets/assets/journey/postcard-turntable.png`、249 `spikes/wechat-minigame/journey-assets/assets/journey/companion-journal.png`、250 `spikes/wechat-minigame/journey-assets/assets/journey/planet-mint.png`、251 `spikes/wechat-minigame/journey-assets/assets/journey/planet-echo.png`、255 `spikes/wechat-minigame/dist/journey-art.js` |
| `docs/review/device-performance.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 7 `spikes/wechat-minigame/game.js` |
| `docs/review/frontend-audit-2026-10-29.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 39 `spikes/wechat-minigame/runtime.js`、39 `spikes/wechat-minigame/tests/runtime.test.mjs`、42 `spikes/wechat-minigame/runtime.js`、42 `spikes/wechat-minigame/tests/context-recovery.test.mjs`、52 `spikes/wechat-minigame/runtime.js`、65 `spikes/wechat-minigame/runtime.js`、67 `spikes/wechat-minigame/tests/challenges.test.mjs`、68 `spikes/wechat-minigame/tests/runtime.test.mjs`、72 `spikes/wechat-minigame/tests/`、93 `spikes/wechat-minigame/game.js`、97 `spikes/wechat-minigame/runtime.js`、103 `spikes/wechat-minigame/runtime.js`、114 `spikes/wechat-minigame/tests/music.test.mjs`、130 `spikes/wechat-minigame/tests/music.test.mjs`、138 `spikes/wechat-minigame/tests/`、145 `spikes/wechat-minigame/build.mjs` |
| `docs/review/gameplay/bridge-workshop/README.md` | **未提交 M** | 说明／链接，按目前或历史用途处理 | 11 `spikes/wechat-bridge/preview/`、31 `spikes/wechat-bridge/build.mjs`、32 `spikes/wechat-bridge/`、33 `spikes/wechat-bridge/touch-regression.mjs`、34 `spikes/wechat-bridge/capture.mjs` |
| `docs/review/gameplay/packing/development-handoff.md` | **未提交 M** | 说明／链接，按目前或历史用途处理 | 80 `spikes/wechat-minigame/tests/`、103 `spikes/wechat-minigame/runtime.js`、139 `spikes/wechat-minigame/tests/` |
| `docs/review/gameplay/packing/hint-verification.json` | 跟踪 | 旧宿主路径配置或台账 | 14 `spikes/wechat-minigame/tests/` |
| `docs/review/gameplay/packing/production-handoff.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 63 `spikes/wechat-minigame/journal-assets/assets/journal`、93 `spikes/wechat-minigame/build.mjs` |
| `docs/review/gameplay/packing/runtime/complex-board-baseline.json` | 跟踪 | 旧宿主路径配置或台账 | 7 `spikes/wechat-minigame/tests/browser-harness.html` |
| `docs/review/gameplay/packing/runtime/verification.json` | 跟踪 | 旧宿主路径配置或台账 | 9 `spikes/wechat-minigame/dist/art-assets.js`、10 `spikes/wechat-minigame/dist/audio.js`、11 `spikes/wechat-minigame/dist/canvas-path.js`、12 `spikes/wechat-minigame/dist/controller.js`、13 `spikes/wechat-minigame/dist/core.js`、14 `spikes/wechat-minigame/dist/crew-family-data.js`、15 `spikes/wechat-minigame/dist/crew-family-materials.js`、16 `spikes/wechat-minigame/dist/crew-l-sample.js`、17 `spikes/wechat-minigame/dist/crew-surface.js`、18 `spikes/wechat-minigame/dist/image-resources.js`、19 `spikes/wechat-minigame/dist/journal-art.js`、20 `spikes/wechat-minigame/dist/journal-atmosphere.js`、21 `spikes/wechat-minigame/dist/journal-collections.js`、22 `spikes/wechat-minigame/dist/journal-home-view.js`、23 `spikes/wechat-minigame/dist/journal-home.js`、24 `spikes/wechat-minigame/dist/journal-navigation.js`、25 `spikes/wechat-minigame/dist/journal-ui.js`、26 `spikes/wechat-minigame/dist/levels.js`、27 `spikes/wechat-minigame/dist/linked-campaign-data.js`、28 `spikes/wechat-minigame/dist/linked-clutch.js`、29 `spikes/wechat-minigame/dist/linked-creature.js`、30 `spikes/wechat-minigame/dist/linked-dock.js`、31 `spikes/wechat-minigame/dist/linked-feel.js`、32 `spikes/wechat-minigame/dist/linked-guide.js`、33 `spikes/wechat-minigame/dist/linked-hint-ui.js`、34 `spikes/wechat-minigame/dist/linked-hint.js`、35 `spikes/wechat-minigame/dist/linked-materials.js`、36 `spikes/wechat-minigame/dist/linked-ui.js`、37 `spikes/wechat-minigame/dist/music.js`、38 `spikes/wechat-minigame/dist/packing-art.js`、39 `spikes/wechat-minigame/dist/packing-campaign.js`、40 `spikes/wechat-minigame/dist/packing-draw.js`、41 `spikes/wechat-minigame/dist/packing-guidance.js`、42 `spikes/wechat-minigame/dist/packing-plush.js`、43 `spikes/wechat-minigame/dist/packing-storage.js`、44 `spikes/wechat-minigame/dist/packing-view.js`、45 `spikes/wechat-minigame/dist/production-campaign.js`、46 `spikes/wechat-minigame/dist/relay-campaign-data.js`、47 `spikes/wechat-minigame/dist/render.js`、48 `spikes/wechat-minigame/dist/resource-loading.js`、49 `spikes/wechat-minigame/dist/sound.js`、50 `spikes/wechat-minigame/dist/storage.js`、51 `spikes/wechat-minigame/dist/transfer-campaign-data.js`、52 `spikes/wechat-minigame/game.json`、53 `spikes/wechat-minigame/journal-assets/assets/journal/album-paper.jpg`、54 `spikes/wechat-minigame/journal-assets/assets/journal/buddy-04.jpg`、55 `spikes/wechat-minigame/journal-assets/assets/journal/buddy-08.jpg`、56 `spikes/wechat-minigame/journal-assets/assets/journal/buddy-12.jpg`、57 `spikes/wechat-minigame/journal-assets/assets/journal/buddy-16.jpg`、58 `spikes/wechat-minigame/journal-assets/assets/journal/buddy-19.jpg`、59 `spikes/wechat-minigame/journal-assets/assets/journal/buddy-25.jpg`、60 `spikes/wechat-minigame/journal-assets/assets/journal/crumpled-paper.jpg`、61 `spikes/wechat-minigame/journal-assets/assets/journal/friends-ui.png`、62 `spikes/wechat-minigame/journal-assets/assets/journal/home-icons.png`、63 `spikes/wechat-minigame/journal-assets/assets/journal/home-ui.png`、64 `spikes/wechat-minigame/journal-assets/assets/journal/pk-cabin-single.png`、65 `spikes/wechat-minigame/journal-assets/assets/journal/pk-cabin-wide.png`、66 `spikes/wechat-minigame/journal-assets/assets/journal/pk-cloth.png`、67 `spikes/wechat-minigame/journal-assets/assets/journal/play-sky.jpg`、68 `spikes/wechat-minigame/journal-assets/assets/journal/postcard-1.jpg`、69 `spikes/wechat-minigame/journal-assets/assets/journal/postcard-2.jpg`、70 `spikes/wechat-minigame/journal-assets/assets/journal/postcard-3.jpg`、71 `spikes/wechat-minigame/journal-assets/assets/journal/postcard-4.jpg`、72 `spikes/wechat-minigame/journal-assets/assets/journal/postcard-5.jpg`、73 `spikes/wechat-minigame/journal-assets/assets/journal/postcard-6.jpg`、74 `spikes/wechat-minigame/journal-assets/assets/journal/route-islands.png`、75 `spikes/wechat-minigame/journal-assets/assets/journal/route-ring.png`、76 `spikes/wechat-minigame/journal-assets/assets/journal/route-ui.png`、77 `spikes/wechat-minigame/journal-assets/assets/journal/settings-panel.png`、78 `spikes/wechat-minigame/journal-assets/assets/journal/settings-ui.png`、79 `spikes/wechat-minigame/journal-assets/assets/journal/washes.png`、80 `spikes/wechat-minigame/journey-assets/assets/fonts/OFL.txt`、81 `spikes/wechat-minigame/journey-assets/assets/fonts/packing-journal.ttf`、82 `spikes/wechat-minigame/journey-assets/assets/fonts/star-journal.ttf`、83 `spikes/wechat-minigame/journey-assets/assets/fonts/storybook-OFL.txt`、84 `spikes/wechat-minigame/journey-assets/assets/fonts/storybook-display.ttf`、85 `spikes/wechat-minigame/journey-assets/assets/journal/pk-leather-button.png`、86 `spikes/wechat-minigame/journey-assets/assets/journal/pk-paper-panel.png`、87 `spikes/wechat-minigame/journey-assets/assets/journal/pk-pocket-panel.png`、88 `spikes/wechat-minigame/runtime.js`、89 `spikes/wechat-minigame/tests/browser-harness.html` |
| `docs/review/gameplay/star-chart-puzzle/runtime/README.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 35 `spikes/wechat-jigsaw/browser-harness.html`、35 `spikes/wechat-jigsaw/preview/`、83 `spikes/wechat-jigsaw/regression-fixes.test.mjs`、119 `spikes/wechat-minigame/build.mjs`、120 `spikes/wechat-minigame/tests/`、121 `spikes/wechat-jigsaw/` |
| `docs/review/gameplay/star-letter-weaving/README.md` | **未提交 M** | 说明／链接，按目前或历史用途处理 | 62 `spikes/wechat-signal/runtime.test.mjs`、99 `spikes/wechat-signal/build.mjs`、99 `spikes/wechat-signal/preview/`、100 `spikes/wechat-signal/runtime.test.mjs`、101 `spikes/wechat-signal/board.test.mjs`、101 `spikes/wechat-signal/layout.test.mjs`、101 `spikes/wechat-signal/presentation.test.mjs`、101 `spikes/wechat-signal/resources.test.mjs`、102 `spikes/wechat-signal/`、104 `spikes/wechat-signal/capture.mjs` |
| `docs/review/gameplay/star-letter-weaving/game-design/product-review.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 53 `../../../../../spikes/wechat-signal/presentation.js`、81 `../../../../../spikes/wechat-signal/tutorial.js`、98 `spikes/wechat-signal/tutorial.js`、112 `../../../../../spikes/wechat-signal/runtime.js`、114 `../../../../../spikes/wechat-signal/tutorial.js`、153 `../../../../../spikes/wechat-signal/presentation.js`、155 `../../../../../spikes/wechat-signal/runtime.js`、219 `../../../../../spikes/wechat-signal/presentation.js`、254 `../../../../../spikes/wechat-signal/presentation.js`、255 `../../../../../spikes/wechat-signal/presentation.js`、348 `spikes/wechat-signal/presentation.js`、369 `../../../../../spikes/wechat-signal/presentation.js`、427 `spikes/wechat-signal/build.mjs`、428 `spikes/wechat-signal/runtime.test.mjs`、434 `../../../../../spikes/wechat-signal/runtime.test.mjs`、483 `spikes/wechat-signal/presentation.js`、484 `spikes/wechat-signal/runtime.js`、485 `spikes/wechat-signal/runtime.test.mjs`、486 `spikes/wechat-signal/tutorial.js`、494 `spikes/wechat-signal/build.mjs`、495 `spikes/wechat-signal/runtime.test.mjs`、509 `private/tmp/packabunchas-signal-review.sKwjYm/spikes/wechat-signal/save-ui-audit.test.mjs` |
| `docs/review/gameplay/star-letter-weaving/production-resources.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 36 `spikes/wechat-signal/build.mjs` |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 10 `spikes/wechat-signal/build.mjs`、10 `spikes/wechat-signal/preview/`、11 `spikes/wechat-signal/capture.mjs`、12 `spikes/wechat-signal/browser-harness.html`、17 `spikes/wechat-signal/compare-evidence.py`、44 `spikes/wechat-signal/build.mjs`、45 `spikes/wechat-signal/`、47 `spikes/wechat-signal/capture.mjs` |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/verification.json` | 跟踪 | 旧宿主路径配置或台账 | 2 `spikes/wechat-signal/preview` |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 12 `spikes/wechat-signal/build.mjs`、12 `spikes/wechat-signal/preview/`、13 `spikes/wechat-signal/browser-harness.html`、16 `spikes/wechat-signal/capture.mjs`、55 `spikes/wechat-signal/build.mjs`、56 `spikes/wechat-signal/`、58 `spikes/wechat-signal/capture.mjs` |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/verification.json` | 跟踪 | 旧宿主路径配置或台账 | 2 `spikes/wechat-signal/preview` |
| `docs/review/home/bridge-save/README.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 19 `../../../../spikes/working-dock-static/bridge-check.mjs`、19 `spikes/working-dock-static/bridge-check.mjs`、19 `spikes/working-dock-static/build.mjs` |
| `docs/review/home/chart-save/README.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 20 `../../../../spikes/working-dock-static/chart-check.mjs`、20 `spikes/working-dock-static/build.mjs`、20 `spikes/working-dock-static/chart-check.mjs` |
| `docs/review/home/client-motion/README.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 10 `spikes/wechat-minigame/build.mjs`、11 `spikes/working-dock-static/outdoor-check.mjs`、28 `../../../../spikes/working-dock-static/outdoor-check.mjs`、30 `../../../../spikes/working-dock-static/outdoor-check.mjs`、32 `../../../../spikes/working-dock-static/outdoor-view.js`、34 `../../../../spikes/working-dock-static/outdoor-check.mjs`、96 `spikes/working-dock-static/build.mjs`、97 `spikes/working-dock-static/preview`、102 `../../../../spikes/working-dock-static/motion-check.mjs`、105 `spikes/working-dock-static/motion-check.mjs` |
| `docs/review/home/convoy-save/README.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 21 `spikes/working-dock-static/build.mjs`、23 `../../../../spikes/working-dock-static/check.mjs`、23 `../../../../spikes/working-dock-static/convoy-check.mjs`、23 `spikes/working-dock-static/check.mjs`、23 `spikes/working-dock-static/journey.test.mjs`、25 `../../../../spikes/working-dock-static/journey.js` |
| `docs/review/home/godot/loading-home-art-review-checklist.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 80 `spikes/working-dock-static/` |
| `docs/review/home/godot/loading-home-art-review-response.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 38 `../../../../spikes/working-dock-static/outdoor-view.js`、49 `spikes/wechat-minigame/outdoor-assets/continue.png`、49 `spikes/working-dock-static/outdoor-build.mjs` |
| `docs/review/home/runtime/verification.json` | **未提交 ??** | 旧宿主路径配置或台账 | 52 `spikes/wechat-minigame/build.mjs`、53 `spikes/wechat-minigame/runtime.js`、54 `spikes/wechat-minigame/tests/browser-harness.html`、57 `spikes/wechat-minigame/dist/art-assets.js`、58 `spikes/wechat-minigame/dist/audio.js`、59 `spikes/wechat-minigame/dist/canvas-path.js`、60 `spikes/wechat-minigame/dist/controller.js`、61 `spikes/wechat-minigame/dist/core.js`、62 `spikes/wechat-minigame/dist/crew-family-data.js`、63 `spikes/wechat-minigame/dist/crew-family-materials.js`、64 `spikes/wechat-minigame/dist/crew-l-sample.js`、65 `spikes/wechat-minigame/dist/crew-surface.js`、66 `spikes/wechat-minigame/dist/image-resources.js`、67 `spikes/wechat-minigame/dist/journal-art.js`、68 `spikes/wechat-minigame/dist/journal-atmosphere.js`、69 `spikes/wechat-minigame/dist/journal-collections.js`、70 `spikes/wechat-minigame/dist/journal-home-view.js`、71 `spikes/wechat-minigame/dist/journal-home.js`、72 `spikes/wechat-minigame/dist/journal-navigation.js`、73 `spikes/wechat-minigame/dist/journal-ui.js`、74 `spikes/wechat-minigame/dist/levels.js`、75 `spikes/wechat-minigame/dist/linked-campaign-data.js`、76 `spikes/wechat-minigame/dist/linked-clutch.js`、77 `spikes/wechat-minigame/dist/linked-creature.js`、78 `spikes/wechat-minigame/dist/linked-dock.js`、79 `spikes/wechat-minigame/dist/linked-feel.js`、80 `spikes/wechat-minigame/dist/linked-guide.js`、81 `spikes/wechat-minigame/dist/linked-hint-ui.js`、82 `spikes/wechat-minigame/dist/linked-hint.js`、83 `spikes/wechat-minigame/dist/linked-materials.js`、84 `spikes/wechat-minigame/dist/linked-ui.js`、85 `spikes/wechat-minigame/dist/music.js`、86 `spikes/wechat-minigame/dist/packing-art.js`、87 `spikes/wechat-minigame/dist/packing-campaign.js`、88 `spikes/wechat-minigame/dist/packing-draw.js`、89 `spikes/wechat-minigame/dist/packing-guidance.js`、90 `spikes/wechat-minigame/dist/packing-plush.js`、91 `spikes/wechat-minigame/dist/packing-storage.js`、92 `spikes/wechat-minigame/dist/packing-view.js`、93 `spikes/wechat-minigame/dist/production-campaign.js`、94 `spikes/wechat-minigame/dist/relay-campaign-data.js`、95 `spikes/wechat-minigame/dist/render.js`、96 `spikes/wechat-minigame/dist/resource-loading.js`、97 `spikes/wechat-minigame/dist/sound.js`、98 `spikes/wechat-minigame/dist/storage.js`、99 `spikes/wechat-minigame/dist/transfer-campaign-data.js`、100 `spikes/wechat-minigame/game.json`、101 `spikes/wechat-minigame/journal-assets/assets/journal/album-paper.jpg`、102 `spikes/wechat-minigame/journal-assets/assets/journal/buddy-04.jpg`、103 `spikes/wechat-minigame/journal-assets/assets/journal/buddy-08.jpg`、104 `spikes/wechat-minigame/journal-assets/assets/journal/buddy-12.jpg`、105 `spikes/wechat-minigame/journal-assets/assets/journal/buddy-16.jpg`、106 `spikes/wechat-minigame/journal-assets/assets/journal/buddy-19.jpg`、107 `spikes/wechat-minigame/journal-assets/assets/journal/buddy-25.jpg`、108 `spikes/wechat-minigame/journal-assets/assets/journal/crumpled-paper.jpg`、109 `spikes/wechat-minigame/journal-assets/assets/journal/friends-ui.png`、110 `spikes/wechat-minigame/journal-assets/assets/journal/home-icons.png`、111 `spikes/wechat-minigame/journal-assets/assets/journal/home-ui.png`、112 `spikes/wechat-minigame/journal-assets/assets/journal/pk-cabin-single.png`、113 `spikes/wechat-minigame/journal-assets/assets/journal/pk-cabin-wide.png`、114 `spikes/wechat-minigame/journal-assets/assets/journal/pk-cloth.png`、115 `spikes/wechat-minigame/journal-assets/assets/journal/play-sky.jpg`、116 `spikes/wechat-minigame/journal-assets/assets/journal/postcard-1.jpg`、117 `spikes/wechat-minigame/journal-assets/assets/journal/postcard-2.jpg`、118 `spikes/wechat-minigame/journal-assets/assets/journal/postcard-3.jpg`、119 `spikes/wechat-minigame/journal-assets/assets/journal/postcard-4.jpg`、120 `spikes/wechat-minigame/journal-assets/assets/journal/postcard-5.jpg`、121 `spikes/wechat-minigame/journal-assets/assets/journal/postcard-6.jpg`、122 `spikes/wechat-minigame/journal-assets/assets/journal/route-islands.png`、123 `spikes/wechat-minigame/journal-assets/assets/journal/route-ring.png`、124 `spikes/wechat-minigame/journal-assets/assets/journal/route-ui.png`、125 `spikes/wechat-minigame/journal-assets/assets/journal/settings-panel.png`、126 `spikes/wechat-minigame/journal-assets/assets/journal/settings-ui.png`、127 `spikes/wechat-minigame/journal-assets/assets/journal/washes.png`、128 `spikes/wechat-minigame/journal-assets/game.js`、129 `spikes/wechat-minigame/journey-assets/assets/fonts/OFL.txt`、130 `spikes/wechat-minigame/journey-assets/assets/fonts/packing-journal.ttf`、131 `spikes/wechat-minigame/journey-assets/assets/fonts/star-journal.ttf`、132 `spikes/wechat-minigame/journey-assets/assets/fonts/storybook-OFL.txt`、133 `spikes/wechat-minigame/journey-assets/assets/fonts/storybook-display.ttf`、134 `spikes/wechat-minigame/journey-assets/assets/journal/pk-leather-button.png`、135 `spikes/wechat-minigame/journey-assets/assets/journal/pk-paper-panel.png`、136 `spikes/wechat-minigame/journey-assets/assets/journal/pk-pocket-panel.png`、137 `spikes/wechat-minigame/journey-assets/game.js`、138 `spikes/wechat-minigame/runtime.js`、139 `spikes/wechat-minigame/tests/browser-harness.html` |
| `docs/review/home/static-dock/README.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 15 `../../../../spikes/working-dock-static/build.mjs`、15 `spikes/working-dock-static/build.mjs`、16 `../../../../spikes/working-dock-static/check.mjs`、16 `spikes/working-dock-static/check.mjs` |
| `docs/review/loading-home-device-fit.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 7 `../../spikes/working-dock-static/arrival.js`、9 `../../spikes/wechat-minigame/tests/arrival.test.mjs`、15 `../../spikes/working-dock-static/motion-check.mjs`、15 `../../spikes/working-dock-static/view.js` |
| `docs/review/loading/legacy/runtime/README.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 13 `../../../../../spikes/working-dock-static/export-rest.mjs`、13 `../../../../../spikes/working-dock-static/view.js`、15 `../../../../../spikes/wechat-minigame/tests/arrival-record.mjs`、15 `spikes/working-dock-static/build.mjs`、17 `../../../../../spikes/wechat-minigame/game.js`、17 `../../../../../spikes/wechat-minigame/tests/arrival.test.mjs`、19 `../../../../../spikes/working-dock-static/motion-check.mjs`、27 `../../../../../spikes/wechat-minigame/tests/arrival.test.mjs`、35 `../../../../../spikes/wechat-minigame/tests/prepare-arrival-device.mjs`、35 `spikes/wechat-minigame/tests/prepare-arrival-device.mjs` |
| `docs/review/loading/runtime/README.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 20 `spikes/wechat-minigame/build.mjs`、21 `spikes/wechat-minigame/tests/arrival-outdoor-browser.mjs` |
| `docs/review/release-readiness.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 11 `spikes/wechat-minigame/`、28 `spikes/wechat-minigame/build.mjs`、29 `spikes/wechat-minigame/tests/`、34 `spikes/wechat-minigame/game.js`、35 `spikes/wechat-minigame/project.config.json` |
| `docs/review/route/packing/p4/build.json` | **未提交 ??** | 旧宿主路径配置或台账 | 14 `spikes/wechat-minigame/runtime.js`、15 `spikes/wechat-minigame/game.json`、16 `spikes/wechat-minigame/dist/packing-route.js`、17 `spikes/wechat-minigame/packing-route-assets/manifest.json` |
| `docs/review/route/packing/p5/report.json` | **未提交 ??** | 旧宿主路径配置或台账 | 3 `spikes/wechat-minigame/tests/browser-harness.html`、5160 `spikes/wechat-minigame/dist/controller.js`、5161 `spikes/wechat-minigame/dist/packing-route.js`、5162 `spikes/wechat-minigame/game.js`、5163 `spikes/wechat-minigame/dist/packing-route-spine.js`、5164 `spikes/wechat-minigame/dist/packing-route-spine-data.js` |
| `docs/review/settings/README.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 54 `../../../spikes/wechat-minigame/tests/navigation-touch.test.mjs`、70 `../../../spikes/wechat-minigame/tests/settings-record.mjs`、70 `../../../spikes/working-dock-static/settings-routes-check.mjs` |
| `docs/superpowers/plans/2026-11-12-star-letter-weaving-runtime.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 65 `spikes/wechat-signal/layout.js`、66 `spikes/wechat-signal/art.js`、67 `spikes/wechat-signal/board.js`、68 `spikes/wechat-signal/presentation.js`、69 `spikes/wechat-signal/build.mjs`、70 `spikes/wechat-signal/runtime.js`、71 `spikes/wechat-signal/runtime.test.mjs`、92 `spikes/wechat-signal/build.mjs`、92 `spikes/wechat-signal/runtime.test.mjs`、104 `spikes/wechat-signal/build.mjs`、104 `spikes/wechat-signal/runtime.test.mjs`、109 `spikes/wechat-signal/runtime.js`、110 `spikes/wechat-signal/tutorial.js`、111 `spikes/wechat-signal/presentation.js`、112 `spikes/wechat-signal/runtime.test.mjs`、140 `spikes/wechat-signal/build.mjs`、140 `spikes/wechat-signal/runtime.test.mjs`、148 `spikes/wechat-signal/runtime.test.mjs`、154 `spikes/wechat-signal/runtime.js`、155 `spikes/wechat-signal/presentation.js`、156 `spikes/wechat-signal/build.mjs`、157 `spikes/wechat-signal/runtime.test.mjs`、187 `spikes/wechat-signal/runtime.test.mjs`、203 `spikes/wechat-signal/runtime.test.mjs`、208 `spikes/wechat-signal/browser-harness.mjs`、209 `spikes/wechat-signal/capture.mjs`、219 `spikes/wechat-signal/build.mjs`、245 `spikes/wechat-signal/build.mjs`、246 `spikes/wechat-signal/runtime.test.mjs` |
| `docs/superpowers/plans/2026-11-13-star-letter-finish-components.md` | 跟踪 | 说明／链接，按目前或历史用途处理 | 7 `spikes/wechat-signal/finish-components.js`、16 `spikes/wechat-signal/build.mjs`、17 `spikes/wechat-signal/runtime.js`、18 `spikes/wechat-signal/browser-harness.html`、19 `spikes/wechat-signal/resources.test.mjs`、39 `spikes/wechat-signal/build.mjs`、39 `spikes/wechat-signal/resources.test.mjs`、65 `spikes/wechat-signal/build.mjs`、65 `spikes/wechat-signal/resources.test.mjs`、71 `spikes/wechat-signal/art.js`、72 `spikes/wechat-signal/board.js`、73 `spikes/wechat-signal/presentation.js`、74 `spikes/wechat-signal/board.test.mjs`、75 `spikes/wechat-signal/art.test.mjs`、92 `spikes/wechat-signal/art.test.mjs`、113 `spikes/wechat-signal/art.test.mjs`、113 `spikes/wechat-signal/board.test.mjs`、113 `spikes/wechat-signal/presentation.test.mjs`、119 `spikes/wechat-signal/art.js`、120 `spikes/wechat-signal/board.js`、121 `spikes/wechat-signal/presentation.js`、122 `spikes/wechat-signal/runtime.js`、123 `spikes/wechat-signal/presentation.test.mjs`、124 `spikes/wechat-signal/runtime-acceptance.test.mjs`、140 `spikes/wechat-signal/build.mjs`、140 `spikes/wechat-signal/presentation.test.mjs`、155 `spikes/wechat-signal/build.mjs`、155 `spikes/wechat-signal/presentation.test.mjs`、155 `spikes/wechat-signal/runtime-acceptance.test.mjs`、161 `spikes/wechat-signal/capture.mjs`、184 `spikes/wechat-signal/build.mjs`、184 `spikes/wechat-signal/capture.mjs`、208 `spikes/wechat-signal/`、208 `spikes/wechat-signal/build.mjs` |
| `docs/superpowers/plans/2026-11-14-bridge-workshop-integration.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 7 `spikes/wechat-bridge/session.js`、27 `spikes/wechat-bridge/session.js`、28 `spikes/wechat-bridge/session.test.mjs`、36 `spikes/wechat-bridge/session.test.mjs`、45 `spikes/wechat-bridge/layout.js`、46 `spikes/wechat-bridge/geometry.js`、47 `spikes/wechat-bridge/layout.test.mjs`、48 `spikes/wechat-bridge/geometry.test.mjs`、64 `spikes/wechat-bridge/build.mjs`、65 `spikes/wechat-bridge/game.js`、66 `spikes/wechat-bridge/art.js`、67 `spikes/wechat-bridge/presentation.js`、68 `spikes/wechat-bridge/browser-harness.html`、69 `spikes/wechat-bridge/resources.test.mjs`、70 `spikes/wechat-bridge/presentation.test.mjs`、75 `spikes/wechat-bridge/build.mjs`、75 `spikes/wechat-bridge/preview/`、87 `spikes/wechat-bridge/runtime.js`、88 `spikes/wechat-bridge/runtime.test.mjs`、104 `spikes/wechat-bridge/touch-regression.mjs`、110 `spikes/wechat-bridge/`、110 `spikes/wechat-bridge/touch-regression.mjs`、115 `spikes/wechat-bridge/capture.mjs`、116 `spikes/wechat-bridge/compare-evidence.py` |
| `docs/superpowers/plans/2026-11-15-star-chart-puzzle-runtime.md` | **未提交 ??** | 说明／链接，按目前或历史用途处理 | 7 `spikes/wechat-jigsaw/`、64 `spikes/wechat-jigsaw/build.mjs`、65 `spikes/wechat-jigsaw/game.js`、67 `spikes/wechat-jigsaw/resources.test.mjs`、71 `spikes/wechat-jigsaw/build.mjs`、71 `spikes/wechat-jigsaw/preview/`、77 `spikes/wechat-jigsaw/build.mjs`、82 `spikes/wechat-jigsaw/runtime.js`、83 `spikes/wechat-jigsaw/browser-harness.html`、84 `spikes/wechat-jigsaw/runtime.test.mjs`、95 `spikes/wechat-jigsaw/`、100 `spikes/wechat-jigsaw/touch-regression.mjs`、113 `spikes/wechat-jigsaw/capture.mjs`、114 `spikes/wechat-jigsaw/compare-evidence.py` |
| `godot/README.md` | **未提交 ??** | 保留源及更新历史链接 | 64 `spikes/wechat-minigame/` |
| `godot/tools/sync_assets.mjs` | **未提交 ??** | 保留源及更新历史链接 | 341 `spikes/working-dock-static/outdoor-build.mjs.` |
| `progress.md` | **未提交 M** | 说明／链接，按目前或历史用途处理 | 11 `spikes/wechat-minigame/build.mjs`、13 `spikes/wechat-minigame/tests/` |

</details>

<details>
<summary>档 2／3 · 剩余入口／文档／清单中的精确引用</summary>

| 引用源 | Git | 引用路径与行号 |
| --- | --- | --- |
| `.gitignore` | **未提交 M** | `demo/validation`（9） |
| `AGENTS.md` | **未提交 M** | `assets/art/reference`（75）、`demo/tests`（7）、`docs/game-design`（67,75,77）、`docs/review/gameplay`（79）、`docs/review/gameplay/packing/runtime`（53,71）、`docs/review/home/client-motion`（53） |
| `Readme.md` | **未提交 M** | `demo/tests`（26） |
| `art/README.md` | **未提交 ??** | `demo/assets`（27）、`docs/game-design`（25）、`docs/review`（25） |
| `art/backgrounds/route/packing/SOURCE.md` | **未提交 ??** | `docs/review/route/packing/scene-three-tiles.png`（9）、`docs/review/route/packing/tile-empty-berth-proof.png`（9）、`docs/review/route/packing/tile-independent-layers.png`（9）、`docs/review/route/packing/tile-retained-rack.png`（9）、`docs/review/route/packing/tile-retained-tools.png`（9） |
| `art/backgrounds/route/packing/ledger-patch.json` | **未提交 ??** | `docs/review/route/packing/tile-retained-rack.png`（92）、`docs/review/route/packing/tile-retained-tools.png`（106） |
| `art/concepts/route/packing/source.md` | **未提交 ??** | `docs/review/home/client-motion/warm-dock-final.webp`（3） |
| `art/style-guide.md` | **未提交 ??** | `docs/review/home/client-motion/warm-dock-final.webp`（5） |
| `art/ui/route/starport/source.md` | **未提交 ??** | `docs/review/loading/runtime/states-320x568.webp`（5） |
| `assets/art/build-linked-native.mjs` | 跟踪 | `demo/assets`（21） |
| `assets/art/build-packing.mjs` | 跟踪 | `docs/game-design/route`（41） |
| `assets/art/journal-source/play/star-chart-puzzle/art-production-prompt.md` | 跟踪 | `docs/game-design/gameplay/star-chart-puzzle/planning`（13）、`docs/review/gameplay/star-chart-puzzle`（119）、`docs/review/gameplay/star-chart-puzzle/design-atlas`（15） |
| `assets/art/journal-source/play/star-chart-puzzle/sync-design.mjs` | 跟踪 | `docs/game-design/gameplay/star-chart-puzzle`（10） |
| `assets/art/journal-source/settings/prompts.json` | **未提交 M** | `docs/review/loading/legacy/ui-art/brass-compass-states-320.png`（116） |
| `assets/art/reference/README.md` | **未提交 M** | `assets/art/reference/concepts`（29） |
| `assets/art/reference/gameplay-state-atlas/README.md` | 跟踪 | `docs/game-design/gameplay`（3） |
| `assets/art/reference/route-packing-departure/manifest.json` | **未提交 ??** | `docs/review/loading/legacy/ui-art/brass-compass-to-lobby-320.png`（11,168） |
| `assets/art/resource-budget.mjs` | **未提交 M** | `demo/assets`（18） |
| `demo/README.md` | 跟踪 | `demo/assets`（24）、`demo/tests`（20,22） |
| `demo/assets/packing/manifest.json` | 跟踪 | `docs/game-design/route`（2720） |
| `demo/main.js` | **未提交 M** | `assets/audio`（25） |
| `demo/package.json` | 跟踪 | `demo/tests`（7） |
| `demo/tests/current-guide-browser.mjs` | 跟踪 | `docs/game-design`（20） |
| `demo/tests/current-guide-page.mjs` | **未提交 M** | `docs/game-design`（22） |
| `demo/tests/current-guide-paths.test.js` | **未提交 M** | `demo/tests`（228）、`docs/game-design`（7）、`docs/review/gameplay`（167）、`docs/review/gameplay/star-chart-puzzle/design-atlas`（189,191） |
| `demo/tests/current-guide-sheets.mjs` | **未提交 M** | `docs/game-design`（10） |
| `demo/tests/current-guide-systems.mjs` | **未提交 M** | `docs/game-design`（17）、`docs/review/gameplay/packing/runtime`（6） |
| `demo/tests/gameplay-design-atlas.mjs` | 跟踪 | `docs/game-design/gameplay`（34,35） |
| `demo/tests/home-design-atlas.mjs` | **未提交 M** | `docs/review/home/design-atlas`（11） |
| `demo/tests/home-lobby-browser.mjs` | **未提交 M** | `docs/review/home/runtime`（3） |
| `demo/tests/packing-route-motion-browser.mjs` | **未提交 ??** | `docs/review/route/packing/p5`（16） |
| `demo/tests/packing-runtime-browser.mjs` | **未提交 M** | `docs/review/gameplay/packing/runtime`（19） |
| `demo/tests/phase-one-package.test.js` | 跟踪 | `demo/tests`（205） |
| `demo/tests/star-chart-design-files.mjs` | 跟踪 | `docs/game-design/gameplay/star-chart-puzzle`（7）、`docs/review/gameplay/star-chart-puzzle/design-atlas`（9） |
| `demo/tests/star-chart-planning-files.test.mjs` | 跟踪 | `docs/game-design/gameplay/star-chart-puzzle/planning`（9）、`docs/review`（83） |
| `demo/tests/starport-convoy-package.test.js` | 跟踪 | `demo/validation/starport-convoy-web`（9） |
| `demo/tools/build-starport-convoy.mjs` | 跟踪 | `demo/validation`（17） |
| `demo/tools/packing-route-recompose/README.md` | **未提交 ??** | `docs/review/route/packing`（13） |
| `demo/tools/packing-route-recompose/capture.mjs` | **未提交 ??** | `docs/review/route/packing`（11） |
| `demo/tools/settings-art-review/settings-context.html` | **未提交 ??** | `docs/review/gameplay/packing/runtime/320-restart.png`（58）、`docs/review/home/client-motion/production-small.webp`（48）、`docs/review/home/convoy-save/small-screen.webp`（68,70） |
| `demo/tools/settings-art-review/skin.js` | **未提交 ??** | `docs/review/home/static-dock/390-states.webp`（34） |
| `demo/tools/star-chart-puzzle-planning/README.md` | 跟踪 | `docs/game-design/gameplay/star-chart-puzzle/planning`（16） |
| `demo/tools/star-chart-puzzle-planning/render.py` | 跟踪 | `docs/game-design/gameplay/star-chart-puzzle/planning`（763）、`docs/review`（772） |
| `demo/validation/starport-convoy-web/DEPLOY.txt` | 忽略／本地 | `demo/validation/starport-convoy-web/index.html`（3,6） |
| `demo/validation/starport-convoy-web/art.js` | 忽略／本地 | `demo/validation/starport-convoy-web/assets/cabin-complete.webp`（24）、`demo/validation/starport-convoy-web/assets/cargo-crate.webp`（39）、`demo/validation/starport-convoy-web/assets/friends-ui.webp`（14）、`demo/validation/starport-convoy-web/assets/home-ui.webp`（9）、`demo/validation/starport-convoy-web/assets/play-single.webp`（4）、`demo/validation/starport-convoy-web/assets/settings-panel.webp`（19）、`demo/validation/starport-convoy-web/assets/washes.webp`（29） |
| `demo/validation/starport-convoy-web/assets/runtime-art-manifest.json` | 忽略／本地 | `demo/validation/starport-convoy-web/assets/cabin-complete.webp`（127）、`demo/validation/starport-convoy-web/assets/cargo-crate.webp`（179）、`demo/validation/starport-convoy-web/assets/friends-ui.webp`（108）、`demo/validation/starport-convoy-web/assets/home-ui.webp`（60）、`demo/validation/starport-convoy-web/assets/play-single.webp`（7）、`demo/validation/starport-convoy-web/assets/settings-panel.webp`（117）、`demo/validation/starport-convoy-web/assets/washes.webp`（146） |
| `demo/validation/starport-convoy-web/release-manifest.json` | 忽略／本地 | `demo/validation/starport-convoy-web/LICENSE`（112）、`demo/validation/starport-convoy-web/assets/cabin-complete.webp`（22）、`demo/validation/starport-convoy-web/assets/cargo-crate.webp`（27）、`demo/validation/starport-convoy-web/assets/friends-ui.webp`（42）、`demo/validation/starport-convoy-web/assets/home-ui.webp`（47）、`demo/validation/starport-convoy-web/assets/play-single.webp`（57）、`demo/validation/starport-convoy-web/assets/settings-panel.webp`（72）、`demo/validation/starport-convoy-web/assets/washes.webp`（82）、`demo/validation/starport-convoy-web/index.html`（102） |
| `docs/art-direction/README.md` | **未提交 M** | `assets/art`（102）、`assets/art/reference`（102）、`demo/assets`（102）、`docs/game-design`（48,102） |
| `docs/art-direction/ui-art-workflow.md` | **未提交 M** | `assets/art`（73）、`docs/game-design`（15,73） |
| `docs/dev/gameplay/star-chart-puzzle/README.md` | **未提交 M** | `docs/game-design/gameplay/star-chart-puzzle/planning`（27） |
| `docs/dev/route/packing/packing-asset-ledger.json` | **未提交 ??** | `docs/review/route/packing/tile-retained-rack.png`（233）、`docs/review/route/packing/tile-retained-tools.png`（260） |
| `docs/dev/route/packing/packing-p1-p2-delivery.md` | **未提交 ??** | `docs/review/route/packing/packing-320x568-compare.png`（47）、`docs/review/route/packing/packing-390x844-compare.png`（47）、`docs/review/route/packing/tile-independent-layers.png`（19）、`docs/review/route/packing/tile-retained-rack.png`（19）、`docs/review/route/packing/tile-retained-tools.png`（19） |
| `docs/game-design/README.md` | **未提交 M** | `assets/art`（51）、`docs/game-design/systems/album`（41）、`docs/game-design/systems/friends`（40）、`docs/game-design/systems/loading`（43）、`docs/game-design/systems/travel`（44） |
| `docs/game-design/gameplay/bridge-workshop/ui-art/approved/README.md` | 跟踪 | `docs/game-design/gameplay/bridge-workshop/ui-art/approved/session/07-resume-320x568-2x.png`（50）、`docs/game-design/gameplay/bridge-workshop/ui-art/approved/session/07-resume-390x844-2x.png`（50） |
| `docs/game-design/gameplay/bridge-workshop/ui-art/approved/manifest.json` | 跟踪 | `docs/game-design/gameplay/bridge-workshop/ui-art/approved/session/07-resume-320x568-2x.png`（639）、`docs/game-design/gameplay/bridge-workshop/ui-art/approved/session/07-resume-390x844-2x.png`（652） |
| `docs/game-design/gameplay/bridge-workshop/ui-art/godot-art-direction.md` | **未提交 ??** | `docs/review/gameplay/bridge-workshop/runtime/b04-00-opening-390x844.png`（32）、`docs/review/gameplay/bridge-workshop/runtime/b04-08-receipt-390x844.png`（32） |
| `docs/game-design/gameplay/development-slice.md` | 跟踪 | `demo/tests`（37） |
| `docs/game-design/gameplay/packing/README.md` | **未提交 M** | `docs/game-design/gameplay/packing/planning`（36）、`docs/review/gameplay/packing/runtime`（41）、`docs/review/gameplay/packing/runtime/320-p01-pending.png`（21）、`docs/review/gameplay/packing/runtime/320-p01-resuming.png`（21）、`docs/review/gameplay/packing/runtime/320-p01-switch-confirm.png`（22）、`docs/review/gameplay/packing/runtime/320-p01-switch-failed.png`（22）、`docs/review/gameplay/packing/runtime/320-p39-before-release.png`（20） |
| `docs/game-design/gameplay/packing/planning/board-states/board-states.md` | **未提交 M** | `docs/review/gameplay/packing/runtime/complex-board-baseline.jpg`（133） |
| `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/README.md` | 跟踪 | `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/navigation/j04-reference-03-320x568.png`（9）、`docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-05-320x568.png`（49）、`docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-05-390x844.png`（49）、`docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-06-320x568.png`（50）、`docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-06-390x844.png`（50） |
| `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/manifest.json` | 跟踪 | `docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/navigation/j04-reference-03-320x568.png`（24）、`docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-05-320x568.png`（297）、`docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-05-390x844.png`（304）、`docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-06-320x568.png`（311）、`docs/game-design/gameplay/star-chart-puzzle/ui-art/approved/session-and-completion/frames/menu-replay-06-390x844.png`（318） |
| `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/README.md` | **未提交 ??** | `docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-arrivals.png`（53）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-board-geometry.png`（20）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-changed-390.png`（47）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-collision-320.png`（34）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-collision-390.png`（34）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-edit-320.png`（9）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-edit-390.png`（47）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-edit-history.png`（45）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-failures.png`（32）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-first-390.png`（55）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-history-390.png`（47）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-master-frame-comparison.png`（7）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-order-390.png`（34）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-paused-320.png`（9,26）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-paused-390.png`（9,26）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-playback.png`（24）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-running-320.png`（26）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-running-390.png`（26）、`docs/game-design/gameplay/starport-convoy/ui-art/c02-preview/c02-stepped-390.png`（26） |
| `docs/game-design/gameplay/starport-convoy/ui-art/c24-preview/README.md` | **未提交 ??** | `docs/game-design/gameplay/starport-convoy/ui-art/c24-preview/c24-opening-320.png`（5）、`docs/game-design/gameplay/starport-convoy/ui-art/c24-preview/c24-opening-comparison.png`（3）、`docs/game-design/gameplay/starport-convoy/ui-art/c24-preview/c24-track-states.png`（7） |
| `docs/game-design/product/project-brief.md` | 跟踪 | `docs/game-design`（92） |
| `docs/game-design/product/wechat-launch-roadmap.md` | **未提交 ??** | `assets/art`（13,24,156,168）、`assets/art/reference`（160）、`docs/game-design`（160）、`docs/review`（160） |
| `docs/game-design/research/proposals/ubongo-integration/design.js` | 跟踪 | `docs/game-design/route`（9,79） |
| `docs/game-design/shared/README.md` | **未提交 M** | `docs/game-design`（10）、`docs/review/home/runtime`（63） |
| `docs/game-design/shared/core-ui-index.md` | **未提交 M** | `docs/game-design/systems/loading/screenshots/390-loading-failed.png`（27）、`docs/game-design/systems/loading/screenshots/390-loading.png`（26） |
| `docs/game-design/shared/gameplay-ui-master/README.md` | **未提交 M** | `docs/game-design/shared/gameplay-ui-master/jigsaw-preview.png`（9,13） |
| `docs/game-design/shared/gameplay-ui-master/manifest.json` | 跟踪 | `docs/game-design/shared/gameplay-ui-master/jigsaw-preview.png`（57,120） |
| `docs/game-design/shared/material-review.html` | **未提交 M** | `docs/review/gameplay/packing/runtime/320-basic.png`（1）、`docs/review/gameplay/packing/runtime/390-basic.png`（1）、`docs/review/home/runtime/320-progress.png`（1）、`docs/review/home/runtime/390-progress.png`（1） |
| `docs/game-design/shared/systems.md` | **未提交 M** | `docs/game-design/systems/loading/screenshots/390-loading-failed.png`（12）、`docs/game-design/systems/loading/screenshots/390-loading.png`（11）、`docs/review/home/runtime/390-protected.png`（112） |
| `docs/game-design/systems/album/README.md` | 跟踪 | `docs/game-design/systems/album/cover.png`（8） |
| `docs/game-design/systems/album/index.html` | 跟踪 | `docs/game-design/systems/album/cover.png`（1） |
| `docs/game-design/systems/friends/README.md` | 跟踪 | `docs/game-design/systems/friends/cover.png`（8） |
| `docs/game-design/systems/friends/index.html` | 跟踪 | `docs/game-design/systems/friends/cover.png`（1） |
| `docs/game-design/systems/loading/README.md` | **未提交 M** | `docs/game-design/systems/loading/cover.png`（10） |
| `docs/game-design/systems/loading/cover.json` | 跟踪 | `docs/game-design/systems/loading/screenshots/390-loading.png`（2） |
| `docs/game-design/systems/loading/index.html` | 跟踪 | `docs/game-design/systems/loading/cover.png`（1）、`docs/game-design/systems/loading/screenshots/390-loading-failed.png`（1）、`docs/game-design/systems/loading/screenshots/390-loading.png`（1） |
| `docs/game-design/systems/settings/README.md` | **未提交 M** | `docs/game-design/systems/settings/cover.png`（10） |
| `docs/game-design/systems/settings/cover.json` | 跟踪 | `docs/game-design/systems/settings/screenshots/390-settings-play.png`（2） |
| `docs/game-design/systems/settings/index.html` | **未提交 M** | `docs/game-design/systems/settings/cover.png`（1）、`docs/game-design/systems/settings/screenshots/320-rules.png`（1）、`docs/game-design/systems/settings/screenshots/320-settings-home.png`（1）、`docs/game-design/systems/settings/screenshots/320-settings-route.png`（1）、`docs/game-design/systems/settings/screenshots/390-restart.png`（1）、`docs/game-design/systems/settings/screenshots/390-rules.png`（1）、`docs/game-design/systems/settings/screenshots/390-settings-home.png`（1）、`docs/game-design/systems/settings/screenshots/390-settings-play.png`（1）、`docs/game-design/systems/settings/screenshots/390-settings-route.png`（1） |
| `docs/game-design/systems/travel/README.md` | 跟踪 | `docs/game-design/systems/travel/cover.png`（8） |
| `docs/game-design/systems/travel/index.html` | 跟踪 | `docs/game-design/systems/travel/cover.png`（1） |
| `docs/maintenance/cleanup-audit.json` | 跟踪 | `assets/art/reference/.DS_Store`（330）、`docs/.DS_Store`（324）、`docs/game-design`（935,941,947,953,959,965）、`docs/game-design/.DS_Store`（336） |
| `docs/maintenance/cleanup-audit.md` | 跟踪 | `assets/art/reference/.DS_Store`（88）、`docs/.DS_Store`（87）、`docs/game-design`（188,189,190,191,192,193）、`docs/game-design/.DS_Store`（89） |
| `docs/review/frontend-audit-2026-10-29.md` | 跟踪 | `demo/tests`（72,138）、`docs/game-design`（147） |
| `docs/review/gameplay/bridge-workshop/godot/README.md` | **未提交 ??** | `docs/review/gameplay/bridge-workshop/godot/motion/320-b01.mp4`（89）、`docs/review/gameplay/bridge-workshop/godot/motion/320-b04.mp4`（91）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-burst-sweep.png`（101）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-first-teaching.png`（64）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-hint-1.png`（76）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-hint-2.png`（76）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-hint-3.png`（76）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-1.png`（89）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-2.png`（89）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-3.png`（89）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-4.png`（89）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-5.png`（89）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-key-6.png`（89）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-rules-1.png`（78）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-rules-2.png`（78）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-rules-3.png`（78）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-settings.png`（77）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b01-stamp-start.png`（102）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-burst-sweep.png`（103）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-000-detail.png`（75）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-000.png`（74）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-090-detail.png`（75）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-090.png`（74）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-180-detail.png`（75）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-180.png`（74）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-270-detail.png`（75）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-conflict-270.png`（74）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-deselected.png`（70）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-drop-upper.png`（66）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-1.png`（91）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-2.png`（91）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-3.png`（91）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-4.png`（91）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-5.png`（91）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-key-6.png`（91）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-loaded-full.png`（67）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-lower-insets.png`（73）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-rotate.png`（68）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-stamp-start.png`（104）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-straighten.png`（69）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-b04-upper-route.png`（72）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-failure-01.45.png`（81）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-failure-01.70.png`（81）、`docs/review/gameplay/bridge-workshop/godot/screenshots/320-goal-detail.png`（80）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-burst-sweep.png`（101）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-first-teaching.png`（64）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-hint-1.png`（76）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-hint-2.png`（76）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-hint-3.png`（76）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-1.png`（90）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-2.png`（90）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-3.png`（90）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-4.png`（90）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-5.png`（90）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-key-6.png`（90）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-rules-1.png`（78）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-rules-2.png`（78）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-rules-3.png`（78）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-settings.png`（77）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b01-stamp-start.png`（102）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-burst-sweep.png`（103）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-000-detail.png`（75）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-000.png`（74）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-090-detail.png`（75）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-090.png`（74）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-180-detail.png`（75）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-180.png`（74）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-270-detail.png`（75）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-conflict-270.png`（74）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-deselected.png`（70）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-drop-upper.png`（66）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-1.png`（92）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-2.png`（92）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-3.png`（92）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-4.png`（92）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-5.png`（92）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-key-6.png`（92）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-loaded-full.png`（67）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-lower-insets.png`（73）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-rotate.png`（68）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-stamp-start.png`（104）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-straighten.png`（69）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-b04-upper-route.png`（72）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-failure-01.45.png`（81）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-failure-01.70.png`（81）、`docs/review/gameplay/bridge-workshop/godot/screenshots/390-goal-detail.png`（80） |
| `docs/review/gameplay/bridge-workshop/runtime/README.md` | 跟踪 | `docs/review/gameplay/bridge-workshop/runtime/b01-01-read-320x568.png`（41）、`docs/review/gameplay/bridge-workshop/runtime/b01-01-read-390x844.png`（41）、`docs/review/gameplay/bridge-workshop/runtime/b01-03-straighten-320x568.png`（42）、`docs/review/gameplay/bridge-workshop/runtime/b01-03-straighten-390x844.png`（42）、`docs/review/gameplay/bridge-workshop/runtime/b01-04-blocked-320x568.png`（43）、`docs/review/gameplay/bridge-workshop/runtime/b01-04-blocked-390x844.png`（43）、`docs/review/gameplay/bridge-workshop/runtime/b01-hint-03-step-320x568.png`（44）、`docs/review/gameplay/bridge-workshop/runtime/b01-hint-03-step-390x844.png`（44）、`docs/review/gameplay/bridge-workshop/runtime/b04-00-opening-320x568.png`（13）、`docs/review/gameplay/bridge-workshop/runtime/b04-00-opening-390x844.png`（13）、`docs/review/gameplay/bridge-workshop/runtime/b04-02-lower-320x568.png`（14）、`docs/review/gameplay/bridge-workshop/runtime/b04-02-lower-390x844.png`（14）、`docs/review/gameplay/bridge-workshop/runtime/b04-05-two-routes-320x568.png`（25）、`docs/review/gameplay/bridge-workshop/runtime/b04-05-two-routes-390x844.png`（25）、`docs/review/gameplay/bridge-workshop/runtime/b04-06-legal-320x568.png`（22）、`docs/review/gameplay/bridge-workshop/runtime/b04-06-legal-390x844.png`（22）、`docs/review/gameplay/bridge-workshop/runtime/b04-08-receipt-320x568.png`（26）、`docs/review/gameplay/bridge-workshop/runtime/b04-08-receipt-390x844.png`（26）、`docs/review/gameplay/bridge-workshop/runtime/b04-held-feedback-320x568.png`（21）、`docs/review/gameplay/bridge-workshop/runtime/b04-held-feedback-390x844.png`（21）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-0deg-320x568.png`（32）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-0deg-390x844.png`（32）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-180deg-320x568.png`（34）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-180deg-390x844.png`（34）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-270deg-320x568.png`（35）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-270deg-390x844.png`（35）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-90deg-320x568.png`（33）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-90deg-390x844.png`（33）、`docs/review/gameplay/bridge-workshop/runtime/comparison-b04-invalid-0deg-320x568.png`（7）、`docs/review/gameplay/bridge-workshop/runtime/comparison-b04-invalid-0deg-390x844.png`（7）、`docs/review/gameplay/bridge-workshop/runtime/layer-up-selected-320x568.png`（15）、`docs/review/gameplay/bridge-workshop/runtime/layer-up-selected-390x844.png`（15）、`docs/review/gameplay/bridge-workshop/runtime/session-01-menu-320x568.png`（50）、`docs/review/gameplay/bridge-workshop/runtime/session-01-menu-390x844.png`（50）、`docs/review/gameplay/bridge-workshop/runtime/session-05-replay-320x568.png`（51）、`docs/review/gameplay/bridge-workshop/runtime/session-05-replay-390x844.png`（51）、`docs/review/gameplay/bridge-workshop/runtime/session-06-undo-320x568.png`（52）、`docs/review/gameplay/bridge-workshop/runtime/session-06-undo-390x844.png`（52）、`docs/review/gameplay/bridge-workshop/runtime/session-07-resume-320x568.png`（53）、`docs/review/gameplay/bridge-workshop/runtime/session-07-resume-390x844.png`（53）、`docs/review/gameplay/bridge-workshop/runtime/trial-lower-lower-2of3-320x568.png`（24）、`docs/review/gameplay/bridge-workshop/runtime/trial-lower-lower-2of3-390x844.png`（24）、`docs/review/gameplay/bridge-workshop/runtime/trial-lower-upper-2of3-320x568.png`（23）、`docs/review/gameplay/bridge-workshop/runtime/trial-lower-upper-2of3-390x844.png`（23） |
| `docs/review/gameplay/bridge-workshop/runtime/verification.json` | 跟踪 | `docs/review/gameplay/bridge-workshop/runtime/b01-01-read-320x568.png`（620）、`docs/review/gameplay/bridge-workshop/runtime/b01-01-read-390x844.png`（632）、`docs/review/gameplay/bridge-workshop/runtime/b01-03-straighten-320x568.png`（644）、`docs/review/gameplay/bridge-workshop/runtime/b01-03-straighten-390x844.png`（658）、`docs/review/gameplay/bridge-workshop/runtime/b01-04-blocked-320x568.png`（672）、`docs/review/gameplay/bridge-workshop/runtime/b01-04-blocked-390x844.png`（691）、`docs/review/gameplay/bridge-workshop/runtime/b01-hint-03-step-320x568.png`（710）、`docs/review/gameplay/bridge-workshop/runtime/b01-hint-03-step-390x844.png`（729）、`docs/review/gameplay/bridge-workshop/runtime/b04-00-opening-320x568.png`（22）、`docs/review/gameplay/bridge-workshop/runtime/b04-00-opening-390x844.png`（34）、`docs/review/gameplay/bridge-workshop/runtime/b04-02-lower-320x568.png`（46）、`docs/review/gameplay/bridge-workshop/runtime/b04-02-lower-390x844.png`（69）、`docs/review/gameplay/bridge-workshop/runtime/b04-05-two-routes-320x568.png`（322）、`docs/review/gameplay/bridge-workshop/runtime/b04-05-two-routes-390x844.png`（353）、`docs/review/gameplay/bridge-workshop/runtime/b04-06-legal-320x568.png`（174）、`docs/review/gameplay/bridge-workshop/runtime/b04-06-legal-390x844.png`（207）、`docs/review/gameplay/bridge-workshop/runtime/b04-08-receipt-320x568.png`（384）、`docs/review/gameplay/bridge-workshop/runtime/b04-08-receipt-390x844.png`（422）、`docs/review/gameplay/bridge-workshop/runtime/b04-held-feedback-320x568.png`（122）、`docs/review/gameplay/bridge-workshop/runtime/b04-held-feedback-390x844.png`（148）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-0deg-320x568.png`（460）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-0deg-390x844.png`（477）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-180deg-320x568.png`（532）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-180deg-390x844.png`（553）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-270deg-320x568.png`（574）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-270deg-390x844.png`（597）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-90deg-320x568.png`（494）、`docs/review/gameplay/bridge-workshop/runtime/b04-invalid-90deg-390x844.png`（513）、`docs/review/gameplay/bridge-workshop/runtime/comparison-b04-invalid-0deg-320x568.png`（14）、`docs/review/gameplay/bridge-workshop/runtime/comparison-b04-invalid-0deg-390x844.png`（18）、`docs/review/gameplay/bridge-workshop/runtime/layer-up-selected-320x568.png`（92）、`docs/review/gameplay/bridge-workshop/runtime/layer-up-selected-390x844.png`（107）、`docs/review/gameplay/bridge-workshop/runtime/session-01-menu-320x568.png`（748）、`docs/review/gameplay/bridge-workshop/runtime/session-01-menu-390x844.png`（765）、`docs/review/gameplay/bridge-workshop/runtime/session-05-replay-320x568.png`（782）、`docs/review/gameplay/bridge-workshop/runtime/session-05-replay-390x844.png`（809）、`docs/review/gameplay/bridge-workshop/runtime/session-06-undo-320x568.png`（836）、`docs/review/gameplay/bridge-workshop/runtime/session-06-undo-390x844.png`（865）、`docs/review/gameplay/bridge-workshop/runtime/session-07-resume-320x568.png`（894）、`docs/review/gameplay/bridge-workshop/runtime/session-07-resume-390x844.png`（924）、`docs/review/gameplay/bridge-workshop/runtime/trial-lower-lower-2of3-320x568.png`（280）、`docs/review/gameplay/bridge-workshop/runtime/trial-lower-lower-2of3-390x844.png`（301）、`docs/review/gameplay/bridge-workshop/runtime/trial-lower-upper-2of3-320x568.png`（240）、`docs/review/gameplay/bridge-workshop/runtime/trial-lower-upper-2of3-390x844.png`（260） |
| `docs/review/gameplay/packing/README.md` | 跟踪 | `docs/game-design/gameplay/packing`（22） |
| `docs/review/gameplay/packing/art-response.md` | 跟踪 | `docs/game-design/gameplay/packing`（31） |
| `docs/review/gameplay/packing/development-handoff.md` | **未提交 M** | `demo/tests`（138）、`docs/review/gameplay/packing/runtime`（155）、`docs/review/gameplay/packing/runtime/320-p01-cold-home.png`（75）、`docs/review/gameplay/packing/runtime/320-p01-pending.png`（75）、`docs/review/gameplay/packing/runtime/320-p01-resuming.png`（75）、`docs/review/gameplay/packing/runtime/320-p01-switch-confirm.png`（76）、`docs/review/gameplay/packing/runtime/320-p01-switch-failed.png`（76）、`docs/review/gameplay/packing/runtime/320-p02-after-switch.png`（76）、`docs/review/gameplay/packing/runtime/320-p39-before-release.png`（74）、`docs/review/gameplay/packing/runtime/320-p39-blocked.png`（74）、`docs/review/gameplay/packing/runtime/390-p01-pending.png`（75）、`docs/review/gameplay/packing/runtime/390-p01-switch-confirm.png`（76）、`docs/review/gameplay/packing/runtime/390-p39-before-release.png`（74） |
| `docs/review/gameplay/packing/game-design/README.md` | 跟踪 | `demo/tests`（31）、`docs/game-design/gameplay/packing`（7） |
| `docs/review/gameplay/packing/game-design/product-design-review.md` | **未提交 M** | `docs/game-design/gameplay/packing`（686） |
| `docs/review/gameplay/packing/godot-ui-art-review-checklist.md` | **未提交 ??** | `assets/art`（22,69,106）、`assets/art/reference`（182） |
| `docs/review/gameplay/packing/godot-ui-art-review-response.md` | **未提交 ??** | `assets/art`（126） |
| `docs/review/gameplay/packing/hint-verification.json` | 跟踪 | `demo/tests`（13） |
| `docs/review/gameplay/packing/runtime/bc-verification.json` | 跟踪 | `docs/review/gameplay/packing/runtime/320-p01-cold-home.png`（66）、`docs/review/gameplay/packing/runtime/320-p01-pending.png`（65）、`docs/review/gameplay/packing/runtime/320-p01-resuming.png`（67）、`docs/review/gameplay/packing/runtime/320-p01-switch-confirm.png`（69）、`docs/review/gameplay/packing/runtime/320-p01-switch-failed.png`（70）、`docs/review/gameplay/packing/runtime/320-p02-after-switch.png`（71）、`docs/review/gameplay/packing/runtime/320-p39-before-release.png`（62）、`docs/review/gameplay/packing/runtime/320-p39-blocked.png`（63）、`docs/review/gameplay/packing/runtime/390-p01-pending.png`（68）、`docs/review/gameplay/packing/runtime/390-p01-switch-confirm.png`（72）、`docs/review/gameplay/packing/runtime/390-p39-before-release.png`（64） |
| `docs/review/gameplay/packing/runtime/complex-board-baseline.json` | 跟踪 | `docs/review/gameplay/packing/runtime/complex-board-baseline.jpg`（84） |
| `docs/review/gameplay/packing/runtime/index.html` | 跟踪 | `docs/review/gameplay/packing/runtime/320-asymmetric-expanded.png`（1）、`docs/review/gameplay/packing/runtime/320-asymmetric.png`（1）、`docs/review/gameplay/packing/runtime/320-basic.png`（1）、`docs/review/gameplay/packing/runtime/320-blocked.png`（1）、`docs/review/gameplay/packing/runtime/320-closing.png`（1）、`docs/review/gameplay/packing/runtime/320-clutch.png`（1）、`docs/review/gameplay/packing/runtime/320-departing.png`（1）、`docs/review/gameplay/packing/runtime/320-fixed.png`（1）、`docs/review/gameplay/packing/runtime/320-folded.png`（1）、`docs/review/gameplay/packing/runtime/320-heavy-selected.png`（1）、`docs/review/gameplay/packing/runtime/320-heavy.png`（1）、`docs/review/gameplay/packing/runtime/320-held.png`（1）、`docs/review/gameplay/packing/runtime/320-independent.png`（1）、`docs/review/gameplay/packing/runtime/320-inspection.png`（1）、`docs/review/gameplay/packing/runtime/320-linked.png`（1）、`docs/review/gameplay/packing/runtime/320-locked.png`（1）、`docs/review/gameplay/packing/runtime/320-menu.png`（1）、`docs/review/gameplay/packing/runtime/320-observe.png`（1）、`docs/review/gameplay/packing/runtime/320-opening.png`（1）、`docs/review/gameplay/packing/runtime/320-page2.png`（1）、`docs/review/gameplay/packing/runtime/320-placement.png`（1）、`docs/review/gameplay/packing/runtime/320-preview.png`（1）、`docs/review/gameplay/packing/runtime/320-recovered.png`（1）、`docs/review/gameplay/packing/runtime/320-relation.png`（1）、`docs/review/gameplay/packing/runtime/320-restart.png`（1）、`docs/review/gameplay/packing/runtime/320-resumed-hint.png`（1）、`docs/review/gameplay/packing/runtime/320-selected.png`（1）、`docs/review/gameplay/packing/runtime/320-settings.png`（1）、`docs/review/gameplay/packing/runtime/320-teaching.png`（1）、`docs/review/gameplay/packing/runtime/320-unsaved.png`（1）、`docs/review/gameplay/packing/runtime/390-asymmetric-expanded.png`（1）、`docs/review/gameplay/packing/runtime/390-asymmetric.png`（1）、`docs/review/gameplay/packing/runtime/390-basic.png`（1）、`docs/review/gameplay/packing/runtime/390-blocked.png`（1）、`docs/review/gameplay/packing/runtime/390-closing.png`（1）、`docs/review/gameplay/packing/runtime/390-clutch.png`（1）、`docs/review/gameplay/packing/runtime/390-departing.png`（1）、`docs/review/gameplay/packing/runtime/390-fixed.png`（1）、`docs/review/gameplay/packing/runtime/390-folded.png`（1）、`docs/review/gameplay/packing/runtime/390-heavy-selected.png`（1）、`docs/review/gameplay/packing/runtime/390-heavy.png`（1）、`docs/review/gameplay/packing/runtime/390-held.png`（1）、`docs/review/gameplay/packing/runtime/390-independent.png`（1）、`docs/review/gameplay/packing/runtime/390-inspection.png`（1）、`docs/review/gameplay/packing/runtime/390-linked.png`（1）、`docs/review/gameplay/packing/runtime/390-locked.png`（1）、`docs/review/gameplay/packing/runtime/390-menu.png`（1）、`docs/review/gameplay/packing/runtime/390-observe.png`（1）、`docs/review/gameplay/packing/runtime/390-opening.png`（1）、`docs/review/gameplay/packing/runtime/390-page2.png`（1）、`docs/review/gameplay/packing/runtime/390-placement.png`（1）、`docs/review/gameplay/packing/runtime/390-preview.png`（1）、`docs/review/gameplay/packing/runtime/390-recovered.png`（1）、`docs/review/gameplay/packing/runtime/390-relation.png`（1）、`docs/review/gameplay/packing/runtime/390-restart.png`（1）、`docs/review/gameplay/packing/runtime/390-resumed-hint.png`（1）、`docs/review/gameplay/packing/runtime/390-selected.png`（1）、`docs/review/gameplay/packing/runtime/390-settings.png`（1）、`docs/review/gameplay/packing/runtime/390-teaching.png`（1）、`docs/review/gameplay/packing/runtime/390-unsaved.png`（1）、`docs/review/gameplay/packing/runtime/430-asymmetric-expanded.png`（1）、`docs/review/gameplay/packing/runtime/430-asymmetric.png`（1）、`docs/review/gameplay/packing/runtime/430-basic.png`（1）、`docs/review/gameplay/packing/runtime/430-blocked.png`（1）、`docs/review/gameplay/packing/runtime/430-closing.png`（1）、`docs/review/gameplay/packing/runtime/430-clutch.png`（1）、`docs/review/gameplay/packing/runtime/430-departing.png`（1）、`docs/review/gameplay/packing/runtime/430-fixed.png`（1）、`docs/review/gameplay/packing/runtime/430-folded.png`（1）、`docs/review/gameplay/packing/runtime/430-heavy-selected.png`（1）、`docs/review/gameplay/packing/runtime/430-heavy.png`（1）、`docs/review/gameplay/packing/runtime/430-held.png`（1）、`docs/review/gameplay/packing/runtime/430-independent.png`（1）、`docs/review/gameplay/packing/runtime/430-inspection.png`（1）、`docs/review/gameplay/packing/runtime/430-linked.png`（1）、`docs/review/gameplay/packing/runtime/430-locked.png`（1）、`docs/review/gameplay/packing/runtime/430-menu.png`（1）、`docs/review/gameplay/packing/runtime/430-observe.png`（1）、`docs/review/gameplay/packing/runtime/430-opening.png`（1）、`docs/review/gameplay/packing/runtime/430-page2.png`（1）、`docs/review/gameplay/packing/runtime/430-placement.png`（1）、`docs/review/gameplay/packing/runtime/430-preview.png`（1）、`docs/review/gameplay/packing/runtime/430-recovered.png`（1）、`docs/review/gameplay/packing/runtime/430-relation.png`（1）、`docs/review/gameplay/packing/runtime/430-restart.png`（1）、`docs/review/gameplay/packing/runtime/430-resumed-hint.png`（1）、`docs/review/gameplay/packing/runtime/430-selected.png`（1）、`docs/review/gameplay/packing/runtime/430-settings.png`（1）、`docs/review/gameplay/packing/runtime/430-teaching.png`（1）、`docs/review/gameplay/packing/runtime/430-unsaved.png`（1） |
| `docs/review/gameplay/packing/runtime/states.json` | 跟踪 | `docs/review/gameplay/packing/runtime/320-asymmetric-expanded.png`（24262）、`docs/review/gameplay/packing/runtime/320-asymmetric.png`（22243）、`docs/review/gameplay/packing/runtime/320-basic.png`（18513）、`docs/review/gameplay/packing/runtime/320-blocked.png`（33495）、`docs/review/gameplay/packing/runtime/320-closing.png`（35173）、`docs/review/gameplay/packing/runtime/320-clutch.png`（21507）、`docs/review/gameplay/packing/runtime/320-departing.png`（35654）、`docs/review/gameplay/packing/runtime/320-fixed.png`（18971）、`docs/review/gameplay/packing/runtime/320-folded.png`（29965）、`docs/review/gameplay/packing/runtime/320-heavy-selected.png`（25129）、`docs/review/gameplay/packing/runtime/320-heavy.png`（19549）、`docs/review/gameplay/packing/runtime/320-held.png`（23064）、`docs/review/gameplay/packing/runtime/320-independent.png`（20155）、`docs/review/gameplay/packing/runtime/320-inspection.png`（23833）、`docs/review/gameplay/packing/runtime/320-linked.png`（20831）、`docs/review/gameplay/packing/runtime/320-locked.png`（32759）、`docs/review/gameplay/packing/runtime/320-menu.png`（26730）、`docs/review/gameplay/packing/runtime/320-observe.png`（28306）、`docs/review/gameplay/packing/runtime/320-opening.png`（18069）、`docs/review/gameplay/packing/runtime/320-page2.png`（31344）、`docs/review/gameplay/packing/runtime/320-placement.png`（29422）、`docs/review/gameplay/packing/runtime/320-preview.png`（32006）、`docs/review/gameplay/packing/runtime/320-recovered.png`（34088）、`docs/review/gameplay/packing/runtime/320-relation.png`（28864）、`docs/review/gameplay/packing/runtime/320-restart.png`（27806）、`docs/review/gameplay/packing/runtime/320-resumed-hint.png`（30478）、`docs/review/gameplay/packing/runtime/320-selected.png`（26231）、`docs/review/gameplay/packing/runtime/320-settings.png`（27268）、`docs/review/gameplay/packing/runtime/320-teaching.png`（25741）、`docs/review/gameplay/packing/runtime/320-unsaved.png`（34659）、`docs/review/gameplay/packing/runtime/390-asymmetric-expanded.png`（6196）、`docs/review/gameplay/packing/runtime/390-asymmetric.png`（4177）、`docs/review/gameplay/packing/runtime/390-basic.png`（447）、`docs/review/gameplay/packing/runtime/390-blocked.png`（15429）、`docs/review/gameplay/packing/runtime/390-closing.png`（17107）、`docs/review/gameplay/packing/runtime/390-clutch.png`（3441）、`docs/review/gameplay/packing/runtime/390-departing.png`（17588）、`docs/review/gameplay/packing/runtime/390-fixed.png`（905）、`docs/review/gameplay/packing/runtime/390-folded.png`（11899）、`docs/review/gameplay/packing/runtime/390-heavy-selected.png`（7063）、`docs/review/gameplay/packing/runtime/390-heavy.png`（1483）、`docs/review/gameplay/packing/runtime/390-held.png`（4998）、`docs/review/gameplay/packing/runtime/390-independent.png`（2089）、`docs/review/gameplay/packing/runtime/390-inspection.png`（5767）、`docs/review/gameplay/packing/runtime/390-linked.png`（2765）、`docs/review/gameplay/packing/runtime/390-locked.png`（14693）、`docs/review/gameplay/packing/runtime/390-menu.png`（8664）、`docs/review/gameplay/packing/runtime/390-observe.png`（10240）、`docs/review/gameplay/packing/runtime/390-opening.png`（3）、`docs/review/gameplay/packing/runtime/390-page2.png`（13278）、`docs/review/gameplay/packing/runtime/390-placement.png`（11356）、`docs/review/gameplay/packing/runtime/390-preview.png`（13940）、`docs/review/gameplay/packing/runtime/390-recovered.png`（16022）、`docs/review/gameplay/packing/runtime/390-relation.png`（10798）、`docs/review/gameplay/packing/runtime/390-restart.png`（9740）、`docs/review/gameplay/packing/runtime/390-resumed-hint.png`（12412）、`docs/review/gameplay/packing/runtime/390-selected.png`（8165）、`docs/review/gameplay/packing/runtime/390-settings.png`（9202）、`docs/review/gameplay/packing/runtime/390-teaching.png`（7675）、`docs/review/gameplay/packing/runtime/390-unsaved.png`（16593）、`docs/review/gameplay/packing/runtime/430-asymmetric-expanded.png`（42328）、`docs/review/gameplay/packing/runtime/430-asymmetric.png`（40309）、`docs/review/gameplay/packing/runtime/430-basic.png`（36579）、`docs/review/gameplay/packing/runtime/430-blocked.png`（51561）、`docs/review/gameplay/packing/runtime/430-closing.png`（53239）、`docs/review/gameplay/packing/runtime/430-clutch.png`（39573）、`docs/review/gameplay/packing/runtime/430-departing.png`（53720）、`docs/review/gameplay/packing/runtime/430-fixed.png`（37037）、`docs/review/gameplay/packing/runtime/430-folded.png`（48031）、`docs/review/gameplay/packing/runtime/430-heavy-selected.png`（43195）、`docs/review/gameplay/packing/runtime/430-heavy.png`（37615）、`docs/review/gameplay/packing/runtime/430-held.png`（41130）、`docs/review/gameplay/packing/runtime/430-independent.png`（38221）、`docs/review/gameplay/packing/runtime/430-inspection.png`（41899）、`docs/review/gameplay/packing/runtime/430-linked.png`（38897）、`docs/review/gameplay/packing/runtime/430-locked.png`（50825）、`docs/review/gameplay/packing/runtime/430-menu.png`（44796）、`docs/review/gameplay/packing/runtime/430-observe.png`（46372）、`docs/review/gameplay/packing/runtime/430-opening.png`（36135）、`docs/review/gameplay/packing/runtime/430-page2.png`（49410）、`docs/review/gameplay/packing/runtime/430-placement.png`（47488）、`docs/review/gameplay/packing/runtime/430-preview.png`（50072）、`docs/review/gameplay/packing/runtime/430-recovered.png`（52154）、`docs/review/gameplay/packing/runtime/430-relation.png`（46930）、`docs/review/gameplay/packing/runtime/430-restart.png`（45872）、`docs/review/gameplay/packing/runtime/430-resumed-hint.png`（48544）、`docs/review/gameplay/packing/runtime/430-selected.png`（44297）、`docs/review/gameplay/packing/runtime/430-settings.png`（45334）、`docs/review/gameplay/packing/runtime/430-teaching.png`（43807）、`docs/review/gameplay/packing/runtime/430-unsaved.png`（52725） |
| `docs/review/gameplay/packing/runtime/verification.json` | 跟踪 | `docs/review/gameplay/packing/runtime/320-asymmetric-expanded.png`（5284）、`docs/review/gameplay/packing/runtime/320-asymmetric.png`（5254）、`docs/review/gameplay/packing/runtime/320-basic.png`（5194）、`docs/review/gameplay/packing/runtime/320-blocked.png`（5434）、`docs/review/gameplay/packing/runtime/320-closing.png`（5464）、`docs/review/gameplay/packing/runtime/320-clutch.png`（5244）、`docs/review/gameplay/packing/runtime/320-departing.png`（5474）、`docs/review/gameplay/packing/runtime/320-fixed.png`（5204）、`docs/review/gameplay/packing/runtime/320-folded.png`（5384）、`docs/review/gameplay/packing/runtime/320-heavy-selected.png`（5294）、`docs/review/gameplay/packing/runtime/320-heavy.png`（5214）、`docs/review/gameplay/packing/runtime/320-held.png`（5264）、`docs/review/gameplay/packing/runtime/320-independent.png`（5224）、`docs/review/gameplay/packing/runtime/320-inspection.png`（5274）、`docs/review/gameplay/packing/runtime/320-linked.png`（5234）、`docs/review/gameplay/packing/runtime/320-locked.png`（5424）、`docs/review/gameplay/packing/runtime/320-menu.png`（5324）、`docs/review/gameplay/packing/runtime/320-observe.png`（5354）、`docs/review/gameplay/packing/runtime/320-opening.png`（5184）、`docs/review/gameplay/packing/runtime/320-page2.png`（5404）、`docs/review/gameplay/packing/runtime/320-placement.png`（5374）、`docs/review/gameplay/packing/runtime/320-preview.png`（5414）、`docs/review/gameplay/packing/runtime/320-recovered.png`（5444）、`docs/review/gameplay/packing/runtime/320-relation.png`（5364）、`docs/review/gameplay/packing/runtime/320-restart.png`（5344）、`docs/review/gameplay/packing/runtime/320-resumed-hint.png`（5394）、`docs/review/gameplay/packing/runtime/320-selected.png`（5314）、`docs/review/gameplay/packing/runtime/320-settings.png`（5334）、`docs/review/gameplay/packing/runtime/320-teaching.png`（5304）、`docs/review/gameplay/packing/runtime/320-unsaved.png`（5454）、`docs/review/gameplay/packing/runtime/390-asymmetric-expanded.png`（4984）、`docs/review/gameplay/packing/runtime/390-asymmetric.png`（4954）、`docs/review/gameplay/packing/runtime/390-basic.png`（4894）、`docs/review/gameplay/packing/runtime/390-blocked.png`（5134）、`docs/review/gameplay/packing/runtime/390-closing.png`（5164）、`docs/review/gameplay/packing/runtime/390-clutch.png`（4944）、`docs/review/gameplay/packing/runtime/390-departing.png`（5174）、`docs/review/gameplay/packing/runtime/390-fixed.png`（4904）、`docs/review/gameplay/packing/runtime/390-folded.png`（5084）、`docs/review/gameplay/packing/runtime/390-heavy-selected.png`（4994）、`docs/review/gameplay/packing/runtime/390-heavy.png`（4914）、`docs/review/gameplay/packing/runtime/390-held.png`（4964）、`docs/review/gameplay/packing/runtime/390-independent.png`（4924）、`docs/review/gameplay/packing/runtime/390-inspection.png`（4974）、`docs/review/gameplay/packing/runtime/390-linked.png`（4934）、`docs/review/gameplay/packing/runtime/390-locked.png`（5124）、`docs/review/gameplay/packing/runtime/390-menu.png`（5024）、`docs/review/gameplay/packing/runtime/390-observe.png`（5054）、`docs/review/gameplay/packing/runtime/390-opening.png`（4884）、`docs/review/gameplay/packing/runtime/390-page2.png`（5104）、`docs/review/gameplay/packing/runtime/390-placement.png`（5074）、`docs/review/gameplay/packing/runtime/390-preview.png`（5114）、`docs/review/gameplay/packing/runtime/390-recovered.png`（5144）、`docs/review/gameplay/packing/runtime/390-relation.png`（5064）、`docs/review/gameplay/packing/runtime/390-restart.png`（5044）、`docs/review/gameplay/packing/runtime/390-resumed-hint.png`（5094）、`docs/review/gameplay/packing/runtime/390-selected.png`（5014）、`docs/review/gameplay/packing/runtime/390-settings.png`（5034）、`docs/review/gameplay/packing/runtime/390-teaching.png`（5004）、`docs/review/gameplay/packing/runtime/390-unsaved.png`（5154）、`docs/review/gameplay/packing/runtime/430-asymmetric-expanded.png`（5584）、`docs/review/gameplay/packing/runtime/430-asymmetric.png`（5554）、`docs/review/gameplay/packing/runtime/430-basic.png`（5494）、`docs/review/gameplay/packing/runtime/430-blocked.png`（5734）、`docs/review/gameplay/packing/runtime/430-closing.png`（5764）、`docs/review/gameplay/packing/runtime/430-clutch.png`（5544）、`docs/review/gameplay/packing/runtime/430-departing.png`（5774）、`docs/review/gameplay/packing/runtime/430-fixed.png`（5504）、`docs/review/gameplay/packing/runtime/430-folded.png`（5684）、`docs/review/gameplay/packing/runtime/430-heavy-selected.png`（5594）、`docs/review/gameplay/packing/runtime/430-heavy.png`（5514）、`docs/review/gameplay/packing/runtime/430-held.png`（5564）、`docs/review/gameplay/packing/runtime/430-independent.png`（5524）、`docs/review/gameplay/packing/runtime/430-inspection.png`（5574）、`docs/review/gameplay/packing/runtime/430-linked.png`（5534）、`docs/review/gameplay/packing/runtime/430-locked.png`（5724）、`docs/review/gameplay/packing/runtime/430-menu.png`（5624）、`docs/review/gameplay/packing/runtime/430-observe.png`（5654）、`docs/review/gameplay/packing/runtime/430-opening.png`（5484）、`docs/review/gameplay/packing/runtime/430-page2.png`（5704）、`docs/review/gameplay/packing/runtime/430-placement.png`（5674）、`docs/review/gameplay/packing/runtime/430-preview.png`（5714）、`docs/review/gameplay/packing/runtime/430-recovered.png`（5744）、`docs/review/gameplay/packing/runtime/430-relation.png`（5664）、`docs/review/gameplay/packing/runtime/430-restart.png`（5644）、`docs/review/gameplay/packing/runtime/430-resumed-hint.png`（5694）、`docs/review/gameplay/packing/runtime/430-selected.png`（5614）、`docs/review/gameplay/packing/runtime/430-settings.png`（5634）、`docs/review/gameplay/packing/runtime/430-teaching.png`（5604）、`docs/review/gameplay/packing/runtime/430-unsaved.png`（5754） |
| `docs/review/gameplay/star-chart-puzzle/README.md` | **未提交 M** | `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.png`（32）、`docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.png`（32） |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/export-report.json` | 跟踪 | `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-before-detail.png`（129793）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-lift-detail.png`（129833）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-result-detail.png`（129932）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-reveal-detail.png`（129913）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-route-detail.png`（129951）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-valid-detail.png`（129873）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J01.png`（130388）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J03.png`（130396）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J04.png`（130404）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J07.png`（130412）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J21.png`（130420）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-equidistant-detail.png`（127868）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-occupied-detail.png`（127722）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-outside-detail.png`（127795）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-wrong-slot-detail.png`（127576）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-wrong-turn-detail.png`（127649）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/goal-long-copy-320.png`（130312）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/goal-long-copy-detail.png`（127217）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-completion.png`（130498）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-drag-errors.png`（130463）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-hint-session.png`（130477）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j04-placement.png`（130442）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j07-rotation.png`（130456）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j21-pagination.png`（130470）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-reference.png`（130449）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-system-recovery.png`（130491）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-teaching.png`（130484）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-after-place-detail.png`（128912）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-away-detail.png`（128325）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-clear-selection-detail.png`（128490）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-collapsed-detail.png`（128252）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-drag-detail.png`（128714）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-drag-wrong-detail.png`（128747）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-error-cleared-detail.png`（128820）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-error-detail.png`（128780）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-interrupted-detail.png`（128860）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-invalid-detail.png`（128516）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-locate-320.png`（130179）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-locate-detail.png`（128179）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-observe-320.png`（130141）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-observe-detail.png`（128113）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-other-selected-detail.png`（128464）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-placed-detail.png`（128879）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-relation-320.png`（130160）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-relation-detail.png`（128146）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-reopened-detail.png`（128285）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-reselected-detail.png`（128398）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-resume-request-detail.png`（128575）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-resumed-detail.png`（128549）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-return-detail.png`（128358）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-320.png`（130084）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-390.png`（130103）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-430.png`（130122）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-detail.png`（128212）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-rotate-request-detail.png`（128608）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-rotated-detail.png`（128438）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-teaching-closed-detail.png`（128674）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-teaching-open-detail.png`（128641）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-undo-detail.png`（128945）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-fixed-detail.png`（127050）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-320.png`（129970）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-390.png`（129989）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-430.png`（130008）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-detail.png`（126817）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-lift-detail.png`（126890）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-other-rotated-detail.png`（127137）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-other-selected-detail.png`（127097）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-placed-detail.png`（126970）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-selected-detail.png`（126850）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-undo-detail.png`（127010）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-undo-snapshot-detail.png`（127177）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-valid-detail.png`（126930）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-away-detail.png`（127406）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-back-detail.png`（127432）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-initial-detail.png`（127328）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-lift-detail.png`（127484）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-placed-detail.png`（127550）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-reselected-detail.png`（127458）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-rotated-detail.png`（127380）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-selected-detail.png`（127354）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-valid-detail.png`（127517）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-320.png`（130027）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-390.png`（130046）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-430.png`（130065）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-detail.png`（128087）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-last-detail.png`（127941）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-place19-detail.png`（127974）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-place20-detail.png`（128014）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-undo20-detail.png`（128054）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-before-detail.png`（127243）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-closed-detail.png`（127295）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-open-320.png`（130198）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-open-detail.png`（127276）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-equidistant-detail.png`（127901）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-occupied-detail.png`（127755）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-outside-detail.png`（127828）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-wrong-slot-detail.png`（127609）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-wrong-turn-detail.png`（127682）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-error-expired-detail.png`（129544）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-failed-error-320.png`（130236）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-failed-error-detail.png`（129396）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-only-detail.png`（129645）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-restored-detail.png`（129739）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-retrying-detail.png`（129692）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-resumed-detail.png`（129598）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-retrying-detail.png`（129443）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-success-detail.png`（129490）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-before-detail.png`（129200）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-cancel-restart-detail.png`（129316）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-menu-320.png`（130217）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-menu-detail.png`（129240）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-restart-detail.png`（129297）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-restarted-detail.png`（129356）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-rules-detail.png`（129259）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-settings-detail.png`（129278）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-collapsed-detail.png`（129004）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j01-320.png`（130255）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j01-detail.png`（128971）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j03-320.png`（130274）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j03-detail.png`（129063）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j07-320.png`（130293）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j07-detail.png`（129096）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-menu-detail.png`（129129）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-review-detail.png`（129167）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-rules-detail.png`（129148）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-skipped-detail.png`（129037）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-320.png`（130331）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-390.png`（130350）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-430.png`（130369）、`docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.png`（130435）、`docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.png`（130428） |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/index.html` | 跟踪 | `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-before-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-wrong-slot-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-initial-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-last-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-before-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-before-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j01-detail.png`（1） |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/manifest.json` | 跟踪 | `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-before-detail.png`（703）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-lift-detail.png`（710）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-result-detail.png`（731）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-reveal-detail.png`（724）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-route-detail.png`（738）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-valid-detail.png`（717）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J01.png`（899）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J03.png`（906）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J04.png`（913）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J07.png`（920）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J21.png`（927）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-equidistant-detail.png`（311）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-occupied-detail.png`（283）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-outside-detail.png`（297）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-wrong-slot-detail.png`（255）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-wrong-turn-detail.png`（269）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/goal-long-copy-320.png`（871）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/goal-long-copy-detail.png`（164）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-completion.png`（990）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-drag-errors.png`（955）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-hint-session.png`（969）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j04-placement.png`（934）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j07-rotation.png`（948）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j21-pagination.png`（962）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-reference.png`（941）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-system-recovery.png`（983）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-teaching.png`（976）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-after-place-detail.png`（528）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-away-detail.png`（402）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-clear-selection-detail.png`（437）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-collapsed-detail.png`（388）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-drag-detail.png`（486）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-drag-wrong-detail.png`（493）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-error-cleared-detail.png`（507）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-error-detail.png`（500）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-interrupted-detail.png`（514）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-invalid-detail.png`（444）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-locate-320.png`（822）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-locate-detail.png`（374）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-observe-320.png`（808）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-observe-detail.png`（360）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-other-selected-detail.png`（430）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-placed-detail.png`（521）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-relation-320.png`（815）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-relation-detail.png`（367）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-reopened-detail.png`（395）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-reselected-detail.png`（416）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-resume-request-detail.png`（458）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-resumed-detail.png`（451）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-return-detail.png`（409）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-320.png`（787）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-390.png`（794）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-430.png`（801）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-detail.png`（381）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-rotate-request-detail.png`（465）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-rotated-detail.png`（423）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-teaching-closed-detail.png`（479）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-teaching-open-detail.png`（472）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-undo-detail.png`（535）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-fixed-detail.png`（136）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-320.png`（745）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-390.png`（752）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-430.png`（759）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-detail.png`（94）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-lift-detail.png`（108）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-other-rotated-detail.png`（150）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-other-selected-detail.png`（143）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-placed-detail.png`（122）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-selected-detail.png`（101）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-undo-detail.png`（129）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-undo-snapshot-detail.png`（157）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-valid-detail.png`（115）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-away-detail.png`（213）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-back-detail.png`（220）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-initial-detail.png`（192）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-lift-detail.png`（234）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-placed-detail.png`（248）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-reselected-detail.png`（227）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-rotated-detail.png`（206）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-selected-detail.png`（199）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-valid-detail.png`（241）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-320.png`（766）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-390.png`（773）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-430.png`（780）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-detail.png`（353）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-last-detail.png`（325）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-place19-detail.png`（332）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-place20-detail.png`（339）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-undo20-detail.png`（346）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-before-detail.png`（171）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-closed-detail.png`（185）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-open-320.png`（829）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-open-detail.png`（178）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-equidistant-detail.png`（318）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-occupied-detail.png`（290）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-outside-detail.png`（304）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-wrong-slot-detail.png`（262）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-wrong-turn-detail.png`（276）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-error-expired-detail.png`（668）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-failed-error-320.png`（843）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-failed-error-detail.png`（647）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-only-detail.png`（682）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-restored-detail.png`（696）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-retrying-detail.png`（689）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-resumed-detail.png`（675）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-retrying-detail.png`（654）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-success-detail.png`（661）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-before-detail.png`（598）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-cancel-restart-detail.png`（633）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-menu-320.png`（836）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-menu-detail.png`（605）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-restart-detail.png`（626）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-restarted-detail.png`（640）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-rules-detail.png`（612）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-settings-detail.png`（619）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-collapsed-detail.png`（549）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j01-320.png`（850）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j01-detail.png`（542）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j03-320.png`（857）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j03-detail.png`（563）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j07-320.png`（864）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j07-detail.png`（570）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-menu-detail.png`（577）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-review-detail.png`（591）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-rules-detail.png`（584）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-skipped-detail.png`（556）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-320.png`（878）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-390.png`（885）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-430.png`（892）、`docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.png`（32）、`docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.png`（25） |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/original-readme.txt` | 跟踪 | `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence`（15） |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/sizes-sheet.html` | 跟踪 | `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/goal-long-copy-320.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-locate-320.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-observe-320.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-relation-320.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-320.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-390.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-430.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-320.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-390.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-430.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-320.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-390.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-430.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-open-320.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-failed-error-320.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-menu-320.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j01-320.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j03-320.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j07-320.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-320.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-390.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/touch-map-430.png`（1） |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/states-sheet.html` | 跟踪 | `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-before-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-lift-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-result-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-reveal-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-route-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-valid-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-equidistant-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-occupied-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-outside-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-wrong-slot-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/drag-wrong-turn-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/goal-long-copy-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-completion.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-drag-errors.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-hint-session.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j04-placement.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j07-rotation.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-j21-pagination.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-reference.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-system-recovery.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/group-teaching.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-after-place-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-away-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-clear-selection-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-collapsed-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-drag-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-drag-wrong-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-error-cleared-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-error-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-interrupted-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-invalid-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-locate-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-observe-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-other-selected-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-placed-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-relation-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-reopened-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-reselected-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-resume-request-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-resumed-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-return-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-rotate-request-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-rotated-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-teaching-closed-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-teaching-open-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-undo-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-fixed-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-lift-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-other-rotated-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-other-selected-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-placed-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-selected-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-undo-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-undo-snapshot-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-valid-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-away-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-back-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-initial-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-lift-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-placed-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-reselected-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-rotated-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-selected-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j07-valid-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-last-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-place19-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-place20-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-undo20-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-before-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-closed-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-open-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-equidistant-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-occupied-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-outside-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-wrong-slot-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/return-wrong-turn-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-error-expired-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-failed-error-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-only-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-restored-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-hint-retrying-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-resumed-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-retrying-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-success-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-before-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-cancel-restart-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-menu-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-restart-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-restarted-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-rules-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-settings-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-collapsed-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j01-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j03-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j07-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-menu-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-review-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-rules-detail.png`（1）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-skipped-detail.png`（1） |
| `docs/review/gameplay/star-chart-puzzle/design-atlas/visual-review.json` | 跟踪 | `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/complete-result-detail.png`（114）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/goal-long-copy-320.png`（106）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-locate-320.png`（78）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-observe-320.png`（70）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-relation-320.png`（74）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-320.png`（58）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-390.png`（62）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/hint-revealed-430.png`（66）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-320.png`（34）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-390.png`（38）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j04-initial-430.png`（42）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-320.png`（46）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-390.png`（50）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/j21-initial-430.png`（54）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/reference-open-320.png`（82）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/save-failed-error-320.png`（90）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-menu-320.png`（86）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/system-rules-detail.png`（110）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j01-320.png`（94）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j03-320.png`（98）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/teaching-j07-320.png`（102） |
| `docs/review/gameplay/star-chart-puzzle/game-design/walkthrough-checklist.md` | 跟踪 | `docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J04.png`（193）、`docs/review/gameplay/star-chart-puzzle/design-atlas/evidence/cut-J21.png`（196,206） |
| `docs/review/gameplay/star-chart-puzzle/godot/README.md` | **未提交 ??** | `docs/review/gameplay/star-chart-puzzle/godot/details/660-type.png`（59）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-022.png`（13）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-085.png`（14）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-112.png`（15）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-127.png`（16）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-a-stamp.png`（18）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-hint-revealed.png`（47）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j01-illuminate.mp4`（11）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-022.png`（13）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-085.png`（14）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-112.png`（15,33）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-127.png`（16,33）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-214.png`（17,35）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-b-stamp.png`（18）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-idle-safe0.png`（52,62）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j04-illuminate.mp4`（11）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j07-270-selected.png`（48）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j07-zero-selected.png`（49）、`docs/review/gameplay/star-chart-puzzle/godot/screens/320-j21-page7-selected2.png`（50）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-022.png`（13）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-085.png`（14）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-112.png`（15）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-127.png`（16）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-a-stamp.png`（18）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j01-hint-revealed.png`（47）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-022.png`（13）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-085.png`（14）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-112.png`（15,34）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-127.png`（16,34）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-214.png`（17,35）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j04-b-stamp.png`（18）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j07-270-selected.png`（48）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j07-zero-selected.png`（49）、`docs/review/gameplay/star-chart-puzzle/godot/screens/390-j21-page7-selected2.png`（50）、`docs/review/gameplay/star-chart-puzzle/godot/screens/660-j01-teaching.png`（46）、`docs/review/gameplay/star-chart-puzzle/godot/screens/660-j04-idle.png`（51）、`docs/review/gameplay/star-chart-puzzle/godot/screens/660-j07-270-selected.png`（48）、`docs/review/gameplay/star-chart-puzzle/godot/screens/660-j21-page7-selected2.png`（50） |
| `docs/review/gameplay/star-chart-puzzle/runtime/README.md` | 跟踪 | `demo/tests`（120）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-finish-generic-peak.png`（23）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-finish-generic-receipt.png`（24）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-finish-generic-wave.png`（22）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-step-revealed.png`（18）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-cold-11-of-12.png`（21）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-cold-resume.png`（20）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-completion-confirmed.png`（27）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-finish-illuminated.png`（25）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-finish-peak.png`（26）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-last-piece-drag.png`（14）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-opening.png`（11）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-reference.png`（15）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-restart-undone.png`（19）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j07-rebound.png`（17）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j21-page-07.png`（16）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j21-swipe-mid.png`（12）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j21-swipe-settled.png`（13）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-finish-generic-peak.png`（23）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-finish-generic-receipt.png`（24）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-finish-generic-wave.png`（22）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-step-revealed.png`（18）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-cold-11-of-12.png`（21）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-cold-resume.png`（20）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-completion-confirmed.png`（27）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-finish-illuminated.png`（25）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-finish-peak.png`（26）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-last-piece-drag.png`（14）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-opening.png`（11）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-reference.png`（15）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-restart-undone.png`（19）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j07-rebound.png`（17）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j21-page-07.png`（16）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j21-swipe-mid.png`（12）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j21-swipe-settled.png`（13）、`docs/review/gameplay/star-chart-puzzle/runtime/count-detail-paired.png`（31） |
| `docs/review/gameplay/star-chart-puzzle/runtime/capture-cold-resume-manifest.json` | 跟踪 | `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-cold-11-of-12.png`（16）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-completion-confirmed.png`（39）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-finish-peak.png`（33）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-cold-11-of-12.png`（27）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-completion-confirmed.png`（51）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-finish-peak.png`（45） |
| `docs/review/gameplay/star-chart-puzzle/runtime/capture-completion-manifest.json` | 跟踪 | `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-finish-generic-peak.png`（27）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-finish-generic-receipt.png`（38）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-finish-generic-wave.png`（16）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-completion-confirmed.png`（71）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-finish-illuminated.png`（49）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-finish-peak.png`（60）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-finish-generic-peak.png`（93）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-finish-generic-receipt.png`（104）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-finish-generic-wave.png`（82）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-completion-confirmed.png`（137）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-finish-illuminated.png`（115）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-finish-peak.png`（126） |
| `docs/review/gameplay/star-chart-puzzle/runtime/capture-manifest.json` | 跟踪 | `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j01-step-revealed.png`（53）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-cold-resume.png`（77）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-reference.png`（17）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-restart-undone.png`（65）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j07-rebound.png`（41）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j21-page-07.png`（29）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j01-step-revealed.png`（125）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-cold-resume.png`（149）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-reference.png`（89）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-restart-undone.png`（137）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j07-rebound.png`（113）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j21-page-07.png`（101） |
| `docs/review/gameplay/star-chart-puzzle/runtime/capture-tray-manifest.json` | 跟踪 | `docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-last-piece-drag.png`（49）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j04-opening.png`（16）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j21-swipe-mid.png`（27）、`docs/review/gameplay/star-chart-puzzle/runtime/320x568/j21-swipe-settled.png`（38）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-last-piece-drag.png`（93）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j04-opening.png`（60）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j21-swipe-mid.png`（71）、`docs/review/gameplay/star-chart-puzzle/runtime/390x844/j21-swipe-settled.png`（82） |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/README.md` | 跟踪 | `docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/comparison-320.png`（25,37）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/comparison-390.png`（25,37）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/comparison-mismatch.png`（24,37）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/comparison-note.png`（23,37）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/comparison-tray-safe34.png`（25,37）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/detail-mismatch.png`（24,36）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/detail-note-320.png`（23,36）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/detail-tray-safe34.png`（25,36）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-4of7-390x844.png`（25,31）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-4of7-430x932.png`（25,31）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-4of7.png`（25,31）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-contact-length.png`（24,34）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-hint-more-390x844.png`（23,33）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-hint-relation-390x844.png`（23,33）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-mismatch-located.png`（24,34）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-mismatch-paper.png`（24,34）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-mismatch.png`（24,34）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-onboard-390x844-6of7.png`（23,33）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-onboard-4of7.png`（23,25,32）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-onboard-5of7.png`（32）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-onboard-6of7.png`（23,32）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-onboard-7of7.png`（32）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-overlap.png`（24,34）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-safe34-4of7.png`（23,25,32）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-safe34-6of7.png`（23,32）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s01-tray-page-2.png`（25,35）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-13/s03-failure-location.png`（24,34） |
| `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/README.md` | 跟踪 | `docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-320-safe0.png`（34,47）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-320.png`（28,43）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-390.png`（27,28,42）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-note.png`（30,44,45）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/comparison-tray-safe34.png`（31）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/detail-e-sequence.png`（30,48）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/detail-tutorial-320.png`（48）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/detail-tutorial-annotated.png`（30,34,48）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/quiet-resume.png`（49）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/restored.png`（49）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-4of7-390x844.png`（27,32,42）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-4of7.png`（47）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-hint-relation-390x844.png`（49）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-mismatch-located.png`（49）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-onboard-4of7.png`（47）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-onboard-7of7.png`（33,49）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-ordinary-safe34-4of7.png`（27,43）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-safe34-4of7.png`（30,31,44）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-safe34-5of7.png`（30,33,45）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-safe34-legal-ghost.png`（30）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s01-tray-page-2.png`（32,49）、`docs/review/gameplay/star-letter-weaving/runtime-2026-11-14/s03-letter.png`（33,49） |
| `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/README.md` | 跟踪 | `docs/review/gameplay/star-letter-weaving/runtime-tray-footer/320-letter.png`（22）、`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/320-page-2.png`（21）、`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/390-letter.png`（22）、`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-4of7-390x844.png`（10）、`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-d-card-over-tray-320.png`（34）、`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-d-card-over-tray-390.png`（35）、`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-ordinary-safe34-4of7.png`（7）、`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-placement-note-centered-tray-320.png`（45）、`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-placement-note-centered-tray-390.png`（46）、`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-safe34-4of7.png`（8）、`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/s01-safe34-5of7.png`（9）、`docs/review/gameplay/star-letter-weaving/runtime-tray-footer/tools.png`（20） |
| `docs/review/gameplay/starport-convoy/godot/README.md` | **未提交 ??** | `docs/review/gameplay/starport-convoy/godot/motion/320-a.mp4`（67）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-a-key-04.png`（67）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-a-receding.png`（67）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-a-return-sheen.png`（117）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-a-seal-contact.png`（67）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-a-stamp-settled.png`（34,121）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-a-wave-early.png`（67）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-a-wave-late.png`（67）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-guide-2.png`（33）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-guide-3.png`（33）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-guide.png`（33,124）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-hint-1.png`（32）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-hint-2.png`（32）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-hint-3.png`（32）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-menu.png`（33）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-return-route.png`（34）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c01-return-signal.png`（34）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-check-approaches.png`（30）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-find-problem.png`（30）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-opening.png`（25）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-previous-trial.png`（31）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c02-trial-running.png`（29）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c17-budget.png`（28）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c24-erase.png`（27）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c24-rail-preview.png`（27）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c24-route-interfaces.png`（16）、`docs/review/gameplay/starport-convoy/godot/screenshots/320-c24-single-step.png`（29）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-key-04.png`（68）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-paper-rest.png`（113）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-receding.png`（68,114）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-return-sheen.png`（117）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-seal-before.png`（113）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-seal-contact.png`（68）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-seal-first.png`（113）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-stamp-settled.png`（34）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-wave-early.png`（68）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-a-wave-late.png`（68）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-b-key-02.png`（69）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-b-key-03.png`（69,80,116）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-b-seal-contact.png`（69）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-b-sky-lights.png`（69,116）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-b-sky-train.png`（69,116）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-b-stamp-settled.png`（121）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c-key-03.png`（70）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c-paper-rest.png`（70）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c-seal-contact.png`（70）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-guide-2.png`（33）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-guide-3.png`（33,124）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-guide.png`（33）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-hint-1.png`（32）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-hint-2.png`（32）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-hint-3.png`（32,118）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-menu.png`（33）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-return-route.png`（13,34）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c01-return-signal.png`（34）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-check-approaches.png`（30）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-find-problem.png`（30）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-opening.png`（25,119）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-previous-trial.png`（31）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c02-trial-running.png`（29）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c17-budget.png`（28）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c24-erase.png`（27）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c24-rail-preview.png`（27）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c24-route-interfaces.png`（16）、`docs/review/gameplay/starport-convoy/godot/screenshots/390-c24-single-step.png`（29） |
| `docs/review/home/bridge-save/README.md` | **未提交 ??** | `docs/review/home/bridge-save/small-screen.webp`（5） |
| `docs/review/home/chart-save/README.md` | **未提交 ??** | `docs/review/home/chart-save/small-screen.webp`（5） |
| `docs/review/home/client-motion/README.md` | **未提交 ??** | `docs/review/home/client-motion/production-small.webp`（65）、`docs/review/home/client-motion/small-screen.webp`（89）、`docs/review/home/client-motion/warm-dock-final.webp`（48） |
| `docs/review/home/convoy-save/README.md` | **未提交 ??** | `docs/review/home/convoy-save/small-screen.webp`（5） |
| `docs/review/home/design-atlas/README.md` | **未提交 ??** | `docs/review/home/design-atlas/cover.png`（8）、`docs/review/home/design-atlas/screenshots`（11）、`docs/review/home/design-atlas/sizes-sheet.png`（10）、`docs/review/home/design-atlas/states-sheet.png`（9） |
| `docs/review/home/design-atlas/cover.json` | **未提交 ??** | `docs/review/home/design-atlas/screenshots/390-home-chapter.png`（3） |
| `docs/review/home/design-atlas/index.html` | **未提交 ??** | `docs/review/home/design-atlas/cover.png`（1）、`docs/review/home/design-atlas/screenshots/320-home-chapter.png`（1）、`docs/review/home/design-atlas/screenshots/320-home-complete.png`（1）、`docs/review/home/design-atlas/screenshots/320-home-living.png`（1）、`docs/review/home/design-atlas/screenshots/320-home-progress.png`（1）、`docs/review/home/design-atlas/screenshots/320-home-save-protected.png`（1）、`docs/review/home/design-atlas/screenshots/320-home.png`（1）、`docs/review/home/design-atlas/screenshots/390-home-chapter.png`（1）、`docs/review/home/design-atlas/screenshots/390-home-complete.png`（1）、`docs/review/home/design-atlas/screenshots/390-home-living.png`（1）、`docs/review/home/design-atlas/screenshots/390-home-progress.png`（1）、`docs/review/home/design-atlas/screenshots/390-home-save-protected.png`（1）、`docs/review/home/design-atlas/screenshots/390-home.png`（1）、`docs/review/home/design-atlas/sizes-sheet.png`（1）、`docs/review/home/design-atlas/states-sheet.png`（1） |
| `docs/review/home/godot/loading-home-art-review-checklist.md` | **未提交 ??** | `assets/art`（80,176）、`docs/review/loading/runtime/states-320x568.webp`（6）、`docs/review/loading/runtime/states-390x844.webp`（6,78） |
| `docs/review/home/legacy-art/README.md` | **未提交 ??** | `docs/review/home/legacy-art/lobby-first-visit.mp4`（11）、`docs/review/home/legacy-art/lobby-return-visit.mp4`（12） |
| `docs/review/home/legacy-art/manifest.json` | **未提交 ??** | `docs/review/home/legacy-art/lobby-first-visit.mp4`（40）、`docs/review/home/legacy-art/lobby-return-visit.mp4`（46） |
| `docs/review/home/legacy-art/motion-design.md` | **未提交 ??** | `docs/review/home/legacy-art/lobby-first-visit.mp4`（3）、`docs/review/home/legacy-art/lobby-return-visit.mp4`（3） |
| `docs/review/home/runtime/README.md` | **未提交 ??** | `docs/review/home/runtime`（43） |
| `docs/review/home/runtime/index.html` | **未提交 ??** | `docs/review/home/runtime/320-chapter.png`（1）、`docs/review/home/runtime/320-complete.png`（1）、`docs/review/home/runtime/320-new.png`（1）、`docs/review/home/runtime/320-progress.png`（1）、`docs/review/home/runtime/320-protected.png`（1）、`docs/review/home/runtime/320-settings.png`（1）、`docs/review/home/runtime/320-warning.png`（1）、`docs/review/home/runtime/390-chapter.png`（1）、`docs/review/home/runtime/390-complete.png`（1）、`docs/review/home/runtime/390-new.png`（1）、`docs/review/home/runtime/390-progress.png`（1）、`docs/review/home/runtime/390-protected.png`（1）、`docs/review/home/runtime/390-settings.png`（1）、`docs/review/home/runtime/390-warning.png`（1）、`docs/review/home/runtime/430-chapter.png`（1）、`docs/review/home/runtime/430-complete.png`（1）、`docs/review/home/runtime/430-new.png`（1）、`docs/review/home/runtime/430-progress.png`（1）、`docs/review/home/runtime/430-protected.png`（1）、`docs/review/home/runtime/430-settings.png`（1）、`docs/review/home/runtime/430-warning.png`（1） |
| `docs/review/home/runtime/states.json` | **未提交 ??** | `docs/review/home/runtime/320-chapter.png`（2889）、`docs/review/home/runtime/320-complete.png`（4157）、`docs/review/home/runtime/320-new.png`（3）、`docs/review/home/runtime/320-progress.png`（1434）、`docs/review/home/runtime/320-protected.png`（5371）、`docs/review/home/runtime/320-settings.png`（980）、`docs/review/home/runtime/320-warning.png`（6345）、`docs/review/home/runtime/390-chapter.png`（10669）、`docs/review/home/runtime/390-complete.png`（11937）、`docs/review/home/runtime/390-new.png`（7783）、`docs/review/home/runtime/390-progress.png`（9214）、`docs/review/home/runtime/390-protected.png`（13151）、`docs/review/home/runtime/390-settings.png`（8760）、`docs/review/home/runtime/390-warning.png`（14111）、`docs/review/home/runtime/430-chapter.png`（18421）、`docs/review/home/runtime/430-complete.png`（19689）、`docs/review/home/runtime/430-new.png`（15535）、`docs/review/home/runtime/430-progress.png`（16966）、`docs/review/home/runtime/430-protected.png`（20903）、`docs/review/home/runtime/430-settings.png`（16512）、`docs/review/home/runtime/430-warning.png`（21863） |
| `docs/review/home/runtime/verification.json` | **未提交 ??** | `docs/review/home/runtime/320-chapter.png`（430）、`docs/review/home/runtime/320-complete.png`（440）、`docs/review/home/runtime/320-new.png`（400）、`docs/review/home/runtime/320-progress.png`（420）、`docs/review/home/runtime/320-protected.png`（450）、`docs/review/home/runtime/320-settings.png`（410）、`docs/review/home/runtime/320-warning.png`（460）、`docs/review/home/runtime/390-chapter.png`（500）、`docs/review/home/runtime/390-complete.png`（510）、`docs/review/home/runtime/390-new.png`（470）、`docs/review/home/runtime/390-progress.png`（490）、`docs/review/home/runtime/390-protected.png`（520）、`docs/review/home/runtime/390-settings.png`（480）、`docs/review/home/runtime/390-warning.png`（530）、`docs/review/home/runtime/430-chapter.png`（570）、`docs/review/home/runtime/430-complete.png`（580）、`docs/review/home/runtime/430-new.png`（540）、`docs/review/home/runtime/430-progress.png`（560）、`docs/review/home/runtime/430-protected.png`（590）、`docs/review/home/runtime/430-settings.png`（550）、`docs/review/home/runtime/430-warning.png`（600） |
| `docs/review/home/static-dock/README.md` | **未提交 ??** | `docs/review/home/static-dock/320-states.webp`（5）、`docs/review/home/static-dock/390-states.webp`（5）、`docs/review/home/static-dock/430-states.webp`（5） |
| `docs/review/loading/legacy/planning/README.md` | **未提交 ??** | `docs/review/loading/legacy/planning/porthole-flow.png`（6）、`docs/review/loading/legacy/planning/porthole-flow.svg`（6）、`docs/review/loading/legacy/runtime/normal-320.mp4`（10）、`docs/review/loading/legacy/runtime/retry-320.mp4`（10） |
| `docs/review/loading/legacy/planning/compass-motion.md` | **未提交 ??** | `docs/review/loading/legacy/ui-art/compass-needle-320.mp4`（30）、`docs/review/loading/legacy/ui-art/compass-needle-parts.png`（30） |
| `docs/review/loading/legacy/planning/porthole-flow.md` | **未提交 ??** | `docs/review/loading/legacy/planning/porthole-flow.png`（5）、`docs/review/loading/legacy/planning/porthole-flow.svg`（7）、`docs/review/loading/legacy/runtime/long-screen-fit.jpg`（15）、`docs/review/loading/legacy/runtime/normal-320.mp4`（33）、`docs/review/loading/legacy/runtime/retry-320.mp4`（33）、`docs/review/loading/legacy/ui-art/brass-compass-to-lobby-320.png`（11） |
| `docs/review/loading/legacy/runtime/README.md` | **未提交 ??** | `docs/review/loading/legacy/runtime/long-screen-fit.jpg`（27）、`docs/review/loading/legacy/runtime/normal-320.mp4`（3）、`docs/review/loading/legacy/runtime/retry-320.mp4`（3） |
| `docs/review/loading/legacy/ui-art/README.md` | **未提交 ??** | `docs/review/loading/legacy/runtime/normal-320.mp4`（29）、`docs/review/loading/legacy/runtime/retry-320.mp4`（29）、`docs/review/loading/legacy/ui-art/brass-compass-states-320.png`（7）、`docs/review/loading/legacy/ui-art/brass-compass-states-960.png`（5,7）、`docs/review/loading/legacy/ui-art/brass-compass-to-lobby-320.png`（27）、`docs/review/loading/legacy/ui-art/compass-needle-320.mp4`（17）、`docs/review/loading/legacy/ui-art/compass-needle-parts.png`（21） |
| `docs/review/loading/runtime/README.md` | **未提交 ??** | `docs/review/loading/runtime/states-320x568.webp`（5）、`docs/review/loading/runtime/states-390x844.webp`（7） |
| `docs/review/release-readiness.md` | 跟踪 | `demo/tests`（29） |
| `docs/review/route/legacy-planning/mint-stopover.md` | **未提交 ??** | `docs/review/route/legacy-planning/route-mint-stopover-wireframe-320.png`（3）、`docs/review/route/legacy-planning/route-mint-stopover-wireframe-390.png`（3） |
| `docs/review/route/legacy-planning/replay.md` | **未提交 ??** | `docs/review/route/legacy-planning/route-replay-wireframe-320.png`（3）、`docs/review/route/legacy-planning/route-replay-wireframe-390.png`（3） |
| `docs/review/route/packing/README.md` | **未提交 ??** | `docs/review/route/packing/320-continue.png`（26）、`docs/review/route/packing/320-empty.png`（28）、`docs/review/route/packing/390-continue.png`（26）、`docs/review/route/packing/390-seam-1.png`（30）、`docs/review/route/packing/390-seam-2.png`（30）、`docs/review/route/packing/scene-three-tiles.png`（30） |
| `docs/review/route/packing/capture-manifest.json` | **未提交 ??** | `docs/review/route/packing/320-continue.png`（121）、`docs/review/route/packing/320-depart.png`（148）、`docs/review/route/packing/320-empty.png`（166）、`docs/review/route/packing/320-frame-off.png`（202）、`docs/review/route/packing/320-hatch-off.png`（184）、`docs/review/route/packing/320-lights-off.png`（175）、`docs/review/route/packing/320-ramp-off.png`（193）、`docs/review/route/packing/320-seam-1.png`（130）、`docs/review/route/packing/320-seam-2.png`（139）、`docs/review/route/packing/320-three-digits.png`（157）、`docs/review/route/packing/390-continue.png`（31）、`docs/review/route/packing/390-depart.png`（58）、`docs/review/route/packing/390-empty.png`（76）、`docs/review/route/packing/390-frame-off.png`（112）、`docs/review/route/packing/390-hatch-off.png`（94）、`docs/review/route/packing/390-lights-off.png`（85）、`docs/review/route/packing/390-ramp-off.png`（103）、`docs/review/route/packing/390-seam-1.png`（40）、`docs/review/route/packing/390-seam-2.png`（49）、`docs/review/route/packing/390-three-digits.png`（67）、`docs/review/route/packing/full-three-tiles.png`（220）、`docs/review/route/packing/scene-three-tiles.png`（211） |
| `docs/review/route/packing/index.html` | **未提交 ??** | `docs/review/route/packing/320-continue.png`（10）、`docs/review/route/packing/320-depart.png`（12）、`docs/review/route/packing/320-frame-off.png`（14）、`docs/review/route/packing/320-hatch-off.png`（14）、`docs/review/route/packing/320-lights-off.png`（14）、`docs/review/route/packing/320-ramp-off.png`（14）、`docs/review/route/packing/320-three-digits.png`（12）、`docs/review/route/packing/390-badge-detail.png`（16）、`docs/review/route/packing/390-continue.png`（10）、`docs/review/route/packing/390-depart.png`（12）、`docs/review/route/packing/390-empty.png`（14）、`docs/review/route/packing/390-seam-1.png`（16）、`docs/review/route/packing/390-seam-2.png`（16）、`docs/review/route/packing/full-three-tiles.png`（17）、`docs/review/route/packing/packing-320x568-compare.png`（6）、`docs/review/route/packing/packing-390x844-compare.png`（6）、`docs/review/route/packing/scene-three-tiles.png`（17） |
| `docs/review/route/packing/p4/README.md` | **未提交 ??** | `docs/review/route/packing/p4/packing-A-renderer-fixture-320x568-three-digits.png`（12）、`docs/review/route/packing/p4/packing-A-web-320x568-resume.png`（8）、`docs/review/route/packing/p4/packing-A-web-390x844-resume.png`（7）、`docs/review/route/packing/p4/packing-A-wechat-adapter-320x568-depart.png`（10）、`docs/review/route/packing/p4/packing-A-wechat-adapter-320x568-resume.png`（10）、`docs/review/route/packing/p4/packing-A-wechat-adapter-390x844-resume.png`（9）、`docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-first-limit.png`（11）、`docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-hit-edge.png`（11）、`docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-last-limit.png`（11）、`docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-real-checkpoint24.png`（10）、`docs/review/route/packing/p4/packing-D-wechat-adapter-320x568-seam-1.png`（11） |
| `docs/review/route/packing/p5/README.md` | **未提交 ??** | `docs/review/route/packing/p5/320-p18-advance.png`（11）、`docs/review/route/packing/p5/320-p24-advance.png`（12）、`docs/review/route/packing/p5/320-p24-close.png`（13）、`docs/review/route/packing/p5/320-p24-reduced-stable.png`（15）、`docs/review/route/packing/p5/320-p24-stable.png`（14）、`docs/review/route/packing/p5/390-p18-advance.png`（11）、`docs/review/route/packing/p5/390-p24-advance.png`（12）、`docs/review/route/packing/p5/390-p24-close.png`（13）、`docs/review/route/packing/p5/390-p24-reduced-stable.png`（15）、`docs/review/route/packing/p5/390-p24-stable.png`（14）、`docs/review/route/packing/p5/packing-route-p5-reduced.png`（17）、`docs/review/route/packing/p5/packing-route-p5-synced.mp4`（7） |
| `docs/review/route/packing/p5/report.json` | **未提交 ??** | `docs/review/route/packing/p5/320-p18-advance.png`（10）、`docs/review/route/packing/p5/320-p24-advance.png`（14）、`docs/review/route/packing/p5/320-p24-close.png`（15）、`docs/review/route/packing/p5/320-p24-reduced-stable.png`（18）、`docs/review/route/packing/p5/320-p24-stable.png`（16）、`docs/review/route/packing/p5/390-p18-advance.png`（9）、`docs/review/route/packing/p5/390-p24-advance.png`（11）、`docs/review/route/packing/p5/390-p24-close.png`（12）、`docs/review/route/packing/p5/390-p24-reduced-stable.png`（17）、`docs/review/route/packing/p5/390-p24-stable.png`（13） |
| `docs/review/settings/README.md` | **未提交 ??** | `docs/review/settings/wechat-art/gameplay-settings-panel-8k.png`（31） |
| `docs/superpowers/plans/2026-11-11-star-chart-puzzle-planning.md` | 跟踪 | `docs/game-design/gameplay/star-chart-puzzle/planning`（222）、`docs/review`（30,213） |
| `godot/tools/design_wireframes.py` | **未提交 ??** | `docs/game-design`（13） |
| `progress.md` | **未提交 M** | `demo/tests`（13）、`docs/game-design`（3,5,176）、`docs/review`（167,176）、`docs/review/home/design-atlas`（330）、`docs/review/home/runtime`（330） |

</details>

<details>
<summary>审计前已删除的候选范围路径</summary>

这些状态来自审计开始前，按当前快照不计释放，也不恢复。

| 原路径 | 状态 |
| --- | --- |
| `demo/tests/route-design-atlas.mjs` | **未提交 D** |
| `docs/game-design/home/concepts/README.md` | **未提交 D** |
| `docs/game-design/home/concepts/clean-lobby.png` | **未提交 D** |
| `docs/game-design/home/concepts/gameplay-hero-variants.png` | **未提交 D** |
| `docs/game-design/home/gameplay-hero.md` | **未提交 D** |
| `docs/game-design/home/implementation/320-chapter.png` | **未提交 D** |
| `docs/game-design/home/implementation/320-complete.png` | **未提交 D** |
| `docs/game-design/home/implementation/320-new.png` | **未提交 D** |
| `docs/game-design/home/implementation/320-progress.png` | **未提交 D** |
| `docs/game-design/home/implementation/320-protected.png` | **未提交 D** |
| `docs/game-design/home/implementation/320-settings.png` | **未提交 D** |
| `docs/game-design/home/implementation/320-warning.png` | **未提交 D** |
| `docs/game-design/home/implementation/390-chapter.png` | **未提交 D** |
| `docs/game-design/home/implementation/390-complete.png` | **未提交 D** |
| `docs/game-design/home/implementation/390-new.png` | **未提交 D** |
| `docs/game-design/home/implementation/390-progress.png` | **未提交 D** |
| `docs/game-design/home/implementation/390-protected.png` | **未提交 D** |
| `docs/game-design/home/implementation/390-settings.png` | **未提交 D** |
| `docs/game-design/home/implementation/390-warning.png` | **未提交 D** |
| `docs/game-design/home/implementation/430-chapter.png` | **未提交 D** |
| `docs/game-design/home/implementation/430-complete.png` | **未提交 D** |
| `docs/game-design/home/implementation/430-new.png` | **未提交 D** |
| `docs/game-design/home/implementation/430-progress.png` | **未提交 D** |
| `docs/game-design/home/implementation/430-protected.png` | **未提交 D** |
| `docs/game-design/home/implementation/430-settings.png` | **未提交 D** |
| `docs/game-design/home/implementation/430-warning.png` | **未提交 D** |
| `docs/game-design/home/implementation/index.html` | **未提交 D** |
| `docs/game-design/home/implementation/states.json` | **未提交 D** |
| `docs/game-design/home/implementation/verification.json` | **未提交 D** |
| `docs/game-design/home/index.html` | **未提交 D** |
| `docs/game-design/home/runtime/README.md` | **未提交 D** |
| `docs/game-design/home/runtime/cover.json` | **未提交 D** |
| `docs/game-design/home/runtime/cover.png` | **未提交 D** |
| `docs/game-design/home/runtime/index.html` | **未提交 D** |
| `docs/game-design/home/runtime/manifest.json` | **未提交 D** |
| `docs/game-design/home/runtime/screenshots/320-home-chapter.png` | **未提交 D** |
| `docs/game-design/home/runtime/screenshots/320-home-complete.png` | **未提交 D** |
| `docs/game-design/home/runtime/screenshots/320-home-living.png` | **未提交 D** |
| `docs/game-design/home/runtime/screenshots/320-home-progress.png` | **未提交 D** |
| `docs/game-design/home/runtime/screenshots/320-home-save-protected.png` | **未提交 D** |
| `docs/game-design/home/runtime/screenshots/320-home.png` | **未提交 D** |
| `docs/game-design/home/runtime/screenshots/390-home-chapter.png` | **未提交 D** |
| `docs/game-design/home/runtime/screenshots/390-home-complete.png` | **未提交 D** |
| `docs/game-design/home/runtime/screenshots/390-home-living.png` | **未提交 D** |
| `docs/game-design/home/runtime/screenshots/390-home-progress.png` | **未提交 D** |
| `docs/game-design/home/runtime/screenshots/390-home-save-protected.png` | **未提交 D** |
| `docs/game-design/home/runtime/screenshots/390-home.png` | **未提交 D** |
| `docs/game-design/home/runtime/sizes-sheet.png` | **未提交 D** |
| `docs/game-design/home/runtime/states-sheet.png` | **未提交 D** |
| `docs/game-design/route/concepts/README.md` | **未提交 D** |
| `docs/game-design/route/concepts/bridge-workshop-selected.png` | **未提交 D** |
| `docs/game-design/route/concepts/index.html` | **未提交 D** |
| `docs/game-design/route/concepts/overview.png` | **未提交 D** |
| `docs/game-design/route/concepts/packing-selected.png` | **未提交 D** |
| `docs/game-design/route/concepts/sizes-sheet.png` | **未提交 D** |
| `docs/game-design/route/concepts/star-chart-puzzle-selected.png` | **未提交 D** |
| `docs/game-design/route/concepts/star-chart-puzzle-small.png` | **未提交 D** |
| `docs/game-design/route/concepts/star-letter-weaving-selected.png` | **未提交 D** |
| `docs/game-design/route/concepts/starport-convoy-selected.png` | **未提交 D** |
| `docs/game-design/route/cover.json` | **未提交 D** |
| `docs/game-design/route/cover.png` | **未提交 D** |
| `docs/game-design/route/gameplays-sheet.png` | **未提交 D** |
| `docs/game-design/route/index.html` | **未提交 D** |
| `docs/game-design/route/manifest.json` | **未提交 D** |
| `docs/game-design/route/screenshots/320-bridge-workshop-selected.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-packing-selected.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-route-1.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-route-5.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-route-6.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-route-focus.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-route-fresh.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-route-hierarchy.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-route-locked.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-route-progress.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-route-ring.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-route-spacing.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-route-status.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-star-chart-puzzle-selected.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-star-letter-weaving-selected.png` | **未提交 D** |
| `docs/game-design/route/screenshots/320-starport-convoy-selected.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-bridge-workshop-selected.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-packing-selected.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-route-1.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-route-5.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-route-6.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-route-focus.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-route-fresh.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-route-hierarchy.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-route-locked.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-route-progress.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-route-ring.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-route-spacing.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-route-status.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-star-chart-puzzle-selected.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-star-letter-weaving-selected.png` | **未提交 D** |
| `docs/game-design/route/screenshots/390-starport-convoy-selected.png` | **未提交 D** |
| `docs/game-design/route/sizes-sheet.png` | **未提交 D** |
| `docs/game-design/route/states-sheet.png` | **未提交 D** |
| `spikes/wechat-minigame/linked-assets/assets/crew-family/A.png` | **未提交 D** |
| `spikes/wechat-minigame/linked-assets/assets/crew-family/B.png` | **未提交 D** |
| `spikes/wechat-minigame/linked-assets/assets/crew-family/C.png` | **未提交 D** |
| `spikes/wechat-minigame/linked-assets/assets/crew-family/D.png` | **未提交 D** |
| `spikes/wechat-minigame/linked-assets/assets/crew-family/E.png` | **未提交 D** |
| `spikes/wechat-minigame/linked-assets/assets/crew-family/F.png` | **未提交 D** |
| `spikes/wechat-minigame/linked-assets/assets/crew-family/G.png` | **未提交 D** |
| `spikes/wechat-minigame/linked-assets/assets/crew-l-sample/turn-0.png` | **未提交 D** |
| `spikes/wechat-minigame/linked-assets/assets/crew-l-sample/turn-1.png` | **未提交 D** |
| `spikes/wechat-minigame/linked-assets/assets/crew-l-sample/turn-2.png` | **未提交 D** |
| `spikes/wechat-minigame/linked-assets/assets/crew-l-sample/turn-3.png` | **未提交 D** |
| `spikes/wechat-minigame/linked-assets/assets/linked-materials/hull-wide-short.png` | **未提交 D** |
| `spikes/wechat-minigame/linked-assets/assets/linked-materials/hull-wide.png` | **未提交 D** |
| `spikes/wechat-minigame/linked-assets/assets/linked-materials/navigation-controls.png` | **未提交 D** |

</details>

## 附录 D · 档 4 保护路径、用途和调用点

以下是阶段 0 审计快照。现行来源见[阶段 1B-lite 单源收拢记录](#阶段-1b-lite-单源收拢记录)。

<details>
<summary>`demo/` · 83 件，2,120,648 B（2.12 MB），15 件未提交，0 件忽略</summary>

| 保留路径 | 字节 | mtime | Git | 用途与调用证据 |
| --- | --- | --- | --- | --- |
| `demo/art-assets.js` | 2,987 | 2026-11-09 13:04 | 跟踪 | 设置导出配方导入 ← `demo/journal-art.js`、同步流程 ESM 依赖 ← `demo/journal-art.js`、同步流程 ESM 依赖 ← `demo/linked-materials.js` |
| `demo/assets/packing/cabin/single-shell.png` | 214,099 | 2026-11-09 12:29 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `demo/assets/packing/cabin/wide-shell.png` | 222,217 | 2026-11-09 12:29 | 跟踪 | 同步读入或验签、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55`、`godot/assets/manifest.json → packing-play/wide-shell.png` |
| `demo/assets/packing/manifest.json` | 78,693 | 2026-11-09 12:29 | 跟踪 | 六份船舱复制资源的前置配方与来源链 ← `assets/art/build-packing.mjs` |
| `demo/assets/packing/partners/cloth.png` | 1,280 | 2026-11-09 12:29 | 跟踪 | 同步读入或验签、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55`、`godot/assets/manifest.json → packing-play/cloth.png` |
| `demo/assets/packing/ui/leather-button.png` | 66,062 | 2026-11-09 12:29 | 跟踪 | 同步读入或验签、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55`、`godot/assets/manifest.json → packing-play/leather.png` |
| `demo/assets/packing/ui/packing-journal.ttf` | 242,712 | 2026-11-09 12:29 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → packing-play/journal.ttf` |
| `demo/assets/packing/ui/paper-panel.png` | 24,900 | 2026-11-09 12:29 | 跟踪 | 同步读入或验签、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55`、`godot/assets/manifest.json → packing-play/paper.png` |
| `demo/assets/packing/ui/pocket-panel.png` | 88,980 | 2026-11-09 12:29 | 跟踪 | 同步读入或验签、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55`、`godot/assets/manifest.json → packing-play/pocket.png` |
| `demo/assets/star-letter-weaving/card-back-stars.jpg` | 130,515 | 2026-11-12 16:47 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/read-night-stars.jpg` |
| `demo/assets/star-letter-weaving/envelope-emblem.jpg` | 141,579 | 2026-11-12 16:47 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/envelope-emblem.jpg` |
| `demo/assets/star-letter-weaving/manifest.json` | 6,888 | 2026-11-13 12:01 | 跟踪 | 三份星讯 JPEG 的裁切原件与版权记录 ← `demo/assets/star-letter-weaving/manifest.json` |
| `demo/assets/star-letter-weaving/warm-paper.jpg` | 99,800 | 2026-11-12 16:47 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → guides/warm-paper.jpg` |
| `demo/canvas-path.js` | 3,669 | 2026-10-20 09:13 | 跟踪 | 同步流程 ESM 依赖 ← `demo/crew-surface.js`、同步流程 ESM 依赖 ← `demo/journal-ui.js`、同步流程 ESM 依赖 ← `demo/linked-clutch.js`、同步流程 ESM 依赖 ← `demo/linked-dock.js`、同步流程 ESM 依赖 ← `demo/linked-feel.js`、同步流程 ESM 依赖 ← `demo/linked-hint-ui.js`、同步流程 ESM 依赖 ← `demo/linked-materials.js`、同步流程 ESM 依赖 ← `demo/packing-hangar.js`、同步流程 ESM 依赖 ← `demo/packing-route-badges.js`、同步流程 ESM 依赖 ← `demo/packing-route-trim.js`、同步流程 ESM 依赖 ← `demo/packing-route.js`、同步流程 ESM 依赖 ← `demo/render.js`、同步流程 ESM 依赖 ← `demo/resource-loading.js`、同步流程 ESM 依赖 ← `demo/settings-panel.js`、轮廓方法 ← `demo/packing-route-badges.js:3` |
| `demo/core.js` | 15,263 | 2026-11-09 13:04 | 跟踪 | 同步流程 ESM 依赖 ← `demo/journal-collections.js`、同步流程 ESM 依赖 ← `demo/journal-ui.js`、同步流程 ESM 依赖 ← `demo/linked-clutch.js`、同步流程 ESM 依赖 ← `demo/linked-feel.js`、同步流程 ESM 依赖 ← `demo/linked-guide.js`、同步流程 ESM 依赖 ← `demo/linked-hint-ui.js`、同步流程 ESM 依赖 ← `demo/linked-hint.js`、同步流程 ESM 依赖 ← `demo/linked-ui.js`、同步流程 ESM 依赖 ← `demo/packing-route.js`、同步流程 ESM 依赖 ← `demo/packing-storage.js`、同步流程 ESM 依赖 ← `demo/packing-view.js`、同步流程 ESM 依赖 ← `demo/render.js`、同步流程 ESM 依赖 ← `demo/storage.js` |
| `demo/crew-family-data.js` | 2,698 | 2026-10-23 22:23 | 跟踪 | 同步流程 ESM 依赖 ← `demo/crew-family-materials.js` |
| `demo/crew-family-materials.js` | 2,328 | 2026-10-25 17:37 | 跟踪 | 同步流程 ESM 依赖 ← `demo/linked-creature.js`、同步流程 ESM 依赖 ← `demo/linked-materials.js` |
| `demo/crew-l-sample.js` | 2,047 | 2026-10-23 22:23 | 跟踪 | 同步流程 ESM 依赖 ← `demo/linked-creature.js`、同步流程 ESM 依赖 ← `demo/linked-materials.js` |
| `demo/crew-surface.js` | 4,433 | 2026-10-25 17:52 | 跟踪 | 同步流程 ESM 依赖 ← `demo/crew-family-materials.js`、同步流程 ESM 依赖 ← `demo/crew-l-sample.js`、同步流程 ESM 依赖 ← `demo/linked-creature.js` |
| `demo/fusion-lab/signal-rules.js` | 7,914 | 2026-11-10 23:12 | 跟踪 | 同步流程 ESM 依赖 ← `demo/phase-one/signal-levels.js`、同步流程 ESM 依赖 ← `demo/phase-one/signal-levels/s05-s07.js`、同步流程 ESM 依赖 ← `demo/phase-one/signal-levels/s08-s11.js`、同步流程 ESM 依赖 ← `demo/phase-one/signal-levels/s12-s14.js`、同步流程 ESM 依赖 ← `demo/phase-one/signal-levels/s15-s18.js`、同步流程 ESM 依赖 ← `demo/phase-one/signal-levels/s19-s22.js` |
| `demo/journal-art.js` | 6,243 | 2026-11-20 21:49 | **未提交 M** | 设置导出配方导入 ← `[eval1]`、同步流程 ESM 依赖 ← `demo/journal-collections.js`、同步流程 ESM 依赖 ← `demo/journal-ui.js`、同步流程 ESM 依赖 ← `demo/resource-loading.js` |
| `demo/journal-atmosphere.js` | 12,183 | 2026-10-29 20:45 | 跟踪 | 同步流程 ESM 依赖 ← `demo/journal-ui.js`、同步流程 ESM 依赖 ← `demo/packing-draw.js`、同步流程 ESM 依赖 ← `demo/render.js` |
| `demo/journal-collections.js` | 21,139 | 2026-10-28 20:46 | 跟踪 | 同步流程 ESM 依赖 ← `demo/journal-ui.js` |
| `demo/journal-home-view.js` | 6,687 | 2026-11-09 13:04 | 跟踪 | 同步流程 ESM 依赖 ← `demo/journal-ui.js` |
| `demo/journal-home.js` | 6,772 | 2026-11-09 15:47 | 跟踪 | 同步流程 ESM 依赖 ← `demo/journal-home-view.js` |
| `demo/journal-navigation.js` | 1,211 | 2026-10-30 10:32 | 跟踪 | 同步流程 ESM 依赖 ← `demo/journal-ui.js`、同步流程 ESM 依赖 ← `demo/linked-ui.js`、同步流程 ESM 依赖 ← `demo/render.js` |
| `demo/journal-ui.js` | 50,993 | 2026-11-24 23:15 | **未提交 M** | 同步流程 ESM 依赖 ← `demo/render.js` |
| `demo/levels.js` | 8,997 | 2026-10-23 22:23 | 跟踪 | 同步流程 ESM 依赖 ← `demo/production-campaign.js`、同步流程 ESM 依赖 ← `demo/render.js`、同步流程 ESM 依赖 ← `demo/storage.js` |
| `demo/linked-campaign-data.js` | 11,596 | 2026-10-23 22:23 | 跟踪 | 同步流程 ESM 依赖 ← `demo/production-campaign.js` |
| `demo/linked-clutch.js` | 3,777 | 2026-10-28 08:42 | 跟踪 | 同步流程 ESM 依赖 ← `demo/journal-ui.js`、同步流程 ESM 依赖 ← `demo/linked-dock.js`、同步流程 ESM 依赖 ← `demo/linked-hint-ui.js`、同步流程 ESM 依赖 ← `demo/linked-ui.js` |
| `demo/linked-creature.js` | 1,545 | 2026-10-25 17:33 | 跟踪 | 同步流程 ESM 依赖 ← `demo/linked-ui.js` |
| `demo/linked-dock.js` | 5,900 | 2026-10-24 07:45 | 跟踪 | 同步流程 ESM 依赖 ← `demo/journal-ui.js`、同步流程 ESM 依赖 ← `demo/linked-ui.js` |
| `demo/linked-feel.js` | 10,454 | 2026-10-23 23:39 | 跟踪 | 同步流程 ESM 依赖 ← `demo/linked-ui.js`、同步流程 ESM 依赖 ← `demo/production-campaign.js` |
| `demo/linked-guide.js` | 4,662 | 2026-10-26 10:03 | 跟踪 | 同步流程 ESM 依赖 ← `demo/production-campaign.js` |
| `demo/linked-hint-ui.js` | 4,820 | 2026-10-28 15:31 | 跟踪 | 同步流程 ESM 依赖 ← `demo/linked-ui.js` |
| `demo/linked-hint.js` | 11,115 | 2026-11-09 13:04 | 跟踪 | 同步流程 ESM 依赖 ← `demo/linked-guide.js`、同步流程 ESM 依赖 ← `demo/production-campaign.js` |
| `demo/linked-materials.js` | 7,687 | 2026-11-09 13:04 | 跟踪 | 同步流程 ESM 依赖 ← `demo/linked-dock.js`、同步流程 ESM 依赖 ← `demo/linked-ui.js`、同步流程 ESM 依赖 ← `demo/render.js` |
| `demo/linked-ui.js` | 17,587 | 2026-11-09 13:04 | 跟踪 | 同步流程 ESM 依赖 ← `demo/production-campaign.js` |
| `demo/package.json` | 620 | 2026-10-20 08:47 | 跟踪 | Node ESM package scope ← `godot/tools/sync_assets.mjs:6–11` |
| `demo/packing-art.js` | 4,726 | 2026-11-09 12:29 | 跟踪 | 设置导出配方导入 ← `demo/journal-art.js`、同步流程 ESM 依赖 ← `demo/journal-art.js`、同步流程 ESM 依赖 ← `demo/journal-ui.js`、同步流程 ESM 依赖 ← `demo/packing-view.js`、同步流程 ESM 依赖 ← `demo/resource-loading.js` |
| `demo/packing-campaign.js` | 756 | 2026-11-23 19:09 | **未提交 M** | 同步流程 ESM 依赖 ← `godot/tools/sync_assets.mjs`、`godot/assets/manifest.json → packing-route/catalog.tres` |
| `demo/packing-draw.js` | 41,052 | 2026-11-23 19:10 | **未提交 M** | 同步流程 ESM 依赖 ← `demo/packing-view.js` |
| `demo/packing-hangar.js` | 4,408 | 2026-11-23 19:05 | **未提交 ??** | 同步流程 ESM 依赖 ← `demo/packing-draw.js`、同步流程 ESM 依赖 ← `demo/resource-loading.js` |
| `demo/packing-plush.js` | 8,746 | 2026-11-09 13:04 | 跟踪 | 同步流程 ESM 依赖 ← `demo/packing-draw.js`、同步流程 ESM 依赖 ← `demo/packing-view.js` |
| `demo/packing-route-badges.js` | 7,625 | 2026-11-24 23:15 | **未提交 ??** | 同步流程 ESM 依赖 ← `demo/packing-route.js`、绘制五态徽章 ← `godot/tools/export_packing_route_ui.mjs:5` |
| `demo/packing-route-spine-data.js` | 10,622 | 2026-11-24 23:14 | **未提交 ??** | 同步流程 ESM 依赖 ← `demo/packing-route-spine.js` |
| `demo/packing-route-spine.js` | 5,091 | 2026-11-24 23:22 | **未提交 ??** | 同步流程 ESM 依赖 ← `demo/packing-route.js`、同步流程 ESM 依赖 ← `demo/resource-loading.js` |
| `demo/packing-route-trim.js` | 6,427 | 2026-11-24 22:13 | **未提交 ??** | 同步流程 ESM 依赖 ← `demo/packing-route.js` |
| `demo/packing-route.js` | 12,127 | 2026-11-24 23:15 | **未提交 ??** | 同步流程 ESM 依赖 ← `demo/journal-ui.js`、同步流程 ESM 依赖 ← `demo/resource-loading.js` |
| `demo/packing-storage.js` | 12,942 | 2026-11-09 21:17 | 跟踪 | 同步流程 ESM 依赖 ← `demo/packing-campaign.js` |
| `demo/packing-view.js` | 9,446 | 2026-11-23 19:13 | **未提交 M** | 同步流程 ESM 依赖 ← `demo/render.js` |
| `demo/phase-one/bridge-levels.js` | 4,074 | 2026-11-09 12:29 | 跟踪 | 同步流程 ESM 依赖 ← `godot/tools/sync_assets.mjs`、同步读入或验签、`godot/assets/manifest.json → bridge-play/levels.tres` |
| `demo/phase-one/route-data.js` | 28,246 | 2026-11-10 17:57 | 跟踪 | 同步流程 ESM 依赖 ← `godot/tools/sync_assets.mjs`、`godot/assets/manifest.json → stations/bridge.tres`、`godot/assets/manifest.json → stations/chart.tres`、`godot/assets/manifest.json → stations/convoy.tres`、`godot/assets/manifest.json → stations/signal.tres` |
| `demo/phase-one/signal-levels.js` | 8,406 | 2026-11-10 23:21 | 跟踪 | 同步流程 ESM 依赖 ← `godot/tools/sync_assets.mjs`、`godot/assets/manifest.json → signal-play/s01.tres` |
| `demo/phase-one/signal-levels/s05-s07.js` | 6,714 | 2026-11-10 23:11 | 跟踪 | 同步流程 ESM 依赖 ← `demo/phase-one/signal-levels.js` |
| `demo/phase-one/signal-levels/s08-s11.js` | 17,805 | 2026-11-10 23:18 | 跟踪 | 同步流程 ESM 依赖 ← `demo/phase-one/signal-levels.js` |
| `demo/phase-one/signal-levels/s12-s14.js` | 13,567 | 2026-11-10 23:11 | 跟踪 | 同步流程 ESM 依赖 ← `demo/phase-one/signal-levels.js` |
| `demo/phase-one/signal-levels/s15-s18.js` | 18,245 | 2026-11-10 23:11 | 跟踪 | 同步流程 ESM 依赖 ← `demo/phase-one/signal-levels.js` |
| `demo/phase-one/signal-levels/s19-s22.js` | 19,668 | 2026-11-10 23:11 | 跟踪 | 同步流程 ESM 依赖 ← `demo/phase-one/signal-levels.js` |
| `demo/production-campaign.js` | 2,646 | 2026-11-09 13:04 | 跟踪 | 同步流程 ESM 依赖 ← `demo/packing-campaign.js`、同步流程 ESM 依赖 ← `demo/packing-storage.js` |
| `demo/relay-campaign-data.js` | 12,734 | 2026-10-23 22:49 | 跟踪 | 同步流程 ESM 依赖 ← `demo/production-campaign.js` |
| `demo/render.js` | 41,404 | 2026-11-24 23:17 | **未提交 M** | 同步流程 ESM 依赖 ← `demo/linked-hint-ui.js` |
| `demo/resource-loading.js` | 7,900 | 2026-11-24 23:15 | **未提交 M** | 同步流程 ESM 依赖 ← `demo/render.js` |
| `demo/settings-art.js` | 1,762 | 2026-11-20 21:49 | **未提交 ??** | 设置导出配方导入 ← `demo/journal-art.js`、同步流程 ESM 依赖 ← `demo/journal-art.js`、同步流程 ESM 依赖 ← `demo/render.js`、同步流程 ESM 依赖 ← `demo/resource-loading.js` |
| `demo/settings-panel.js` | 11,689 | 2026-11-21 08:40 | **未提交 ??** | 同步流程 ESM 依赖 ← `demo/render.js` |
| `demo/star-chart-puzzle/art.js` | 4,907 | 2026-11-15 20:18 | 跟踪 | 同步流程 ESM 依赖 ← `godot/tools/sync_assets.mjs`、同步读入或验签、`godot/assets/manifest.json → chart-play/catalog.tres` |
| `demo/starport-convoy/art.js` | 5,407 | 2026-11-09 12:29 | 跟踪 | 星港在用字体当前字形扫描输入 ← `demo/tools/build-starport-convoy-font.py:10–15` |
| `demo/starport-convoy/audio.js` | 5,407 | 2026-11-09 12:29 | 跟踪 | 星港在用字体当前字形扫描输入 ← `demo/tools/build-starport-convoy-font.py:10–15` |
| `demo/starport-convoy/boot.js` | 502 | 2026-11-09 12:29 | 跟踪 | 星港在用字体当前字形扫描输入 ← `demo/tools/build-starport-convoy-font.py:10–15` |
| `demo/starport-convoy/index.html` | 12,702 | 2026-11-09 12:29 | 跟踪 | 星港在用字体当前字形扫描输入 ← `demo/tools/build-starport-convoy-font.py:10–15` |
| `demo/starport-convoy/levels.js` | 22,655 | 2026-11-09 12:29 | 跟踪 | 同步流程 ESM 依赖 ← `godot/tools/export_convoy_catalog.mjs`、同步读入或验签、星港在用字体当前字形扫描输入 ← `demo/tools/build-starport-convoy-font.py:10–15`、`godot/assets/manifest.json → convoy-play/levels.tres` |
| `demo/starport-convoy/model.js` | 10,686 | 2026-11-09 12:29 | 跟踪 | 同步读入或验签、星港在用字体当前字形扫描输入 ← `demo/tools/build-starport-convoy-font.py:10–15`、`godot/assets/manifest.json → convoy-play/levels.tres` |
| `demo/starport-convoy/play.js` | 30,762 | 2026-11-09 12:29 | 跟踪 | 星港在用字体当前字形扫描输入 ← `demo/tools/build-starport-convoy-font.py:10–15` |
| `demo/starport-convoy/preferences.js` | 1,691 | 2026-11-09 12:29 | 跟踪 | 星港在用字体当前字形扫描输入 ← `demo/tools/build-starport-convoy-font.py:10–15` |
| `demo/starport-convoy/renderer.js` | 11,357 | 2026-11-09 12:29 | 跟踪 | 星港在用字体当前字形扫描输入 ← `demo/tools/build-starport-convoy-font.py:10–15` |
| `demo/starport-convoy/storage.js` | 2,361 | 2026-11-09 12:29 | 跟踪 | 同步读入或验签、星港在用字体当前字形扫描输入 ← `demo/tools/build-starport-convoy-font.py:10–15`、`godot/assets/manifest.json → convoy-play/levels.tres` |
| `demo/storage.js` | 6,493 | 2026-11-09 13:04 | 跟踪 | 同步流程 ESM 依赖 ← `demo/journal-home.js`、同步流程 ESM 依赖 ← `demo/journal-ui.js`、同步流程 ESM 依赖 ← `demo/packing-route.js`、同步流程 ESM 依赖 ← `demo/packing-storage.js` |
| `demo/tests/fixtures/levels-31-40.json` | 52,073 | 2026-10-26 10:11 | 跟踪 | P31–40 金标夹具 ← `godot/tests/packing_attempt_test.gd:77 / godot/tests/packing_motion_test.gd:206` |
| `demo/tools/build-starport-convoy-font.py` | 2,025 | 2026-11-09 12:29 | 跟踪 | 星港在用字体当前字形扫描输入 ← `demo/tools/build-starport-convoy-font.py:10–15` |
| `demo/tools/star-chart-puzzle-planning/export-data.mjs` | 9,387 | 2026-11-14 23:52 | 跟踪 | 星图草图 ESM 依赖、星图规划导出器实际读取 |
| `demo/tools/star-chart-puzzle-planning/planning-panels.mjs` | 11,472 | 2026-11-15 19:19 | 跟踪 | 星图草图 ESM 依赖 ← `demo/tools/star-chart-puzzle-planning/export-data.mjs`、星图规划导出器实际读取 |
| `demo/tools/star-chart-puzzle-planning/render.py` | 45,829 | 2026-11-15 19:54 | 跟踪 | 星图规划导出器实际读取 |
| `demo/transfer-campaign-data.js` | 13,052 | 2026-10-24 00:17 | 跟踪 | 同步流程 ESM 依赖 ← `demo/production-campaign.js` |

</details>

<details>
<summary>`assets/art/` · 122 件，92,582,946 B（92.58 MB），50 件未提交，0 件忽略</summary>

| 保留路径 | 字节 | mtime | Git | 用途与调用证据 |
| --- | --- | --- | --- | --- |
| `assets/art/build-journal.mjs` | 5,670 | 2026-11-20 21:49 | **未提交 M** | 生产 settings PNG 的批量导出器 ← `assets/art/build-journal.mjs:12–24` |
| `assets/art/build-packing.mjs` | 10,964 | 2026-11-09 13:04 | 跟踪 | 船舱复制资源的源产物导出器 ← `demo/assets/packing/manifest.json` |
| `assets/art/journal-native/crumpled-paper.jpg` | 57,028 | 2026-11-20 21:49 | 跟踪 | 来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json` |
| `assets/art/journal-native/manifest.json` | 27,783 | 2026-11-20 21:49 | **未提交 M** | settings 输出来源和哈希合同 ← `assets/art/build-journal.mjs:62–68` |
| `assets/art/journal-native/play-sky.jpg` | 95,961 | 2026-11-20 21:49 | 跟踪 | 来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json` |
| `assets/art/journal-native/settings-compass-thumb.png` | 9,416 | 2026-11-20 21:49 | **未提交 ??** | 同步读入或验签、`godot/assets/manifest.json → settings-compass-thumb.png` |
| `assets/art/journal-native/settings-green-track.png` | 11,469 | 2026-11-20 21:49 | **未提交 ??** | 同步读入或验签、`godot/assets/manifest.json → settings-green-track.png` |
| `assets/art/journal-native/settings-restart.png` | 4,982 | 2026-11-20 21:49 | **未提交 ??** | 同步读入或验签、`godot/assets/manifest.json → settings-restart.png` |
| `assets/art/journal-native/settings-resume.png` | 8,028 | 2026-11-20 21:49 | **未提交 ??** | 同步读入或验签、`godot/assets/manifest.json → settings-resume.png` |
| `assets/art/journal-native/settings-rules.png` | 5,816 | 2026-11-20 21:49 | **未提交 ??** | 同步读入或验签、`godot/assets/manifest.json → settings-rules.png` |
| `assets/art/journal-native/settings-saddle-track.png` | 11,226 | 2026-11-20 21:49 | **未提交 ??** | 同步读入或验签、`godot/assets/manifest.json → settings-saddle-track.png` |
| `assets/art/journal-source/album/handmade/journal-paper.png` | 2,611,442 | 2026-10-27 14:38 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/album/handmade/mint-postcard.png` | 3,466,492 | 2026-10-27 14:38 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/album/handmade/planet-watercolors.png` | 3,688,852 | 2026-10-27 14:38 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/friends/handmade/crumpled-paper.png` | 2,955,323 | 2026-10-28 16:14 | 跟踪 | 来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/friends/handmade/journal-components.png` | 2,377,867 | 2026-10-27 19:07 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/friends/handmade/portraits/buddy-04.png` | 2,904,271 | 2026-10-27 20:55 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/friends/handmade/portraits/buddy-08.png` | 2,758,699 | 2026-10-27 20:55 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/friends/handmade/portraits/buddy-12.png` | 2,742,767 | 2026-10-27 20:55 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/friends/handmade/portraits/buddy-16.png` | 2,681,137 | 2026-10-27 20:55 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/friends/handmade/portraits/buddy-19.png` | 2,787,295 | 2026-10-27 20:55 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/friends/handmade/portraits/buddy-25.png` | 2,714,872 | 2026-10-27 20:55 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/friends/prompts.json` | 9,156 | 2026-10-28 22:17 | 跟踪 | 来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json` |
| `assets/art/journal-source/home/handmade/approved-lobby-reference.png` | 2,504,509 | 2026-11-09 13:04 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/home/handmade/approved-lobby-reference.source.json` | 245 | 2026-11-16 12:44 | **未提交 M** | 现有导出配方出处 ← `assets/art/build-journal.mjs:26–53` |
| `assets/art/journal-source/home/handmade/lobby-material-components.png` | 2,826,933 | 2026-11-09 13:04 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/home/handmade/lobby-material-components.source.json` | 1,479 | 2026-11-09 13:04 | 跟踪 | 现有导出配方出处 ← `assets/art/build-journal.mjs:26–53` |
| `assets/art/journal-source/home/handmade/working-dock/hero/audio/cloth.wav` | 8,684 | 2026-11-18 21:59 | **未提交 ??** | 同步读入或验签、`godot/assets/manifest.json → packing-play/cloth.wav` |
| `assets/art/journal-source/home/handmade/working-dock/life/OFL.txt` | 4,350 | 2026-11-18 13:14 | **未提交 ??** | 大厅字形原件的来源与许可 ← `godot/tools/sync_assets.mjs:127`、随字体授权 ← `字体同目录 OFL` |
| `assets/art/journal-source/home/handmade/working-dock/life/dock-display.ttf` | 12,568 | 2026-11-18 13:14 | **未提交 ??** | 同步读入或验签、`godot/assets/manifest.json → dock-display.ttf` |
| `assets/art/journal-source/home/handmade/working-dock/life/manifest.json` | 8,111 | 2026-11-23 15:05 | **未提交 ??** | 大厅字形原件的来源与许可 ← `godot/tools/sync_assets.mjs:127` |
| `assets/art/journal-source/home/handmade/working-dock/life/source/font.json` | 466 | 2026-11-18 13:14 | **未提交 ??** | 大厅字形原件的来源与许可 ← `godot/tools/sync_assets.mjs:127` |
| `assets/art/journal-source/loading/brass-compass/type/arrival.ttf` | 11,336 | 2026-11-19 20:23 | **未提交 ??** | 同步读入或验签、`godot/assets/manifest.json → arrival.ttf` |
| `assets/art/journal-source/play/bridge-workshop/manifest.json` | 19,941 | 2026-11-14 19:03 | 跟踪 | 星图／设置共享字库「态」字供体 ← `assets/fonts/add-settings-glyph.py:15–24` |
| `assets/art/journal-source/play/bridge-workshop/production/bridge-journal.ttf` | 123,492 | 2026-11-14 19:03 | 跟踪 | 星图／设置共享字库「态」字供体 ← `assets/fonts/add-settings-glyph.py:15–24` |
| `assets/art/journal-source/play/bridge-workshop/production/guide-01-320.png` | 146,189 | 2026-11-14 19:03 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → guides/bridge-1.png` |
| `assets/art/journal-source/play/bridge-workshop/production/guide-02-320.png` | 144,681 | 2026-11-14 19:03 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → guides/bridge-2.png` |
| `assets/art/journal-source/play/bridge-workshop/production/guide-03-320.png` | 147,702 | 2026-11-14 19:03 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → guides/bridge-3.png` |
| `assets/art/journal-source/play/handmade/approved-dual.png` | 2,629,515 | 2026-10-27 18:29 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/play/handmade/single-ui.png` | 2,443,273 | 2026-10-27 18:33 | 跟踪 | 来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json` |
| `assets/art/journal-source/play/handmade/watercolor-sky.png` | 2,876,010 | 2026-10-27 18:38 | 跟踪 | 来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/play/packing/draw.mjs` | 27,232 | 2026-11-09 12:29 | 跟踪 | 船舱资源规则／起飞合成保全 ← `assets/art/build-packing.mjs:13–47` |
| `assets/art/journal-source/play/packing/drawing-contract.json` | 7,924 | 2026-11-09 12:29 | 跟踪 | 船舱资源规则／起飞合成保全 ← `assets/art/build-packing.mjs:13–47` |
| `assets/art/journal-source/play/packing/manifest.json` | 5,203 | 2026-11-09 13:04 | 跟踪 | 船舱资源规则／起飞合成保全 ← `assets/art/build-packing.mjs:13–47` |
| `assets/art/journal-source/play/packing/prompts.json` | 2,198 | 2026-11-09 12:29 | 跟踪 | 来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json`、来源清单 ← `demo/assets/packing/manifest.json`、现有导出配方出处 ← `assets/art/build-journal.mjs:26–53` |
| `assets/art/journal-source/play/packing/resource-spec.json` | 21,767 | 2026-11-09 12:29 | 跟踪 | 船舱资源规则／起飞合成保全 ← `assets/art/build-packing.mjs:13–47` |
| `assets/art/journal-source/play/packing/single-shell.png` | 1,692,630 | 2026-11-09 12:29 | 跟踪 | 来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json` |
| `assets/art/journal-source/play/packing/takeoff/README.md` | 3,185 | 2026-11-26 15:28 | **未提交 ??** | 船舱资源规则／起飞合成保全 ← `assets/art/build-packing.mjs:13–47` |
| `assets/art/journal-source/play/packing/takeoff/compose_takeoff.py` | 2,195 | 2026-11-26 15:22 | **未提交 ??** | 船舱资源规则／起飞合成保全 ← `assets/art/build-packing.mjs:13–47` |
| `assets/art/journal-source/play/packing/takeoff/ship_distant_single.png` | 41,171 | 2026-11-26 15:22 | **未提交 ??** | 同步读入或验签、`godot/assets/manifest.json → packing-play/ship_distant_single.png` |
| `assets/art/journal-source/play/packing/takeoff/ship_distant_wide.png` | 35,016 | 2026-11-26 15:22 | **未提交 ??** | 同步读入或验签、`godot/assets/manifest.json → packing-play/ship_distant_wide.png` |
| `assets/art/journal-source/play/packing/takeoff/sky_breakout.png` | 1,560,923 | 2026-11-26 15:18 | **未提交 ??** | 同步读入或验签、`godot/assets/manifest.json → packing-play/sky_breakout.png` |
| `assets/art/journal-source/play/packing/takeoff/steam_puff.png` | 21,487 | 2026-11-26 15:18 | **未提交 ??** | 同步读入或验签、`godot/assets/manifest.json → bridge-play/bridge_steam_puff.png`、`godot/assets/manifest.json → packing-play/steam_puff.png` |
| `assets/art/journal-source/play/packing/takeoff/takeoff.wav` | 132,044 | 2026-11-26 15:22 | **未提交 ??** | 同步读入或验签、`godot/assets/manifest.json → packing-play/takeoff.wav` |
| `assets/art/journal-source/play/packing/typography/packing-journal.ttf` | 242,712 | 2026-11-09 12:29 | 跟踪 | 来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json`、来源清单 ← `demo/assets/packing/manifest.json` |
| `assets/art/journal-source/play/packing/typography/source.json` | 7,193 | 2026-11-09 12:29 | 跟踪 | 来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json`、来源清单 ← `demo/assets/packing/manifest.json` |
| `assets/art/journal-source/play/packing/ui-materials.png` | 2,306,687 | 2026-11-09 12:29 | 跟踪 | 来源清单 ← `demo/assets/packing/manifest.json` |
| `assets/art/journal-source/play/packing/ui-materials.source.json` | 640 | 2026-11-09 12:29 | 跟踪 | 来源清单 ← `demo/assets/packing/manifest.json`、现有导出配方出处 ← `assets/art/build-journal.mjs:26–53` |
| `assets/art/journal-source/play/packing/wide-shell.png` | 2,010,464 | 2026-11-09 12:29 | 跟踪 | 来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json`、来源清单 ← `demo/assets/packing/manifest.json` |
| `assets/art/journal-source/play/prompts.json` | 2,947 | 2026-10-28 22:17 | 跟踪 | 来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json` |
| `assets/art/journal-source/play/star-chart-puzzle/cut-config.json` | 46,906 | 2026-11-09 12:29 | 跟踪 | 星图规划导出器实际读取、同步读入或验签、`godot/assets/manifest.json → chart-play/cut-config.json`、`godot/assets/manifest.json → chart-play/catalog.tres` |
| `assets/art/journal-source/play/star-chart-puzzle/design-data.mjs` | 28,786 | 2026-11-15 08:46 | 跟踪 | 星图草图 ESM 依赖 ← `assets/art/journal-source/play/star-chart-puzzle/design-validation.mjs`、星图草图 ESM 依赖 ← `demo/tools/star-chart-puzzle-planning/export-data.mjs`、星图规划导出器实际读取 |
| `assets/art/journal-source/play/star-chart-puzzle/design-transactions.mjs` | 9,649 | 2026-11-14 23:52 | 跟踪 | 星图草图 ESM 依赖 ← `demo/tools/star-chart-puzzle-planning/export-data.mjs`、星图规划导出器实际读取 |
| `assets/art/journal-source/play/star-chart-puzzle/design-validation.mjs` | 22,094 | 2026-11-14 13:09 | 跟踪 | 星图草图 ESM 依赖 ← `demo/tools/star-chart-puzzle-planning/export-data.mjs`、星图规划导出器实际读取 |
| `assets/art/journal-source/play/star-chart-puzzle/j01.png` | 2,958,131 | 2026-11-09 12:29 | 跟踪 | 星图草图实际读取 ← `godot/tools/star_chart_board_draft.py`、星图规划导出器实际读取、同步读入或验签、`godot/assets/manifest.json → chart-play/j01.png` |
| `assets/art/journal-source/play/star-chart-puzzle/j03.png` | 3,254,605 | 2026-11-09 12:29 | 跟踪 | 星图规划导出器实际读取、同步读入或验签、`godot/assets/manifest.json → chart-play/j03.png` |
| `assets/art/journal-source/play/star-chart-puzzle/j04.png` | 3,062,914 | 2026-11-09 12:29 | 跟踪 | 星图草图实际读取 ← `godot/tools/star_chart_board_draft.py`、星图规划导出器实际读取、同步读入或验签、`godot/assets/manifest.json → chart-play/j04.png` |
| `assets/art/journal-source/play/star-chart-puzzle/j07.png` | 3,058,434 | 2026-11-09 12:29 | 跟踪 | 星图草图实际读取 ← `godot/tools/star_chart_board_draft.py`、星图规划导出器实际读取、同步读入或验签、`godot/assets/manifest.json → chart-play/j07.png` |
| `assets/art/journal-source/play/star-chart-puzzle/j21.png` | 3,435,952 | 2026-11-09 12:29 | 跟踪 | 星图草图实际读取 ← `godot/tools/star_chart_board_draft.py`、星图规划导出器实际读取、同步读入或验签、`godot/assets/manifest.json → chart-play/j21.png` |
| `assets/art/journal-source/play/star-chart-puzzle/ui/journal.ttf` | 185,824 | 2026-11-15 08:52 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → chart-play/journal.ttf` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/README.md` | 5,345 | 2026-11-13 15:13 | 跟踪 | 星讯生产切件哈希与授权来源 ← `godot/tools/sync_assets.mjs:98–104,162` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/copper-clip.png` | 1,661 | 2026-11-13 10:06 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/copper-clip.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-disabled.png` | 3,646 | 2026-11-13 10:07 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/leather-tool-disabled.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool-pressed.png` | 5,019 | 2026-11-13 10:07 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/leather-tool-pressed.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/leather-tool.png` | 10,067 | 2026-11-13 10:07 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/leather-tool.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/manifest.json` | 8,529 | 2026-11-13 12:01 | 跟踪 | 星讯生产切件哈希与授权来源 ← `godot/tools/sync_assets.mjs:98–104,162` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-0-moon.png` | 1,598 | 2026-11-13 10:06 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/symbol-0-moon.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-1-sun.png` | 948 | 2026-11-13 10:06 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/symbol-1-sun.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-2-star.png` | 1,495 | 2026-11-13 10:06 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/symbol-2-star.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-3-waves.png` | 1,245 | 2026-11-13 10:06 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/symbol-3-waves.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-4-leaf.png` | 1,770 | 2026-11-13 10:06 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/symbol-4-leaf.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/symbol-5-diamond.png` | 1,251 | 2026-11-13 10:06 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/symbol-5-diamond.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-hint.png` | 2,238 | 2026-11-13 10:07 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/tool-hint.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-read.png` | 1,030 | 2026-11-13 10:06 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/tool-read.png` |
| `assets/art/journal-source/play/star-letter-weaving/finish-components/tool-undo.png` | 1,029 | 2026-11-13 10:06 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → signal-play/tool-undo.png` |
| `assets/art/journal-source/play/star-letter-weaving/review-materials.png` | 2,441,014 | 2026-11-12 13:58 | 跟踪 | 来源清单 ← `demo/assets/star-letter-weaving/manifest.json` |
| `assets/art/journal-source/play/star-letter-weaving/review-materials.prompt.md` | 2,124 | 2026-11-12 16:51 | 跟踪 | 来源清单 ← `demo/assets/star-letter-weaving/manifest.json` |
| `assets/art/journal-source/route/handmade/components.png` | 620,315 | 2026-10-27 21:14 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/route/handmade/islands.png` | 2,794,237 | 2026-10-27 21:14 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/route/handmade/ring-planet.png` | 1,569,987 | 2026-10-27 21:27 | 跟踪 | 生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/settings/asset-manifest.json` | 13,035 | 2026-11-25 20:50 | **未提交 M** | 设置切件与取样母版 ← `demo/settings-art.js:1–17` |
| `assets/art/journal-source/settings/handmade/action-book.webp` | 53,962 | 2026-11-20 21:32 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json`、来源清单 ← `assets/art/journal-native/manifest.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/settings/handmade/action-restart.webp` | 51,744 | 2026-11-20 21:32 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json`、来源清单 ← `assets/art/journal-native/manifest.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/settings/handmade/action-rocket.webp` | 47,606 | 2026-11-20 21:32 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json`、来源清单 ← `assets/art/journal-native/manifest.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/settings/handmade/brass-lever-handle.webp` | 58,392 | 2026-11-20 16:20 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json` |
| `assets/art/journal-source/settings/handmade/brass-lever-mount.webp` | 103,104 | 2026-11-20 16:20 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json` |
| `assets/art/journal-source/settings/handmade/close-key.webp` | 6,874 | 2026-11-20 14:45 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/settings/handmade/compass-frame.webp` | 200,344 | 2026-11-20 14:38 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json` |
| `assets/art/journal-source/settings/handmade/compass-plaque.webp` | 36,226 | 2026-11-20 14:38 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/settings/handmade/compass-primary.webp` | 42,634 | 2026-11-20 14:38 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/settings/handmade/compass-secondary.webp` | 21,310 | 2026-11-20 14:38 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/settings/handmade/compass-switch-thumb.webp` | 58,816 | 2026-11-20 17:27 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json`、来源清单 ← `assets/art/journal-native/manifest.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/settings/handmade/compass-switches.webp` | 33,796 | 2026-11-20 14:45 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json` |
| `assets/art/journal-source/settings/handmade/controls.png` | 1,684,382 | 2026-10-27 22:01 | 跟踪 | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/settings/handmade/dock-clipboard.webp` | 464,198 | 2026-11-20 13:22 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json` |
| `assets/art/journal-source/settings/handmade/green-switch-track.webp` | 139,708 | 2026-11-20 17:27 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json`、来源清单 ← `assets/art/journal-native/manifest.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/settings/handmade/instrument-toggle-handle.webp` | 90,396 | 2026-11-20 16:50 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json` |
| `assets/art/journal-source/settings/handmade/instrument-toggle-plate.webp` | 238,508 | 2026-11-20 16:50 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json` |
| `assets/art/journal-source/settings/handmade/instrument-window-dark.webp` | 77,502 | 2026-11-20 16:50 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json` |
| `assets/art/journal-source/settings/handmade/panel.png` | 2,188,118 | 2026-10-27 22:01 | 跟踪 | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/settings/handmade/recessed-compass-frame.webp` | 470,204 | 2026-11-20 16:20 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/settings/handmade/saddle-switch-track.webp` | 151,408 | 2026-11-20 17:27 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json`、来源清单 ← `assets/art/journal-native/manifest.json`、生产工具复跑输入 ← `demo/journal-art.js / assets/art/build-journal.mjs:16–55` |
| `assets/art/journal-source/settings/prompts.json` | 25,567 | 2026-11-23 16:27 | **未提交 M** | 来源清单 ← `assets/art/journal-native/manifest.json` |
| `assets/art/reference/packing-sample/component-assets/partners.png` | 1,243,323 | 2026-11-09 12:29 | 跟踪 | 来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json`、来源清单 ← `demo/assets/packing/manifest.json` |
| `assets/art/reference/packing-sample/fixed-component-inputs.json` | 2,916 | 2026-11-09 12:29 | 跟踪 | 来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json`、来源清单 ← `demo/assets/packing/manifest.json`、现有导出配方出处 ← `assets/art/build-journal.mjs:26–53` |
| `assets/art/reference/settings/compass-menu-lettering-reference.png` | 1,466,491 | 2026-11-20 16:20 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json` |
| `assets/art/reference/settings/compass-menu-user-reference.png` | 4,052,437 | 2026-11-20 14:38 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json` |
| `assets/art/reference/settings/dock-menu-lever-reference.png` | 1,663,241 | 2026-11-20 16:50 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json` |
| `assets/art/reference/settings/instrument-lit-window-reference.png` | 217,581 | 2026-11-20 16:55 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json` |
| `assets/art/reference/settings/leather-switch-user-reference.png` | 24,806 | 2026-11-20 17:27 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json` |
| `assets/art/reference/settings/menu-actions-user-reference.png` | 117,325 | 2026-11-20 21:32 | **未提交 ??** | 来源清单 ← `assets/art/journal-source/settings/asset-manifest.json` |
| `assets/art/resource-budget.mjs` | 19,531 | 2026-11-23 13:41 | **未提交 M** | 上述导出器使用的包体／解码预算 ← `assets/art/build-journal.mjs:13` |

</details>

<details>
<summary>`assets/fonts/` · 13 件，668,628 B（0.67 MB），4 件未提交，0 件忽略</summary>

| 保留路径 | 字节 | mtime | Git | 用途与调用证据 |
| --- | --- | --- | --- | --- |
| `assets/fonts/OFL.txt` | 5,171 | 2026-10-25 21:36 | 跟踪 | 同步读入或验签、来源清单 ← `assets/art/journal-source/play/packing/resource-spec.json`、来源清单 ← `demo/assets/packing/manifest.json`、`godot/assets/manifest.json → OFL.txt`、随字体授权 ← `字体同目录 OFL` |
| `assets/fonts/add-settings-glyph.py` | 2,937 | 2026-11-20 21:52 | **未提交 ??** | 现有字体再生或来源 ← `assets/fonts/README.md / assets/fonts/manifest.json` |
| `assets/fonts/build-storybook-subset.py` | 3,415 | 2026-11-09 13:04 | 跟踪 | 现有字体再生或来源 ← `assets/fonts/README.md / assets/fonts/manifest.json` |
| `assets/fonts/build-subset.py` | 2,319 | 2026-11-09 13:04 | 跟踪 | 现有字体再生或来源 ← `assets/fonts/README.md / assets/fonts/manifest.json` |
| `assets/fonts/journal-glyphs.txt` | 2,090 | 2026-11-20 21:52 | **未提交 M** | 现有字体再生或来源 ← `assets/fonts/README.md / assets/fonts/manifest.json` |
| `assets/fonts/manifest.json` | 24,325 | 2026-11-23 19:06 | **未提交 M** | 字体子集、授权与再生说明 ← `assets/fonts/README.md` |
| `assets/fonts/star-journal.ttf` | 295,384 | 2026-11-20 21:52 | **未提交 M** | 同步读入或验签、`godot/assets/manifest.json → star-journal.ttf` |
| `assets/fonts/starport-convoy/OFL.txt` | 5,171 | 2026-11-09 12:29 | 跟踪 | 随字体授权 ← `字体同目录 OFL` |
| `assets/fonts/starport-convoy/manifest.json` | 7,245 | 2026-11-09 12:29 | 跟踪 | 现有字体再生或来源 ← `assets/fonts/README.md / assets/fonts/manifest.json` |
| `assets/fonts/starport-convoy/starport-journal.ttf` | 242,952 | 2026-11-09 12:29 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → convoy-play/starport-journal.ttf` |
| `assets/fonts/storybook-OFL.txt` | 4,350 | 2026-11-09 13:04 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → storybook-OFL.txt` |
| `assets/fonts/storybook-display.ttf` | 72,484 | 2026-11-12 16:49 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → storybook-display.ttf` |
| `assets/fonts/storybook-glyphs.txt` | 785 | 2026-11-12 16:49 | 跟踪 | 现有字体再生或来源 ← `assets/fonts/README.md / assets/fonts/manifest.json` |

</details>

<details>
<summary>`assets/audio/` · 3 件，327,303 B（0.33 MB），0 件未提交，0 件忽略</summary>

| 保留路径 | 字节 | mtime | Git | 用途与调用证据 |
| --- | --- | --- | --- | --- |
| `assets/audio/level-complete.mp3` | 24,813 | 2026-10-29 12:34 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → packing-play/level-complete.mp3` |
| `assets/audio/quiet-orbit.mp3` | 151,245 | 2026-10-29 12:34 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → packing-play/quiet-orbit.mp3` |
| `assets/audio/star-voyage.mp3` | 151,245 | 2026-10-29 12:34 | 跟踪 | 同步读入或验签、`godot/assets/manifest.json → packing-play/star-voyage.mp3` |

</details>

<details>
<summary>其他目录的已解析在用真源（279 件，106,762,642 B（106.76 MB），226 件未提交，48 件忽略）</summary>

| 保留路径 | 字节 | mtime | Git | 渠道 |
| --- | --- | --- | --- | --- |
| `.DS_Store` | 16,388 | 2026-11-26 10:02 | 忽略／本地 |  |
| `art/.DS_Store` | 18,436 | 2026-11-24 22:01 | 忽略／本地 |  |
| `art/backgrounds/bridge-workshop/bridge_canyon_workshop@2x.png` | 3,762,421 | 2026-11-27 11:31 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/bridge-workshop/bridge_lantern_glow@2x.png` | 121,225 | 2026-11-27 11:31 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/bridge-workshop/canal_water_shimmer@2x.png` | 301,144 | 2026-11-27 11:31 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/bridge-workshop/manifest.json` | 1,972 | 2026-11-27 11:31 | **未提交 ??** | sync-full |
| `art/backgrounds/home/lobby-lighting.gdshader` | 2,005 | 2026-11-25 21:38 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/home/lobby-master.json` | 190 | 2026-11-23 10:11 | **未提交 ??** | sync-full |
| `art/backgrounds/home/lobby-master.png` | 11,150,917 | 2026-11-23 15:30 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/loading/arrival-surround.png` | 5,235,523 | 2026-11-23 16:22 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/packing/hangar-master.png` | 6,699,988 | 2026-11-23 18:54 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/berth-lantern-static.png` | 83,160 | 2026-11-24 21:44 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/berth_wide_ship.png` | 606,587 | 2026-11-26 17:49 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/near_quay_awning.png` | 97,345 | 2026-11-26 17:49 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/near_quay_backfill.png` | 101,706 | 2026-11-26 17:49 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/occluder_hatch_frame.png` | 26,536 | 2026-11-24 21:44 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/occluder_ramp.png` | 68,361 | 2026-11-24 21:29 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/paint_rocket_fixed_body.png` | 560,025 | 2026-11-24 21:44 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/paint_rocket_hatch_interior.png` | 28,534 | 2026-11-24 21:44 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/paint_rocket_panel.png` | 32,065 | 2026-11-24 21:44 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/paint_rocket_porthole_glass.png` | 29,533 | 2026-11-24 21:44 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/recompose-layers.json` | 5,871 | 2026-11-24 21:44 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/rocket_movable_glow.png` | 40,373 | 2026-11-24 21:29 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/rocket_porthole_light.png` | 20,992 | 2026-11-24 21:29 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/scene_tile.png` | 7,878,603 | 2026-11-24 21:44 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/route/packing/wide_window_warm.png` | 2,257 | 2026-11-26 17:49 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/star-chart-puzzle/crop-guide.png` | 1,219,762 | 2026-11-26 20:22 | **未提交 ??** | sync-full |
| `art/backgrounds/star-chart-puzzle/desk_lamp_glow@2x.png` | 13,815 | 2026-11-26 20:22 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/star-chart-puzzle/lamp_body@2x.png` | 41,440 | 2026-11-26 20:22 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/star-chart-puzzle/lamp_wick@2x.png` | 2,581 | 2026-11-26 20:22 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/star-chart-puzzle/manifest.json` | 4,543 | 2026-11-26 20:22 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/star-chart-puzzle/observatory_desk_clean@2x.png` | 3,539,429 | 2026-11-26 20:22 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/star-chart-puzzle/source/build.py` | 6,046 | 2026-11-26 20:22 | **未提交 ??** | sync-full |
| `art/backgrounds/star-chart-puzzle/source/desk-ambient.png` | 1,851,921 | 2026-11-26 18:50 | **未提交 ??** | sync-full |
| `art/backgrounds/star-chart-puzzle/source/lamp-brass.png` | 1,857,996 | 2026-11-26 18:50 | **未提交 ??** | sync-full |
| `art/backgrounds/star-chart-puzzle/source/prompts.md` | 3,344 | 2026-11-26 18:50 | **未提交 ??** | sync-full |
| `art/backgrounds/star-letter-weaving/lamp_body@2x.png` | 114,901 | 2026-11-26 13:13 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/star-letter-weaving/lamp_wick@2x.png` | 23,108 | 2026-11-26 13:16 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/star-letter-weaving/lamp_wood_light@2x.png` | 27,670 | 2026-11-26 14:16 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/star-letter-weaving/workbench_clean@2x.png` | 3,964,293 | 2026-11-26 13:13 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/starport-convoy/convoy_lantern_glow@2x.png` | 55,545 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/starport-convoy/convoy_water_shimmer@2x.png` | 65,900 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/starport-convoy/convoy_yard_workshop@2x.png` | 5,801,316 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/backgrounds/starport-convoy/manifest.json` | 2,849 | 2026-11-27 15:25 | **未提交 ??** | sync-full |
| `art/concepts/packing/p04-harbor-cabin.png` | 1,814,853 | 2026-11-23 17:10 | **未提交 ??** | sync-full、运行清单 |
| `art/concepts/route/bridge/culvert-traverse-cover.png` | 104,394 | 2026-11-24 09:19 | **未提交 ??** | sync-full、运行清单 |
| `art/concepts/route/bridge/culvert-traverse.png` | 2,156,245 | 2026-11-24 09:19 | **未提交 ??** | sync-full、运行清单 |
| `art/concepts/route/bridge/observation/meteor-no-cable.png` | 205,127 | 2026-11-24 09:57 | **未提交 ??** | sync-full、运行清单 |
| `art/concepts/route/chart/observatory-terrace.png` | 2,068,840 | 2026-11-24 08:36 | **未提交 ??** | sync-full、运行清单 |
| `art/concepts/route/signal/letter-boardwalk-subdued.png` | 2,212,357 | 2026-11-24 08:28 | **未提交 ??** | sync-full、运行清单 |
| `art/concepts/route/starport-repeat-perimeter.png` | 2,108,927 | 2026-11-23 22:01 | **未提交 ??** | sync-full、运行清单 |
| `art/concepts/star-chart-puzzle/board/manifest.json` | 52,373 | 2026-11-26 23:04 | **未提交 ??** | sync-full |
| `art/concepts/star-chart-puzzle/board/style-anchor-concept.png` | 1,471,092 | 2026-11-26 18:17 | **未提交 ??** | sync-full |
| `art/concepts/star-letter-weaving/s01/s01-390x844@2x.png` | 2,277,698 | 2026-11-26 12:56 | **未提交 ??** | sync-full |
| `art/motion/bridge-workshop/audio/bridge_cross_climax.wav` | 115,244 | 2026-11-27 08:51 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/bridge-workshop/audio/bridge_layer.wav` | 6,764 | 2026-11-27 08:51 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/bridge-workshop/audio/bridge_pickup.wav` | 8,204 | 2026-11-27 08:51 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/bridge-workshop/audio/bridge_place.wav` | 13,004 | 2026-11-27 08:51 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/bridge-workshop/audio/bridge_reject.wav` | 11,084 | 2026-11-27 08:51 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/bridge-workshop/audio/bridge_rotate.wav` | 10,124 | 2026-11-27 08:51 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/bridge-workshop/audio/bridge_seal_stamp.wav` | 24,044 | 2026-11-27 08:51 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/bridge-workshop/audio/bridge_skiff_go.wav` | 55,724 | 2026-11-27 08:51 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/bridge-workshop/audio/bridge_trial_fail.wav` | 20,204 | 2026-11-27 08:51 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/bridge-workshop/audio/bridge_truck_go.wav` | 57,644 | 2026-11-27 08:51 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/bridge-workshop/audio/build_bridge_cues.py` | 7,038 | 2026-11-27 08:51 | **未提交 ??** | sync-full |
| `art/motion/bridge-workshop/audio/manifest.json` | 3,610 | 2026-11-27 08:51 | **未提交 ??** | sync-full |
| `art/motion/home/freight.json` | 8,274 | 2026-11-23 09:24 | **未提交 ??** | actors |
| `art/motion/home/lobby/hd/cargo-skiff.png` | 24,770 | 2026-11-23 11:18 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/lobby/hd/cart-gold.png` | 64,034 | 2026-11-22 21:16 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/lobby/hd/cart-red.png` | 77,938 | 2026-11-22 21:16 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/lobby/hd/cloud-1.png` | 159,219 | 2026-11-22 21:44 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/lobby/hd/cloud-2.png` | 49,858 | 2026-11-22 21:44 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/lobby/hd/cloud-3.png` | 75,051 | 2026-11-22 21:44 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/lobby/hd/cloud-4.png` | 70,311 | 2026-11-22 21:44 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/lobby/hd/cloud-opening.png` | 134,127 | 2026-11-22 22:32 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/lobby/hd/platform-clean.png` | 263,475 | 2026-11-22 21:16 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/lobby/hd/skiff-empty.png` | 28,405 | 2026-11-23 11:37 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/lobby/hd/skiff-return-water.png` | 46,169 | 2026-11-23 11:37 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/lobby/hd/sky-opening.png` | 144,667 | 2026-11-22 21:44 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/lobby/hd/warm-reflections.png` | 145,378 | 2026-11-22 21:16 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/lobby/hd/water-mask.png` | 262,431 | 2026-11-22 21:16 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/packing-actor-backfill.png` | 200,919 | 2026-11-22 21:16 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/packing-doorframe-occlusion.png` | 231,757 | 2026-11-22 21:16 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/packing-ramp-backfill.png` | 92,330 | 2026-11-22 22:24 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/packing-ramp.png` | 61,705 | 2026-11-22 22:24 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/home/packing.atlas` | 357 | 2026-11-22 21:16 | **未提交 ??** | actors |
| `art/motion/home/packing.json` | 16,462 | 2026-11-22 22:23 | **未提交 ??** | actors |
| `art/motion/home/packing.png` | 136,931 | 2026-11-22 21:16 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/route/packing/images/berth_warm.png` | 687 | 2026-11-24 22:16 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/route/packing/images/window_warm.png` | 20,938 | 2026-11-24 22:16 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/star-chart-puzzle/audio/build_chart_cues.py` | 7,967 | 2026-11-26 22:56 | **未提交 ??** | sync-full |
| `art/motion/star-chart-puzzle/audio/chart_astrolabe_spin.wav` | 62,444 | 2026-11-26 22:56 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/star-chart-puzzle/audio/chart_illuminate.wav` | 105,644 | 2026-11-26 22:56 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/star-chart-puzzle/audio/chart_lift.wav` | 8,204 | 2026-11-26 22:56 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/star-chart-puzzle/audio/chart_page.wav` | 13,964 | 2026-11-26 22:56 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/star-chart-puzzle/audio/chart_reject.wav` | 11,084 | 2026-11-26 22:56 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/star-chart-puzzle/audio/chart_rotate.wav` | 10,124 | 2026-11-26 22:56 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/star-chart-puzzle/audio/chart_select.wav` | 7,244 | 2026-11-26 22:56 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/star-chart-puzzle/audio/chart_snap.wav` | 13,004 | 2026-11-26 22:56 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/star-chart-puzzle/audio/chart_stamp_settle.wav` | 24,044 | 2026-11-26 22:56 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/star-chart-puzzle/audio/manifest.json` | 3,273 | 2026-11-26 22:56 | **未提交 ??** | sync-full |
| `art/motion/star-letter-weaving/audio/gather_breath.wav` | 9,548 | 2026-11-26 16:16 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/star-letter-weaving/audio/paper_foley.wav` | 47,084 | 2026-11-26 16:16 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/star-letter-weaving/audio/seal_resonance.wav` | 70,124 | 2026-11-26 16:16 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/star-letter-weaving/audio/seam_chime.wav` | 49,004 | 2026-11-26 16:16 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/starport-convoy/audio/build_convoy_cues.py` | 6,157 | 2026-11-27 13:48 | **未提交 ??** | sync-full |
| `art/motion/starport-convoy/audio/convoy_arrive_one.wav` | 20,780 | 2026-11-27 13:48 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/starport-convoy/audio/convoy_couple.wav` | 43,244 | 2026-11-27 13:48 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/starport-convoy/audio/convoy_dispatch_whistle.wav` | 117,164 | 2026-11-27 13:48 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/starport-convoy/audio/convoy_erase.wav` | 9,260 | 2026-11-27 13:48 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/starport-convoy/audio/convoy_lay_rail.wav` | 8,300 | 2026-11-27 13:48 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/starport-convoy/audio/convoy_reject.wav` | 10,988 | 2026-11-27 13:48 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/starport-convoy/audio/convoy_seal_stamp.wav` | 24,044 | 2026-11-27 13:48 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/starport-convoy/audio/convoy_signal_green.wav` | 52,844 | 2026-11-27 13:48 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/starport-convoy/audio/convoy_tick_step.wav` | 7,916 | 2026-11-27 13:48 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/starport-convoy/audio/convoy_trial_fail.wav` | 22,412 | 2026-11-27 13:48 | **未提交 ??** | sync-full、运行清单 |
| `art/motion/starport-convoy/audio/manifest.json` | 3,465 | 2026-11-27 13:48 | **未提交 ??** | sync-full |
| `art/ui/bridge-workshop/bridge_emblem@2x.png` | 31,041 | 2026-11-27 11:31 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/bridge-workshop/bridge_pass_seal@2x.png` | 128,506 | 2026-11-27 11:31 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/bridge-workshop/bridge_skiff_iso@2x.png` | 81,012 | 2026-11-27 11:31 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/bridge-workshop/bridge_truck_iso@2x.png` | 85,103 | 2026-11-27 11:31 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/bridge-workshop/feedback_paper@2x.png` | 112,595 | 2026-11-27 11:31 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/bridge-workshop/manifest.json` | 5,741 | 2026-11-27 11:31 | **未提交 ??** | sync-full |
| `art/ui/bridge-workshop/observation_rail@2x.png` | 455 | 2026-11-27 11:31 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/bridge-workshop/observation_thumb@2x.png` | 8,249 | 2026-11-27 11:31 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/bridge-workshop/straighten_enamel_idle@2x.png` | 21,968 | 2026-11-27 11:31 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/bridge-workshop/straighten_enamel_pressed@2x.png` | 20,702 | 2026-11-27 11:31 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/bridge-workshop/trial_triangle@2x.png` | 2,967 | 2026-11-27 11:31 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/guides/chart/step-2.png` | 469,967 | 2026-11-25 18:28 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/guides/chart/step-3.png` | 220,176 | 2026-11-25 18:28 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/guides/chart/step-4.png` | 162,054 | 2026-11-25 18:28 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/guides/chart/step-5.png` | 362,076 | 2026-11-25 18:28 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/guides/packing/step-1.png` | 341,594 | 2026-11-25 20:13 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/guides/packing/step-2.png` | 346,603 | 2026-11-25 20:13 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/guides/packing/step-3.png` | 335,740 | 2026-11-25 20:13 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/guides/signal/step-1.png` | 293,656 | 2026-11-25 18:28 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/guides/signal/step-2.png` | 144,475 | 2026-11-25 18:28 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/guides/signal/step-3.png` | 221,583 | 2026-11-25 18:28 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/home/lobby-plaques/cabin-packing.png` | 87,754 | 2026-11-22 21:16 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/home/lobby-plaques/meteor-bridge.png` | 71,541 | 2026-11-22 21:16 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/home/lobby-plaques/plaque-finish.gdshader` | 2,611 | 2026-11-27 16:35 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/home/lobby-plaques/settings.png` | 13,838 | 2026-11-23 15:04 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/home/lobby-plaques/star-chart.png` | 39,302 | 2026-11-22 21:16 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/home/lobby-plaques/star-letter.png` | 45,320 | 2026-11-22 21:16 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/home/lobby-plaques/starport-convoy.png` | 75,508 | 2026-11-22 21:16 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/loading/retry-disabled.png` | 160,933 | 2026-11-23 16:22 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/loading/retry.png` | 255,728 | 2026-11-23 16:22 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/loading/window-lining.png` | 151,784 | 2026-11-25 20:56 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/route/bridge/godot-badges.png` | 123,428 | 2026-11-25 12:00 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/route/chart/godot-badges.png` | 127,513 | 2026-11-25 12:00 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/route/packing/godot/berth_bunting.png` | 9,762 | 2026-11-26 17:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/route/packing/godot/milestone_pipes_lamp.png` | 8,876 | 2026-11-26 17:11 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/route/packing/godot/trim.png` | 84,544 | 2026-11-25 09:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/route/packing/source.mjs` | 6,099 | 2026-11-24 21:26 | **未提交 ??** | 可编辑关牌绘制器 |
| `art/ui/route/shared/godot/bridge.mjs` | 8,152 | 2026-11-25 12:00 | **未提交 ??** | badge 绘制循环枚举 |
| `art/ui/route/shared/godot/chart.mjs` | 10,404 | 2026-11-25 11:59 | **未提交 ??** | badge 绘制循环枚举 |
| `art/ui/route/shared/godot/signal.mjs` | 8,727 | 2026-11-25 11:59 | **未提交 ??** | badge 绘制循环枚举 |
| `art/ui/route/shared/godot/starport.mjs` | 8,380 | 2026-11-25 12:00 | **未提交 ??** | badge 绘制循环枚举 |
| `art/ui/route/signal/godot-badges.png` | 115,465 | 2026-11-25 12:00 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/route/starport/back.png` | 56,081 | 2026-11-23 22:34 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/route/starport/godot-badges.png` | 117,715 | 2026-11-25 12:00 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/astrolabe_inner_arc@2x.png` | 60,788 | 2026-11-26 22:12 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/astrolabe_outer_ring@2x.png` | 106,325 | 2026-11-26 22:12 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/chart_brass_frame@2x.png` | 89,674 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/chart_empty_well@2x.png` | 969,221 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/chart_route_ribbon@2x.png` | 1,690 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/chart_sheen_sweep@2x.png` | 29,083 | 2026-11-26 22:57 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/chart_sparkle@2x.png` | 1,059 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/chart_star_glow@2x.png` | 7,354 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/complete_card@2x.png` | 160,364 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/goal_paper_card@2x.png` | 136,592 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/manifest.json` | 19,579 | 2026-11-26 22:57 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/observatory_wax_seal@2x.png` | 63,763 | 2026-11-26 22:57 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/paper_small_button@2x.png` | 15,701 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/reference_frame@2x.png` | 1,013,258 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/return_teal_idle@2x.png` | 47,525 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/return_teal_pressed@2x.png` | 46,220 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/rotate_enamel_idle@2x.png` | 8,993 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/rotate_enamel_pressed@2x.png` | 8,774 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/source/brass-frame.png` | 982,242 | 2026-11-26 18:50 | **未提交 ??** | sync-full |
| `art/ui/star-chart-puzzle/source/build.py` | 20,357 | 2026-11-26 22:57 | **未提交 ??** | sync-full |
| `art/ui/star-chart-puzzle/source/enamel-disk.png` | 1,825,149 | 2026-11-26 18:50 | **未提交 ??** | sync-full |
| `art/ui/star-chart-puzzle/source/parchment-atlas.png` | 2,201,533 | 2026-11-26 18:50 | **未提交 ??** | sync-full |
| `art/ui/star-chart-puzzle/source/prompts.md` | 7,799 | 2026-11-26 22:57 | **未提交 ??** | sync-full |
| `art/ui/star-chart-puzzle/source/saddle-tray.png` | 2,780,062 | 2026-11-26 18:50 | **未提交 ??** | sync-full |
| `art/ui/star-chart-puzzle/tray_box_frame@2x.png` | 257,242 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/tray_linen_inlay@2x.png` | 263,954 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-chart-puzzle/tray_plaque_brass@2x.png` | 15,435 | 2026-11-26 20:23 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/letter_blank@2x.png` | 1,147,528 | 2026-11-26 13:10 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/read_glow@2x.png` | 3,271 | 2026-11-26 16:16 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/read_ink_band@2x.png` | 625 | 2026-11-26 16:22 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/read_night_vignette@2x.png` | 22,184 | 2026-11-26 16:16 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/read_star_compass@2x.png` | 15,513 | 2026-11-26 14:55 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/read_star_ring@2x.png` | 38,762 | 2026-11-26 14:55 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/read_teal_idle@2x.png` | 32,898 | 2026-11-26 13:56 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/read_teal_pressed@2x.png` | 32,549 | 2026-11-26 13:56 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/signal_card_back@2x.png` | 72,904 | 2026-11-26 13:10 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/signal_card_edge@2x.png` | 349 | 2026-11-26 13:10 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/signal_card_face@2x.png` | 40,022 | 2026-11-26 13:56 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/star_envelope_back@2x.png` | 141,105 | 2026-11-26 14:55 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/star_envelope_flap@2x.png` | 54,031 | 2026-11-26 14:55 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/star_envelope_front@2x.png` | 110,014 | 2026-11-26 14:55 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/star_envelope_seal@2x.png` | 8,580 | 2026-11-26 14:55 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/tool_leather@2x.png` | 20,275 | 2026-11-26 13:56 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/turn_tab_idle@2x.png` | 2,960 | 2026-11-26 14:11 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/turn_tab_pressed@2x.png` | 2,788 | 2026-11-26 14:11 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/star-letter-weaving/workbench_leather@2x.png` | 49,921 | 2026-11-26 13:56 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/convoy_board_stone@2x.png` | 83,461 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/convoy_cart_coral@2x.png` | 30,110 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/convoy_cart_coral_happy@2x.png` | 30,358 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/convoy_cart_mint@2x.png` | 33,292 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/convoy_cart_mint_happy@2x.png` | 33,477 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/convoy_cart_nebula@2x.png` | 32,157 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/convoy_cart_nebula_happy@2x.png` | 32,722 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/convoy_crate@2x.png` | 43,109 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/convoy_dispatch_seal@2x.png` | 99,998 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/convoy_dispatch_track@2x.png` | 396,546 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/convoy_exit_gate@2x.png` | 33,780 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/convoy_receipt_paper@2x.png` | 135,246 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/convoy_signal_post@2x.png` | 15,442 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/manifest.json` | 4,744 | 2026-11-27 15:25 | **未提交 ??** | sync-full |
| `art/ui/starport-convoy/sources/yard-departure.png` | 2,132,626 | 2026-11-27 15:24 | **未提交 ??** | sync-full |
| `art/ui/starport-convoy/sources/yard-north.png` | 2,137,338 | 2026-11-27 15:22 | **未提交 ??** | sync-full |
| `art/ui/starport-convoy/sources/yard-platform.png` | 2,075,579 | 2026-11-27 15:22 | **未提交 ??** | sync-full |
| `art/ui/starport-convoy/sources/yard-signal.png` | 2,200,361 | 2026-11-27 15:23 | **未提交 ??** | sync-full |
| `art/ui/starport-convoy/tool_erase@2x.png` | 11,405 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `art/ui/starport-convoy/tool_rail@2x.png` | 16,172 | 2026-11-27 15:25 | **未提交 ??** | sync-full、运行清单 |
| `assets/.DS_Store` | 10,244 | 2026-10-30 22:25 | 忽略／本地 |  |
| `assets/art/.DS_Store` | 8,196 | 2026-10-30 22:26 | 忽略／本地 |  |
| `assets/art/journal-source/marketing/packabunchas-fairytale-poster-revised-720x1280-under200kb.jpg` | 178,193 | 2026-10-30 11:04 | 跟踪 |  |
| `assets/art/journal-source/marketing/packabunchas-gameplay-poster-720x1280-under200kb.jpg` | 181,821 | 2026-10-30 11:04 | 跟踪 |  |
| `assets/art/journal-source/marketing/packabunchas-route-poster-720x1280-under200kb.jpg` | 192,866 | 2026-10-30 11:04 | 跟踪 |  |
| `assets/art/reference/.DS_Store` | 6,148 | 2026-10-30 22:26 | 忽略／本地 |  |
| `assets/art/reference/concepts/.DS_Store` | 10,244 | 2026-11-02 20:44 | 忽略／本地 |  |
| `assets/audio/.DS_Store` | 6,148 | 2026-10-29 23:05 | 忽略／本地 |  |
| `demo/.DS_Store` | 10,244 | 2026-10-30 11:24 | 忽略／本地 |  |
| `demo/assets/.DS_Store` | 10,244 | 2026-10-30 11:24 | 忽略／本地 |  |
| `demo/tests/relay-native-small.mjs` | 9,229 | 2026-11-09 13:04 | 跟踪 |  |
| `demo/tests/wechat-visual.mjs` | 4,744 | 2026-11-09 13:04 | 跟踪 |  |
| `demo/validation/home-arrival/approach.png` | 655,094 | 2026-10-29 21:03 | 忽略／本地 |  |
| `demo/validation/home-arrival/home.png` | 654,369 | 2026-10-29 21:03 | 忽略／本地 |  |
| `demo/validation/home-arrival/settle.png` | 653,722 | 2026-10-29 21:03 | 忽略／本地 |  |
| `demo/validation/home-arrival/start.png` | 655,080 | 2026-10-29 21:03 | 忽略／本地 |  |
| `demo/validation/starport-convoy-web.zip` | 934,466 | 2026-11-27 15:27 | 忽略／本地 |  |
| `demo/validation/starport-convoy-web/LICENSE` | 1,073 | 2026-11-27 15:27 | 忽略／本地 |  |
| `demo/validation/starport-convoy-web/assets/cabin-complete.webp` | 121,316 | 2026-11-27 15:27 | 忽略／本地 |  |
| `demo/validation/starport-convoy-web/assets/cargo-crate.webp` | 25,894 | 2026-11-27 15:27 | 忽略／本地 |  |
| `demo/validation/starport-convoy-web/assets/friends-ui.webp` | 7,200 | 2026-11-27 15:27 | 忽略／本地 |  |
| `demo/validation/starport-convoy-web/assets/home-ui.webp` | 202,310 | 2026-11-27 15:27 | 忽略／本地 |  |
| `demo/validation/starport-convoy-web/assets/play-single.webp` | 92,034 | 2026-11-27 15:27 | 忽略／本地 |  |
| `demo/validation/starport-convoy-web/assets/settings-panel.webp` | 103,552 | 2026-11-27 15:27 | 忽略／本地 |  |
| `demo/validation/starport-convoy-web/assets/washes.webp` | 3,858 | 2026-11-27 15:27 | 忽略／本地 |  |
| `demo/validation/starport-convoy-web/index.html` | 12,702 | 2026-11-27 15:27 | 忽略／本地 |  |
| `docs/.DS_Store` | 18,436 | 2026-11-24 22:02 | 忽略／本地 |  |
| `docs/dev/.DS_Store` | 6,148 | 2026-11-24 22:02 | 忽略／本地 |  |
| `docs/dev/route/.DS_Store` | 6,148 | 2026-11-24 22:02 | 忽略／本地 |  |
| `docs/dev/route/packing/.DS_Store` | 6,148 | 2026-11-24 18:07 | 忽略／本地 |  |
| `docs/game-design/.DS_Store` | 18,436 | 2026-11-16 22:31 | 忽略／本地 |  |
| `docs/game-design/gameplay/.DS_Store` | 14,340 | 2026-11-09 09:25 | 忽略／本地 |  |
| `docs/game-design/gameplay/packing/.DS_Store` | 10,244 | 2026-11-08 16:01 | 忽略／本地 |  |
| `docs/game-design/gameplay/packing/planning/.DS_Store` | 12,292 | 2026-11-11 10:00 | 忽略／本地 |  |
| `docs/game-design/gameplay/packing/ui-art/details/mobile-controls.png` | 895,584 | 2026-11-26 14:20 | **未提交 ??** | sync-full |
| `docs/game-design/gameplay/star-chart-puzzle/.DS_Store` | 8,196 | 2026-11-08 19:30 | 忽略／本地 |  |
| `docs/game-design/gameplay/star-chart-puzzle/planning/.DS_Store` | 12,292 | 2026-11-08 19:32 | 忽略／本地 |  |
| `docs/game-design/gameplay/star-letter-weaving/.DS_Store` | 10,244 | 2026-11-08 14:47 | 忽略／本地 |  |
| `docs/game-design/gameplay/star-letter-weaving/planning/.DS_Store` | 12,292 | 2026-11-08 12:17 | 忽略／本地 |  |
| `docs/game-design/gameplay/star-letter-weaving/planning/board-states/.DS_Store` | 6,148 | 2026-11-08 12:17 | 忽略／本地 |  |
| `docs/game-design/gameplay/star-letter-weaving/planning/hint-drawer/.DS_Store` | 6,148 | 2026-11-08 12:17 | 忽略／本地 |  |
| `docs/game-design/gameplay/star-letter-weaving/planning/onboarding/.DS_Store` | 6,148 | 2026-11-08 14:02 | 忽略／本地 |  |
| `docs/game-design/gameplay/star-letter-weaving/planning/session-menu/.DS_Store` | 6,148 | 2026-11-08 14:02 | 忽略／本地 |  |
| `docs/game-design/gameplay/star-letter-weaving/planning/signal-reading/.DS_Store` | 6,148 | 2026-11-08 14:02 | 忽略／本地 |  |
| `docs/game-design/gameplay/starport-convoy/.DS_Store` | 10,244 | 2026-11-09 09:28 | 忽略／本地 |  |
| `docs/game-design/gameplay/starport-convoy/planning/.DS_Store` | 12,292 | 2026-11-09 12:14 | 忽略／本地 |  |
| `docs/game-design/route/.DS_Store` | 8,196 | 2026-11-06 12:50 | 忽略／本地 |  |
| `docs/review/.DS_Store` | 10,244 | 2026-11-24 23:29 | 忽略／本地 |  |
| `docs/review/gameplay/.DS_Store` | 8,196 | 2026-11-09 09:25 | 忽略／本地 |  |
| `docs/review/gameplay/star-chart-puzzle/.DS_Store` | 8,196 | 2026-11-09 09:25 | 忽略／本地 |  |
| `docs/review/home/design-atlas/.DS_Store` | 8,196 | 2026-11-06 12:49 | 忽略／本地 |  |
| `docs/review/route/.DS_Store` | 6,148 | 2026-11-24 23:29 | 忽略／本地 |  |

</details>

### 覆盖边界

定量白名单以逐文件表为准。全仓其余未提列项留存。路径名、相近画风以及历史实现说明只能提示复核。无运行数据的外部宿主、未执行的再生产脚本和未验证的旧档兼容不纳入零风险判断。
