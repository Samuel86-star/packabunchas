# Godot 壳层、公共层与航线的架构和性能审查

审查日期为 2026-11-28。本文记录审查当日工作区与隔离修复副本的结果。文中 Diff 为建议改动，源文件行号对应审查时的工作区。

## 1. 架构与性能体检总评

**最优先修的是老玩家回大厅时的船舱存档扫描。** 用 Godot 4.7.2 无头运行，60 关有效记录会让一次主线程扫描耗时 **526–531 ms**。在临时副本中保留规则资源引用，并把航线贴图从规则目录拆出后，同一批记录降到 **7.7–8.2 ms**，两边均识别出 60 关通关、零损坏。这项改动有明确收益，也能保留现有坏档校验。[三轮计时记录](#scan-timings)

审查基线为 `d7a53219` 加当前未提交工作区，范围是 `godot/app/`、`godot/shared/`、`godot/scenes/route/`。仅沿直接调用核对了玩法、宿主适配和测试。按仓库说明，当前属研发切片、移动真机验证待完成阶段。本次在隔离目录做故障注入和修复对照，未改项目源码或玩家存档。[项目阶段说明（审查时 L7）](../../Readme.md)

| 维度 | 评级 | 一句话结论 |
|---|---|---|
| 架构边界 | 🟡 黄 | 玩法能够无头测试；主要耦合集中在 `Boot` 和 `HomeJourney`，壳层直接读取各站私有恢复状态，且不同站已出现收据处理分歧。 |
| 状态安全 | 🟡 黄 | 常规连点、返回和弹窗已有保护，但复现了回执写盘失败仍通知成功、取消手势仍进关，以及微信释放大厅动效后暂停失效。 |
| CPU 帧时间 | 🔴 红 | 老档扫描出现半秒级同步阻塞。首次进船舱和星图盘面的主线程入口也都超过 160 ms。 |
| GPU 渲染 | 🟡 黄 | 大厅有显式整视口复制和连续读屏合成。航线局部动效会触发整张地图重绘。GPU 毫秒数、合批效果和热降频仍需真机采集。 |
| 内存与加载 | 🟡 黄 | 原生端依次访问五站后，回到大厅仍持有五个隐藏棋盘。热重进很快，但低内存设备上的峰值与回收余量未知。 |

**Top 3，按线上风险 × 修复性价比排序**

1. **拆开船舱规则和地图贴图，并在一次扫描内持有规则资源。** 有存档的回访玩家会经过，收益已经用同档 A/B 验证。
2. **修复微信船舱重进时的空棋盘访问。** 一行保护即可恢复正确进度。当前 P01 已通关，重进却显示 P01 为当前关。
3. **在当前站航线内预取首盘场景和动态贴图。** 本机首次进入船舱／星图的同步入口为 163／161 ms。预取场景及首盘素材后，点击时剩余工作降到 8／14 ms。[冷进、热进与预取记录](#entry-timings)

## 2. 分级问题清单

### P0 · 上线前必改

**[P0][CPU／存档恢复][Confirmed] 船舱续玩扫描反复加载目录，并为读取规则加载十张地图贴图**

- **位置**　`HomeJourney.scan_station()` 从临时 `JSON` 取 `.data`，随后每个已有记录都构造 `PackingAttempt`，其构造器再次 `load()` 同一路径。`Boot` 只在站与站之间让出一帧，单站扫描完整占用当前帧。[home_journey.gd:114](../../godot/app/home_journey.gd#L114) · [packing_attempt.gd:25](../../godot/scenes/packing/packing_attempt.gd#L25) · [boot.gd:1253](../../godot/app/boot.gd#L1253)
- **根因与触发**　原生资源生成器把关卡规则和十张 `Texture2D` 写进同一个 `catalog.tres`。老玩家冷启，或在船舱有有效编辑后返回大厅，均可进入这条路径。只保留 `.data` 也丢掉了外层 `JSON` 的强引用。[sync_assets.mjs:261](../../godot/tools/sync_assets.mjs#L261) · [boot.gd:1264](../../godot/app/boot.gd#L1264)
- **预期影响**　下表是桌面无头、每组 3 次的中位数。夹具由校验通过的通关记录组成，撤销历史为空。长历史仍需单测性能。

| 船舱记录数 | 当前代码 | 仅在扫描期间持有 `JSON` | 同时拆出地图贴图 |
|---:|---:|---:|---:|
| 1 | 113.9 ms | 107.8 ms | 7.4 ms |
| 10 | 178.3 ms | 107.2 ms | 7.5 ms |
| 60 | 527.1 ms | 108.7 ms | 8.1 ms |

- **最小修复**　保留下面的局部引用，并将微信导出已有的 `catalog.tres`／`map.tres` 拆分前移至共享资源生成器。航线读取器已经优先查找 `map.tres`。生成清单与导出脚本一并对齐，避免导出时二次拆分。[现成拆分逻辑](../../godot/export/wechat/prepare.mjs#L87) · [航线读取入口](../../godot/scenes/packing/packing_route.gd#L87)

```diff
- var catalog: Dictionary = load("res://assets/packing-route/catalog.tres").data
+ var rules := load("res://assets/packing-route/catalog.tres") as JSON
+ var catalog: Dictionary = rules.data
```

- **验证方式**　用 0／1／10／60 关、长撤销历史、一个损坏的相邻关卡分别执行冷启和返厅。逐项比较 `active`、`pending`、`next`、`cleared_count`、`damaged` 及原档字节，并记录扫描所在帧的耗时。

### P1 · 本迭代高收益修复

**[P1][路由状态][Confirmed] 微信船舱重进时访问已释放的棋盘，阻断航线进度回填**

- **位置**　`_open_packing()` 先读出持久化进度，再调用 `_update_packing_progress()`；后者直接读取 `_packing_board.visible`。微信返航和离站都会释放棋盘，`_packing_attempt` 仍保留。[boot.gd:774](../../godot/app/boot.gd#L774) · [boot.gd:932](../../godot/app/boot.gd#L932) · [boot.gd:951](../../godot/app/boot.gd#L951)
- **根因与触发**　通关 P01 → 返回航线 → 大厅 → 再进船舱。上次尝试的 `cleared` 为真，新棋盘尚未创建，因此命中空引用。
- **预期影响**　使用项目微信平台适配器在无头环境走完整路径，得到 `Invalid access ... 'visible' ... 'Nil'`。磁盘已通关 `[1]`，地图却显示当前关 `1`。这是脚本异常和可见进度错误，未观察到进程退出或坏档。[故障注入记录](#state-probes)
- **最小修复**　复用壳层已有的空值安全判断。

```diff
- if _packing_board.visible and _packing_attempt.is_full() and _packing_return == PackingReturn.NONE:
+ if _board_visible(_packing_board) and _packing_attempt.is_full() and _packing_return == PackingReturn.NONE:
```

- **验证方式**　同一路径在临时修复副本中恢复为 `cleared=[1], current=2`。应纳入回归，再在实体微信验证首次通关、已通关重玩和连续两次进出。[修复对照](#state-probes)

**[P1][加载／主线程][Confirmed] 首次进盘同步加载场景和动态贴图，只预取 `.tscn` 仍会卡住点击帧**

- **位置**　船舱在 `_show_packing_board()` 同步加载并实例化，棋盘的成员初始化又同步加载机库、船壳等贴图。星图在 `_open_chart_board()` 挂节点后，`_ready()` 和 `begin()` 继续读取桌面、底板和题图。[boot.gd:858](../../godot/app/boot.gd#L858) · [packing_board.gd:12](../../godot/scenes/packing/packing_board.gd#L12) · [chart_board.gd:97](../../godot/scenes/star-chart-puzzle/chart_board.gd#L97) · [chart_art.gd:80](../../godot/scenes/star-chart-puzzle/chart_art.gd#L80)
- **根因与触发**　冷进程首次点关牌时，动态路径指向的资源仍由点击回调加载。热重进复用现存棋盘，会掩盖问题。
- **预期影响**　桌面无头单次对照，船舱／星图首次入盘为 **163／161 ms**；只预取场景仍为 **108／117 ms**；同时预取首盘素材后为 **8／14 ms**。资源准备本身仍用了约 155／125 ms，收益来自把准备工作移出点击帧。[预取对照记录](#entry-timings)
- **最小修复**　在目标航线打开后，只预取该站当前可进的首盘。复用 Boot 现有线程加载轮询，完成的资源由当前航线临时持有。玩家提前点击时记录一次待进入请求，等资源就绪、页面仍有效且在前台时消费；退出航线即撤销待进入请求。核心改动如下。[已有轮询实现](../../godot/app/boot.gd#L180)

```gdscript
# 航线打开时发起，paths 含当前棋盘场景和它动态读取的首盘图片。
for path in paths:
    ResourceLoader.load_threaded_request(path)

# 在已有轮询中，仅在完成后取资源，避免在快速点击时重新阻塞。
if ResourceLoader.load_threaded_get_status(path) == ResourceLoader.THREAD_LOAD_LOADED:
    route_resources[path] = ResourceLoader.load_threaded_get(path)
```

- **验证方式**　分别测冷进即点、停留两秒再点、预取中返回、连续点两次和切后台。核对只创建一个棋盘，加载失败可返回，并分别计时资源等待、`instantiate/add_child`、`begin` 和首个可操作帧。

**[P1][生命周期／输入][Confirmed] 微信离开大厅后，切后台不会停用当前棋盘**

- **位置**　`_drop_wechat_home_motion()` 主动清空 `_home.motion`，而 `_notification()` 只有在该动效仍有效时才调用 `_sync_home_activity()`。后者才负责通知棋盘停用、清拖拽和停演出。[boot.gd:1396](../../godot/app/boot.gd#L1396) · [boot.gd:1336](../../godot/app/boot.gd#L1336) · [packing_board.gd:319](../../godot/scenes/packing/packing_board.gd#L319)
- **根因与触发**　在微信站内收到暂停或失焦通知时，壳层更新了 `_paused`，但装饰节点的生命周期挡住了玩法通知。
- **预期影响**　用实际适配器复现 `paused=true, board_active=true`。棋盘错过取消手势的时机，恢复后可能带着旧触点或按下状态。[故障注入记录](#state-probes)
- **最小修复**　只检查大厅实例。`_sync_home_activity()` 内部已经单独保护可选的动效节点。

```diff
- if is_instance_valid(_home) and is_instance_valid(_home.motion):
+ if is_instance_valid(_home):
      _sync_home_activity()
```

- **验证方式**　临时修复后相同通知得到 `board_active=false`。回归应在拖拽中按下暂停，断言触点清空，恢复后松手不会提交旧动作。[修复对照](#state-probes)

**[P1][存档／幂等][Confirmed] 星图消费回执写盘失败，壳层仍发出成功通知**

- **位置**　`_return_to_chart_route()` 先写 `_chart_return_consumed`，再调用 `consume_receipt()` 并忽略返回值。模型在写盘失败时会把 `receipt_consumed` 回滚。[boot.gd:689](../../godot/app/boot.gd#L689) · [chart_attempt.gd:346](../../godot/scenes/star-chart-puzzle/chart_attempt.gd#L346)
- **根因与触发**　星图完成后，令临时存档路径不可写，再点击返航。壳层和模型各自维护了一个“已经消费”的判断，两者发生分歧。
- **预期影响**　故障注入实测：首次失败时已通知 **1 次**，模型仍未消费；恢复写入后再次返回，模型消费成功，通知总数却仍为 **1 次**。本次查到的生产路径没有发奖订阅，影响限于错误通知、聚焦和重试语义。[故障与重试记录](#state-probes)
- **最小修复**　由持久化消费结果决定是否通知；删除只用于这个判断的会话字典。失败时仍允许离开，保留重试机会。立交和星港已有同类实现。[立交返航](../../godot/app/boot.gd#L603)

```diff
- new_receipt = not _chart_return_consumed.has(completion_id) and not _chart_attempt.receipt_consumed
- _chart_return_consumed[completion_id] = true
- _chart_attempt.consume_receipt(completion_id)
+ new_receipt = _chart_attempt.consume_receipt(completion_id)
```

- **验证方式**　临时修复副本已得到「失败 0 次通知、恢复写入后恰好 1 次」。正式回归再加入进程重启、同一回执重复返回。[修复对照](#state-probes)

### P2 · 可独立排期的修复与性能风险

**[P2][输入仲裁][Confirmed] 被取消的关牌按压仍会进入关卡**

- **位置**　`RouteMap._handle_press()` 把左键未按下且正在跟踪的事件送入释放判定，未检查 `is_canceled()`。[route_map.gd:277](../../godot/scenes/route/route_map.gd#L277)
- **根因与触发**　按住当前关牌，在原位置收到取消事件。起止距离和关号均匹配，执行 `_request_level()`。
- **预期影响**　通过真实 `SubViewport.push_input()` 投递按下和 `canceled=true`，星图棋盘实际打开。具体设备上哪些系统手势会产生这一事件仍应实测。[复现记录](#state-probes) · [Godot 事件契约](https://docs.godotengine.org/en/stable/classes/class_inputeventmousebutton.html)
- **最小修复**　在 `_handle_press()` 开头处理取消。

```gdscript
if event.is_canceled():
    _cancel_gesture()
    _rearm_focus()
    accept_event()
    return
```

- **验证方式**　相同输入在临时修复后保持地图可见。把「原位取消」「拖动后取消」「正常松手」加入航线测试，分别断言关卡请求次数为 `0、0、1`。

**[P2][CPU／功耗][Needs Profiling] 航线上的局部灯光让整张静止地图逐帧重建**

- **位置**　循环动画改变 `_bank_phase`，其 setter 对根控件 `queue_redraw()`；根绘制重跑地图、路径、徽章和标题。立交每次还重新圆角采样，并逐段调用 `draw_line()` 绘虚线。[route_map.gd:63](../../godot/scenes/route/route_map.gd#L63) · [route_map.gd:341](../../godot/scenes/route/route_map.gd#L341) · [station_route.gd:288](../../godot/scenes/route/station_route.gd#L288)
- **根因与触发**　玩家停在航线不操作，灯光与静态底图共用一个绘制节点。
- **预期影响**　立交、星港分别观察 120 帧，普通模式各触发 **120 次**根绘制，减少动态模式均为 **0 次**。重绘频率已实证；每次的 CPU 耗时、实际 draw calls 和耗电仍待真机量化。[重绘计数](#route-draws)
- **最小修复**　先批量提交立交同色虚线，桥下逐段透明度保留原处理。若根绘制仍占帧预算，再把灯光移到单独的 `CanvasItem`。一次 GDScript 绘制调用和一次 GPU draw call 需要分别计数。

```diff
+ var segments := PackedVector2Array()
  # _dashes() 内，对当前可见实线段
- draw_line(start, tip, tint, width * _unit, true)
+ if fade_under:
+     draw_line(start, tip, tint, width * _unit, true)
+ else:
+     segments.append(start)
+     segments.append(tip)
  # 循环结束
+ if not segments.is_empty():
+     draw_multiline(segments, ink, width * _unit, true)
```

- **验证方式**　固定同一视口、进度和滚动位置，对比地图静置、拖动、减少动态三组的 `_draw` 自耗时和渲染监视器；核对桥下渐隐、桥面遮挡与当前关灯光。

**[P2][内存／VRAM][Needs Profiling] 原生端返回大厅后仍持有所有访问过的棋盘**

- **位置**　各站返航以 `hide()` 保留棋盘，离开普通站点时释放地图；批量释放棋盘的逻辑只在微信分支执行。[boot.gd:422](../../godot/app/boot.gd#L422) · [boot.gd:682](../../godot/app/boot.gd#L682) · [boot.gd:1455](../../godot/app/boot.gd#L1455)
- **根因与触发**　同一会话访问五个棋盘后回大厅，Boot 的五个成员仍各自引用一个隐藏节点；星图还在棋盘对象内缓存访问过的纹理。
- **预期影响**　探针已确认五个棋盘同时存活。缓存有明确上限，也确实改善热重进；低内存机上的纹理峰值和系统回收概率尚无设备数据。[五站存活清单](#state-probes) · [星图纹理缓存](../../godot/scenes/star-chart-puzzle/chart_art.gd#L80)
- **最小修复**　若五站峰值超出设备预算，先试一个站：在离开星图航线回大厅时释放视图，保留 `ChartAttempt` 和待处理回执。同站内从盘面返航仍复用棋盘。

```gdscript
# _close_station_route() 中，按离开的站点回收视图
if closed.station_key == &"chart" and is_instance_valid(_chart_board):
    _chart_board.queue_free()
    _chart_board = null
```

- **验证方式**　同顺序连续巡站三轮，比较大厅基线、逐站峰值、返厅后稳定值与再次进盘耗时；同时验证半盘、待确认成果和保存失败后的会话状态。

**[P2][GPU／填充率][Needs Profiling] 大厅最终调光读取整视口快照，水面此前已有独立读屏处理**

- **位置**　`Stage/SceneCopy` 使用 `copy_mode = 2`。后续 `LobbyLighting` 逐像素读取 `SCREEN_UV`；水面另有显式区域复制，水域片元的光斑循环上限为 39，实际次数受 `glow_count` 控制。[boot.tscn:38](../../godot/app/boot.tscn#L38) · [lobby-lighting.gdshader:15](../../godot/assets/lobby-lighting.gdshader#L15) · [home_water.gdshader:65](../../godot/scenes/home/home_water.gdshader#L65)
- **根因与触发**　大厅可见且持续渲染时，水面、前景灯和最终调光按顺序取样。显式复制有保持角色与灯光合成顺序的用途。
- **预期影响**　高物理分辨率下可能增加显存带宽和 GPU 帧时间。复制次数可从场景确认，具体驱动上的耗时与发热需采样。[Godot 读屏与复制语义](https://docs.godotengine.org/en/stable/tutorials/shaders/screen-reading_shaders.html)
- **最小修复**　先 A/B 将最后一次复制限制在 `LobbyLighting` 实际采样的矩形。若该矩形已经覆盖整个可见视口，这个改动收益接近零，应以抓帧结果决定是否保留。

```diff
  [node name="SceneCopy" type="BackBufferCopy" parent="Stage"]
- copy_mode = 2
+ copy_mode = 1
+ rect = Rect2(0, -176, 720, 1656)
```

- **验证方式**　在同一大厅时刻抓原版和矩形版，检查复制区域、GPU 时间及角色、水光、上下边缘像素；另外比较普通和减少动态两种模式。

**[P2][多分辨率][Confirmed] 星讯和星港的返航光晕重复乘以布局比例**

- **位置**　`_draw_badge()` 已设置 `Vector2.ONE * _unit` 的画布变换，四个光晕半径及星讯圆弧线宽又乘了一次 `_unit`。[station_route.gd:548](../../godot/scenes/route/station_route.gd#L548) · [boot.gd:793](../../godot/app/boot.gd#L793)
- **根因与触发**　当逻辑安全宽度为 720、`_unit ≈ 720/390` 时，名义半径 42 的光晕会绘成约 **143** 个逻辑单位，单次缩放应为约 **78**。`_unit=1` 时两种结果相同。
- **预期影响**　同一首通动画在不同视口的光晕／徽章比例不一致，填充区域也随之扩大。
- **最小修复**　在徽章局部坐标内传设计半径和线宽；世界坐标中的光晕调用继续使用各自的显式缩放。

```diff
- _glow(Vector2.ZERO, 42.0 * _unit, _return_clear_glow * visibility * 0.74)
+ _glow(Vector2.ZERO, 42.0, _return_clear_glow * visibility * 0.74)
```

- **验证方式**　同步修正同函数的 `38、41、43` 半径和 `2.1` 圆弧线宽。用 390、720 逻辑宽度采同一动画时刻，比较光晕直径与徽章直径之比。

## 3. 架构演进建议（分阶段）

| 阶段 | 值得做的事 | 验收条件 |
|---|---|---|
| **现在改** | 合入船舱规则／贴图拆分、扫描内资源引用，以及空棋盘、后台停用、收据消费、取消输入四个局部修复。 | 同档扫描结果一致；失败回执零通知；成功重试一次通知；P01 重进指向 P02；取消输入零进关。 |
| **现在改** | 先给船舱和星图做当前站首盘预取，把动态加载的图片列入清单。 | 分开记录资源准备时间与点击后主线程时间；快速点击、退出和恢复都只进入一次。 |
| **下个里程碑改** | 新增关卡或迁移存档时，让各玩法提供自己的只读进度摘要。`HomeJourney` 只负责跨站排序。当前它直接读取船舱 `_cabin_turns`、各站历史字典和星讯 `_read_only`。 | 用相同旧档、坏档和待回执夹具比对新旧摘要；玩法调整历史格式时，只修改该玩法的读取器。[home_journey.gd:119](../../godot/app/home_journey.gd#L119) |
| **下个里程碑改** | 量测有效编辑触发的第二笔同步 I/O。玩法确认写盘后，旅程索引还会读取旧字节、保存临时文件、替换、解析回读，再读一次字节。可先让校验和 `_disk_bytes` 共用同一次回读。 | 比较长历史下单次编辑 P95/P99；保留坏档、过期写入和写失败不推进顺序的契约。[boot.gd:1247](../../godot/app/boot.gd#L1247) · [home_journey.gd:38](../../godot/app/home_journey.gd#L38) |
| **暂不动** | 保留现有玩法模型、场景结构和偏好存储。偏好已有临时文件替换、损坏保护和旧版音效设置迁移。当前收益集中在少数跨边界调用，全面重写路由或引入对象池会扩大回归面。 | 维持现有无头测试，并用真实设备数据决定缓存回收和绘制拆层的范围。[preferences.gd:12](../../godot/shared/preferences.gd#L12) · [settings_test.gd:164](../../godot/tests/settings_test.gd#L164) |

## 4. 移动端 Profiler 实测清单

建议使用一台目标低配 Android 和一台中端 Android，尽量各覆盖 Mali、Adreno，再用一台目标 iPhone 复核内存峰值。按 **16.67 ms** 的 60 fps 帧预算记录逐帧数据；冷进、连续游玩和热重进分别统计。

| 压测场景 | 采集指标 | 要回答的问题 |
|---|---|---|
| 空档、1／10／60 关老档冷启；长历史船舱返厅 | `scan_station` 主线程耗时、最慢帧、超过 16.67／33.3 ms 的帧数；重复运行后报 P95/P99 | 规则拆分后，剩余尖刺来自目录解析还是历史合法性校验？ |
| 五站首次进盘、航线出现即点、热重进各自采样 | 点击至首个可操作帧；资源等待、`instantiate/add_child`、`begin`、首次绘制分段耗时 | 哪些图片仍在点击帧同步加载？预取只是移动了等待，还是也改善了实际响应？ |
| 立交、星港地图静置 60 秒，再连续拖动 30 秒 | 根 `_draw` 次数及自耗时、整帧 P95/P99、draw calls、primitives；普通／减少动态成对采样 | 主要成本在 GDScript 重建几何、驱动提交，还是 GPU 绘制？ |
| 大厅按固定动效时刻抓帧，再持续运行 15 分钟 | GPU 帧时间、读屏复制区域、可用的带宽计数器、温度状态；对比前后两分钟帧时间 | 全视口复制在目标 GPU 上实际占多少预算？热机后是否出现持续降频？ |
| 依次访问五站并返厅，连续三轮；追加一次后台恢复 | 进程内存、纹理／视频内存、资源与节点数、返厅稳定值、被系统回收记录 | 五棋盘缓存是否在设备预算内？按站释放后能收回多少内存，热重进多花多少时间？ |
| 接近历史上限时连续进行有效编辑，随后返航并重启 | 单次玩法写入与旅程索引写入的各自耗时、P95/P99；写失败后的磁盘字节、下一关和回执次数 | 是否需要减少索引 I/O，以及优化后是否仍能正确恢复？ |

**实际验证边界**　13 项相关 Godot 4.7.2 无头回归均通过，覆盖启动、旅程、导航、设置、航线及相关棋盘。额外探针复现了上述四个状态错误，并在临时修复副本中验证了预期结果。部分无头测试退出时仍有 ObjectDB／音频资源告警，详细日志列出了两首 BGM 和播放实例；运行中是否持续增长仍待巡站测试。iOS、Android 和实体微信的 P95/P99、VRAM、温度与崩溃率本次未实测。[状态修复对照](#state-probes) · [退出告警详情](#test-scope) · [Godot 性能监视器及采样限制](https://docs.godotengine.org/en/stable/classes/class_performance.html)

### 留档实测记录

<a id="scan-timings"></a>

**船舱续玩扫描。** 单位为毫秒，每格按采样顺序列出三次调用。三组中的通关数均与记录数一致，均返回 `damaged=false`。

| 记录数 | 审查时工作区 | 扫描期间持有规则资源 | 持有规则并拆出地图贴图 |
|---:|---|---|---|
| 1 | 121.766 / 113.921 / 113.741 | 108.009 / 107.778 / 106.864 | 7.396 / 7.176 / 7.392 |
| 10 | 178.326 / 178.431 / 178.068 | 107.165 / 106.922 / 107.660 | 7.829 / 7.469 / 7.520 |
| 60 | 527.149 / 530.671 / 526.385 | 108.495 / 108.670 / 108.768 | 8.130 / 7.713 / 8.238 |

<a id="entry-timings"></a>

**盘面入口。** 桌面无头单次采样，单位为毫秒。“准备等待”发生在进入回调之前。点击后的主线程耗时和玩家从点击到看见首帧的时间需分别测量。

| 玩法 | 冷进盘 | 同会话热重进 | 仅预取场景后进盘 | 连同首盘素材的准备等待 | 连同首盘素材预取后进盘 |
|---|---:|---:|---:|---:|---:|
| 船舱 | 162.730 | 0.045 | 108.304 | 154.865 | 8.267 |
| 星图 | 161.380 | 0.325 | 116.668 | 124.836 | 14.268 |

<a id="state-probes"></a>

**状态与存档探针。** 前三项分别记录取消后是否进盘、写盘失败时的累计通知数、恢复写入后的累计通知数。`HOSTLESS` 行来自加载项目微信适配器的无头进程。

审查时工作区输出节选：

```text
CANCELED pressed_then_cancelled_board_visible=true
CHART failure events=1 consumed=false save_ok=false
CHART retry events=1 consumed=true save_ok=true
NATIVE parked=["PackingBoard", "SignalBoard", "ChartBoard", "BridgeBoard", "ConvoyBoard"]
HOSTLESS paused=true board_active=true
SCRIPT ERROR: Invalid access to property or key 'visible' on a base object of type 'Nil'.
HOSTLESS reentry cleared=[1] current=1
```

隔离修复副本输出节选：

```text
CANCELED pressed_then_cancelled_board_visible=false
CHART failure events=0 consumed=false save_ok=false
CHART retry events=1 consumed=true save_ok=true
HOSTLESS paused=true board_active=false
HOSTLESS reentry cleared=[1] current=2
```

<a id="route-draws"></a>

**航线重绘计数。** 无输入，固定 60 fps，记录每 120 个进程帧中航线根节点触发 `draw` 的次数。

```text
ROUTE bridge reduced=false root_draws=120 frames=120
ROUTE bridge reduced=true root_draws=0 frames=120
ROUTE convoy reduced=false root_draws=120 frames=120
ROUTE convoy reduced=true root_draws=0 frames=120
```

<a id="test-scope"></a>

**回归和退出告警。** 13 个脚本均位于 [`godot/tests/`](../../godot/tests/)，分别为 `boot`、`home_journey`、`home_journey_boot`、`station_routes`、`packing_route`、`lobby_navigation`、`settings`、`home_settings_layout`、`packing_menu`、`chart_board`、`signal_board`、`bridge_board`、`convoy_motion`，文件名统一以 `_test.gd` 结尾。无头退出日志中仍被引用的两项音频资源为 `res://assets/packing-play/star-voyage.mp3` 和 `res://assets/packing-play/quiet-orbit.mp3`。持续巡站后的内存增长与回收量留待真机采样。
