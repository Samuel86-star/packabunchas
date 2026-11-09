# 陨石立交 · 研发接入

[玩法入口](../../../game-design/gameplay/bridge-workshop/README.md) · [产品状态规格](../../../game-design/gameplay/bridge-workshop/planning/ui-states.md) · [美术交付](../../../game-design/gameplay/bridge-workshop/ui-art/README.md) · [验收记录](../../../review/gameplay/bridge-workshop/README.md)

[隔离存档嵌入试玩](../../../../demo/tools/bridge-workshop-preview/index.html)

## 规则与事务边界

复用 `demo/fusion-lab/bridge.js` 的形状、24／24／12姿态、全体积碰撞、双层正交寻路。下层北→南走空格，上层西→东走实体；三件必须全用。磁力夹具暂持，不模拟连续插入、重力或承重。每次90°旋转是一个历史动作，反向转由原刚体变换推导，不增加镜像或拆分能力。

几何内核已抽为关卡无关的 `demo/fusion-lab/voxel-rules.js`（姿态枚举、碰撞、寻路、巡检、拒绝分类全部按构件表＋棋盘边界＋通路定义参数化），`bridge.js` 是其上的一个关卡薄壳；本关的呈现性数据（目标带、提示规则文案、配色、存档键、格位名）集中在 `demo/bridge-workshop/level.js`，workshop 外壳从该文件读取。本关提示解集由 `node demo/tools/generate-bridge-solutions.mjs` 生成到 `solution-data.js`，运行时不枚举解；修改形状或规则后须重新生成并通过完整枚举一致性测试。

`model.js` 持有已提交合法局面与瞬时拖动，并判定非法落位的具体原因（构件过厚／上层没有空间／伸出工作台／和哪件重叠）；`gestures.js` 负责纯几何投影、命中与双指判别；`play.js` 拥有指针集合、捕获、统一RAF动效与保存；`view.js` 动态绘制实际体素和碰撞框，只在窗口尺寸真的变化时重建画布缓冲，每帧复用同一缓冲，并把失败原因画在工作台顶端空处（不遮挡幽影）。无确认态、无旋转弹层。主手指松开完成一次拖放，副手指松开仍可继续持握。

架上旋转即时提交；非法释放不增加放置记录，旋转仍可撤销。已放构件首次持握旋转时从原位置拿起并记录旋转；若最后放错／取消，恢复拖前位置和朝向，并记录一次合法恢复，历史中不保存碰撞或越界状态。拖回抽屉同样是一次独立的撤销：已放构件旋转后收回抽屉，先撤回收回（构件留在架上、保持已转朝向），再撤销旋转，两步都停在合法局面。无旋转的取消保持原局面和原试跑报告不变。观察不计历史；重复试跑同一已检查局面不增加记录。

存档version2延续 `star-bridge-workshop`，兼容读取旧version1及完整撤销历史；旧档缺少 `selected` 选中项时按“未选中”读取，只有写了未知构件名才判为损坏存档；不保存瞬时幽影。`?test` 使用测试键，说明页 `?preview` 使用独立预览键。所有游戏动作共用最多200条撤销快照，截断计数在观察、提交和撤销后保留。状态立即提交，存储按150毫秒合并，松手、取消、退出及后台时刷新；后台结束回弹和落位动画，恢复前台可继续操作。保存失败留在页面，损坏原记录只有明确确认重置后才能覆盖。

视口按实际可用高度及顶部／底部安全区布局；320×500采用紧凑工作台，上下层键并排，底部出口仍完整可见。抽屉缓存只分配抽屉尺寸，背景缓存与主Canvas保留独立缓冲。键盘上下层按钮与触控共用动作入口。

## 设计预览

[母版取景与缩放工具](../../../../demo/tools/gameplay-art-review/bridge-workshop/index.html)使用共用导图规格。运行 `node demo/tests/gameplay-design-atlas.mjs` 将三组图册导到临时目录。维护工具页时可用 `--html-only` 刷新 HTML。
