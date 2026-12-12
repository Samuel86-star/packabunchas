# 产品提案和实验资料

[签批产品宪章](product-manifesto.md)规定产品目标。核对开放玩法、规则和进度时查[现行功能目录](../../README.md)。以下内容保留研究与原型身份。

## 提案

- [动态座位与磁力陨石](gdd.md)含 24 题蓝图。D03 有合法见证，D09 只验证了局部枢转。原型几何、积分和经济示例可用 `python3 docs/game-design/product/brainstorm/validate-recipes.py` 验证。
- [星尘、信箱与自愿激励](product-strategy.md)提供经营假设。参数、价格、用户分层和投放均需另行验证。局内提灯遵循[当前规则与签批](../../shared/planning/gesture-hints/README.md)。
- 首发方向采用 Godot 单一运行入口。先观察新玩家能否自主完成、识别错误并愿意继续，再评估内容扩张与商业化。旧提案中的五站同步开放、微信 Canvas 入口和原始价格假设均不计入现行交付。

## 研究与实验

[竞品研究与融合规范](../../../prompts/competitor-research-and-mechanics-fusion.md)要求先拆解各自的操作、决策与胜负条件。独立实验不得替换正式玩法、改写宪章或当作已放行资产。

| 目的 | 可查资料 |
| --- | --- |
| 市场与同类解谜 | [市场分析](../../research/competitors/puzzle-market-analysis.html) · [玩法对比](../../research/competitors/competitor-comparison.html) · [深入拆解](../../research/competitors/competitor-deep-dive.html) |
| 机制与组合 | [操作演示](../../research/competitors/competitor-design-demo.html) · [十项提案](../../research/proposals/ten-game-integration.html) · [融合实验](../../../../demo/fusion-lab/index.html) |
| 顺风舱和航线 | [制作人体验片](../../../../demo/producer-lab/index.html) · [航线实验](../../../../demo/route-lab/) · [设计图示](index.html) |

分阶段设计讨论、研究原稿和投资假设沿用当时版本。可从 `git ls-tree -r a89b744 docs/game-design/product docs/game-design/research` 定位原件。历史展示中的跨站顺序与旧档身份按[迁移契约](../../../dev/godot-five-routes-level-migration.md)解释。
