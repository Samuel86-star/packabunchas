# 微信首页与公共壳层性能源码审计 · 2026-12-05 · 02

范围：首页全部脚本、场景和 7 个 `home_*.gdshader`，`boot` / `home_journey`，全部指定公共组件，以及 loading、route、settings、guides。为闭合同一画面的渲染链，另外读取了首页实际依赖的 `assets/lobby-lighting.gdshader`、`assets/plaque-finish.gdshader`、路线动画资源及微信宿主帧门控。所有证据均为 `[Local]` 当前工作区源码；未把引擎内部未读实现或真机猜测写成事实。

## 1. 核心结论摘要

首页头号问题是 `home_motion` 永久共享时钟与多层屏幕读取渲染互相放大：无输入时也持续 seek、重建天空绘制、更新水面数组和 uniform，使全屏相关 pass 没有休眠机会。最重 GPU 路径不是 7 个首页 shader 平均有问题，而是水面全舞台 BackBufferCopy 与复杂 fragment，再叠上加壳层全视口 SceneCopy 和全幅 LobbyLighting；目录外的 `plaque-finish` 还在四个可见站牌上固定执行每像素 16 次显式纹理采样。公共组件本身没有全局定时器，但路线图的循环 AnimationPlayer 会永久触发整页自绘，且头栏每次绘制都跨桥读取微信胶囊并做 JSON 往返；`HomeJourney` 的重复全量存档扫描则直接威胁首页出现、返回和保存后的帧时间。微信切入关卡前会释放首页动态场景并隐藏整个 Stage，弹窗和后台也会暂停共享时钟，因此“首页 shader 在关卡后台持续跑”可由源码排除。优先顺序应是先拆水面/全屏拷贝，再削减永久重绘与路线头栏跨桥，最后做公共文字和 StyleBox 缓存；不能先靠继续叠兜底刷新解决。

### 审计边界与分辨率

- 本报告是静态源码审计，未执行 iPhone 真机 GPU profile、温升测试或视觉改稿；文中的覆盖量和采样次数来自实际场景/shader 代码，不冒充实测 GPU 时间。
- 设备 DPR 虽为 3，但 `[Local] godot/export/wechat-smoke/host/startup-screen.js:24-27` 将 canvas 比例封顶为 2；iPhone 13 Pro Max 对应 856×1852 backbuffer。下文“全屏填充”指该实际缓冲区，不按 3x/9 倍像素虚增结论。
- `[Local] godot/export/wechat/host/frame-gate.js:3-4` 将首页 ambient 目标设为 30Hz；本报告中的首页/路线“每帧”在无触摸、非转场时按该 30Hz 讨论，活跃触摸和宿主锁帧异常不在本报告重复展开。
- 首页实际使用 7 个 `home_*.gdshader`，另有 `plaque-finish.gdshader` 和 `lobby-lighting.gdshader` 两个直接依赖；共 9 个 shader 源，但并非全部全屏、全部常显或同等昂贵。

## 2. 问题清单

### P0-1 · 首页共享时钟无条件驱动所有子系统，静止输入不等于静止渲染 — `[空转]` `[过度防御]`

- **代码证据**：`[Local] godot/scenes/home/home_motion.gd:36-43,53-67,77-79` 在非 reduced、非 suspended 时持续 `_process`，每次调用依次执行 Sky、Water、Skiff、Actors 的 `seek()`，更新两个上窗 uniform/可见性并发射 `sampled`。`[Local] godot/scenes/home/home_sky.gd:74-87` 每轮对三个 SkyLayer 全部 `queue_redraw()`；`home_water.gd:132-181` 每轮重建光斑并写整组 uniform；`home_actors.gd:47-64` 每轮 seek 两个 AnimationPlayer 并重写 ramp 状态。调用入口是 `[Local] godot/app/boot.gd:1652-1669,1798-1847`，首页出现后加载并启动该场景。正常首页每个宿主回调执行一次，名义 30Hz；弹窗、路线和后台会暂停，见 `boot.gd:1532-1537`。
- **掉帧/卡顿/发热机理**：CPU/WASM 持续做三角函数、动画求值、数组/Dictionary/PackedArray 分配和 uniform 提交；持续变化的节点又迫使 GPU 重绘，连带执行下述屏幕拷贝、全屏光照和静态站牌 shader。这里不是 `TIME` 自动动画，而是 GDScript 主动维持整个管线。
- **最简替代/删减方向**：保留一个可暂停时钟，但按子系统实际可见窗口和值变化驱动；天空、灯光、水面可分频，静止的 berth/ramp 到达终态后停止 seek，零强度上窗不写 uniform。先提供 15Hz 环境动画与真正静态两档，再决定是否需要 30Hz，不为“状态可能没同步”而每帧重写所有节点。
- **一句话真机验证法**：在首页切换“减少动态效果”并比较同一 5 秒窗口的 `avgRenderFps`、CPU/GPU 时间与功耗；若动态场景停止后渲染次数和 GPU 时间显著下降而宿主 `engineFps` 仍为 30，即同时证实首页内容开销和残余空调度可分离。

### P0-2 · 水面与壳层叠加两次全屏级 BackBufferCopy，水面 fragment 还有多组循环 — `[渲染过载]` `[过度复杂]`

- **代码证据**：
  - `[Local] godot/app/boot.tscn:29-47`：Backdrop 为 720×1656 设计矩形，随后是全视口 `SceneCopy`（`copy_mode=2`）和同尺寸 LobbyLighting；`[Local] godot/assets/lobby-lighting.gdshader:15-40` 每像素读取 screen texture，并执行 8 次 `area()` 距离/平滑计算及多组颜色分类。
  - `[Local] godot/scenes/home/home_water.gd:9` 的主水面区域为 942×902，另有两个小灯区；`65,78-97` 却为主水面创建覆盖完整 942×1670 STAGE 的 `BackBufferCopy`。`WaterSurface` 在 `13-28` 又建立三个裁剪区，每区都有全 STAGE ColorRect 共享材质。
  - `[Local] godot/scenes/home/home_water.gdshader:37-87` 每像素先读屏幕；水区最多再读初始 water mask、位移后 water mask、dock、warm mask，即最多 5 次显式采样。随后有 6 次 reflection 循环、按行 0–39 个 glow 候选循环和 5 次 lamp 循环；39 是代码上界，不是每像素固定执行数。
  - `[Local] godot/scenes/home/home_water.gd:138-180,184-202` 每个共享时钟 tick 生成 39 个光斑、39 份颜色、53 行索引及两组浮点数组；现有测试也确认动态为 39、reduced 静态为 21，见 `godot/tests/home_water_test.gd:39-46`。
- **掉帧/卡顿/发热机理**：主要打满 GPU 填充率、纹理采样和 backbuffer 读写带宽，CPU 还承担光斑索引与 uniform 数据组织。不计天空、角色和站牌，仅 Backdrop、LobbyLighting、主水面三块就约为 `1 + 1 + 902/1670 ≈ 2.54` 次全屏等效颜色提交，另有两笔全屏级拷贝；这是代码结构下界，不是声称工具测得固定 overdraw 2.54x。2x 实际 backbuffer 会逐帧放大这些固定成本。
- **最简替代/删减方向**：先删除“为了水面位移而复制整个舞台”的依赖，改成静态水图加局部波纹/反光 sprite；若必须保留位移，只复制实际水域并使用局部 UV。LobbyLighting 改成预计算色调/遮罩层或直接烘焙进静态母版，避免每帧按屏幕像素重新分类。两项分开 A/B，不同时改。
- **一句话真机验证法**：保持时钟和分辨率不变，分别单独关闭 LobbyLighting、再单独关闭 WaterAndBridgeLamps 做 GPU 时间 A/B；哪一项关闭后 GPU 时间/功耗显著下降，就直接锁定对应 pass，而不是继续猜 shader 总数。

### P1-1 · 四个可见站牌使用静态外观却固定支付每像素 16 次纹理采样 — `[渲染过载]` `[过度复杂]`

- **代码证据**：`[Local] godot/scenes/home/home.gd:94-115` 为各站创建独立 ShaderMaterial，`home.tscn:13,20-24,37-43` 使用目录外的 `plaque-finish.gdshader`；bridge 隐藏，实际常显 signal/chart/packing/convoy 四块。`[Local] godot/assets/plaque-finish.gdshader:18-28` 每像素读取 original，并在四方向循环中分别采 rim/thin/face，共 13 次；`52-55` 再采 3 次 shadow，总计固定 16 次。`47-51` 的 sweep 只是额外分支，关闭 sweep 不会省掉这 16 次。按压链在 `home.gd:205-238`，推荐扫光由 `147-153` 更新；但只要首页其他内容触发整帧渲染，静态站牌也继续执行 fragment。
- **掉帧/卡顿/发热机理**：主要消耗 GPU 纹理带宽与采样器吞吐；四块面积虽小，16 次固定读取会随每次首页渲染重复支付。这里不是持续 shader 编译，也不是每次按压才发生。
- **最简替代/删减方向**：把 rim/bevel/face/shadow 烘焙进四张既有 PNG，运行时只保留普通 textured quad；amber/press 用简单 modulate 或极简单色混合，推荐扫光独立为小 overlay。优先保证原图与按压状态视觉回归，不继续增加采样方向。
- **一句话真机验证法**：加一个 QA 开关让四块站牌直接使用原始纹理而不改布局/动画，若同一首页 GPU 时间和功耗下降即证实采样成本，随后再比较烘焙图视觉差异。

### P1-2 · 天空和角色在稳定/不可见阶段仍重复构造绘制命令 — `[空转]` `[过度复杂]`

- **代码证据**：
  - `[Local] godot/scenes/home/home_sky.gd:90-120` 每轮遍历 29 个 core star 记录、sin 闪烁、横向复制与流星；`123-144` 再处理 11 个 upper star 和云层；`147-184` 每轮重新生成 cloud/meteor Dictionary 与数组。三层无条件 redraw 位于 `74-87`。
  - `[Local] godot/scenes/home/home_actors.gd:47-53` 每轮将已经到达 3.68 秒终态的 berth 继续 `seek(min(t,3.68), true)`，freight 也逐轮 seek；`56-80` 即使 ramp/light 当前不可见，仍重写 transform、visible 和 modulate。
  - `[Local] godot/scenes/home/home_skiff.gd:43-67` 则在不可见时提前返回，不能把 Skiff 错报成永久 uniform 更新；其开销只在航线可见窗口发生。
- **掉帧/卡顿/发热机理**：主要是 CPU/WASM 的重复几何构造、动画求值和绘制命令提交，随后增加天空 glow/cloud 等 draw call 与透明叠加。它不是 fullscreen noise shader 问题；强行只优化 shader 会漏掉实际 CPU 重建。
- **最简替代/删减方向**：缓存不变化的星形/路径几何，只更新位置与透明度；按可见区域剔除，不为每个子层每帧无条件 queue。berth 到终态后停止，ramp/light 仅在对应时间窗内写属性；云层和流星按低频频次求值。
- **一句话真机验证法**：保持其他层不变，分别跳过 Sky 三层的重复 queue 和 Actors 的终态 seek，若动画窗口外 CPU 时间下降且画面逐像素不变，即证实这些写入属于纯冗余。

### P1-3 · 路线图两个循环动画让整张自绘地图永久重绘 — `[空转]` `[渲染过载]` `[过度复杂]`

- **代码证据**：`[Local] godot/scenes/route/route_map.gd:207-232` 在 active 且非 reduced 时播放 `ambient_idle` 和 `focus_hint`；`[Local] godot/scenes/packing/packing_route_lighting.tres:3-28` 两者均 `loop_mode=1`，持续修改 `_berth_gain/_window_gain/_bank_phase/_focus_gain/_focus_sweep`。对应 setter 在 `route_map.gd:43-68` 全部调用 `queue_redraw()`。每轮从 `_draw_map_content()` 重画全屏底色、tile、路径、可见 badge 和 header，见 `359-374`；`station_route.gd:423-504,547-685` 还会重建曲线、虚线、轨道和渐变几何。`wechat_has_motion()` 在 `station_route.gd:756-757` 没把这两个循环列入 busy，因此无输入时通常按 ambient 30Hz，而非明确的动画预算。
- **掉帧/卡顿/发热机理**：CPU/WASM 每轮重算路径、文字测量与 PackedArray，GPU 重画整页 tile/线条/透明光效；滚动以外也持续发生。多个属性变化不应误算成同帧多次完整 GPU 提交，但至少会驱动该 CanvasItem 在动画帧整页重建绘制命令。
- **最简替代/删减方向**：静态 tile/路径与动态 badge/灯效拆层，静态几何和文字 metrics 按布局缓存；只在真实动画属性变化时重画动态小层。环境灯可降到 15Hz，focus hint 可在若干轮后停止，而不是两个永久循环绑定整页。
- **一句话真机验证法**：在路线图切换 reduced motion，若 `engineFps` 仍保持 ambient 档而整页绘制、CPU 和 GPU 时间大幅下降，即证明循环动画是重绘驱动；再单独拆出动态层验证同画质下的收益。

### P1-4 · 路线头栏每次重绘都同步查询微信胶囊并做 JSON 往返 — `[主线程阻塞]` `[过度防御]`

- **代码证据**：`[Local] godot/scenes/route/route_map.gd:497-504` 的 `_draw_header()` 每次都执行 `WechatPlatform.capsule(size)`，只为决定是否给标题加 4 单位偏移。微信替换实现 `[Local] godot/export/wechat/source/platform.gd:48-55` 调用 `window_data()`；`31-36` 执行 JS `getWindowInfoJson()` 后立即 `JSON.parse_string`。宿主 `[Local] godot/export/wechat-smoke/host/bridge.js:45-69,156` 每次重新调用 `wx.getWindowInfo`、可能读取胶囊并 stringify。触发链是循环动画 → 整页 redraw → header → JS/WASM/JSON，名义可随路线 ambient 达每秒 30 次。
- **掉帧/卡顿/发热机理**：打满主线程的同步宿主 API、字符串分配、JSON 解析和 JS↔WASM 边界，增加 JSC GC 与 GDScript 分配；这不是 GPU 问题，也不是仅在 resize 时发生。
- **最简替代/删减方向**：在 `fit()`、capsule 更新或 window resize 时缓存一次 `has_capsule`/标题偏移，绘制只读布尔值或 Rect2；窗口信息统一由一次订阅分发，禁止 draw 内查询宿主。
- **一句话真机验证法**：只在 `fit()` 缓存胶囊存在性并删除 draw 内查询，若路线画面不变而 JS 调用/GC 和整页 CPU 时间下降，即证实该防御性查询纯属热路径冗余。

### P1-5 · HomeJourney 在冷启动和返回时重复全量解析存档，保存后还会额外读回 — `[主线程阻塞]` `[过度防御]`

- **代码证据**：
  - `[Local] godot/app/boot.gd:1626-1649` 首页每帧最多推进一个站，但每站调用一次完整 `HomeJourney.scan_station()`；分帧只隔离站与站，不隔离单站内部。
  - `[Local] godot/app/home_journey.gd:102-201` 对有存档的站遍历全部关卡；chart/bridge/convoy/signal 最多 30 个，创建 attempt、比较 history，并反复调用 FileAccess/ConfigFile。新用户无存档时 `_has_save()` 可提前退出，因此问题随真实存档增长。
  - `[Local] godot/app/home_journey.gd:47-71` `record_play()` 先读当前 journey 字节，身份变化时写入、ConfigFile readback、再读字节；`boot.gd:1620-1623` 无论是否实际改变都设置 `_journey_dirty[station]=true`，之后 `1637-1649` 又允许整站重扫。
- **掉帧/卡顿/发热机理**：单站同步解析和对象分配集中在同一 WASM 主线程帧，造成首页出现、返回路线或保存后的长帧；`record_play()` 的 rename 还会进入宿主存档链。它是有界 I/O/CPU 峰值，不是永久发热源；FileAccess 读取与宿主真实落盘应分开测量。
- **最简替代/删减方向**：冷启动按“单关”而非“单站”让出帧；运行中用已验证的 attempt/save 成功事件增量更新 summary，不为未改变的播放记录标 dirty。保留坏档检测和外部字节变化保护，但取消同进程已知状态的重复 readback/全站扫描。
- **一句话真机验证法**：用隔离的 30 关存档在 `boot.gd:1647` 前后记录每站耗时并观察首页/返回长帧，若长帧随已存在关卡数增长且增量 summary 后消失即证实。

### P1-6 · 微信先报告首页 ready，再装载动效；首次水面/天空 shader 编译落在可见首页之后 — `[主线程阻塞]` `[过度复杂]`

- **代码证据**：`[Local] godot/export/wechat/prepare.mjs:166-168` 从微信 home 场景移除 motion 引用；`[Local] godot/app/boot.gd:1662-1666` 首页释放启动 plate 后才 deferred 加载。`_load_wechat_motion()` 在 `1798-1810` 先调用 `WechatPlatform.ready()`，随后逐依赖 load，最后 `1840-1847` 一次性实例化并 attach 全部动态节点。`[Local] godot/export/wechat/engine/web-gles3.cpp.patch:9-14` 又明确把真实 shader program 延迟到首次 bind 编译/链接。
- **掉帧/卡顿/发热机理**：首次动态首页出现时，多种材质首次进入渲染，可能集中支付 shader 编译/链接与首次纹理上传，表现为主线程长帧；这是冷启动/首次 attach 问题，程序缓存复用后不应继续归咎于编译。
- **最简替代/删减方向**：在 ready 前保留静态首页/加载封面，逐个预热本页实际使用的 shader，并等待首张完整动效帧 post-draw 后再揭示；不要恢复成一次性加载所有站点资源。
- **一句话真机验证法**：对齐 `home_motion_attached`、`engine_late_link_wait` 和首张完整首页帧，若首次 attach 后出现 ≥17ms link 等待而二次回首页没有，即证实首用编译卡顿。

### P2-1 · 公共自绘工具在每次 redraw 重复 shape 文字、创建 StyleBox 和九宫格数组 — `[过度复杂]`

- **代码证据**：`[Local] godot/shared/canvas_text.gd:29-46` 每次 `ink_bounds()` 都新建 TextLine、重新 add_string/shaping，并逐 glyph 调 render/size/offset；`49-62` 的 `draw()` 每次重新测量字符串和字体上下沿。`[Local] godot/shared/paper_dialog.gd:63-89` 每个 rounded 都 new StyleBoxFlat，textured_round 每次构造 28 个顶点并做角度计算；`47-60` 与 `nine_patch.gd:33-49` 每次构造数组并提交最多 9 个 texture rect。调用频率由调用方决定：设置按钮通过 `settings.gd:80-86,205-291` 让整张 card 重绘，guide 翻页在 `station_guide.gd:164-170,180-216` 重绘，首页按压在 `home.gd:205-238` 重绘；它们不是自行每帧运行。
- **掉帧/卡顿/发热机理**：主要是 CPU/WASM 临时对象、文字 shaping/metrics 和 draw command 构造；九宫格还增加 draw call。`font_render_glyph` 有引擎缓存可能性，本报告不把它等同于每次重新生成纹理，但外层 TextLine/遍历和测量确实重复。
- **最简替代/删减方向**：以 `(font, text, pixels)` 缓存 ink bounds/metrics，以布局参数缓存静态 StyleBox/几何；设置与指南把静态纸面、动态按压和文字分层。仓库已有可复用先例：`chart_art.gd:169-173` 和 `chart_album.gd:1122-1130` 已缓存 ink bounds，不需要再发明一套复杂文本系统。
- **一句话真机验证法**：只在公共入口加缓存命中计数并开启已有缓存式 QA 开关，若相同弹窗/翻页的绘制结果不变且 shaping 调用、CPU 时间显著减少即证实。

### P2-2 · 设置开关在点击帧同步保存并立即应用全场景偏好 — `[主线程阻塞]` `[过度防御]`

- **代码证据**：`[Local] godot/shared/preferences.gd:30-42` 每次 toggle 都重写整个三项 ConfigFile 并走 `WechatPlatform.rename()`；`[Local] godot/app/boot.gd:1520-1529` 随后立即 `_apply_preferences()`，其 `1483-1513` 遍历所有已存在板面/首页并同步应用。微信 rename 在 `[Local] godot/export/wechat/source/platform.gd:95-116` 读取并 Base64 跨桥，宿主 `[Local] godot/export/wechat/host/saves.js:54-68` 同步写 tmp 和 rename。频率是每次点击开关，不是每帧。
- **掉帧/卡顿/发热机理**：同步 WASM 文件操作、字符串转换、宿主文件 I/O 与全场景 setter 集中在点击帧，可能形成弹窗交互长帧；三项偏好数据很小，因此列为 P2，不夸大为持续发热主因。
- **最简替代/删减方向**：视觉状态先提交，非关键宿主落盘异步化；保留 tmp+rename、失败回滚和 reduced-motion 立即生效。避免重复向未变化节点写偏好。
- **一句话真机验证法**：用现有 `save_file_committed.durationMs` 对齐开关点击长帧，若异步落盘后长帧消失且失败/重试测试不变即证实，否则将设置保存从主因排除。

## 3. 本模块过度设计 / 可删减清单

### 首页及直接依赖 shader 逐项处置

| Shader | 实际覆盖与工作内容 | 降级 / 合并 / 删除建议 |
| --- | --- | --- |
| `home_water.gdshader` | `[Local] godot/scenes/home/home_water.gdshader:37-87`；主水域加两小灯，最多 5 次显式采样，6 次 reflection、0–39 glow、5 次 lamp；`home_water.gd:78-97` 另含全舞台拷贝。 | **最高优先重写**。静态水图 + 局部反光/波纹 sprite；至少移除全舞台 screen copy。收益高，视觉风险中高，需同帧母版验收。 |
| `lobby-lighting.gdshader` | `[Local] godot/assets/lobby-lighting.gdshader:15-40`；全幅 screen read、8 次 area 和颜色分类，配合 `boot.tscn:38-47` 全视口拷贝。 | **优先烘焙/替换**。静态色调遮罩或直接烘焙母版；只在确有动态遮挡需求时保留局部 pass。收益高，视觉风险中。 |
| `plaque-finish.gdshader` | `[Local] godot/assets/plaque-finish.gdshader:18-55`；四块常显站牌，每像素固定 16 次显式采样。 | **烘焙外观后删除运行时复杂 shader**；press/amber 用简单 tint，sweep 独立 overlay。收益中高，视觉风险中。 |
| `home_skiff.gdshader` | `[Local] godot/scenes/home/home_skiff.gdshader:35-102`；仅在船的可见窗口，cargo 分支含 16 段曲线距离循环、3 次 glow 和最多 2 次显式贴图采样；patch 非全屏。 | 船体用原 sprite，wake/缆线用少量预烘焙帧或 Line2D，**可删除自定义 shader**。绝对面积小，优先级低于水面/站牌；视觉风险中。 |
| `home_upper_windows.gdshader` | `[Local] godot/scenes/home/home_upper_windows.gdshader:26-55`；两个 33×47、124×47 设计区域，无纹理采样/TIME；chart 有 7 段线段、6 个星点距离和 exp。`home_motion.gd:61-66` 零强度会隐藏。 | 两束光可预烘焙为小纹理，仅调 alpha，**可删除 shader 并保留低频呼吸**。绝对 GPU 收益低，程序数/首用编译收益明确，风险低中。 |
| `home_water_lamps.gdshader` | `[Local] godot/scenes/home/home_water_lamps.gdshader:13-18`；76×60 小区域，1 次 screen sample、2 次 lens；`home_water.gd:66-71,78-97` 为它另建独立 BackBufferCopy，仅到站灯可见时启用。 | 用 additive sprite 或与既有水面站灯通道合并，**优先删除独立 BackBufferCopy，再删 shader**。收益中，视觉风险中。 |
| `home_actor_light.gdshader` | `[Local] godot/scenes/home/home_actor_light.gdshader:1-7`；小 sprite，只有 RGB×0.45 和 additive blend，无循环/显式采样。 | 用 CanvasItemMaterial/顶点色与既有纹理实现，**可删除**。收益低，风险低。 |
| `home_actor_shadow.gdshader` | `[Local] godot/scenes/home/home_actor_shadow.gdshader:1-6`；小 sprite，只有一次 mix 和 multiply blend，无循环/显式采样。 | 预乘阴影纹理或 CanvasItemMaterial 实现，**可删除**。收益低，风险低。 |
| `home_sky.gdshader` | `[Local] godot/scenes/home/home_sky.gdshader:16-33`；三块 SkyLayer 的 fragment 只有一次显式 opening mask 采样，无循环/TIME；真正重建成本在 `home_sky.gd:74-184`。 | **首轮保留**，先修 CPU 重绘；以后可用预制 alpha/裁剪资产替换 mask。不要把它误列为高负载全屏噪声。 |

### Loading 三个 shader 的边界

- `[Local] godot/scenes/loading/loading_progress.gdshader:19-56` 在 434×56 进度槽内执行多组 SDF 和一次 sin grain，无纹理采样；可在将来改成预烘焙槽体加简单填充，但只在加载页出现，优先级低。
- `[Local] godot/scenes/loading/loading_title.gdshader:3-13` 只做字形纵向颜色混合；`retry_disabled.gdshader:11-15` 只在 disabled face 上做一次显式纹理采样。两者不是首页常驻开销。
- `[Local] godot/app/boot.gd:1652-1655` 首页到来时移除并 queue_free Loading，因此三个 loading shader 不与首页动效永久共存。

### 非 shader 删减顺序

1. **先删全屏读取，再谈微优化**：水面和 LobbyLighting 的 BackBufferCopy 收益最高；风险是画面一致性，必须分单项验证。
2. **共享时钟改成可见窗口/变化驱动**：稳定 berth、零强度上窗、不可见 skiff 不写状态；环境层可分频。收益高，风险中，需覆盖暂停、恢复和 seek 确定性。
3. **路线静态层与动态层分离**：缓存 tile、路径、badge 数字测量，只重画当前 badge/灯效。收益高，风险中；同时删除 draw 内微信胶囊查询。
4. **HomeJourney 改增量 summary**：收益随存档量增长，风险中；必须保留坏档、外部修改和回滚语义。
5. **公共文本/StyleBox/几何按 key 缓存**：收益散布在所有弹窗和玩法页，风险低中；需要场景退出时释放缓存，不能新建全局无限 Map。
6. **reduced-motion 使用预合成静态首页**：当前 `[Local] godot/app/boot.gd:1662-1666,1798-1846` 即使 reduced 也会加载并实例化完整动效，`home_motion.gd:36-43` 只是随后停止处理。若美术提供静态成品，可省去整组动态纹理、shader 与节点初始化；风险是静态构图必须经母版验收。
7. **运行时生成的小纹理改资产**：`home_sky.gd:248-258` 每次新建动态场景都生成 64×64 glow，`home_actors.gd:18-33` 每次创建 GradientTexture2D。它们不是每帧开销，改成共享资产只减少回首页初始化抖动，收益低。

## 4. 已核查且可排除的正常项

- **首页 7 个 shader 没有 `TIME` 驱动，loading 3 个也没有**；持续运行来自 `home_motion._process` 和路线 AnimationPlayer，不应误报为 shader 内置时钟无法关闭。
- **未使用 SubViewport 做首页分层**：本范围未发现 SubViewport；明确的额外屏幕读取来自 `boot.tscn:38-47` 和 `home_water.gd:78-97` 的 BackBufferCopy。
- **切入关卡后首页不会继续后台跑**：微信路径 `[Local] godot/app/boot.gd:344-365` 在进站时调用 `_drop_wechat_home_motion()`；`1790-1795` 先 suspend、queue_free 并清空引用，`413-442,951-978` 又隐藏整个 Stage。原生路径通过 `1532-1537` 暂停 motion 并隐藏 Stage。
- **弹窗、后台和失焦会冻结首页共享时钟**：`boot.gd:1447-1454,1532-1537,1678-1709` 最终进入 `home_motion.suspend()`；`home_motion.gd:41-43` 直接关闭 `_process`。现有 `home_motion_test.gd:59-104` 也把这些冻结行为作为契约。
- **Skiff 不在不可见时持续写 shader**：`home_skiff.gd:52-54` 提前 return；上窗零强度隐藏见 `home_motion.gd:61-66`；独立到站灯由 `home_water.gd:180-181` 按强度隐藏。它们可有首用/可见窗口成本，但不是永久全屏开销。
- **首页动态场景没有重复叠加实例**：`_load_wechat_motion()` 在 `boot.gd:1798-1801` 已用 loading 标记和现有实例去重；离站释放后才会重建。Sky 的 layers/stars 也有 `home_sky.gd:51-59` 初始化保护，Water 有 `home_water.gd:62-71` 保护，不支持“每次 configure 都无限加节点”的泄漏结论。
- **Loading 与 Boot 的加载轮询会结束**：`boot.gd:256-277` 在 arrive 后 `set_process(false)`，Loading 在首页到来时释放；不存在 Boot 为资源状态永久每帧 poll 的路径。
- **Settings 与 StationGuide 没有 `_process` 自刷新**：设置重绘来自模式、按钮和偏好事件，指南翻页只在 `station_guide.gd:164-170` 触发。公共 PaperDialog/CanvasText 的成本要按这些实际调用频率计算，不能统一写成 60Hz。
- **公共静态资源有初始化复用**：`paper_dialog.gd:11-20` 的 enamel 只建一次，`nine_patch.gd:5-20` 的 chart margins 只读一次；`workshop_backdrop.gd:5-7`、`completion_action.gd:4-9` 都是轻量纯函数，没有隐藏 I/O 或纹理分配。
- **TouchTarget 没有轮询或定时器**：`touch_target.gd:16-29` 只在释放取消/越界时修正 pressed 并设置布局；不能把它列为持续发热来源。
- **PortraitLayout.fit 本身是纯数学**：`portrait_layout.gd:8-16` 无分配式资源加载；真正昂贵的是 `safe_area()`/胶囊在微信实现中的宿主查询，以及 `route_map.gd:501` 把查询放进 draw 热路径。
- **路线动画在 inactive/reduced 时会停止**：`route_map.gd:207-217` 明确 stop 并清零，所以路线也不会在弹窗或后台自行永久运行；问题在于正常可见时的整页重绘方式。
- **首页静态节点保留不等于泄漏**：Home、Settings 和存档 attempt 会留在 Boot 中复用，动态 HomeMotion 在微信进站时释放；本范围未发现随重复回首页无界增长的节点/ShaderMaterial 证据。内存 bytes 仍需真机采样，不能把“保留缓存”直接写成泄漏。
