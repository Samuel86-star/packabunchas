# 首章制作人复核 · 拒写、签收与手机触区

**本次 P0 与两项 P1 工程复验 PASS。** 2026-11-29，Godot 4.7.2，工作区基线 `d7a53219`。四条逻辑航线当前各开放首章 6 关，共 24 关。拼合星图沿用现有 5 题。[阶段一交付](godot-five-routes-ch1-acceptance-2026-11-28.md) · [v2 放行条件](../dev/godot-five-routes-level-migration.md)

## 三项修复

| 制作人复核项 | 玩家现在看到的行为 | 回归入口 |
| --- | --- | --- |
| P0 · 立交重玩覆盖待签收首通 | 通关写入失败时可以原地重试。通关已保存、回图签收失败时仍停在成果页。两种状态都收起「重玩」，底层也拒绝延迟到达的重玩动作。再次返航用原完成标识签收一次。已持久化的待签收回执可冷启恢复。 | [领域保护](../../godot/scenes/bridge-workshop/bridge_attempt.gd) · [返航入口](../../godot/app/boot.gd) · [真实设置与冷启回归](../../godot/tests/ch1_durability_test.gd) |
| P1 · 立交、编队拒写后提前庆祝 | 首次写入失败只显示「重试保存」。确认成功后播放对应的普通或章内重大首通演出一次，B04、C06 保留重大演出。跳过后「返回航线」恢复可点，已保存的结果冷启静置显示。 | [立交六关回归](../../godot/tests/bridge_completion_test.gd) · [编队六关回归](../../godot/tests/convoy_board_test.gd) |
| P1 · 小屏活动按钮过小 | 按实际缩放补足立交的落层、玩法说明等控件，编队编辑与试运行控件，以及船舱底栏的可用按键。键面与触区分别计算，选中态相邻按钮也可分别操作。 | [微信整页与触区检查](../../godot/export/wechat/tests/qa_flow.gd) · [模拟宿主断言](../../godot/export/wechat/tests/web-flow.cjs) |

## 原生与存档

- 28 个 `godot/tests/*_test.gd` 均通过。首章持久化用真实 Boot 入口走四站六关，覆盖拒写、冷启、末关焦点及第七关入口拒绝。立交、编队新加的场景回归逐题检查同一完成标识、演出档位与重复动作。普通测试使用 `godot --headless --path godot --script res://tests/<名称>.gd`。地图采图首次在 190 秒超时，改用原生 OpenGL 加 `--disable-vsync --fixed-fps 60` 后通过。大厅天空、水面和小艇的 GPU 像素项另用 OpenGL 补跑，均退出 0。[原生逐项日志](/private/tmp/packabunchas-ch1-fixes.eLAVNC/tests) · [地图重跑结果](/private/tmp/packabunchas-ch1-fixes.eLAVNC/routes-final.json)
- `node godot/tests/convoy_parity.mjs`、`node godot/tests/staging_contract.mjs`、`node godot/tools/import_staging_levels.mjs --slice ch1 --check` 均退出 0。编队两端一致的样本共 29 个场景、32 笔编辑和 175 个合法帧，包含 C06 起点擦轨与隔离 C07 碰撞。
- 立交连续八轮各跑两种尺寸，每轮退出场景并等待清理后均为 1,598 个对象、76 个资源、1 个节点、0 个孤儿节点。单次板级测试退出仍报告 9 个 ObjectDB 实例和 2 份资源占用。当前重复往返未见逐轮增长，退出提示保留为设备长时观察项。无头引擎还有系统证书及沙箱编辑器偏好写入提示，导入退出 0。[八轮计数](</private/tmp/packabunchas-ch1-fixes.eLAVNC/lifetime-final.log>) · [单次退出日志](/private/tmp/packabunchas-ch1-fixes.eLAVNC/tests/bridge_board_test.out)

## 微信包体与资源

`node godot/export/wechat/prepare.mjs "$PROJECT" "$WEB"` 及 `WECHAT_BUILD_OUT="$OUT" node godot/export/wechat/build.mjs "$WEB" "$WX" "$PROJECT"` 各退出 0。正式包 **60501cc49fe2** 主包 **184,397** 字节，含分包总量 **21,090,828** 字节。两套字体均覆盖所需 642 个字符。宿主与字体 14 项测试全部通过。正式整包 794 项，核心包 261 项，含五站目录，QA 夹具、旧 S01、测试及文档条目均为零。[分包字节和 SHA-256](/private/tmp/packabunchas-ch1-fixes.eLAVNC/final-release/measurements.json) · [正式包条目和字形](/private/tmp/packabunchas-ch1-fixes.eLAVNC/final-inventory.json) · [宿主与字体测试](/private/tmp/packabunchas-ch1-fixes.eLAVNC/final-host-font.log)

本次修复使用现有素材。255 项运行资源匹配清单，孤立 `.import` 为零，150 份暂存 JSON、150 份题卡与两份受保护星图输入的 SHA-256 均匹配施工签批基线。[指纹核对](/private/tmp/packabunchas-ch1-fixes.eLAVNC/sources-check.json)

## 三档微信模拟宿主与实际画面

QA 导出包为 **2af8397bc83e**。对 320×568、390×844、430×932 分别运行 `QA=1 TEST_PACKAGE="$QA/project" node godot/export/wechat/tests/web-flow.cjs <宽>`，三次退出码均为 0。每档在宿主文件替换时注入三次拒写，分别为立交首通、立交签收、编队首通。三档均走完五站流程，冷启恢复 10 份文件，浏览器记录错误 0。[逐档故障与触区记录](/private/tmp/packabunchas-ch1-fixes.eLAVNC/final-wasm-results.json)

每档在 9 个界面状态测了 46 个活动按钮矩形。下表为实际触区的较短边，按 CSS 像素保留两位小数。已测相邻按钮无重叠。联测曾复现立交跳过动效后返航按钮停在禁用态，最终包通过同一路径。[原生 28 项退出码](/private/tmp/packabunchas-ch1-fixes.eLAVNC/final-native-results.json)

| 视口 | B01 下层 | C01 铺轨 | P01 提示 |
| --- | ---: | ---: | ---: |
| 320×568 | 44.00 | 44.00 | 44.00 |
| 390×844 | 44.00 | 44.00 | 54.01 |
| 430×932 | 44.00 | 47.32 | 59.56 |

实际查看了三档原生与微信模拟宿主整页。P01 三位伙伴和浮置皮革底栏完整。B01、C01 在拒写时都能看到重试入口，成果区没有通关印章。全屏图按项目约定放临时目录。[微信三档实图](/private/tmp/packabunchas-ch1-fixes.eLAVNC/final-wasm-three-sizes.jpg) · [原生三档实图](/private/tmp/packabunchas-ch1-fixes.eLAVNC/native-three-sizes.jpg)

## 进入第二阶段前

宪章要求玩家能安心试错并可靠保留成果。制作人仍需实体微信的触控、存档与长时往返记录，以及核心、休闲玩家两组首章试玩。每组各 5 人，至少 4 人能说明因果并迁移到变式。第 7–30 关扩容和拼合星图后续美术验收仍按 v2 排期。[宪章](../game-design/product/brainstorm/product-manifesto.md) · [v2 验证顺序](../dev/godot-five-routes-level-migration.md)

## 编队与星讯签收补验

**两个 P1 工程复验 PASS。** 本次正式构建为 `09c7c7288590`，微信故障注入使用独立 QA 构建 `0c9ce580f4d4`。四条逻辑航线各开放首章 6 关，拼合星图沿用 5 关。C05 正式提示显示「交换西侧和北侧入口后」。P09 在临时目录完整转换，单舱提示为「转动船舱」，双舱 P15 仍能区分左右。[题库契约](../../godot/tests/staging_contract.mjs) · [提示实值](/private/tmp/packabunchas-cs-receipts.lEmtdq/hint-check.json)

| 复核项 | 实测结果 |
| --- | --- |
| 原生首通与返航 | 编队、星讯的首次保存与返航签收分别注入拒写。签收失败停在成果页，点重试沿用原完成标识，只签收一次。两个站的领域层在未签收时均拒绝重开，恢复写权限后直接重开也不会改盘或改档。原生覆盖冷启补签，以及旧版已重开却仍待签收的存档。[四站实入口](../../godot/tests/ch1_durability_test.gd) · [末轮六项原生日志](/private/tmp/packabunchas-cs-receipts.lEmtdq/final-native.log) |
| 微信 WASM | 320×568、390×844、430×932 均走真实导出和模拟宿主，每档注入 7 次拒写。编队与星讯原地重试均只递增一个主档版本，重复签收被拒。签收后冷启，两站各已通 1 关，待签收为 0，下一关为 02。每档三条星讯保存告警与注入相符。[宿主注入与断言](../../godot/export/wechat/tests/web-flow.cjs) · [逐档结果](/private/tmp/packabunchas-cs-receipts.lEmtdq/qa-summary.json) |
| 微信本地工程 | `generated/project` 和 `generated/wechat` 都已同步正式包，逐文件核实两处各 76 个发布文件。正式整包 794 项，两处核心包各 261 项，均包含新星讯目录，旧 `s01.tres.remap` 和 QA 夹具命中数为 0。两份 `project.private.config.json` 的 SHA-256、大小、文件编号、修改时间均和操作前一致。[正式包索引](/private/tmp/packabunchas-cs-receipts.lEmtdq/pck-inventory.json) · [文件及私有配置核验](/private/tmp/packabunchas-cs-receipts.lEmtdq/integrity.json) |
| 预算与实图 | 正式主包 184,397 字节，合计 21,092,460 字节，双字体均覆盖 642/642 字。三档原生与微信画面均看到了编队「重试返回」、星讯「重试保存」及失败文案。顶部色带留待美术润色。实体微信与真人试玩仍待验。[包体明细](/private/tmp/packabunchas-cs-receipts.lEmtdq/final-ship/measurements.json) · [三档实图](/private/tmp/packabunchas-cs-receipts.lEmtdq/final-cs-results.jpg) |

首章转换与 `--check`、资源同步、Godot 无头导入、正式与 QA 的 `prepare.mjs` 和 `build.mjs` 均退出 0。28 个原生测试入口全部退出 0，末轮另重跑 6 项直接受影响测试。大厅 GPU 像素补测第一次在沙箱内启动超时，改用本机 OpenGL 后，天空、水面、小艇三项均完成像素断言。[原生逐项退出码](/private/tmp/packabunchas-cs-receipts.lEmtdq/native-exits.json) · [末轮日志](/private/tmp/packabunchas-cs-receipts.lEmtdq/final-native.log)

`convoy_parity.mjs` 通过 29 个场景、32 笔编辑与 175 帧比对。对更新后的本地正式工程运行 `host.test.cjs` 和 `font-coverage.test.mjs`，14 项全过。255 项运行资源逐项匹配清单，本次仅编队题库的资源摘要变化，孤立 `.import` 为 0。150 份暂存关卡、150 份题卡和两份星图输入的指纹均匹配基线。[同构日志](/private/tmp/packabunchas-cs-receipts.lEmtdq/final-parity.log) · [宿主与字体日志](/private/tmp/packabunchas-cs-receipts.lEmtdq/installed-host-font.log)
