# 核心界面与证据索引

[返回设计目录](../README.md) · [浏览完整界面总览](../index.html) · [星港编队设计稿](../gameplay/starport-convoy/ui-art/README.md)

当前 Godot 五站各30关，共150关。本页索引同时包含现行母版和明确标注的旧客户端证据；大厅、五站选关及共用设置以已确认的 Godot 实现为准；旧客户端的大厅记录另见[微信运行图册](../../review/home/runtime/index.html)；船舱已接正式生产界面，设计母版与真实运行图分开；其余系统保留当前运行截图。旧60关图册仅用于查阅已有设计与旧客户端证据；图册按系统和关键状态组织，**不是每一关各一张截图**。

共用系统原采集的30个场景、60张运行截图及哈希见[采集清单](screenshots.json)；其中设置已由[当前共用设置验收](../../review/settings/README.md)替换，旧清单不代表新版菜单；packing另有三尺寸90张代表图，见[运行验证记录](../../review/gameplay/packing/runtime/verification.json)。大厅与船舱的认可美术母版各自链接运行验收。下方旧系统运行截图来自当时微信构建的Chromium Canvas适配层、隔离存档，非实体微信手机。

## 八个系统图册

| 系统 | 图册 | 核心状态图 | 尺寸对照 |
| --- | --- | --- | --- |
| 资源加载与重试 | [浏览](../systems/loading/index.html) | [状态总图](../systems/loading/states-sheet.png) | [标准屏／小屏](../systems/loading/sizes-sheet.png) |
| 暖光船坞首页 | [入口与状态规则](../home/PRD.md) | [正式母版与挂点](../../../art/backgrounds/home/lobby-master.md) | [Godot 两档实采](../../review/home/godot/README.md) |
| 关卡地图 | [五站接入](../route/README.md) | [封板构图与四态](../route/map-layout.md#五张地图并排对照) | [双尺寸低保真](../route/map-layout.md#百关选关页低保真) |
| 船舱拼装 · 慢想 | [运行图册](../../review/gameplay/packing/runtime/index.html) | [状态记录](../../review/gameplay/packing/runtime/states.json) | [三尺寸证据](../../review/gameplay/packing/runtime/verification.json) |
| 伙伴手记与归队 | [浏览](../systems/friends/index.html) | [状态总图](../systems/friends/states-sheet.png) | [标准屏／小屏](../systems/friends/sizes-sheet.png) |
| 旅途相册与明信片 | [浏览](../systems/album/index.html) | [状态总图](../systems/album/states-sheet.png) | [标准屏／小屏](../systems/album/sizes-sheet.png) |
| 设置与玩法说明 | [设置入口](../settings/README.md) | [美术与素材](../settings/README.md#美术与素材) | [当前标准屏／小屏实采](../../review/settings/README.md) |
| 跨星飞行 | [浏览](../systems/travel/index.html) | [状态总图](../systems/travel/states-sheet.png) | [标准屏／小屏](../systems/travel/sizes-sheet.png) |

## 资源加载与重试

| 场景 | 标准屏390×844 | 小屏320×568 |
| --- | --- | --- |
| 资源加载 · 准备旅途 | [查看](../../maintenance/repo-cleanup-audit.md#archive-0083) | [查看](../systems/loading/screenshots/320-loading.png) |
| 资源加载失败 · 重试 | [查看](../../maintenance/repo-cleanup-audit.md#archive-0082) | [查看](../systems/loading/screenshots/320-loading-failed.png) |

## 首页 · 五玩法美术母版

[当前产品规则](../home/PRD.md) · [正式母版](../../../art/backgrounds/home/lobby-master.md) · [旧环形档案](../../review/home/legacy-art/README.md)

## 五站独立选关

[双尺寸低保真与定稿](../route/map-layout.md) · [选关与返回流程](../route/route-flow.md) · [现行 Godot 实采](../route/README.md)

## 船舱拼装 · 慢想

旧浏览器运行图覆盖390×844、320×568、430×932：开局、选中／旋转、固定／重型、分页、联动／锁定、提示、菜单、保存异常与完成等，见[旧浏览器运行图册](../../review/gameplay/packing/runtime/index.html)。以下母版＋局部状态＋同状态尺寸说明继续保留设计身份。

| 内容 | 当前文件 |
| --- | --- |
| 主界面／封面 | [board.png](../gameplay/packing/ui-art/board.png) |
| 舱格、双舱旋转与锁定 | [双舱控制](../gameplay/packing/ui-art/details/cabin-controls.png) |
| 目标栏七态 | [goal-states](../gameplay/packing/ui-art/details/goal-states.png) |
| 固定口袋十五态与分页 | [pocket-states](../gameplay/packing/ui-art/details/pocket-states.png) |
| 同一开局的尺寸比较 | [三尺寸低保真](../gameplay/packing/planning/board-states/board-states.md) |

旧倒计时／限步挑战不再用于正式packing慢想流程；旧整屏稿不恢复。当前提示、保存门槛和完成交接以运行图册及[玩法说明](../gameplay/packing/README.md)为准。

## 伙伴手记与归队

| 场景 | 标准屏390×844 | 小屏320×568 |
| --- | --- | --- |
| 伙伴手记 · 尚未相遇 | [查看](../systems/friends/screenshots/390-friends-unmet.png) | [查看](../systems/friends/screenshots/320-friends-unmet.png) |
| 伙伴手记 | [查看](../systems/friends/screenshots/390-friends.png) | [查看](../systems/friends/screenshots/320-friends.png) |
| 珊瑚条条手记 | [查看](../systems/friends/screenshots/390-friends-8.png) | [查看](../systems/friends/screenshots/320-friends-8.png) |
| 星云卷卷手记 | [查看](../systems/friends/screenshots/390-friends-12.png) | [查看](../systems/friends/screenshots/320-friends-12.png) |
| 回声桥桥手记 | [查看](../systems/friends/screenshots/390-friends-16.png) | [查看](../systems/friends/screenshots/320-friends-16.png) |
| 薄荷抱抱手记 | [查看](../systems/friends/screenshots/390-friends-19.png) | [查看](../systems/friends/screenshots/320-friends-19.png) |
| 珊瑚灯灯手记 | [查看](../systems/friends/screenshots/390-friends-25.png) | [查看](../systems/friends/screenshots/320-friends-25.png) |
| 桥桥归队回忆 | [查看](../systems/friends/screenshots/390-arrival.png) | [查看](../systems/friends/screenshots/320-arrival.png) |

## 旅途相册与明信片

| 场景 | 标准屏390×844 | 小屏320×568 |
| --- | --- | --- |
| 相册 · 前三站尚未收集 | [查看](../systems/album/screenshots/390-album-empty.png) | [查看](../systems/album/screenshots/320-album-empty.png) |
| 相册 · 后三站尚未收集 | [查看](../systems/album/screenshots/390-album-empty-2.png) | [查看](../systems/album/screenshots/320-album-empty-2.png) |
| 相册 · 部分收集 | [查看](../systems/album/screenshots/390-album-partial.png) | [查看](../systems/album/screenshots/320-album-partial.png) |
| 相册 · 前三站 | [查看](../systems/album/screenshots/390-album-1.png) | [查看](../systems/album/screenshots/320-album-1.png) |
| 相册 · 后三站 | [查看](../systems/album/screenshots/390-album-2.png) | [查看](../systems/album/screenshots/320-album-2.png) |
| 薄荷星 · 尚未收集 | [查看](../systems/album/screenshots/390-postcard-empty.png) | [查看](../systems/album/screenshots/320-postcard-empty.png) |
| 薄荷星 · 已收一块 | [查看](../systems/album/screenshots/390-postcard-partial.png) | [查看](../systems/album/screenshots/320-postcard-partial.png) |
| 首次收齐明信片 | [查看](../systems/album/screenshots/390-postcard-celebration.png) | [查看](../systems/album/screenshots/320-postcard-celebration.png) |
| 薄荷星 · 完整明信片 | [查看](../systems/album/screenshots/390-postcard-1.png) | [查看](../systems/album/screenshots/320-postcard-1.png) |
| 回声星 · 完整明信片 | [查看](../systems/album/screenshots/390-postcard-2.png) | [查看](../systems/album/screenshots/320-postcard-2.png) |
| 星环星 · 完整明信片 | [查看](../systems/album/screenshots/390-postcard-3.png) | [查看](../systems/album/screenshots/320-postcard-3.png) |
| 转盘星 · 完整明信片 | [查看](../systems/album/screenshots/390-postcard-4.png) | [查看](../systems/album/screenshots/320-postcard-4.png) |
| 双子星 · 完整明信片 | [查看](../systems/album/screenshots/390-postcard-5.png) | [查看](../systems/album/screenshots/320-postcard-5.png) |
| 晨光星 · 完整明信片 | [查看](../systems/album/screenshots/390-postcard-6.png) | [查看](../systems/album/screenshots/320-postcard-6.png) |

## 设置与玩法说明

正式大厅、船舱、现有 B／J／C 地图与局内，以及独立星讯试玩的共用菜单、真实偏好与返回行为，统一查看[当前运行验收](../../review/settings/README.md)。认可设计另见[设置美术](../settings/README.md)；实体微信手机仍待验收。

## 跨星飞行

| 场景 | 标准屏390×844 | 小屏320×568 |
| --- | --- | --- |
| 跨星飞行 | [查看](../systems/travel/screenshots/390-travel.png) | [查看](../systems/travel/screenshots/320-travel.png) |
