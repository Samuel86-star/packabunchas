# 星讯编织台 · 第一批三项视觉缺陷复验（2026-11-13）

本目录保存「首教信签计数避让关闭键」「真实错格标记」「320×568 托盘居中铭牌」三项修复的当前运行证据。截图来自独立微信试玩预览包的真实 CommonJS、Canvas、字体和资源，经 `browser-harness.html` 与 CDP 真实触摸路径采集；不是设计合成图，也不是实体微信截图。

## 版本、宿主与采集条件

| 项 | 内容 |
| --- | --- |
| 版本 | `f6e7e93cd45e01b8c96d770b1181aa020b94171e` 加当前工作区改动；源码哈希见 `verification.json` |
| 构建 | 仓库根目录 `node spikes/wechat-signal/build.mjs`，产物 `spikes/wechat-signal/preview/` |
| 采集 | `node spikes/wechat-signal/capture.mjs`；47 个场景通过，页面与控制台错误均为 0 |
| 宿主 | Chromium 加载 `spikes/wechat-signal/browser-harness.html`；浏览器胶囊覆盖层不代表微信原生行为 |
| 输入与存档 | CDP 触摸事件；每场景独立 localStorage；从真实选关入口进入，真实拖放；只对 S03 注入合法 S01/S02 解锁记录 |
| 主要尺寸 | 320×568，底部安全区 0／34 px，胶囊中心 y=32、left=240；390×844，安全区 0 px、胶囊中心 y=42、left=310；另采 430×932 |
| 对照来源 | 同尺寸认可稿 `ui-art/board-and-feedback/`、`ui-art/onboarding-hints-and-reading/`；工艺参考 `ui-art/board.png` |

并排图由 `python3 spikes/wechat-signal/compare-evidence.py <采集目录> <输出目录>` 生成。旧 320 状态稿的托盘区域已明确标注「上沿居中铭牌替代旧左上标题」，不把被覆盖的旧排版当作新缺陷。

## 逐项结果

| 项目 | 功能结果 | 美术结果（本批自检） | 运行证据 |
| --- | --- | --- | --- |
| 1 首教信签计数避让关闭键 | **通过**。320 安全区 0／34 px 的 4/7 均可真实提交 E 到 `(0,12)`；继续到 5/7、6/7、7/7，关闭触区与行为未改。390 首教和主动提示主按钮路径通过。 | **通过**。最长首教标题、完整计数和 × 互不遮挡；E 的 2×3 落点完整。实测标题到计数最小净距 12.36 px，计数到关闭框最小净距 111.59 px；390 主动提示正文／标题到主按钮最小净距 60.36 px，主按钮到关闭触区保持 16 px。 | `s01-onboard-4of7.png`、`s01-safe34-4of7.png`、`s01-onboard-6of7.png`、`s01-safe34-6of7.png`、`s01-onboard-390x844-6of7.png`、`s01-hint-more-390x844.png`、`s01-hint-relation-390x844.png`、`detail-note-320.png`、`comparison-note.png` |
| 2 恢复真实错格标记 | **通过**。标记取自 `readFeedback` 的真实接触格；合法铜夹保留；移纸后标记跟随；定位仅把镜头从 `(-8,0)` 移到 `(-8,4)`，牌面、报告、历史和步数不变。数量、接触长度、符号、分组和重叠预览保持各自反馈及 PRD 优先级。 | **通过**。实际第二对错格 `(1,11)`／`(1,12)` 有赭红单格轮廓和 ×，有空间时显示引线「第二格不同」；正确格无错配标记。接触长度使用不同的虚线接点标记且无符号 ×，完整诊断不再省略；屏外方向签与底部诊断分离。 | `s01-mismatch.png`、`s01-mismatch-paper.png`、`s01-mismatch-located.png`、`detail-mismatch.png`、`s01-contact-length.png`、`s01-overlap.png`、`s03-failure-location.png`、`comparison-mismatch.png` |
| 3 恢复 320 托盘居中铭牌 | **通过**。320 三张完整候选与 H 约 15 px 露头、横滑翻页和真实拖放保留；390 五张同页；430 同结构。动态数量为实际候选数。 | **通过**。320／390／430 都有托盘上沿中轴暖纸铭牌、双铆钉和双轴居中文字。信签计数在铭牌下方中部固定槽，页点留在右侧。普通 320 槽位距底部缝线 4 px；34 px 安全区托盘为 `(20,357,280,82)`，铭牌不遮固定纸面，完整槽位距底部缝线 2 px。 | `s01-4of7.png`、`s01-onboard-4of7.png`、`s01-safe34-4of7.png`、`s01-tray-page-2.png`、`s01-4of7-390x844.png`、`s01-4of7-430x932.png`、`detail-tray-safe34.png`、`comparison-320.png`、`comparison-390.png`、`comparison-tray-safe34.png` |

上述「美术通过」仅指本批三项指定结构、间距与辨识度已经实际看图核对，不表示用户新增美术认可，也不扩展到底栏、提灯、纸纹、弹窗或其他部件。

## 文件索引

- **普通态原图**：`s01-4of7.png`（320×568）、`s01-4of7-390x844.png`（390×844）、`s01-4of7-430x932.png`（430×932）。
- **首教过程**：`s01-onboard-4of7.png`、`s01-onboard-5of7.png`、`s01-onboard-6of7.png`、`s01-onboard-7of7.png`；34 px 安全区另保留 `s01-safe34-4of7.png`、`s01-safe34-6of7.png`。
- **标准屏提示**：`s01-onboard-390x844-6of7.png`、`s01-hint-more-390x844.png`、`s01-hint-relation-390x844.png`。
- **诊断与回归**：`s01-mismatch.png`、`s01-mismatch-paper.png`、`s01-mismatch-located.png`、`s01-contact-length.png`、`s01-overlap.png`、`s03-failure-location.png`。
- **托盘翻页**：`s01-tray-page-2.png`。
- **原像素局部**：`detail-note-320.png`、`detail-mismatch.png`、`detail-tray-safe34.png`。
- **并排对照**：`comparison-320.png`、`comparison-390.png`、`comparison-note.png`、`comparison-mismatch.png`、`comparison-tray-safe34.png`。
- **完整采集报告**：`verification.json` 记录 47 个场景、视口、安全区、胶囊、源码哈希和错误列表；仓库只保留上述代表原图，其余场景可按入口重采。

## 自动化结果

| 命令 | 结果 |
| --- | --- |
| `node spikes/wechat-signal/build.mjs` | 通过，生成独立微信试玩包 |
| `node --test spikes/wechat-signal/*.test.mjs` | **84 项通过，0 失败** |
| `npm --prefix demo test` | **954 项通过，0 失败** |
| `node spikes/wechat-signal/capture.mjs` | **47 个真实 Canvas 场景通过，0 页面／控制台错误** |
| `git diff --check` | 通过 |

新增断言覆盖：信签实际字形边界与关闭／主按钮间距、关闭触区不变、铭牌存在及中轴与文字双轴居中、双铆钉、34 px 安全区槽位与缝线余量、错格轮廓对应真实接触格、合法铜夹保留、接触长度与符号错配区分、重叠试放与分组反馈区分、定位只移动镜头。

## 未覆盖与下一批边界

底栏、提灯、纸纹和弹窗工艺差异按用户要求留到下一批。来信出口保持独立试玩「返回选关」、正式航线「收好返航」，本批未改。

本轮未采实体手机 PNG，未重新执行微信开发者工具导入或编译；浏览器通过不等于实体微信通过。真实设备字体、安全区、触感、帧率和真人首教通过率仍待验。

本批对应产品宪章的可读因果、可控操作与低压恢复：诊断指向玩家真实接触格，首教不牺牲落点和关闭操作，托盘信息层级随真实数量更新，未改变规则、关卡或奖励。
