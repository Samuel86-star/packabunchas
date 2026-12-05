# 微信装箱拖拽与缓存性能源码审计 · 2026-12-05 · 03

范围：`godot/scenes/packing/` 全部 GDScript、场景、动画和 shader，并顺调用链读取了 `boot.gd`、公共文字/平台函数及微信宿主。所有结论均以 `[Local]` 当前源码为据；未把代码注释中的旧耗时当作本次真机实测。

## 1. 核心结论摘要

拖拽头号 CPU 问题是**事件侧不按帧合并的规则计算与绘制侧重复计算叠加**：舱内关卡每个 drag 事件都会做合法性和跨舱边检测，下一次 `_draw()` 又重算候选、占用与全部拼块形状，随后重画整块自绘板面。松手还有一条独立的重负载链：每次成功 move 都重读整档、给所有已有关卡计算快照、重验当前关完整历史、写盘并全字节 readback，足以把“拖拽跟手差”和“松手卡顿”连成同一交互问题。静止阶段最具体的额外工作是每 200ms 触发一次的下一关贴图预热，它在主线程同步 `load()` 解码；普通 ambient 在微信上反而已经暂停，不能误报为常驻灯效。`packing_draw_cache` 不是逐像素重建的全屏 RT：它按格位/状态失效，稳定时省绘制，但每个缓存对象有原始与 resolve 两个 SubViewport，跨格时增加离屏与 FBO 工作，必须用最朴素直绘做同路径 A/B，不能凭结构直接判死刑。提示求解、提示文案逐字测量和首次 grand 起飞的中途读图都是点击/演出型主线程峰值，不是永久发热来源；修复顺序应是先合并拖拽规则、削减保存重验、停止后台预热，再决定缓存层去留。

### 审计边界

- 未执行 iPhone 真机 GPU/功耗复测；下文给出静态调用次数、算法路径和可证伪开关，不把理论复杂度写成实测毫秒。
- 设备 DPR 为 3，但 `[Local] godot/export/wechat-smoke/host/startup-screen.js:24-27` 把实际 canvas 封顶为 2x。离屏尺寸在 `draw_to()` 中按目标物理变换计算，不能统一冒称 3x 或全屏。
- 拖拽事件由微信派发频率驱动；源码没有在 `_pointer_move()` 前做 60Hz/帧合并。`queue_redraw()` 在该源码中只是请求，不等同于“每个事件立即执行一次 GPU draw”；事件侧规则计算无论绘制是否合并都会先执行。

## 2. 问题清单

### P0-1 · 手指每移动一次就先算规则，随后整板绘制又算一遍 — `[过度复杂]` `[主线程阻塞]` `[渲染过载]`

- **代码证据**：完整调用链如下。
  1. `[Local] godot/scenes/packing/packing_board.gd:1602-1631`：`InputEventScreenDrag` 在单触控时直接 `_pointer_move(event.position)`；鼠标移动在拖拽/转舱/翻页时也直接调用，仅排除 emulation 重复事件。
  2. `packing_board.gd:1706-1731`：每次更新 `_cursor`，越过阈值只负责一次 telemetry，随后无条件 `_set_drag_edges()` 和 `queue_redraw()`；没有保存“本帧只处理最新点”的合并层。
  3. `1537-1546`：舱内关卡在 `_set_drag_edges()` 中调用 `_drop_preview()`，再对活动舱执行 `_crossing_edges()`。`1807-1813` 的 `_drop_preview()` 调 `attempt.blocked_cells()`；`1520-1534` 的跨舱检测对每个 shape cell、每个 bay 做 Array membership。
  4. 下一次 `[Local] godot/scenes/packing/packing_board.gd:1816-1879` 的 `_draw()` 又调用 `_drop_preview()`；无效预览时在 `1838-1840` 再算一次 `blocked_cells()`，窄 note 分支 `2320-2322` 还可能再次调用 `_drop_preview()`。随后仍绘制 HANGAR、goal、船体、grid、所有可见伙伴、note、tools 和反馈，而不是只画 1px 移动影响的小层。
  5. `[Local] godot/scenes/packing/packing_attempt.gd:408-419` 的 `shape()` 每次都重新旋转、归一化并分配新 Array；`485-497` 的 `blocked_cells()` 为所有其他已放置拼块重新构造 occupied Array，再对当前拼块逐格做 `point not in _cells` 和 `point in occupied`。`piece_bounds()` / `_piece_extent()` 在 `packing_board.gd:669-733` 又会重复进入 `shape()`。
- **掉帧/卡顿/发热机理**：主要打满 CPU/WASM 和临时 Array 分配；120Hz 输入时，事件侧可随事件达到每秒 120 组规则计算，渲染帧还会继续重复。整板绘制增加 GDScript 命令构造、文字测量和 GPU 提交。格子数量少只降低单次成本，不会消除高频重复次数。
- **最简替代/删减方向**：事件只保存最新坐标，每个渲染帧计算一次 candidate；缓存 `(piece, rotation)` shape，并让 preview、blocked、crossing、绘制共享同一次占用结果。占用检测改 Dictionary/bitmask；提示求解器已有 bitmask 先例，见 `packing_hint_solver.gd:144-171`，无需再发明复杂系统。静态船体/HUD 与拖拽层分开，避免每次移动重建全板命令。
- **一句话真机验证法**：加一个“每帧仅处理最新点并共享 candidate/occupied”的 QA 开关，对同一段拖拽记录比较规则调用数、最大帧间隔和结果；若调用数从事件级降到帧级且落点逐帧一致，即证实主因。

### P0-2 · 每次落子都重读、全档快照、历史重验、写入并 readback — `[过度防御]` `[主线程阻塞]`

- **代码证据**：`[Local] godot/scenes/packing/packing_board.gd:1734-1761` 松手进入 `_release_drag()`，`1787-1804` 调 `_commit()`；`1383-1405` 调 `attempt.move()`。`[Local] godot/scenes/packing/packing_attempt.gd:511-529` 的每次成功 move 都同步 `_save()`：
  - `_read_save()` 在 `266-286` 明确每次读取当前完整字节，字节相同才复用 parse；
  - `_valid_file()` 在 `289-309` 遍历所有已有关卡并逐 section `_snapshot()`，当前关变化时经 `_restore()` 重验；`_restore()` 在 `332-405` 遍历完整 history 和 transition；
  - 自己上次保存后会在 `678-680` 主动失效 `_disk_file/_validated_file`，所以下一次 move 的自身新字节又触发 parse/validation；
  - `641-718` 还计算签名/快照、序列化完整 history、写 tmp、rename，`702-709` 再生成 expected bytes 并读取整档逐字节确认。
  - `_cancel_drag()` 到 `packing_board.gd:1408-1416` 才发交互结束 telemetry，因此现有拖拽统计包含释放和保存工作。
- **掉帧/卡顿/发热机理**：这是松手帧上的同步 WASM 文件读取、SHA-256 文本快照、ConfigFile parse、历史状态机验证、序列化及宿主写盘组合；历史最多 100 条（`packing_attempt.gd:9,500-508`），长局成本随历史与关卡存档增长。它不是每个 1px move 都写盘，而是每次成功提交/撤销/提示记账时发生。
- **最简替代/删减方向**：冷启动时完整验证，运行中维护当前进程的已知字节代际和当前 section revision；自己刚写入的合法状态不应在下一次操作重新验证所有邻关和全部历史。保留坏档原字节、外部修改检测、tmp+rename、写失败/重试；需要 readback 时也应对齐一次明确写确认，而不是多层重复证明同一不变量。
- **一句话真机验证法**：QA 中只跳过“邻关与完整历史的重复重验”但保留真实写盘/readback，若相同落子长帧大幅下降且存档字节完全一致，即证明防御校验而非必要 I/O 是主成本。

### P0-3 · 静止时下一关预热每 200ms 同步解码一张贴图，门控仍把它当非运动 — `[空转]` `[主线程阻塞]` `[过度防御]`

- **代码证据**：`[Local] godot/scenes/packing/packing_board.gd:234-236` 创建 `wait_time=0.2` 的 Timer；`544-556` 在 active 且未 warm_done 时启动。`2903-2922` 每次 timeout 初始化或执行 `Art.step_wechat_fabric_warm(1)`；`[Local] godot/scenes/packing/packing_board_art.gd:99-120` 每次都同步 `load()` 一张图并创建四个 AtlasTexture。`packing_board.gd:2904-2906` 注释记录单次 decode 在旧实测中为 40–55ms，本报告只把它视为作者留下的风险证据，不当作本次复测。`wechat_has_motion()` 在 `2874-2877` 不包含预热 Timer/解码，因此预热期间并没有主动申请活跃帧率。
- **掉帧/卡顿/发热机理**：Timer 唤醒与同步纹理 decode/upload 都在主线程，静止时形成周期性长帧和发热；预热队列会结束，不能说是永久动画。若 `_wechat_can_warm_next()` 因 full、hint、触摸等条件持续为 false，`2894-2908` 只 return 而不停止 Timer，5Hz 空唤醒还可继续。
- **最简替代/删减方向**：优先删除“静止后台解码”策略，把下一关所需 atlas 放到已有转场/封面后加载；若必须预热，至少在不具备条件时停 Timer、在输入/状态变化时再启动，并把多方向散图合并为少量已审核 atlas，减少 decode 次数。
- **一句话真机验证法**：只禁用 `set_active()` 中的预热 Timer 启动，若静置周期长帧/功耗消失而下一关点击耗时上升，即证实收益只是把工作推迟，需再用转场掩盖而不是继续后台烧帧。

### P1-1 · 每个 DrawCache 实际有两个 SubViewport；跨格失效时要原图与 resolve 各更新一次 — `[渲染过载]` `[过度复杂]`

- **代码证据**：`[Local] godot/scenes/packing/packing_draw_cache.gd:37-76` 创建原始 SubViewport 和 `_resolved` SubViewport，key 改变时两者都设 `UPDATE_ONCE`；`packing_cache_resolve.gdshader:4-7` 在 dirty resolve 时每像素做一次纹理采样和 alpha 除法。调用点是 `packing_board.gd:2179-2184` 的最多两个 turn dial，以及 `2425-2431` 的 grid。grid state 为 `[_drag, candidate, held_cabin]`，candidate 是取整格位，不是 `_cursor` 浮点坐标；所以同格内 1px 移动不重建 RT，跨格/转向/锁定/布局变化才失效。另有单个固定格 stamp，见 `2925-2952`。
- **掉帧/卡顿/发热机理**：dirty 更新包含离屏绘制、resolve、RT 切换和采样；静态命中时则把重复 grid/dial 图元缩成一次 textured draw。最多同时存在 grid 2 + turn 4 + cell stamp 1 = 7 个 SubViewport，但它们按局部物理 bounds 分配，不是 7 张全屏 RT，也没有证据表明每帧全部重建。
- **最简替代/删减方向**：**暂判“可切换优化”，不是直接移除**。先用现有 `_paint_grid_to()` 直绘路径与双 RT 做 A/B；直绘更快才删除整套 DrawCache。双 RT 的 resolve 是为 premultiplied/straight alpha 正确性写的，不能只为少一 pass 就单独删掉 shader；cell stamp 仅 resize 更新，应与 DrawCache 分开评估。
- **一句话真机验证法**：QA 强制 grid/turn 走 `_paint_grid_to()` / `_paint_turn_dial_to()` 直绘，在相同格位来回拖拽；若直绘的帧时间、GPU 时间和内存同时更低，才有证据移除双 SubViewport。

### P1-2 · 提示搜索是主线程同步递归，54ms 只是预算常量而非严格耗时上限 — `[主线程阻塞]` `[过度复杂]`

- **代码证据**：`[Local] godot/scenes/packing/packing_board.gd:1248-1275` 点击提示进入 `attempt.request_gesture()`；`[Local] godot/scenes/packing/packing_attempt.gd:1005-1031` 先 `_gesture_owner_ok()` 再 `gesture_preflight()`，`850-869` 直接 `HintSolver.solve()`，没有 await/worker/yield。`[Local] godot/scenes/packing/packing_hint_solver.gd:5-9` 定义 36ms 搜索、8ms repair、54ms 总预算和 5000 nodes；`273-320` 是同步递归。作者 witness 命中可在 `49-57` 快速返回，偏离路径才进入搜索。`45-63` 先跑 author anchors 再设置搜索 deadline，`144-184` 的 placements 预处理内部也没有预算检查，因此不能声称所有输入硬性不超过 54ms。
- **掉帧/卡顿/发热机理**：主线程 WASM 搜索、状态 Dictionary/Array 复制和验证可制造明显点击长帧；60Hz 下 54ms 已约 3.24 帧，120Hz 下约 6.48 帧。点击前的 `_gesture_owner_ok()` 还会进入 P0-2 的文件验证；首次展示又在 `packing_board.gd:1076-1084` 进入 `gesture_mark_presented()`，其 `packing_attempt.gd:1159-1171` 可能再同步保存。
- **最简替代/删减方向**：保留作者 witness 快路径；把搜索改成可暂停的显式栈，每片只跑 1–2ms 后让出帧，并缓存当前代际结果。不要为隐藏搜索再新增永久后台求解/发热。
- **一句话真机验证法**：记录 `solve()` 实际耗时、nodes、stage，分别点击“命中作者路径”和“故意偏离后的提示”；若后者长帧与搜索耗时重合，且分片后长帧消失即证实。

### P1-3 · 提示文案在拖拽 redraw 中逐字符重复测量，形成字符串与 shaping 热路径 — `[主线程阻塞]` `[过度复杂]`

- **代码证据**：`[Local] godot/scenes/packing/packing_board.gd:2606-2631` 在 hint 可见时进入 `_paint_hint_note()`；`2713-2724` 每次绘制都重新 `_hint_note_layout()`。`2657-2678` 会尝试多个字号，必要时逐字缩短；`2681-2710` 的 `_measure_hint_rows()` 对每个字符构造越来越长的 `next` 并调用 `FONT.get_string_size()`，随后每行再调用 `CanvasText.ink_bounds()`。公共 `[Local] godot/shared/canvas_text.gd:29-46` 每次 ink_bounds 都新建 TextLine、重新 shaping 并遍历 glyph。普通 `_text()` 也在 `packing_board.gd:2857-2866` 每次重新测量。
- **掉帧/卡顿/发热机理**：长文案在拖拽/动画 redraw 中反复产生字符串、TextLine 和字体测量，属于 CPU/WASM 分配与排版开销；静态提示且不 redraw 时不发生，不能称为永久排版循环。
- **最简替代/删减方向**：按 `(message, content, unit, pixels)` 缓存完整布局，只有文案或布局变化才重算；正常文案只测一次，异常缩短路径保留为冷路径。仓库已有缓存先例，见 `chart_art.gd:169-173`，无需新增文字引擎。
- **一句话真机验证法**：打开最长提示后拖同一拼块，只切换布局缓存开关；若 shaping/字符串分配和拖拽 CPU 下降且截图完全一致即证实。

### P1-4 · 首次 grand 起飞播到中途才同步加载全屏天空图 — `[主线程阻塞]` `[渲染过载]`

- **代码证据**：`[Local] godot/scenes/packing/packing_takeoff_art.gd:130-135` 在 `SKY==null` 时直接 `load("sky_breakout.png")`；调用来自 `packing_board.gd:1913-1925`，只有 grand 且超过 `EXIT_AT` 后进入。Boot 的装箱预读清单 `[Local] godot/app/boot.gd:1890-1919` 包含 hangar、船体、steam、远近船等，但没有这张 SKY；`takeoff_art` 中它也是运行时变量而非 preload。起飞每帧由 `takeoff_time` setter 在 `packing_board.gd:134-138` 触发整板重绘，场景动画长度见 `packing_board.tscn:65-94`。
- **掉帧/卡顿/发热机理**：首次 grand 在演出中段同步 decode/upload 全屏纹理，造成主线程和 GPU 上传峰值；随后 `paint_vapor()` 最多 24 个 steam 位置（`takeoff_art.gd:101-127`）、exhaust 多组 plume/sparks（`179-226`）、breakout 11 个 dust（`138-162`）增加透明 overdraw。第二次 grand 可复用非空 SKY，不能与首次混测。
- **最简替代/删减方向**：把 SKY 纳入现有关卡预读/起飞前准备，在演出开始前完成；保留有限时长的 sprite 动效，不为这些简单粒子再引入 SubViewport。门板等静态装饰可复用烘焙图，减少每帧 StyleBox 创建。
- **一句话真机验证法**：比较同一 grand 首次与二次起飞在 `EXIT_AT` 附近的最大帧间隔和纹理解码日志；若只有首次长帧且预读后消失即证实。

### P2-1 · 路线批处理降低 draw call，但每次滚动/庆祝 redraw 仍重建大量几何 — `[过度复杂]`

- **代码证据**：`[Local] godot/scenes/packing/packing_route.gd:661-707` 每次路线绘制重建 rail/additive batch；`836-897` 的烟花逐粒子构造多边形。`[Local] godot/scenes/packing/packing_route_batch.gd:42-98` 每次 stroke 都建立多组 PackedArray、逐点计算 normal/bisector 并生成索引，`114-152` 的 polygon/disc/ring 也重新 triangulate/细分。微信普通 rail 已在 `packing_route.gd:630-638,968-987` 走预栅格 sprite quad，并非每条 rail 都跑自研 tessellation。
- **掉帧/卡顿/发热机理**：主要是滚动、入场、返回庆祝时的 CPU/WASM 几何分配与构造；`paint()` 在 `packing_route_batch.gd:101-111` 合并提交有正向省 draw call 作用。微信静态路线通过 `packing_route.gd:180-194,222-229` 禁用 `_process` 和 ambient/focus，因此这不是无输入时的永久绘制。
- **最简替代/删减方向**：保留一次 triangle-array 提交，缓存固定 tile/rail 的几何，仅滚动变换和动态庆祝部分更新；不要退回大量逐线 draw，也不要再叠离屏 RT。
- **一句话真机验证法**：同一滚动/返回动画分别运行当前批处理与固定几何缓存，若视觉一致且 CPU 分配/帧时间下降即证明可保留合批同时删除重建。

### P2-2 · 已领取提示的 replay 灯会在静置时持续呼吸重绘 — `[空转]`

- **代码证据**：`[Local] godot/scenes/packing/packing_board.gd:1011-1015` 在非 reduced、replay 且灯可见时开启 `_process`；`1039-1047` 每帧 queue 灯层，`1018-1026` 使用真实时间计算 sin tint。`wechat_has_motion()` 在 `2874-2877` 没把这个 breathing 状态列为 busy，所以宿主通常仍按静止 8Hz 回调，而不是 60Hz。`packing_gesture_paint.gd:100-108` 的真正手势演示则在 1.1/1.8 秒后停止并隐藏，不会永久循环。
- **掉帧/卡顿/发热机理**：replay 提示留下时持续产生小额 CPU 与灯层绘制；它是低频常驻开销，不是拖拽大额长帧主因。
- **最简替代/删减方向**：播放有限次数后停在稳定亮度，或只在计算值超过可见阈值变化时 redraw；reduced 已有静态路径，可复用。
- **一句话真机验证法**：停留在 replay 提示并切换 reduced motion，若灯层 redraw/CPU 消失而其余画面不变即证实该项，但其收益不得与 P0 项混报。

## 3. 本模块过度设计 / 可删减清单

1. **拖拽规则合并与 shape/occupancy 缓存：优先做，不需任何新渲染层。** 收益最高、风险中；必须对照相同输入的 candidate、冲突格、跨舱边和最终存档。
2. **保存验证前移到加载/外部变化点：优先删减重复验证，不删原子写与失败保护。** 收益随历史和存档量增长，风险中高；旧档、坏档、写入失败与重试回归不可省。
3. **移除或严格限制静止预热 Timer：优先处理周期性发热。** 收益是静止长帧与 5Hz 空唤醒，代价是下一关首次加载更明显；用已有转场承担，不新增后台工作。
4. **`packing_draw_cache`：暂留为 QA 可切换层，直绘胜则整套移除。** 依据是它按格位失效且稳定时有命中收益，但双 SubViewport 在 dirty 时有真实额外 pass。风险中；不能仅凭“有 SubViewport”定罪，也不能删除 resolve 后接受错误透明边。
5. **`_wechat_cell_stamp`：保留。** `packing_board.gd:2932-2952` 只在 cell 尺寸/unit 改变时更新一张小纹理，替代固定格反复 StyleBox/铆钉绘制；与拖拽双 RT 不是同一成本模型。
6. **预烘焙 partner atlas：保留，删的是其后台调度而非缓存本身。** `packing_board_art.gd:325-343` 命中后每拼块主要是 fabric+face 两次 textured draw；`_fabric_texture()` 的逐像素扫描/距离场生成（`400-480`）只在没有 fabrics 的 fallback 路径进入，不能误报为微信拖拽每帧生成 Image。
7. **提示求解器：保留规则正确性，改分片执行。** 不再增加“预求解所有页面”的防御层；优先作者 witness 和当前代际缓存。
8. **提示布局与公共文字 metrics：增加有界、场景拥有的缓存。** 风险低中；退出时随场景释放，避免全局无限 key。
9. **`packing_route_batch`：保留合批，缓存固定几何。** 它仍是减少 draw call 的有效工具；要删的是每次 redraw 的重建，不是 triangle-array 本身。
10. **起飞动效：保留短动画，提前读 SKY，静态门板/装饰优先烘焙。** 不再为蒸汽、火花或门板新增 SubViewport；有限 Tween/AnimationPlayer 已足够。
11. **不要再新增“整板 SubViewport 缓存”来掩盖拖拽重算。** 先共享规则结果并拆静态/动态绘制；否则只会复制 P1-1 的 RT 复杂度。

## 4. 已核查且可排除的正常项

- **DrawCache 不因浮点 1px 移动自动失效**：`packing_board.gd:2427-2429` 的 key 使用取整 candidate；只有格位、拖拽对象、锁定、布局等 key 变化才更新。真正未合并的是事件侧规则计算。
- **resolve shader 不是每帧全屏采样**：`packing_draw_cache.gd:67-76` 只在 key 改变时让 resolved `UPDATE_ONCE`；稳定时主画面只绘制其纹理。其开销应记到 dirty 帧，不应写成永久全屏 pass。
- **微信普通装箱 ambient 已暂停**：`packing_board.gd:910-920` 在 WeChat 走 pause，而不是播放 `ambient_idle`；路线也在 `packing_route.gd:186,222-229` 禁用 process/ambient/focus。静止发热优先查 P0-3 与宿主基础 idle，不是这两组灯效。
- **普通静止板面没有主动要求 60Hz**：`wechat_has_motion()` 在 `packing_board.gd:2874-2877` 只覆盖真实拖拽、转舱、起飞、反馈、翻页和手势；宿主静止 8Hz 的基础空调度属于宿主层，不是装箱额外活跃请求。
- **手势演示会停止**：`packing_gesture_paint.gd:100-108` 到 duration 后 set_process(false)、hide 并发 finished；`stop()` 在 `78-83` 清 spec。只有 replay 灯的有限亮度呼吸被单列为 P2。
- **提示求解不在每个 drag event 上运行**：调用来自明确提示 request/confirm/claim；`attempt.move()` 的 `_gesture_update_completion()` 在 `packing_attempt.gd:1186-1195` 只更新授权状态，不调用 `HintSolver`。
- **微信预热命中后不会每帧生成布料 Image**：`packing_board_art.gd:330-343` 有 fabrics 时直接用 atlas；逐像素 `_fabric_texture()` 在 `344-354,400-480` 属于无 fabrics 的 fallback。Boot 在显示前分片预热，见 `boot.gd:1148-1180`。
- **缓存有清理和上限**：`packing_board.gd:544-560` 在 inactive 时 release grid/turn caches；`packing_draw_cache.gd:18-30` 禁用更新、断 signal 并 queue_free。固定格/RT 都是 Board 子节点，随 Board 释放；`Art._geometry` 在 `packing_board_art.gd:608-611` 限 64 项。
- **布料缓存不是无限跨关叠加**：下一关 idle warm 有 12MiB 额外预算，见 `packing_board.gd:127,2915`；返回路线时 `park_wechat_fabric()` 限 4MiB，见 `packing_board_art.gd:129-144` 与 `boot.gd:1280-1282`；离站 `release_wechat_fabric_cache()` 清空，见 `boot.gd:1867-1883`。自动续关在切换后还会用默认 `keep_current=false`  prune，见 `boot.gd:1177-1180`。
- **起飞和反馈不是永久动画**：`packing_board.gd:647-653` cancel 会停止 motion/audio，`293-316` 完成后进入 handoff；场景中的起飞动画均非 loop，见 `packing_board.tscn:65-94`。其开销应计入有限演出窗口。
- **多触控和模拟鼠标没有双路重复拖拽**：`packing_board.gd:1591-1599` 多触控取消当前手势，`1619-1631` 只处理单触控 drag 并排除 emulated mouse；不存在同一点同时走 touch+emulated mouse 两套规则计算的证据。
- **路线批处理并非纯负优化**：`packing_route_batch.gd:101-111` 最终一次 `canvas_item_add_triangle_array`，普通微信 rail 还使用预栅格 sprite。问题是动态 redraw 时重建几何，不是“自研合批必然比引擎慢”。
- **未发现随切关永久累积的 SubViewport/Tween 证据**：RT 由 Board 子节点持有，Tween 在 fit/cancel/begin 中 kill，布料和几何有界或离站清空。内存 bytes 仍需真机记录，但“切关必然泄漏”没有源码支撑。
