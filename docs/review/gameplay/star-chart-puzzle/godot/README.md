# 拼合星图 · Godot 实跑验收

现行候选区的逐片实形居中、常驻动作行、拼片正上方的旋转钮、纸面页点及双尺寸实采见[候选区验收](candidate-tray.md)。

本页为原五关画作及旧 J04 专属演出实录。当前 30 张净图、三尺寸运行范围与包体见 [WP-5B](../wp-5b.md)。


**「星盘启封 · 穹顶升辉」v2 已获主美终审全量签收通过（2026-11-27）。** 使用 macOS Godot 4.7.2 Compatibility，隔离存档从大厅经选关进局。320×568 逻辑屏保留 34 px 底部安全区，原生帧缓冲为 640×1136。390×844 逻辑屏输出 780×1688。既有编辑态图册仍作为签收基准（实体微信真机屏幕、触控与扬声器混音留待真机联调复验）。

[动画定案与硬门禁](../../../../../art/motion/star-chart-puzzle/j04-motion.md) · [风格锚定稿](../../../../../art/concepts/star-chart-puzzle/board/style-anchor-concept.png) · [锚定稿与 J04 编辑态对照](details/anchor-parallel.jpg) · [SHA-256](SHA256SUMS)

## 星盘启封 · 穹顶升辉

| 运行证据 | J01 A 档 320 | J01 A 档 390 | J04 B 档 320 | J04 B 档 390 |
| --- | --- | --- | --- | --- |
| 自然播放至落印及约 0.5 s 余韵 | [30 fps 有声 MP4](../../../../maintenance/repo-cleanup-audit.md#archive-0467) | [30 fps 有声 MP4](screens/390-j01-illuminate.mp4) | [30 fps 有声 MP4](../../../../maintenance/repo-cleanup-audit.md#archive-0475) | [30 fps 有声 MP4](screens/390-j04-illuminate.mp4) |
| 全程每 0.1 s 连续取帧 | [10 fps 接触表](details/320-j01-contact.jpg) | [10 fps 接触表](details/390-j01-contact.jpg) | [10 fps 接触表](details/320-j04-contact.jpg) | [10 fps 接触表](details/390-j04-contact.jpg) |
| 0.22 s 熔缝入夜 | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0461) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0479) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0468) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0485) |
| 0.85 s 微缩画作、双星盘与前景星轨 | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0462) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0480) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0469) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0486) |
| 1.12 s 锁合爆点 | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0463) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0481) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0470) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0487) |
| 1.27 s 双环、扫光与全屏庆典粒子 | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0464) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0482) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0471) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0488) |
| 2.14 s 彗星越过右上框 | — | — | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0472) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0489) |
| 火漆触卡 | [2.23 s](../../../../maintenance/repo-cleanup-audit.md#archive-0465) | [2.23 s](../../../../maintenance/repo-cleanup-audit.md#archive-0483) | [2.73 s](../../../../maintenance/repo-cleanup-audit.md#archive-0473) | [2.73 s](../../../../maintenance/repo-cleanup-audit.md#archive-0490) |
| 落印稳态 | [2.45 s](screens/320-j01-a-end.png) | [2.45 s](screens/390-j01-a-end.png) | [2.95 s](screens/320-j04-b-end.png) | [2.95 s](screens/390-j04-b-end.png) |
| 实测音效时标 | [JSON](screens/320-j01-a-cues.json) | [JSON](screens/390-j01-a-cues.json) | [JSON](screens/320-j04-b-cues.json) | [JSON](screens/390-j04-b-cues.json) |

### SCP-M-06 四项门禁

1. **四幕构图。** 逐帧对照双屏 MP4 和接触表，核对熔缝退场、画框微缩悬浮、回弹冲大及火漆落印。完成后仍有 12 粒慢升余韵星尘。
2. **星盘露出。** 取 0.85 s 的真实画框与舞台边界，沿黄铜外刻度轨采样 720 点，扣除框体遮盖及屏幕裁切。J01 小屏／标准屏为 90.6%／81.7%，J04 为 85.0%／76.1%，四组均超过 70%。10 fps 连续帧可见外环顺转、内弧逆转及压过画作的前景星轨。
3. **明暗与暖光。** 核对 0.22–0.30 s 奶油金熔缝、1.12–1.32 s 双层冲击波及斜扫光、J04 的窗灯、灯塔光锥与右上破框彗星。亮芯集中在局部，水彩云层保有层次，顶栏仍可辨认。将四支影片等比取样至 160 px 宽检查全部帧，RGB 三通道均 ≥247 的面积峰值为 0.044%。
4. **落印。** 星章俯冲、触卡后轻弹并溅出金粉。完成卡标题、题名、计数和独立返航按钮均清晰可读，实体火漆章留在右上。跳过、减动效与回前台均停在带静置星章的完成画面。

A／B／C 跑完分别为 2.45／2.95／1.30 s。实拍 A 89 帧、B 104 帧，以 Godot 连续渲染每隔一帧采集，接触表从归档 MP4 每三帧解码一张。实际四段音效时标写入 JSON，归档影片以原 WAV 混入 AAC 48 kHz 音轨，包含 F0 铜扣附音和按演出相位变速的仪盘音。落印 WAV 长 250 ms。重玩档的时间轴事件为 0.00／0.24／0.52／1.13 s，60 Hz 实跑时标在对应下一帧内，回归覆盖两档屏幕。 [C 档 320 实测](screens/320-j01-c-cues.json) · [C 档 390 实测](screens/390-j01-c-cues.json) · [WAV 制作与清单](../../../../../art/motion/star-chart-puzzle/audio/README.md)

### 2× 光效精修复验

- **1.12／1.27 s 冲击波。** 连续径向光环取代逐段描线，保留暖金亮芯和琥珀晕。核对双屏 2× 原图，弧面接缝消失，320 档底部安全区前逐渐淡出。 [320 爆点](../../../../maintenance/repo-cleanup-audit.md#archive-0470) · [320 扩散](../../../../maintenance/repo-cleanup-audit.md#archive-0471)
- **1.12／1.27 s 放射晨光。** 放射光束两侧及末端羽化，返回键下方的硬边三角已消除。 [390 爆点](../../../../maintenance/repo-cleanup-audit.md#archive-0487) · [390 扩散](../../../../maintenance/repo-cleanup-audit.md#archive-0488)
- **2.00–2.25 s 破框彗星。** 弧形拖尾由暖金亮芯渐缩至尖端，越框后仍可辨认四角星头、柔光核和尾随星屑。 [320 越框](../../../../maintenance/repo-cleanup-audit.md#archive-0472) · [390 越框](../../../../maintenance/repo-cleanup-audit.md#archive-0489)
- **复验范围。** J01／J04 四支有声 MP4、四张 10 fps 接触表和对应关键帧来自本轮采集。锁定灯芯同相位后，双尺寸 J04 编辑态 RGBA 摘要仍与已签收基线一致。两档从独立的 Godot 冷启动运行同一套局内测试。星图规则、双屏局内和共用航线回归通过。资源清单 SHA-256 保持一致，星图运行目录无废弃副本或孤立导入元数据。

## 编辑态逐像素复验

使用本轮开始前冻结的 Godot 场景和当前场景，分别原生渲染 J04 6/12 同一开局，两边锁定灯芯同一相位。320 档整屏比较 **0／727,040** 像素变化，390 档整屏比较 **0／1,316,640** 像素变化。与签收自然呼吸截图直接比较时，差异限定在鹅颈灯芯和暖光罩区域。签收编辑态 PNG 与旧网页认可稿保持原有版本。 [同相位 RGBA 哈希](details/editor-pixel-parity.json)

## 双尺寸编辑态与桌面实跑

| 状态 | 320×568，640×1136 @2× | 390×844，780×1688 @2× | 660×1428 桌面 |
| --- | --- | --- | --- |
| J01 首教 3/6 | [整屏](screens/320-j01-teaching.png) | [整屏](screens/390-j01-teaching.png) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0494) |
| J01 第 3 层主动揭示、0° 小样与双标 | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0466) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0484) | |
| J07 选中灯塔 270° | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0476) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0491) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0496) |
| J07 顺转归正 0° | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0477) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0492) | |
| J21 末页七点、左露边与最长题名 | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0478) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0493) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0497) |
| J04 开局 6/12、木铜画框与凹槽 | [整屏](screens/320-j04-idle.png) | [整屏](screens/390-j04-idle.png) | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0495) |
| J04 开局，宿主底部安全区 0 px | [整屏](../../../../maintenance/repo-cleanup-audit.md#archive-0474) | | |
| J04 查看全图 | [整屏](screens/320-j04-reference.png) | [整屏](screens/390-j04-reference.png) | |

## 四项精修复验

| 项目 | 实际核对 |
| --- | --- |
| 纸签整组墨迹 | 常规标题与副标、首教三行、右栏「已拼合」与数字都按可见字形高度居中，沿用物理像素对齐、无 mipmap 和加重文楷。在 J01、J07、J21 两档 2× 实跑图上，左右墨迹中轴相差最多 0.25 逻辑 px。 [320 字形](details/320-type.png) · [390 字形](details/390-type.png) · [660 字形](../../../../maintenance/repo-cleanup-audit.md#archive-0460) |
| 托盘拼片与骑沿旋钮 | 320 三槽中心下移 5 px 至 `y=403`，390 下移 4 px 至 `y=664`，片尺为 41／62 px。旋钮触区均为 44×44，距抓区均为 8 px，距底栏为 8／12 px。J07 以 0.88× 中段微缩完成正常和五次合并顺转轮廓校验。 [320 托盘](details/320-tray.png) · [390 托盘](details/390-tray.png) |
| 静默提示 | 两侧暖褐线各长 18 px、宽 0.9 px，从实际墨迹边界向外留 7.5 px。线与默认提示共用淡入淡出透明度。「已固定」等反馈只显示文字。 |
| 小屏棋盘与安全区 | 320 档纸签到框 6 px、框到铭牌至少 7 px、框厚 8 px。34 px 安全区下，J04/J07 单格从 52 增至 56 px，底栏止于 y=534。宿主底部安全区为 17／0 px 时，单格分别为 60／64 px，底栏跟随安全线，触区净距保持。 [320 木铜框](details/320-frame.png) · [390 木铜框](details/390-frame.png) · [320 无预留](../../../../maintenance/repo-cleanup-audit.md#archive-0474) |

局部图以原始物理像素裁切拼接。并排图等比缩放供整页构图对照。编辑态局部继续作为布局与材质参照。

## 玩法回归

- 星图规则与整局交互通过。实际从选关进入 J01、J03、J04、J07、J21，覆盖旋转、跨尺度拖放、中性预览、错向回弹、多页、撤销、三级提示与查看全图。
- 三档通关与四段 SFX 事件通过。验证主动跳过与自动退场后的 150 ms 禁触、80 ms 返航错拍、减动效落定、后台止音及前台恢复、一次性返航回执。通关由合法末片触发，沿用本地即时进度，完成界面只有成果与返航。对应产品宣言中可归因于玩家的完成成果和可自主结束的短程体验。 [产品宣言](../../../../game-design/product/brainstorm/product-manifesto.md)
- 共用回归通过。复跑选关、星讯规则与面板、船舱规则／菜单／动效／航线、启动、大厅原生触控与设置。共用 Godot 项目单独指定测试数据目录。默认沙箱曾阻止设置与船舱的测试夹具落盘，隔离目录可写后同构建全数通过。引擎仍记录既有 ObjectDB 退出警告，原生录制没有脚本或着色器错误。

## 资源同步与清理

运行统一同步后总清单为 203 项。星图 `chart-play/` 的 42 项 SHA-256 全数一致，39 项 PNG、WAV 和字体均有可用导入映射。新增火漆章，原路径重导晨光扫带、仪盘转动与落印音。复查三个旧版本的导入文件已被同路径新内容替换，星图目录无孤立 `.import`，旧 `guides/chart-1.png` 副本及缓存均无残留。替换上一版通关关键帧并更新文档链接，16 张签收静态回拼仍通过核验。 [2× 切件清单](../../../../../art/ui/star-chart-puzzle/manifest.json)

## 复现

本轮演出采集的构建指纹为 `9f02334afcf90ede00700211b6751509d8547415e2aed7385fc18dd2fd735485`，覆盖星图场景、运行资源清单与采集测试。

```sh
node godot/tools/sync_assets.mjs
godot --headless --path godot --import
godot --headless --path godot --script res://tests/chart_attempt_test.gd
godot --headless --path godot --script res://tests/chart_board_test.gd
godot --path godot --disable-vsync --fixed-fps 60 --script res://tests/chart_board_test.gd -- /tmp/chart-review --record --phones-only
```

采集目录提供原生帧序列、关键帧与四段实测音效时标。视频以 30 fps 编码帧序列，从时标混合 48 kHz 源 WAV，再从 MP4 按 `n % 3 == 0` 解帧制作连续接触表。

主美已于 2026-11-27 复核四张 10 fps 连续接触表、四幕 2× 关键帧及三项光效精修（连续径向光环、弧形渐尖破框彗星、两侧羽化晨光束），**双轨验收全量签收通过**；实体微信真机屏幕、触摸与扬声器混音留待真机联调环节最终复核。
