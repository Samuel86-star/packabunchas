# 拼合星图 · 当前设计图册

**当前同步边界：** ui-art两张图及cover已更新为[共用组件方案](../../../shared/gameplay-ui-master/README.md)，主按钮「查看全图」，保留自动完成。本图册的旧Canvas构图已被否定，状态／尺寸总图尚未迁移；以下状态与校验记录仅作规则证据。导出工具已移除覆盖ui-art及概念清单的路径，但原Canvas仍画旧四工具布局，不应据此发布新版美术图册。旧export-report的输入哈希记录保留，不伪造为本轮验证。

[图册入口](index.html) · [连续局部分镜](states-sheet.html) · [同状态三尺寸](sizes-sheet.html) · [同源切分](cut-proof.html) · [可切换预览](preview.html) · [执行回复](../../../../review/gameplay/star-chart-puzzle/art-fix-response.md)

本轮是依据策划交互契约完成的**设计修改提案，待策划复核与用户美术评审**；不是正式游戏运行截图，也不是22关生产资源包。现有运行原型是否满足新契约另行验证。

| 文件 | 职责 |
| --- | --- |
| cover.png | ui-art/traditional.png的逐字节副本，J04第23关6/12初局，无独立封面设计 |
| states-sheet.html / .png | HTML组织连续局部分镜；PNG为紧凑索引，点击/链接进入对应组，避免堆93张整屏 |
| evidence/group-*.png | 按交互关系排列的局部分镜，裁剪后原像素拼接；不改变片身份、比例和朝向 |
| sizes-sheet.html / .png | J04初局、J21初局及J21第三层提示的320×568、390×844、430×932独立排版；补必要小屏展开状态 |
| evidence/*-320/390/430.png | 必要的原尺寸整页组合；不是逐关或全部状态整屏截图库 |
| cut-proof.html / evidence/cut-*.png | 同源净图、切分边、片ID、预置与固定乱序候选、完整画；对应5个代表题/首教示例 |
| state-table.json | 题号、已放集合、候选页及片ID、选择、所有朝向、历史快照、提示层级/目标/有效性，可复算各帧 |
| spec.json | 固定区域、三尺寸坐标与语义；候选数量与提示展开不改变口袋宽高 |
| export-report.json / manifest.json | 最终输入/输出哈希、布局与分镜点击检查、切分差异检查；不代替视觉自检 |

候选三尺寸均单排3片，固定乱序过滤玩家已放片后压紧。J04初局6/12、两页；J07初局1/12、四页；J21初局0/20、七页。翻页清选择且保留朝向；拖动禁翻；撤销恢复成功落位前完整快照。完整决定见[交互契约](../planning/interaction-contract.md)。

四工具靠底部安全区，游玩中仅左上返回。完成反馈才出现“返回航线”；不增加检查、领奖或自动下一关。提示下一层、收起、跨页查看均画在游戏画布内。预览中的外部状态选择器只用于审查；已定义转换也可点击画面内入口查看分镜，不等于正式游戏触控实现。

## 重导与校验

```sh
node assets/art/journal-source/play/star-chart-puzzle/design-validation.mjs
node assets/art/journal-source/play/star-chart-puzzle/sync-design.mjs --source
PLAYWRIGHT_MODULE=/path/to/installed/playwright/index.mjs node demo/tests/star-chart-design-atlas.mjs --audit
PLAYWRIGHT_MODULE=/path/to/installed/playwright/index.mjs node demo/tests/star-chart-design-atlas.mjs --full
node assets/art/journal-source/play/star-chart-puzzle/sync-design.mjs
```

`--audit`先输出临时目录；`--full`只发布本玩法规则图册，cover复制当前concept，不再写ui-art图片；`sync-design.mjs`不再写概念清单。绘制器尚未迁移新外壳，暂不将其输出作为新母版美术。布局/入口/点击/切分检查失败或输入在导出中变化均拒绝发布。字体改动用[字体配方](../../../../../assets/art/journal-source/play/star-chart-puzzle/prepare-font.py)重建。旧`gameplay-design-atlas.mjs`已排除本玩法，不能把本图册恢复为等比缩放模板。

触区检查的是设计坐标和浏览器分镜按钮；真实拖放、边缘容差、多指、存档写入、微信安全区API与实体手机性能仍待研发。七页搜索负担、图像线索是否足够直观仍需试玩；当前不宣称用户已认可整套美术。
