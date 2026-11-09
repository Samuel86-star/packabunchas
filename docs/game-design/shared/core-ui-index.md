# 正式1–60关 · 核心界面索引

[返回设计目录](../README.md) · [浏览完整界面总览](../index.html) · [星港编队设计稿](../gameplay/starport-convoy/ui-art/README.md)

本页整理当前图册；大厅认可母版与关卡地图新稿保持设计身份；大厅拼装实装另见[真实图册](../home/implementation/index.html)；船舱已接正式生产界面，设计母版与真实运行图分开；其余系统保留当前运行截图。正式内容为60关；图册按系统和关键状态组织，**不是每一关各一张截图**。

共用系统30个场景、60张运行截图的最新采集时间与哈希见[采集清单](screenshots.json)；packing另有三尺寸90张代表图，见[运行验证记录](../../review/gameplay/packing/runtime/verification.json)。大厅12张生成式设计图、地图32张共用母版设计图与packing生产母版均不计作运行证据。运行截图来自当前微信构建的Chromium Canvas适配层、隔离存档，非实体微信手机。

## 八个系统图册

| 系统 | 图册 | 核心状态图 | 尺寸对照 |
| --- | --- | --- | --- |
| 资源加载与重试 | [浏览](../systems/loading/index.html) | [状态总图](../systems/loading/states-sheet.png) | [标准屏／小屏](../systems/loading/sizes-sheet.png) |
| 大厅母版（设计示意，与实装分开） | [浏览](../home/runtime/index.html) | [状态总图](../home/runtime/states-sheet.png) | [标准屏／小屏](../home/runtime/sizes-sheet.png) |
| 星际航线 | [浏览](../route/index.html) | [状态总图](../route/states-sheet.png) | [标准屏／小屏](../route/sizes-sheet.png) |
| 船舱拼装 · 慢想 | [运行图册](../../review/gameplay/packing/runtime/index.html) | [状态记录](../../review/gameplay/packing/runtime/states.json) | [三尺寸证据](../../review/gameplay/packing/runtime/verification.json) |
| 伙伴手记与归队 | [浏览](../systems/friends/index.html) | [状态总图](../systems/friends/states-sheet.png) | [标准屏／小屏](../systems/friends/sizes-sheet.png) |
| 旅途相册与明信片 | [浏览](../systems/album/index.html) | [状态总图](../systems/album/states-sheet.png) | [标准屏／小屏](../systems/album/sizes-sheet.png) |
| 设置与玩法说明 | [浏览](../systems/settings/index.html) | [状态总图](../systems/settings/states-sheet.png) | [标准屏／小屏](../systems/settings/sizes-sheet.png) |
| 跨星飞行 | [浏览](../systems/travel/index.html) | [状态总图](../systems/travel/states-sheet.png) | [标准屏／小屏](../systems/travel/sizes-sheet.png) |

## 资源加载与重试

| 场景 | 标准屏390×844 | 小屏320×568 |
| --- | --- | --- |
| 资源加载 · 准备旅途 | [查看](../systems/loading/screenshots/390-loading.png) | [查看](../systems/loading/screenshots/320-loading.png) |
| 资源加载失败 · 重试 | [查看](../systems/loading/screenshots/390-loading-failed.png) | [查看](../systems/loading/screenshots/320-loading-failed.png) |

## 首页 · 新视觉设计示意

以下12张由 imagegen 按旧状态内容重绘；不属于运行截图。小屏独立生成，不代表触区或微信实机验证。

| 场景 | 标准屏390×844 | 小屏320×568 |
| --- | --- | --- |
| 首页 | [查看](../home/runtime/screenshots/390-home.png) | [查看](../home/runtime/screenshots/320-home.png) |
| 首页 · 待机表情与暖光示意 | [查看](../home/runtime/screenshots/390-home-living.png) | [查看](../home/runtime/screenshots/320-home-living.png) |
| 首页 · 旅途中 | [查看](../home/runtime/screenshots/390-home-progress.png) | [查看](../home/runtime/screenshots/320-home-progress.png) |
| 首页 · 完成12关，继续13关 | [查看](../home/runtime/screenshots/390-home-chapter.png) | [查看](../home/runtime/screenshots/320-home-chapter.png) |
| 首页 · 全部通关 | [查看](../home/runtime/screenshots/390-home-complete.png) | [查看](../home/runtime/screenshots/320-home-complete.png) |
| 首页 · 原始记录保护 | [查看](../home/runtime/screenshots/390-home-save-protected.png) | [查看](../home/runtime/screenshots/320-home-save-protected.png) |

## 星际航线（共用母版设计示意，未实装）

| 场景 | 标准屏390×844 | 小屏320×568 |
| --- | --- | --- |
| 航线 · 初次出发 | [查看](../route/screenshots/390-route-fresh.png) | [查看](../route/screenshots/320-route-fresh.png) |
| 航线 · 旅途中 | [查看](../route/screenshots/390-route-progress.png) | [查看](../route/screenshots/320-route-progress.png) |
| 航线 · 当前17关与未来关卡 | [查看](../route/screenshots/390-route-hierarchy.png) | [查看](../route/screenshots/320-route-hierarchy.png) |
| 航线 · 已通关、出发与未解锁 | [查看](../route/screenshots/390-route-status.png) | [查看](../route/screenshots/320-route-status.png) |
| 航线 · 15与16关岛屿间距 | [查看](../route/screenshots/390-route-spacing.png) | [查看](../route/screenshots/320-route-spacing.png) |
| 航线 · 出发镜头推进 | [查看](../route/screenshots/390-route-focus.png) | [查看](../route/screenshots/320-route-focus.png) |
| 航线 · 章节未解锁 | [查看](../route/screenshots/390-route-locked.png) | [查看](../route/screenshots/320-route-locked.png) |
| 航线 · 星环终点 | [查看](../route/screenshots/390-route-ring.png) | [查看](../route/screenshots/320-route-ring.png) |
| 薄荷星航线 | [查看](../route/screenshots/390-route-1.png) | [查看](../route/screenshots/320-route-1.png) |
| 双子星航线 | [查看](../route/screenshots/390-route-5.png) | [查看](../route/screenshots/320-route-5.png) |
| 晨光星航线 | [查看](../route/screenshots/390-route-6.png) | [查看](../route/screenshots/320-route-6.png) |

## 船舱拼装 · 慢想

正式运行图覆盖390×844、320×568、430×932：开局、选中／旋转、固定／重型、分页、联动／锁定、提示、菜单、保存异常与完成等，见[当前运行图册](../../review/gameplay/packing/runtime/index.html)。以下母版＋局部状态＋同状态尺寸说明继续保留设计身份。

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

| 场景 | 标准屏390×844 | 小屏320×568 |
| --- | --- | --- |
| 首页设置 | [查看](../systems/settings/screenshots/390-settings-home.png) | [查看](../systems/settings/screenshots/320-settings-home.png) |
| 航线设置 | [查看](../systems/settings/screenshots/390-settings-route.png) | [查看](../systems/settings/screenshots/320-settings-route.png) |
| 局内设置 | [查看](../systems/settings/screenshots/390-settings-play.png) | [查看](../systems/settings/screenshots/320-settings-play.png) |
| 玩法说明 | [查看](../systems/settings/screenshots/390-rules.png) | [查看](../systems/settings/screenshots/320-rules.png) |
| 重开确认 | [查看](../systems/settings/screenshots/390-restart.png) | [查看](../systems/settings/screenshots/320-restart.png) |

## 跨星飞行

| 场景 | 标准屏390×844 | 小屏320×568 |
| --- | --- | --- |
| 跨星飞行 | [查看](../systems/travel/screenshots/390-travel.png) | [查看](../systems/travel/screenshots/320-travel.png) |
