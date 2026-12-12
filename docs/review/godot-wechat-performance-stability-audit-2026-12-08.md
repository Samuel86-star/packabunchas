# Godot / 微信小游戏性能与稳定性只读审计

日期：2026-12-08  
范围：当前 `main` 工作区，包括审计时已经存在的未提交改动。  
入口：Godot 4.7.2 Compatibility、WebGL2，以及微信小游戏单线程 WASM 宿主。

## 审计边界与证据口径

- 本次审计只读；未修改产品代码、未提交、未推送、未构建。保存本报告是唯一文件写入。
- 主审与两个只读子审计覆盖五个玩法站、公共调度、微信宿主及必要调用方。
- 执行了微信宿主 Node 回归：`host.test.cjs`、`station-packs.test.cjs`、`startup.test.cjs`、`hint-channels.test.cjs`，合计 **50/50 通过**。
- 未运行 Godot 图形回归，未进行实体微信或移动设备验证。功能测试通过不等于性能或产品一致性验收。
- 下文中的文件次数、循环上界、像素数和理论内存为静态源码计算；CPU ms、FPS、温度、实际 VRAM 均需真机实测。
- 未发现已在真实设备复现的崩溃。`P0-01` 是可通过宿主故障注入确定的永久输入锁死路径。
- 不把 canvas API 调用数等同于实际 GPU Draw Call；不把 FBO 重绘描述为 GPU→CPU 回传，除非路径中存在 `get_image()` 等读回操作。
- 原生和微信的纹理导入参数不同，禁止混用两类内存估算。

# 1. Top 5 最高 ROI 根治清单

## 1. 分包等待可永久卡死，取消按钮无效

现状：CDN `downloadFile` 没有超时；Godot 等待对应 Promise；取消操作只设置标志，不能打断等待。

修复：宿主侧增加超时和下载中止；Godot 侧等待下载或取消二者先发生。

预期：异常等待从无界降为固定超时；主动取消在恢复一帧及现有 **0.22 秒**淡出内完成。详见 `P0-01`。

## 2. 存档恢复和巡站扫描存在 30/60 档单帧同步段

现状：Convoy 当前为 **60 关**。Bridge/Convoy 进站时一次同步打开全部关卡；Home 每帧扫描一个完整站点；宿主启动时连续恢复全部主档和确认档。

修复：复用 `PACKING_LOAD_SLICE_USEC=4000` 的时间片模式；宿主恢复也按时间片让出主线程。

预期：单帧最多 60 次开档的模式改为每片约 4ms；单个文件本身仍可能超过 4ms。此优化不减少总 IO。详见 `P1-02/P1-03`。

## 3. Signal 平移期间 paper_static FBO 持续重烘

现状：纸面缓存键包含 `_camera`；手动平移和拖拽贴边移位不断改变缓存键。

修复：平移期间纸面使用动态旁路，松手后只回烘一次。

预期：平移中的 paper_static 重烘次数降为 **0**，松手后恰好 **1 次**。详见 `P1-04`。

## 4. Chart 在结算入口同步解码下一关画作

现状：`_start_result()` 直接调用 `next_picture_texture()`；该加载不是分帧加载。

修复：结果首绘后启动独立预热，或在进关准备阶段同时预载下一图，并明确额外纹理预算。

预期：结算入口少一次完整纹理 `load()`。微信导入后单图按 RGBA8 估算约 **1.50–2.81MiB**；实际耗时需真机确认。详见 `P1-05`。

## 5. 帧门存在两类漏报和一类过度唤醒

漏报：Packing 的 **0.4 秒**跨页提示 Timer、**0.5 秒**回执轮询 Timer 未完整纳入活动状态，而触摸尾窗只有 **300ms**。

过度唤醒：转场中打开设置后，协程等待弹窗关闭，但 `busy` 仍使帧门保持 60Hz。

预期：低动态跨页提示和返回回执不再冻结；静态弹窗在触摸尾窗后由 **60Hz 降至 0Hz**。详见 `P1-06/P1-07`。

# 2. 分级详细审计报告

## P0：卡死、崩溃、严重故障

### `[P0-01][维度5/6] 分包下载永不回调时，转场永久锁死且无法取消`

**位置：**

- `godot/export/wechat/host/station-packs.js:22-26`
- `godot/export/wechat/host/station-packs.js:39-47`
- `godot/export/wechat/source/platform.gd:69-85`
- `godot/app/boot.gd:361-392`
- `godot/export/wechat/source/transition.gd:66-71`

**触发链：** CDN 配置启用；`wx.downloadFile` 不调用 `success/fail`；`prepare()` 返回的 Promise 一直处于 pending；`WechatPlatform.mount()` 等待 `pending.finished`；`_wechat_open_station()` 无法越过 `await mount`。

**取消缺陷：** `request_cancel()` 只写入 `cancelled=true`，随后禁用按钮；正在等待的 `mount` 不读取该标志。

**影响：** 页面输入无限期锁定。本地分包具有 30 秒超时，见 `godot/export/wechat-smoke/host/bootstrap.js:3-16`；CDN 下载没有超时。真实微信是否最终补发失败回调仍需设备与异常注入确认。

**最小修复：**

1. `remote()` 为下载增加固定超时，保存下载任务并调用其 `abort()`。
2. `WechatTransition` 增加取消信号；`mount()` 等待下载或取消二者先发生。
3. 取消后返回空路径，复用现有 `_stage.show()` 和 `_wechat_finish_travel()` 收尾。

**回归断言：**

- 模拟下载永不回调，超时后 Promise 必须结束。
- 下载中取消后恢复大厅，且 `_wechat_is_travelling()==false`。
- 迟到的 `success` 不得挂载旧请求或改写新站点状态。
- 连续取消、重进 20 次，不产生重复 mount 或旧协程回写。

## P1：高优性能与稳定性

### `[P1-01][维度2] Bridge/Convoy 首次进关没有纹理分帧`

**位置：**

- `godot/app/boot.gd:513-536`
- `godot/app/boot.gd:1136-1161`
- `godot/app/boot.gd:585-614`
- `godot/app/boot.gd:670-698`

**触发链：** `_wechat_show_station_level()` 只给 Chart/Signal 调用准备流程；`_wechat_station_board_paths()` 对 Bridge/Convoy 进入 `else:return []`；随后首次 `load(BRIDGE_BOARD/CONVOY_BOARD)` 和场景实例化同步完成。

**影响：** 遮罩首帧有保护，但唯一背景、UI、场景脚本仍集中在后续同步段。Convoy 另有仪式预热，见 `godot/scenes/starport-convoy/convoy_board.gd:504-548`；Bridge 没有同等的双 shader 预热。

**量化：** 每站首进至少存在一次完整 PackedScene 同步加载。资源数量由真实依赖决定；解码、上传和 shader 链接 ms 需真机测量。

**最小修复：** 扩展 `_wechat_station_board_paths()`，使 Bridge/Convoy 也执行 `_wechat_motion_dependencies(scene_path, ...)`，并沿用 `godot/app/boot.gd:1164-1195` 的 4ms 分片。Bridge 可复用 Convoy 的 2×2 SubViewport 仪式预热。

**回归断言：** 两站路径表非空且叶纹理先于场景；首个可见试跑帧不再承担首次 `bridge_theatre/bridge_burst` 链接。

### `[P1-02][维度2] 路线与 Home 扫描单帧读取全部关卡`

**位置：**

- `godot/app/boot.gd:567-582`：Convoy 进站循环。
- `godot/app/boot.gd:651-667`：Bridge 进站循环。
- `godot/app/boot.gd:1876-1885`：Home 每帧只按“站”切分。
- `godot/app/home_journey.gd:221-277`：Chart/Bridge/Convoy/Signal 单站完整扫描。
- `godot/assets/convoy-play/levels.tres:4`：只读解析当前数据得到 **60 关**。

**附加 CPU 成本：** `godot/scenes/bridge-workshop/bridge_attempt.gd:42-47,67-70` 每次 `open()` 都深拷完整关卡目录；`godot/scenes/star-letter-weaving/signal_attempt.gd:47-55` 也每次深拷目录。

**影响：**

- 满档 Home 扫描主档总数为 **151 份**：Chart 30、Bridge 30、Convoy 60、Signal 30，以及 Packing 共享的 1 个文件。
- Convoy 单帧最多调用 60 次 `open()`。
- 快速进站时，`_scan_home_journey()` 不会在路线或盘面期间暂停，可能与进站加载叠加。

**最小修复：**

- 为 Bridge/Convoy 增加微信异步准备函数，按 4ms 或单档分片。
- Home 改为按关卡分片，而不只按站分片。
- `_scan_home_journey()` 在 `_on_packing`、`_station_route!=null` 或转场期间暂停。
- 关卡目录资源只读共享；每个 Attempt 只复制自己的关卡数据。

**回归断言：** 分片与同步加载产生相同的 `cleared/resume_id/receipt`；Convoy 60 档夹具记录每片耗时和开档次数；进站途中无 Home 扫描。

### `[P1-03][维度2/6] 宿主启动同步恢复全部存档副本`

**位置：**

- `godot/export/wechat/host/saves.js:44-52`
- `godot/export/wechat/host/saves.js:83-87`
- `godot/export/wechat/host/game.js:128-138`
- `godot/export/wechat/build.mjs:88-90`

**触发链：** 引擎初始化文件系统后，`configureEngine()` 调用 `saves.restore()`；`readFolder()` 同步读取所有允许文件，再逐个 `copyToFS()`。

**量化：** 满 30/30/60 关且对应 `.confirmed` 均存在时，Chart 60、Bridge 60、Convoy 120、Signal 30，加三份公共档，合计 **273 次同步 `readFileSync`**。legacy 和 recovery 分支还会增加文件数。

**影响：** 启动页和 JS 主线程同时阻塞；所有 ArrayBuffer 先聚入 `files`，峰值随存档总字节增长。

**最小修复：** 将 `restore()` 改为异步；每 4ms 或每份文件让出一次；生成适配器中的 `config.configureEngine(engine)` 改为 `await config.configureEngine(engine)`。

**回归断言：** 273 份夹具逐字节一致；单任务同步读取数受限；恢复失败仍进入现有启动错误链。

### `[P1-04][维度1/2] Signal 平移和贴边移位持续重烘 paper_static`

**位置：**

- `godot/scenes/star-letter-weaving/signal_board.gd:552-564`
- `godot/scenes/star-letter-weaving/signal_board.gd:997-1007`
- `godot/scenes/star-letter-weaving/signal_board.gd:1405-1417`
- `godot/scenes/star-letter-weaving/signal_board.gd:1467-1506`

**触发链：** `_camera` 位于 `paper_key`；每次移动调用 `_refresh_interaction()`；键变化后调用 `_update_local_cache("paper_static")`。

**影响：** 平移事件每帧最多重烘一次；贴边自动移位也在每帧修改相机。FBO 尺寸不变，没有证据表明每帧重新分配纹理或执行 GPU→CPU 回读。

**量化：** 若实际视图为 720×830，RGBA8 单帧约写 **0.60M 像素**，FBO 为 **2.28MiB**；60Hz 时约为 **35.9M 像素/秒**。实际尺寸应按 `paper_window×physical_scale` 计算。

**最小修复：** 增加纸面动态期；平移时隐藏静态视图，由动态纸面画完整卡片和连线；松手后的现有 `_refresh()` 恢复缓存。

**回归断言：** 平移中缓存 serial 不变；松手后 serial 只增加 1；平移前后逐像素一致。

### `[P1-05][维度2/4] Chart 结算入口同步加载下一幅高清图`

**位置：**

- `godot/scenes/star-chart-puzzle/chart_board.gd:738-743`
- `godot/scenes/star-chart-puzzle/chart_board.gd:1804-1817`
- `godot/scenes/star-chart-puzzle/chart_art.gd:62-66`
- `godot/export/wechat/prepare.mjs:106-120`

**触发链：** 完成仪式稳定后调用 `_start_result()`；随后立即调用 `next_picture_texture()`；未命中 `_next_picture_id` 时同步 `load()`。

**量化：** 微信导入目标尺寸为 512×768 至 768×960，无 mipmap；按 RGBA8 估算 **1.50–2.81MiB/张**。原生母版更大。真实解码格式及毫秒需实测。

**最小修复：** 结果首绘完成后启动独立预热任务，并用 `_next_prewarm_pending` 报备帧门；或进关时多保留下一图，同时明确增加一张纹理的常驻预算。

**回归断言：** `_start_result()` 本帧不发生下一图 IO；结果可交互后预热完成；继续时 `art.picture` 复用同一对象。同步更新 `godot/export/wechat/tests/chart_performance_test.gd:81-88` 的旧时序断言。

### `[P1-06][维度3/5] Packing 两个 Timer 未被帧门覆盖`

**位置：**

- `godot/scenes/packing/packing_board.gd:222-234`
- `godot/scenes/packing/packing_board.gd:1225-1229`
- `godot/scenes/packing/packing_board.gd:1283-1303`
- `godot/scenes/packing/packing_board.gd:2900-2903`
- `godot/export/wechat/host/frame-gate.js:3-4,89-92`

**问题 A：** 低动态时 `_gesture_page_pause` 被 `not _reduced` 排除；0.4 秒定时器大于 300ms 触摸尾窗，跨页演示可在 0Hz 下停住。

**问题 B：** `_channel_poll` 未纳入活动状态；0.5 秒轮询可能错过返回尾窗，提示灯保持等待，下一次触摸才自愈。

**影响：** 回执本身持久，未发现重复发奖；缺陷是状态推进依赖额外触摸。

**最小修复：** `wechat_has_motion()` 对两个未停止 Timer 返回 true；删除低动态条件中的 `not _reduced` 限制。

**回归断言：** 两个 Timer 活跃期间保持唤醒；提示绘制或回执落定后返回 0Hz；重复回执仍只消费一次。

### `[P1-07][维度3] 转场弹窗等待期间长期 60Hz`

**位置：**

- `godot/export/wechat/source/frame_activity.gd:17-25`
- `godot/app/boot.gd:1664-1671`
- `godot/app/boot.gd:2016-2019`
- `godot/export/wechat/source/transition.gd:49-63`

**触发链：** 转场允许打开设置；`_begin_modal()` 不拒绝 travelling；后续协程在 `_wechat_wait_until_ready()` 等待弹窗关闭；`_evaluate()` 仍因 travelling 或 motion loading 设置 `busy=true`。

**影响：** 用户一直阅读设置时，帧门一直保持 60Hz。

**最小修复：** `_evaluate()` 在 `_modal_open` 时直接返回 `["still",false]`。宿主触摸尾窗负责关闭后的恢复，分包完成路径已有 `gate.wake()`。

**回归断言：** travelling+modal、motion-loading+modal 均返回静止；关闭弹窗后目标继续加载；无黑屏或输入锁死。

### `[P1-08][维度1/3] Bridge 原生端空闲时全量重建三层绘制`

**位置：**

- `godot/scenes/bridge-workshop/bridge_board.gd:447-474`
- `godot/scenes/bridge-workshop/bridge_board.gd:477-517`
- `godot/scenes/bridge-workshop/bridge_board.gd:303-312`

**触发链：** 原生 `_process()` 每帧调用 `_refresh()`；后者无条件重绘 `_background/_board/_hud`；`set_active()` 只在微信切换 `_process`。

**量化：** 子审计按当前循环上界估算约 **1100–1500 次 canvas 几何/绘制操作每帧**。这是 CPU 命令估算，不是实测 Draw Call。微信静止帧门不受此项影响。

**最小修复：** `_board/_hud` 按状态键更新；背景独立承担 ambient。若实际 DC 仍高，再按 Convoy 的固定区域 FBO 拆分。

**回归断言：** 原生 edit 空闲 60 帧，`_board/_hud` 重绘为 0；拖拽、试跑和回执状态仍逐帧正确。

### `[P1-09][维度4] 原生 Bridge/Convoy 背景纹理预算过高且跨站驻留`

**位置：**

- 六张纹理均为 1440×3116；对应 `.png.import:18,26,39` 为无损、生成 mipmap、不限尺寸。
- `godot/app/boot.gd:488-501`：原生离站不调用 `_release_wechat_station()`。

**覆盖纹理：** Bridge 的 canyon/water/lantern；Convoy 的 yard/water/lantern。

**量化：** 按 RGB8 一张、RGBA8 两张、mipmap 4/3 估算，约 **62.76MiB/站**；两站首访后约 **125.52MiB**。实际 GPU 内部格式需实测。

**微信区别：** `godot/export/wechat/prepare.mjs:89-120` 已把背景最长边限为 1600 并关闭 mipmap，不能把上述原生数值套用到微信。

**最小修复：** 原生评估复用 1600 像素预算，理论降至约 **16.55MiB/站**；或裁剪水/灯透明区域。视觉变更需要双屏验收。

**回归断言：** 首访、隐藏、离站分别记录 `RENDER_TEXTURE_MEM_USED`；所有引用路径和画面裁切不变。

### `[P1-10][维度5/6] 非检查点存档写失败后没有自动重试`

**位置：**

- `godot/export/wechat/host/saves.js:70-79`
- `godot/export/wechat/host/saves.js:89-100`
- `godot/export/wechat/tests/host.test.cjs:311-316`

**触发链：** 300ms 合并写入失败；`flush()` 保留 pending，但已经停止 Timer；只有再次保存、路线切换、显式 flush 或生命周期回调才重试。

**影响：** 若此后进程在另一次 flush 前被终止，冷启动只能恢复旧宿主文件。每键仅保留最新批次，旧字节不会被失败写入覆盖。

**最小修复：** 保留现有 pending；增加有限次数的 0.3/1/3 秒退避；后台只执行现有同步 flush，避免永久定时器空转。

**回归断言：** 第一次写失败、第二次成功时，无需额外 Godot 操作即可恢复；持续失败时重试次数有上限，pending 不丢。

## P2：精益打磨

### `[P2-01][维度1/3] Convoy 碰撞失败窗口重复重烘 goal/footer`

**位置：**

- `godot/scenes/starport-convoy/convoy_board.gd:849-872`
- `godot/scenes/starport-convoy/convoy_obstruction.gd:119-128`
- `godot/scenes/starport-convoy/convoy_board.gd:1923-1929`

**触发条件：** 缓存键包含 `fail_fx.elapsed` 和 `ambient`，包括不产生对应视觉效果的失败类型。

**量化：** 普通失败动画为 0.74 秒；碰撞后的有限 dizzy 待机最多 4.95 秒。按前段 60Hz、后段 15Hz 估算，单缓存最多约 **108 次重烘/次失败**。

**最小修复：** 只把实际可见效果放入键；dizzy/order 动效移到动态层，空闲部分沿用 15Hz。

**回归断言：** 各失败类型分别计数；无对应效果的 goal/footer serial 不变。

### `[P2-02][维度3] Convoy 原生结果页空转，声明的 afterglow 被静态缓存遮住`

**位置：**

- `godot/scenes/starport-convoy/convoy_ceremony.gd:135-150,178-192`
- `godot/scenes/starport-convoy/convoy_board.gd:875-908`
- `godot/export/wechat/tests/convoy_idle_test.gd:130-137`

**事实：** 原生自然结算保留 `_process`；但 `_settled_backdrop_active()` 不区分平台，原生也隐藏 `_ceremony_fg`。

**影响：** 原生持续 `changed.emit()` 和 `_redraw()`，但装饰 afterglow 不可见；与测试注释表达的意图冲突。

**最小修复：** 推荐保留原生视觉：仅在微信启用 settled 静态缓存，原生显示 live afterglow。不能只停止时钟而不确认视觉取舍。

**回归断言：** 原生 `_ceremony_fg.visible==true`；微信继续使用静态缓存并休眠。

### `[P2-03][维度2/4] 壁纸保存存在集中 CPU/内存峰值；微信当前仍先编码再报告未接入`

**位置：**

- `godot/scenes/star-chart-puzzle/chart_album.gd:720-738`
- `godot/scenes/star-chart-puzzle/chart_wallpaper.gd:19-45,61-78,81-102,112-156`
- `godot/export/wechat/source/platform.gd:174-178`

**量化：** 输出 1080×2340 RGB8，单结果图约 **7.23MiB**；首次纸纹缓存 540×540 RGB8，约 **0.84MiB**。另有画作副本、临时纸块和 JPEG buffer。

**触发链：** 当前只等待一帧，随后同步执行 `compose()` 和 `save_jpg_to_buffer()`。微信桥接当前固定返回失败，因此编码属于无效工作。

**最小修复：** 先增加宿主能力检查，不支持时直接显示现有回执，不调用 compose。原生需要继续降压时，拆分合成、缩放、编码阶段，并将逐像素循环按行分片。

**回归断言：** 不支持宿主中 compose 调用数为 0；原生输出像素及 JPEG 内容不变；`_saving` 锁仍防重复写入。

### `[P2-04][维度2] Packing 提示求解器允许单次主线程搜索达到 54ms`

**位置：**

- `godot/scenes/packing/packing_hint_solver.gd:5-9,43-100`
- `godot/scenes/packing/packing_attempt.gd:886-894,1030-1056`

**影响：** `TOTAL_USEC=54_000` 只是搜索预算；`_init()` 的两次 Attempt clone、存档和绘制不计入其中。实际尾延迟需真机测量。

**最小修复：** 微信不能把多线程作为方案。把 `_search/_repair` 改为可恢复迭代，每 2–4ms 让出；恢复后校验 Attempt 身份和 revision。

**回归断言：** 分片结果与原求解器路径一致；关卡切换后旧搜索不得回写；记录每片最大耗时。

### `[P2-05][维度6] 第一条性能窗口混入整个启动等待`

**位置：**

- `godot/export/wechat/host/performance.js:3-19,116-120`
- `godot/export/wechat/host/game.js:52-54`

**触发链：** `started=now()` 在引擎下载前创建；若首帧在 5 秒后出现，立即用整个启动跨度计算 `engineFps/avgRenderFps/idleRatio`。

**影响：** 仅监控失真，不影响游戏帧。

**最小修复：** 收到 `godot_scene_ready` 时调用现有 `perf.resetWindow()`。

**回归断言：** 模拟启动 30 秒；首条窗口从场景就绪起算，而不是显示启动期低 FPS。

# 3. 跨五站横向对比

| 站点 | 进站分帧 | 进关分帧 | 局内 FBO 架构 | 离站显存清理 | 空闲休眠 |
| --- | --- | --- | --- | --- | --- |
| Packing | 有，路线叶资源分片 | 有，纹理加 fabric 4ms 分片 | 局部绘制缓存、织物图集 | 微信 park、queue_free、静态释放；原生偏保留 | 0Hz；两个 Timer 漏报 |
| Signal | 有，30 档分片 | 有，公共纹理与仪式分片 | 5 个静态缓存；纸面平移存在缺陷 | 返航线缩 FBO；真正离站清纹理 | 0Hz |
| Chart | 有，30 档加画册 6 步 | 当前图有；下一图在结算时同步加载 | 局内 7 个，画册 4 个 | FBO 缩 1×1、清画作、清 Mount 缓存 | 0Hz |
| Bridge | **缺 30 档分片** | **缺纹理分片及仪式 shader 预热** | 无静态内容缓存；原生全量重建 | 微信整板释放；原生驻留 | 微信 0Hz；原生持续重绘 |
| Convoy | **缺 60 档分片** | 纹理无分片；仪式预热已有 | 5 个内容键缓存；失败键过宽 | 微信整板释放；原生驻留 | edit 0Hz；反光 30Hz；dizzy 15Hz |

Signal 返航线会调用 `release_cache_viewports(false)`，见 `godot/app/boot.gd:1057-1060`。因此不能把“返航线保留纹理”误报成“离站泄漏”。

# 4. 已核查模块与真机确认项

## 已读且未见对应缺陷

- `godot/export/wechat/host/frame-gate.js`：still 0Hz、触摸尾窗、隐藏恢复、120Hz 限频逻辑完整。
- `godot/export/wechat/host/performance.js:93-115`：只统计连续 active 回调；未发现 still=0Hz 被计入 `maxActiveFrameIntervalMs`。`godot/export/wechat/tests/host.test.cjs:565-606` 有专项覆盖，本次执行通过。
- `godot/export/wechat/host/audio.js`：SFX 复用上限 6；回收前移除监听；隐藏、静音和停止路径完整，未见跨站驻留泄漏。
- `godot/scenes/home/home_motion.gd`：微信 15Hz；暂停和减动效停止处理；天空、水面、小艇分层，未发现呼吸触发整个 Home 根节点重画。
- `godot/scenes/settings/settings.gd`、`godot/scenes/guides/station_guide.gd`：事件驱动重绘，无持续 `_process`。
- Chart/Signal 的三角批处理、固定 FBO 尺寸、代际失效、离站销毁路径整体完整。
- Bridge/Convoy 的 Attempt 坏档保护、回执幂等、手势取消和主要 await 代际守卫未见旧协程回写新关。
- 三档布局源码及现有断言未见明确触区越界；真实刘海、微信胶囊仍需设备确认。

## 必须真机或真实 GL 确认

1. 五站全链路的真实 DC、顶点数、`maxFrameMs`、shader 首次链接和纹理解码时间。
2. `RENDER_VIDEO_MEM_USED/RENDER_TEXTURE_MEM_USED` 在微信中的实际返回值；WASM `HEAPU8` 增长和回收基线。
3. 分包 MEMFS 没有离站卸载路径。现存旧构建产物 `godot/export/wechat/generated/measurements.json:15-53` 的全站 PCK 合计 **14.743MiB**。这是固定驻留边界，不是每轮无界泄漏；本次未重新构建验证当前工作区。
4. `godot/scenes/starport-convoy/convoy_board.gd:574-586,826-838,911-921` 在隐藏时等待可见后再禁用 FBO。源码只能确认延迟禁用；是否在目标 Compatibility 构建中持续渲染，需要渲染计数实测。修复必须同时失效旧键并在重新显示时重烘，不能直接禁用后复用旧像素。
5. 历史 ObjectDB 警告尚未全部归因。`godot/app/boot.gd:1689-1697` 没有主动停止音乐；`godot/export/wechat/tests/frame_activity_test.gd:52-57,164-169` 会手动停止音乐。历史 verbose 记录指向两首 BGM，但需要移除测试掩蔽后重新运行 verbose，不能宣称已经定位全部泄漏。
6. `godot/export/wechat/tests/station_memory_test.gd:7-18,131-156` 当前只覆盖 Convoy/Chart/Signal；应加入 Packing/Bridge，并纳入真实 iOS WKWebView 巡站。
7. 真实触控、320×568/390×844/430×932 安全区、微信胶囊、后台杀进程恢复、下载无回调和持续拒写均需设备或故障注入验证。

## 子审计结果复核修正

- Convoy 当前为 **60 关**，不采用子报告中的 50 关口径。
- Signal 返航线已经缩小 FBO，真正离站再清纹理；不采用“hide 后五个 FBO 必然驻留”的说法。
- FBO 重绘路径没有 `get_image()`，不采用“每帧存在 GPU→CPU 纹理回传”的说法。
- 原生背景纹理的理论内存不套用到微信。
- 隐藏 `UPDATE_ONCE` 是否持续渲染尚未证实，因此只列为真机确认项，不列为已确认缺陷。
