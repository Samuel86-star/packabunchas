# 微信宿主与引擎性能源码审计 · 2026-12-05 · 01

范围：`godot/project.godot`、微信构建脚本、`engine/`、`host/`、`source/`，以及为闭合调用链所必需的 `runtime-adapter.js`、`bridge.js`、`startup-screen.js` 和少量场景调用方。所有代码证据均为 `[Local]` 当前工作区源码；未使用二手材料推断 Godot 内部实现。

## 1. 核心结论摘要

头号已证实问题是**主循环从未真正按需停止**：无输入首页固定跑 30 次 Godot 回调/秒且持续更新首页动画，普通静止板面仍跑 8Hz，部分状态跑 15Hz，触摸结束后还保底活跃 1.2 秒。3x DPR 导致 9 倍像素的假设不成立，宿主已封顶 2x，iPhone 13 Pro Max 对应 backbuffer 为 856×1852，而不是 1284×2778。120Hz 是条件性放大器：代码请求微信锁 60，但帧门控的“60Hz”分支自身不跳帧，若微信接口缺失或不生效，本地 120Hz 仿真得到的是 120 次引擎回调/秒。仓库内现有两份正常构建清单都开启逐帧性能统计和 GL 包装，会持续增加 JS 主线程与分配开销。交互卡顿另有三条实码路径：分站同步读包/校验/复制、shader 首次绑定才同步编译链接、图册首次打开同步实例化并解码可见贴图；它们不是静止发热来源，应与空转分开验收。

### 分辨率与帧率事实

- `[Local] godot/project.godot:21-26`：`viewport_width=720`、`viewport_height=1280`，桌面 override 为 660×1428，`stretch/mode="canvas_items"`，`aspect="expand"`。720×1280 是项目内容配置，不是 WebGL backbuffer 尺寸。
- `[Local] godot/export/wechat-smoke/host/startup-screen.js:24-27`：`backingSize()` 使用 `Math.min(2, info.pixelRatio)`；启动与正式引擎共用此函数，见 `runtime-adapter.js:90-100`。
- `[Local] godot/export/wechat-smoke/host/runtime-adapter.js:213-216`：`canvasResizePolicy: 0`，引擎不接管后续 canvas 自动改尺寸；宿主在 `runtime-adapter.js:90-117` 设置 canvas 并监听 resize。
- iPhone 13 Pro Max 逻辑窗口按 428×926、DPR 3 计算：实际 canvas 为 `floor(428×2) × floor(926×2) = 856×1852`，共 1,585,312 像素。它是逻辑点的 4 倍、物理 1284×2778 像素量的约 44.45%，不是 9 倍。
- `[Local] godot/export/wechat/host/game.js:98-101`：调用一次 `wx.setPreferredFramesPerSecond?.(60)` 并吞掉异常；这是外部接口请求，不是门控内部的硬保证。
- `[Local] godot/export/wechat/source/platform.gd:133-137`：`Engine.max_fps=0`，引擎自身也不设上限；`low_processor_usage_mode_sleep_usec=0`，没有引擎内休眠兜底。

### 一帧的真实链路

1. `[Local] godot/export/wechat/host/game.js:28-29,48-50`：宿主取得原生 `requestAnimationFrame`，创建 `gate`，用 `perf.frame` 包装回调。
2. `[Local] godot/export/wechat/build.mjs:96-110`：构建时改写 Godot glue，把引擎的 `requestAnimationFrame(func)` 导向 `wechatMainLoopRequest`；现有生成物中该 hook 出现一次，setter 存在。
3. `[Local] godot/export/wechat-smoke/host/runtime-adapter.js:145-147`：`wechatMainLoopRequest` 接到 `gate.request`。
4. `[Local] godot/export/wechat/host/frame-gate.js:39-67`：门控保存唯一的 `pending` 引擎回调，按当前速率等待；触发后由 `sample()` 进入 `performance.frame()`，再执行 Emscripten/Godot 回调。
5. Godot 回调执行 `_process`、必要的绘制，并再次请求下一帧；`frame-gate.js:51-56,64-67` 因而已安排下一轮。只有 `hidden` 会阻断调度，见 `frame-gate.js:20-21,39-40,80-84`。
6. `[Local] godot/export/wechat/source/frame_activity.gd:15-42`：每个 Godot 回调轮询页面/板面状态，只有状态变化才跨桥调用 `setFrameActivity`；显存数据每秒再跨桥一次。

### 本地验证与边界

- 运行现有 `host.test.cjs` 中 5 个帧门控/性能测试：**5 pass，0 fail**。其中 `host.test.cjs:381-406` 明确把首页无交互 30fps 作为预期行为。
- 用当前 `frame-gate.js` 做 120Hz、2 秒只读仿真：活跃状态得到 `nativeCallbacks=241, engineCallbacks=241`；首页 ambient 状态得到 `nativeCallbacks=241, engineCallbacks=61`。这证明代码逻辑，不证明微信真机一定放行 120Hz。
- 现有 `generated/wechat/frame-gate.js`、`performance.js`、`game.js` 与本次审计源文件逐字一致。
- 未做 iPhone 真机复测、温升测量或 GPU profile；下文“已证实”仅指源码和本地执行结果，真机验证法用于闭环，不把假设写成实测结论。

## 2. 问题清单

### P0-1 · 静止时仍永久调度，首页还持续更新动画 — `[空转]` `[过度防御]` `[渲染过载]`

- **代码证据与频率**：
  - `[Local] godot/export/wechat/host/frame-gate.js:3-4,17-37` 固定定义 `ambient:30`、`still:8`、`breathing:15`；只要 `pending` 存在，`schedule()` 就继续排下一帧，没有 idle=0 或按需停止分支。
  - `[Local] godot/export/wechat/source/frame_activity.gd:15-37` 首页无转场时通常为 `ambient + not busy`；可见板面为 `still`，特定车队失败环境动画为 `breathing`。
  - `[Local] godot/export/wechat/host/frame-gate.js:24-27,42-55`：30Hz 不通过定时器休眠，而是持续请求原生 rAF，再在回调里跳过一次 WASM 执行。因此首页即使只有 30 次 Godot 回调/秒，JS rAF 仍可每个屏幕刷新周期运行。
  - `[Local] godot/export/wechat/host/frame-gate.js:75-79`：每个非 cancel 触摸都刷新 `awakeUntil=now+1200`；松手后仍活跃 1.2 秒，按住不动也因 `down=true` 持续满速。
  - `[Local] godot/app/boot.gd:1652-1669` 首页完成后加载动态场景；`godot/scenes/home/home_motion.gd:36-43,77-79` 每帧 `seek()`；`godot/scenes/home/home_actors.gd:47-53` 每帧 seek 两个 AnimationPlayer 并更新节点。首页不是“无变化只空转”，而是有持续 CPU 更新和绘制驱动。
- **掉帧/卡顿/发热机理**：确定消耗 JS 与 WASM/CPU 周期；首页动画及任何 `queue_redraw` 状态还会消耗 GPU 填充率和带宽。静止板面若完全没有 draw call，GPU 可空闲，但 8Hz 的 GDScript/引擎回调仍存在。856×1852 的 backbuffer 会放大每次真实全屏绘制的成本，但不是 3x DPR 失控。
- **最简替代/删减方向**：只保留“活跃”和“挂起”两种基础状态；无输入、无 Tween、无真实环境动画时不排下一帧，由输入、资源完成、显式 `queue_redraw`/paint 请求唤醒。确有可见环境动画的页面再单独选择 15/30Hz，不把 30/8/15 当成所有页面的永久保底。用真实运动状态替代统一的 1.2 秒防御尾窗。
- **一句话真机验证法**：首页开启“减少动态效果”并静置，若 `perf_window.avgRenderFps` 下降而 `engineFps` 仍约 30，即证明门控独立空转；再加一个 QA“静止不 schedule”开关，若 `engineFps=0` 且触摸/转场正常唤醒，即完成按需渲染证实。

### P0-2 · “60Hz”分支不跳帧，微信锁帧失效时直接跑满 120Hz — `[空转]` `[渲染过载]`

- **代码证据与频率**：`[Local] godot/export/wechat/host/frame-gate.js:17-18` 活跃时只返回数值 60；`25-27` 对 `hz>=24` 请求原生 rAF；真正的时间跳帧条件在 `47-49`，却限定 `hz<60 && hz>=24`，所以 `hz===60` 永不跳帧。`[Local] godot/export/wechat/host/game.js:100` 是唯一外部 60Hz 请求且可缺失/吞错，`[Local] godot/export/wechat/source/platform.gd:136` 又设 `Engine.max_fps=0`。本地 120Hz 仿真已得到活跃 241 次引擎回调/2 秒。
- **掉帧/卡顿/发热机理**：若真机 rAF 为 120Hz，活跃、按住和触摸尾窗期间，CPU、WASM、真实绘制及 GPU 提交均可翻倍；首页 ambient 即使 WASM 仍为 30Hz，也会有 120Hz 的 JS 空调度。当前源码不能证明该机的微信版本一定忽略锁 60，因此这是条件性 P0，不冒充实测 120fps。
- **最简替代/删减方向**：在 `frame-gate` 内对所有目标速率统一按时间戳限频，包括 60Hz；外部 `setPreferredFramesPerSecond` 仅作辅助，不作为正确性的唯一依赖。先只选 60/30 两档，避免多套速率继续叠复杂度。
- **一句话真机验证法**：只把 `frame-gate.js:18` 活跃返回值临时从 60 改为 30，若 `engineFps` 从约 120 降到约 30 即证实漏跑 120；若从约 60 降到约 30，则说明原微信 60 请求原本有效。

### P1-1 · 正常构建默认开启逐帧统计和 GL 热路径包装 — `[过度复杂]` `[微信桥接]` `[主线程阻塞]`

- **代码证据与频率**：
  - `[Local] godot/export/wechat/build.mjs:137-138` 仅由 `WECHAT_QUIET_PREVIEW` 决定 `quietPreview`；`game.js:48-50` 以 `!quietPreview` 启用性能统计。
  - `[Local] godot/export/wechat/generated/wechat/production-manifest.js:1` 与 `generated/project/production-manifest.js:1` 都是 `quietPreview:false`、`baseline:false`。若真机使用这些包，统计确定开启。
  - `[Local] godot/export/wechat/host/performance.js:22-43` 包装 `drawArrays`、`drawElements`、实例化绘制和 `bufferSubData`；每次调用创建 rest 参数数组并经 `apply` 调原生方法。`93-120` 每个引擎帧计时、归零、累计，5 秒生成一次报告。
  - `[Local] godot/export/wechat/host/game.js:20-23` 非 quiet 模式还会 JSON 序列化并 `console.log`；`runtime-adapter.js:221-234` 同时保留首次链接等待包装。
- **掉帧/卡顿/发热机理**：主要打满 JS 主线程并增加 JSC 临时对象/GC 压力；GL 包装位于每次 draw/upload 热路径，绘制调用越多，额外跨界与分配越多。它是持续放大器，不是独立于主循环的根因；源码不能给出未实测的毫秒数。
- **最简替代/删减方向**：正式包默认完全不包装 GL、不执行逐帧统计；性能采集只做显式 QA opt-in，且与日志 quiet 开关分离。保留 QA 构建即可，不需要所有玩家承担观测成本。
- **一句话真机验证法**：只把 `game.js:48` 的第三参数临时改为 `false`、其余行为不变，对同一拖拽和首页静置做 A/B；帧间隔、GC 或功耗差值就是这套观测代码的净成本。

### P1-2 · 每个触摸事件都构造并序列化一份随后被丢弃的 JSON — `[微信桥接]` `[过度复杂]`

- **代码证据与频率**：`[Local] godot/export/wechat-smoke/host/bridge.js:124-132` 每个 start/move/end/cancel 都创建 touches/changedTouches 数组并进入 `emit()`；`31-36` 先 `JSON.stringify(row)`，再按订阅者过滤。Godot 的订阅在 `[Local] godot/export/wechat/source/platform.gd:140-142` 明确传 `false`，所以 touch JSON 不进入该 WASM 回调。真正引擎输入另由 `[Local] godot/export/wechat-smoke/host/runtime-adapter.js:118-120` 直接分发到 canvas listener。
- **掉帧/卡顿/发热机理**：拖拽每个 touch move 都产生两份点数组、事件对象和无消费者的字符串，形成 JSC 分配与 GC 压力；同时还有一条必要的原生到 Godot 输入路径。这里应准确归因为“无效 JS 序列化”，不是谎称这份 JSON 每秒跨入 WASM 几十次。
- **最简替代/删减方向**：在构造点数组和字符串之前判断是否存在接受 touch 的订阅者；没有则只执行 `gate.touch` 并结束。保留 `runtime-adapter` 的直接输入路径，不再维护一条永远拒收的 touch JSON 通道。
- **一句话真机验证法**：加一个“无 touch 订阅者时 emit 提前返回”的 QA 开关，若拖拽输入完全不变而 JS 分配/GC 峰值下降，即证实该序列化纯属冗余。

### P1-3 · 分站挂载在点击链路中同步读包、纯 JS 校验并复制到 WASM — `[主线程阻塞]` `[微信桥接]`

- **代码证据与频率**：`[Local] godot/app/boot.gd:344-350` 进入分站时 await `mount()`；`platform.gd:69-85` 等宿主回调后加载资源包。`station-packs.js:49-58` 每次首次挂载都同步 `readFileSync`，再 `engine.copyToFS`；CDN 路径在 `18-30` 还同步读缓存/下载文件、计算摘要、写临时文件和 rename，随后 install 再读一次。`sha256.js:16-48` 对全部字节执行纯 JS 分块和 64 轮压缩。`loading`/`mounted` 去重存在，因此频率是每 VM/每站首次挂载，不是每帧。
- **掉帧/卡顿/发热机理**：同步文件 I/O、整包 SHA-256、JS 到 WASM 的整包复制都在主线程形成不可抢占片段，直接拉长点击后的帧间隔；它解释首次进站/首次装箱卡顿，不解释静止发热，也不能直接解释站已挂载后的每次图册点击。
- **最简替代/删减方向**：下载与读取改异步，支持时使用平台原生摘要能力；CDN 校验与 install 共用一次受控读取结果，避免第二遍同步读。保留现有请求合并、长度/摘校验和失败重试，只拆开阻塞段，不削弱包完整性。
- **一句话真机验证法**：在 `station-packs.js:52` 的同步读和 `56` 的复制前后分别记录耗时，若首次点击的长帧与这两段时长重合即证实；第二次进入已挂载同站应作为无此开销的对照。

### P1-4 · GLES3 patch 把 shader 编译/链接推迟到首次绑定，冷场景会同步等待 — `[主线程阻塞]` `[过度防御]`

- **代码证据与频率**：`[Local] godot/export/wechat/engine/web-gles3.cpp.patch:9-14` 在 Web 上只创建 variant 槽位，注释明确真实 program 到首次 bind 才构建；`15-22` 显示 Web 分支绕开原来的 cache load/save 路径。`[Local] godot/export/wechat-smoke/host/runtime-adapter.js:221-234` 专门监控 `LINK_STATUS` 等待，超过 17ms 报 `engine_late_link_wait`，证明设计者们已预见首用阻塞。频率是每个 shader variant 每次冷运行首次使用，不是稳定后的每帧开销。
- **掉帧/卡顿/发热机理**：编译、链接及同步状态查询阻塞主线程，并可能等待 GPU 驱动，造成首次进入页面、首次出现材质/动效时的单帧长卡顿；缓存复用后不应继续归咎于该补丁。
- **最简替代/删减方向**：保留首次使用兜底，但把已知的少量 2D shader 在加载页或受控空闲期逐个预热，每帧最多一个并可取消；不要恢复成启动时一次性全量同步编译。
- **一句话真机验证法**：首次与第二次打开同一页面各抓一次 `engine_late_link_wait` 和最大帧间隔，若首次出现 ≥17ms 等待而第二次消失，即证实首用链接卡顿。

### P1-5 · 航线图册首次打开同步建场景/读可见大图，打开后还常驻 ambient 30Hz — `[主线程阻塞]` `[空转]`

- **代码证据与频率**：
  - `[Local] godot/app/boot.gd:745-769` 点击图册后同步 `load(CHART_ALBUM).new()`、add_child、fit、show，没有资源等待分片。
  - `[Local] godot/scenes/star-chart-puzzle/chart_album.gd:179-190,262-330` 显示时 fit 并重建卡片；`483-507` 对所有新进入可见区的图片直接同步 `load()`，滚动时也会对新图片走同一路径。
  - `[Local] godot/scenes/star-chart-puzzle/chart_album.gd:684-690,719-731` 非减少动态效果时 ambient lamp 常播，`_process` 每帧给 `_layer.queue_redraw()`。`frame_activity.gd:22` 的板面清单不含图册，因此图册通常落回 `ambient=30`，而不是静止 8Hz。
- **掉帧/卡顿/发热机理**：首次点击的 GDScript 实例化、图片解码和纹理上传在 WASM/主线程形成长帧；打开后持续 30Hz 的绘制同时消耗 CPU 与 GPU。该问题与分站 PCK 挂载是不同调用点，不能混为一项。
- **最简替代/删减方向**：先画加载封面，再按可见卡片逐张加载并在每张之间让出帧；保留现有可见区缓存/清理。无真实灯效变化时停止处理，确需灯效则明确使用低频动画档，而非继承首页 30Hz。
- **一句话真机验证法**：在 `chart_album.gd:507` 记录每次 `load()` 耗时并比较首次/二次打开，若首次长帧等于这些同步读取之和且减少动态效果后静置 `avgRenderFps` 明显下跌，两个子问题分别得到证实。

### P1-6 · 拼合星图完成页把“正在处理”当成永久运动，持续满速重绘 — `[空转]` `[渲染过载]`

- **代码证据与频率**：`[Local] godot/scenes/star-chart-puzzle/chart_board.gd:387-393` 在已完成且 settled 时累计时间并每帧 `_canvas.queue_redraw()`，非减少动态效果时 `set_process(true)` 永不撤销；`1322-1323` 的 `wechat_has_motion()` 又包含 `is_processing()`。于是 `[Local] godot/export/wechat/source/frame_activity.gd:22-28` 持续得到 `busy=true`，门控长期走活跃档，而不是 still 8Hz。
- **掉帧/卡顿/发热机理**：完成页在无输入时仍每帧 GDScript 更新和画布重绘，打满 CPU/WASM 与 GPU；若 P0-2 的条件成立，还会进一步跑 120Hz。普通未完成且已停止处理的编辑页不应套用此结论。
- **最简替代/删减方向**：把有限完成演出与无限 idle 分开；短演出结束后停止 `_process`，确有周期箭头/光泽时只让该效果走低频时钟，不让 `is_processing()` 本身等价于 60Hz 运动。
- **一句话真机验证法**：在完成页切换“减少动态效果”，若约 0.08 秒后 `engineFps` 从活跃档降到 still 8Hz，即证明常驻满速由该处理/重绘链维持。

### P2-1 · 存档链路包含多次字节转换和同步文件 I/O，但不是空转来源 — `[主线程阻塞]` `[过度复杂]`

- **代码证据与频率**：`[Local] godot/export/wechat/source/platform.gd:95-116` 保存 rename 时可能读旧档、再读新档并 Base64 后跨桥；`host/saves.js:7-36` 使用手写 Base64，`54-68` 同步 access/decode/write tmp/rename，`74-99` 在 checkpoint 时立即写，非 checkpoint 只做 300ms 合并后 flush。`game.js:84-88` 后台时也会 flush。频率由保存/退出/后台事件决定，不存在每帧存档定时器。
- **掉帧/卡顿/发热机理**：单次保存的 WASM 读档、字符串复制、JS 解码和同步文件系统调用会阻塞主线程，可能落在松手提交帧；大存档会放大，但本范围没有证据表明它造成持续发热。
- **最简替代/删减方向**：非 checkpoint 优先异步写；平台有可靠 Base64 API 时使用原生转换，保留原字节恢复、tmp+rename 原子替换和失败语义。不要为性能删掉坏档保护。
- **一句话真机验证法**：利用 `saves.js:63` 现有 `save_file_committed.durationMs` 对照拖拽释放长帧，若长帧仅在同步写窗口出现且异步化后消失即证实，否则把存档从卡顿主因排除。

### P2-2 · 音乐交叉淡变把 0.24 秒音量 Tween 变成逐帧双跨桥 — `[微信桥接]` `[过度复杂]`

- **代码证据与频率**：`[Local] godot/app/boot.gd:35,1577-1580` 同时对 target/outgoing 两个 `volume_linear` 做 0.24 秒 Tween；`audio_player.gd:9-21,45-50` 每次 setter 都调用宿主 `updateAudio`。60Hz 下每次切换约有 `0.24×60×2≈29` 次属性设置对应的跨桥调用，实际次数随帧率变化。`host/audio.js:21-31` 的首次音乐淡入另有 25ms×8、约 200ms 的有界 interval。
- **掉帧/卡顿/发热机理**：进出站时增加 JS↔WASM 调用和原生音量写入，可能与资源加载叠加造成短卡顿；两个过程都很短，不是静止持续发热根因。
- **最简替代/删减方向**：把短音量斜坡一次性交给宿主音频层执行，或至少按 30Hz 量化更新；保持最终音量和暂停/静音语义不变。
- **一句话真机验证法**：临时把 `MUSIC_FADE` 设为 0 做同路径 A/B，若进站长帧不变即可永久排除该项，若有改善再实施宿主侧增益斜坡。

## 3. 本模块过度设计 / 可删减清单（收益与风险排序）

1. **以“活跃/挂起 + 显式唤醒”替换永久 30/8/15Hz 门控**——收益最高：真正静止页可从 30、8 或 15 次引擎回调/秒降为 0，首页 ambient 的原生 rAF 也可从每个刷新周期降为 0；风险中高：必须覆盖输入、异步资源完成、`frame_post_draw` 等待者和前后台恢复，先做 QA 开关，不能直接删除后祈祷无黑屏。
2. **对所有速率统一做宿主时间戳限频**——收益高：若当前真机为 120Hz，活跃 120→60 可省 50% 帧级工作，120→30 可省 75%；风险低：逻辑集中在一处，比依赖可选微信 API 更可控。
3. **正式包关闭 `performance.js` 和 GL 包装，仅 QA 开启**——收益中高：删除每次 draw/upload 的 rest/apply 包装及每帧统计；风险低：只损失默认遥测，现有 QA 构建可保留完整能力。具体毫秒收益必须真机测，不预填数字。
4. **无 touch 订阅者时提前跳过点数组与 JSON**——收益中：每个触摸事件少两份点数组和一份无消费者字符串；风险低：真实引擎输入已有独立 canvas 分发路径。
5. **图册可见图逐张让出帧，分站读取/校验/复制去同步化**——收益主要在交互：消除首次点击长帧，不降低静置功耗；风险中：需要保留取消、切页、挂载去重和失败恢复，不能简单把全部 load 丢进后台。
6. **少量已知 shader 分帧预热，保留 lazy fallback**——收益主要在首次材质出现；风险中低：预热清单不完整时仍有首用等待，但不会像全量启动编译那样集中阻塞。
7. **稳定后再把 `frame_activity.gd` 的逐帧轮询改为状态信号**——收益中低：减少每帧场景查询及 `frame_activity.gd:22` 的临时数组；显存采样移入 QA 可再删每秒一次 JS 跨桥。风险中：当前它承担门控状态来源，应先完成第 1 项并列出全部唤醒源，再删轮询。
8. **音量短斜坡移入宿主音频层**——收益低到中：只优化进出站约 0.24 秒窗口；风险低：最终音量、静音和生命周期行为容易对照。它不是优先修复项。
9. **试验关闭 2D 不需要的 depth attachment**——收益未知，风险中。`startup-screen.js:65-68` 当前请求 `depth:true` 且正式引擎复用该 context；856×1852 下若按 32-bit depth 估算约多 6.05MiB，但实际分配和清理成本需 GPU 工具确认，不能把它当成已证实发热原因。
10. **不要删这些“看起来防御、实则正确性必需”的部分**：保存 tmp+rename 与旧档恢复、CDN 长度/SHA-256 校验、提示回执持久化、前后台 hidden 停帧、字体场景所有权。可替换实现或移出热路径，但不能用性能名义取消数据完整性与生命周期边界。

## 4. 已核查且可排除的正常项

- **不是 3x DPR / 9 倍像素失控**：`startup-screen.js:24-27` 明确封顶 2x；当前机型 backbuffer 为 856×1852。分辨率仍影响每次真实绘制，但“未封顶”可排除。
- **正常包没有开启 `preserveDrawingBuffer`**：`game.js:114-116` 仅在 `manifest.baseline===true` 时请求，现有正常清单为 false；`startup-screen.js:65-68` 同时关闭 antialias、alpha，未看到 MSAA 失控。
- **项目级 mipmap 默认值没有直接变成微信贴图开销**：`project.godot:29-33` 虽为 true，但 `prepare.mjs:78-115` 对导出的 PNG/JPG `.import` 逐项改写为 `mipmaps/generate=false`，并设置尺寸上限。不能再用根配置单独指控微信包生成全套 mipmaps。
- **没有审计到 `JavaScriptBridge.eval` 热路径**：所列宿主与 GDScript 未调用 eval；主要跨桥是状态变化、每秒显存、音频事件、存档和包挂载。触摸 JSON 的问题是会前分配后被过滤，已单列，不能夸大为 WASM 每帧解析。
- **`frame_activity.gd` 不是每秒 60 次跨桥**：`34-37` 只有 page/busy 改变才调用 `setFrameActivity`；`38-42` 的显存调用约 1Hz。它有逐帧 GDScript 轮询成本，但不是高频 JS 字符串序列化源头。
- **`sha256.js` 不处理存档**：唯一审计到的使用方是 `station-packs.js:2-3,15-20,27-30`，用于 CDN 包完整性；不存在每帧或每次普通存档都跑 SHA-256 的链路。
- **存档有 300ms 合并，不是每个 move 都同步写**：`saves.js:89-99` 非 checkpoint 仅更新 pending 并重启单个定时器；checkpoint、flush 才同步落盘。同步阻塞风险已列 P2，永久轮询可排除。
- **提示渠道没有保活轮询**：`hint-channels.js:100-103` 只有分享流程的单个 5 秒超时，storage 读写发生在用户操作和 SDK 回调；没有持续定时器驱动游戏帧。
- **音频没有常驻 JS 动画定时器**：`audio.js:25-31` 首次音乐 fade 在 8 步后清理；SFX 复用池上限 6，见 `42-49`。音乐交叉淡变的有界跨桥问题已单列，不应误报为永久泄漏。
- **字体包装不是每帧复制字体**：`fonts.gd:21-25` 对 canvas 以 metadata 缓存；`scene_font.gd:4-12` 的复制发生在资源/场景初始化。首次字形/场景成本仍可能存在，但本范围没有逐 draw 创建 FontFile 的证据。
- **性能日志容器有上限**：`bridge.js:19-29` 的报告数组最多 200 行；本范围未看到它无界增长。问题在默认开启的同步观测开销，不是已证实内存泄漏。
- **构建期工作不构成运行时逐帧开销**：`build.mjs`、`prepare.mjs`、`split-pck.mjs`、字体/音频离线转换，以及 `engine/prepare-runtime.mjs:11-42` 的 WASM 二进制补丁均在导出时运行；运行时没有边跑边给 WASM 打补丁。
- **启动动画有退出条件**：`startup-screen.js:101-119` 的 rAF 在 `finish()` 取消，正式 WebGL2 context 接管时触发 finish，启动 Promise 结束也有 finally；没有发现其与主门控永久并行空转。
- **`web-preset.cfg:11-14` 的无线程配置符合当前宿主约束**，不会因 worker 线程产生额外渲染循环。`for_mobile=false` 是移动端 VRAM 压缩关闭的事实，但仅凭该开关和本范围源码无法证明各张实际导出纹理采用哪种 GPU 格式，故不把“显存必然爆炸”列为结论；需先采集实际纹理格式与上传记录。
