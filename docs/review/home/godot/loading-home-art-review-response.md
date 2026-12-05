# Loading & Home（Godot 端）· 逐项核对回复

> 历史评审与实施记录：其中迁移焦点、跨站游玩顺序和最近标签属于当时方案。当前大厅采用各站独立进度与船舱全通前推荐，以[现行产品规则](../../../game-design/home/PRD.md)为准。

| 编号 | 轮次 | 定性 | 核对结论 |
| --- | --- | --- | --- |
| LH-ART-01 | Round 1 | 确认可行 | 五站可共享焦点材质。近期顺序需要单独记录，关号必须由正式盘面和有效存档共同确定。 |
| LH-ART-02 | Round 1 | 已有定案或边界冲突（附依据） | 有无字双环吊牌和微信绘制可复用。原尺寸吊牌按同一方式下挂会挡住关键道具，星讯也缺现有挂点。 |
| LH-ART-03 | Round 1 | 确认可行 | 有现成 BGM 与轻击候选。转场需锁输入，同曲连续播放，船舱音轨回归需随播放归属更新。 |
| LH-ART-04 | Round 1 | 已有定案或边界冲突（附依据） | 最小驻留、平滑进度可实现，会改变就绪即抵港与罗盘 1 秒起摆的现行定案。 |
| LH-ART-05 | Round 1 | 已有定案或边界冲突（附依据） | 可仅推进舱壁。两段时间轴将替换现行 300 ms 整层淡出，须复核过渡帧的窗孔及右桥灯。 |
| LH-ART-06 | Round 2 | 已有定案或边界冲突（附依据） | 上排已有两处同源暖光。只在指定窗内或星图局部补微光有现成合成入口。 |
| LH-ART-07 | Round 2 | 已有定案或边界冲突（附依据） | 固定内盘与字组下，星讯保守上限为现行 21，星图可试 21。五站可使用固定触区的局部回弹。 |
| LH-ART-08 | Round 2 | 确认可行 | 单独的按下样式可直接复用现有重试贴图。 |
| LH-ART-09 | 全轮 | 确认可行 | 回归和采图入口已齐备。焦点、音频、输入锁、驻留与分层暂停需要补测。 |

**核对范围**　以 2026-11-27 工作区源码和已同步素材为准。使用 Godot 4.7.2 `ed1daf0bf` 的临时工程副本和独立测试存档目录。实看正式原画、四张清单参考图，以及当前 macOS Compatibility 在 320×568、390×844 实采的加载、失败、重试、抵港和大厅。两档均为桌面 SubViewport，按全屏安全区计算。进度录图脚本延后交付首页资源结果，截图时长仅用于状态取证。候选优化的美术和移动实体机待验。[原始清单](loading-home-art-review-checklist.md) · [大厅母版](../../../../art/backgrounds/home/lobby-master.md) · [清单参考图册](../../loading/runtime/README.md)

### LH-ART-01 · 唯一焦点与跨站续玩

- **定性**：确认可行
- **核对说明**：当前只有船舱牌的实例材质设 `amber=1.0`，扫光固定作用于该牌，首段为大厅时钟 2.00–3.10 秒，之后每 6 秒重采。副签独立绘字。其余四块各有独立材质实例，共用 `plaque-finish.gdshader`，可在切换时先清旧牌的 `amber/sweep`、再设新牌，原贴图和上排 `inset=0.72` 可复用。现行 `Boot` 冷启动只请求底图、Home、Settings。以下五站均在首次打开相应选关时才读档，打开大厅本身没有读取或写入玩法存档。[大厅绘制与扫光](../../../../godot/scenes/home/home.gd#L64) · [启动资源](../../../../godot/app/boot.gd#L32) · [四站入口](../../../../godot/app/boot.gd#L264)

  | 站点 | 本机数据结构与首读 | 可继续关号边界 |
  | --- | --- | --- |
  | 船舱拼装 | `user://packing-p01.cfg` 单个 ConfigFile，`[p01]` 至 `[p60]` 按关保存版本、布局、撤销、舱位角度和通关位，`[packing].resume_id` 记普通进度。首开地图调用 `PackingAttempt.read_progress`，逐节验证。 [读取](../../../../godot/scenes/packing/packing_attempt.gd#L57) · [保存](../../../../godot/scenes/packing/packing_attempt.gd#L387) | 读档可返回有效未清关号，地图只把首个未通关节点作为当前关，`resume_id` 匹配时才显示「继续」。例如测试中的跳跃 P04 档可能仍指向地图当前 P02。P60 全通后无 P61。 |
  | 星讯编织 | `user://signal-s01.cfg` 内 `[signal_s01].attempt` 保存双版本号、revision、牌面／撤销、来信待办和消费回执。打开地图才实例化 S01。 [读取](../../../../godot/app/boot.gd#L544) · [校验与保存](../../../../godot/scenes/star-letter-weaving/signal_attempt.gd#L414) | 已开局且未清关时可继续 S01。待译来信可经 S01 原入口恢复。S01 首通后地图可显示 S02 当前关牌，S02 尚无原生盘面。 |
  | 拼合星图 | `user://star-chart-puzzle/j%02d.cfg` 每关一档，`[chart].attempt` 含题面签名、revision、板面历史、提示及成果回执。首次进图读实装目录，构造五个尝试对象。 [地图汇总](../../../../godot/app/boot.gd#L456) · [恢复契约](../../../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L40) | 实装顺序 J01→J03→J04→J07→J21，按实装清单找第一个未清关节点。已通关未消费回执仍可回原成果，已消费才进重玩。 |
  | 陨石立交 | `user://bridge-workshop.b%02d.cfg` 每关一档，`[bridge_voxel_1].attempt` 含签名、revision、3D 盘面／操作历史、胜利和回执。首开地图遍历 B01–B04 并缓存。 [地图汇总](../../../../godot/app/boot.gd#L391) · [读档](../../../../godot/scenes/bridge-workshop/bridge_attempt.gd#L53) | 仅实装 B01–B04，首个未清关为当前关。B05 之后没有可续盘面。已清未消费成果仍由原关牌恢复。 |
  | 星港编队 | `user://starport-convoy.c%02d.cfg` 每关一档，`[convoy_track_1].attempt` 含签名、revision、轨道／操作历史、首次成果、胜利和回执。首开地图遍历 C01–C24 并缓存。 [地图汇总](../../../../godot/app/boot.gd#L331) · [校验](../../../../godot/scenes/starport-convoy/convoy_attempt.gd#L267) | 首个未清关为当前关。C24 全通后无 C25。待处理成果仍走对应关牌的既有路径。 |

  全量前移会把最多 1 份船舱文件内的 60 个节、1 份星讯、5 份星图、4 份立交和 24 份编队，以及签名、操作历史和恢复分支的校验带入关键路径。桥构造还枚举零件方向，编队可校验试跑结果。空档也有目录、存在性及模型初始化成本，本轮没有移动端启动耗时证据。建议用可注入路径的版本化 `user://home-journey.cfg` 保存各站最近一次正常游玩的单调顺序，候选关号可作提示缓存，读盘仍复用各玩法验证。已有旧档在首帧之后分阶段汇总。新文件用临时文件＋同目录替换和回读确认，坏档只读保留，写失败沿用上次可信焦点并可在下一次正常操作重试。空路径保持测试的无写盘语义。启动、恢复或进度确认只由 `Boot` 写入顺序，同一次恢复请求和回执消费的重复投递不得产生额外业务效果。纯浏览、重玩、无效关与未确认写入沿用既有保护。旧档含有效进度但没有跨站顺序时，单站可直接判断，多站需要稳定回退规则，文件 mtime 会受重玩与恢复副本影响。图表区分「有盘面续局」「可出发的下一关」「待处理成果」「无可达节点」，由地图同一套可达规则挑选。全 0 且确认无损坏才走首访推荐，允许无有效焦点。船舱当前 `_save()` 只记录写入警告且不返回成功值，若使用确认写入触发，须从可观察的保存结果或受验证的回读取得事实。大厅 PRD 的 P01 盘面说明属于早期范围，本表以当前目录与入口为准。[地图当前关规则](../../../../godot/scenes/route/route_map.gd#L121) · [星图与立交分支](../../../../godot/scenes/route/station_route.gd#L74) · [旧档与最近顺序的正式口径](../../../game-design/home/route-migration.md#本机续玩与旧档)
- **仓库素材盘点**：现成图为 `art/ui/home/lobby-plaques/{star-letter,star-chart,meteor-bridge,cabin-packing,starport-convoy}.png` 与同目录 `plaque-finish.gdshader`，运行副本在 `godot/assets/`。字体 `assets/art/journal-source/home/handmade/working-dock/life/dock-display.ttf` 已同步至 `godot/assets/dock-display.ttf`。实测含「续玩第 关」、数字和「推荐」，缺 P/S/J/B/C 原字形。用编号字母需核对回退字体和字宽。副签见 LH-ART-02。
- **影响范围**：`boot.gd`、五站 attempt 的读档与正常开局／恢复边界、`route_map.gd` 的实际可达口径、`home.gd` 与 `home.tscn`。补首访、五站交替、冷启动、旧档并存、回执待办、全通、写入失败、损坏及空路径回归。现有 `home_motion_test.gd:53–68` 固定验船舱扫光，应保留首访用例并增加换站清场。产品宪章的低成本恢复、安全试错、成果保留由这些用例验证。单一焦点来自项目美术规范。[产品宣言](../../../game-design/product/brainstorm/product-manifesto.md) · [大厅美术约束](../../../art-direction/README.md#素材与验收)
- **需用户/主美拍板项**：普通开局成功即计最近游玩，或首次有效盘面写入成功后才计。确认旧档多站并存且无顺序的回退、待处理成果是否占唯一副签、文案采用「续玩第 X 关」还是短编号。完成计数／全通章是可选项，建议只做唯一副签，保留五站主牌层级。

### LH-ART-02 · 铜钉吊牌与五站净空

- **定性**：已有定案或边界冲突（附依据）
- **核对说明**：现有斜签矩形为 `(320,826,80,45)`，字组旋转 0.25 rad，叠在琥珀主牌右缘。微信已有 150×45 下挂签、独立双轴居中文字、船舱铜扣连接线和深青色覆盖绘制，挂点只有拼合星图 `(478,369)`、陨石立交 `(274,594)`、船舱 `(173.84,866)`、星港 `(530,980)`。星讯无下挂点。用当前 Godot 首帧、无字母版及主牌 alpha≥128 分别核对下缘。以居中竖挂、150×45 旧签为对照，有以下保守余量。物件边缘按原图标线估读，范围包含轮廓不齐带来的变化，精度约 ±1–2 屏幕 px。屏幕长度由 `PortraitLayout.fit` 的 0.44375／0.54167 倍换算，旧签高分别约 20.0／24.4 px。[微信挂点与签尺寸](../../../maintenance/repo-cleanup-audit.md#archive-1453) · [双环及上色](../../../maintenance/repo-cleanup-audit.md#archive-1453) · [Godot 取景](../../../../godot/shared/portrait_layout.gd#L8)

  | 站点 | 主牌可见下包络 Y／相邻受保护画面 Y（720×1280） | 净空 320／390 | 下挂判定 |
  | --- | --- | --- | --- |
  | 星讯 | 372.7／约 370–380（小檐与板面） | 约 −1.2～3.2／−1.5～4.0 px | 中挂压小檐或展示板。需要独立挂点。 |
  | 星图 | 362.7／约 369–375（窗内第一排星点） | 约 2.8～5.5／3.4～6.7 px | 旧挂点进入星图窗。需缩短牌高并避开星点。 |
  | 立交 | 589.6／约 585–594（拱顶与内缘） | 约 −2.0～2.0／−2.5～2.4 px | 现有宽牌下挂遮拱口轮廓。右桥灯不在该居中牌矩形内，移位仍需避让两灯。 |
  | 船舱 | 872.3／约 875–880（火箭门盖和檐下结构） | 约 1.2～3.4／1.5～4.2 px | 微信挂点 y=866 含环扣搭接，牌体向下仍接近或压住门盖。 |
  | 星港 | 977.9／约 994–999（左车货箱顶部） | 约 7.1～9.4／8.7～11.4 px | 余量最大，45 单位旧牌仍进入货车区，须验停车和红黄车移动帧。 |

  `Vector2(365,844)` 仍在船舱热区 `x=[8,422), y=[740,1135)`，换签后继续点中同一站，但已无法证明新签可点。新签在两档中以可见中心重做断言，并检查签面和原建筑／主牌共用入口，避免相邻命中区重叠。[当前点击断言](../../../../godot/tests/home_interaction_test.gd#L84)
- **仓库素材盘点**：`assets/art/journal-source/home/handmade/working-dock/hero/continue-tag.png` 为 300×90 无字米色双环切件，微信 `spikes/wechat-minigame/outdoor-assets/continue.png` 已派生，`spikes/working-dock-static/outdoor-build.mjs:120–121` 登记来源。Godot 现成的是 `godot/assets/recommend.png`，源为 `assets/art/journal-source/home/handmade/working-dock/life/recommend-blank.png`，微信仍引用。未找到专为五个 Godot 站点定稿的紧凑暖铜／深青下挂牌成品。可复用双环切件、运行着色和铜扣绘制，专有漆面或紧凑轮廓仍需定稿。
- **影响范围**：`home.gd:108–128`、`home.tscn`、`godot/tools/sync_assets.mjs:116–130` 和生成的 `godot/assets/manifest.json`。若替换后失去 Godot 引用，同批去掉旧映射、运行副本、对应 `.import` 与孤立导入缓存，保留微信仍依赖的源切件。双尺寸逐站采首访／回访，检验新签命中、铜边与箭头净空、门盖／桥拱／车体遮挡及画面底部留白。[规范与同步脚本](../../../../godot/tools/sync_assets.mjs#L188)
- **需用户/主美拍板项**：五站分别选短挂点和牌体尺寸，或允许受限站点用同材质短侧挂。深青沿用微信船舱样式，暖铜需同屏比对焦点对比度。长文案与短编号先按 LH-ART-01 定口径，按小屏净空做取舍。

### LH-ART-03 · 五站往返转场与声音

- **定性**：确认可行
- **核对说明**：四站退出会同步移除 Route，船舱保留 Route 实例再隐藏。进出均在同帧切换 `Stage` 与地图，地图自身的入场动效独立。首页环境时钟在选关、弹窗和失焦／后台停住，返回同一个大厅时钟。建议 Boot 持有 200–260 ms 转场及输入锁，普通档可用其上方独立暖暗蒙层先遮再切，或做双画面交叠。暖暗蒙层避免将依赖屏幕采样的暮色层直接用场景根透明度一起混合。过渡开始冻结出场交互，目标地图准备后切换一次，结束再开放目标输入。设置、触控重复、键盘和宿主 Back 统一门控，暂停与失焦冻结过渡，回前台续完。减动效仍同步交接。防连点守住正常档和减动效两支。200–260 ms 是画面交接预算，现有地图同步加载和存档读取另需测慢帧。[四站进出](../../../../godot/app/boot.gd#L253) · [船舱进出](../../../../godot/app/boot.gd#L593) · [时钟与输入](../../../../godot/app/boot.gd#L920)

  `PackingMusic` 现在由首次进船舱选关创建，在船舱选关播 `star-voyage`、进盘切 `quiet-orbit`，离船舱立即 `stop()`，前后台用 `stream_paused`。其余选关与大厅没有 Godot BGM，Home 按键仅发信号。Music／SFX 总线及各自偏好已接好。共享港湾曲可在 HOME 可用时开始，五站选关保留同一条流和位置，进船舱局内才交叉淡换，其他四站的现有局内 SFX 和成果音语义各自保留，局内无 BGM 的处理由音频口径确认。切后台和失焦暂停音乐与淡换，恢复续播。点按声在成功接受的松手事件消费一次，防拖出、重复输入、后台继续出声，尊重 SFX 静音。视觉减动效与 Music／SFX 开关各有独立状态。[当前音轨](../../../../godot/app/boot.gd#L943) · [偏好与总线](../../../../godot/app/boot.gd#L883) · [总线布局](../../../../godot/default_bus_layout.tres)
- **仓库素材盘点**：`assets/audio/star-voyage.mp3` 与 `assets/audio/quiet-orbit.mp3` 均约 18.82 秒，已同名同步至 `godot/assets/packing-play/`。前者按资产说明本来服务首页和航线，旋律较明亮活泼，能用于共用港湾主题，轻柔程度留给听审。后者旋律较稀疏，已用于船舱局内。可沿用原路径和单份资源。入口点击候选为 `art/motion/star-chart-puzzle/audio/chart_select.wav`（75 ms，纸纤维与轻黄铜扣）、`art/motion/bridge-workshop/audio/bridge_pickup.wav`（85 ms）及 `assets/art/journal-source/home/handmade/working-dock/hero/audio/cloth.wav`（180 ms，船舱当前落位声），分别已同步至 `godot/assets/chart-play/`、`godot/assets/bridge-play/`、`godot/assets/packing-play/`。首选试听 `chart_select.wav`，可用存量做最小复用。专门的大厅木／铜按钮成品未见定稿登记。[配乐口径](../../../../assets/audio/README.md) · [轻击来源](../../../../art/motion/star-chart-puzzle/audio/manifest.json)
- **影响范围**：`boot.gd:247–307,593–645,836–878,920–993`，按方案涉及 `boot.tscn` 的转场层与 Boot 音频节点。保留 `home_interaction_test.gd:49–86` 强制减动效下松手后同步可见的断言。`packing_route_test.gd`、`station_routes_test.gd` 及各局内入口用例中正常动效的立即可见／返回断言要等转场完成信号或明确走减动效分支，并核对地图内部动画起播与返回顺序。`packing_menu_test.gd:185–186,401` 锁定 `PackingMusic` 和离船舱停播，目前基线通过。若统一所有权，改验共用主题的曲目与播放位置连续、旧局内曲结束、无双重叠播。补快速连点、Back、设置取焦、Music/SFX 独立开关及后台恢复。
- **需用户/主美拍板项**：选极轻暖暗蒙层或双画面交叠。对比现有曲目与更安静港湾曲的需求、入口和设置共用或分别选轻击。确认其他四站盘面维持各自声景，或统一沿用一首局内底乐。

### LH-ART-04 · Loading 驻留、真实进度与罗盘

- **定性**：已有定案或边界冲突（附依据）
- **核对说明**：当前轮询 `dock/home/settings`，按成功资源数将进度 uniform 直接写为 0、1/3、2/3、1，资源齐即抵港。当前交接锁定 0–1.0 秒指针竖直、1.0–1.7 秒转到右灯。50–150 ms 是清单描述，本轮状态采图故意延迟交付，未据此测正式冷启动耗时。若批准，可分别跟踪真实进度、显示进度及前台驻留钟，常规首次加载在「资源齐＋最小时间＋填满」同时满足时进 `ARRIVING`。显示进度单调追随、始终 ≤ 已就绪比例，慢加载仍留在真实上限，全部就绪后有界收尾。等待慢于 0.85 秒时总时长随实际资源，减动效就绪直达。超时钟继续只管资源请求的前台有效时间（现为 10 秒）。实际失败立即显示。重试保留 `_resources/_in_flight`、同位禁用态及失败角度回拨，避免把品牌驻留强加到重试链，或明确重试也有独立等待预算。失焦／后台停两种时钟和 AnimationPlayer，回前台续。同意 0.12–0.15 秒起摆后还要收紧 settle 关键帧，保证最快到港前仍可看到指向动作。[启动状态机](../../../../godot/app/boot.gd#L130) · [进度材质](../../../../godot/scenes/loading/loading.gd#L53) · [既定罗盘时序](../../../../art/motion/loading/arrival.md#暖光舷窗--启动动效交接) · [现行流程](../../../game-design/loading/flow.md)
- **仓库素材盘点**：罗盘为 `godot/scenes/loading/loading.tscn` 中线和多边形，进度槽为 `godot/scenes/loading/loading_progress.gdshader`，可保留原样式与 uniform。字标字体源 `assets/art/journal-source/loading/brass-compass/type/arrival.ttf` 和同步副本 `godot/assets/arrival.ttf` 现成，`art/ui/loading/progress-track.png` 是微信空槽参考。
- **影响范围**：`boot.gd:138–216`、`loading.gd`、`loading.tscn:34–58`。现有单阶段等待上限为 `boot_test.gd` 4 秒、`home_interaction_test.gd` 6 秒、`capture_boot.gd` 12 秒、`capture_home_motion.gd` 16 秒，健康资源增加约 0.65–0.85 秒通常在窗口里。这些上限用于终止卡住的用例，最小驻留需补独立断言。补极速、慢资源、失败立即反馈、10 秒超时、连续重试、后台前台时钟与减动效。采图增加无延时的正常启动样本，原人为延迟模式继续用于那些状态。
- **需用户/主美拍板项**：把就绪即抵港改成品牌驻留，需确认最小驻留目标（可先在区间中点 0.75 秒试拍）、罗盘提前起动，以及重试沿用就绪即抵港或同样展示完整罗盘动作。与 LH-ART-05 同轮确认总入港耗时。

### LH-ART-05 · 分层淡出与舷窗推进

- **定性**：已有定案或边界冲突（附依据）
- **核对说明**：现有 `arrive` 为 0.30 秒 `Overlay.modulate` 的平滑淡出，关键帧 transition 为 `-2`。同一个 Stage 的底图、F0 环境、`SceneCopy` 和暮色受光预先回拼。Home UI 直到淡出结束才显示，Home 时钟随后起跑。可用同一个 AnimationPlayer 先淡出罗盘、字标及其投影、状态、进度或重试组，再只缩放并淡出 `Surround`。以 alpha=0 窗孔包络 `(166,468)–(1271,1658)` 中心为起点，转换到舱壁局部约 `(359.25,531.5)`，折合 Stage `(359.25,355.50)`。1.06 时 720×1656 外框的 Stage 覆盖由 `x=0..720, y=-176..1480` 扩至约 `x=-21.6..741.6, y=-207.9..1547.5`。320 视口原框横向居中，两侧各约 0.25 px 的亚像素宽差，原框高度覆盖屏幕。390 原框覆盖屏幕上下。外扩时视口只裁外缘，本身不会缩出新的边。推进前后仍须检查窗孔半透明内沿移动的取样，确保右桥灯周围 9×9 在整个交接保持原画面。右灯 Stage `(450.19,622.37)`，两档约 `(200,276)`、`(244,402)`。底图、动效、原有屏幕拷贝与受光节点保持原取景，避免把舱壁和图文重新组合进会丢窗景的离屏组。[现有淡出与舱壁几何](../../../../godot/scenes/loading/loading.tscn#L49) · [舞台合成](../../../../godot/app/boot.tscn#L20) · [右桥灯基准](../../../../art/backgrounds/home/lobby-master.md#动效挂点)
- **仓库素材盘点**：`art/backgrounds/loading/arrival-surround.png` 配 `art/ui/loading/window-lining.png`，同步端回拼为 `godot/assets/surround.png`。已用 Pillow 对原图与运行副本全 1440×3312 像素比对 alpha，差异 0。背景沿用 `art/backgrounds/home/lobby-master.png` → `godot/assets/dock.png`。
- **影响范围**：`loading.tscn` 的到港轨、`loading.gd:48–63` 暂停逻辑、`boot.gd:194–216,954–993` 开放输入。若分层改为子属性，`boot_test.gd:53–57` 不能只比较可能恒定的父层 alpha。两段各等至少一帧发生变化再暂停，断言 AnimationPlayer 播放位置、内容 alpha、舱壁 scale/alpha 一起冻结，恢复从原位续。同样覆盖焦点丢失、超过剩余动画时长的暂停、结束仅一次及减动效直达。利用 `capture_boot.gd` 双档检查正常和重试的全段窗边、桥灯和 F0。
- **需用户/主美拍板项**：现有 300 ms 整层缓出是验收基线。新方案约 400–440 ms 总长。确认 1.05 或 1.06、是否固定上限 420 ms，以及是否允许首段内容与舱壁末段略重叠。右灯像素一致与画面锁定仍是硬验收。

### LH-ART-06 · 上排两站的局部呼吸

- **定性**：已有定案或边界冲突（附依据）
- **核对说明**：上排已有暖光，`home_water.gdshader:19–20` 在 942×1670 舞台的 `(270,414)` 与 `(691,498)` 绘暖色椭圆，换算为 720×1280 约 `(206.37,317.32)` 与 `(528.15,381.70)`，强度取同一 16 秒大气相位正半波 ×0.13，正好落在左屋檐灯与右星图窗附近。星图连线没有独立蓝青动画。优先做小范围、有遮罩的新增星点／连线呼吸，左侧只补尚未覆盖的窗灯，和已有暖光实拍比对后决定是否同时启用。用局部 ColorRect shader 或现有渐变算法取 `HomeMotion.seek(elapsed)`，在演员／灯层之后、正式 `SceneCopy` 和暮色受光之前合成，无大贴图需求。效果在 F0 和减动效归零，弹窗、选关、后台和失焦随同源时钟冻结。低代价是局部矩形的设计预期，帧率仍须用目标宿主量测。与货运周期同步复验时可令候选相位取整除 48 秒的周期，或单独比较新增灯区域，原 16 秒水相位与 32 秒天空仍各自取样。[暖光现状](../../../../godot/scenes/home/home_water.gd#L146) · [现有灯心](../../../../godot/scenes/home/home_water.gdshader#L17) · [合成和时钟](../../../../godot/scenes/home/home.gd#L84) · [动效交接](../../../../art/motion/home/lobby-motion.md#湖面和桥灯)
- **仓库素材盘点**：窗灯与星图在无字母版 `art/backgrounds/home/lobby-master.png` 和 `godot/assets/dock.png`。参考 `art/motion/home/lobby/hd/warm-reflections.png` → `godot/assets/warm-reflections.png` 仅供水面，现有椭圆算法可直接借用。未见两站窗形／星线各自定稿的透明发光切件。若渐变越出窗框，可局部程序遮罩，或由主美提供小蒙版。
- **影响范围**：`home_motion.gd/.tscn`、局部 shader 或现有水光合成的挂点。效果合成在受光层之前。 `home_motion_test.gd` 的 F0 断言是位置／可见性和时钟，48 秒比较是货车位置，当前没有上排像素采样点。`home_water_test.gd` 检查桥灯 16 秒缝、水面 39／21 光层、货运暖光和前景拷贝，新增上排层独立取样，继续执行原断言。 `capture_home_motion.gd` 补双档左右站亮／暗、F0、弹层和减动效截图，再和原右桥灯样区比对。
- **需用户/主美拍板项**：只加右站蓝青星图细光，或左窗内也增加低频暖光，并确认位置、幅度及错峰节奏。建筑轮廓、现有灯组和唯一焦点都参与同屏比对。

### LH-ART-07 · 上排可读性与五站按压

- **定性**：已有定案或边界冲突（附依据）
- **核对说明**：现有两块纹理外框宽 136.05／136.82 逻辑单位，真正内盘由 alpha 经 shader 的 `11.5×0.72` 纹理像素四向取最小决定。用同步切件双线性取样，在实际旋转和 Y 偏移后的字组中心线、`face≥0.97` 测得星讯 109.25、星图 111.25 逻辑 px，对应 320 屏 48.48／49.37 px，390 屏 59.18／60.26 px。中心上下 ±8 逻辑 px 的共同净宽降到 94.50／98.50。实际用 Godot 加载当前字体和 FontVariation，以 2× 字号绘字与箭头，将可见笔画及箭头映回该内盘复核。星讯 21 字和箭头组宽约 96.5 逻辑 px，增到 22 时已有少量可见墨迹落出保守内盘线。星图 21 的笔画与箭头在该线内且通过 1 逻辑 px 的周边净空取样。22 的可见墨迹仍在内盘内，约 1 逻辑 px 外扩已越线，23 实际墨迹越线。以当前字距、角度、箭头线宽和至少 1 逻辑 px 的保守余量，星讯 21、星图 21 可作为各自上限。1 逻辑 px 只约 0.44／0.54 屏幕 px，最终仍以两档成图可读性拍板。星讯要加字号，先微调字距／箭头空档或字号对比。当前 21／20／30 对应 320 屏字号约 9.3／8.9／13.3 px，字号与实测字形高度各有区别。[字号与内盘定案](../../../../art/backgrounds/home/lobby-master.md#godot-受光与铭牌) · [排字与绘制](../../../../godot/scenes/home/home.gd#L114) · [实际内盘掩膜](../../../../art/ui/home/lobby-plaques/plaque-finish.gdshader#L16)

  主牌和字组现随 Button `is_pressed()` 到 0.88 alpha，旧副签为 0.90，设置图标独立为 0.90。共同缩放中心应使用 `plaque[2]+Vector2(0,plaque[5]).rotated(angle)`，转换成 TextureRect 的局部 pivot 后让牌面和字＋箭头同一缩放。牌旋转仍来自原图，字体仍沿既定角度。居中的副签作为同一次按压反馈可独立稳定或与视觉组联动，触区保持布局坐标固定。拖出或系统取消恢复、重新拖回才允许既有松手规则生效，禁用／背景／弹层即归位，减动效只给色阶反馈。
- **仓库素材盘点**：`art/ui/home/lobby-plaques/star-letter.png`（272×133）、`star-chart.png`（274×109）与 `godot/assets/` 同名副本、`plaque-finish.gdshader` 及 Dock Display 均可复用。暖光微提若需要独立参数，沿用共用材质而保留 `amber` 与焦点扫光职责。无需专用按下贴图。
- **影响范围**：`home.gd:10–16,48–80,108–143`、`home.tscn`，若增加材质状态则同步 `art/ui/home/lobby-plaques/plaque-finish.gdshader` 的 Godot 副本。补五站双档的按下、拖出、松手、失焦、减动效、未选中邻牌和命中区保护，采 320 字形局部与 390 同状态整页。
- **需用户/主美拍板项**：星讯保持字号并试字距／箭头，星图试 21，或两块先比较现有与重排字组。按下幅度在 0.96 与 0.97 中选，确认副签是否联动、回弹曲线和暖提亮力度。

### LH-ART-08 · 重试按钮按下反馈

- **定性**：确认可行
- **核对说明**：`Retry` 的 normal／hover／pressed 共用同一个 `RetryEnabled`，按下只有字体色改变。`disabled` 单独用灰绿图。可加复用原图的独立 `StyleBoxTexture` 以 `modulate_color` 压暗，保持钮形、命中和字形居中。若选下沉，将 1–2 屏幕 px 按视口比例换算，只偏移视觉组或内容，原按钮区域固定。 `capture_boot.gd:63–71` 同一调用内按下后立即释放，现有失败帧和禁用重试帧仍可延用，按下态需按住等待真实绘制后再松手抓一帧或连续帧。启动失败可点击、重试立即禁用及拖出取消沿用现行触发。[样式与触区](../../../../godot/scenes/loading/loading.tscn#L191) · [原采样动作](../../../../godot/tests/capture_boot.gd#L63)
- **仓库素材盘点**：`art/ui/loading/retry.png`、`art/ui/loading/retry-disabled.png` 及 `godot/assets/` 同名运行副本，两张共用外形。现有贴图足够。
- **影响范围**：`loading.tscn:23–29,191–209`、`capture_boot.gd` 新增 pressed 采样、`boot_test.gd:43–51` 保留同步禁用、重复重试屏蔽及后台门控，另验按住与拖出。
- **需用户/主美拍板项**：轻压暗或轻微下沉。动效受限时采用静态压暗。

### LH-ART-09 · 既有契约与复验范围

- **定性**：确认可行
- **核对说明**：现版两档 Loading、失败、重试、抵港和 Home 的右桥灯 9×9 区域，各档内 RGB 差异 0。原始与运行舱壁 alpha 差异 0。桌面采图看过字标、进度槽、重试、整页与局部挂点，环境视频本轮重采 0–2.75 秒，48 秒货运由测试覆盖。批准后 Round 1 用 `/tmp/loading-home-round1-review/` 采双尺寸真实驻留、推进中段、首访／五站回访和双向转场。Round 2 用 `/tmp/loading-home-round2-review/` 采双尺寸上排亮暗、320 铭牌局部、五站按压与失败重试按住。用隔离档，同一构建、固定时钟和状态，验左右接景、桥灯像素、铰链、货运顺序、底部石板留白、入口和设置触区。产品宪章的可中断、低压、可靠续局对应冻结／恢复、唯一焦点与真实可达验证。实体移动端的安全区、性能和原生音频中断另验。[大厅基线](README.md) · [启动基线](../../loading/godot/README.md) · [现行产品规则](../../../game-design/home/PRD.md)
- **仓库素材盘点**：锁定源 `art/backgrounds/home/lobby-master.png`、`art/backgrounds/home/lobby-lighting.gdshader`、`art/backgrounds/loading/arrival-surround.png` 与 `art/ui/loading/window-lining.png`，对应 `godot/assets/{dock.png,lobby-lighting.gdshader,surround.png}`。校验过当前副本与 `godot/assets/manifest.json` 的 SHA-256，直接拷贝项也与源一致。现有动作切件源在 `art/motion/home/lobby/hd/`，对应 Godot 天空／水面／货运副本在 `godot/assets/`，Godot 动作轨为 `home_actors.tscn` 和 `home_skiff_motion.tres`。本轮复现目录为 `/private/tmp/loading-home-audit.YA73DX/`，采样在 `native-normal-{320,390}`、`native-retry-{320,390}`、`native-motion`。已归档的 `home-390.png` 是历史 Godot 验收图，`warm-dock-final-320.webp` 与 `states-{320x568,390x844}.webp` 是微信适配层参考。
- **影响范围**：Godot 直接覆盖和经真实 Boot 进站的相关入口如下。功能断言、现有画面基线及新增效果各以对应证据复验。

  | 测试或采图（位于 `godot/tests/`） | 现有断言／采样 | 实施后注意点 |
  | --- | --- | --- |
  | `boot_test.gd`、`capture_boot.gd` | 资源错误、补载请求去重、按钮即时禁用、ARRIVING 中 Home UI 隐藏、暂停、共用底图变换、减动效、释放启动层。正常／失败／重试／抵港／Home 双档录图 | LH-ART-04/05/08 补最快／慢加载、超时、真实上限、两段冻结、逐帧桥灯及 pressed。 |
  | `home_interaction_test.gd`、`home_settings_layout_test.gd`、`settings_test.gd` | 五建筑与牌／推荐／设置、拖出取消、≥44 px、三档图标几何、弹层挡输入／暂停和偏好 | LH-ART-01/02/03/07 补动态签、返回时机、防连点与保持原命中。设置三档布局继续复验。 |
  | `home_motion_test.gd`、`capture_home_motion.gd` | ARRIVING 时 F0、单时钟、冻结恢复、原扫光、铰链、伙伴、红黄车、48 秒和减动效。种子 7142 的双档 24 fps PNG/JPG | LH-ART-01/05/06/07 补唯一扫光、窗口底下 F0、上排亮暗及按压。原环境关键点继续跑。 |
  | `home_sky_test.gd`、`home_water_test.gd`、`home_skiff_test.gd` | 开场云、32 秒跨线与流星种子，16 秒接缝和桥灯、11.45 秒灯峰与 48 秒货运，浮舟返航连续和减动效静姿 | LH-ART-06 检查原层顺序、原相位和独立局部光，保留原断言。 |
  | `packing_route_test.gd`、`station_routes_test.gd`（含可选截图） | 实际大厅进入选关、五站规则／返回、两档地图状态、滚动、Back 和减动效 | LH-ART-01/03/04 核对进入／返回等待、实际可达关号、减动效同步路径。 |
  | `packing_menu_test.gd`、`packing_motion_test.gd`、`signal_board_test.gd`、`chart_board_test.gd`、`bridge_board_test.gd`（前四者含可选实采） | 从 Boot 经入口到盘面、偏好、原声效、退出／恢复／成果。直接音频断言见 LH-ART-03 | LH-ART-01/03/04 复核启动等待、音频归属、进入回返和原回执行为。 |
  | `capture_bridge.gd`、`capture_convoy.gd` | 实际 Boot 进入局内的专用采集，隔离存档，入口强制减动效 | LH-ART-03/04 保住同步路径和采集预设。 |
  | `packing_attempt_test.gd`、`signal_attempt_test.gd`、`chart_attempt_test.gd`、`bridge_attempt_test.gd`、`convoy_attempt_test.gd` | 独立玩法存档、合法恢复、损坏与写入失败、回执边界 | LH-ART-01 保留现有契约并追加跨站顺序，确保单独无档入口行为。 |

  **本次运行**

  - **启动、大厅和选关**　`boot_test`、`home_interaction_test`、`home_motion_test`、`home_settings_layout_test`、`home_sky_test`、`home_water_test`、`home_skiff_test`、`settings_test`、`packing_route_test`、`packing_menu_test`、`station_routes_test` 均退出 0。
  - **五站存档与局内补充回归**　五个 `*_attempt_test.gd`，以及 `packing_motion_test`、`signal_board_test`、`chart_board_test`、`bridge_board_test`、`bridge_motion_test`、`convoy_motion_test` 均退出 0。无头测试使用 `godot --headless --path <临时工程> --script res://tests/<名称>.gd`。初跑沙盒独立目录不可写导致 `packing_menu_test` 失败，放行后同版通过。首次单独复制 Godot 工程缺船舱和星图的仓库外置夹具，补入船舱 JSON、显式传入星图源 JSON 后重跑通过。两个双尺寸局内脚本先达到外层 20 秒上限，按 50 秒重跑均通过。
  - **桌面图形采集**　`capture_boot.gd` 用 `--fixed-fps 25` 执行 normal／retry × 两档，`capture_home_motion.gd` 采双档 67 帧，五次均退出 0。初跑沙盒图形进程无可用的窗口服务，放行后的 macOS Compatibility 采集成功。导入主流程退出 0，沙盒报告系统 CA 获取和编辑器设置保存报错。部分回归和采集退出有 ObjectDB 清理警告，包含既有首页交互报告的音频资源仍被引用。 `capture_bridge.gd`、`capture_convoy.gd` 和各局内可选录图入口本轮只核对脚本。移动实体机、候选效果与新的声音混合待实施后取证。
- **需用户/主美拍板项**：无

## Round 1 交付记录

### 实现与当前文档

| 签批项 | 本轮交付 |
| --- | --- |
| LH-ART-01 | `Boot` 在首页显示后分帧核对五站本机档。有效盘面写入和首通回执确认均由各站存档回读后通知，跨站单调顺序以版本化 `home-journey.cfg` 原子替换并回读。仅浏览、打开即退、重玩和失败写入不改变顺序。无顺序时依签批次序选择可续局或待办成果，再找有首通和可达下一关的站点。损坏顺序档保留原字节。星讯回执尚未确认时可重开已读信件。唯一琥珀内盘、扫光与「续玩第 X 关」随有效目标迁移。 |
| LH-ART-02 | 用程序绘制的深青漆面、暖金细边及铜扣吊牌，高 28 逻辑单位，宽度按 Dock Display 文字测量。星讯、立交上挂，星图、船舱与星港在底缘错位避让。副签点击沿用该站建筑与主牌的触区。 |
| LH-ART-03 | 大厅↔全五图由 Boot 上层暖暗罩交接，前后各 110 ms，中点切场景。五站、设置、关卡、键盘和宿主 Back 在两段内锁定，失焦或后台冻结，减动效同步直切。大厅和五图连续播放 `star-voyage.mp3`，局内经约 240 ms 淡换至低 2.5 dB 的 `quiet-orbit.mp3`。有效大厅松手和设置按键使用 `chart_select.wav`，偏好独立应用到 Music／SFX。 |
| LH-ART-04 | 常规冷启动前台至少 0.70 秒，进度平滑追随实际资源就绪比例。罗盘 0.12 秒起摆，约 0.65 秒落位。资源失败立即反馈，超时钟只计仍待加载的前台时间。重试与减动效在资源就绪后直接交接。 |
| LH-ART-05 | 抵港总长 0.40 秒。内容层 0–0.13 秒淡出，舱壁在 0.08–0.40 秒绕窗心从 1.0 到 1.05 并淡出。进入后台或失焦会冻结两段属性，减动效直接进入首页。 |
| LH-ART-09 | 暮色受光、原画、窗孔 alpha 与环境时钟沿用基线。回归保留天空、水纹、坡道与伙伴、浮舟及 48 秒货运契约。产品宪章的可信续局与可中断会话由真实保存、损坏回退、冻结及续播验证。 |

已同步[当前加载流程](../../../game-design/loading/flow.md)、[罗盘与抵港动效](../../../../art/motion/loading/arrival.md)、[大厅产品规则](../../../game-design/home/PRD.md)、[大厅操作流程](../../../game-design/home/lobby-flow.md)、[大厅母版](../../../../art/backgrounds/home/lobby-master.md)及[环境动效交接](../../../../art/motion/home/lobby-motion.md)。原低保真与上一阶段验收图保留为参考，当前实采使用本节所列临时目录。第二轮等待主美复验。

### 资源清理

Godot 场景和同步脚本移除旧斜签映射。已清理 `godot/assets/recommend.png`、对应 `.import` 以及 `.godot/imported/recommend.png-27772c0aa0c2980b8396089042eb58f8` 的 `.ctex` 和 `.md5`。重新执行 `node godot/tools/sync_assets.mjs`，退出 0，`manifest.json` 的 253 个运行文件 SHA-256 全部核验通过。原画 `dock.png`、舱壁 `surround.png` 与暮色着色器和只读核对基线逐字节相同。微信构建继续使用 `assets/art/journal-source/home/handmade/working-dock/life/recommend-blank.png`。无需新增大贴图或复制音轨。

### Godot 功能回归

使用 Godot 4.7.2 `ed1daf0bf`，以 `godot --headless --path godot --script res://tests/<测试名>.gd` 运行全部 25 个 `*_test.gd`，最终均退出 0。使用项目测试的独立档和空路径，星图与船舱的正式题面夹具沿用仓库入口。日志位于 `/tmp/loading-home-round1-review/reports/`，汇总为 `final-results.txt`。

| 范围 | 已验证 |
| --- | --- |
| Loading | `boot_test.gd` 覆盖 0.70 秒驻留、真实比例封顶、首次与重试分支、减动效、失败复用、失焦和后台的分层冻结。 |
| Home | `home_interaction`、`home_motion`、`home_settings_layout`、`home_sky`、`home_water`、`home_skiff`、`settings` 覆盖双档入口、各焦点吊牌、唯一扫光、原环境时钟及 48 秒货运。 |
| 跨站顺序与保护 | `home_journey_test.gd`、`home_journey_boot_test.gd` 用五站真实保存验证焦点迁移、冷启动顺序、损坏保护、旧档优先级、无可达目标及未消费首通回执。 |
| 转场与声音 | `lobby_navigation_test.gd` 验双向转换、切换前后输入锁、失焦冻结、共用流播放位置、全五站局内音量与淡换、后台暂停，以及有效松手与静音。原 `PackingMusic` 断言已更新。 |
| 五站功能 | `packing_{route,menu,attempt,motion}`、`station_routes`、`signal_{attempt,board}`、`chart_{attempt,board}`、`bridge_{attempt,board,motion}`、`convoy_{attempt,motion}` 均通过。 |

首轮联跑发现船舱返回测试仍按同步切换断言，改为等暖暗层结束后通过。星讯待办回执新增用例先复现关闭信件后被误当成重玩，再修正并跑绿。部分无头进程仍输出 macOS 系统 CA、ObjectDB 清理和退出时资源存留诊断。导入流程完成并生成 UID，沙盒中的 Godot 全局编辑器设置保存诊断仍存在。图形两档采集均退出 0，日志保留原有 ObjectDB 退出警告。

### 双尺寸实采与主美复验

macOS Compatibility（Apple M5），60 fps 固定步长，采用真实 320×568 和 390×844 SubViewport 及隔离存档。复现入口为 `capture_boot.gd -- round1 <输出目录> <宽> <高>`。各站图片均经实际地图、原生盘面有效保存、返回地图及大厅生成。逐站以固定 F0 环境比较焦点，资产均来自当前运行构建。

原始截图位于 `/tmp/loading-home-round1-review/320x568/` 与 `/tmp/loading-home-round1-review/390x844/`，对照表位于同一根目录的 `{320,390}-{startup,home}-sheet.png`。

| 样本 | 两档同名文件 |
| --- | --- |
| 冷启动正常驻留、真实进度及罗盘 | `loading-dwell.png`、`loading-progress.png`、`loading-needle.png` |
| 内容淡出、舱壁推进与大厅 F0 | `arrive-content.png`、`arrive-mid.png`、`arrival-frames/000.png` 至 `023.png`、`home-f0.png` |
| 首访船舱 | `home-recommend.png` |
| 五站回访 | `home-resume-packing.png`、`home-resume-chart.png`、`home-resume-bridge.png`、`home-resume-convoy.png`、`home-resume-signal.png` |
| 暖暗双向阶段 | `home-to-packing-mid.png`、`packing-to-home-mid.png` |

- **桥灯和取景**　两档分别逐帧比对 24 张抵港图和大厅 F0。右灯中心在小屏 `(200,276)`、标准屏 `(244,402)`，9×9 RGB 样区逐像素一致。窗口边缘双档实看无露边，受光层、底图和石板留白沿用基线。
- **吊牌和道具**　逐站实看两档整页，火箭门盖、星图第一排星点、星讯展示板、桥拱与桥灯、停靠红黄车共 10 组对应样区相对无焦点 F0 的 RGB 差异为 0。星图签靠右避开首排星点，覆盖窗内拼图片装饰上沿。这处视觉取舍交主美复验。已核对首访与五站点击，移动实体机的安全区、音色和性能待验。

## Round 2 交付记录

### 实现与文档同步

| 项目 | 当前结果 |
| --- | --- |
| LH-ART-06 | 星讯左窗格加 12 秒琥珀微光，星图拱窗按原有星点与连线加 8 秒蓝青微光。窗口遮罩在 `SceneCopy` 和暮色着色之前合成，共用原大厅时钟。F0、48 秒接缝及减动效增量为零，弹层、切入选关、失焦及后台冻结。 |
| LH-ART-07 | 星讯 21、星图 21，星讯箭头间距从 5 调到 4。主牌、文字、箭头及附签围绕各自字组中心同步缩至 0.97 并轻微提暖。正常回弹约 140 ms，减动效用静态色阶。原触区尺寸和坐标独立于视觉缩放。 |
| LH-ART-08 | 失败态复用 `retry.png`，独立 pressed 样式用 `#d9c5aa` 压暗，常规模式文字中心下移 1.5 逻辑单位。减动效仅压暗。按住时保持失败态，松手触发一次，拖出取消，重试中同位置禁用。 |
| LH-ART-02 两处精修 | 五站吊牌均按主牌字组中轴居中，32 逻辑高、20 逻辑字号。船舱在红瓦檐口上挂，烟囱及火箭门盖的样区无变化。星图在栏杆上挂，镜筒、穹顶、星图窗与红旗样区无变化，望远镜下部支脚有局部叠挡。主美复验定稿通过（保持栏杆前挂，不挪主牌）。 |
| LH-ART-09 | 按原取景逐帧复测 0.40 秒抵港，右桥灯样区保持逐像素一致。48 秒货运、浮舟、水纹、坡道与伙伴动画回归通过。产品宪章的可读与可控对应双尺寸字形净空、按压与重试取消、暂停和减动效验证。 |

星图原画的支脚到主牌上沿约 11 逻辑单位，短于 32 单位签面。当前实采沿用主牌的原尺寸与挂点。两档对应支脚样区出现变化，约为 320 屏 13×8 px、390 屏 16×9 px，镜筒轮廓及星图窗完整。该样区是比对矩形，包含栏杆和签面。主美查看 `chart-tripod-detail.png` 和两档整页后确认，居中吊牌落在前排栏杆上，与后方望远镜形成自然的前后关系，现有挂扣随方案一并定稿。

已更新[大厅操作](../../../game-design/home/lobby-flow.md)、[大厅规则](../../../game-design/home/PRD.md)、[铭牌与母版](../../../../art/backgrounds/home/lobby-master.md)、[大厅动效](../../../../art/motion/home/lobby-motion.md)、[加载流程](../../../game-design/loading/flow.md)及[抵港动效](../../../../art/motion/loading/arrival.md)。原图册保留作为 Round 1 和先期基线，Round 2 最新实采用下列临时目录。

### 资源与红线

窗格与星图描光用局部着色器，按压更新现有 `plaque-finish.gdshader`，重试复用原贴图。已运行 `node godot/tools/sync_assets.mjs`，核验 253 条运行文件哈希。检查旧推荐签运行副本、`.import` 和对应导入缓存，均仍已清除。暖光船坞底图、舷窗及其 alpha、`lobby-lighting.gdshader`、原货运动作轨和水面着色器与基线一致。

### Godot 功能回归

Godot 4.7.2 `ed1daf0bf`。全部 25 个 `*_test.gd` 以 `godot --headless --path godot --script res://tests/<测试名>.gd` 执行，退出码均为 0。结果与日志在 `/tmp/loading-home-round2-review/reports/`，汇总见 `results.txt`。三组新增断言先复现旧行为失败，再在修改后通过。

| 范围 | 覆盖 |
| --- | --- |
| Loading | `boot_test.gd` 含真实指针按住、固定热区、拖出取消、有效释放、减动效，保留驻留、真实进度、两段暂停及失败重试用例。 |
| Home | `home_interaction_test.gd` 覆盖双尺寸各签 32 高、同轴、热区内及邻区避让、0.97、释放／拖出回弹和减动效色阶。 `home_motion_test.gd` 覆盖两窗亮相、零相位、弹层、选关、后台、失焦、原 48 秒货运及扫光。 |
| 其余回归 | 设置、三档设置按钮、天空、水面、浮舟、跨站顺序与损坏保护、五站选关和地图转场、音轨、五站盘面与存档、原回执演出均通过。 |
| 字形净空 | 在 OpenGL 实际以 2× 对原始字形和箭头渲染透明掩膜，按遮罩内盘逐点外扩 1 逻辑像素。星讯 2,545 个可见采样点、星图 2,342 个可见采样点，均无越界。 |

无头沙盒仍有 macOS 系统 CA 和部分 ObjectDB／退出资源诊断。图形采集退出 0，日志保留 ObjectDB 退出诊断。

### 双尺寸实采

真实 macOS Compatibility 渲染，Apple M5，60 fps 固定步长。原始整页在 `/tmp/loading-home-round2-review/320x568/` 和 `390x844/`。用固定种子与独立存档。吊牌用 21 和 60 的两位关号做字形和挂点测量，来源为本机 Home 在受控焦点下真实渲染。按压和拖出使用真实指针输入。

| 样本 | 原始文件及对照 |
| --- | --- |
| 上排亮暗、F0、减动效 | `windows-f0.png`、`windows-dark.png`、`windows-seam.png`、`windows-{signal,chart}-peak{,-base}.png`、`windows-reduced-{f0,signal,chart}.png`。总览 `{320,390}-windows.png`。 |
| 星图、船舱新吊牌整页 | `chart-rest.png`、`packing-rest.png`。总览 `{320,390}-new-tags.png`。 |
| 320 字形特写 | `320x568/{signal,chart,packing}-type-detail.png`，由运行图裁切放大。掩膜在 `reports/{signal,chart}-ink-mask-2x.png`。 |
| 五站按压回弹 | `{signal,chart,bridge,packing,convoy}-{rest,pressed,rebound}.png`、`chart-reduced-pressed.png`。总览 `{320,390}-plaque-press.png`。 |
| 失败重试 | `retry-{normal,pressed,retrying}.png` 与 `retry-reduced-{normal,pressed,retrying}.png`。总览 `{320,390}-retry.png`。 |
| 红线像素 | 两档的 `redline/arrival-frames/000.png` 至 `023.png`，各自与 `redline/home-f0.png` 的右桥灯 9×9 样区逐帧一致。 |

逐档查看整页和主要局部。同刻仅开关被测窗的像素差分限制在窗格内，减动效三相对照一致。两档校验右桥灯、烟囱、门盖、停靠货车与星图窗区域，详见 `reports/pixels.txt`。桌面双尺寸实采与星图吊牌主美复验已完成，实体移动端待验。
