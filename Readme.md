# 星际拼客

当前开发工程以 Godot 原生客户端为唯一游戏运行入口。`demo/` 仍含迁移输入，退役的微信试验工程已归档。游戏玩法、系统说明和最新界面截图只维护在 [game-design](docs/game-design/README.md)。

## 当前版本

当前原生客户端使用 Godot 4.7.2。阶段 1 的存档迁移和移动设备真机验证仍待完成。旧微信发布证据见[版本验收](docs/review/release-readiness.md)与[保护标签归档](docs/maintenance/repo-cleanup-audit.md#查阅归档)。

## 项目入口

- [文档总入口](docs/README.md)
- [当前游戏说明与图册](docs/game-design/README.md)
- [美术规范与认可基准](docs/art-direction/README.md)
- [Godot 原生客户端与运行](godot/README.md)
- [退役浏览器源码与取证归档](demo/README.md)

## 开发与检查

在项目根目录执行：

```sh
node godot/tools/sync_assets.mjs
GODOT_BIN=/Applications/Godot.app/Contents/MacOS/Godot
"$GODOT_BIN" --headless --path godot --import
"$GODOT_BIN" --headless --path godot --script res://tests/boot_test.gd
# 其余原生回归与采图命令见 godot/README.md
```

陨石立交、星讯、拼合星图和星港的当前验证均从 Godot 原生测试入口执行；阶段 1 迁移和移动设备真机验证仍待完成。历史试玩入口与发布构建只作为归档查阅。

原生客户端修改入口为 `godot/`；`demo/`、`spikes/` 及其 `dist/`／预览产物不再进入当前发布链路。素材源图、提示词、授权和构建清单保留以支持维护。测试临时输出不提交。设计图、运行图册和阶段性截图按[图册说明](docs/game-design/shared/README.md#当前目录与刷新方式)维护。

## 来源与许可

本项目基于 Mattia Fortunati 于 2021 年为 js13kGames 制作的 PACKABUNCHAS 二次开发，采用 MIT 许可。完整原作者版权及许可见 [LICENSE](LICENSE)。
