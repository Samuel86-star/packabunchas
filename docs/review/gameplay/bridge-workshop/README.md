# 陨石立交 · 原型与第一批接入验收

[研发接入](../../../dev/gameplay/bridge-workshop/README.md) · [旧设计图册哈希](design-atlas-evidence.json) · [共用开场与专项验收](../../../game-design/gameplay/opening-development.md)

## Godot B01–B04

[原生局内、试跑、回执和双尺寸演出验收](godot/README.md)。

## B01／B04 第一批运行验收

本次基于 `9c2ebe52` 与陨石立交接入改动，实际构建为 `spikes/wechat-bridge/preview/`。Chromium 加载该构建、随包字体与生产资源。[两档实采图与测量记录](runtime/README.md)收录本次阶段验收关键帧、默认视角并排图、四角度红叉、构建与图片哈希。完整 114 帧及逐帧状态可按[研发入口](../../../dev/gameplay/bridge-workshop/README.md#b01b04-独立微信试玩接入)重采，默认输出到 `/tmp/bridge-workshop-runtime/`。

| 修复项 | 复现与结果 | 证据 |
| --- | --- | --- |
| 跨区拖影与落点 | A→`(1,1,0)`、C→`(0,0,0)` 后，B 在托盘、反馈签和工作台持续按抓取点显示。B→`(0,1,0)` 标出三格 A 冲突，取消／松手保持 2/3；A 改放 `(1,0,0)` 后同点合法，松手才 3/3。台上回槽、跨区取消无残留。 | `b04-held-tray-*`、`b04-held-feedback-*`、`b04-03-invalid-*`、`b04-06-legal-*`、`details/b04-held-feedback-*` |
| 试跑观察可见性 | 从整体／上层／下层启动均自动显示当前路线：上层阶段切上层，下层阶段切下层，结束恢复原观察、落层、朝向和坐标。两档均用自然 RAF 播放并保留中间帧；减少动态效果不改变观察且直接出同一结果。 | `trial-overall-*`、`trial-upper-*`、`trial-lower-*`，含 2/3 与 3/3 的上层、下层、诊断／回执 |
| 试跑镜头锁 | 上层和下层演示中横拖空白不改镜头；按住跨结果再松手也不补转。诊断后新起手可转 90°。构件、滑杆、落层和底栏继续锁定。 | `touch-regression.json` 与 runtime 跨结束松手回归 |
| 双路动画与结果 | 2/3 和 3/3 均先演上层、再演下层；中间帧为 450 ms／1100 ms，2000 ms 出结果。减少动态效果直接给同一结果，重复试跑不增加摆放历史。 | `b04-trial-upper-2of3-*`、`b04-trial-lower-2of3-*`、`b04-trial-upper-3of3-*`、`b04-trial-lower-3of3-*` |
| 冲突覆盖层与反馈 | 用当前镜头投影全部候选与冲突体素，取屏幕包围盒右缘加间距定位红叉；靠近工作台右缘时收紧间距，本轮 B04 指定冲突在两档四角度均通过，红叉描边距投影右缘至少 8.3 px，距工作台边界至少 5.3 px。三格赭红虚线与叉位于跟手层上方，390 第二行显示当前朝向与实际落层；320 保持一行。合法绿勾沿用原逻辑。 | `b04-invalid-0deg-*`、`b04-invalid-90deg-*`、`b04-invalid-180deg-*`、`b04-invalid-270deg-*` 及 `states/*.json` 的 `conflictBounds`／`candidateMarker` |
| 下层空路与落层色 | 每格按真实投影内缩 0.10 格，形成三个独立深青虚线圈并保留箭头与侧壁；落层选中使用 `#c7d0a8` + 0.22 纸纹，未选中 `#f0dfad`。两档选中区同位置取样中位数为 RGB (211,209,167)，认可稿为 (211,210,168)。 | `b04-00-opening-*`、`b04-02-lower-*`、`layer-up-selected-*`、`layer-down-selected-*` |
| B04 第三层提示 | 开局依次点提示、看关系、免费查看，纸签、虚影和验证动作均为 A→`(1,0,0)`，保持 0/3；B01 仍指向 B，保持 1/2。有效改盘清空旧指向。 | `b04-hint-03-step-*`、`b01-hint-03-step-*` |
| 单件／多件转正 | B01 与 B04 三件托盘的选中件均有独立图文按钮。两档中心、上下缘和侧缘通过；390 精确点 `(182,705)` 恢复初始朝向，转正一次可撤销。320 选中中心为 428、触区 `(x,442,w,44)`；390 选中中心为 675，避免构件面抢占按钮。 | `b04-straighten-*`、`b01-03-straighten-*`、`details/b04-straighten-*`、`touch-regression.json` |
| 底栏、托盘与工作台 | 补齐整块皮革底板、三态按钮、托盘双边框与连续针脚、台面侧壁和落层选中描边。390 托盘角部无裁切感；编号回槽位右下。 | 两档 `00-opening`、`07-ready`、`08-receipt` 及托盘局部并排 |
| B01 定位与堵点 | 首教和观察提示均有「桥头」「入口」圆点与标签，上层箭头在预置 A 上仍可见。B→`(1,0,0)` 试跑后，下层真实堵格出现叉标，不再抬高一层。 | `b01-01-read-*`、`b01-hint-01-observe-*`、`b01-04-blocked-*`、`details/b01-04-blocked-*` |
| 字形与弹层 | 顶部、观察和按钮按两档字号绘制；菜单次按钮恢复浅纸描边，继续游戏保留皮革主按钮，说明关闭键补外框。 | `session-01-menu-*`、`session-02-guide-look-*` 及其余两页 |
| 无预置重玩续局 | 从空存档真实拖 A、C 生成 2/3，菜单重玩到 0/3，撤销回 2/3，再冷启动恢复。两档 `seeded:false`，坐标、朝向和历史一致，无额外界面。 | `session-05-replay-*`、`session-06-undo-*`、`session-07-resume-*` 及对应 `states/*.json` |

实际运行命令与结果：

- `node --test demo/tests/phase-one-bridge.test.js demo/tests/bridge-workshop*.test.js`：59 项通过。
- `node spikes/wechat-bridge/build.mjs`：通过，实际主包 **2,070,801 B / 2,097,152 B**；资源映射、SHA-256、Bridge Journal／Display、OFL 和字形覆盖由 `resources.test.mjs` 核验。
- `node --test spikes/wechat-bridge/*.test.mjs`：60 项通过。
- `node spikes/wechat-bridge/touch-regression.mjs`：两档六组真实 CDP 场景通过，覆盖取消、边缘命中、按钮空白、双指主副指移动、动画锁定、跨结果松手、精确转正和冷启动；页面与控制台错误均为 0。
- `node spikes/wechat-bridge/capture.mjs`：两档各 57 帧、共 114 帧通过，`verification.json.errors=[]`；320 工具触区下缘不超过 `y=534`，390 使用底部安全区 0 px 并覆盖完整 49 px 按钮面。

**视觉结论：本轮已获用户认可。** 两档各 25 个认可状态完成同尺寸对照。末轮实采确认四角度红叉位于投影右侧，三格独立内缩虚线与落层选中底色通过，阶段验收保留对应截图。

**实体微信结论：未验证。** 尚未在微信开发者工具导入本包，未检查真实胶囊、字体注册、音频、帧率、安全区或手机触摸；Chromium 结果不能替代这些项目。分享、广告、奖励补发和真人首教通过率也未验。

## 既有原型检查与复验入口

- `node --test demo/tests/bridge-workshop*.test.js demo/tests/fusion-bridge.test.js demo/tests/voxel-rules.test.js`：覆盖原规则、历史截断后的保存重载、完成提示、碰撞原因、静态解集与完整枚举一致性、生产双指判别、长时间正反旋转、连续旋转抓取点及90°提交的投影连续性。
- `demo/tests/bridge-workshop-regression-browser.mjs`：合并写盘、回弹中断后恢复、辅助上下层入口、静止页面提示剖层动画、手动放置上层提示、完成提示后重载、真实放置后的抽屉稳定性，及390×844／320×568／320×500与模拟安全区。
- `demo/tests/bridge-workshop-browser.mjs`：390×844／320×568真实CDP触摸，持握中X/Y/Z旋转、全题通关、重叠／越界红框、松手弹回、触点取消、相机／剖层、撤销／重置、保存重载、保存失败与损坏保护；另检查390×780／430×932边界。采集结果写入系统临时目录；当前设计图册不作为运行证据。
- `demo/tests/bridge-workshop-input-browser.mjs`：鼠标持握滚轮／R、主指持握期间副指切层、触摸取消和真实窗口resize检查通过。`demo/tests/bridge-workshop-ui-browser.mjs`验证说明页嵌入的真实试玩及预览存档隔离。
- `demo/tests/bridge-workshop-drag-browser.mjs`：390／320两尺寸、鼠标与真实CDP触摸共108次自然拖放；从可见顶面／侧面拿起，拖出再回原处不跳格；四个相机方向移动一格、整体视图拿起上层构件保持高度、从抽屉可见面直接拖入及放后棋盘静止。
- A、C初始姿态为三格高，必须先翻转才能进入3×3×2空间；B初始姿态存在直接合法落点。没有自动变形／自动纠正朝向。
- 继承确定性推理、免费恢复与可退出的产品支柱；删除机械式控制区不削弱刚体约束。既有自动检查不能替代新版本实测；尚未验收实体iPhone／微信的帧率、耗电、真实来电中断、双指学习成本或自愿续玩。
