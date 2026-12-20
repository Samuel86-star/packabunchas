# 星际拼客 · 游戏设计资料

[产品宪章](product/brainstorm/product-manifesto.md) · [Godot 运行与验证](../../godot/README.md) · [文档维护](#文档维护)

## 加载页、大厅、关卡地图与设置

| 当前说明 | 主要内容 | 验证入口 |
| --- | --- | --- |
| [加载页](loading/README.md) | 加载、重试、抵港和输入交接 | [启动测试](../../godot/tests/boot_test.gd) |
| [大厅](home/README.md) | 四站入口、首访推荐与独立续玩 | [大厅实采](../review/home/godot/home-open-stations.webp) |
| [关卡地图](route/README.md) | 连续地图、关牌状态、选关与返回 | [路线回归](../../godot/tests/station_routes_test.gd) |
| [设置](settings/README.md) | 三项偏好、玩法说明、重玩确认与返回 | [面板回归](../../godot/tests/settings_test.gd) |

各页附两档低保真。重绘用 `python3 godot/tools/design_wireframes.py`，需 Pillow 和中文字体。Mac 默认使用系统黑体，其他环境可设置 `PACKABUNCHAS_WIREFRAME_FONT`。

## 玩法

大厅本期开放四站，共 150 关。另保留陨石立交的 30 关及旧档兼容，底层合计 180 关。

| 当前玩法 | 关卡 | 说明 |
| --- | --- | --- |
| [船舱拼装](gameplay/packing/README.md) | P01–P30 | 每六关一次章末起飞。 |
| [星讯编织](gameplay/star-letter-weaving/README.md) | S01–S30 | 独立存档、译读与返航。 |
| [拼合星图](gameplay/star-chart-puzzle/README.md) | J01–J30 | 每关使用独立净图。 |
| [星港编队](gameplay/starport-convoy/README.md) | C01–C60 | 铺拆轨道、逐拍试运行，按序归队。[双屏低保真](gameplay/starport-convoy/planning/interaction-redesign.html) |
| [陨石立交](gameplay/bridge-workshop/README.md) | B01–B30 | 大厅入口暂时隐藏。 |

[逐关设计图册](gameplay/level-book.html)按客户端关号查开局、考点、难度、恢复、提示与参考解。[玩法目录](gameplay/README.md)收录现行说明与美术依据。独立双人 S/U、逐片盲识、真人试玩和移动设备完整验收仍待完成。

## 按需查阅

- **共用系统**　[新手引导设计方案](shared/onboarding.md) · [导航、存档与收藏](shared/systems.md) · [提灯与配额](shared/planning/gesture-hints/README.md) · [界面组件与采图](shared/README.md)
- **关卡与产品**　[迁移原稿与签批](gameplay/README.md#暂存题卡与签批) · [迁移契约](../dev/godot-five-routes-level-migration.md) · [关卡审计](../prompts/puzzle-level-design-audit.md) · [产品提案与研究](product/brainstorm/README.md)
- **美术与动效**　[制作规范](../art-direction/README.md) · [界面工作流](../art-direction/ui-art-workflow.md) · [素材来源](../../art/README.md) · [动效](../../art/motion/README.md) · [图册](index.html)
- **验收与来源**　[真机与回归](../review/README.md) · [归档定位](../maintenance/repo-cleanup-audit.md#查阅归档) · [旧客户端迁移输入](../../demo/README.md)

## 文档维护

按[项目协作约定](../../AGENTS.md)原位更新对应功能说明。实际行为以当前 Godot 场景、配置和回归结果为准，产品要求以有效签批为准。分开写明已签批要求、实际行为和待验证事项。若实现和签批冲突，标出差异并请制作人裁定。

合并或清理资料时，同步更新目录、链接、脚本和测试。确认依赖没有其他使用方后再一并清理。保留有效的制作人裁决、授权、迁移契约、必要证据和仍能防止现行功能回退的测试断言。

主智能体指定每份说明的唯一写入者。其他岗位提交差异、实现依据和未验项。评审结论并回对应说明，过程计划、派单、临时截图和逐轮报告留在会话或仓库外。反复出现的问题优先写成检查。

新增独立文档前先说明已有页面无法承载的用途。交付前跑 `python3 godot/tools/check_contracts.py --assets`。日常入口限本页和九份功能说明，仓库 Markdown 预算 60 份，包含未忽略的新增文件。超预算先审查重复内容，禁止通过改后缀、拼接长文或删除授权与签批来达标。
