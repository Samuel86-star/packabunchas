# 星际拼客

当前开发工程以 Godot 原生客户端为唯一游戏运行入口。`demo/` 仍含迁移输入，退役的微信试验工程已归档。游戏玩法、系统说明和最新界面截图只维护在 [game-design](docs/game-design/README.md)。

## 当前版本

Godot 4.7.2 大厅本期开放船舱拼装、星讯编织、拼合星图和星港编队，其中星港编队 60 关，其余各 30 关。陨石立交本期暂不开放，大厅石桥仅作风景；玩法实现、分包与既有存档兼容保留，后续可按需恢复。[大厅双屏实采](docs/review/README.md#界面实采与签收)

[游戏设计目录](docs/game-design/README.md)汇总现行规则和实现边界。真机复测和遗留问题见[工程验收](docs/review/README.md)，完整设备验收待完成。

## 项目入口

- [功能目录](docs/game-design/README.md)与[文档维护](docs/game-design/README.md#文档维护)
- [美术规范与认可基准](docs/art-direction/README.md)
- [Godot 原生客户端与运行](godot/README.md)
- [退役浏览器源码与取证归档](demo/README.md)

## 开发与检查

在项目根目录执行：

```sh
node godot/tools/sync_assets.mjs
python3 godot/tools/check_contracts.py --assets
python3 -B -m unittest discover -s godot/tools -p 'check_contracts_test.py'
GODOT_BIN=/Applications/Godot.app/Contents/MacOS/Godot
"$GODOT_BIN" --headless --path godot --import
"$GODOT_BIN" --headless --path godot --script res://tests/boot_test.gd
# 其余原生回归与采图命令见 godot/README.md
```

合约检查覆盖功能说明唯一性、关卡目录与文档数量一致性、本地链接、标题锚点、设计版本副本和临时计划及全仓 Markdown 数量（含未跟踪、未忽略文件）。

大厅交互回归检查四个开放入口及原石桥区域。存档和玩法回归仍覆盖含立交记录的旧档、立交地图和独立盘面。移动设备真机验证待完成。

原生客户端修改入口为 `godot/`；`demo/`、`spikes/` 及其 `dist/`／预览产物不再进入当前发布链路。素材源图、提示词、授权和构建清单保留以支持维护。测试临时输出不提交。设计图、运行图册和阶段性截图按[图册说明](docs/game-design/shared/README.md#当前目录与刷新方式)维护。

## 来源与许可

本项目基于 Mattia Fortunati 于 2021 年为 js13kGames 制作的 PACKABUNCHAS 二次开发，采用 MIT 许可。完整原作者版权及许可见 [LICENSE](LICENSE)。
