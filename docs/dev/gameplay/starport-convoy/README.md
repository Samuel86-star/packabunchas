# 星港编队 · 研发接入

[玩法入口](../../../game-design/gameplay/starport-convoy/README.md) · [产品状态规格](../../../game-design/gameplay/starport-convoy/planning/ui-states.md) · [美术交付](../../../game-design/gameplay/starport-convoy/ui-art/README.md) · [验收记录](../../../review/gameplay/starport-convoy/README.md)

独立浏览器试玩使用既有 24 关工程。

## 复验入口

```sh
node --test demo/tests/starport-convoy-*.test.js
node demo/tools/starport-convoy-quality.mjs
node demo/tests/starport-convoy-browser.mjs
node demo/tests/starport-convoy-release-browser.mjs
node demo/tests/starport-convoy-performance.mjs
node demo/tools/build-starport-convoy.mjs
```

浏览器脚本需要现有Playwright、Chromium与本地服务。实际包体、帧耗时、测试数量及发布状态须以本次构建输出为准，不沿用旧版本数字。[资源和许可](../../../../demo/starport-convoy/assets-manifest.json)由生产目录维护。



## 设计预览

[母版取景与缩放工具](../../../../demo/tools/gameplay-art-review/starport-convoy/index.html)使用共用导图规格。运行 `node demo/tests/gameplay-design-atlas.mjs` 将三组图册导到临时目录。维护工具页时可用 `--html-only` 刷新 HTML。
