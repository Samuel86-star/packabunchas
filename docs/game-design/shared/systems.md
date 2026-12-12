# 跨站导航、存档与恢复

## 资源加载与重试

[冷启动](../loading/README.md)准备大厅与设置资源。微信宿主进站时挂载本站资源，再按需准备盘面。失败、取消或返回时检查目标页面是否仍有效，避免迟到的加载结果打开已退出的关卡。

## 首页与页面导航

[大厅](../home/README.md)负责选站，进入[地图](../route/README.md)后选关。各站独立推进。局内返回本站地图，地图返回大厅。偏好、玩法说明、重玩入口和返回去向见[共用菜单](../settings/README.md)。转场、失焦、暂停和模态面板会限制底层输入。[场景切换](../../../godot/app/boot.gd) · [转场回归](../../../godot/tests/route_transition_test.gd)

## 存档与恢复

| 记录 | 归属与边界 |
| --- | --- |
| 音乐、音效、减动效 | `preferences.cfg` 跨页面共用。[写入与替换](../../../godot/shared/preferences.gd) |
| 大厅索引 | `home-journey.cfg` 辅助判断是否实际玩过。站内题目记录决定通关与主线位置，不能仅靠索引解锁。[扫描与续玩](../../../godot/app/home_journey.gd) |
| 关卡与成果 | 船舱用 `packing-v2.cfg`。星讯、星图、星港和立交分别使用 `signal-weaving`、`star-chart-puzzle`、`starport-convoy`、`bridge-workshop` 作为各自的存档前缀或目录。展示顺序与稳定题目身份分离。 |
| 辅助记录 | 四个开放玩法按关记账。重开和重新进入不能重置已经使用的次数。[手势提示与渠道边界](planning/gesture-hints/README.md) |

遇到旧档、关卡签名变化、原始字节损坏或写入失败，按[本站规则](../gameplay/README.md)判断能否迁移、重试或恢复。不能把只读恢复、未确认成果和成功写入混为一谈。换序示例见[船舱第 3、4 关](../home/README.md#本机续玩与旧档)。桌面档和微信宿主档不能假定互通。

## 相册、碎片与章节纪念

当前大厅没有单独的伙伴手记或旧版碎片相册入口。[星图画册与壁纸](../gameplay/star-chart-puzzle/README.md#航线画册与通关壁纸)从星图地图进入。[旧版图册](#图册证据)区分原型和现行客户端。

[大厅接续回归](../../../godot/tests/home_journey_boot_test.gd) · [船舱换序](../../../godot/tests/packing_order_test.gd) · [编队目录升级](../../../godot/tests/convoy_catalog_upgrade_test.gd)

## 图册证据

以下均为旧浏览器适配层使用隔离存档采集的资料。采集时间、宿主和图片哈希见[原始记录](screenshots.json)。部分原图已迁出工作树，静态图不证明当前手机上的功能、帧率或动效。

[伙伴手记](../systems/friends/index.html) · [碎片相册](../systems/album/index.html) · [跨星飞行](../systems/travel/index.html) · [页内加载](../systems/loading/index.html) · [旧设置](../systems/settings/index.html)
