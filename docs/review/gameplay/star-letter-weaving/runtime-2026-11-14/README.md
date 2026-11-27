# 星讯编织台 · S01 两档视觉目标接入验收（2026-11-14）

本目录记录本轮「390×844 普通 4/7、320×568／34 px 普通 4/7、320 首教 4/7、E 真实落下后的 5/7」接入结果。运行图由实际 Canvas、CommonJS、字体与生产资源绘制，经 `browser-harness.html` 和 CDP 真实触摸采集；不是目标稿贴图，也不是实体微信截图。

## 基准、版本与宿主

| 项 | 内容 |
| --- | --- |
| 认可基准 | [S01 两档视觉目标稿](../../../../game-design/gameplay/star-letter-weaving/ui-art/s01-target/README.md)；[board.png 工艺母版](../../../../game-design/gameplay/star-letter-weaving/ui-art/board.png) |
| commit | `f6e7e93cd45e01b8c96d770b1181aa020b94171e` |
| 工作区 | 含未提交改动，`verification.json` 记录 `dirty:true` 与本轮源码哈希 |
| 构建 | 仓库根目录 `node spikes/wechat-signal/build.mjs`，产物 `spikes/wechat-signal/preview/` |
| 宿主 | Chromium 加载 `spikes/wechat-signal/browser-harness.html`；浏览器胶囊不代表微信原生行为 |
| 输入与存档 | CDP 触摸；每场景独立 localStorage；真实选关、关闭首教、真实拖放；只对 S03 注入合法 S01/S02 解锁记录 |
| 尺寸／安全区 | 390×844／0 px，胶囊中心 y=42、left=310；320×568／34 px，胶囊中心 y=32、left=240；另补 320／0 px 和 430×932 |
| 采集 | `node spikes/wechat-signal/capture.mjs`，49 场景通过，页面与控制台错误均为 0 |
| 主包 | 1,732,843 B / 2,097,152 B |

320 普通态操作：从真实选关进入 S01，点击 `guide-close`，保持无选中、无历史。320 首教使用另一份全新隔离存档，从托盘真实拖 E 到 `(0,12)`，再采 5/7。390 普通态走同样入口。

本轮复验继续关闭剩余美术差异：进度纸签补独立暖纸底、细压边与 2 px 轻微阴影；320 铭牌为 `(101.5,356,117,16)`；完整候选槽中心距改为 67 px，首页 E–G 中心为 75／142／209，H 露头 15 px，接入 E 后 F–H 保持同槽距、I 露头 15 px。两档增强纸面连续压边、内沿亮边和卡片底边／接触落影，格点降低对比。390 主标题、`4 / 7`、工具文字和「译读星讯」分别使用 21／28／16／20 px；徽记为 64×56，星讯小铭牌宽 46 px 并带双铆钉，工具键内缝线降透明度，底板外圈和胶囊端帽不变。

## 逐项结果

| 验收项 | 功能 | 美术（本批自检） | 证据 |
| --- | --- | --- | --- |
| 顶部徽记和计数 | **通过**。主标题、短目标、S01、已接入与动态 `4 / 7` 均来自会话；E 后变 `5 / 7`。 | **通过**。信封徽记、叶饰、「星讯」小铭牌、右栏分排与两档位置均已实采。 | `s01-4of7-390x844.png`、`s01-ordinary-safe34-4of7.png`、`comparison-390.png` |
| 纸面占比与摘要 | **通过**。320 纸面保持 `(20,101,280,254)`，390 为 `(12,157,366,365)`；摘要根据真实接缝数更新。 | **通过**。普通摘要底部居中，首教移至落点左侧；旧左上「可拖动纸面」已移除。 | 四张必采原图、`comparison-320.png`、`comparison-390.png` |
| 真实牌阵及铜夹 | **通过**。A–D 真实竖列、三条合法接缝六枚铜夹；E 后四条八枚。 | **通过**。铜夹中心落在真实接触格，卡缘、格线、符号和牌号可辨。 | 同上及两档局部并排 |
| E 六格与实际拖放 | **通过**。真实触摸提交 `(0,12,r=0)`；5/7 的 E 为 `(144,300,32,48)`，底缘距纸面底边 7 px；转向、撤销启用。 | **通过**。落前六格虚影和落后完整 E 均不被裁切或遮挡；首步不自动移镜头。 | `s01-safe34-4of7.png`、`s01-safe34-legal-ghost.png`、`s01-safe34-5of7.png`、`detail-e-sequence.png`、`detail-tutorial-annotated.png`、`comparison-note.png` |
| 铭牌中轴与动态计数 | **通过**。待选 5 张变 4 张，信签纸签显示纸面 4/7→5/7。 | **通过**。320 铭牌约 117×16、中心 x=160，双铆钉、本体四角铆钉和动态文字齐全。 | `s01-safe34-4of7.png`、`comparison-tray-safe34.png` |
| 候选裁切 | **通过**。320 三张完整候选与约 15 px 邻页露头、横滑和拖放均使用同一裁切几何；390 五张同页。 | **通过**。候选外框、落影和居中卡号已接入，露头无越界。 | `s01-tray-page-2.png`、`s01-4of7-390x844.png` |
| 底栏图文与按钮状态 | **通过**。初局转向／撤销无触区且禁用，提示和译读可用；E 被选中且有历史后两键启用。后续 F/G、主动译读通过。 | **通过**。工具图标在上、文字在下，主按钮图文水平居中；禁用用对比度表达，皮革缝线、端帽和按压态保留。 | `s01-safe34-5of7.png`、`s01-onboard-7of7.png`、`s03-letter.png` |
| 触区与安全区 | **通过**。320／34 px 上排触区 `438–482`、译读 `490–534`，净距 8 px；底板可见面止于 532，未进入 y=534 安全区。320／0 px 只平移下部控件。 | **通过**。未缩纸面、格子或候选卡；触区与视觉面独立。 | `detail-tutorial-annotated.png`、`comparison-320-safe0.png` |

「美术通过」仅表示本批指定结构、位置与可见部件已经逐图核对，不表示用户新增美术认可，也不扩展到其他状态。

## 必采原图与并排图

| 状态 | 原始运行图 | 同尺寸认可稿并排 |
| --- | --- | --- |
| 390×844／0 px 普通 4/7 | [s01-4of7-390x844.png](../../../../maintenance/repo-cleanup-audit.md#archive-0573) | [comparison-390.png](../../../../maintenance/repo-cleanup-audit.md#archive-0562) |
| 320×568／34 px 普通 4/7 | [s01-ordinary-safe34-4of7.png](../../../../maintenance/repo-cleanup-audit.md#archive-0589) | [comparison-320.png](../../../../maintenance/repo-cleanup-audit.md#archive-0561) |
| 320×568／34 px 首教 4/7 | [s01-safe34-4of7.png](../../../../maintenance/repo-cleanup-audit.md#archive-0592) | [comparison-note.png](../../../../maintenance/repo-cleanup-audit.md#archive-0564) |
| 320×568／34 px E 后 5/7 | [s01-safe34-5of7.png](../../../../maintenance/repo-cleanup-audit.md#archive-0593) | [comparison-note.png](../../../../maintenance/repo-cleanup-audit.md#archive-0564) |

- 320／0 px 补测：[普通原图](../../../../maintenance/repo-cleanup-audit.md#archive-0575)、[首教原图](../../../../maintenance/repo-cleanup-audit.md#archive-0585)、[普通并排](../../../../maintenance/repo-cleanup-audit.md#archive-0560)。
- 首教局部：[无标注局部](../../../../maintenance/repo-cleanup-audit.md#archive-0567)、[E 六格／纸面底边／进度纸签／铭牌／y=534 标注图](../../../../maintenance/repo-cleanup-audit.md#archive-0568)、[「目标六格 → 合法虚影 → E 已接入」三连图](../../../../maintenance/repo-cleanup-audit.md#archive-0566)。
- 后续回归：[7/7](../../../../maintenance/repo-cleanup-audit.md#archive-0588)、[390 主动提示](../../../../maintenance/repo-cleanup-audit.md#archive-0578)、[翻页](../../../../maintenance/repo-cleanup-audit.md#archive-0597)、[错格定位](../../../../maintenance/repo-cleanup-audit.md#archive-0580)、[重玩恢复](../../../../maintenance/repo-cleanup-audit.md#archive-0572)、[无感续局](../../../../maintenance/repo-cleanup-audit.md#archive-0570)、[成功来信](../../../../maintenance/repo-cleanup-audit.md#archive-0599)。

## 自动化结果

| 命令 | 结果 |
| --- | --- |
| `node spikes/wechat-signal/build.mjs` | 通过，生成独立微信试玩包 |
| `node --test spikes/wechat-signal/*.test.mjs` | **86 项通过，0 失败** |
| `npm --prefix demo test` | **955 项通过，0 失败** |
| `node spikes/wechat-signal/capture.mjs` | **49 场景通过，0 页面／控制台错误** |
| `git diff --check` | 通过 |

断言覆盖两档骨架、目标徽记与动态计数、摘要与真实接缝、E 六格及首步镜头、铭牌中轴与四角铆钉、候选外框与裁切命中、底栏上下图文、独立触区、安全线、后续 F/G、主动提示、错格定位、重玩恢复和续局。另修复分数镜头吸附产生 `-0` 的持久化坐标问题，保留真实拖放回归。

## 仍有差异与未验证

- 设计稿是合成渲染图，运行图是 Canvas 程序绘制。纸纹颗粒、铜夹金属高光、皮革笔触及字体抗锯齿仍有细微差异；现有皮肤已能覆盖目标结构，没有新增缺料部件。
- 390 首教与 430 为按本轮锚点适配，未提供同状态认可单帧；不宣称逐像素一致。320／0 px 下部控件按宿主留白平移 15 px，与 34 px 目标稿的下部位置不同，纸面和牌阵不变。
- 本轮未采实体手机 PNG，未执行微信开发者工具导入或编译。实体微信字体、安全区、触感、帧率和真人首教通过率仍待验。

本批对应产品宪章的可读因果、可控操作与低压恢复：牌阵、接缝和摘要来自真实状态，首教保留完整落点与可恢复操作，未改规则、牌组、提示、译读、存档或奖励。
