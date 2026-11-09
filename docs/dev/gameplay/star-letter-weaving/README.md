# 星讯编织 · 研发接入

[玩法入口](../../../game-design/gameplay/star-letter-weaving/README.md) · [产品状态规格](../../../game-design/gameplay/star-letter-weaving/planning/ui-states.md) · [美术交付](../../../game-design/gameplay/star-letter-weaving/ui-art/README.md) · [验收记录](../../../review/gameplay/star-letter-weaving/README.md)

## 从微信手机进入

1. 在仓库根目录运行 `node spikes/wechat-signal/build.mjs --local-app`，生成 `spikes/wechat-signal/preview/`。该选项复用本机主工程的小游戏 AppID。使用另一测试 AppID 时，导入后在项目详情里选择有开发权限的小游戏 AppID。
2. 登录**微信开发者工具**，选择「小游戏 → 导入」，目录选 `spikes/wechat-signal/preview/`，后端服务选「不使用云服务」。先点「编译」检查，随后点工具栏的「预览」，用有预览权限的手机微信扫码。
3. 手机进入「星讯编织台」，首次选 S01。每次成功译读并收好来信后，返回选关继续下一关。试玩包含 S01–S22，选关页在 320×568 下分六页，每页四关，标出「开始／续局／回看／待开启」。存档在当前设备微信，使用独立于正式玩法的存档键。

旧试玩存档沿用同一个键。存档里的关卡表仍是 S01–S04 时，读取时只识别这一份可验证的旧列表，追加 S05–S22 后再走完整校验；摆卡、朝向、托盘页、纸面视野、已通过关卡、辅助记录、提示额度、保底计数和待收信结果都原样保留。损坏、未知版本、写入失败和读回失败仍按原规则保留可恢复存档并沿用保存失败提示。

只做模拟器时，构建命令可省略 `--local-app` 并使用游客模式。命令行出码需要另行在开发者工具中开启服务端口，工具栏出码只需完成登录和权限校验。体验测试首轮使用新试玩存档，每台设备至少记录机型、系统、微信版本、关卡和复现动作。

## 共用注册表

`demo/phase-one/signal-levels.js` 汇总 S01–S04 基线与 A–E 五批配置，共 22 关。S02、S04 的旧版本牌组仍按关卡自身的版本号读取，新增关卡不继承该回退规则。`spikes/wechat-signal/build.mjs` 的模块清单与关卡范围校验同步到 S01–S22，构建后从 `preview/` 加载全部 22 关逐关回放与译读。

## 回归与验收

原生适配回归入口为 `node --test spikes/wechat-signal/runtime.test.mjs`，运行前先构建试玩工程。关卡注册、旧档升级与共用校验的回归在 `demo/tests/phase-one-signal-registry.test.js` 与 `demo/tests/phase-one-signal-legacy-save.test.js`，全部使用隔离存档。

## 设计预览

[母版取景与缩放工具](../../../../demo/tools/gameplay-art-review/star-letter-weaving/index.html)使用共用导图规格。运行 `node demo/tests/gameplay-design-atlas.mjs --game=star-letter-weaving` 将星讯图册导到临时目录。维护工具页时可用 `--html-only` 刷新 HTML。
