# 星际拼客

当前开发工程由网页与微信小游戏共享实现。游戏玩法、系统说明和最新界面截图只维护在 [game-design](docs/game-design/README.md)。

## 当前版本

1.0.1已完成体验版真机验收，用户于2026-10-30确认已提交微信小游戏审核；尚未确认审核通过或上线。Git标签`v1.0.1`用于固定该提审版本，GitHub Release暂标为预发布。具体检查与待办见[版本验收](docs/review/release-readiness.md)和[审计索引](docs/review/README.md)。

## 项目入口

- [文档总入口](docs/README.md)
- [当前游戏说明与图册](docs/game-design/README.md)
- [美术规范与认可基准](docs/art-direction/README.md)
- [共享源码与浏览器运行](demo/README.md)
- [微信小游戏构建](spikes/wechat-minigame/README.md)
- [Godot 客户端迁移与运行](godot/README.md)

## 开发与检查

在项目根目录执行：

```sh
python3 -m http.server 8767 --directory .
# 浏览器访问 http://127.0.0.1:8767/demo/
node spikes/wechat-minigame/build.mjs
node --test --test-concurrency=1 demo/tests/*.test.js demo/tests/*.test.mjs spikes/wechat-minigame/tests/*.test.mjs
```

独立陨石立交 B01／B04 试玩使用 `node spikes/wechat-bridge/build.mjs` 生成预览，运行 `node --test spikes/wechat-bridge/*.test.mjs`；浏览器触控与两档采图入口见 [立交研发接入](docs/dev/gameplay/bridge-workshop/README.md#b01b04-独立微信试玩接入)。

先修改 `demo/` 共享源码，再构建微信工程，不直接编辑 `dist/`。关卡回归夹具在 `demo/tests/fixtures/`；素材源图、提示词、授权和构建清单保留以支持维护。测试临时输出不提交。设计图、运行图册和阶段性截图按[图册说明](docs/game-design/shared/README.md#当前目录与刷新方式)维护。

## 来源与许可

本项目基于 Mattia Fortunati 于 2021 年为 js13kGames 制作的 PACKABUNCHAS 二次开发，采用 MIT 许可。完整原作者版权及许可见 [LICENSE](LICENSE)，构建同步到微信包内 LICENSE.txt。
