# 拼合星图净图批次质检工具

这是 WP-5A 的隔离候选工具，不是 WP-5B 签发或发布命令。依赖 Python 3 + Pillow、Node、Godot 4.7.2 和已导入的当前 `godot/assets/`。工具只读当前运行资源的导入缓存，将所需代码、资源和缓存复制到临时工程；不启动编辑器、不进入游戏、不加载任何存档。原生图板需图形桌面，不能加 `--headless`。每次原生进程限时 180 秒；日志保留于输出的 `_renderer/`。

```sh
python3 -B godot/tools/chart_art_batch.py \
  --images /private/tmp/chart-net-batch \
  --levels docs/review/level-design-staging/star-chart-puzzle/levels \
  --out /private/tmp/chart-review-unique
python3 -B godot/tools/chart_art_batch_test.py
```

`--images` 接受任意非空子批次；每幅命名为 `j01.png` 至 `j30.png`，也接受 `ch1-j01.png`。每幅须有唯一对应暂存 JSON；未知文件、重复题号、无匹配 JSON、透明图、非 PNG、缺提示和非法规则均拒绝。未选中的暂存关卡不要求有画。默认要求净图宽高对应正方形逻辑格，允许不超过一个源像素的舍入误差。若画源分散，可用 `--batch /tmp/batch.json` 替代 `--images/--levels`，结构为 `{"entries":[{"staging":"/absolute/level.json","image":"/absolute/net.png"}]}`；相对路径以 batch 文件位置为基准。

输出必须是系统临时目录下**尚不存在**的目录，且不能位于仓库或与输入重叠；先解析符号链接再检查。工具没有覆盖或生产输出选项。失败保留当次临时诊断，下次使用新目录。PNG/JSON 暂存件、正式 cut-config、signed-sources、批准 manifest、运行资源、正式包与真实存档均不修改；不调用同步工具，不替换批准哈希。Godot 原生进程使用单独的 `WP5AChartReviewIsolated` 应用身份，日志写指定临时路径，脚本没有存档操作。

每题输出：

- `candidate-config.json`：与 `import_staging_levels.mjs` 共用 `chart_schema.mjs` 转换，含 route-local number/chapter、全部预置/初向/候选/三级 clues，以及 `imageSha256`、`cutSha256`。J23–J30 没有旧混合路线编号时保持 `globalNo: null`，不伪造序号。
- `pieces/*.png`、`reconstructed.png`、`difference.png`：取实际 `ChartArt.trace` 的凹凸边，导出透明拼片后重新读取 PNG 回拼。全部像素必须覆盖且四通道最大误差为 0。共享曲线顶点以 0.001 源像素量化消除单精度反向取样误差；共享栅格边界由行优先首片唯一持有，绝不从原图补缺口。报告分别记录缺口、共享边界数量与实际误差。此结果不替代设备纹理压缩后的复核。
- `grids/*.png`、`targets.md`：每枚**初局待拼**逻辑格覆盖 4×4 等面积参考格。预置不进入 S/U 分母；编号仅用于测量网格，绝不进入净图或盲辨页。
- `su-reviewer-a.json`、`su-reviewer-b.json`：独立人工标注表，分母为 `16×M`，保存本题 S/U 上限、画作和切分版本、实际候选槽尺寸。S/U 可重合，样格必须过半命中，按未舍入比例比较；差异超过 5 个百分点或涉及关键易混片须复核。字段保持 `null/not-run`，不以自动像素统计伪称双评通过。
- `blind/page-*.png`、`blind.html`：320×568 原生仪器图，每页三枚实际 41px 逻辑拼片，使用真实 `ChartLayout` 的 64×46 槽位、`ChartArt.piece` 的 UV、初向、轮廓和托盘素材。全套 N 片（含预置）按固定哈希乱序呈现，无片号、答案框或落位反馈；保留完整缩略画和可免费打开的全图。查看时浏览器保持 100%，不缩放 PNG。这不是完整游戏页面采图，也不包含真人触控/识别结论。
- `facilitator-only.json`：不要给盲辨者看；包含页序与片 ID 对照、两位评审逐片口述线索、可信错位排除、耗时及单片否决记录。任一片只能逐槽试插即退回整题。

`cut-input.json` 是切分身份的规范 JSON 字节，`cutSha256` 为该文件的 SHA-256，仅包含几何版本、图像尺寸、行列、片 ID/来源格/凹凸关系和原生轮廓。标题、提示、图片路径、评审状态或生成时间不参与；图片内容单独由原文件字节的 `imageSha256` 绑定。文案调整不会伪造新画或让相同切分失配。

批次 `manifest-draft.json` 固定 `approved: false`，分别记录输入/工具/原生渲染源的哈希、重建结果和待评项目。它不会改写暂存 JSON 的签批状态。`index.html` 是复验入口。

只为验证管线，可显式传 `--legacy-smoke` 将历史目录 `assets/art/journal-source/play/star-chart-puzzle/` 的原五幅代表图按新暂存规则切分；它允许并**报告**旧图比例不符，并固定标记 `legacy-pipeline-smoke-only`。旧图题意不对应新版构图，任何切分成功、全像素回拼成功或看图完成均不能视为新图签批、S/U 实测、双人盲辨或 WP-5B 解锁。正常生产候选不要使用此开关。
