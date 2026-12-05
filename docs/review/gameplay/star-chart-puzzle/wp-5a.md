# WP-5A 拼合星图引擎与净图批次质检

Godot 4.7.2。正式包 `6a62ede80b59` 继续开放 J01、J03、J04、J07、J21。新版五章各六关在隔离夹具中验证，正式画作签发归 WP-5B。

## 一、隔离边界与微信包

开工基线取自当时的工作区。五幅生产 PNG、切分和两份批准清单逐字节一致。150 份暂存 JSON 与 150 份题卡的路径集合和逐件 SHA-256 一致。四条逻辑航线的源目录、原夹具及船舱庆祝节点文件均与开工基线相符，`import_staging_levels.mjs --slice full --check`、JS 契约、`sync_assets.mjs` 和 Godot 无头导入均退出 0。已核对五张 Godot 运行图与切分副本；本轮没有被替换后需要清理的生产美术或孤立导入文件。[开工记录](/private/tmp/wp5a-chart-evidence-flw6fr1x/before.json) · [结束记录](/private/tmp/wp5a-chart-evidence-flw6fr1x/after.json)

两份本机配置的 SHA-256 均为 `72c4b360cfabb220ca8fa1b7626a4c24fa2bd1d8b28d75bebe8fff37c81edcef`。下表四项开工、收尾相同。

| generated 下的配置 | 字节 | inode | mtime（Unix 纳秒） |
| --- | ---: | ---: | ---: |
| project/project.private.config.json | 599 | 94129596 | 1795827779046583734 |
| wechat/project.private.config.json | 599 | 94285930 | 1795861232096925270 |

临时 QA 包 `56a5cd758674` 实测主包 **184,414 B**，总量 **26,930,869 B**。两个发布字体均覆盖构建扫描的 823 个必需字符。宿主和字体测试共 14/14 通过，含 J01–J30 独立文件及确认、恢复后缀的逐字节冷启。QA 的 1,120 个 PCK 条目中没有隔离夹具、暂存文档或净图质检工具。验收使用临时存档，保留正式导出工程。[包体](/private/tmp/wp5a-chart-evidence-flw6fr1x/measurements.json) · [字体门禁](/private/tmp/wp5a-chart-evidence-flw6fr1x/prepare.log) · [宿主测试](/private/tmp/wp5a-chart-evidence-flw6fr1x/host-checked.out)

## 二、原生、WASM 与持久化

原生 `godot/tests/*_test.gd` 共 32 项，均退出 0。大厅小艇、天空、水面的无头像素跳过项另以本机 OpenGL 补跑通过。两档星图整页采集通过。个别无头日志有 macOS 证书提示，星图图形回归在全部断言通过后，退出时一次报告 9 个 ObjectDB 实例和 2 项占用资源；开启详细日志复跑，报告 5 个引用计数为 0 的 RefCounted。资源归属仍待定位。[原生明细](/private/tmp/wp5a-chart-evidence-flw6fr1x/native-summary.json) · [图形回归](/private/tmp/wp5a-chart-evidence-flw6fr1x/gpu-final-version.out) · [退出详细日志](/private/tmp/wp5a-chart-evidence-flw6fr1x/gpu-teardown.out)

| 检查 | 结果 |
| --- | --- |
| 规则和路线 | 368 片，含 38 预置、330 待拼、70 转向片。60 条双起手通关与 30 条错槽、错向恢复通关通过。J04 三预置及托盘顺序、J21 六页、J29 七页均有专门断言。6/30 节点在 StationRoute 及 Boot 验证首末焦点、章末和越界静默拒绝。[回放](../../../../godot/tests/chart_replay_test.gd) · [路线](../../../../godot/tests/station_routes_test.gd) |
| 提示与纸签 | 330 枚待拼片各三条中文提示，无空串及代码字符。免费查看全图不记辅助。L3 主动揭示且辅助写盘成功后显示作者原句，并追加当前剩余顺转次数。320×568 的 1×/2×、底部安全区 0/34 px 共四组各测 990 条。最小字号 9 逻辑 px，最多五行，正文完整，避开查看与收起触区。纸签高度按题固定，选片、拖动、旋转时棋盘不跳位。[布局回归](../../../../godot/tests/chart_hint_layout_test.gd) · [320 最长纸签](/private/tmp/wp5a-chart-evidence-flw6fr1x/author-step-320.png) · [390 最长纸签](/private/tmp/wp5a-chart-evidence-flw6fr1x/author-step-390.png) |
| 旧五关存档 | 用正式包 `6a62ede80b59` 的完整 PCK 在临时目录实际写出五份进行中、五份已完成待签收记录。新版按正式关卡键打开这十份字节。修改提示或标题仍能续局；新增图像身份后转入独立恢复文件，主档原字节保留。图像与切分哈希分别有失配回归。[正式包字节夹具](../../../../godot/tests/fixtures/legacy/chart-five.json) · [兼容回归](../../../../godot/tests/chart_attempt_test.gd) |
| 拒写、冷启与重复投递 | 首通拒写保留完成身份。签收失败停留成果页并显示「重试返航」，守卫同时保护领域、设置和直接调用。原地重试签收只增加一版，相同回执再次投递无副作用。大厅进度读取已确认的通关状态。[签收入口](../../../../godot/app/boot.gd#L712) · [签收拒写画面](/private/tmp/wp5a-chart-evidence-flw6fr1x/chart-receipt-refused-320.png) |

真实 WASM 使用 Chromium 的模拟微信宿主，两档都走完五站、星图首通与签收拒写、原地重试返航及重建 WASM 实例后从宿主文件恢复的冷启动。各档浏览器错误 0；每档另记三条预期的星讯拒写告警及其调用位置。已查看旧五关代表纸签和实际拒写画面。实体微信仍待验。[320 WASM 事件](/private/tmp/wp5a-chart-evidence-flw6fr1x/browser-320.json) · [390 WASM 事件](/private/tmp/wp5a-chart-evidence-flw6fr1x/browser-390.json) · [320 原生](/private/tmp/wp5a-chart-evidence-flw6fr1x/320-j01-hint-revealed.png) · [390 原生](/private/tmp/wp5a-chart-evidence-flw6fr1x/390-j01-hint-revealed.png)

## 三、旧画试跑净图质检

两次独立运行的 158 个题内产物逐字节一致。重建读取实际导出的透明 PNG，比较原图与回拼图的四个通道。实看 17 页渲染图，托盘裁片轮廓和图像可见，盲辨图板隐藏编号与答案位置。J04、J07 的旧图比例与新版格型不符，仅在显式旧画试跑模式下允许。[批次索引](/private/tmp/wp5a-chart-art-final-schema-a/index.html) · [逐图重建报告](/private/tmp/wp5a-chart-art-final-schema-a/manifest-draft.json) · [两次运行对照](/private/tmp/wp5a-chart-art-final-schema-a/verification.json)

| 旧画测试输入 | 待拼片 4×4 网格图 | 盲辨片数（含预置） | 320 图板页 | 最大像素误差 |
| --- | ---: | ---: | ---: | ---: |
| J01 | 4 | 6 | 2 | 0 |
| J03 | 8 | 9 | 3 | 0 |
| J04 | 3 | 6 | 2 | 0 |
| J07 | 8 | 9 | 3 | 0 |
| J21 | 18 | 20 | 7 | 0 |

## 四、WP-5B 交接

J01–J06 到图后，按研发说明的一条命令生成候选切分、两项哈希、两份独立 S/U 表及全套 320×568 盲辨页。双评、单片否决、微信压缩纹理复核与制作人签批都绑定同一批哈希。正式双字体对首批题名及提示尚缺 61 个字符，对 30 关尚缺 284 个。本轮用锁定的上游字库在临时目录演练扩字，两套子集均覆盖全部 796 个题名／提示字符；关闭系统字体回退后再次通过四组 990 条排版检查。签批落盘时仍需按该批正式文案重建并执行真实导出门禁。[操作与落盘步骤](../../../dev/gameplay/star-chart-puzzle/README.md) · [字形覆盖明细](/private/tmp/wp5a-chart-evidence-flw6fr1x/staged-fonts.json)

确定性的错槽退回、预置撤销下界和两种合法起手对应低成本试错与空间因果；免费全图和主动三级提示保留求助自主权；已确认回执与可重试返航保护本机成果。30 幅新净图、双人人工 S/U 与逐片盲辨、真人理解和实体设备纹理验收均待后续批次。最终全包的重复资源清理和 30 MB 瘦身留待全部签发后复核。[产品宪章](../../../game-design/product/brainstorm/product-manifesto.md)
