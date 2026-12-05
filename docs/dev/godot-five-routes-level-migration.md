# 五航线 150 关 Godot 4.7.2 接入与迁移方案（v2 · 评审修订版）

**WP-5B 执行结果（2026-11-30）**　制作人本次明确按视觉与 41 px 切块放行全部 30 幅净图。五站 150 关已接入原生客户端，独立双人 S/U、盲识、真人与实体微信待补；当时的全本地微信包超限。后续方案 A 与资源复用构建均通过原门禁，当前正式包为 27,289,083 B。[微信收口验收](../review/wechat-package-optimization.md) 下文阶段前置条件和生产基线保留施工时口径。[实测与包体诊断](../review/gameplay/star-chart-puzzle/wp-5b.md)


> **适用范围：** 将暂存于 `docs/review/level-design-staging/` 的 5 条独立 30 关航线（共 150 关）分批迁入 Godot `4.7.2` 原生客户端（`godot/`）及微信小游戏导出链（`godot/export/wechat/`）。
> **状态：** 已吸收施工前技术评审（[2026-11-28 评审报告](../review/godot-five-routes-level-migration-review-2026-11-28.md)）全部 `P0 / P1 / P2` 发现并锁定制作人两项裁决；**尚未改动 `godot/` 代码、正式资源、字体或玩家存档**。

---

## 1. 输入版本基线、已锁定裁决与宪章边界

### 1.1 当前生产基线 vs 暂存区输入版本清单（2026-11-28 快照）

当前正式生产基线为：**船舱拼装 60 关、星港编队 24 关、陨石立交 4 关、星讯编织 1 关（S01）、拼合星图 5 关（J01/J03/J04/J07/J21）**。

暂存区 5 站输入版本与实际仓库证据状态必须逐站登记，**不得笼统写成“五站均已终审放行”**；`435 对` 均指单站 30 关内部题对去重：

| 玩法 | 暂存目录（`levels/*.json`） | `levels/*.json` SHA-256 前 16 位 | 仓库交接记录状态 | 已有证据适用范围 | 正式替换前门禁 |
| --- | --- | --- | --- | --- | --- |
| 星港编队 (`C`) | `starport-convoy/levels/`（30） | `33859e733d3c1488` | [HANDOFF.md（审查时 L3）](../review/level-design-staging/HANDOFF.md) 记为 `REVISE` 后返修待二审落盘；保留 4 组同骨架告警 | 仅 JS `model.js` 30/30 回放（4 关含起点擦轨与现行 Godot 规则分歧） | 补齐二审签批落盘；先落地 C06 规则对齐与双端 parity |
| 陨石立交 (`B`) | `bridge-workshop/levels/`（30） | `482784f55840fb1d` | 蓝图记有 10 题校准批放行与全线终审停点 | JS 30/30 + 独立 Godot 4.7.2 工程 30 关×2 屏宽（240 图/60 诊断，非当前主工程验收） | 补齐主工程接入并闭环既有 4+ 处 UI/提示/复位缺陷 |
| 星讯编织 (`S`) | `star-letter-weaving/levels/`（30） | `6f794cb02822fac8` | [HANDOFF.md（审查时 L3）](../review/level-design-staging/HANDOFF.md) 记为 `REVISE` 后返修待二审落盘 | 仅 JS 规则 30/30 回放；`S30` 明确保留树形/环形双解 | 补齐二审签批落盘；解除 `signal:01` 单关硬编码 |
| 船舱拼装 (`P`) | `packing/levels/`（30） | `eb005b92ba1fea6c` | [HANDOFF.md（审查时 L3）](../review/level-design-staging/HANDOFF.md) 记为 `REVISE` 后返修待二审落盘 | 仅 JS 规则 30/30 回放；`P04` 等 L2 提示尚含代码术语 | 补齐二审签批落盘；清洗玩家文案；完成旧 60 关存档隔离 |
| 拼合星图 (`J`) | `star-chart-puzzle/levels/`（30） | `7bc1fd2ec4ee756f` | 30 关规则与构图任务书已签批放行 | 仅 JS 规则与构图校验 30/30；净图、像素重建、`S/U`、320px 盲测均未执行 | 引擎适配用隔离夹具先行；正式开放按批次过净图四件套 |

> **治理要求：** 隔离契约与单站沙箱验证可立即启动；**正式覆盖 `godot/source/` 主线 60/24/4/1/5 题面与公开开放前**，须将 P/S/C 的二审放行与当前输入哈希同步登记进 `HANDOFF.md`（或正式迁入登记表），确保仓库内可查。

### 1.2 已锁定的两项制作人施工裁决（2026-11-28）

1. **星港编队起点格可编辑轨擦除规则（关闭 P0 #2）：** **Godot 对齐 JS**。保留艇起点设施本身，允许玩家擦除画在起点格上的**可编辑轨道**，仅拒绝擦除固定轨（`_fixed_mask`）。具体改动：`godot/scenes/starport-convoy/convoy_model.gd:94` 移除擦除分支中的 `_terminal(level, p)` 拦截（仍保留 `_fixed_mask(level, key)` 拦截及端点度上限 `1`），同步更新 `godot/tests/convoy_attempt_test.gd:72` 的端点保护断言为“设施保留、可编辑轨可擦、固定轨不可擦”。由此保全 `C06/C14/C15/C17` 全部 30 关不返工。
2. **首章切片的路线图开放方式（关闭 P1 #1）：** **地图节点数与当批已开放题库严格 1:1 派生**。首章切片每站仅展示 6 个节点，第 6 关通关后停留在末关焦点，不渲染无法打开的第 7 关；后续扩容至 30 关时同步开放 7–30。内部峰值 QA 关（如星图 `J09/J19/J21/J29`）走独立测试入口，不混入公开连续地图序列。

### 1.3 产品宪章继承与诚实证据边界

严格遵循锁定宪章 `docs/game-design/product/brainstorm/product-manifesto.md` 与 `AGENTS.md`：
- **独立乐趣与渐进节奏：** 五站各自独立推进（首章 6 关 → 全量 30 关，每章 6 关），不回退到旧 `phase-one-150.md` 混排；新机制与教学严格按可玩批次出现。
- **320px 真机可读与 UI 铁律：** 核验三尺寸（320×568 / 390×844 / 430×932）可见构图、微信原生胶囊、安全区、触区（≥44×44）、间距（包括复核现存 `convoy_layout.gd:21` 小屏 6px 间距）和手帐质感；文案零代码术语；不跳过微信双字体覆盖检查。
- **证据边界：** 本方案交付仅代表工程设计定稿；GDScript 原生同构、微信打包与存档持久化、三尺寸实机采图、拼合星图净图/`S/U`/320px 辨识、以及真人认知门槛（核心/休闲各 4/5 理解因果并迁移）均须在对应施工工单产出独立实证后方得放行。

---

## 2. 分阶段落地路线与共享文件治理

```mermaid
flowchart LR
    W0A["WP-0A: 数据转换三层契约<br/>+ 关键关小夹具验证"] --> W0B["WP-0B: 同源开放目录 + 微信存档白名单<br/>+ 首通写盘解耦 + 字体补齐 + 差集清理"]
    W0B --> S1["Stage 1: 四逻辑站 Ch1 切片 (4×6=24关)<br/>含 C06 规则对齐 + 微信真机/导出门禁 + 首章真人试玩"]
    S1 --> S2["Stage 2: 四逻辑站全量 120 关<br/>WP-1(C) / WP-2(B) / WP-3(S) / WP-4(P)"]
    W0A --> W5A["WP-5A: 星图引擎与隔离夹具<br/>(不动全局 manifest.json)"]
    W5A --> W5B["WP-5B: 分批净图签发 (Ch1 6幅 → 10幅 → 30幅)<br/>像素重建 + 双 S/U + 320px 逐片盲测"]
```

### 共享文件单一集成人制度（防并行覆盖）
以下共享文件决定开放范围、存档语义、微信包归属与资源清单，**严禁多工单并发修改**，须由单一集成人按工单节点串行合入并统一执行一次资源同步与包体验证：
- `godot/app/boot.gd`、`godot/app/home_journey.gd`
- `godot/scenes/route/station_route.gd`、`godot/scenes/route/route_map.gd`
- `godot/source/phase-one/route-data.js`、`godot/tools/sync_assets.mjs`、`godot/assets/manifest.json`
- `godot/export/wechat/host/saves.js`、`godot/export/wechat/source/platform.gd`、`godot/export/wechat/prepare.mjs`
- `art/fonts/` 字体子集产物

各玩法工单可并行交付站内脚本、Schema 映射器与隔离测试夹具。

---

## 3. 共享底座：转换器三层契约、路线派生与微信全链路

### 3.1 确定性转换器（`godot/tools/import_staging_levels.mjs`）三层输出契约

禁止按字段名粗暴剥离 `witness` / `solution`（否则会破坏 `signal_attempt.gd:342` 实时提示、`convoy_attempt.gd:184` 实时提示以及 `bridge_attempt_test.gd` / `packing_menu_test.gd` 测试夹具）。转换器须按玩法显式声明 **三层产物**，测试夹具从同一批源字节生成并通过测试入口注入，**导出客户端禁止依赖 `docs/`**：

| 玩法 | 第 1 层：正式规则与初态（进 `godot/source/`） | 第 2 层：正式提示最小数据（进运行包，零代码术语） | 第 3 层：仅测试夹具（不进导出 PCK） | 特别修正点 |
| --- | --- | --- | --- | --- |
| **星港编队 (`C`)** | `id/localId(正规化)/title/w/h/ships/order/exit/blocks/fixed/junctions/initial/budget(null=无限)/levelVersion/rulesVersion/revision` | 3 级中文 `hints` + 由 `routes[].cells/erase` 编译出的正式提示最小路线目标（替代旧 `solution`） | 完整 `routes`（含 `{cells,erase}`）、顶层 `arrivalTicks`、`counterexamples[].result/recovery` | 修正 `export_convoy_catalog.mjs:5`：停止展开后覆写 `revision`/`rulesVersion`，移除旧 `[2,8,12,17,24]` 庆祝节点硬编码，改用当批章末 `[6]` 或 `[6,12,18,24,30]` |
| **陨石立交 (`B`)** | `id/localId/title/rulesVersion/revision/bounds/routes/pieces/initial`（保留 XYZ 全朝向） | `hints{observation,relation,stepText,action}` + `hintScope`（`initial-state-only`） | 单数 `witness` 与 `counterexample`（对齐 `bridge_attempt_test.gd:45`） | 保留 `revision` 参与签名；`B19+` 仅控制教学文案门控，不改原生 XYZ 规则 |
| **星讯编织 (`S`)** | `id/localId/title/rulesVersion/levelVersion/deck/initialPoses/initialTurns/opening` | 3 级中文 `hints{observe,relation,action}` + 供 `signal_attempt.gd:342` 校验当前盘面的最小动作序列（不丢非 `place` 步骤） | 完整 `witness`、`extraReplays`、`counterexamples`、`expectedTopology`、`discards`、`S30` 双解夹具 | **必须导出并签入 `initialTurns`**（`S02/S25/S28` 使用）；**不把 `expectedTopology` 写入胜利条件** |
| **船舱拼装 (`P`)** | `id/localId/version/chapterId/title/instruction/width/height/board/pieces/cabin/cabins/gears/clutch/initialHeldCabin(可空下标)/initialPlacements` | 清洗后的中文 `hints.L1/L2`（移除 `P04` 等 `turnCabin(0)/r0/(0,0)` 代码术语）+ 最小合法目标步定义 | `solution`、`witness`、`counterexamples`（保留给菜单/动效/存档回归夹具） | 严禁把 `initialHeldCabin` 压成布尔（`P28=1`、`P29=0`、`P30=null`）；升级 `version` |
| **拼合星图 (`J`)** | 映射至生产 Schema：`puzzle.id("J01")`、`globalNo`、`preset`、`pieces[].initialTurn`、`trayOrder`、`hintOrder`、断言 `pageSize == 3`、图像及切边 | 每枚待拼片中文 `clues`（由 `hints[pieceId].observe/compare/step` 映射） | 构图锚点、双起手见证、错槽恢复、双 `S/U` 阈值校验表 | **先仅输出至隔离测试夹具**；正式写 `cut-config.json` 必须伴随已签发净图与独立批准记录 |

### 3.2 同源开放目录与 `localId` 正规化（关闭 P1 #1）

- **ID 正规化：** 暂存 JSON 中 `B/C/J` 的 `localId` 形如 `ch1-b01`，而 `godot/tools/sync_assets.mjs:354` 当前执行 `Number(localId.slice(1))` 会直接报错。转换器须统一输出规范数字 `id`（`1..N`）、玩法键（`convoy:01` / `bridge:01` / `signal:01` / `jigsaw:01`）、`chapter`（`1..5`）与 `title`。
- **同源派生：** 地图目录 `stations/{convoy,bridge,signal,chart}.tres`、船舱 `packing-route/map.tres`、`home_journey.gd` 与 `boot.gd` 入口统一由「当批已开放关卡列表」生成（首章开放 `1..6`，全量开放 `1..30`），检查点同步派生为 `[6]`（Ch1）或 `[6, 12, 18, 24, 30]`（全量），消除“地图多出点不开的下一关”及 `packing_attempt.gd:28` 越界断言。

### 3.3 微信全链路硬门禁（关闭 P0 #3、P0 #6、P1 #8）

每批接入必须在**桌面 Godot 测试通过后，立即执行微信导出准备与检查**：

1. **微信存档白名单与冷启恢复（`godot/export/wechat/host/saves.js` + `platform.gd`）：**
   - 船舱拼装固定使用**根目录单文件 `packing-v2.cfg`**（放弃子目录备选）；星讯编织使用**根目录单关文件 `signal-weaving.s%02d.cfg`**（仅精确放行实际使用的 `.recovery(.1..15)` / `.confirmed` 后缀）。
   - 在 `WP-0B` 同一工单内同步更新：`saves.js:3` 白名单正则、`saves.js:49` 冷启恢复、`platform.gd:88` 写入路径、`game.js:111` 恢复入口与 `home_journey.gd` 探测；同时保留旧 `packing-p01.cfg`、`signal-s01.cfg` 的只读白名单以便旧档读取与校验。
   - **微信真机/宿主必测场景：** 普通操作落盘、首通同步提交、宿主拒写回滚、`flush_saves()` 失败队列处理、切后台、杀进程冷启恢复、旧档字节前后一致。
2. **微信双字体覆盖率门禁（`godot/export/wechat/font-coverage.mjs:69`）：**
   - 当前 150 关暂存文案含 1,001 个非 ASCII 字符，两套微信字体各缺约 377 字（`B01` 提示里的“帽、脚”两套均缺）。
   - 每批锁定正式玩家文案后，先走 `art/fonts/collect-runtime-glyphs.mjs` 与既有授权字库子集流程补齐两套字体，执行 `prepare.mjs` 触发 `font-coverage.mjs` 实测生成 `.tres` 的 cmap 覆盖率达 100%，再复核包体与三尺寸排版。
3. **微信分包归属、包体预算与资源差集清理：**
   - 每次同步对比「旧输出清单 vs 新输出清单」差集 → 查清静态/动态路径引用 → 删除确认无引用的旧运行副本（如旧 `signal-play/s01.tres`）、孤立 `.import` 及导入缓存。
   - 核查 `godot/export/wechat/ownership.mjs` 分包归属（确认审计/测试夹具未混入 core 或站内 PCK）与 `build.mjs:159` 硬门禁：**主包 `< 4,000,000` 字节、总量 `≤ 30,000,000` 字节**。
   - 检查 `prepare.mjs:75` 对大图的有损压缩效果，重点复核星图实际导出纹理在小屏下的线索辨识度，以及冷启 Home、首次进站、分包挂载失败重试。

---

## 4. 存档兼容、首通写盘解耦与损坏保护（关闭 P0 #4、P1 #2）

### 4.1 强制解耦“盘面解完”与“首通已持久化”（P0 #4）

现行 `packing_attempt.gd:268/424` + `packing_board.gd:687` + `boot.gd:982`、`convoy_attempt.gd:145`、`signal_attempt.gd:280` + `boot.gd:763` 均存在“写入失败后内存已置 `cleared` 或已发回执，导致同一会话提前点亮下一关、重启后进度回退”的缺陷。统一按以下契约修复：

- **状态分离：** `solved`（盘面达标，允许展示局内完成反馈与重试保存提示）与 `persisted_clear`（写盘及写后校验确认成功）严格分离。
- **解锁门禁：** 路线图 `cleared` 列表、下一关解锁、`home_journey.gd` 进度和首次回图庆祝，**只消费 `persisted_clear` / 确认后的回执**。
- **回执幂等：** 已有 `completionId` 的玩法（`S/C/B/J`）写盘或消费失败时保留原 `completionId` 待重试，不重复生成新 ID；`P` 直接复用已有写后读回校验确认首通。
- **必测矩阵（隔离档）：** 首通写盘失败、消费回执写盘失败、重启恢复重试、重玩已通关不丢首通、旧实例迟写、当批末关通关（无第 7 关 / 第 31 关）。

### 4.2 五站存档签名范围与旧档兼容策略（P1 #2）

| 玩法 | 新版路径 | 签名覆盖范围 | 旧档与异常保护契约 |
| --- | --- | --- | --- |
| 船舱拼装 (`P`) | `user://packing-v2.cfg`（单文件多 section） | `level.version + board + pieces + cabins + gears + clutch + initialHeldCabin + initialPlacements` | 旧 `packing-p01.cfg` **永不写入、只读留存**；彻底避免旧 60 关邻关校验锁死新 30 关；保留单文件邻关损坏只读保护回归；`home_journey.gd:80/203` 同步适配，确保仅有旧 P60 索引且新档为空时仍正确推荐 `P01` |
| 星讯编织 (`S`) | `user://signal-weaving.s%02d.cfg` | `levelVersion + rulesVersion + deck + initialPoses + initialTurns`（**不含文案与 `expectedTopology`**） | 旧 `signal-s01.cfg` 无内容签名且新旧版本均为 `1` 但题面已换：保留旧 `signal-s01.cfg` 原字节不动，新 `S01` 干净启动，不错误继承旧首通 |
| 星港编队 (`C`) | `user://starport-convoy.c%02d.cfg` | `levelVersion + rulesVersion + revision + w/h/ships/order/exit/blocks/fixed/junctions/initial/budget`（不含提示文案） | 失配保留原文件并启用最多 16 个 `.recovery` 分支，耗尽禁止写盘；补齐 `.confirmed` 与恢复耗尽回归 |
| 陨石立交 (`B`) | `user://bridge-workshop.b%02d.cfg` | 改为仅覆盖规则/初态/`revision`（不再哈希整个字典，避免修提示文案导致玩家存档失配）；明定旧签名兼容策略 | 同上：保留原件 + `.recovery` 分支保护 + 耗尽禁写 |
| 拼合星图 (`J`) | `user://star-chart-puzzle/j%02d.cfg` | 规则/拼片/预置/`pageSize` + **画作与切分配置 SHA-256**（补上现行缺漏的图像身份） | 同上；画作更新即安全隔离，不把旧坐标映射到新图 |

---

## 5. 分玩法改造细则（含路线图、UI、提示与测试缺口闭环）

### 5.1 路线图几何与真实问题修正（关闭 P1 #3）

- **撤回初版误判：** `godot/scenes/route/station_route.gd:217-242` 与 `route_map.gd:153` 已确认支持负世界坐标、可见区间瓦片平铺与首末节点动态计算 `_min_offset`，`29 - id` 与 `18` 为既有合法相位；**禁止机械改为 `30 - id`**（否则会反转 `B02/B03` 纵序 `6510/6134 → 6510/6561`）。改为保留可用相位，实测 `B01–B03`、跨瓦片弯道/洞口遮挡、`B29–B30` 焦点与触区。
- **真正要修的路线图点：**
  1. **星讯庆祝绘制硬编码：** `station_route.gd:144-160`（回执校验）、`L387`（路径绘制）、`L550`（徽章绘制）均写死 `1/2` 与 `signal:01`，须改为从实际回执推导点亮节点与路径，末关只亮已完成节点。
  2. **船舱港口阈值统一：** `packing_route.gd` 泊位坐标在运行时计算（`map.tres` 仅存节点元数据与图层）；不能只改 `TINT_CUTS`（L19），须同步收拢实际着色切分（`19/22`、`39/42`，L403）、夜间粒子阈值（L445）、`30.5` 宽泊位阈值、24 相位与预烘焙轨道，并在 30 关体系下实测首尾泊位和 `packing_takeoff_tiers.json`。

### 5.2 星港编队（`C01–C30`）

1. **规则对齐（首项）：** 按 1.2 节裁决修改 `convoy_model.gd:94` 与 `convoy_attempt_test.gd:72`，确保 `C06/C14/C15/C17` 起点可编辑轨可擦除且端点设施完整保留。
2. **双端同源 parity：** 复用 `godot/tests/convoy_parity.mjs` 遍历循环，重点改写动作与诊断输入为统一 `{cells, erase}` 夹具，逐项核对轨道、编辑拒绝原因、碰撞双方、到站顺序与拍数、失败恢复；更新 `convoy_attempt_test.gd:28` 的旧 24 关硬编码。重点覆盖 `C07` 三艇双汇两类碰撞、8 道预算关（`C19/20/21/22/23/24/27/29`，`C27` 上限 12）以及无预算双题 `C25`（`a@6,c@7,b@8`）与 `C30`（`a@6,b@7,c@8`）。
3. **教学与小屏 UI：** 更新 `convoy_board.gd:824` 的 `C02` 教学文案（新 `C02` 仅有一艇，原代码提示“两艇同时走”）；复核 `convoy_layout.gd:21` 小屏 6px 工具间距是否需调至 ≥8px 且不挤占 7×7 棋盘。

### 5.3 陨石立交（`B01–B30`）

1. **复用已有独立诊断并集中修复 6 项问题：**
   - **长标题碰撞（双屏宽）：** 修复 `B17/B20/B26` 在 **320px 和 390px 两档**均撞安装计数，以及 `B07` 在 320px 越线 4px（改 `bridge_layout.gd` / `bridge_board.gd` 标题区约束）。
   - **翻面教学门控：** `bridge_paint.gd:994` 的 `"双指翻转 · 拖空白转视角"` 仅在 `B19–B30` 显示，`B01–B18` 不提前暴露翻面提示；原生 XYZ 去重朝向生成规则不变。
   - **L3 翻转文案与 `hintScope` 安全校验：** `bridge_paint.gd:914` 改读作者 `hints.stepText` 且区分翻面/顺转；遵守 `hintScope: initial-state-only`，仅在初态或对当前盘面重验合法时才展示作者具体一步，防止改盘后指错位。
   - **上下层提示映射：** 修复 `B10/B16` 上层目标误映射到下层文案。
   - **“摆正”复位目标冲突：** 统一 `bridge_board.gd:648`（瞄准题目初向）与 `bridge_attempt.gd:297`（模型写朝向 0），并用非零初向关实测验证。
   - **`B22` 厚件/越界验证：** 用 `B22` 全部 18 个锚点验高杆拒绝（`thick` / `layer`）及翻平后合法落位。

### 5.4 星讯编织（`S01–S30`）

1. **多关化改造：** `sync_assets.mjs:291-298` 从导出单关 `s01.tres` 升级为 `signal-play/levels.tres`（同步清理旧 `s01.tres`）；`signal_attempt.gd` 移除 L33/L269/L440 的 `signal:01` 硬编码，补齐 `levels()` / `open()`、`initialTurns` 读取与签名；`boot.gd` 改为 `_signal_attempts` 字典并按目录开放全部可用关；`home_journey.gd` 扫描全部已开放 `signal-weaving.s%02d.cfg`。
2. **首教、镜头、提示与双解守护：**
   - `signal_board.gd:1510` 首教不再以旧“4 张预置 + E→(0,12)”触发，改为绑定真实新 `S01` 开局，且辅助标记与玩家实际获得帮助一致。
   - 核验空纸题（`S06/S18/S23`）首屏托盘锚点与 `S20` 预置 `y=-5` 的实际镜头构图。
   - 三级提示在当前盘面校验可达后再展示动作；以 `S30` 树形/环形双解为回归护栏，严禁把 `expectedTopology` 误加为胜利条件。

### 5.5 船舱拼装（`P01–P30`）

1. **首屏 `P01` 与底栏契约修复：**
   - 新 `P01` 为 4×3、三位伙伴；修复 `packing_board.gd:287/453` 对 `id == 1` 硬编码的方形棋盘与两槽公式（现行公式会把第 3 槽画到口袋宽度的 116%），同步更新 `art/ui/guides/packing/draw_steps.py:23` 教学图生成脚本。
   - 按后续制作人裁决核对编辑底栏「撤销／提示」两键、选中普通伙伴正上方居中贴近的旋转钮与独立转舱入口。
2. **提示实装与文案去术语：** 现行 `packing_board.gd:667` 为布尔提示开关加固定文案（并非已有三级投影）。先清洗暂存 `P04` 等关卡的 `L1/L2` 代码词，再定义清晰的渐进提示展示与盘面变更失效条件。
3. **机制与微信图集验收：** 完整保留 `cabin/cabins`、`initialHeldCabin` 可空下标、`gears`、`clutch`、`initialPlacements`；因伙伴形状/配色变化，同步更新 `godot/export/wechat/packing-export.mjs:37`、`packing-partner-test.gd:8`、`packing-partner-test.mjs:43`（移除旧 60 关与复用 >118 的硬编码，按真实目录与包体/贴图边界验收）。

### 5.6 拼合星图（`J01–J30` · 严格双轨防连带阻断）

- **全局同步门控红线（关闭 P0 #7）：** `godot/tools/sync_assets.mjs:78` 会在写任何站点前校验 `art/concepts/star-chart-puzzle/board/manifest.json:30` 中写死的旧 `cutSource`（46,906 字节及特定 SHA）。因此：
  - **WP-5A（引擎适配，可并行）：** 全部用隔离夹具完成 Schema 映射（`J01/globalNo/preset/initialTurn/trayOrder/hintOrder/clues`）、`pageSize == 3` 入口断言与 L3 主动揭示/辅助写盘后才显示答案门禁（`chart_attempt.gd:293`），**绝不提前改动共享 `cut-config.json` 或重算旧批准清单哈希**。
  - **WP-5B（正式美术分批解锁）：** 首批先交 Ch1 连续 6 幅（`J01–J06`，其中 `J01/J02/J04` 为 6 片、`J03` 双阈值为 `S≤20% / U≤10%`），峰值规则代表（`J09` 首个 12 片、`J15` 3×4 零转向、`J19` 首个 16 片、`J21` 首个 20 片零转向、`J29` 20 片 50% 转向峰值）先用隔离夹具或内部 QA 入口验规则与画作，不跳章塞进公开进度。每批一次提交版本对应的净图、切分、来源映射与新批准依据，过像素重建 + 双 `S/U` + 320px 逐片双人盲测 + 微信压缩纹理复核后再解锁。

---

## 6. 必改/必验文件、测试与工具完整清单（承接评审漏列项）

现有 **25 个 `*_test.gd`** 与 `convoy_parity.mjs` 不得做“全局查找 60/24/22/4 替换为 30”，必须保留旧输入夹具以持续覆盖旧档迁移与损坏保护：

| 类别 | 受影响文件与关键定位 | 改造 / 验收要求 |
| --- | --- | --- |
| 船舱回归与夹具 | `packing_menu_test.gd:311`、`packing_attempt_test.gd:76`、`packing_motion_test.gd:617`、`godot/source/tests/fixtures/levels-31-40.json` | 拆离旧 P01/P39/P51 运行断言至新题同行为；保留旧输入作为 `packing-p01.cfg` 只读迁移与损坏夹具 |
| 大厅与设置 | `home_journey_boot_test.gd:179`、`home_journey_test.gd:181`、`lobby_navigation_test.gd:48`、`settings_test.gd:119` | 覆盖旧 P60 索引下推荐 P01、新 S 后续关续玩、串站返回、浏览大厅不触发迁移写盘 |
| 路线与轨道合图 | `station_routes_test.gd:283`、`godot/export/wechat/tests/packing-route-render.gd:39`、`godot/export/wechat/packing-route-bake.gd:14` | `packing-route-render.gd` 改取 30 关有效泊位（替代旧 P40/45/60）；合图 8 行对应 320–390 宽度档，无须按 30 关重烘 30 行，补 430 采样与触区复核 |
| 微信宿主与全链路 QA | `godot/export/wechat/tests/host.test.cjs:57`、`web-flow.cjs:170`、`qa_flow.gd:216`、`long_flow.gd:71`、`station_recovery_test.gd:94` | 补宿主拒写、前后台切换、冷启恢复、跨站回流；更新 `station_recovery_test.gd` 使用新 P01 真实动作 |
| 微信图集与教学图 | `godot/export/wechat/packing-export.mjs:37`、`packing-partner-test.gd:8`、`packing-partner-test.mjs:43`、`art/ui/guides/packing/draw_steps.py:23` | 按实际 30 关与共享形状验收伙伴图集与包体边界；教学图升级支持 3 伙伴槽 |
| 星图与采图工具 | `chart_board_test.gd:234`、`godot/source/star-chart-puzzle/art.js:4`、`capture_convoy.gd:49`、`capture_bridge.gd:28`、`godot/tools/package_convoy_capture.py:219` | 更新 `capture_convoy.gd` / `capture_bridge.gd` 支持 **320 / 390 / 430 三档**并解除旧 C24 几何锁定，否则无法产出 430 证据 |
| `demo/` 边界保留 | `demo/tests/phase-one-catalog.test.js:8`、`demo/tools/generate-phase-one-route.mjs:5`、`docs/review/level-design-staging/*/verify/verify-*.mjs` | Godot 与 `demo/` 路线输入分文件维护；保留 `demo/` 共享规则及暂存验算器依赖不被误删 |

---

## 7. 修订后工单拆解与四轨验收门禁

### 7.1 工单顺序与可判定验收标准

| 工单 | 负责边界 | 核心交付物 | 放行判定标准 |
| --- | --- | --- | --- |
| **WP-0A** | 数据契约与小夹具（集成人） | `import_staging_levels.mjs` 三层契约 + `localId` 正规化 + 关键关小夹具（`C06`、`S02/S30`、`P01/P29`、`B22`、`J01/J09/J19`） | 无代码术语泄露；小夹具跨字段校验全绿；不碰全局星图 `manifest.json` |
| **WP-0B** | 共享底座与微信链路（单一集成人串行） | 同源开放目录（Ch1=6关）+ `saves.js` / `platform.gd` 白名单与冷启恢复 + 首通写盘解耦 + 字体补齐与 cmap 门禁 + 资产差集清理 | 四逻辑站各 6 关可从真实入口进出；第 6 关后无虚假第 7 关；微信拒写/冷启/缺字/包体测试全绿 |
| **WP-1 (C)** | 星港编队站内 + parity | 落地 C06 起点擦轨规则对齐 → 接 `C01–06` + `C07` 碰撞夹具 → 扩 `C01–30`；改 `C02` 教学与 3 档采图 | 30/30 同源 `{cells,erase}` JS↔GD 一致性全绿；`convoy_*_test.gd` 全绿 |
| **WP-2 (B)** | 陨石立交站内（可先于 C 全量） | 闭环 6 项 UI/提示/复位/厚件缺陷 + 接入 `B01–06` → 扩 `B01–30` | 30/30 原生回放全绿；320/390/430 采图确认 `B07/B10/B16/B17/B19/B20/B22/B26/B30` 全部闭环 |
| **WP-3 (S)** | 星讯编织多关化 | `signal-play/levels.tres`（清旧 `s01.tres`）+ `initialTurns` + 首教/空纸/`S20` 镜头/`S30` 双解 + 微信冷启同批交付 | 30/30 原生回放全绿；旧 `signal-s01.cfg` 字节零改动；`signal_*_test.gd` 与 `home_journey_*_test.gd` 全绿 |
| **WP-4 (P)** | 船舱拼装收敛与隔离 | `packing-v2.cfg` + 新 `P01` 三槽与教学图 + 文案去术语 + 港口统一阈值与 `packing_takeoff_tiers.json` + 微信伙伴图集 | 30/30 原生回放全绿；旧 `packing-p01.cfg` 零写入且邻关损坏保护有效；图集与包体门禁全绿 |
| **WP-5 (J)** | 星图引擎 + 分批净图门控 | WP-5A 隔离夹具完成 Schema/提示/揭示门禁；WP-5B 按批签发净图 + 切分 + 新批准清单 | 每批通过像素重建 + 双 `S/U` + 320px 逐片盲测 + 微信压缩纹理检查后方开放 |

### 7.2 分批次真人试玩与文档同步（关闭 P2 #2）

- **真人认知门禁按实际可玩批次执行：**
  - **Stage 1（Ch1 4×6 关）：** 测各站首关、`S06` 空纸与 Ch1 变式，**不在首章强测玩家进不去的 `B19/P25`**；按宪章要求核心与休闲两组分别 ≥4/5 能说明因果并迁移，记录自愿继续、伙伴记忆与求助率。
  - **Stage 2（全量 120 关）：** 专项补测机制拐点关（`B19` 首教翻面、`P25` 首教离合锁、`C19/C27` 预算边界、`S20` 主缝擦边）。
- **文档随批如实同步：** 每批合入后同步更新 `docs/game-design/` 对应站点的实际可玩关数、代表图与未决项——**首批 6 关上线时如实写“已开放 Ch1 共 6 关”，不得提前写成已接入 30 关**。
