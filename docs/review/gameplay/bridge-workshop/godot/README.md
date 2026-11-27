# 陨石立交 Godot · B01–B04 整改复审

[当前玩法](../../../../game-design/gameplay/bridge-workshop/README.md) · [局内定案](../../../../game-design/gameplay/bridge-workshop/ui-art/godot-art-direction.md) · [演出定案与硬门禁](../../../../../art/motion/bridge-workshop/b04-motion.md#六双轨验收责任矩阵与反平淡硬验收门禁)

**终审状态 · 主美终审全量签收通过（2026-11-27，终轮托盘正下方居中字母与 3D 路线端点微标已 2× 原像素复核关闭；实体微信真机触控、安全区与扬声器混音留待真机联调复验）。**

## 托盘字母与路线端点

- 托盘构件的绘制中心上移 3.5 逻辑 px。字母在可见轮廓中心下方，墨迹顶沿距构件或回槽虚线框 4.5 逻辑 px。320 只淡出选中件字母，0.10 秒内完成，取消选中即开始淡回。390 字母常显，按钮面与字母保留净空。两档拼图包含选中、转正和复位。
- 「实桥」随上层桥头入口投影，「空路」随下层涵洞出口投影。车舟矢量微标与文字均水平绘制，在铜框内约束位置并避开观察耳、落层键和拾取面。两档回归覆盖 360° 轨迹，每 5° 在三档俯仰验证两枚微标的位置，并核对观察切层透明度 0.85／0.98／0.32。
- 微标继承空间控件的演出透明度，回执稳态恢复。四段 30 fps 有声 MP4、四张 10 fps 连续接触表及原生关键帧均从当前构建重采。

## 七项原像素复验

[320 原像素局部拼图](screenshots/320-pixel-review.png) · [390 原像素局部拼图](screenshots/390-pixel-review.png) · [像素测量](measurements.json)

局部拼图直接裁自两档原生 2× PNG，每个裁片按 1:1 粘贴。以 100% 打开检查字形及倒角，表内距离均为逻辑 px。

| 复验项 | 320 | 390 |
| --- | --- | --- |
| 双路标识 | 本轮改用投影微标，距铜框内缘至少 8 | 同左 |
| 托盘铜铭牌 | 按两枚铆钉内缘的净空定位文字组中心 | 同左 |
| 首教反馈和第 3 层提示 | 首教按两铆钉之间对齐，提示按正文区安全折行 | 首教按两铆钉之间对齐，第 3 层提示完整单行 |
| 观察仪表耳 | 滑钮到最近档位字顶 ≥6，左右端字各留 16.5 | 滑钮到最近档位字顶 ≥5.5，左右端字各留 16.5 |
| 落层双键 | 同尺寸、圆角与 1.2 细边，上下两态字形中心逐轴误差 ≤0.25 | 同左 |
| 五层可见外沿 | x=12 / 308 | x=20 / 370 |
| 上层导向、悬挑影与试跑 | A 顶面可见东向实心箭头，悬挑影落在下层格。暖金播放三角与字形整组居中 | 同左 |
| 三键与底板垂直对齐 | 按钮面与皮革底板共用 `y=508` 中线 | 按钮面与皮革底板共用 `y=785` 中线 |

五层横向边界以隐藏背景后的同一 Godot 视口测得，取主体 Alpha ≥166/255，排除外侧半透明抗锯齿。落层使用 B04 开局和切至「上」两图核对两键选中与未选中状态。仪表耳与落层测量内置于采集打包脚本。

## P0 阻断项

| 项目 | 本次验收口径 | 证据 |
| --- | --- | --- |
| 说明底部返回 | 三页均使用独立宽皮革底板，文字可见墨迹双轴居中。点击返回原盘面。 | 见两档三页说明 |
| 提示与托盘 | 正文与铆钉之间留白，按字形宽度折行，右侧为独立按钮。纸签与托盘铜铭牌间距 ≥6 px。 | 见三层提示与多页托盘 |
| 测绘槽 | 四边连续闭合的标尺铜框，顶部凸起观察耳。左右引道和四座柱灯留在框外。 | 见 B04 开局与满载 |
| 小屏构图 | B04 满载顶角离观察字形至少 8 px。双路微标在槽内，部件、铆钉及触区分别校验。 | 见 B04 满载、转正和 2× 局部 |
| 试跑与通关 | 舟体全程 `z=0`，堵路时在入口前沿水面回弹。斜视交汇通过实体桥体遮挡。全屏爆点使用双色连续环、八束羽光与星图星芒。底部跳过保留 150 ms 空窗。盖章在回执卡落稳后开始。 | 见诊断帧、A／B 连续表与起印帧 |

## P1 品质复核

- 邻页露边裁入托盘麻纸有效区，铜边圆点显示当前页。选中面保留原材质，外缘绘制 2 px 暖铜轮廓与柔光。旋钮用矢量箭头，与「转正」共用视觉中线。
- 三类建材分别有方向微渐变、内倒角、木纹或细石纹与地面接触影。紫灰建材使用细低透星斑。砂岩基座有独立侧壁。
- 禁用撤销标注以暖灰色呈现，满件的试跑键有琥珀邀请光。
- 回执使用共用无星暖纸底，标题和三项勾选作为一组居中，为右上实体铜章留出净空。

## 功能回归

- 大厅 3 号石桥进入选关。B01–B04 按首通顺序解锁，B05 保持锁定。普通退出保留盘面。通关后「返回航线」只消费一次回执，冷启动恢复已通关与回执消费状态。
- 规则加载自 `demo/phase-one/bridge-levels.js`。四关的见证和反例分别通过，另核对 JavaScript 与 Godot 的刚体朝向顺序和 13,500 个候选落点。失败试跑反馈上层、下层和构件三项。B01 的 2/2 堵路反例回执为「上层断 · 下层堵 · 构件齐」；观察、落层和撤销互不改写。
- 两档实跑覆盖拾取面、精确落位、落层、观察、轨道返回、顺转／转正、提示与六件分页夹具。局内菜单可直接重玩，撤销可还原上局。存档测试覆盖损坏、旧场景的并发保存和写入失败保护。
- 独立时间轴回归覆盖 A／B／C、失败诊断、跳过后 149／150 ms 触区边界、减少动态效果、切后台停音和稳定回执。本轮 20 个 Godot 回归脚本全部通过，范围含大厅、选关、设置、船舱、星讯及拼合星图。本轮沿用已核对哈希的规则及存档代码。上一轮立交 JavaScript 规则回归 19 项通过。上一轮全量 Web 回归通过 1,022 项，另有 16 项失败集中在旧版航线交互与工作船坞素材哈希，已隔离立交和 Godot 路径复现。

本轮承接产品宣言的空间因果和低压恢复。玩家可独立检查两层并亲自试跑，诊断指出三项条件，合法盘面可中途退出和恢复，通关状态在地图留下下一关入口。试玩理解率与自愿续玩仍需玩家验证。

## 2× 编辑态与诊断

Godot 4.7.2 macOS Compatibility 原生视口截图。小屏 `320×568 @ 640×1136` 使用 34 px 底安全区。标准屏 `390×844 @ 780×1688` 使用 0 px。采集走内存盘面，弹窗用隔离偏好。

| 状态 | 320 | 390 |
| --- | --- | --- |
| B01 首教 | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0099) | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0141) |
| B04 开局 | [图](screenshots/320-b04-opening.png) | [图](screenshots/390-b04-opening.png) |
| B04 落层切到「上」 | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0124) | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0166) |
| B04 满载与底栏邀请光 | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0131) | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0173) |
| 骑沿旋转钮 | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0133) | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0175) |
| 偏转后「转正」 | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0135) | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0177) |
| 取消选中，字母淡回 | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0123) | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0165) |
| 两件待装 | [图](screenshots/320-b04-two-pending.png) | [图](screenshots/390-b04-two-pending.png) |
| 上层观察与实桥微标 | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0136) | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0178) |
| 下层内缩虚线 | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0132) | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0174) |
| 四角度冲突 | [0°](../../../../maintenance/repo-cleanup-audit.md#archive-0116) · [90°](../../../../maintenance/repo-cleanup-audit.md#archive-0118) · [180°](../../../../maintenance/repo-cleanup-audit.md#archive-0120) · [270°](../../../../maintenance/repo-cleanup-audit.md#archive-0122) | [0°](../../../../maintenance/repo-cleanup-audit.md#archive-0158) · [90°](../../../../maintenance/repo-cleanup-audit.md#archive-0160) · [180°](../../../../maintenance/repo-cleanup-audit.md#archive-0162) · [270°](../../../../maintenance/repo-cleanup-audit.md#archive-0164) |
| 冲突标记 2× 局部 | [0°](../../../../maintenance/repo-cleanup-audit.md#archive-0115) · [90°](../../../../maintenance/repo-cleanup-audit.md#archive-0117) · [180°](../../../../maintenance/repo-cleanup-audit.md#archive-0119) · [270°](../../../../maintenance/repo-cleanup-audit.md#archive-0121) | [0°](../../../../maintenance/repo-cleanup-audit.md#archive-0157) · [90°](../../../../maintenance/repo-cleanup-audit.md#archive-0159) · [180°](../../../../maintenance/repo-cleanup-audit.md#archive-0161) · [270°](../../../../maintenance/repo-cleanup-audit.md#archive-0163) |
| 三层提示 | [观察](../../../../maintenance/repo-cleanup-audit.md#archive-0100) · [关系](../../../../maintenance/repo-cleanup-audit.md#archive-0101) · [一步](../../../../maintenance/repo-cleanup-audit.md#archive-0102) | [观察](../../../../maintenance/repo-cleanup-audit.md#archive-0142) · [关系](../../../../maintenance/repo-cleanup-audit.md#archive-0143) · [一步](../../../../maintenance/repo-cleanup-audit.md#archive-0144) |
| 共用设置 | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0112) | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0154) |
| 三步玩法说明 | [1](../../../../maintenance/repo-cleanup-audit.md#archive-0109) · [2](../../../../maintenance/repo-cleanup-audit.md#archive-0110) · [3](../../../../maintenance/repo-cleanup-audit.md#archive-0111) | [1](../../../../maintenance/repo-cleanup-audit.md#archive-0151) · [2](../../../../maintenance/repo-cleanup-audit.md#archive-0152) · [3](../../../../maintenance/repo-cleanup-audit.md#archive-0153) |
| 六件托盘横滑夹具 | [第 1 页](screenshots/320-b04-paged-tray.png) · [第 2 页](screenshots/320-b04-paged-tray-second.png) | [第 1 页](screenshots/390-b04-paged-tray.png) · [第 2 页](screenshots/390-b04-paged-tray-second.png) |
| 2× 局部 | [目标签](../../../../maintenance/repo-cleanup-audit.md#archive-0139) · [托盘](screenshots/320-tray-detail.png) | [目标签](../../../../maintenance/repo-cleanup-audit.md#archive-0181) · [托盘](screenshots/390-tray-detail.png) |
| 失败试跑 | [上层](screenshots/320-failure-00.45.png) · [下层](../../../../maintenance/repo-cleanup-audit.md#archive-0137) · [诊断](../../../../maintenance/repo-cleanup-audit.md#archive-0138) | [上层](screenshots/390-failure-00.45.png) · [下层](../../../../maintenance/repo-cleanup-audit.md#archive-0179) · [诊断](../../../../maintenance/repo-cleanup-audit.md#archive-0180) |

## 三档演出与硬门禁

A、B 分别用 B01、B04 的合法见证盘面。MP4 为 30 fps，音轨用原 WAV 按实际 `SFX` 触发时标混入。末尾保留约 0.28 秒回执稳态。C 档重玩与中断走自动化。

| 视口与档位 | 有声 MP4 | 10 fps 连续接触表 | 原生 2× 关键帧 |
| --- | --- | --- | --- |
| 320 · B01 A | [视频](../../../../maintenance/repo-cleanup-audit.md#archive-0096) | [接触表](motion/320-b01-10fps.png) | [车](../../../../maintenance/repo-cleanup-audit.md#archive-0103) · [舟](../../../../maintenance/repo-cleanup-audit.md#archive-0104) · [入暮](../../../../maintenance/repo-cleanup-audit.md#archive-0105) · [交汇](../../../../maintenance/repo-cleanup-audit.md#archive-0106) · [触卡](../../../../maintenance/repo-cleanup-audit.md#archive-0107) · [稳态](../../../../maintenance/repo-cleanup-audit.md#archive-0108) |
| 390 · B01 A | [视频](motion/390-b01.mp4) | [接触表](motion/390-b01-10fps.png) | [车](../../../../maintenance/repo-cleanup-audit.md#archive-0145) · [舟](../../../../maintenance/repo-cleanup-audit.md#archive-0146) · [入暮](../../../../maintenance/repo-cleanup-audit.md#archive-0147) · [交汇](../../../../maintenance/repo-cleanup-audit.md#archive-0148) · [触卡](../../../../maintenance/repo-cleanup-audit.md#archive-0149) · [稳态](../../../../maintenance/repo-cleanup-audit.md#archive-0150) |
| 320 · B04 B | [视频](../../../../maintenance/repo-cleanup-audit.md#archive-0097) | [接触表](motion/320-b04-10fps.png) | [车](../../../../maintenance/repo-cleanup-audit.md#archive-0125) · [舟](../../../../maintenance/repo-cleanup-audit.md#archive-0126) · [入暮](../../../../maintenance/repo-cleanup-audit.md#archive-0127) · [交汇](../../../../maintenance/repo-cleanup-audit.md#archive-0128) · [触卡](../../../../maintenance/repo-cleanup-audit.md#archive-0129) · [稳态](../../../../maintenance/repo-cleanup-audit.md#archive-0130) |
| 390 · B04 B | [视频](motion/390-b04.mp4) | [接触表](motion/390-b04-10fps.png) | [车](../../../../maintenance/repo-cleanup-audit.md#archive-0167) · [舟](../../../../maintenance/repo-cleanup-audit.md#archive-0168) · [入暮](../../../../maintenance/repo-cleanup-audit.md#archive-0169) · [交汇](../../../../maintenance/repo-cleanup-audit.md#archive-0170) · [触卡](../../../../maintenance/repo-cleanup-audit.md#archive-0171) · [稳态](../../../../maintenance/repo-cleanup-audit.md#archive-0172) |

1. 比较两档连续表的分路点亮、全景入暮、交汇和回执落印。交汇标记为 2.05 秒，另采 2.18 秒的双环扫出帧。A 档 3.04 秒落印，B 档 3.49 秒落印，C 档 1.44 秒由自动化验证。起印帧卡片已经落稳，可核对实体铜章的起始尺寸与角度。
2. 庆典保留斜三季度视角。从开口观察下层货舟经过交叉格，上方实体桥面遮挡舟身。回执态恢复编辑视角。失败驶入段切向北侧入口，水面投影与舟的接触点使用同一坐标。
3. 光环与灯束使用连续着色器，尾迹使用弧形收尖的渐隐顶点网格。原生帧按 RGB 三通道均 ≥247 统计近白占比。[逐视频测量](measurements.json)
4. 目标签 B04 左右可见墨迹组中线相差 0.25／0.00 逻辑 px。四角度红叉、旋转与转正、核准章和结果按钮的净空见上图。材质、四幕节奏及穿桥观感交主美按同一套证据终审。实体手机触控、性能、屏幕安全区与微信宿主待验。

| 交汇扫出与起印 | 320 | 390 |
| --- | --- | --- |
| B01 双环扫出 | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0098) | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0140) |
| B01 卡片落稳后的起印 | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0113) | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0155) |
| B04 双环扫出 | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0114) | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0156) |
| B04 卡片落稳后的起印 | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0134) | [图](../../../../maintenance/repo-cleanup-audit.md#archive-0176) |

## 素材、同步与边界

- [峡谷分层与 SHA-256](../../../../../art/backgrounds/bridge-workshop/manifest.json) · [专属 UI 与车舟、核准章](../../../../../art/ui/bridge-workshop/manifest.json) · [10 项 WAV 与制作记录](../../../../../art/motion/bridge-workshop/audio/manifest.json)
- 场景主图从保留的 ImageGen 原图规范化至 1440×3116，2× 文件与原图分别留档。布局及局内文字由 Godot 渲染。蒸汽复用船舱切件，托盘与纸签复用星图切件，回执复用共用的无星暖纸。
- 托盘圆点复用星图布局。三槽、横滑阈值和端点阻尼按星图契约接入，立交自己的拾取手势负责切页与起拖的仲裁。
- `node godot/tools/sync_assets.mjs` 同步桥工坊资源与关卡目录，并检查输入和运行副本。仅维护这次新增的场景与资产清单。实际玩家档案未作为验证输入。
- Godot 清单的 228 个运行文件均通过 SHA-256 校验，其中 25 个桥工坊文件还核对了源文件哈希。另比对三件英雄资产、规则／存档和演出主体文件的既有哈希。落层双键改用同一绘制工艺，清理废弃的激活态切件、运行副本、导入元数据和缓存。桥工坊孤立 `.import` 为 0。[哈希与回归清单](verification.json)

## 复现

```sh
node godot/tools/sync_assets.mjs
godot --headless --path godot --editor --import --quit
godot --headless --path godot --script res://tests/bridge_attempt_test.gd
godot --headless --path godot --script res://tests/bridge_board_test.gd
godot --headless --path godot --script res://tests/bridge_motion_test.gd
godot --path godot --disable-vsync --fixed-fps 30 --script res://tests/capture_bridge.gd -- /tmp/bridge-320 320
godot --path godot --disable-vsync --fixed-fps 30 --script res://tests/capture_bridge.gd -- /tmp/bridge-390 390
python3 godot/tools/package_bridge_capture.py /tmp/bridge-320 /tmp/bridge-390 docs/review/gameplay/bridge-workshop/godot
```
