# 拼合星图 · 研发接入

[玩法入口](../../../game-design/gameplay/star-chart-puzzle/README.md) · [产品 PRD](../../../game-design/gameplay/star-chart-puzzle/planning/PRD.md) · [界面速查](../../../game-design/gameplay/star-chart-puzzle/planning/ui-states.md) · [历史设计证据](../../../review/gameplay/star-chart-puzzle/design-atlas/README.md)

## Godot 客户端

J01–J30 已从大厅接入原生选关与局内。正式源为 `art/source/star-chart-puzzle/`，运行目录为 `res://assets/chart-play/catalog.tres`。[WP-5B 验收](../../../review/gameplay/star-chart-puzzle/wp-5b.md) · [双字体重建](../../../../art/fonts/README.md)

## 正式目录与复验

从仓库根执行。转换器核对每题暂存规则、批准候选到正式源的映射、正式 PNG 的签收哈希和已登记的原生切分身份。地图直接从正式题库派生。额外使用 `--out` 可在指定目录生成隔离副本。

```sh
node godot/tools/import_staging_levels.mjs --slice full --check
node godot/tools/sync_assets.mjs
godot --headless --path godot --import
```

可用以下命令重新获取原生多边形、切片零误差重建与空白人工评审表。指定的临时目录保留每幅源图、切分身份及差异图以便复核。

```sh
review_root=$(mktemp -d)
mkdir "$review_root/images"
cp art/source/star-chart-puzzle/j[0-9][0-9].png "$review_root/images/"
python3 -B godot/tools/chart_art_batch.py --images "$review_root/images" \
  --levels docs/review/level-design-staging/star-chart-puzzle/levels --out "$review_root/cuts"
node godot/tools/import_staging_levels.mjs --chart-only --chart-review "$review_root/cuts" --check
```

本批按制作人视觉和 41 px 切块复核放行。逐片盲识与双方 S/U 表仍待人工填写，分母为 16 × 本题待拼片数。[量化判据](../../../review/level-design-staging/star-chart-puzzle/00-blueprint-30.md#量化可读性与单片否决)

## 当前观察与提示接入

以[现行玩法说明](../../../game-design/gameplay/star-chart-puzzle/README.md)、[交互契约](../../../game-design/gameplay/star-chart-puzzle/planning/interaction-contract.md)和[Godot 美术规格](../../../game-design/gameplay/star-chart-puzzle/ui-art/godot-art-direction.md)为准。[J07 示意](../../../game-design/gameplay/star-chart-puzzle/ui-art/j07-in-place-reference.png)已采纳，但不是运行截图。

- 原位等大完整原画、约 25% 拼缝；琥珀色「返回」和图框内部底签；仅托盘／底栏压暗 45%。看图关闭保留原页、选择、朝向及有效提示，查看不记辅助。
- 随片旋钮居于选中片正上方且不画引线；布局锚点来自槽位，不随朝向改变。连续点击沿当前动画角度继续顺转，不重播旋钮入场；拖起立即收钮。两档坐标与触区见[布局分镜](../../../game-design/gameplay/star-chart-puzzle/planning/godot-board-draft/README.md)。
- 顶签左缩略图、中题名副标、右进度三区分别垂直居中。默认关系线索针对选片或当前页可见待拼片，同片旋转保留；右侧「显示一步」主动揭示，底栏「提示」同位切为「收起提示」。明确揭示时右侧给正向小样，图框与托盘标记目标，揭示成功才记辅助。普通错误直接区分错向／错槽，旧商业阶梯暂停。
- [本轮原生验证登记](../../../review/gameplay/star-chart-puzzle/wp-5b.md)记录实际构建、功能与双尺寸采图范围。制作人建议重点试玩 J07 海岸辨识，真人试玩和实体微信仍待完成。

[早期网页两档交接包](ui-handoff/README.md)保留历史布局、触区和素材记录，不能覆盖以上现行规则。

## 早期网页 planning 生成链

早期 10 张低保真由 `demo/tools/star-chart-puzzle-planning/` 生成。Node 先校验并重放真实代表题状态，Python／Pillow 再写图；不得用旧 Canvas 图册或手工 PNG 代替。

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

## 历史独立试玩（已归档）

以下为归档前的浏览器／微信构建记录，`spikes/` 已归档，不能作为当前可执行入口或 Godot 验收命令。当前唯一游戏入口为 `godot/`。

船坞隔离构建当时由 `spikes/working-dock-static/build.mjs` 生成。它复用本玩法的题面、裁片、判定与会话，把 J01 草稿和完成身份 `jigsaw:01` 写入隔离大厅的路线存档。当时地图只注册 J01。[隔离宿主实测与复验命令](../../../review/home/chart-save/README.md)

共享运行模块位于 `demo/star-chart-puzzle/`；`spikes/wechat-jigsaw/build.mjs` 生成独立微信试玩包 `spikes/wechat-jigsaw/preview/`。浏览器通过 `spikes/wechat-jigsaw/browser-harness.html` 加载同一 CommonJS 构建、生产资源和随包文楷。旧 Phase A 的六个规则夹具继续保留作历史对照，不替代本次真实题面与手势。

```sh
node spikes/wechat-jigsaw/build.mjs
node --test --test-concurrency=1 spikes/wechat-jigsaw/*.test.mjs
python3 -m http.server 8782 --bind 127.0.0.1 --directory .
PLAYWRIGHT_CORE=/path/to/playwright-core node spikes/wechat-jigsaw/touch-regression.mjs
PLAYWRIGHT_CORE=/path/to/playwright-core node spikes/wechat-jigsaw/capture.mjs
python3 spikes/wechat-jigsaw/compare-evidence.py
```

采集默认先完成 320×568／safeBottom=34，再完成 390×844／safeBottom=0；完整 PNG、同名状态 JSON、并排与原尺寸局部写 `/tmp/star-chart-puzzle-runtime/`。测试与采图按场景使用隔离浏览器存档前缀，不接触真实进度。可用 `STAR_CHART_URL`、`STAR_CHART_SCREEN_DIR` 和 `CHROMIUM_EXECUTABLE` 替换入口、输出和浏览器。

[早期浏览器运行验收](../../../review/gameplay/star-chart-puzzle/runtime/README.md)记录 98 帧范围、测试、包体、视觉差异和未验事项。实体微信、原生分享／广告、真人体验及完整 22 关不因浏览器通过而视为完成。

## 历史工具与检查

[旧 J04 横签与 J21 索引接入清单](implementation-checklist.md)仅作历史记录；现行布局及操作口径以本页 Godot 接入与现行交互契约为准。

`demo/tools/star-chart-art-review/` 和历史 93 帧图册是归档设计证据，不再作为当前母版或 planning 图稿来源。`sync-design.mjs`、`star-chart-design-atlas.mjs` 只用于历史复核，不写本轮新 PNG。

`node demo/tests/star-chart-design-files.mjs` 当前存在历史 `design-atlas/cover.json` 哈希不一致基线失败。该结果单列，不用于否定本轮独立 planning 检查，也不通过修改历史证据制造通过。

真实最近槽算法、触控、持久化、宿主安全区、广告／分享、设备性能和真人体验均需另行验收。
