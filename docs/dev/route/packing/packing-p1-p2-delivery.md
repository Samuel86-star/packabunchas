# 「船舱拼装」P1/P2 制作与静态回拼交付

本次按[已审批的 P0–P2 执行单](packing-p0-p2-production.md)制作，仅涉及 `packing` 选关。15 项本站资产已按键登记，其中 13 项 `ready`，2 项固定道具补底 `retained`。此状态验收本站切件、挂点与静态回拼。整页共用 UI 使用封板原型占位，正式共用层到货后需重采。Spine、客户端生命周期及实体微信验收属于后续阶段。

## ① P1 场景与遮挡

完整画布为 1440×3463，逻辑周期 1731.5。接缝在 y=0 和 y=3463，最后像素行是 3462。2× 核心窗参考 `[0,359,1440,2560]`。水岸、暖石板、青钢泊位与固定物件采用独立画层。火箭及其灯光无静态副本，泊位、轨底与原坡脚已补齐。货架与工具经三段纵铺和原位局部复核，保留在同一个固定画层。 [场景与火箭源说明](../../../../art/backgrounds/route/packing/SOURCE.md)

| 键 | Z | 实测 2× 裁框 `[x,y,w,h]` | 状态 |
| --- | --- | --- | --- |
| `scene_tile` | 0 | `[0,0,1440,3463]` | `ready` |
| `backfill_berth` | 0 | `[1094,685,304,1069]` | `ready` |
| `backfill_railbed` | 0 | `[1049,1752,349,304]` | `ready` |
| `backfill_rack` | 0 | 固定泊位源层 | `retained` |
| `backfill_tools` | 0 | 固定泊位源层 | `retained` |
| `occluder_ramp` | 30 | `[1044,1533,263,362]` | `ready` |
| `occluder_hatch_frame` | 30 | `[1168,1457,137,208]` | `ready` |

坡道世界挂点 `[1119.375,1843.125]`，门框固定缝挂点 `[1230,1481.25]`。舱板、舷窗灯、坡道及门框逐层关闭核对。场景中已合入的两段补底只绘一次。 [P1 实测回填](../../../../art/backgrounds/route/packing/ledger-patch.json) [补底与遮挡单层](../../../review/route/packing/tile-independent-layers.png) [货架留底](../../../review/route/packing/tile-retained-rack.png) [工具留底](../../../review/route/packing/tile-retained-tools.png)

## ② P2 徽章外饰与两态路径

四件徽章外饰均为 2× 透明 PNG，状态绘制保留在可编辑 Canvas 源。铰链、卡扣和小节刻度以盘心为父锚，铆钉单件锚在自身中心。路径以可编辑参数交付，暖铜和哑铁灰仅更换材质，曲线、轨距和端点共用。接头锚定曲线中点，局部轴沿封板的切向关系。12 组徽章和双屏轨道对照与封板绘制逐通道一致。 [P2 可编辑源](../../../../art/ui/route/packing/source.mjs) [P2 局部对照](../../../../art/ui/route/packing/evidence/README.md)

| Z | 已登记为 `ready` 的资源键 |
| --- | --- |
| 40 | `path_reached_rail`、`path_locked_rail` |
| 41 | `path_reached_joint`、`path_locked_joint` |
| 50 | `badge_trim_hinge`、`badge_trim_latch`、`badge_trim_rivet`、`badge_trim_checkpoint_key` |

## ③ 按键合并与门禁

[P1 JSON 补丁](../../../../art/backgrounds/route/packing/ledger-patch.json)和[P2 JSON 补丁](../../../../art/ui/route/packing/ledger-patch.json)记录 `source_file`、`source_layers`、`size_px`、`anchor_px`、`recompose_rect_px`、`export_file`、`sha256`、`evidence`、`status` 与 `source_gap`。以 `key` 定位原有行。脚本限定各责任人键范围，校验后合并，禁止用补丁修改计划路径、层级或 `rigs`。`retained` 只适用于货架和工具，链接源层和留底证据。 [正式资产台账](packing-asset-ledger.json)

```sh
python3 docs/dev/route/packing/merge_packing_asset_patches.py \
  art/backgrounds/route/packing/ledger-patch.json \
  art/ui/route/packing/ledger-patch.json
python3 docs/dev/route/packing/check_packing_assets.py
python3 docs/dev/route/packing/check_packing_assets.py --ready
```

普通模式退出 `0`，P1/P2 已达 `15/15`。完整门禁退出 `1`，`packing_berth` 和 `shared_node` 两项仍待交付。两行的内容与合并前一致。

## ④ 390×844 与 320×568 静态回拼

按纯底图与补底/遮挡单层、火箭静姿与灯态、三段纵铺、双尺寸整屏的顺序核对。17 已通、18「继续」和同位「出发」、19 挂锁、20 深青暗金小节锁态及 118/120 三位数均已采图。顶部标题以 `y=49` 与导航同排，光学中心 `x≈199.05` 和 `x≈164.05`，同封板胶囊边界复核。 [390×844 并排对照](../../../review/route/packing/packing-390x844-compare.png) [320×568 并排对照](../../../review/route/packing/packing-320x568-compare.png)

此次独立 Chromium 回拼采集 24 张图，浏览器错误 0。证据用 `视口宽度-状态.png` 命名，例如 `390-continue.png` 与 `320-frame-off.png`，另留两缝和三段平铺。重绘后舷窗高光较集中，舱内细节稍简，坡道笔触更规整。待共用底盘、挂件、导航和胶囊占位替换后，按该基准重采整页。 [验收证据索引](../../../review/route/packing/index.html) [输入版本与哈希](../../../review/route/packing/capture-manifest.json)
