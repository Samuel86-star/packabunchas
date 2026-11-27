# 拼合星图 · 研发接入

[玩法入口](../../../game-design/gameplay/star-chart-puzzle/README.md) · [产品 PRD](../../../game-design/gameplay/star-chart-puzzle/planning/PRD.md) · [界面速查](../../../game-design/gameplay/star-chart-puzzle/planning/ui-states.md) · [历史设计证据](../../../review/gameplay/star-chart-puzzle/design-atlas/README.md)

## Godot 客户端

J01、J03、J04、J07、J21 由 Godot 大厅经选关进入原生局内，读取同一份切分目录。客户端规则、自动化入口、2× 资源同步与双尺寸实跑见对应交付记录。 [Godot 验收与复现](../../../review/gameplay/star-chart-puzzle/godot/README.md)

## 最新美术交接

[两档认可稿与交接包](ui-handoff/README.md)包含布局、触区、素材和逐项验收。横滑分页、顶部提示和查看全图的接入以该包记录的已认可变更为准。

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

## 当前独立运行入口

船坞隔离构建另由 `spikes/working-dock-static/build.mjs` 生成。它复用本玩法的题面、裁片、判定与会话，把 J01 草稿和完成身份 `jigsaw:01` 写入隔离大厅的路线存档。地图当前只注册 J01。[隔离宿主实测与复验命令](../../../review/home/chart-save/README.md)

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

[当前运行验收](../../../review/gameplay/star-chart-puzzle/runtime/README.md)记录 98 帧范围、测试、包体、视觉差异和未验事项。实体微信、原生分享／广告、真人体验及完整 22 关不因浏览器通过而视为完成。

## 历史工具与检查

[旧 J04 横签与 J21 索引接入清单](implementation-checklist.md)仅作历史记录；现行布局及操作口径以交接包为准。

`demo/tools/star-chart-art-review/` 和历史 93 帧图册是归档设计证据，不再作为当前母版或 planning 图稿来源。`sync-design.mjs`、`star-chart-design-atlas.mjs` 只用于历史复核，不写本轮新 PNG。

`node demo/tests/star-chart-design-files.mjs` 当前存在历史 `design-atlas/cover.json` 哈希不一致基线失败。该结果单列，不用于否定本轮独立 planning 检查，也不通过修改历史证据制造通过。

真实最近槽算法、触控、持久化、宿主安全区、广告／分享、设备性能和真人体验均需另行验收。
