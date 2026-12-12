# 旧客户端与迁移输入

[Godot 工程](../godot/README.md)负责当前运行与验收。本目录保留 Canvas 原型、迁移数据、工具和可复算的浏览器旧样本。只在核对旧档、素材身份或复现设计实验时使用。

## 可执行依据

| 范围 | 输入与边界 |
| --- | --- |
| 旧船舱 | [目录](packing-campaign.js)与[规则](core.js)对应旧 60 题。[回放数据](tests/packing-witnesses.json)含每关版本、放置步骤和一项错误落位。`node demo/tests/packing-witness-verification.mjs` 会改写旧验收报告，回放时用隔离副本。当前 P01–P30 的身份查[迁移契约](../docs/dev/godot-five-routes-level-migration.md)。 |
| 其他玩法 | [玩法目录](../docs/game-design/gameplay/README.md)提供题卡和验证命令。旧星港的运动学、预算与回放仅适用原型。当前规则和逐拍复算见[星港](../docs/game-design/gameplay/starport-convoy/README.md)。 |
| 探索 | [融合实验](fusion-lab/index.html)和[顺风舱](producer-lab/index.html)用于比较操作与目标。独立实验不计入正式关数。 |
| 船坞与 UI | 旧船坞的装配、推车、环境、飞船和转场按各自生成脚本查来源。当前交付从[美术总览](../art/README.md)按功能查找。 |
| 旧档与事务 | 保留原始存档、关号和已确认成果。只在隔离环境做读取、拒写和重试测试。旧截图不作为当前移动端验收。 |

[早期路线表](../docs/game-design/gameplay/phase-one-route.csv)中带版本号的 `design_path` 和 `source_path` 指向 Git 对象，可用 `git show <版本号:路径>` 查阅。两列只用于追溯，不参与运行数据生成。

## 星图原型

[十张分镜及来源](../docs/game-design/gameplay/star-chart-puzzle/README.md#美术与原型证据)包含旧版五道示例的布局、提示、保存和恢复。现有 PNG 可核验，原网页[导出器](tools/star-chart-puzzle-planning/export-data.mjs)依赖迁出工作树的 `assets/art/journal-source/play/star-chart-puzzle/design-data.mjs`。Godot 候选区的[草图导出器](../godot/source/tools/star-chart-puzzle-planning/export-data.mjs)仍依赖同目录旧 `cut-config.json`。切分清单结构和字体指纹有变化，不能用现行素材直接覆盖签批图。

## 素材和许可

- [音乐与音效原始记录](../assets/audio/manifest.json)保留原始曲目、参数与路径。原型首页与飞行使用《星间漫游》，局内使用《纸上星光》。现行客户端的授权和制作信息见[声音](../art/audio/README.md)。
- [字体来源与指纹](../assets/fonts/manifest.json)记录 LXGW WenKai Regular。随包子集保留改名与授权，详见[文楷 OFL](../assets/fonts/OFL.txt)、[标题字体 OFL](../assets/fonts/storybook-OFL.txt)、[星港子集记录](../assets/fonts/starport-convoy/manifest.json)和[星港 OFL](../assets/fonts/starport-convoy/OFL.txt)。
- 旧船坞独立预览的 `@esotericsoftware/spine-canvas@4.2.119` 沿用[随包许可](tools/working-dock-hero/vendor/LICENSE)。预览使用范围不能推定正式发行权限。
