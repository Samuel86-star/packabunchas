# 船舱拼装选关 2× 场景源

封板以[双尺寸选关稿](../../../concepts/route/packing/level-select-final.png)及[装卸通道来源](../../../concepts/route/packing/source.md)为准。原概念 PNG 只用于定位、材质和光向参照。生产图层未导入旧稿像素。

## 原画与遮挡

- [scene-source.ora](scene-source.ora) 是 1440×3463 可编辑画布。分开了水岸、固定设施、暖石板道、泊位、两段补底和默认隐藏的独立泊位灯。上、下边界为 0、3463，最后像素行 3462，逻辑周期 1731.5。2× 核心框参考为 `[0,359,1440,2560]`。
- 四张 `source-bands/dock-*.png` 各自为 ImageGen 原生 1536×1024 新绘，以空泊位构图作为参考。对齐是新画片之间的坐标登记。贴桌与货物区域单独保护，避免叠接时同物件出现两次。首尾用连续画笔区的相邻行衔接。色彩调整只写进暖石板画层，其余材质各有自己的原画色。
- `backfill_berth` 与 `backfill_railbed` 是透明画框内的补底。已合成在 `scene_tile.png` 中，回拼仅绘一次。货架、轮挡与帆布留在固定泊位层。空泊位使用单层底图和三段平铺核对。 [货架留底](../../../../docs/maintenance/repo-cleanup-audit.md#archive-0834) [工具留底](../../../../docs/maintenance/repo-cleanup-audit.md#archive-0835) [单层底图局部](../../../../docs/maintenance/repo-cleanup-audit.md#archive-0832) [补底与遮挡单层](../../../../docs/maintenance/repo-cleanup-audit.md#archive-0833) [三段平铺](../../../../docs/maintenance/repo-cleanup-audit.md#archive-0831)
- [rocket-paint-source.ora](rocket-paint-source.ora) 加载新绘透明船体的可编辑分层。分出固定外壳、活动舱板、未点亮玻璃、舱口内部及前景黄铜框。可动高光、灯芯和坡道在 [rocket-source.svg](rocket-source.svg) 的命名组内，独立于泊位背景。坡道使用完整落地双点。门框 `[1230,1481.25]`、坡脚 `[1119.375,1843.125]` 是 2× 图块世界锚点。
- 独立[回拼清单](recompose-layers.json)记录裁框和层级。泊位灯供静态核对，当前按独立整灯切件保存，灯芯与灯罩的正式 Spine 分槽留给后续动效工程。
- [整屏回拼证据](../../../../docs/review/route/packing/README.md)覆盖舱板、灯、坡道与门框各自的开关检查。

## 新绘提示与复现

使用内置 ImageGen。先按参考重绘空泊位布局，再按四段分别生成 1536×1024 画片。提示要求正立俯视、平行直线、原地面的水岸与三条纵向材质边界、暖砂岩、青蓝老钢、铜包边、小灯和旧工具原位。为空泊位移除整艘火箭、灯芯、发光、舱板与坡道，同时沿用原泊位底面。独立船体提示要求同轮廓、红陶鼻锥与暖象牙漆面、上下原位置的暗窗和舱口、磨损铆钉、透明背景、无坡道、无灯芯和外部辉光。

在仓库根运行 `python3 art/backgrounds/route/packing/assemble-scene.py` 和 `python3 art/backgrounds/route/packing/assemble-rocket-paint.py` 可从保留的新绘画片复出 ORA 和导出件。任一源有改动时，更新回拼清单的对应项及证据 SHA。亮窗和坡脚只通过各自分层接入。

## Godot 选关二期切件

| 2× 切件 | 来源与世界锚点 |
| --- | --- |
| `berth_wide_ship.png` | 奶油白船壳上合成单扇青绿镶边横向观景窗，玻璃纹理取自原窗。观景窗中心与下方登船口错开。船壳左上放在图块 (1082, 673)，右边到 1440。固定门框、舱内补底与坡道沿用原锚点。 |
| `wide_window_warm.png` | 同一观景窗的内缘遮罩，左上放在 (1139, 1125)。已通泊位有稳定暖光，返航增加短暂回响。 |
| `near_quay_awning.png`、`near_quay_backfill.png` | 从同一场景拆出左岸瓦檐、灯笼和挂臂，原位为 (24, 1840)。局部石板补底遮住旧边，侧景随滚动额外位移 4.5%。右侧泊位灯沿用原独立切件。 |

运行 `python3 art/backgrounds/route/packing/build-route-upgrade.py` 可重建上述纹理。Godot [同步脚本](../../../../godot/tools/sync_assets.mjs)登记每个运行副本与 SHA-256。两期继续引用原图块、单舱窗层、门框和坡道。
