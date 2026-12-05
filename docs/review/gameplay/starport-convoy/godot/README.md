# 星港编队 · Godot 复核证据

以下是 11 月 27 日构建的历史实采。当前单行底栏、免模式铺拆与正式 30 关的原生验收请查阅[重构实采记录](native-redesign.md)。

**状态 · 主美终审签收通过（2026-11-27，macOS Godot 4.7.2 双屏 2× 原像素与 A/B/C 10 fps 连续接触表复核通过；移动真机触控、安全区与扬声器实测待后续真机阶段复验）**

2026-11-27 · Godot 4.7.2 · macOS Compatibility / Apple M5。截图为实际 Godot 视口，320 档为 640×1136 原生像素并模拟底部 34 逻辑 px 安全区，390 档为 780×1688 原生像素。复核从隔离大厅、航线进入 C01，其他题卡及时间轴用相同局内场景和独立会话采集。

[已批准美术](../../../../game-design/gameplay/starport-convoy/ui-art/godot-art-direction.md) · [动效规格](../../../../../art/motion/starport-convoy/c02-motion.md) · [玩法 PRD](../../../../game-design/gameplay/starport-convoy/planning/PRD.md) · [原像素与逐帧数值](measurements.json) · [回归、资源与存档哈希](verification.json)

## 双视觉锚点

| 必保部件 | 依据 | Godot 实帧 |
| --- | --- | --- |
| 暮紫石坪、青蓝水岸、木箱推车、暖窗站棚与信号灯塔 | [星港站台](../../../../../art/concepts/starport-convoy/board/style-anchor-concept.png) · [星港选关](../../../../../art/concepts/route/starport-level-select-final.png) | [390 选关](../../../../maintenance/repo-cleanup-audit.md#archive-0705) · [390 进局](screenshots/390-c24-opening.png) |
| 深青缝线导航、暖纸目标与说明、暖棕双行操作台 | [陨石立交](../../../../../art/concepts/bridge-workshop/board/style-anchor-concept.png) · [星港局内母版](../../../../../art/source/starport-convoy/approved-board.png) | [320 全屏](screenshots/320-c24-opening.png) · [390 全屏](screenshots/390-c24-opening.png) |
| 奶油漆×黄铜敞篷车、短绒伙伴、动态编号、闭合磨砂铜框 | [星港局内母版](../../../../../art/source/starport-convoy/approved-board.png) | [320 原像素](screenshots/320-pixel-review.png) · [390 原像素](screenshots/390-pixel-review.png) |
| 银蓝新轨、古铜旧轨、二进一出、木箱、暖灯出口与绿灯放行 | [规格第三节](../../../../game-design/gameplay/starport-convoy/ui-art/godot-art-direction.md#三棋盘核心元素与操作语义规范) | [320 完整轨路](../../../../maintenance/repo-cleanup-audit.md#archive-0646) · [390 完整轨路](../../../../maintenance/repo-cleanup-audit.md#archive-0715) |

背景、货箱、伙伴、出口和铜章采用独立切件，网格、轨道、箭头与文案由题面驱动。场景由四段原生 1536×1024 的 ImageGen 绘画按原像素裁接成 1440×3116，水岸与轨道接缝对齐，局部轨条仅缩窄。左岸运河用低亮度青蓝波光，木箱、系缆桩与站棚仍是独立可读的场景部件。 [1440×3116 原画](../../../../../art/backgrounds/starport-convoy/convoy_yard_workshop@2x.png) · [底稿、提示词与切件来源](../../../../../art/ui/starport-convoy/README.md)

## 双屏运行图册

| 状态 | 320×568 @2× | 390×844 @2× |
| --- | --- | --- |
| C01 首教 | [开局](screenshots/320-c01-opening.png) | [开局](screenshots/390-c01-opening.png) |
| C02 首次汇口 | [开局](../../../../maintenance/repo-cleanup-audit.md#archive-0640) | [开局](../../../../maintenance/repo-cleanup-audit.md#archive-0709) |
| C24 三艇预算关 | [开局](screenshots/320-c24-opening.png) | [开局](screenshots/390-c24-opening.png) |
| C24 操作 | [铺轨预览](../../../../maintenance/repo-cleanup-audit.md#archive-0645) · [拆除激活](../../../../maintenance/repo-cleanup-audit.md#archive-0644) | [铺轨预览](../../../../maintenance/repo-cleanup-audit.md#archive-0714) · [拆除激活](../../../../maintenance/repo-cleanup-audit.md#archive-0713) |
| C17 超额 | [预计 6/5](../../../../maintenance/repo-cleanup-audit.md#archive-0643) | [预计 6/5](../../../../maintenance/repo-cleanup-audit.md#archive-0712) |
| 同步试运行 | [C02 行驶](../../../../maintenance/repo-cleanup-audit.md#archive-0642) · [C24 单步](../../../../maintenance/repo-cleanup-audit.md#archive-0647) | [C02 行驶](../../../../maintenance/repo-cleanup-audit.md#archive-0711) · [C24 单步](../../../../maintenance/repo-cleanup-audit.md#archive-0716) |
| C02 同拍冲突 | [失败](screenshots/320-c02-failure.png) · [定位问题](../../../../maintenance/repo-cleanup-audit.md#archive-0639) · [查来路](../../../../maintenance/repo-cleanup-audit.md#archive-0638) | [失败](screenshots/390-c02-failure.png) · [定位问题](../../../../maintenance/repo-cleanup-audit.md#archive-0708) · [查来路](../../../../maintenance/repo-cleanup-audit.md#archive-0707) |
| 只读复盘 | [上次试运行](../../../../maintenance/repo-cleanup-audit.md#archive-0641) | [上次试运行](../../../../maintenance/repo-cleanup-audit.md#archive-0710) |
| 三层提示 | [观察](../../../../maintenance/repo-cleanup-audit.md#archive-0632) · [关系](../../../../maintenance/repo-cleanup-audit.md#archive-0633) · [具体一步](../../../../maintenance/repo-cleanup-audit.md#archive-0634) | [观察](../../../../maintenance/repo-cleanup-audit.md#archive-0701) · [关系](../../../../maintenance/repo-cleanup-audit.md#archive-0702) · [具体一步](../../../../maintenance/repo-cleanup-audit.md#archive-0703) |
| 共用菜单与玩法说明 | [局内菜单](../../../../maintenance/repo-cleanup-audit.md#archive-0635) · [铺轨](../../../../maintenance/repo-cleanup-audit.md#archive-0631) · [汇口](../../../../maintenance/repo-cleanup-audit.md#archive-0629) · [归队](../../../../maintenance/repo-cleanup-audit.md#archive-0630) | [局内菜单](../../../../maintenance/repo-cleanup-audit.md#archive-0704) · [铺轨](../../../../maintenance/repo-cleanup-audit.md#archive-0700) · [汇口](../../../../maintenance/repo-cleanup-audit.md#archive-0698) · [归队](../../../../maintenance/repo-cleanup-audit.md#archive-0699) |
| 回执稳态与返航 | [落印](../../../../maintenance/repo-cleanup-audit.md#archive-0626) · [减动效](screenshots/320-c01-reduced-result.png) · [点绿](../../../../maintenance/repo-cleanup-audit.md#archive-0637) · [C02 解锁](../../../../maintenance/repo-cleanup-audit.md#archive-0636) | [落印](../../../../maintenance/repo-cleanup-audit.md#archive-0662) · [减动效](screenshots/390-c01-reduced-result.png) · [点绿](../../../../maintenance/repo-cleanup-audit.md#archive-0706) · [C02 解锁](../../../../maintenance/repo-cleanup-audit.md#archive-0705) |

## 原像素与逻辑坐标

[320 原像素拼图](screenshots/320-pixel-review.png) · [390 原像素拼图](screenshots/390-pixel-review.png)。拼图从运行截图裁切并按原像素粘贴，包含外圈／内圈格并排扫描、动态「出口」铭牌、弯轨枕木与钢轨接口、伙伴编号与毛绒、四个工具、铜章及按钮扫光峰帧。

| 实测项 | 320×568 | 390×844 |
| --- | ---: | ---: |
| 目标签、底栏左右外缘 | x=12..308 | x=20..370 |
| C24 网格边界 | x=6..314，y=104..412 | x=27..363，y=163..499 |
| C24 铜框外缘 | x=2..318，y=100..416 | x=20..370，y=156..506 |
| C24 外圈／内圈可见宽度 | 44／44 px | 48／48 px |
| C24 外圈／内圈可见高度 | 44／44 px | 48／48 px |
| 七列铜框宽度 | 4 px | 7 px |
| 短棋盘示例 C01 铜框尺寸 | 272×220 px | 274×222 px |
| 行车说明承载槽 | x=12..308，y=420..443 | x=20..370，y=524..632 |
| 皮革底栏 | y=420..534 | y=646..780 |
| 工具触区／主键触区 | 66×44／280×44 | 77×48／334×48 |
| C24 编辑 → 播放 → 单步，及各录制题播放 → 成果格子几何变化 | 0 px | 0 px |
| C24 关名字形中心偏差 x/y | 0.25／0 | 0／0.25 |
| C24 归队数字中心偏差 x/y | 0.25／0 | 0／0.25 |
| C24 预算数字中心偏差 x/y | 0／0 | 0／0.25 |
| 出口铭牌字形中心偏差 x/y | 0.25／0.208 | 0.25／0.136 |
| C24 说明状态条／说明铭牌字形中心偏差 x/y | 0.25／0 | 0.25／0.25 |
| 成果卡标题在文字区的中心偏差 x/y | 0.25／0 | 0／0 |
| 铜章纹理／稳态直径 | 256×256 原件／46 px | 256×256 原件／56 px |

字形中心来自 Godot 渲染字号的墨迹边界，基线对齐物理像素。「出口」由 CanvasText 以至少 10 逻辑 px 在拱门铭牌上绘制。C24 的可见格尺取自实际原生截图的铜框／石板颜色交界和六条内格线，完整两轴记录见 [像素扫描](measurements.json)。

## 「鸣笛启航」有声演出

| 档位 | 30 fps MP4 | 10 fps 按时序接触表 | 关键帧 |
| --- | --- | --- | --- |
| A · 320 · C01 首通 2.95 s | [播放](../../../../maintenance/repo-cleanup-audit.md#archive-0612) | [接触表](motion/320-a-10fps.png) | [通电初段](../../../../maintenance/repo-cleanup-audit.md#archive-0627) · [通电后段](../../../../maintenance/repo-cleanup-audit.md#archive-0628) · [发车](../../../../maintenance/repo-cleanup-audit.md#archive-0616) · [回位](../../../../maintenance/repo-cleanup-audit.md#archive-0621) · [落印](../../../../maintenance/repo-cleanup-audit.md#archive-0624) |
| A · 390 · C01 首通 2.95 s | [播放](motion/390-a.mp4) | [接触表](motion/390-a-10fps.png) | [通电初段](../../../../maintenance/repo-cleanup-audit.md#archive-0663) · [通电后段](../../../../maintenance/repo-cleanup-audit.md#archive-0664) · [发车](../../../../maintenance/repo-cleanup-audit.md#archive-0652) · [回位](../../../../maintenance/repo-cleanup-audit.md#archive-0657) · [落印](../../../../maintenance/repo-cleanup-audit.md#archive-0660) |
| B · 390 · C24 终章 3.55 s | [播放](motion/390-b.mp4) | [接触表](motion/390-b-10fps.png) | [三艇连挂](../../../../maintenance/repo-cleanup-audit.md#archive-0666) · [发车](../../../../maintenance/repo-cleanup-audit.md#archive-0667) · [夜空与灯链](../../../../maintenance/repo-cleanup-audit.md#archive-0678) · [星桥列车](../../../../maintenance/repo-cleanup-audit.md#archive-0679) · [落印](../../../../maintenance/repo-cleanup-audit.md#archive-0676) |
| C · 390 · C02 重玩 1.45 s | [播放](motion/390-c.mp4) | [接触表](motion/390-c-10fps.png) | [轻量发车](../../../../maintenance/repo-cleanup-audit.md#archive-0685) · [纸卡落稳](../../../../maintenance/repo-cleanup-audit.md#archive-0689) · [落印](../../../../maintenance/repo-cleanup-audit.md#archive-0693) |

图册包含 113 张全屏静帧、2 张原像素拼图和 4 张合计 123 格的接触表。MP4 将 Godot 实际触发的声音时标与随包 WAV 混合，片尾保留约 0.34 s 稳态。普通首通为 A，显式标记的 C02／08／12／17／24 首通为 B，重玩为 C。「减少动态效果」直接显示稳态回执。 [十条 WAV 与校验](../../../../../art/motion/starport-convoy/audio/manifest.json)

## 五项硬闸门复核

| 闸门 | 证据 |
| --- | --- |
| 冲击波连续 | A/B 使用暖金与翠金双径向光环，C 使用单径向层。冲击波出自 [连续径向 Shader](../../../../../godot/scenes/starport-convoy/convoy_theatre.gdshader)，双尺寸接触表可逐帧核对。 |
| 尾迹收尖 | 发车车首有实体灯和暖色光晕，车尾为沿弧线收尖的星尘。看 A 约 1.6–1.9 s 与 C 约 0.6–0.8 s。 |
| 光束羽化 | A/B 的八道站棚光束横向和端部衰减。看 [B 档的发车峰帧](../../../../maintenance/repo-cleanup-audit.md#archive-0667)。 |
| 纸卡先落，实体章后落 | [动效回归](../../../../../godot/tests/convoy_motion_test.gd)验证卡位与铜章触点，四段均实测纸卡落稳后静置 120 ms 才出现铜章。触纸时标为 A 2.88 s、B 3.48 s、C 1.28 s。跳过自 0.15 s 开放，关闭触区后留 0.15 s 空窗。 |
| 亮部保持景深 | 逐帧统计满足 R、G、B 均 ≥247 的像素，单帧上限 0.2%。实测逐段记录见 [逐段扫描](measurements.json) |

## 规则、存档与资源验证

- Godot 全量脚本 22/22 通过，另核对 24 关 × 两档共 48 组格尺和框线。独立网页规则、题册、存档、偏好与包检查 80/80 通过。Godot 对齐网页 24 条成功见证、32 个反例与 322 个合法帧，包括提交轨图、失败拍、尝试边、真实归队顺序。
- 原生 2× 采集验证点拆、连划拆除整笔撤销、端点保护、暂停单步、C02 两艇查来路、三层提示、三页说明皮革出口及一次性 C01 回执。模型回归另覆盖 C17 首个超额格、C24 双汇口来路、撤销重玩、坏档保护、写入失败重试和首通事实保留。
- 隔离存档的完成文件和规则源已核对 SHA-256。同步清单 254 个文件逐一核对，其中第五站运行文件 30 个。旧星港指南的 3 份运行 PNG、1 份 TRES、3 份导入元数据及对应 6 份缓存已清理。原图和已认可页面母版保留作为设计依据。 [逐项校验记录](verification.json)
- 产品宪章落在可复算的逐拍因果、可撤销和继续的低压恢复，以及伙伴欢呼和返航点亮。两档从新建隔离存档确认 C02 先锁定，C01 首通返回后解锁。第三层提示由玩家明确确认后才记录为具体辅助。本地 Godot 使用离线提示，不接分享或广告宿主。
- 已查看双尺寸整页、原像素局部和演出峰帧。动态图为 macOS 实跑，移动真机触摸、安全区及设备声音尚待复验。启动类回归的 Godot 退出日志仍有 5 个 ObjectDB 实例警告，相关断言通过。主美复核待进行。

## 复现

从仓库根目录运行。采集脚本将偏好和玩法文件写入指定临时目录。

```sh
node godot/tools/sync_assets.mjs
godot --headless --path godot --import
node godot/tests/convoy_parity.mjs
godot --headless --path godot --script res://tests/convoy_motion_test.gd
godot --path godot --audio-driver Dummy --script res://tests/convoy_motion_test.gd -- --native-ink
godot --path godot --disable-vsync --fixed-fps 30 --script res://tests/capture_convoy.gd -- /tmp/convoy-r2-320 320
godot --path godot --disable-vsync --fixed-fps 30 --script res://tests/capture_convoy.gd -- /tmp/convoy-r2-390 390
python3 -B godot/tools/package_convoy_capture.py /tmp/convoy-r2-320 /tmp/convoy-r2-390 docs/review/gameplay/starport-convoy/godot
```

## 首轮意见逐项重交

| 项目 | 本轮修正 | 复核证据 |
| --- | --- | --- |
| P0-1 七列边格 | 铜框移至格网外，七行七列等宽等高。 | [320 原像素](screenshots/320-pixel-review.png) · [390 原像素](screenshots/390-pixel-review.png) |
| P0-2 出口字形 | 拱门完整在格内，铭牌用 CanvasText 实时绘制「出口」。 | [320 C24](screenshots/320-c24-opening.png) · [390 原像素](screenshots/390-pixel-review.png) |
| P0-3 先卡后章 | A 纸卡 2.70 s 落稳，2.82 s 见章，2.88 s 触纸。B 为 3.30／3.42／3.48 s。C 保留 1.45 s 总长与 1.28 s 触纸，纸卡提前至 1.13 s 落稳。 | [A 落稳](../../../../maintenance/repo-cleanup-audit.md#archive-0656) · [A 章前](../../../../maintenance/repo-cleanup-audit.md#archive-0659) · [A 章首现](../../../../maintenance/repo-cleanup-audit.md#archive-0661) · [四段时标](measurements.json) |
| P0-4 通电、绿灯与余韵 | 暖金高亮沿实际行车路径前进，出口绿灯带可见灯晕。暮幕在 0.65 s 达到 0.78，A 用退场轨、回位和星尘延续 2.10–2.50 s。 | [320 A 连续帧](motion/320-a-10fps.png) · [390 A 回位](../../../../maintenance/repo-cleanup-audit.md#archive-0657) |
| P1-5 新轨枕木 | 弯轨按弧长步长取样，枕木沿法向，钢轨格界对缝。 | [320 原像素](screenshots/320-pixel-review.png) · [390 原像素](screenshots/390-pixel-review.png) |
| P1-6 发车爆点和星桥 | 增加可分辨星尘与金箔、渐尖尾迹和轻烟。原生绘制分层实测 A 峰帧 80 个、C 峰帧 32 个独立可见粒子。B 先铺深蓝夜空与灯链，再驶入列车。 | [B 发车](../../../../maintenance/repo-cleanup-audit.md#archive-0667) · [夜空](../../../../maintenance/repo-cleanup-audit.md#archive-0678) · [星桥列车](../../../../maintenance/repo-cleanup-audit.md#archive-0679) |
| P1-7 按钮扫光 | 宽幅暖金柔光限制在返航按钮内，峰值透明度系数 0.33。 | [320 峰帧](../../../../maintenance/repo-cleanup-audit.md#archive-0622) · [390 峰帧](../../../../maintenance/repo-cleanup-audit.md#archive-0658) |
| P1-8 底栏空行／重复 | 试运行与失败态收起无控件的工具行，第三层提示只有一个「收起提示」。 | [390 失败](screenshots/390-c02-failure.png) · [390 三层提示](../../../../maintenance/repo-cleanup-audit.md#archive-0703) |
| P1-9 短棋盘 | 铜框随 C01、C02 格网大小收拢，局内阶段共用同一格网坐标。 | [390 C01](screenshots/390-c01-opening.png) · [390 C02](../../../../maintenance/repo-cleanup-audit.md#archive-0709) |
| P1-10 场景底图 | 四段原生 1536 px 宽的新原画，水岸拓宽，去掉橙色碎点并保留系缆桩和箱车。 | [场景母图](../../../../../art/backgrounds/starport-convoy/convoy_yard_workshop@2x.png) · [390 开局](screenshots/390-c01-opening.png) |
| P2-11 回执微徽 | 以实际归队顺序绘制伙伴微徽，数值与「拍／格」紧排。 | [A 回执](../../../../maintenance/repo-cleanup-audit.md#archive-0626) · [三艇回执](../../../../maintenance/repo-cleanup-audit.md#archive-0680) |
| P2-12 目标签微徽 | 320 基准 22 px、390 基准 26 px，车牌编号由代码绘制。 | [320 原像素](screenshots/320-pixel-review.png) · [390 原像素](screenshots/390-pixel-review.png) |
| P2-13 有向汇口 | 实心深铜盘，暖象牙方向箭头描边至少 2.5 px。 | [390 原像素](screenshots/390-pixel-review.png) |
| P2-14 三步规则 | 加暮色遮罩，说明示意沿用实际车、轨道、格面、汇口和出口绘法。 | [320 第一页](../../../../maintenance/repo-cleanup-audit.md#archive-0631) · [390 第三页](../../../../maintenance/repo-cleanup-audit.md#archive-0699) |
| P2-15 大屏说明示意 | 放大轨道示意，与文字成组排版。 | [390 C01 行车说明](screenshots/390-c01-opening.png) |

## 主美复核意见（2026-11-27 · 首轮）

整体色调、暮紫石坪、奶油漆黄铜敞篷车与短绒伙伴、深青导航、暖纸目标签与暖棕底栏的五站血脉已经接上，伙伴小车是本站最好的部件。以下问题均为 2× 原生截图与 10 fps 接触表实测，修正前不签收。

### P0
1. **外圈格被铜框吃掉。** C24 及 C02 等七列题，铜框画在格网内侧：390 外圈列、行可见约 41.5 px（内圈 50 px），320 约 37.5 px（内圈 44 px）；③号车与右框贴死。格网须完整位于铜框内缘之内且每格等宽。390 七列改 48 px 格（336 + 双侧 7 px 框 = 350，仍落在 x=20..370）；320 七列保持 44 px 格（308），铜框收为 4 px 并外移至 x=2..318，作为 C24 级七列题的唯一例外。
2. **「出口」铭牌字形破碎且压在底框上。** 两档所有关卡只剩「出」「口」的残笔。铭牌文字改由 `canvas_text.gd` 实时渲染（≥10 逻辑 px，双轴居中），拱门整体落在格内，不得被铜框遮挡。
3. **铜章先于纸卡出现（违反硬闸门 4）。** A 档 2.5 s 帧尚无成果卡，2.6 s 帧铜章已以大尺寸悬在卡上；B 档 3.1→3.2 s 同样。按 [动效规格修订](../../../../../art/motion/starport-convoy/c02-motion.md) 重排：成果卡落稳后至少 0.12 s 铜章才出现，A 总长 2.95 s、B 3.55 s。
4. **幕一「绿灯放行 · 全轨通电」不可见（违反硬闸门 1）。** 两档 0.2–0.8 s 接触表与 B 档关键帧 1 只有静止棋盘和「跳过」：看不到沿玩家轨道流动的暖金通电波纹，暮幕未合拢，出口绿灯只是一个像素点。须让通电波纹在 10 fps 接触表上逐帧可辨（沿行车方向推进的高亮段 + 轨面暖光），暮幕边缘达到 0.78，出口信号灯翻绿时有可读的灯晕。A 2.1–2.5 s 发车轨退场后的空白也要用星尘余韵与棋盘回位衔接，不出现静止帧。

### P1
5. **银蓝新轨枕木像拉链齿。** 枕木间距不均、弯道处散乱重叠并大幅伸出轨外，格界处钢轨有接缝凹口。枕木按弧长等距（约每 1/4 格一根），沿法向排列，长度不超过轨距 1.3 倍，钢轨跨格连续无缝；以 [board.png](../../../../../art/source/starport-convoy/approved-board.png) 的梯式枕木为准。
6. **大爆点密度和尾迹不达标。** 实帧粒子远少于 48 粒；尾迹是一条细而硬的亮线，不是弧形渐尖星尘；没有烟囱轻烟；B 档「星桥远航」小列车直接跑在石板地面上方，画面里没有夜空层。补足粒子与金箔，尾迹改为渐细带粒子的星尘带；B 档顶部须先由暮幕压出可信的夜空区，再让星桥灯链与列车出现。
7. **「返回航线」扫光像一道白色斜划线**（A 2.7–2.8 s、C 1.4 s、A 关键帧 6），读成删除线。改为裁切在按钮内的宽幅暖金柔光带，峰值不透明度 ≤0.35。
8. **底栏状态空洞与重复。** 390 失败态四工具行整行空白，只剩一块皮面；第三层提示态卡内与底栏主键同时出现两枚「收起提示」。各状态的底栏须有对应控件或统一收起该行，不留空板、不重复动作。
9. **短棋盘漂在方形大框里。** C01（5×4）、C02（7×4）的格网四周留大片空青板，格网外缘只是细线。按规格「短棋盘垂直居中」，铜框随题面高度收拢（同一关内各阶段零跳动）。
10. **场景底图。** 左岸运河只剩约 20 逻辑 px 的窄条，灯影成了饱和橙色噪点；853×1844 底稿放大到 1440×3116 后明显发软，与规格要求的 2× 原画不符。须以原生 ≥1440 宽重出底图，左岸露出可读的水面、系缆桩与木箱。

### P2
11. 成果卡 C01 写作「1 · 6 拍」，归队顺序改用与目标签相同的伙伴微徽；数字与单位之间不加额外字距。
12. 目标签归队微徽约 20 逻辑 px，编号难以辨认；390 提到 ≥26 px，320 ≥22 px。
13. 汇口是空心圆环加细箭头，与锚点的深铜实心转盘不符；盘心填深铜，箭头描边 ≥2.5 逻辑 px。
14. 玩法说明弹层无遮罩，底栏「试运行」从弹层下方露出；示意图仍用旧版奶油色带状轨与无编号小车，格面有平铺色块。改用局内同款切件并加暮色遮罩。
15. 390「行车说明」示意图过小，卡内大片空白；示意放大到与文字组视觉平衡。

### 重交要求
重采两档受影响的全部截图、`320/390-pixel-review.png`（新增：七列外圈格与内圈格并排实测、出口铭牌、弯轨枕木、返回航线扫光峰帧），4 段 MP4 与 4 张 10 fps 接触表，并在测量表中补充外圈格可见宽度与铜章出现前纸卡已落稳的时长。

## 主美终审签收结论（2026-11-27 · 二轮通过）

- **15 项首轮问题（4 P0 / 6 P1 / 5 P2）全部闭环**：经双屏 2× 原像素拼图（`320/390-pixel-review.png`）、全状态运行图与 4 张 10 fps 连续接触表逐帧核验，C24 七列外圈／内圈严格等宽（390 为 `48/48 px`、320 为 `44/44 px`），「出口」实时渲染清晰完整，四段演出均实测回执卡落稳 `120 ms` 后铜章才开始出现，第一幕通电波纹、出口绿灯灯晕与暮幕合拢逐帧清晰可辨；弯轨等弧长梯式枕木、80 粒高潮星芒/金箔与轻烟、B 档夜空星桥、按钮内柔和暖金扫光（峰值 `0.33`）、底栏无空行/无重复、短棋盘收框、原生 `1440×3116` 底图、实心深铜汇口与暮色遮罩玩法说明均达到五站统一工艺标准。
- **后续记录项（非阻塞）**：移动真机触控手感、物理安全区与扬声器外放待真机测试阶段实测复验；背景右侧因四段拼接出现三处相近站棚重复及 B 档远景微缩星桥列车排列细节留作后续润色参考，不影响本站签收。
