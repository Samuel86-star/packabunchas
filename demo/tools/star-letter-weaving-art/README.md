# 星讯静态高保真设计合成

在仓库根运行：

```sh
/Applications/Godot.app/Contents/MacOS/Godot --path godot --script ../demo/tools/star-letter-weaving-art/render.gd -- "$PWD/art/concepts/star-letter-weaving/s01"
```

按认可低保真固定几何读取 S01 真实题面，使用现有 Art 纸张、皮面、六种符号、字体和底图合成两尺寸主稿与首教、三选态及四列转向位置。只运行静态 Canvas，不实例化游戏场景或存档；它与 `godot/tests/capture_signal_tray.gd` 的真实交互采图入口分开。320／390 均为 2× 输出。仅更新本工具生成的六张设计图，不改原生产素材。
