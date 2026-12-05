# 星际拼客 · Godot 客户端最终定稿执行清单

## 1. 逐条仲裁总表

**本迭代设两个 P0。** 原生船舱老档的主线程扫描，以及微信通关后重进船舱时的错误关牌。微信 P0 阻断该渠道发布。动态大厅优先改六张蒙版，再用真机决定是否改读屏与调色。

基线为 2026-11-28 的 `d7a53219` 加当前未提交工作区。`godot/app/boot.gd`、正式微信 `prepare.mjs` 的 SHA-256 前缀分别为 `9b8fb40c7b8f`、`ed4ae81e887d`。以下用 Godot `4.7.2.stable.official.ed1daf0bf`、独立项目目录和隔离存档；有画面的复验使用 Apple M5、GL Compatibility、实际 `390×844`。定级针对当前可排工作。本次跑到正式微信 staging、伙伴图集回归和无宿主 Godot 流程；完整发布 PCK、实体微信宿主、手机 RSS 与 GPU 计时待验。比对材料为[壳层原报告](godot-shell-architecture-performance-2026-11-28.md)、[大厅原报告](godot-home-rendering-2026-11-28.md)、[复核意见书](godot-review-audit-2026-11-28.md)。

| 编号 | 仲裁结论 | 最终定级 | 源码或独立实测依据 |
|---|---|---|---|
| S-1 | 同意 | P0 | 同一 60 关原生隔离档，冷扫描 **559.3 → 14.6 ms**，两次均识别 60 关且 `damaged=false`。共享资源拆分后原正式 prepare 确实退出 1，另有伙伴图集测试依赖旧格式。[扫描](../../godot/app/home_journey.gd#L114) · [正式导出](../../godot/export/wechat/prepare.mjs#L88) · [伙伴测试](../../godot/export/wechat/packing-partner-test.mjs#L20) |
| S-2 | 同意 | P0 | 正式微信 staging 产物在无宿主 headless 中走完整通关返厅路径，磁盘 `cleared=[1]`，航线 `current=1` 且报 Nil；加有效性判断后 `current=2`。[释放](../../godot/app/boot.gd#L930) · [错误读取](../../godot/app/boot.gd#L951) |
| S-3 | 部分修正 | P1 | 同一轮复现 `paused=true/board_active=true`、星图写失败通知 1 次、原位取消后已进盘。返航光晕重复缩放也成立，局部坐标裁剪对目前四个零中心调用只会漏剔除。[后台](../../godot/app/boot.gd#L1336) · [回执](../../godot/app/boot.gd#L689) · [输入](../../godot/scenes/route/route_map.gd#L277) · [光晕](../../godot/scenes/route/station_route.gd#L529) |
| S-4 | 同意 | P1 | 原生船舱／星图冷进同步加载；微信船舱已有逐帧读图、伙伴预热和离站回收，应保持不同加载所有者。[船舱建盘](../../godot/app/boot.gd#L845) · [微信分帧读图](../../godot/app/boot.gd#L1474) · [星图动态贴图](../../godot/scenes/star-chart-puzzle/chart_art.gd#L80) |
| S-5 | 部分修正 | 不做 | 单改最终 `copy_mode=1` 关闭。同一布局函数算得常见两档覆盖 100%，但 `720×1800` 为 92%、`960×1280` 为 75%，不支持“所有竖屏恒为 100%”。[舞台适配](../../godot/shared/portrait_layout.gd#L8) · [调色矩形](../../godot/app/boot.tscn#L38) |
| S-6 | 同意 | 不做 | 关闭“仅合批虚线”独立票。灯光 setter 仍会使根节点重新绘制底图、路径和徽章，整图拆层保留为有触发条件的 P2。[重绘源](../../godot/scenes/route/route_map.gd#L63) · [根绘制](../../godot/scenes/route/route_map.gd#L341) |
| S-7 | 部分修正 | P1 | 冷进取消或缺星图目录会留下静止大厅；缺船舱地图则进入零关卡航线，均已复现。保留对象再离树可触发空树，普通系统返回已有转场守卫。[进站](../../godot/app/boot.gd#L324) · [加载中断](../../godot/app/boot.gd#L1419) · [禁止取消阶段](../../godot/export/wechat/source/transition.gd#L66) |
| S-8 | 部分修正 | P2 | 返航缺局部有效性检查，聚焦确在消费前；磁盘故障后同一 ID 可重进消费，正常双返回未造成二次消费。`SignalAttempt` 没有复核书建议调用的 `completion_receipt()`。[返航](../../godot/app/boot.gd#L748) · [真实消费契约](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L280) |
| S-9 | 部分修正 | P2 | BGM 与 5 个匿名对象是两条可分离的退出路径。单独线程加载设置场景可复现后者，改为惰性初始化 `_enamel` 后仍是 5 个。12 次卸载后对象数持平。[启动加载](../../godot/app/boot.gd#L180) · [设置依赖](../../godot/scenes/settings/settings.gd#L7) · [音轨](../../godot/app/boot.tscn#L61) |
| H-1 | 同意 | P1 | 六图 L8 后保留错误 `.a`，三项白图测试仍全过；真实 `11.45 s` 帧有 **98,360** 个 RGB 像素错误。改对七个读取点后，四个相位均零差。[天空](../../godot/scenes/home/home_sky.gdshader#L22) · [水面](../../godot/scenes/home/home_water.gdshader#L38) · [小船](../../godot/scenes/home/home_skiff.gdshader#L97) |
| H-2 | 部分修正 | P2 | 两个交互小修可立即合入。水面三处守卫的零权重等价性成立，原报告 9 帧无色差，但一般相位的 GPU 净收益尚无真机数据。[牌匾禁用](../../godot/scenes/home/home.gd#L173) · [偏好入口](../../godot/scenes/home/home.gd#L132) · [反光与光斑循环](../../godot/scenes/home/home_water.gdshader#L50) |
| H-3 | 部分修正 | P2 | 应在 HOME 阶段仲裁，且必须修复调用顺序。桌面低功耗模式在 750 ms 内仍执行 111 次 `process_frame`、绘制 0 帧，未观察到逻辑等待停摆。[入厅顺序](../../godot/app/boot.gd#L1288) · [扫描等待](../../godot/app/boot.gd#L1253) |
| H-4 | 同意 | 不做 | 关闭三张独立微优化票。原桌面星尖 P99 为 150→154 µs，四贴片裁剪已有色差，货船只在 `157×88` 移动贴片内走 16 段计算。[星尖](../../godot/scenes/home/home_sky.gd#L212) · [角色过滤](../../godot/scenes/home/home_actors.tscn#L116) · [货船](../../godot/scenes/home/home_skiff.gdshader#L41) |
| H-5 | 部分修正 | P1 | P1 排 GPU 抓帧。4 个相位分别可见 2／2／3／2 个显式拷贝节点；实测水域直采底图、把最终调色移到动效前都改变画面。[主拷贝和站灯](../../godot/scenes/home/home_water.gd#L41) · [最终调色](../../godot/assets/lobby-lighting.gdshader#L15) |
| H-6 | 部分修正 | P2 | 单个牌匾片元确有 16 次显式纹理采样，运行时确有 5 个材质实例。五矩形合计约占设计核心 6.55%，离线预计算仍须支持动态金边、按压和扫光。[采样](../../godot/assets/plaque-finish.gdshader#L17) · [五个矩形](../../godot/scenes/home/home.gd#L11) |
| H-7 | 部分修正 | P2 | 聚焦签与弹窗绘制确有分配。固定 60 步/秒时，Home 和设置卡各静置 120 帧均重绘 0 次；一次按下再松手产生 10 次 Home 重绘。[标签](../../godot/scenes/home/home.gd#L242) · [字形](../../godot/shared/canvas_text.gd#L29) · [纸面](../../godot/shared/paper_dialog.gd#L63) |

## 2. 重点核验与分歧裁决

**S-1、S-2、S-4 · 构建契约和渠道边界。** `sync_assets.mjs:261–274` 当前把地图的 10 个纹理引用写进规则目录。`home_journey.gd:106–129` 对无档先返回，对已有 section 才新建 Attempt；`packing_attempt.gd:26` 再加载同一目录。归因限于冷进或摘要变脏后的老档扫描，559.3 ms 是本次桌面单次观察值。规则资源须保留 `boards`、`p01` 和 `levels`，地图资源须有 `layers` 和 `levels`。当前 `packing_route.gd:90` 在缺地图时回退到旧混合目录。共享资源拆开后这个回退会指向纯规则，必须随拆分处理加载失败。[生成](../../godot/tools/sync_assets.mjs#L261) · [地图读取](../../godot/scenes/packing/packing_route.gd#L87) · [Native 测试契约](../../godot/tests/packing_motion_test.gd#L566)

- 用实际 `prepare.mjs` 做三次独立 staging：现状退出 0；只拆源 catalog 后退出 1，错误为 `Unexpected packing catalog layout`；直接分发共享产物、移除二次切割后退出 0，`owners.json` 中 `catalog=core, map=packing`。`packing-partner-test.mjs:20–24` 是第二个旧格式解析器；改为解析纯规则后实际通过 **60 boards、4,608 个姿态/状态检查、146 张图集**。`packing-export.mjs` 消费规则中的 `boards`，保留其烘焙检验；原生资产清单是 `assets/manifest.json`；正式 prepare 删除该文件，另产 `owners.json`。正式 `build.mjs:43–48` 再导出整包、按 owners 拆 PCK，须在最终包核对规则和贴图归属。smoke 工程不含船舱航线，只能验证自己的导出范围。[PCK 分包](../../godot/export/wechat/build.mjs#L43)[分包规则](../../godot/export/wechat/ownership.mjs#L24) · [伙伴回归](../../godot/export/wechat/packing-partner-test.mjs#L20) · [图集生成](../../godot/export/wechat/packing-export.mjs#L37)
- 微信正式 staging 的无宿主流程走了「P01 通关→航线→大厅→再进船舱」。有档且 `_packing_attempt.cleared` 时，`:951` 在 `set_progress()` 前中断。`cleared=[1], current=1`，进程退出码仍为 0；修复副本 `cleared=[1], current=2`。据此升为**微信发布 P0**：关键返厅路径会把玩家送回错误关牌，修复可用现有 `_board_visible()`；未观察到存档被覆盖或进程崩溃。[进度回填](../../godot/app/boot.gd#L774) · [触发点](../../godot/app/boot.gd#L951)
- Native 首盘先排船舱和星图，资源清单包括运行时按路径读入的贴图。微信 `boot.gd:845–892,1474–1501` 已在分包挂载后分帧读图、预热伙伴，并在站内回航线时保留部分资源、离站时才回收。新增通用预取会与这些路径争用内存和启动时机；星图不能因此套用船舱的微信预热清单。Native 离站撤销待进请求、失效旧请求的完成回调并释放已持有资源；不要假设在途引擎请求可直接取消。[微信回收](../../godot/app/boot.gd#L1455) · [已有线程轮询](../../godot/app/boot.gd#L180)

**S-3、S-5、S-6、H-4 · 输入、回执与几何。** 原生隔离档注入星图消费写失败，首次仍收到通知，恢复写入再消费成功，累计通知仍为 1。通过真实视口投递原位取消，棋盘已可见；微信无动效状态下失焦，棋盘仍 active。这三条以操作后的状态和通知次数判定。

`station_route.gd:548–560` 的四个半径和弧宽已在局部缩放画布内，重复乘 `_unit` 成立。`_glow` 的可见性判断确实用了两个坐标系，但当前四次传入 `Vector2.ZERO` 且半径为正，比较不能把这四个光晕误剔；父绘制器已按徽章中心先做一次屏幕范围筛选。[父层裁剪](../../godot/scenes/route/route_map.gd#L352)最小改法是局部光晕用局部半径绘制，若要剔除则在调用方用屏幕中心和变换后的半径。保留其余传世界坐标的光效。[光晕实现](../../godot/scenes/route/station_route.gd#L525)

以真实 `PortraitLayout.fit` 投影 `Rect2(0,-176,720,1656)` 并与逻辑视口相交，第 1 节的四档数据均按无额外安全区计算。92% 和 75% 是对“100%”的几何反证，不能推出 GPU 时间收益。关闭矩形替换、仅合批虚线、星尖缓存、货船距离平方和四角色硬裁五项。本轮也没有驱动级证据把角色边缘差唯一归因于 Mipmap；追踪到角色 draw 超预算后再考虑带留白、枢轴和同层序的离线紧裁。航线若确属 CPU 瓶颈，另票分离灯光叠层，同时保住桥上／桥下遮挡。[舞台变换](../../godot/app/boot.gd#L126) · [地图静动绘制](../../godot/scenes/route/station_route.gd#L288) · [原裁剪差分（审查时 L201）](godot-home-rendering-2026-11-28.md)

**S-7 · 微信转场有实际恢复缺口，也有尚未通过正常输入触发的边界。**

| 路径 | 独立结果 | 最小裁决 |
|---|---|---|
| 挂载失败 vs. 挂载成功后进入失败 | `station-packs.js:47`、平台 `mount()`、Boot `:338` 已处理普通挂载失败。对隔离正式产物移走星图目录，真实入口得到 `motion=false, notice=false, stage_vis=true, travel=false`。另在船舱 staging 只移走 `map.tres`，先后报缺 `layers` 和从 Nil 读 `id`，最终 `packing=true, levels=0, stage_vis=false, notice=false`。 | `_enter_station` 透传两站入口的 `bool`。挂载成功但建站失败也走提示及大厅恢复；船舱地图数据无效要让 `load_route()` 明确返回失败并回收半建节点。[入口](../../godot/app/boot.gd#L324) · [船舱放入场景树](../../godot/app/boot.gd#L759) · [宿主挂载](../../godot/export/wechat/host/station-packs.js#L47) |
| 冷启动加载动效中，玩家进站后取消 | 分帧加载在 `:1422` 遇正在旅行而退出；探针得到 `home=true, motion=false, travel=false, loading=false`。再次成功进站、按正常返厅加载可恢复。 | 转场收尾后，在仍属同一大厅、无路线且无动效时，触发一次恢复。沿用 `_wechat_motion_loading` 防并发，并对被中止的旧任务在释放标记后复查一次；取消不弹错误提示。[动效加载](../../godot/app/boot.gd#L1404) |
| 暂停等待中释放或移出树 | 正常 pause/resume 能继续。`queue_free()` 未复现 Nil；`remove_child(boot)` 且继续持有该实例，重入循环在 `:1376` 访问空树，调用者还会往下走。 | 将等待结果返回给外层；失效后退出整条操作。当前没有普通导航卸载 Boot 的复现，作为同一入口的生命周期防护。[等待](../../godot/app/boot.gd#L1374) |
| 跨帧读 `_station_route` / `_packing_route` | 进入时 `:313,434,817` 有状态检查，`mark_target_loading()` 禁用返回，系统返回转交转场，返厅入口拒绝并行旅行。`:456,832` 的使用仍缺跨帧身份复检，本轮未证明按钮连点就能清空路线。 | 等待前记录对象、站点和关号，恢复后复检仍是当前可用路线，再读 `level_state`。保留原有转场互斥，仅收一次遮罩。[进盘](../../godot/app/boot.gd#L443) · [系统返回](../../godot/app/boot.gd#L1308) · [目标锁定](../../godot/export/wechat/source/transition.gd#L66) |

**S-8 · 消费和聚焦需要分开判定。** 正常来源仅在 `letter_pending` 时调用 `close_letter()` 并同步发信号。`close_letter()` 即使保存失败也会返回字典。模型的 `consume_receipt(id)` 已拒绝错误 ID、空 ID、仍开信和重复消费，保存失败会回滚消费位。路线演出另外检查站点、关号、首通和本次已播 ID。隔离路径分别阻塞「关信与消费均写失败」和「仅消费写失败」：磁盘的 `pending` 分别为 `true/false`，两者 `consumed=false`，移走故障后重进都以原 ID 消费成功。正常第二次系统返回回大厅；`390×844` 下聚焦前后均夹在同一滚动边界。可证实的是**会提前调用聚焦**，没有证实进度丢失、双发奖励或必现画面跳动。[信件退出](../../godot/scenes/star-letter-weaving/signal_board.gd#L1091) · [模型](../../godot/scenes/star-letter-weaving/signal_attempt.gd#L280) · [重进恢复](../../godot/app/boot.gd#L732) · [路线验收](../../godot/scenes/route/station_route.gd#L144)

保留普通退出，对失效／非星讯路线和隐藏棋盘直接返回。首通副作用使用现有 `firstClear`、`get("completionId", "")` 和模型消费结果，只在持久化成功后聚焦、演出。保持 `set_active` 先于演出，使 `celebrate_signal_return()` 的现有活动态检查仍成立。与星图独立测试，两个 Attempt 的收据接口不同。

**S-9 · 将退出告警定位到最小路径。** 同版本、独立进程、`--headless --verbose`。空工程探针、同步加载并使用 `PaperDialog._enamel`、单独实例化设置卡均无残留。Boot 进入大厅后立即退出出现 1 个 `star-voyage.mp3`、1 个 `AudioStreamPlaybackMP3` 和 5 个匿名 `RefCounted`。先停两个播放器和点击音再释放，MP3 与 playback 消失。另等 450 ms、清空 `_enamel`，匿名 5 个仍在。[播放器归属](../../godot/app/boot.tscn#L61) · [播放及渐变收尾](../../godot/app/boot.gd#L1191) · [静态纹理](../../godot/shared/paper_dialog.gd#L11)

无需启动 Boot，单独 `load_threaded_request(settings.tscn)` 或线程加载 `settings.gd` 均重现 5 个，单独线程加载 `paper_dialog.gd` 重现 2 个；先在主线程加载并持有 `settings.gd`，再线程加载场景为 0。把 `_enamel` 改为首次绘制才初始化仍为 5。连续 12 次线程加载、释放设置场景，弱引用每轮失效，三次计数均为 1,505 个对象，退出仍为 5 个。**BGM 所有者已定位；匿名对象已缩到首次线程加载设置脚本及其依赖，单个引擎对象的分配点未定位。** 现有证据支持测试收尾和可重复性监测，不支持把 `_enamel` 判为增长性泄漏，也不支持仅为消除日志将设置场景移回主线程。`boot.gd` 的 1,517 行是维护背景；本轮只统一实际出错的入口守卫与测试，不启动五站 Adapter 重写。

**H-1、H-2 · 白图测试可保持通过，同时所有蒙版都画错。** 复核涉及的三套夹具分别为全白 `2×2`、`4×4`、`1×1` RGBA，现有断言检查时序、材质参数、运动轨迹和可见性。仅把实际六图改为 L8、故意保留七处 `.a`，三项 headless 测试皆退出 0。真图正反对照中，错误版四相位各有 97,764–98,931 个像素不同；正确 `.r` 版四相位均为零，完整大厅纹理监视值 **56.84 MiB**。要补的是会被错误通道实际打红的像素断言，仅换掉白图或查看 uniform 均不够。[天空夹具](../../godot/tests/home_sky_test.gd#L40) · [水面夹具](../../godot/tests/home_water_test.gd#L30) · [小船夹具](../../godot/tests/home_skiff_test.gd#L19)

- 正式 prepare 已关闭图片 Mip，并分别缩小两张水面蒙版和三张天空蒙版；`skiff-return-water.png` 漏出蒙版正则，当前 46,169 字节未触发 `>60000` 的有损选择。把六张列为显式无损数据纹理，保持各自尺寸预算。smoke 的 `lossy` 与 `etc2` 准备均实际成功；前者只对两张水面图另外关 Mip，后者将回程船蒙版强制 `compress/mode=2`。两条导出链均要检查 **最终产物**，不可用原生节约的 MiB 推算微信收益。[正式参数](../../godot/export/wechat/prepare.mjs#L63) · [smoke 参数](../../godot/export/wechat-smoke/prepare-project.mjs#L73)
- 水面 `displacement_blend==0`、`startup_blend==0` 能跳过零贡献项；`warm_alpha==0` 只应跳过六个反光中心的循环，21 条泊位光条仍可能有贡献。可随单通道工作做低成本 A/B；交互两处修复无需等 GPU 结果。[位移与光条](../../godot/scenes/home/home_water.gdshader#L39) · [减少动态效果采样](../../godot/scenes/home/home_motion.gd#L46)

**H-3 · HOME 判定要和进入时机同时修。** `_show_home()` 先 `show()`、`_sync_home_activity()`，再 `_set_phase(Phase.HOME)`。只给原 Diff 加阶段条件，首次到厅可能一直没有第二次仲裁。将低功耗策略单独在 HOME 阶段提交后刷新，设置开关、出入站、弹窗、失焦及退出时归还之前的 OS 状态。保留微信宿主现有帧调度。桌面同一程序关闭／开启／再关闭时，750 ms 内 `process_frame/绘帧` 为 **92/92、111/0、92/92**，连续等 5 个逻辑帧分别用 **35.45、34.46、36.80 ms**。`await process_frame` 和 `await frame_post_draw` 要分开测试，后者若依赖新画面应先使画面失效；手机调度和触摸到显示延迟仍需门禁。[到厅](../../godot/app/boot.gd#L1280) · [帧等待](../../godot/app/boot.gd#L1386) · [微信已设 OS 模式](../../godot/export/wechat/source/platform.gd#L127)

**H-5 · 能构造局部水面替代方案，直接改变合成顺序不等价。** 真实节点顺序为 `Backdrop → HomeMotion → SceneCopy → LobbyLighting → Home`。HomeMotion 内部天空先画，水面在船、车和上层窗灯之前；车站前景灯被移到车之后。`2.74/9/11.45/27.45 s` 的可见 BackBufferCopy 数依次 `2/2/3/2`，第三个是亮起时的 `76×60` 前景站灯。另外两个分别覆盖设计舞台 `942×1670` 与整视口，三个矩形的设计面积不能直接相加为手机带宽。这里统计显式节点；TBDR 实际 store/load、片外带宽和 GPU 毫秒须由驱动捕获。两个原报告都已记录读屏，本次新增的是同帧核算及替代方案的反例。[合成顺序](../../godot/scenes/home/home_motion.tscn#L52) · [站灯重排](../../godot/scenes/home/home_motion.gd#L31) · [启闭](../../godot/scenes/home/home_water.gd#L151)

| 隔离 GL 试验，`390×844`、种子 `7142` | `11.45 s` 对基线的 RGB 差异 | 最终取舍 |
|---|---:|---|
| 相同构建同相位重画 | 0 像素 | 用相同镜头、相位和纹理配置比对各方案。 |
| 仅在水域蒙版内且 `y≥770` 将原屏幕底色换成 `texture(dock,dock_uv(UV))`，保留其余算法和灯光 | 6,155 像素改变，其中 4,341 个像素的最大通道差超过 `2/255`，峰值 `70/255` | 天空蒙版在 `y≈538` 已截止，下方在该层序确有机会从底图重建。但现有 backdrop 用带 Mip 的过滤，Shader 的 dock sampler 用 `filter_linear`，还有画布投影和像素中心约束。先证明重建的底色等价，再移除 copy；当前对照只验证了直采方案。 |
| 将最终调色移到背景之后、所有动效之前，模拟只调静态背景 | 56,137 像素改变，其中 51,219 个超过 `2/255`，峰值 `38/255` | `lobby-lighting` 根据实际合成色的亮度、冷暖、植物色和位置作非线性调整。不接受“90% 静态”作为整屏烘焙的依据。静态底图可做对照样张；若要删除最终读屏，必须同时解出动态区域成色。 |

五盏桥／楼灯不能当成一种普通叠加。`home_water.gdshader:19` 的 `(270,414)`、`(691,498)` 位于天空可能覆盖的高度，另三盏在下方。正光为 `dst + (1-dst)*光色`，负光是对目标色逐通道乘暗；普通加法或单色透明度无法通用复现。若抓帧证实值得投入，可试局部乘法与加法按原顺序组合，另核对中间缓冲量化、暗相位与额外 draw 的代价。独立的车站暖光须继续以车后的实时结果作为合成目标。[天空上界](../../godot/scenes/home/home_sky.gdshader#L17) · [水面和桥灯](../../godot/scenes/home/home_water.gdshader#L72) · [前景灯公式](../../godot/scenes/home/home_water_lamps.gdshader#L15) · [最终调色](../../godot/assets/lobby-lighting.gdshader#L15)

**H-6、H-7 · 按实际绘区与重绘频率计价。** 牌匾为场景自带 1 个材质加代码创建 4 个，运行时实例 ID 各异。单片元源代码为 `1 + 4×3 + 3 = 16` 次显式纹理采样，五块矩形总面积 `60,344 / (720×1280) ≈ 6.55%`。这些口径均不能换算为硬件访存次数或全屏每像素 80 次采样。即使轮廓与投影在原图坐标中静态，`amber` 同时影响面釉和金属，`press`、`sweep` 依赖 `face`，五站还有两档 `inset`、带 Mip 的缩放和独立文字。先在单块牌匾试原图加预计算的轮廓／阴影通道；“单张成品、一次采样”没有等价证明。若节省的 GPU 时间不足以覆盖两档材质衍生、更新母版时重烘和额外纹理内存，保留原 Shader。[材质创建](../../godot/scenes/home/home.gd#L88) · [动态调色](../../godot/assets/plaque-finish.gdshader#L36)

`home.gd:242` 无焦点时直接返回，有焦点才创建 `StyleBoxFlat` 和调用 `ink_bounds()`。后者逐字形求界，调用 `font_render_glyph` 不能证明每次都重新光栅化。`PaperDialog.rounded()` 由设置卡绘制路径调用；120 个静止逻辑帧内卡片绘制 0 次，一次 `update_values` 后 1 次。`home_sky.gd:51,246` 的 4,096 次 `set_pixel` 在每个新天空实例首次配置时执行；微信离站释放、返厅重建时可再发生。仅在手机按压或返厅分段计时显示热点时，按文案/字体/字号/密度缓存字形边界或导出同像素光晕；不全局缓存含按压色和透明度的可变纸面样式。[设置重绘](../../godot/scenes/settings/settings.gd#L177) · [字形求界](../../godot/shared/canvas_text.gd#L29) · [天空初始化](../../godot/scenes/home/home_sky.gd#L47)

## 3. 最终定稿执行清单

下表代码路径以 `godot/` 为根。Batch 1 可开始实施，同一票有实体门禁时，代码合入与渠道放行分别验收。本文交付仲裁和排期，所有修复对照均在临时副本完成。

### Batch 1 · 立即合入（上线前／本迭代）

| Ticket | 目标文件与最小改动 | 必须同步的测试／导出 | 验收标准 |
|---|---|---|---|
| **B1-01 · P0 Native 老档扫描与目录拆分**（S-1） | `app/home_journey.gd` 在一次扫描内持有 `JSON`。`tools/sync_assets.mjs` 生成无贴图规则 `assets/packing-route/catalog.tres`、带贴图的 `map.tres` 及 `assets/manifest.json` 中的两条生成记录。`packing_route.gd` 校验真实地图加载结果，和 B1-04 对齐失败返回。保留旧档验证。 | `home_journey_test`、`home_journey_boot_test`、`packing_route_test`、`packing_motion_test`；删除 `export/wechat/prepare.mjs` 二次切割，修 `packing-partner-test.mjs`，验证 `packing-export.mjs`、`owners.json` 与 `build.mjs` 的最终 PCK 分组。 | 同档 0/1/10/60 关、长历史、相邻坏档，核对 `active/pending/next/saved/cleared_count/damaged` 与原档字节。真实入口冷启和返厅分开计时。正式 staging、图集回归通过；挂载船舱前 core 可独立读规则且不含地图贴图。 |
| **B1-02 · P0 微信船舱重进与 P1 后台停用**（S-2、S-3） | `app/boot.gd` 以 `_board_visible(_packing_board)` 保护回填，用有效 Home 触发 `_sync_home_activity()`，让各棋盘独立处理失焦。 | `export/wechat/tests/packing_perf_flow.gd` 在已有退出后补再次进站；`packing_route_test`、`lobby_navigation_test` 增加无 motion 的暂停/恢复、拖拽中断。正式包走现有宿主适配器。 | P01 首通／重玩后两次返厅重进均为 P01 complete、P02 current。拖拽中切后台清触点，恢复松手不提交。日志无 Nil；本轮两处修复的 staging 对照已得到 `current=2, paused→active=false`。 |
| **B1-03 · P1 星图消费、P2 星讯返航**（S-3、S-8） | `app/boot.gd` 星图以 `ChartAttempt.consume_receipt()` 的结果驱动通知，移除重复的 `_chart_return_consumed`。星讯单独加棋盘可见／站点身份守卫，普通退出照常，成功消费后才运行首通聚焦和演出。 | `chart_attempt_test`、`chart_board_test`、`signal_attempt_test`、`signal_board_test`、`station_routes_test`。使用隔离 `.tmp` 写失败和重启，不变更存档格式或导出。 | 星图首次失败通知 0 次，恢复后累计 1 次。星讯空收据、错 ID、重复返回无首通副作用；失败后仍可返回、重启或重进，以同一 ID 只成功消费一次。 |
| **B1-04 · P1 微信进站失败与取消后恢复**（S-7） | `app/boot.gd` 贯通进入成功值；`scenes/packing/packing_route.gd` 校验目录和地图，失败释放临时节点。转场结束统一恢复仍在大厅的动效。等待返回存活/身份结果，失效即退出该操作。 | `export/wechat/tests/qa_flow.gd` 或 `long_flow.gd` 补取消和进入失败；正式 staging 注入分包失败、挂载成功但缺场景／目录；补独立 remove/free 挂起用例。 | 成功只建一站；取消无错误提示、动效恢复一次；资源失败有一次提示、可重试；整个过程中不得留下空路线、卡住遮罩或已释放节点回调。 |
| **B1-05 · P1 大厅六张蒙版**（H-1） | `tools/sync_assets.mjs` 保留源母版，以原 alpha 生成六张无损 L8 运行图和哈希，六张运行图的 `.import` 关闭 Mipmap 并避免有损压缩。同步 `home_sky/home_water/home_skiff.gdshader` 的 2+3+2 个分量，其他图保持原采样契约。 | `home_sky_test`、`home_water_test`、`home_skiff_test` 保留逻辑断言，另加真实渲染／可区分 `.a/.r` 的暗、中灰、亮样本断言。改正式 `prepare.mjs` 的蒙版名单，核对 smoke `prepare-project.mjs` 两档，明确排除不合格压缩。 | 同尺寸原 alpha 与派生灰度逐像素一致；忘改任一读点能使其覆盖场景失败。整个取景范围含上扩展接缝、去返航、泊位静光、车上站灯；两种比例的视觉及实体通道门禁通过。 |
| **B1-06 · P2 取消手势、光晕与牌匾反馈**（S-3、H-2） | `scenes/route/route_map.gd` 优先处理取消；`station_route.gd` 修四个局部半径与弧宽。`scenes/home/home.gd` 禁用时归位，显式接受减少动态偏好；`app/boot.gd` 在开放输入前及偏好更改时下发。 | `station_routes_test`、`lobby_navigation_test`、`home_interaction_test`、`home_motion_test`。保留直接 `motion.set_reduced()` 的既有测试契约；导出路径无格式改动。 | 原位取消／拖动取消／正常释放进关次数 0/0/1；390 与 720 逻辑宽度光晕/徽章比一致；持按或回弹时禁用立即归位，未挂 motion 时减少动态效果仍只变色。 |

### Batch 2 · 真机 Profiler 后或下个里程碑推进

| Ticket | 目标文件与最小改动 | 必须同步的测试／导出 | 验收标准 |
|---|---|---|---|
| **B2-01 · P1 原生首盘预取与缓存寿命**（S-4） | `app/boot.gd`、`packing_board.gd`、`chart_board.gd`、`chart_art.gd`。只为当前 Native 航线预取首盘及动态图片；处理成功、失败、退站和过期请求。顺测五站访问后仍存活的隐藏棋盘，峰值确实超预算时再试离开星图释放视图。 | `packing_motion_test`、`chart_board_test`、`lobby_navigation_test`；验证微信 `packing_perf_flow`、正式 owners 无新增 core 棋盘依赖。 | 冷进即点、等候再点、连点、预取中退站／切后台、失败重试，至多建盘一次。分记等待、建盘、首个可操作帧和内存，回收方案同时守住热重进时间与半盘恢复。 |
| **B2-02 · P1 大厅 GPU 抓帧；P2 牌匾与水面守卫试验**（H-5、H-6、H-2） | `scenes/home/home_water.gd`、`home_water.gdshader`、`home_water_lamps.gdshader`、`assets/lobby-lighting.gdshader`、`assets/plaque-finish.gdshader`。依次单变量测水面三守卫、读屏分层、单牌预计算。 | `home_water/home_motion/home_interaction_test` 与真实 GPU 图像。若产生派生素材，同步 `tools/sync_assets.mjs`、清单、微信两套导入及认可母版的对照。 | 逐 pass 得到可归因且大于重复测量波动的收益，记录每种方案费用和像素差；守住亮暗相位、车前车后、牌匾五种焦点与按压状态。没有收益即关闭相应候选。 |
| **B2-03 · P2 Native 静态大厅功耗**（H-3） | `app/boot.gd` 在 HOME 提交后、状态/偏好切换和退出时维护低功耗开关所有权。仅针对原生静态大厅。 | `home_motion_test`、`home_interaction_test`、`home_journey_boot_test` 和门禁 ⑤；对照 `export/wechat/source/platform.gd` 的宿主策略。 | 五站摘要仍完成；减少动态、弹窗、恢复、已按下手势均能刷新；进站和离开 Boot 归还原值。通过 15 分钟电量／延迟 A/B 再启用。 |
| **B2-04 · P2 局部脚本与重绘归因**（S-6、H-7） | `route_map.gd`、`station_route.gd`、`home.gd`、`shared/canvas_text.gd`、`shared/paper_dialog.gd`、`home_sky.gd`。真机若指向航线根绘制则分静／动层；若指向标签或返厅初始化，再分别试字形缓存、固定形状或等价光晕贴图。 | `station_routes_test`、`home_interaction_test`、`settings_test`、`home_sky_test`；只在新增运行资源时同步生成及微信清单。 | 同视口、同关牌测根绘制次数、自耗时和整帧 P95/P99，测一次按压与一次微信返厅。需保住动态桥下渐隐、标签双轴居中、透明度与现有光晕边缘。 |
| **B2-05 · P2 测试收尾与跨站维护**（S-9） | 优先在 Boot 测试 teardown 停音轨、释放节点、待帧后退出；如实保留匿名残留基线。待扩站时先统一有差异的返航/释放契约。可随存档迁移将各站只读进度摘要归回 Attempt，单独量测 `HomeJourney` 写入与回读。 | `boot_test`、`home_settings_layout_test`、`home_journey_test`、`home_journey_boot_test`，以 `--verbose` 运行；涉及写盘则覆盖坏档、过期写入、故障及重复恢复。 | MP3/playback 残留与匿名对象分别统计，重复卸载对象不递增。仅在已证实增长或持有大资源时处理生产生命周期；无证据时不引入全站接口或改存档契约。 |

### Batch 3 · 正式关闭／不投入工时

| 关闭项 | 目标文件与裁决 | 测试／导出 | 重新立项的条件 |
|---|---|---|---|
| **仅改 SceneCopy 为矩形**（S-5） | `app/boot.tscn` 保留现状；覆盖率与安全区相关。 | 不改。保留标准／长屏及边缘画面对照。 | 新设备抓帧证明这次 copy 可独立省下显著 GPU 时间，且所有读屏范围仍有效。 |
| **航线仅合批虚线**（S-6） | `station_route.gd` 不单做 `draw_multiline`。 | 不改。保留桥上/桥下透明度检验。 | 路线拆层后仍由同色虚线提交主导 CPU。 |
| **星尖缓存**（H-4） | `home_sky.gd` 不为桌面十余微秒单立项。 | 不改。保留时序、种子与接缝测试。 | 真机热态 `_draw_core` 对整帧尾延迟有可归因影响。 |
| **货船距离平方微调**（H-4） | `home_skiff.gdshader` 保留线状尾迹实现。 | 不改。保留去返航和细线抗锯齿对照。 | 设备单 draw 成本和编译结果证明确有收益。 |
| **四张角色 `region_rect` 硬裁**（H-4） | `home_actors.tscn` 保留当前绘区；现有参数已有 `8–12/255` 峰值差。 | 不改。保留移动极值、栈桥与遮挡差分。 | 角色片元确认超预算，再比较有边距的离线裁图／图集与额外显存。 |

## 4. 仍需真机／实体微信补齐的硬门禁

以下为本清单建议采用的放行线，尚未取得真机成绩。每轮记录设备、实际分辨率／刷新率、构建、起始热态、样本数。性能包做归因，接近发布的包复核。60 fps 的单帧预算取 16.67 ms。

| 门禁 | 必测平台与场景 | 放行条件 |
|---|---|---|
| **① 微信进出站与落盘** | 实体微信冷启，交替测试 P01 首通／重玩→返厅→重进、拖拽中切后台、进站即取消、分包失败后重试。隔离测试存档复验星图／星讯写失败与重启。 | 重进显示 P02；取消恢复大厅，失败可重试，各路径至多一次进站；无 Nil、无空地图、旧档字节受到保护；星图写失败时成功回执通知 0 次，星讯同一 ID 只成功消费 1 次。 |
| **② 原生老档、首盘与内存峰值** | Mali、Adreno、目标 iOS；0/1/10/60 关、长撤销历史、冷进即点、五站连续巡回三轮。 | 单列扫描、资源等待和首个可操作帧的 P95/P99。60 关扫描若在目标机仍独占超过 16.67 ms，按记录分帧再放行。首盘预取须改善点击 P95 且不推高总体等待；无系统内存终止，返厅占用不随巡回持续增长。 |
| **③ 蒙版数据与画面** | 旧款 Mali/Adreno GLES3、iOS、实体微信 WebGL2，各自用同设备同尺寸的旧包作基线。含 0/中灰/255、上下接缝、返航和站灯相位。 | 三档灰度可区分、遮挡正确。无损等尺寸样本 RGB 零差；导出缩放／设备舍入须逐区域解释并通过画面验收。记录各平台实际纹理格式、峰值与差额，不将桌面节约量作手机硬指标。 |
| **④ GPU 热点与帧预算** | Mali/Adreno 用可用 GLES 捕获，iOS 用系统 GPU 工具；固定 `2.74/9/11.45/27.45 s`，再连续运行多个 48 s 周期。对照水面、站灯、最终调色、牌匾和航线灯光。 | 目标档热态 GPU P95 ≤16.67 ms，同时登记整帧 P99 与超过 33.33 ms 帧占比。每个渲染改动需有超出基线波动的单项收益，且 ROI 像素、层序、点击反馈合格；未取得可靠 GPU 计时的设备不作为该收益的证明。 |
| **⑤ 原生静态大厅功耗与首触** | Android/iOS 固定亮度静置 15 分钟，对照普通动效、减少动态、减少动态加低功耗策略；重复冷启首触、弹窗、切后台及回首页。 | 绘帧和系统功耗实测下降；首触到画面 P95 相对基线增量 ≤1 个实际屏幕刷新周期，零丢触、零跨帧任务挂起。记录前后 3 分钟热态和帧时间；未过门禁保持该策略关闭。 |
