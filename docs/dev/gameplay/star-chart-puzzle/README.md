# 拼合星图 · 研发接入

[玩法入口](../../../game-design/gameplay/star-chart-puzzle/README.md) · [产品 PRD](../../../game-design/gameplay/star-chart-puzzle/planning/PRD.md) · [界面速查](../../../game-design/gameplay/star-chart-puzzle/planning/ui-states.md) · [历史设计证据](../../../review/gameplay/star-chart-puzzle/design-atlas/README.md)

## 当前 planning 生成链

现行 10 张低保真由 `demo/tools/star-chart-puzzle-planning/` 生成。Node 先校验并重放真实代表题状态，Python／Pillow 再写图；不得用旧 Canvas 图册或手工 PNG 代替。

```powershell
node assets/art/journal-source/play/star-chart-puzzle/design-validation.mjs
node --test demo/tests/star-chart-planning-transactions.test.mjs demo/tests/star-chart-planning-data.test.mjs
python -B demo/tools/star-chart-puzzle-planning/render.py --output "$env:TEMP/sc-lofi-review"
node --test demo/tests/star-chart-planning-render.test.mjs
```

逐张目检临时目录后才显式发布：

```powershell
python -B demo/tools/star-chart-puzzle-planning/render.py --output docs/game-design/gameplay/star-chart-puzzle/planning
node --test demo/tests/star-chart-planning-files.test.mjs
```

生成器说明、输出清单和 manifest 见[低保真生成源](../../../../demo/tools/star-chart-puzzle-planning/README.md)。生成过程不修改 `ui-art`、运行代码、存档或历史图册。

## 运行接入差异

旧 Phase A 的六个规则夹具仍用于规则对照，不等于当前 planning 已实装：J07／J21 使用四片分页，翻页保留选择，没有动态三级提示、候选索引、提示权益、分享或广告。真实运行接入需要另行实现并验证这些差异，本轮不修改运行代码。

[旧 J04 横签与 J21 索引接入清单](implementation-checklist.md)保留为后续研发参考；其中保存确认、跨页揭示和文案若与现行 PRD 不同，以现行 PRD 和纯事务状态为准。

## 历史工具与检查

`demo/tools/star-chart-art-review/` 和历史 93 帧图册是归档设计证据，不再作为当前母版或 planning 图稿来源。`sync-design.mjs`、`star-chart-design-atlas.mjs` 只用于历史复核，不写本轮新 PNG。

`node demo/tests/star-chart-design-files.mjs` 当前存在历史 `design-atlas/cover.json` 哈希不一致基线失败。该结果单列，不用于否定本轮独立 planning 检查，也不通过修改历史证据制造通过。

真实最近槽算法、触控、持久化、宿主安全区、广告／分享、设备性能和真人体验均需另行验收。
