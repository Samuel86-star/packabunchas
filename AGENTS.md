# 星际拼客 · 项目协作约定

## 最高产品宪章（执行制作人已签批锁定）

- `docs/game-design/product/brainstorm/product-manifesto.md` 已于 2026-10-30 签批锁定，是本项目最高产品约束。关卡设计、机制实现、经济平衡与 UI/UX 流程须先阅读并严格继承其六大战略支柱。
- 正文保持锁定，仅用户明确修订时可改；既有文档或代码与宪章冲突时以宪章为准。
- 设计与实现交付简述受影响的战略支柱、对应行为与验证证据（不涉及的支柱不扩写）；功能测试通过不代替产品一致性验收。签批不代表已实现或体验已验证，当前运行状态须如实记录。

## 工程入口、验证与红线

- **唯一运行入口**：Godot `4.7.2` 原生客户端（`godot/`）。`demo/` 保留共享迁移输入，`spikes/` 已归档。原生修改后验证真实 Godot 场景、资源同步与测试产物；旧浏览器/微信构建与旧真机结果仅作历史归档，不得作为当前客户端验收。实体移动设备验证仍待完成。
- **机械合约与回归**：按改动范围运行 [开发与检查](Readme.md#开发与检查) 与 `godot/README.md` 中的原生回归（`godot/tests/*_test.gd`、`godot/tests/convoy_parity.mjs`），并执行 `python3 godot/tools/check_contracts.py --assets` 校验工程目录、Git 索引与运行资产合约。
- **防反弹维护红线**：新增长期约束优先写入 `godot/tools/check_contracts.py` 或 `godot/tests/` 断言；不可机检的专职规范下沉至对应领域文档，不往本文件堆细节。
- **资源随改随清**：改动 `godot/` 或其资源输入时，同步核对引用、清理无引用运行副本与孤立 `.import`，保留仍被依赖的源文件、母版与授权；涉及资源增删替换时运行 `node godot/tools/sync_assets.mjs` 与 `check_contracts.py --assets`，交付时简述清理结果。
- **存档与发布边界**：涉及存档沿用对应玩法的校验与迁移契约，回归旧档、坏档原字节保护、写入失败与重试；测试与采图一律使用隔离存档，保留真实记录。不覆盖、删除或顺手提交既有未提交文件；上传、提审和发布须用户明确授权。若提交，使用 `type(scope): summary` 或 `type: summary`。

## 按任务触发的领域规范（修改对应领域前必读）

| 任务范围 | 必读权威文档 | 核心边界摘要 |
| --- | --- | --- |
| 关卡数据、顺序与提示修改 | [Godot 客户端说明](godot/README.md)、[关卡审计规范](docs/prompts/puzzle-level-design-audit.md) | 展示顺序可按配置调整，已签批的 `source ID` / `saveId` 与存档身份不可更改；修改后运行 `node godot/tools/import_staging_levels.mjs --slice full --check` 与 `node godot/tests/staging_contract.mjs`。 |
| 界面、布局、美术、视觉验收 | [美术与 UI 铁律](docs/art-direction/README.md)、[界面美术工作流](docs/art-direction/ui-art-workflow.md) | 遵守 UI 核心铁律（含关卡地图、船舱拼装制作人例外与背景约定）、去 AI 感验收；先做示意不擅自改代码；双屏（320×568 / 390×844）实采查图，功能/美术/实体微信分开报告。 |
| 竞品研究、大融合玩法探索 | [竞品研究与融合规范](docs/prompts/competitor-research-and-mechanics-fusion.md) | 先独立解构原作再谈融合，拒绝确认偏误、换皮冒充与默认降级；写清保留/删减代价；大融合探索允许独立动词与胜利条件，但不自动替换正式关卡或改写宪章。 |
| 游戏文档同步、图册与截图 | [游戏设计目录](docs/game-design/README.md)、[共用规则与截图留存](docs/game-design/shared/README.md) | 只留当前版本，改动界面/玩法/导航时同步更新；五站与开场执行「研发初期截图留存」（截图出临时目录、仓库留轻量结果），概念图与运行截图分开标注。 |
