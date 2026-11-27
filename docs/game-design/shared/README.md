# 共用规则与图册维护

[返回设计目录](../README.md)

- [跨系统规则](systems.md)
- [五玩法共用界面母版与主动作规则](gameplay-ui-master/README.md)：星讯编织台视觉基准；新提案不覆盖认可母版。
- 五站玩法说明已接入 Godot。船舱为 P01 局内纸签，其他四站从各自选关菜单进入同一个说明弹窗。 [接入与双尺寸采集](../../../godot/README.md#玩法说明)
- [原有1–60关核心界面索引](core-ui-index.md)
- [布局与适配约束](layout-audit.md)
- [状态覆盖清单](screen-coverage.json)：路径以 `docs/game-design/` 为基准。
- [截图采集记录](screenshots.json)：保留原采集时间、场景标识与SHA-256；图像按场景归入所属系统的 `screenshots/`。
- [既有验证记录与边界](validation.md)

## 当前目录与刷新方式

共用系统真实运行图册现为五组、30场景／60张图片，位于 `systems/{loading,friends,album,settings,travel}/`。每组保存封面、状态图、尺寸图、HTML图册和原始截图。大厅另有[产品资料与定稿链接](../home/README.md)，旧六状态和两尺寸示意归入[历史评审图册](../../review/home/design-atlas/index.html)。生成脚本以 `demo/tests/current-guide-systems.mjs` 的 `directory` 为统一映射；不要再输出到旧的根级 `screens/` 或 `screenshots/`。

在项目根目录启动服务，然后运行：

```sh
python3 -m http.server 8769 --directory .
GAME_URL=http://127.0.0.1:8769 node demo/tests/current-guide-browser.mjs
```

采集使用隔离存档，先构建微信工程，再采集真实Canvas。浏览器适配层不能替代实体微信验收。采集失败不把旧图标为最新，图片与计数不能作为游戏运行背景。

仅重排已有图册可运行以下命令，不改变采集时间：

```sh
node demo/tests/current-guide-sheets.mjs
node demo/tests/current-guide-page.mjs
```

需要现有Playwright与Chromium环境，可沿用项目Node loader。历史大厅设计图册由 `demo/tests/home-design-atlas.mjs` 单独输出到评审目录，运行采集与重排脚本均排除大厅、关卡地图与船舱拼装，防止覆盖新稿。概念图与原型截图由各自来源清单维护，不混入真实截图清单。

船舱拼装已完成正式界面接入，另由 `demo/tests/packing-runtime-browser.mjs` 将三尺寸90张代表状态图、180个真实题面检查及构建／图片哈希发布到[研发运行图册](../../review/gameplay/packing/runtime/index.html)。设计目录链接代表图与运行入口。该脚本默认先构建微信工程，使用隔离存档和真实输入；它独立于 `planning/`、`ui-art/` 及 `demo/tools/` 下的 packing 预览工具。这批正式接入证据不混入上述五组系统的60张清单。

现行关卡地图见[Godot 五站独立布局](../route/map-layout.md)。低保真和主题说明位于关卡地图根目录，正式美术素材集中在 [art](../../../art/README.md)。

五个核心玩法的产品规格与美术母版分别在 `planning/` 和 `ui-art/`。陨石立交、星讯编织、星港编队使用 `demo/tools/gameplay-art-review/` 的区域取景和等比缩放。船舱拼装保留独立模板，拼合星图的旧三尺寸分镜归入[历史设计图册](../../review/gameplay/star-chart-puzzle/design-atlas/README.md)。新的设计导图与原型运行回归分别输出到临时目录。


## 研发初期截图留存

五站开发切片和开场16关仍在频繁调整，停止维护仓库内的逐状态整屏运行图册。认可母版、局部状态图、尺寸规范及生产资源组合预览继续按各自契约维护，不因本规则被删除或当作运行证据。正式系统图册也不在本次清理范围。

- 开发截图与完整当次报告按需生成到系统临时目录；用于实际看图、定位问题和复核，不提交图册，不逐次同步仓库截图。任务完成且问题已解决后可清理对应临时输出，不自动删除其他任务的产物。
- 仓库仅保留必要的轻量结果：验证范围、结果、未解决问题，以及当次确实采集的版本／源码哈希；旧报告不因搬迁或文档改动变成新验证。新报告经确认后覆盖对应记录，不堆叠版本。
- 界面接入稳定、正式评审或发布验收时，再按明确范围留存少量代表图；常规界面修改仍须实际看图，临时截图数量不等于视觉验收通过。

当前保留[五站验证结果](phase-one-slice-verification.json)和[开场验证结果](phase-one-opening-verification.json)，均从原图册的JSON原样迁移，本次没有重跑浏览器验收。开场记录包含13个源码文件哈希；旧五站报告未记录源码哈希，因此不能声称它锁定了当前完整代码版本，也不补造当时的版本号。两者不代表最终美术、真机或正式发布验收。

从仓库根启动开发服务器，按需执行：

```sh
python3 -m http.server 8779 --bind 127.0.0.1 --directory .
node demo/tests/phase-one-slice-browser.mjs
node demo/tests/phase-one-opening-browser.mjs
```

需要现有Playwright／Chromium环境。两脚本默认调用已有`runtime-capture-output.mjs`，分别创建系统临时目录`packabunchas-phase-one-slice-*`和`packabunchas-phase-one-opening-*`，在终端打印完整路径；保存当次PNG与`verification.json`。可继续用`SLICE_SCREEN_DIR`／`OPENING_SCREEN_DIR`显式指定任务输出位置，不应再指向游戏设计目录。独立包检查`phase-one-package-browser.mjs`仍使用其临时输出约定，与上述环境变量兼容。

大厅正式拼装变体另由 `demo/tests/home-lobby-browser.mjs` 采集：`HOME_LOBBY_OUTPUT=docs/review/home/runtime node demo/tests/home-lobby-browser.mjs`。默认先构建，18组状态／21张真实运行图、真实触摸与隔离存档；成功后发布到[大厅运行图册](../../review/home/runtime/index.html)，不覆盖正式美术母版 的已确认母版。菜单视觉与微信胶囊对齐，预告卡按本轮用户约定纯展示。

当前共用设置的认可设计见[设置目录](../settings/README.md)，正式大厅／船舱／B／J／C 与星讯独立试玩的运行证据统一见[设置验收](../../review/settings/README.md)。旧五组图册中的设置截图和采集哈希保持原采集身份，不能作为新版菜单的当前基准。
