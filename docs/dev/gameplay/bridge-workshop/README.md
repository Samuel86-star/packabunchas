# 陨石立交 · 研发接入

[玩法入口](../../../game-design/gameplay/bridge-workshop/README.md) · [产品状态规格](../../../game-design/gameplay/bridge-workshop/planning/ui-states.md) · [美术交付](../../../game-design/gameplay/bridge-workshop/ui-art/README.md) · [验收记录](../../../review/gameplay/bridge-workshop/README.md)

[两档认可稿与研发交接](ui-handoff/README.md) · [隔离存档嵌入试玩](../../../../demo/tools/bridge-workshop-preview/index.html)

下文记录既有独立手势原型。新目标界面的行为、资源和验收以两档交接及当前产品规格为准。

## 环形船坞隔离构建

B01–B04 在同一宿主按路线内进度解锁。规则沿用一期参数化体素模型，原生工作台按 320／390 两档绘制，草稿由船坞版本化存档管理。研发入口和小屏录屏复现命令见[大厅立交验收](../../../review/home/bridge-save/README.md)。

## B01／B04 独立微信试玩接入

目标宿主为 `spikes/wechat-bridge/` 生成的独立微信小游戏预览。`game.js` 是微信入口，`browser-harness.html` 用同一 CommonJS 构建提供 Chromium 宿主；不直接编辑 `preview/`。正式主线、旧 `demo/bridge-workshop/` 原型和其他宿主的存档均不迁移到本试玩。

- `session.js` 持有目标会话、试跑历史分离、提示账本、坏档恢复槽和幂等完成登记；规则仍由 `demo/phase-one/bridge.js`、`bridge-levels.js` 与 `voxel-rules.js` 提供。
- `geometry.js` 复用真实面拾取和双指旋转数学；`layout.js` 固定两档认可坐标；`presentation.js` 从真实占格绘制体素、双路、幽影、冲突、计数、文案和按钮状态。整页认可图不进入运行包。
- `runtime.js` 负责微信触摸、跨区持握拖影、双路试跑动画与输入锁。试跑上层阶段使用上层视图、下层阶段使用下层视图，结束恢复原观察；试跑开始的全部新手势（含空白转镜头）被拦截，跨结果松手也不补触发。菜单、三步说明、返回练习、生命周期和资源加载沿用同一入口。320 选中构件中心为 428、转正触区为 `(x,442,w,44)`；390 选中中心为 675，避免构件面覆盖按钮。单件和多件托盘均按选中槽位生成独立转正按钮。
- 存档按 `packabunchas.wechat.bridge-preview.v1.<level>` 分关隔离。瞬时幽影、未提交转角、按压和浮层不入档；坏档先备份读回再允许覆盖，写入失败静默留待补写。
- 首次具体一步免费；同签名回看免费。分享、广告与奖励恢复只有可注入账本测试，真实宿主能力未接入、未验证。

> 下述微信原工程的命令属于历史复现。原文件可从 [保护标签归档](../../../maintenance/repo-cleanup-audit.md#查阅归档) 取回。

```sh
node spikes/wechat-bridge/build.mjs
node --test spikes/wechat-bridge/*.test.mjs
python3 -m http.server 8781 --bind 127.0.0.1
# 另一终端：真实 CDP 触控和两档采图
node spikes/wechat-bridge/touch-regression.mjs
node spikes/wechat-bridge/capture.mjs
python3 spikes/wechat-bridge/compare-evidence.py
```

浏览器默认入口为 `http://127.0.0.1:8781/spikes/wechat-bridge/browser-harness.html?safe=34&level=bridge:04`，390 使用 `safe=0`。无仓库 Playwright 依赖时，通过 `PLAYWRIGHT_CORE` 指向临时 `playwright-core`，通过 `CHROMIUM_EXECUTABLE` 指向缓存 Chromium；`BRIDGE_URL` 可覆盖宿主地址。完整运行图、逐帧状态、并排和触控报告默认写 `/tmp/bridge-workshop-runtime/`，使用 `BRIDGE_SCREEN_DIR` 可改路径。资源映射、字体、OFL、字形和主包预算由 `resources.test.mjs` 核验。

## 规则与事务边界

复用 `demo/fusion-lab/bridge.js` 的形状、24／24／12姿态、全体积碰撞、双层正交寻路。下层北→南走空格，上层西→东走实体；三件必须全用。磁力夹具暂持，不模拟连续插入、重力或承重。每次90°旋转是一个历史动作，反向转由原刚体变换推导，不增加镜像或拆分能力。

几何内核已抽为关卡无关的 `demo/fusion-lab/voxel-rules.js`（姿态枚举、碰撞、寻路、巡检、拒绝分类全部按构件表＋棋盘边界＋通路定义参数化），`bridge.js` 是其上的一个关卡薄壳；本关的呈现性数据（目标带、提示规则文案、配色、存档键、格位名）集中在 `demo/bridge-workshop/level.js`，workshop 外壳从该文件读取。本关提示解集由 `node demo/tools/generate-bridge-solutions.mjs` 生成到 `solution-data.js`，运行时不枚举解；修改形状或规则后须重新生成并通过完整枚举一致性测试。

`model.js` 持有已提交合法局面与瞬时拖动，并判定非法落位的具体原因（构件过厚／上层没有空间／伸出工作台／和哪件重叠）；`gestures.js` 负责纯几何投影、命中与双指判别；`play.js` 拥有指针集合、捕获、统一RAF动效与保存；`view.js` 动态绘制实际体素和碰撞框，只在窗口尺寸真的变化时重建画布缓冲，每帧复用同一缓冲，并把失败原因画在工作台顶端空处（不遮挡幽影）。无确认态、无旋转弹层。主手指松开完成一次拖放，副手指松开仍可继续持握。

架上旋转即时提交；非法释放不增加放置记录，旋转仍可撤销。已放构件首次持握旋转时从原位置拿起并记录旋转；若最后放错／取消，恢复拖前位置和朝向，并记录一次合法恢复，历史中不保存碰撞或越界状态。拖回抽屉同样是一次独立的撤销：已放构件旋转后收回抽屉，先撤回收回（构件留在架上、保持已转朝向），再撤销旋转，两步都停在合法局面。无旋转的取消保持原局面和原试跑报告不变。观察不计历史；重复试跑同一已检查局面不增加记录。

存档version2延续 `star-bridge-workshop`，兼容读取旧version1及完整撤销历史；旧档缺少 `selected` 选中项时按“未选中”读取，只有写了未知构件名才判为损坏存档；不保存瞬时幽影。`?test` 使用测试键，说明页 `?preview` 使用独立预览键。所有游戏动作共用最多200条撤销快照，截断计数在观察、提交和撤销后保留。状态立即提交，存储按150毫秒合并，松手、取消、退出及后台时刷新；后台结束回弹和落位动画，恢复前台可继续操作。保存失败留在页面，损坏原记录只有明确确认重置后才能覆盖。

视口按实际可用高度及顶部／底部安全区布局；320×500采用紧凑工作台，上下层键并排，底部出口仍完整可见。抽屉缓存只分配抽屉尺寸，背景缓存与主Canvas保留独立缓冲。键盘上下层按钮与触控共用动作入口。

## 设计预览

[母版取景与缩放工具](../../../../demo/tools/gameplay-art-review/bridge-workshop/index.html)使用共用导图规格。运行 `node demo/tests/gameplay-design-atlas.mjs` 将三组图册导到临时目录。维护工具页时可用 `--html-only` 刷新 HTML。
