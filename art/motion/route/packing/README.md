# 船坞 P3 Spine 交付

**运行导出与独立预览已验证，原生 `.spine` 工程待交付。** 未将 JSON 改名为原生工程，未修改生产门禁。本站资产仍不能标 `ready`。实际编辑器版本为 `null`，交换数据为 Spine 4.2，已使用仓库官方 Spine Canvas **4.2.119** 播放。

## 文件、来源与责任

本包负责船坞动效切件、时间轴、独立预览和恢复姿态。P4 只接入每个图块的静止姿态。正式 Spine 挂载、事件调度和通关回执去重留待 P5。`packing_berth.json`、`packing_berth.atlas`、`packing_berth.png` 为同名运行件，`images/` 为原生编辑器导入用独立图像，`source-manifest.json` 记录 2× 原位裁框和来源哈希。`rig-patch.json` 仅供主 Agent 按键合并，状态保持 `pending`。

来源为 `art/backgrounds/route/packing/rocket-paint-source.ora` 的船壳、活动舱板、琥珀玻璃和舱内；光源复用 `rocket-source.svg` 的原生灯层。舷窗反光、铜沿和暗部始终由原玻璃绘制；低亮暖光只裁在玻璃内部，稳定透明度 0.16，微亮峰 0.22，不加载旧大范围 `rocket_movable_glow`。静态泊位灯拆为灯壳、灯芯和局部暖槽，原整灯不得再重复绘制。

源中只有一块活动舱板，因此采用 `hinge_01` / `panel_01`，不复制出不存在的多块船体。压片来自该板右下真实紧固头，对应源像素从舱板切走，只绘一次。总装配行程 20 个 2× 像素，小节总关数由调用方传入，单次为 `20 / total`，五格预览为 4 像素；这是非常克制的滑槽变化，小屏可读性仍需最终主美确认。

## 播放与稳定态契约

根锚是图块 2× 坐标 **[1293.75,1183.125]**，逻辑坐标先除以二。以根锚平移后做 Canvas `scale(1,-1)` 再画 Spine，不能再次叠加绝对图块坐标。外部合成顺序为背景 → Spine → 坡道和门框；P1 已合入的补底不重复画。

必须槽位：`rocket_body`、`panel_01`、`closure_clip`、`window_glass`、`window_warm`、`berth_core`、`berth_warm`；另有 `hatch_interior`、`berth_casing`。骨骼包含 `rocket_root`、`hinge_01`、`closure_clip`、`berth`。同锚玻璃/暖光用相同原位区域；灯芯/暖光共用 `berth` 骨。

| 动画 | 30 fps 时间轴 | 证据 |
| --- | --- | --- |
| `ambient_idle` | F0/F54/F90/F138/F180，泊位峰 F54、窗峰 F90；6 秒无跳变循环 | `evidence/390-ambient-keys.png` |
| `packing_advance_module` | F0 原位、F4 压片微松、F12 到一格尾段、F18 贴合 | `evidence/320-advance-keys.png` |
| `packing_close_and_light` | F0 最后一格、F12 对齐、F19 扣紧、F26 暖窗、F34 稳定 | `evidence/390-close-keys.png` |
| `stable_unpowered` / `stable_complete` | 零时间稳定底光、压片扣紧，窗口分别 0 / 0.16 | `evidence/390-stable-keys.png` |

`pose.mjs` 导出 `applyPackingPose(spine,skeleton,data,input)`，输入 `modules,total,powered,animation,frame,reducedMotion,interrupted`。`modules` 是已经确认的当前装配数，播放推进时 F0 会回到它的前一格，再落在该确认数；动画回调不能写存档。每次从 setup pose 重建，两个图块各持自己的 Skeleton。未通电时 ambient 不会点亮窗口。弹窗、离屏、后台或减少动态效果由调用方置 `interrupted` / `reducedMotion`，立即按最新快照落到稳定态。

## Godot 选关首阶段

| 表现 | 时间轴与触发 |
| --- | --- |
| 当前关扫光 | `focus_hint` 进图后在 0.48–1.64 秒播放，3 秒循环。暖金斜光从左向右扫过徽章，沿铜环上缘带一小段高亮，随后掠过「出发／继续」签。牌面与动作签各自裁切，动作签亮度高于内盘，关号与文案最后绘制。 |
| 按压及滚动 | 点按使徽章压暗，盘心及 52×52 px 触区随原地图。松手惯性最长 0.22 秒，滚动限于首末安全区。按住和滑动中收起扫光，停稳且当前关完整可见时重新播放。 |
| 水岸、泊位与舷窗 | `ambient_idle` 每 6 秒错峰。左岸在原有反光附近绘三段短水纹，右侧灯芯和暖光在 F54 到峰，至约 2.25 秒仍保留大部分亮度，暖光在灯座周围随亮度轻扩再收回。黄铜件局部反光与左岸碎光错开。已通电舷窗于 F90 到峰，F138 恢复底光，亮度按图块覆盖的关卡是否已首通判定。灯芯、舷窗透明度增量峰值分别为 0.30、0.11。 |

弹窗、退后台和减少动态效果恢复各图块静态底光。石板凹槽、灯火、蒸汽和里程碑随进度绘制。P31 起的宽舱使用横向观景窗，彩旗、三段色温与侧景视差见分期设计单。 [Godot 原生时间轴](../../../../godot/scenes/packing/packing_route_lighting.tres) · [接入场景](../../../../godot/scenes/packing/packing_route.gd)

## 独立预览与实际检查

从仓库根开启 HTTP 服务后打开 `demo/tools/packing-spine-preview/index.html?width=390` 或 `?width=320`。浏览器入口提供 `packingSpinePreview.setPose({...})` 与 `snapshot()`，帧号为 30 fps。旁栏能选择动画、暂停、拖帧、切通电和减动效。

执行 `python3 art/motion/route/packing/build.py` 可由现有切件确定性再建导出；`node art/motion/route/packing/check.mjs` 已通过 1/5/6/10 关小节的 22 次逐格边界、未通电循环、减动效/打断恢复、实例隔离和首尾循环检查。`demo/tools/packing-spine-preview/capture.mjs` 使用本机 Playwright；需要时传 `PLAYWRIGHT_MODULE` 与 `CHROME_PATH`。

本轮 Chromium 实采 **36 张**、两档 **390×844 / 320×568**、浏览器错误 **0**。已实际查看两档整屏、推进、合拢和恢复关键帧。仓库保留两张代表整屏和八张关键帧裁片拼页；原始逐帧整屏留临时目录，位置和每帧状态、构建 HEAD、加载文件 SHA 见 `evidence/capture-manifest.json`。这是独立动效预览，未包含正式徽章、导航和触区，不能充当正式客户端整页验收；未进行实体微信验证。

产品宪章关联为低压、可中断以及成果被记住：暖灯只回应通电快照，演出中断不丢真实进度，无频闪或大范围光效。验证覆盖表现恢复，不声称本包验证了首次通关业务去重。

## Godot 返航庆祝

Godot 用 `ReturnMotion` 驱动选关页既有徽章、灯光和装配导轨轮廓。暖金焰火由先展开的星芒、短尾火花和较晚淡出的余烬组成，位置随本关关牌滚动。两档共用素材与时间轴。 [Godot 时间轴](../../../../godot/scenes/packing/packing_route_return.tres) · [绘制与挂点](../../../../godot/scenes/packing/packing_route.gd)

| 返航状态 | 关键帧（30 fps） | 表现 |
| --- | --- | --- |
| 普通首通 | 1.15 秒。0.27 秒开始传光，0.73 秒起松锁。 | 泊位暖窗与轻蒸汽回应，徽章翻亮，暖金光沿轨道点亮铆钉。下一关的挂锁弹开，「出发」签亮起。 |
| 破云档首通 | 1.80 秒。0.62 秒开始传光，1.20 秒起松锁。 | 现行 30 关配置共 5 个显式 `grand` 关（`P06`、`P12`、`P18`、`P24`、`P30`）首通叠加星芒、慢飘余烬和额外泊位回响。P30 在本关收尾。 |
| 重玩完成 | 0.40 秒。 | 只给本关徽章一次短亮。 |
| 点可玩关 | 0.22 秒。 | 轻推镜后进局，连点只发出一次请求。 |
| 减少动态效果 | 返回时立即显示 | 显示通关勾记和解锁结果。 |

返航庆祝（普通首通 1.15 秒、破云档首通 1.80 秒、重玩完成 0.40 秒）当前只在「起飞中顶部／宿主主动返回」与「P30 起飞结束／跳过」触发。P01–P29 满载后自动衔接进入下一关，不显示选关页，因此不触发返航庆祝；之后从新关点左上返回时，航线直接聚焦主线当前关。卷动、点关、返回、弹窗和切后台均可中断庆祝。对应存档进度可立即使用。离开、开菜单、切后台或开启减动效时清除临时光效。当前关原有扫光在庆祝结束后恢复。相关产品支柱是可控的完成收束与保留真实成果。 [双尺寸回归](../../../../godot/tests/packing_route_test.gd) · [两期设计单](visual-motion-upgrade.md)

## 原生工程阻塞与接续

本机 `/Applications`、`~/Applications`、`PATH` 和 Spotlight 未发现官方 Spine 编辑器。临时 `pack-dock-spine.*`、`lobby-freight-spine` 仅有运行库或历史采图脚本。官方 [CLI 文档](https://esotericsoftware.com/spine-command-line-interface) 支持把 JSON 导入 `.spine`；本次缺少执行该导入的正式编辑器，未使用其他格式伪造。

有合法编辑器后设置 `SPINE_EDITOR` 指向其可执行文件，运行 `sh art/motion/route/packing/import-native.sh`。随后必须在编辑器打开工程，核对独立图像、上述骨骼/槽、30 fps 与全部关键帧，保存并重新导出 JSON/atlas/图集，记录实际编辑器版本与原生工程 SHA，再重跑检查和采图。完成这些后才可更新 `rig-patch.json` 与总台账为 `ready`。
