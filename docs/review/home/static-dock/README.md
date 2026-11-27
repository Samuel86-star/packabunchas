# 环形工作船坞 · 静态接入实采

本页保留静态回拼阶段的取样。当前隔离构建的真实 C01 解锁、P24 与 C02 存档接续和启动参数见[双续局实采](../convoy-save/README.md)。

[320×568](../../../maintenance/repo-cleanup-audit.md#archive-0763) · [390×844](../../../maintenance/repo-cleanup-audit.md#archive-0764) · [430×932](../../../maintenance/repo-cleanup-audit.md#archive-0765)

每档从左到右为新档船舱推荐、编队 C02 样本、船舱 P24 中断样本。三列均以原尺寸从客户端画布截取。2026-11-19 在 Chromium 的微信适配层采集，DPR 为 1。小屏模拟顶部安全区 20 px，另两档 44 px，后两档底部保留 21 px。设置使用模拟原生胶囊位置。实体微信待验。

## 画面与触控

- 从认可首访图及既有切件导出空船坞、静止检修泊位和五张无字牌，客户端回拼并排印牌名。首访角签、续玩签和铜边各自绘制。长屏的窗框和池水扩展，五牌与玩法预演保持等比。首访与回访构图参照[认可原稿](../legacy-art/README.md)。
- 新档可从推荐签或船舱牌进入 P01 所在地图。P24 样本经过正式船舱读档与校验，左下挂「续玩第 24 关」，点签后 P24 节点可见、可选。
- C02 使用受控的隔离状态。其余四条路线收到对应的真实触控后，显示路线、目标关号及地图待接入提示。五条路线间的存档选择和编队关卡接入留给下一阶段。
- 九组均通过设置打开与关闭、五处入口与焦点签实点、入口最小 44 px、不同入口至少 8 px 间隔和地图返回检查。空闲推进 2.2 秒后，对比截图像素相同。检查同时核对存储键仅属于当前样本。
- [隔离构建脚本](../../../maintenance/repo-cleanup-audit.md#archive-1423)使用正式转换器和源模块。运行 `node spikes/working-dock-static/build.mjs`（Python 3、Pillow），产物在同目录 `preview/`，可作为微信小游戏工程导入。启动参数 `dock=first`、`dock=convoy`、`dock=packing` 各用独立存储前缀。默认首访。构建内的静态美术分包为 1,737,162 字节。
- [触控与采集脚本](../../../maintenance/repo-cleanup-audit.md#archive-1429)通过构建内的微信适配层执行。准备 Playwright 和 Chromium 后运行 `node spikes/working-dock-static/check.mjs <输出目录>`。可用 `DOCK_PLAYWRIGHT_MODULE` 与 `DOCK_CHROME_PATH` 指定本机路径。输出九张原始 PNG 及实际命中框检查记录。

本轮验收范围为静态回拼、入口选择和触控。首访推荐可直接跳过，打开设置或浏览地图再回来仍保持焦点。独立构建不替换默认入口，正式存档迁移、整套动效与真机验证另行验收。

本次实采隔离包的 SHA-256 前 16 位为 `dock-view.js 9c01ec2ce0aa5f04`、`stage.jpg 33e12c37d7d2c045`、`parts.png 31f45d1d64708586`、`margins.jpg f15e0a55a4a1554d`。三张对照板的每列与对应原始 PNG 已逐像素校验。首次并行全量回归有三项提示求解时序断言失败。随后完整串行复跑，共享客户端 1003 项、微信适配层 168 项全部通过。
