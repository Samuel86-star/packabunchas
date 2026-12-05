# Godot 玩法说明图示

图示独立于弹窗和局面，两档视口共用同一份。船舱、星讯、星图和星港图示以 314×328 设计坐标按 2× 输出，透明区域由共用弹窗承载。图中说明的是固定的教学样例。标题、步骤名、简述、页码、页点和操作按钮由 Godot 绘制。

| 玩法 | 图示与来源 |
| --- | --- |
| 船舱拼装 | `packing/step-1.png` 至 `step-3.png` 用 P01 的 4×3 船舱与三位伙伴，展示从口袋拖出、浅金虚线落点及满舱。复用 P01 的舱壳、皮边口袋和布料。 [图示源](packing/draw_steps.py) · [局内素材](../../../demo/assets/packing/manifest.json) · [关卡数据](../../../godot/source/packing-campaign.js) |
| 陨石立交 | 复用 B04 已有的 2× 横版图示，保留上层、下层、落层控件以及试跑工具的位置。 [原图与清单](../../../assets/art/journal-source/play/bridge-workshop/README.md) |
| 星讯编织 | `signal/step-1.png` 至 `step-3.png` 复用符号纸卡、铜夹及皮革。对缝和七卡连通来自独立牌组。 [认可稿和示例数据](../../concepts/star-letter-weaving/rules/README.md) · [共用切件](../../../assets/art/journal-source/play/star-letter-weaving/finish-components/manifest.json) |
| 拼合星图 | 第一页直接复用 J04 净图。`chart/step-2.png` 至 `step-5.png` 来自候选翻页、同片旋转、撤销前后和待揭示提示，拼片轮廓与画面取自 J04、J07、J21。 [净图与切分数据](../../../assets/art/journal-source/play/star-chart-puzzle/README.md) · [认可稿与状态索引](../../concepts/star-chart-puzzle/rules/README.md) |
| 星港编队 | `convoy/step-1.png` 至 `step-3.png` 使用 C24 小艇、出口与货箱切件，轨道及拍数来自已验算的 C01 铺轨和 C02 试运行。 [小艇与出口](../../../assets/art/journal-source/starport-convoy/c24-preview/README.md) · [认可稿和案例定位](../../concepts/starport-convoy/rules/README.md) |

共用暖纸取自现有星讯资源，主动作皮面直接取船舱 `leather.png` 图集的 `(0, 160, 512, 75)` 区域。同步脚本记录每个运行文件的来源和哈希。 [共用弹窗接入](../../../godot/README.md#玩法说明) · [素材同步](../../../godot/tools/sync_assets.mjs)

船舱图示更新时，先运行 `python3 art/ui/guides/packing/draw_steps.py`，再运行 `node godot/tools/sync_assets.mjs` 将 2× 图示同步入 Godot。
