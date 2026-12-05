# 微信其余四站性能源码审计 · 2026-12-05 · 04

范围：拼合星图、陨石立交、星港编队、星讯编织目录下全部 `.gd` / `.gdshader` / `.tscn`，并顺调用链读取 Boot、公共绘制/平台和实际动画资源。所有代码证据均为 `[Local]` 当前源码；未执行真机 GPU/功耗复测。

## 1. 核心结论摘要

**点击“航线图册”的直接卡顿链已经明确**：入口在点击帧同步创建图册、加载 manifest/桌面底图、为已有成果建立全部按钮，并逐张同步加载当前可见的大图；首次绘制还可能生成 relief 材质并编译首次使用的 shader。点进某张已完成作品是第二个独立峰值：`show_preview()` 同步执行 1080×2340 CPU 壁纸合成、Lanczos 缩放和 mipmap，再缩小成预览；它不是图册入口必做工作，应立即拆出。四站共性是“状态没变也重算/重画”：立交每次绘制都重新诊断规则和投影全部面，星图 Ceremony 与结果页持续驱动重绘，星讯拖拽每事件执行 fits/布局/多层刷新，编队提示可同步跑多轮完整模拟。另一个跨站放大器是存档：星图/立交/编队每次有效操作都主档写入+readback+备份，星讯还会在每次写入前恢复并验证旧档历史；这些链落在点击、旋转和松手帧，不是后台发热的统一解释。8 个 shader 中只有 `chart_theatre.gdshader` 显式使用 `TIME`；编队 theatre 是低逻辑分辨率、dirty 才更新的 SubViewport，立交 burst/theatre 和星图 ceremony 才是需要按可见性收紧的重点。

### 审计边界

- 覆盖面积、采样数、循环和调用频率均来自源码；未把理论复杂度冒充实测 GPU 毫秒。设备实际 canvas 已由宿主封顶 2x，见 `[Local] godot/export/wechat-smoke/host/startup-screen.js:24-27`，不把 3x DPR 直接套到所有离屏目标。
- “图册入口”和“完成卡预览”分开定级；入口没有调用 `Wallpaper.compose()`，不能把预览合成成本错算到第一次打开列表。
- 所有“静止”结论区分宿主 idle 回调、真实 redraw、shader `TIME` 和有限演出；不把队列请求次数直接当成同次数 GPU 提交。

## 2. 问题清单

### P0-1 · 图册入口同步建场景、建全部卡片按钮并解码可见大图 — `[主线程阻塞]` `[过度复杂]`

- **代码证据**：点击链为 `[Local] godot/app/boot.gd:763-770` → `_prepare_chart_album()`。首次进入在 `boot.gd:745-760` 同步 `load(CHART_ALBUM).new()` 并 add_child；`[Local] godot/scenes/star-chart-puzzle/chart_album.gd:35,82-157` 构造时建立 Art、desk ShaderMaterial、全部公共层和按钮，`_ready()` 还通过 `_art.texture()` 加载桌面图。`show_album()` 在 `179-190` 调 `fit()`；`262-330` 在可见 album 上调用 `_rebuild_cards()`。`405-463` 会 queue_free 旧按钮、为全部已通关成果和下一关重新创建 Target（上限 30 个，不是 30 个 shader）；`483-507` 对可见区加 overscan 的每个新 id 同步 `load()` 原图。`[Local] godot/scenes/star-chart-puzzle/chart_wallpaper_mount.gd:38-47,187-218` 的首次标题/卡片绘制还会读图、解压、逐像素 recolor、生成 mipmaps 并创建派生纹理。
- **掉帧/卡顿/发热机理**：同一点击帧承担 GDScript 实例化、同步资源读取/解码、按钮树变更和首帧自绘；派生纹理与 shader 首用还会增加 CPU/GPU 峰值。可见区裁剪是正确的，因此不是“一次解码全部 30 张”；实际长帧随当前可见成果数和冷缓存状态变化。
- **最简替代/删减方向**：保留一个静态封面，图册场景和首屏可见图在封面后分帧准备；卡片按钮只建可见项或复用固定池。relief 材质改为打包资产，shader 在加载页预热。不要把整个图册再包进新 SubViewport。
- **一句话真机验证法**：在 `_prepare_chart_album()`、`_rebuild_cards()`、每个 `_picture()` 和 `_relief()` 分别记录耗时，若点击长帧等于这些同步段之和且分帧预载后消失即证实；第二次打开应作为热缓存对照。

### P0-2 · 点进完成卡先做全尺寸 1080×2340 CPU 合成，再缩小成预览 — `[主线程阻塞]` `[过度复杂]`

- **代码证据**：`[Local] godot/scenes/star-chart-puzzle/chart_album.gd:465-467` 点完成卡进入 `show_preview()`；`193-213` 同步 `_picture()` 后立刻 `_regenerate_preview()`。`510-524` 先调用 `Wallpaper.compose()`，再把结果缩到一半并生成 mipmap/texture。`[Local] godot/scenes/star-chart-puzzle/chart_wallpaper.gd:18-44` 会取回并复制源图、解压/转 RGB、创建 1080×2340 结果、缩放和 blit；`60-75` 的纸底每次都执行 540×540 逐像素 blend 和平铺，`78-90` 再逐像素算阴影。仅 RGB 结果一项就是 7,585,200 bytes（约 7.23MiB），还未计源图、中间图和预览。保存壁纸在 `chart_album.gd:576-594` 又执行一次完整 compose 和 JPEG 编码。
- **掉帧/卡顿/发热机理**：主线程 WASM 逐像素循环、图像复制/缩放、峰值内存分配与 GPU texture 上传共同造成点击长帧和发热；这是预览与显式保存事件，不是列表静止时的持续成本。
- **最简替代/删减方向**：预览直接用原图或按半尺寸参数一次合成，禁止“先全尺寸再缩小”；纸底改静态资产，按 `(id, caption, size)` 缓存。完整 1080×2340 只在用户明确保存时生成，并与预览共用经过验证的几何配置。
- **一句话真机验证法**：QA 预览只显示原图而保留所有 UI，若点击长帧和峰值内存显著下降即证实；随后单独测保存时的全尺寸 compose，避免两个开销混报。

### P0-3 · 立交每个绘制帧都重新诊断规则、投影/排序全部面 — `[过度复杂]` `[主线程阻塞]` `[渲染过载]`

- **代码证据**：`[Local] godot/scenes/bridge-workshop/bridge_board.gd:447-474` 在正常编辑且非 reduced 时推进 ambient，并以 15Hz 变化阈值触发 `_refresh()`；`477-517` 每次刷新 queue background/board/hud。宿主 still 档可把这些回调降到 8Hz，但拖拽/动画活跃时会升到活跃档。`[Local] godot/scenes/bridge-workshop/bridge_paint.gd:194-286` 的每次 `board()` 都在 `212` 调 `attempt.diagnose()`；`[Local] godot/scenes/bridge-workshop/bridge_attempt.gd:242-261` 会遍历所有构件、candidate 和路线 BFS。绘制还重复构造 floor/board faces、排序、route badge convex hull/径向搜索，见 `bridge_paint.gd:198-242,339-360,553-637`。拖拽事件在 `bridge_board.gd:620-640` 每点先 `_update_candidate()`，再 `_refresh()`；candidate 本身在 `761-770` 调规则校验。
- **掉帧/卡顿/发热机理**：同一状态被重复做规则诊断、数组/Dictionary 分配、投影与排序；CPU/WASM 是主因，随后整场景自绘增加 GPU 命令与透明覆盖。静止时“低频”仍持续支付规则重算，拖拽时又与输入频率叠加。
- **最简替代/删减方向**：按棋盘 revision 缓存 diagnose，只有 place/rotate/return/undo/restart 才失效；静态 floor/route geometry 按 camera/layout 缓存，拖拽只更新 held piece 和 candidate。ambient 只修改真正可见的灯/水层，禁止它触发规则诊断。
- **一句话真机验证法**：仅给 `attempt.diagnose()` 加 revision 缓存和调用计数，若相同画面输出不变而拖拽/静止 CPU 与长帧显著下降即证实，再单独评估投影缓存。

### P0-4 · 四站保存都落在交互主线程，且存在双写或旧档全量重验 — `[主线程阻塞]` `[过度防御]`

- **代码证据与触发链**：
  - 星图：`[Local] godot/scenes/star-chart-puzzle/chart_attempt.gd:170-211` 的选择/旋转/翻页都 save，`591-630` 每次读当前 bytes、写主档、ConfigFile readback、再读 bytes，并在 `619-621` 再写 `.confirmed` 备份。
  - 立交：`[Local] godot/scenes/bridge-workshop/bridge_attempt.gd:320-345` 每次 commit 都 save；`659-688` 同样主档 readback + 备份。
  - 编队：`[Local] godot/scenes/starport-convoy/convoy_attempt.gd:157-164` 接受 stroke 后 save；`521-548` 同样主档 readback + 备份。
  - 星讯：`[Local] godot/scenes/star-letter-weaving/signal_attempt.gd:217-282` 每次 act（含 pan）都 `_save()`；`594-644` 先 load 当前文件，并创建 previous、执行 `_restore()` 验证旧状态与完整 history，再写和 readback。`_restore()` 的完整检查在 `518-591`。
  - 四站最终都走 `WechatPlatform.rename()`；非 checkpoint 在宿主可 300ms 合并，不能把所有操作都冒称立即物理写盘，但 WASM 内读取、序列化和 readback 已在交互路径上。
- **掉帧/卡顿/发热机理**：同步 ConfigFile/Variant 深比较、历史数组复制、主机文件 I/O 与备份集中落在点击/松手帧；历史和存档量越大，分配与比较越重。它是交互长帧放大器，不是无操作时的统一发热源。
- **最简替代/删减方向**：冷加载完整验证，运行中用当前进程 revision/已知 bytes 做代际检查；非完成态不为每次旋转/翻页都生成独立 confirmed 备份。保留坏档原字节、外部修改拒写、tmp+rename 和失败重试；readback 只保留一条明确确认链。
- **一句话真机验证法**：分别在 QA 中跳过非完成态备份、跳过旧档历史重验做两个单变量 A/B，比较相同旋转/落子的长帧和最终字节，下降项即对应真实成本。

### P1-1 · 星图 Ceremony 常驻发 changed，完成结果页又永久处理并重绘 — `[空转]` `[渲染过载]`

- **代码证据**：`[Local] godot/scenes/star-chart-puzzle/chart_ceremony.gd:65-105` 启动循环 ambient lamp，`_process()` 即使不 playing/settled 也在 `105` 发射 changed；`chart_board.gd:570-582` 每次至少 queue lamp，hint 状态下还 queue edit tray。`[Local] godot/scenes/star-chart-puzzle/chart_motion.tres:3-18` 确认 ambient_lamp 循环。完成且 settled 时，`chart_board.gd:387-399` 非 reduced 永久保持 `_process`，每帧 queue `_canvas`；`1322-1323` 又把 `is_processing()` 当成运动，宿主因此保持活跃档。结果页绘制还会执行 `chart_board_paint.gd:751-805` 的卡片、文字、下一幅徽标和周期 sheen。
- **掉帧/卡顿/发热机理**：普通编辑静止时持续产生 lamp/提示层 CPU 与绘制；完成页则升级为活跃档整结果层重绘，GPU 与文字/几何命令同时支付。它不需要 `TIME` 也能永久运行。
- **最简替代/删减方向**：无可见动画时停止 Ceremony process/信号；结果箭头与 sheen 只在短窗口或低频环境档更新，结束后停 `_process`。`is_processing()` 不应单独证明需要满帧。
- **一句话真机验证法**：分别在普通编辑和完成页切换 reduced motion，若 lamp/结果层 redraw 与 GPU 时间下降、完成页 `engineFps` 从活跃档降回 idle，即证实两条常驻链。

### P1-2 · 星图拖拽每个事件都全量 `_refresh()`，绘制层反复创建候选数组和轮廓 — `[过度复杂]` `[主线程阻塞]`

- **代码证据**：`[Local] godot/scenes/star-chart-puzzle/chart_board.gd:682-707` 接收 drag；`746-766` 每次 `_pointer_move()` 后 `_refresh()`，后者在 `603-611` 同时做 `_actions()` 与 `_redraw()`；`585-600` 对编辑、画板、灯光、仪式等整组层 queue。`[Local] godot/scenes/star-chart-puzzle/chart_board_paint.gd:544-608` 的 tray 每帧遍历/绘制候选，`chart_attempt.gd:138-154` 的 `candidates()/page_pieces()` 反复新建数组。`chart_art.gd:194-238` 每次 `piece()` 都重新 trace/定位轮廓，有 crop 时还执行多边形求交。
- **掉帧/卡顿/发热机理**：事件级 UI 状态写入与多层 queue 增加 CPU；绘制阶段数组分配、轮廓复制、几何求交和文本测量继续放大。落子规则本身并不重：`chart_attempt.gd:214-259` 只在 release 做占用/目标/朝向检查，不能把拖拽卡顿错归到一个不存在的逐事件求解器。
- **最简替代/删减方向**：每帧只消费最新点；候选/page pieces 按棋盘 revision 缓存，轮廓点按 piece+rotation+unit 缓存。拖拽时只更新 tray/drag/preview 层，不重排所有 Targets 或重画全部仪式层。
- **一句话真机验证法**：用同一拖拽记录开启“按帧合并 + candidates/trace 缓存”，若最终落点、截图和存档一致而 CPU/帧间隔改善即证实。

### P1-3 · 图册可见时灯层持续重绘；从结果棋盘打开时还保留背后棋盘可见性 — `[空转]` `[渲染过载]`

- **代码证据**：`[Local] godot/scenes/star-chart-puzzle/chart_album.gd:88-94,719-731` 在 visible 时开启 `_process`，只要 lamp player 播放就每帧 queue `_layer`；`684-690` 在非 reduced 时启动 ambient。`[Local] godot/app/boot.gd:773-784` 从完成棋盘打开 keepsake 时没有隐藏 `_chart_board`；`1532-1547` 只把棋盘设成 inactive，inactive 不等于不可见。图册自身 desk 在 `chart_album.gd:97-105` 为全尺寸纹理层。
- **掉帧/卡顿/发热机理**：图册无输入时仍有灯层驱动；从结果页进入时，背后棋盘的可见节点没有被明确剔除，形成额外场景提交/Overdraw 风险。实际 GPU 是否完全遮挡剔除需真机 profile，源码至少证明没有主动隐藏。
- **最简替代/删减方向**：灯光按 15Hz 或有限次数更新，静止即停；打开全屏图册/壁纸时显式隐藏原棋盘，关闭后恢复。保留状态对象，不靠反复销毁棋盘解决。
- **一句话真机验证法**：从完成页打开壁纸，单独暂停图册 lamp、再单独隐藏背后棋盘做两个 A/B，若各自降低 redraw/GPU 时间即分别证实空转与遮挡成本。

### P1-4 · 星讯拖拽每事件执行 fits、布局与 12 层刷新；靠边吸附还可触发完整 inspect — `[主线程阻塞]` `[过度复杂]`

- **代码证据**：`[Local] godot/scenes/star-letter-weaving/signal_board.gd:779-804` 接收 drag，`848-874` 每次移动都 `_update_drop()` 后 `_refresh()`。`877-893` 的 `_update_drop()` 调 `attempt.fits()`；`896-908` 的靠边匹配还会深拷贝 state 并 `attempt.inspect(layout)`。`[Local] godot/scenes/star-letter-weaving/signal_attempt.gd:121-182` 的 fits/inspect 会遍历卡牌、shape 和卡牌对；`140-182` 的 inspect 还包括 contacts 与 groups。`signal_board.gd:494-504` 每次 `_refresh()` 对 12 个画布统一 queue，并重做 hint/tray/turn 布局。
- **掉帧/卡顿/发热机理**：事件频率直接放大 CPU/WASM 占用、状态复制、接触检测与布局；多层重绘再增加 GPU 命令。并非每个 1px 都执行 inspect，只有特定靠边匹配路径；fits 与 refresh 则是每个拖拽事件都执行。
- **最简替代/删减方向**：每帧只处理最新坐标；shape 和 occupied 按 turns/revision 缓存，靠边吸附共享同一次 fits/inspect 结果。静态纸面、连接线和拖拽层分开，不让 `_refresh()` 成为无差别全层开关。
- **一句话真机验证法**：在普通拖动和靠边吸附各跑一次，开启按帧合并及 fits/inspect 结果缓存，若调用数和长帧下降且落点/接缝结果一致即证实。

### P1-5 · 编队提示会同步跑多轮完整模拟，且没有统一时间/节点预算 — `[主线程阻塞]` `[过度复杂]`

- **代码证据**：`[Local] godot/scenes/starport-convoy/convoy_board.gd:1049-1062` 点击提示直接 `attempt.hint()`；`[Local] godot/scenes/starport-convoy/convoy_attempt.gd:286-322` 进入 `_hint_info()`，`350-385` 先 `Model.simulate(level, tracks)`，具体一步还在 `360-365` 调 `_witness_step()`。`_witness_step()` 在 `253-283` 先模拟 goal，再逐格尝试移除/铺设并继续模拟验证。`[Local] godot/scenes/starport-convoy/convoy_model.gd:236-329` 的模拟循环逐 tick 深拷贝 boats/arrivals 并保存 frames，仅靠成功或 cycle 退出，没有耗时/节点预算。拖拽预览在 `convoy_board.gd:534-625` 同格会提前返回，跨新格才调 `preview_stroke()`，不是每像素模拟。
- **掉帧/卡顿/发热机理**：一次提示可能包含多轮完整路线模拟和大量历史帧对象，全部在主线程；成本随路线长度、尝试次数和分支增加。它是点击峰值，不是静止持续循环。
- **最简替代/删减方向**：复用已审核的 level witness，只计算当前 tracks 与 witness 的最小差异；模拟增加节点/时间上限并可按帧切片。缓存“当前 revision 已模拟结果”，避免同一状态在 hint 和 trial 间重复计算。
- **一句话真机验证法**：给 `Model.simulate()` 记录调用次数、tick 数和耗时，若具体提示长帧与多次模拟总时长重合且 witness 复用后消失即证实。

### P1-6 · 立交提示在点击帧枚举所有朝向/落点并递归搜索 2500 节点 — `[主线程阻塞]` `[过度复杂]`

- **代码证据**：`[Local] godot/scenes/bridge-workshop/bridge_board.gd:999-1026` 点击提示/下一步直接 `attempt.live_hint()`；`[Local] godot/scenes/bridge-workshop/bridge_attempt.gd:396-450` 在主线程诊断并搜索，返回实际 `elapsed_usec/nodes`。`_hint_choices()` 在 `477-500` 枚举全部 orientation/pose/mask，`_hint_search()` 在 `514-557` 递归复制 compatible 状态，节点上限 2500。没有 await 或时间片。
- **掉帧/卡顿/发热机理**：点击时产生 CPU/WASM 枚举、递归和 Dictionary 分配；2500 是节点上限而非时间保证，不能与真机毫秒直接画等号。正常 ready_trial 在 `402-405` 可提前返回。
- **最简替代/删减方向**：orientation/placement 模板按 level 静态缓存；搜索按帧切片并保留 ready_trial 快路径，不为提示增加常驻后台搜索。
- **一句话真机验证法**：直接读取现有 `elapsed_usec/nodes` 并对齐点击长帧，若长帧随节点增长且分片后消失即证实。

### P1-7 · 过关仪式叠加全屏 shader、逐帧粒子和动态 Mesh 重建 — `[渲染过载]` `[过度复杂]`

- **代码证据**：
  - 星图 `chart_theatre.gdshader:4-40` 使用 TIME，每像素含多次 hash/noise/cloud/stars；`chart_board_paint.gd:305-313` 在未 settled 且 stage_alpha>0 时绘制大范围舞台。`chart_ceremony.gd:716-796` 的 comet 每帧新建/bake Curve2D、clear 并重建 ArrayMesh。
  - 立交 `[Local] godot/scenes/bridge-workshop/bridge_ceremony.gd:556-572` 将 burst 在整个 playing 期间设为可见，而不只在 ring/rays 非零时；`bridge_burst.gdshader:11-36` 是全舞台距离场/指数/三角函数。车辆 ribbon 在 `bridge_ceremony.gd:612-647` 每帧重建 ArrayMesh。
  - 编队 `[Local] godot/scenes/starport-convoy/convoy_ceremony.gd:279-299` 的 theatre 只在 resize/time 变化时更新逻辑分辨率 RT，不是每帧高 DPR 重建；但 `394-442,474-511` 仍有 ribbon/粒子绘制。
  - 星讯没有自定义 `.gdshader`；演出成本来自 `signal_read_ceremony.gd:59-132,155-181` 的多层纹理、strand 和粒子。
- **掉帧/卡顿/发热机理**：有限演出期间同时支付 GPU 填充率、TIME/uniform 驱动、CPU 粒子几何和 Mesh 上传；立交 burst 的“全程 visible”让零强度阶段也支付 fragment。它们不是统一的静止根因，必须按演出时段测量。
- **最简替代/删减方向**：先修 visibility：零强度/未进入效果窗口时不绘制；shader 背景优先静态帧或低频更新。Curve/Mesh 的固定拓扑和路径缓存到 start()，动画只更新必要位置/uniform；不要逐帧 clear/add surface。
- **一句话真机验证法**：在同一过关演出中分别关闭全屏 shader、冻结 Mesh 重建做两个 A/B，若 GPU 或 CPU 长帧分别下降即定位，不得用一次总开关掩盖归因。

### P2-1 · 星图结果页在首次绘制时才同步加载下一幅大图 — `[主线程阻塞]` `[过度防御]`

- **代码证据**：`[Local] godot/scenes/star-chart-puzzle/chart_board_paint.gd:779-791` 结果按钮需要下一幅缩略图时调用 `next_picture_texture()`；`[Local] godot/scenes/star-chart-puzzle/chart_board.gd:1347-1360` 在 id 变化时同步 `load()` 原图。调用发生在 draw 而非资源准备阶段。`_next_picture` 只保留当前 id，重复切关不会无界累积。
- **掉帧/卡顿/发热机理**：首次结果帧叠加同步 decode/upload 和下一幅纹理首用，造成短长帧；不是每次重绘都重新读取，因为 id 相同时复用。
- **最简替代/删减方向**：在过关仪式开始前预读下一幅缩略图，或提供打包小缩略图而非完整原图；绘制只读已就绪 texture。
- **一句话真机验证法**：比较同一结果首次冷进入与预读后的最大帧间隔，若差异与 `next_picture_texture()` 读取耗时一致即证实。

### P2-2 · 编队失败后的眩晕星星会无限低频重绘，直到用户操作 — `[空转]`

- **代码证据**：`[Local] godot/scenes/starport-convoy/convoy_board.gd:416-445` 在 `dizzy_ambient_active()` 时推进 ambient 并按 15Hz 阈值重绘；`1264-1269` 定义失败且动画已结束的常驻条件。`[Local] godot/scenes/starport-convoy/convoy_obstruction.gd:169-191` 的 order/collision 都可保有星星，角度和 sheen 随 ambient 永远变化。`convoy_ceremony.gd:169-184` 则对正常完成结果在微信关闭 afterglow process，不能混报。
- **掉帧/卡顿/发热机理**：失败页无输入时持续支付小额 CPU、透明星形与整个板面命令更新；是低频常驻，不是拖拽长帧主因。
- **最简替代/删减方向**：播放固定次数后停在静态结果，或只重绘星星小层；reduced 状态已有静态分支可复用。
- **一句话真机验证法**：在失败页保持不动并切换 reduced motion，若 redraw/GPU 下降且错误证据仍清楚即证实。

### P2-3 · 星讯普通编辑页也有循环灯层与常驻 `_process` — `[空转]`

- **代码证据**：`[Local] godot/scenes/star-letter-weaving/signal_board.gd:370-410` 在 active 且非 reduced 时启动 `ambient_lamp`；`signal_motion.tres:3-18` 确认该动画循环修改 `lamp_phase`，而 `signal_board.gd:145-149` 每次 setter 都 queue 灯层。`428-444` 的 `_process()` 还常驻推进卡片、读档倒计时与边缘平移；`2118-2121` 的 `wechat_has_motion()` 不包含普通 ambient，因此无输入时通常按宿主 idle 档运行，而不是主动满帧。
- **掉帧/卡顿/发热机理**：灯层持续做纹理混合和少量 CPU 更新；常驻 `_process` 在无任何倒计时/手势时仍被调用。它是低频常驻成本，不应与 P1-4 的拖拽长帧等量齐观。
- **最简替代/删减方向**：灯光按可见变化或有限周期更新，普通无动画状态关闭 process；reduced 已暂停 ambient，可直接作为静态路径。
- **一句话真机验证法**：星讯静置时切换 reduced motion，若灯层 redraw 与 CPU 下降且其他画面不变即证实该项。

## 3. 四站共性坏味道 & 过度设计可删减清单

### 八个 shader 的保留 / 降级判断

| Shader | 覆盖与时钟 | 判断与依据 |
| --- | --- | --- |
| `chart_desk.gdshader` | `[Local] godot/scenes/star-chart-puzzle/chart_desk.gdshader:10-19`；全尺寸 desk，1 次显式纹理采样，无 TIME。 | **可保留或改普通 TextureRect**。它不是重负载 shader；重点是图册与背后棋盘重复提交、首用编译和资源加载。 |
| `chart_well.gdshader` | `[Local] godot/scenes/star-chart-puzzle/chart_well.gdshader:4-17`；棋盘 well，原图+四邻共 5 次显式采样，无 TIME。 | **可烘焙删除**。静态 paper/recess 不应每次绘制都做四邻采样；优先于增加新缓存层。 |
| `chart_theatre.gdshader` | `[Local] godot/scenes/star-chart-puzzle/chart_theatre.gdshader:4-40`；仪式舞台，唯一显式 TIME，含多组 noise/cloud/stars。 | **优先降级为预烘焙背景/低频帧**。只在 ceremony 可见窗口运行，结束必须停；不能把 TIME 归责到普通静止编辑页。 |
| `chart_burst_light.gdshader` | `[Local] godot/scenes/star-chart-puzzle/chart_burst_light.gdshader:26-50`；舞台距离场、atan、同心波，无纹理循环/TIME。 | 可保留作短演出，也可用少量 sprite 替代；先限制非零强度窗口，收益低于 theatre。 |
| `chart_weld.gdshader` | `[Local] godot/scenes/star-chart-puzzle/chart_weld.gdshader:5-9`；焊缝图元读取 1 次 screen texture，无 TIME。 | 保留有限演出或改普通 additive 线；screen copy 实际成本需 GPU 验证，不冒称全屏 fragment。 |
| `bridge_theatre.gdshader` | `[Local] godot/scenes/bridge-workshop/bridge_theatre.gdshader:8-18`；全舞台，uniform clock 驱动星点，无 TIME。 | **可用静态夜景+少量 sprite 替代**。natural afterglow 时仍可能可见，应与 inactive/reduced 一起验证。 |
| `bridge_burst.gdshader` | `[Local] godot/scenes/bridge-workshop/bridge_burst.gdshader:11-36`；全舞台 exp/cos/atan，无 TIME。 | **先删无效可见期，再考虑 sprite 化**。`bridge_ceremony.gd:567` 在整个 playing 期间显示，零效果也支付。 |
| `convoy_theatre.gdshader` | `[Local] godot/scenes/starport-convoy/convoy_theatre.gdshader:14-57`；逻辑尺寸 RT，clock/dusk/age，无 TIME。 | **暂保留**。`convoy_ceremony.gd:282-299` 仅 resize/time 改变才 UPDATE_ONCE，且是逻辑分辨率；不是高 DPR 常驻 RT。稳定结果可再烘焙。 |
| 星讯 | 目录内没有 `.gdshader`。 | 不新增 shader；纸面/符号/灯光已有静态纹理，优化对象是拖拽规则与全层刷新。 |

### 跨站共性删减顺序

1. **统一按状态 revision 缓存规则结果**：立交 diagnose、星讯 inspect/fits、编队模拟、星图 candidates/page pieces 都不应在不变状态下反复重算。收益高，风险中；revision 必须覆盖 undo/restart/replay。
2. **输入只保存最新坐标，帧内共享一次规则结果**：四站都存在事件后全量 refresh 的模式；先修 CPU，再谈 GPU。风险中，需要相同输入回放对照。
3. **保存只保留一条确认链**：非完成态取消重复 confirmed 写入，旧档完整验证移到加载/外部变化点。收益高，风险高；不得削弱坏档和失败保护。
4. **静态/动态绘制分层**：立方面与路线、星图棋盘与拖拽、星讯纸面与拖卡、编队轨道与车辆分开。只重画变化小层，不新增全屏 SubViewport。
5. **图册资源流水线拆分**：列表首屏、预览、保存是三个阶段；relief/纸底/缩略图尽量打包，不把 CPU 合成放在点击帧。收益高，视觉风险中。
6. **仪式先修可见性，再缓存路径/拓扑**：零强度不绘制，Curve/Mesh 不逐帧重建。收益限于演出，风险低中。
7. **文字测量沿用已有有界缓存**：星图 Art、立交/编队 Paint 已有缓存先例；星讯和公共 CanvasText 可复用，不再造全局无限文本缓存。
8. **不再新增“防御性每帧全量刷新”**：所有偏好、胶囊、窗口信息和布局应在事件/resize 时更新；静止时无变化就不提交。

## 4. 已核查且可排除的正常项

- **图册没有一次解码全部 30 张图**：`chart_album.gd:483-507` 只加载可见区加 overscan；`_rebuild_cards()` 创建的是普通 TouchTarget，不是每卡一个 shader/SubViewport。问题在同步首屏工作，不在虚构的全量解码。
- **图册隐藏/关闭有清理路径**：`chart_album.gd:88-94` 隐藏时清可见纹理、停反馈并关 process/lamp；`239-259` 正常返回清 `_preview/_selected_picture/_textures`。离站时 Boot 还 queue_free 图册，见 `boot.gd:467-478`。没有发现反复开关导致节点无界增长的证据。
- **派生 relief 缓存不是每帧生成**：`chart_wallpaper_mount.gd:187-219` 以 key 复用；它是首次绘制成本和常驻内存折衷，不应误报成每帧 recolor。
- **星图拖拽没有逐事件跑提示搜索**：`chart_board.gd:746-766` 只更新 cell/drag 状态；真正规则释放在 `chart_attempt.gd:214-259`。星图问题主要是全层刷新与绘制分配。
- **星图五个 shader 不都使用 TIME**：只有 `chart_theatre.gdshader:21`；其余由 uniform/动画驱动。普通静止编辑页不能因这个 TIME 直接定罪。
- **立交 inactive 时会暂停**：`bridge_board.gd:303-312` 在微信切换 process 并 suspend Ceremony；`bridge_ceremony.gd:479-494` 处理 suspended。问题是正常可见编辑/结果页的 ambient 与绘制成本，不是后台关卡继续跑。
- **编队普通完成结果没有微信 afterglow 空转**：`convoy_ceremony.gd:169-184` 在 WeChat 上关闭 natural-finish process；theatre RT 也只 dirty 更新。失败眩晕星星是单独列出的例外。
- **编队拖拽同格返回，不做每像素全量模拟**：`convoy_board.gd:534-552` 同 cell 直接返回；`615-625` 只在跨新格时 preview。提示模拟和保存是点击/松手开销。
- **星讯没有自定义 shader 或离屏 RT**：其静态纹理、GradientTexture 和字体资源在初始化/缓存路径；重点是 `_refresh()` 与规则计算，不是 shader 数量。
- **四站的动画/Tween 多有停止路径**：星图 `_settle_input()` 在 `chart_board.gd:1268-1299` kill tween；立交在 `bridge_board.gd:1202-1219` kill；编队 Ceremony 在 `convoy_ceremony.gd:107-124` stop；星讯在 `signal_board.gd:370-425` inactive/reduced 时 settle。不能把有限演出直接写成永久泄漏。
- **资源缓存多数是有限复用而非无界泄漏**：星图下一幅只保留一个 id，图册可见纹理会清，编队指南模拟只算一次，立交/编队文字 bounds 有缓存。真正需要测的是单次峰值和场景释放后的 bytes，不是仅凭 Dictionary 就报泄漏。
- **宿主非 checkpoint 写入有 300ms 合并**：本报告对保存的指控集中在 WASM 同步序列化/readback、备份策略和旧档重验；没有把所有点击都描述成独立立即物理写盘。
- **未证明“切关后所有节点/纹理仍残留”**：Boot 的离站释放、各 Board 子节点所有权和缓存边界在源码中存在；没有真机内存曲线时，本报告不把常驻缓存冒称为持续泄漏。
