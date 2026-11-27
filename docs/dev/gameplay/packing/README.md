# 船舱拼装 · 研发接入

[玩法与设计](../../../game-design/gameplay/packing/README.md) · [美术交付](../../../game-design/gameplay/packing/ui-art/README.md) · [正式研发验收](../../../review/gameplay/packing/development-handoff.md)

现行微信与浏览器共用同一套局面投影和绘制。产品规则和交互规格维护在[玩法总 PRD](../../../game-design/gameplay/packing/planning/PRD.md)。正式构建截图、状态记录和哈希见[研发运行图册](../../../review/gameplay/packing/runtime/index.html)。

## 当前接入方案

- P04 的机库布局由 `demo/packing-hangar.js` 提供，绘制和命中共享棋盘与原槽定位。资源从[机库定稿原画](../../../../art/backgrounds/packing/hangar-master.md)导出，浏览器与微信使用相同图层。微信 `packing-hangar-assets` 在 P04 进入时按需加载，场景和船壳就绪后再显示编辑盘。实际触控范围见[P04 接入验收](../../../review/gameplay/packing/development-handoff.md#p04-机库接入)。
- `demo/packing-art.js`把生产清单投影到现有journal资源链，`packing-view.js`读取真实题目、可见页、选中、拖放、提示版本和规则投影；`packing-draw.js`提取生产绘制，运行包不带预览分镜或测试fixtures。
- 正式绘制使用微信实际注册返回的字体family；生产预览仍使用自身字体别名，不据此跳过运行字体检查。
- 船壳与布纹继续走journal分包；纸签、候船口袋和带变体裁切的皮革图集走既有journey分包，按清单选择路径。二者分别验证原预算，未提高上限。素材由 `assets/art/journal-source/play/packing/build-materials.mjs` 重建，再走journal导出和微信构建。
- 当前正式标题／主按钮采用OFL授权 Storybook Display（Noto Serif SC 600静态子集，替换与母版不符的草写字体），正文继续使用 Packing Journal；实际family取宿主注册结果。预览绘制与字体仍是生产夹具，不能把其旧图当作当前运行外观。
- 当前纸签与皮革是母版无字组件的生成式拆层；口袋标题、人数、状态与全部操作文案由代码绘制。`packing-plush.js` 按真实轮廓绘制连续布面、软折边、纤维和缝线，脸与选择状态独立绘制。

## 资源导出与验证

素材导出、裁切参数和预算见[唯一资源清单](../../../../demo/assets/packing/manifest.json)。使用 `node assets/art/build-packing.mjs` 从源清单导出暂存资源。正式接入沿用 journal 与 journey 分包，核对所有旧素材消费者的迁移和包体预算。构建验收见[开发交接](../../../review/gameplay/packing/development-handoff.md)。

## 生产预览与检查

从仓库根启动本地 HTTP 服务，再打开[生产预览](../../../../demo/tools/packing-production-preview/index.html)。页面以早期单行底栏和预览字体检查生产资源的组合。

- `node demo/tests/packing-production-resources.mjs` 检查资源、题面和包体，将报告写入临时目录。
- `node demo/tests/packing-production-preview.mjs` 在现有 Playwright 环境中检查三尺寸。加 `--matrix` 导出看图样张，加 `--fixtures-only` 显式刷新工具的场景数据。
- `node demo/tests/packing-review-atlas.mjs` 检查旧版设计模板，并将组合图与检查报告写入同一个临时目录。用 `python3 demo/tests/packing-art-output-check.py <输出目录>` 复核尺寸总图与独立渲染的一致性。维护模板时可用 `--html-only` 显式刷新工具目录里的 HTML。

## 生产预览绘制契约

[绘制参数](../../../../assets/art/journal-source/play/packing/drawing-contract.json)和[Canvas 绘制模块](../../../../assets/art/journal-source/play/packing/draw.mjs)记录单行底栏版本的布局、字体及绘制次序。该版本的目标和口袋位置固定，原生胶囊位置由宿主传入。点击预览控件切换已校核分镜，正式输入、帧调度及存档由调用方管理。预览检查 320×568、390×844、430×932 的构图、字形、左右留白、固定区域，以及至少 44×44 的触区与 8 像素间距。设备安全区由正式宿主提供。

- 附近旋转与底栏旋转共享伙伴目标、可用状态与阻挡原因。预览通过隔离副本校核转向，附近入口按实际占格或原槽身体边界定位，避开棋盘、说明及其他控件。
- 提示投影通过 `mode.guidance` 传入层级、展开状态、局面版本和目标。正式局面变化递增版本，绘制只展示当前版本的目标。观察、关系和合法动作的交互契约见[提示设计](../../../game-design/gameplay/packing/planning/hint-drawer/hint-drawer.md)。

[生产验收记录](../../../review/gameplay/packing/production-handoff.md)保留 PR-01／PR-02 的历史看图范围与批准边界。[旧设计图册验收证据](../../../review/gameplay/packing/design-atlas-evidence.json)保留旧图册的尺寸、文件哈希和六份检查记录。

## 设计状态 → 资源与预览

以下 ID 对应原预览构建，可在顶部状态选择器定位；当时的三级提示、收起、锁态改变和首教菜单回看还可直接点击画布内入口串行检查，选择器不代替这些操作；三个尺寸均使用同一资源与绘制模块，不保存逐关整屏图库。

| 设计状态 | 资源 ID／绘制入口 | 预览 ID |
| --- | --- | --- |
| 基础开局／普通选中 | `pk-cabin-single`、`pk-floor`、`pk-partner`，`render`真实占格 | `opening`、`selected` |
| 固定／重型与权限 | `pk-partner-status`，布签留在实际身体内，底栏按身份禁用 | `fixed`、`heavy`、`heavy-dual`、`drag-paging` |
| P35分页与拿起原槽 | `pk-pocket-panel`、`pk-pocket-layout`、`pk-icon-prev/next` | `page1`、`page2`、`drag-paging`、`empty` |
| P36联动四分镜，无锁 | `pk-cabin-wide`、`pk-cabin-regions`、`pk-target`、`pk-icon-cabin-turn` | `linked-before`、`linked-preview`、`linked-after`、`linked-cancel` |
| P37固定左／换右／释放 | 上述组件加`pk-icon-lock-open/closed`；严格由`level.clutch`控制 | `held`、`switch`、`release` |
| P39异尺寸与主动展开 | `pk-instruction`、`pk-paper-panel`；展开不侵占落点 | `hint-active`、`revisit` |
| 阻挡／解除／非法落点 | `pk-target`、`pk-fixture`、`pk-icon-invalid`；实体不被错误标记替代 | `blocked`、`unblocked`、`unblocked-preview`、`overlap`、`fixture`、`rotation-blocked`、`rotation-unblocked`、`rotation-after` |
| 跨页回袋与撤销 | `pk-pocket-layout`；原页原槽、页内提示 | `return`、`undo-return` |
| 首教、三级提示、折叠及失效 | `pk-instruction`、`pk-target` | `teaching`、`hint-observe`、`hint-relation`、`hint-placement`、`hint-folded`、`hint-lock`、`hint-lock-folded`、`hint-cleared`、`hint-placement-cleared`、`teaching-folded`、`teaching-menu`、`teaching-revisit` |
| 菜单／设置／重开 | `pk-system`、`pk-pocket-panel`、`pk-leather-button` | `menu`、`settings`、`restart`、`restart-cancel`、`restart-confirm` |
| 存档异常与恢复 | `pk-system`、`pk-instruction`；未保存不可显示成功 | `unsaved`、`save-retrying`、`save-recovered` |
| 自动满载／合舱／起飞 | `pk-completion`、`pk-icon-skip`；整船组位移，UI与跳过独立 | `complete`、`closing`、`departing` |
