# 「船舱拼装」P3 动效与 P4 客户端静态接入

依据[获有条件通过的静态切件和回拼](packing-p1-p2-delivery.md)、[派工指令](packing-asset-dispatch.md)及[落地执行包](packing-execution.md)。P3 交付 4.2 可播放运行包和编辑器导入源，仍缺两份原生 `.spine`。P4 已进入正式客户端源码和微信生成包，并完成两种尺寸的阶段性交互检查。**共用 UI 占位待正式件替换重采。**

## ① P3 Spine 工程、导出与台账

| 工程 | 已交付 | 待交付 |
| --- | --- | --- |
| `packing_berth` | 4.2 JSON、atlas、PNG 页和独立图。`rocket_root` 使用图块 2× 根锚 `[1293.75,1183.125]`。包含固定体、`hinge_01`、`panel_01`、压片、舷窗双槽及泊位灯双槽。 | 本机缺可用官方编辑器，原生 `packing_berth.spine` 及实际编辑器版本待生成和核验。 |
| `shared_node` | 4.2 JSON、atlas、PNG 页、可编辑导入源，`node_check_reveal`、`node_unlock` 及三种稳定态。 | 原生 `shared_node.spine` 及实际编辑器版本待生成和核验。 |

船体由 [P1 独立源层](../../../../art/backgrounds/route/packing/SOURCE.md) 组成。先画空泊位，再画一份 Spine 实例，最后叠门框与坡道。舷窗保留暗玻璃、玻璃反光和舱内层次，独立暖光裁在玻璃内，透明度稳定值 `0.16`、微亮峰 `0.22`。泊位灯罩、灯芯、局部暖光分槽。中断、减少动态效果或回到前台时，从该图块自己的实际装配数和通电快照重建稳定姿态。

| 轨道，30 fps | 关键帧核对 |
| --- | --- |
| `ambient_idle` | F0/F54/F90/F138/F180，泊位和舷窗分开到峰，F180 回到 F0，未通电窗始终不亮。 |
| `packing_advance_module` | F0 前一格，F4 微松，F12 移至本格，F18 停稳。 |
| `packing_close_and_light` | F0 末格到位，F12 合拢，F19 压片扣紧，F26 亮窗，F34 稳定。 |
| 共用挂件 | 勾记 F0/F5/F10，挂锁 F0/F4/F10，断点恢复到真实勾记、锁态或可玩态。 |

已用仓库内 Spine Canvas 4.2.119 取证。本站 36 张双尺寸帧及 22 次逐格检查通过，共用动效有 28 组播放、静态及中断检查。小屏装配位移很克制，仍需主美确认辨识度。 [本站预览和原生导入步骤](../../../../art/motion/route/packing/README.md) [共用挂件证据](../../../../art/motion/route/shared/evidence/README.md)

实际存在的 JSON、atlas、图集页及 `evidence` 已按 `rigs[].key` 写入台账。两行的 `source_file` 与 `editor_version` 留空且 `status` 保持 `pending`。15 项 P1/P2 行保持原数据。现行门禁退出 `1`，只有正式编辑器生成、复验两份原生工程并回填实测版本，才能得到 `0 pending` 与退出 `0`。 [台账](packing-asset-ledger.json) [Spine 官方导入说明](https://esotericsoftware.com/spine-command-line-interface#import)

## ② P4 客户端静态接入与交互

- 选关从真实 60 关目录与已校验存档推导 `complete`、`current`、`locked`、`locked_checkpoint`。P18 存在同关可恢复盘面显示「继续」，未开局显示「出发」。可恢复盘面、存档保护和正式微信 `journey` 存储封装沿用现行流程。四态证据使用正式章节端点 P24，小样 P20 和三位数不改写正式目录。 [选关模块](../../../../demo/packing-route.js) [控制器](../../../../demo/controller.js) [存档](../../../../demo/storage.js)
- 绘制层级为 `0 / 10 / 20 / 30 / 40 / 41 / 50 / 60 / 70 / 80 / 90`。`20` 保留给下层路径，设置弹窗走现有 `90` 层。先齐备场景、独立火箭和挡片后才显示地图，首屏每个可见图块各绘一次底图和固定火箭。按固定泊位世界锚点绑定最近真实关卡所属章节。舱板使用该章完成比例的静止姿态，只有章节完成才点亮窗。 [Canvas 入口](../../../../demo/journal-ui.js) [资源需求](../../../../demo/resource-loading.js)
- 按 `s = contentWidth / 720` 等比换算，源像素先除以 2，图块世界周期为 `1731.5`。盘心触区在实际视口保持 **52×52 px**，随关牌滚动。首末限位保护整枚徽章与动作签。微信宿主的胶囊位置和底部安全区用于标题及限位，浏览器使用已标注的占位胶囊。 [微信视口与加载](../../../maintenance/repo-cleanup-audit.md#archive-1275)
- 正式微信构建加载 `packing-route-assets`，12 个静态资源和哈希已验证。分包大小 **2,008,528 B**。场景转为保持 1440×3463 的 WebP，其他静态 PNG 原样载入，运行时没有统一调色或全屏色罩。构建在临时验证目录完成，只有 P4 相关的生成模块和分包同步回现有微信项目。 [构建](../../../maintenance/repo-cleanup-audit.md#archive-1030) [分包清单](../../../maintenance/repo-cleanup-audit.md#archive-1269)

## ③ P3/P4 自检与证据

从仓库根目录运行。两种播放预览的采集命令及实际图集版本见上面的工程说明。

> 下述微信原工程的命令属于历史复现。原文件可从 [保护标签归档](../../../maintenance/repo-cleanup-audit.md#查阅归档) 取回。

```sh
node art/motion/route/packing/check.mjs
python3 docs/dev/route/packing/check_packing_assets.py
python3 docs/dev/route/packing/check_packing_assets.py --ready
node spikes/wechat-minigame/build.mjs
node --test demo/tests/packing-route.test.js demo/tests/packing-controller.test.js demo/tests/route-focus.test.js spikes/wechat-minigame/tests/navigation-touch.test.mjs
node demo/tests/packing-route-live-browser.mjs
```

实跑脚本使用已有 Playwright Chromium。可用 `PLAYWRIGHT_MODULE` 指向已有的 `playwright/index.mjs`，用 `PACKING_CANDIDATE` 指向已构建的候选仓库，用 `PACKING_EVIDENCE` 指定输出目录。仅使用隔离存档和本地资源。Node 回归为 48 通过，浏览器 A/D 为 12 组、页面错误 0。

| 阶段用例 | 实际覆盖 |
| --- | --- |
| A 双尺寸同态 | 浏览器及 Chromium 中的正式微信 `game.js` 船坞入口，各采 P18 可恢复与未开局。确认领取实际盘面、文本同位、四态、第 24 关实测小节节点。另用同一渲染器隔离检查 P118/P120 三位数。 |
| D 320×568 滚动和点击 | 两宿主实际触摸跨至少两道接缝，停稳时首末徽章完整。边缘内 25 px 可点击进入，边缘外 28 px 保留在地图。验证重玩返回与设置关闭后保留滚动位置。 |
| 原生门禁和设备范围 | `--ready` 仍有两条原生工程待交付。共用 UI 占位待正式件替换重采，正式 Spine 挂载与回执联调留给 P5。实体微信待验。 |

产物含构建哈希、宿主、尺寸、存档场景、结果及代表图。 [P4 实跑与复现证据](../../../review/route/packing/p4/README.md)
