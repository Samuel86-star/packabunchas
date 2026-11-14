# 陨石立交 · 生产资源验收

基于 `9c2ebe52` 与本地资源变更。对应用户认可的 320×568／34 px 与 390×844／0 px 两档。评审画面由原排版组合此次导出的 PNG 和 TTF，属于静态资源预览。

| 项目 | 本轮结果 |
| --- | --- |
| 桥梁徽记 | 117×117 RGBA，独立透明圆角。源裁图及原稿 SHA-256 有记录。两档整页预览检查了 34×34／51×51 下的主体完整性与圆角。 |
| 三步说明 | 两档各三张 2× 局部 PNG，尺寸与说明取景区一致。检查双路工作台、合法落位与托盘、3/3 反馈和试跑按钮所在局部。 |
| 暖纸、皮革与图标 | 核对 10 项原资源的尺寸及 SHA-256。复用水彩背景、暖纸、皮革、底板、工具常态／按下／禁用皮面，以及撤销、提灯提示和回转图标。 |
| 字体补齐 | 用真实 TTF cmap 校验 [文案清单](../../../../assets/art/journal-source/play/bridge-workshop/copy.json) 和 B01–B22 蓝图题名。Bridge Journal 覆盖 290 码点，补齐共用字库缺少的 42 个；Bridge Display 覆盖 143 码点，补齐 64 个。两份均为静态 TTF，包含原版 OFL 来源。 |
| 资源尺寸 | 新增 7 张 PNG 和 2 份 TTF，共 1,358,301 字节。PNG 只装目标尺寸组时，320 组含徽记 463,432 字节，390 组含徽记 747,485 字节。共用图像及微信最终包体由接入阶段验证。 |
| 规则回归 | `node --test demo/tests/phase-one-bridge.test.js demo/tests/bridge-workshop*.test.js`，59 项通过。 |

[资源与重建入口](../../../../assets/art/journal-source/play/bridge-workshop/README.md) · [素材接入说明](../../../dev/gameplay/bridge-workshop/ui-handoff/assets.md)

后续构建验收检查实际资源映射、共用字库加载／各字体注册名、按压和禁用的真实可见效果、真机安全区与最终包体。静态资源预览不视为运行或实体微信证据。
