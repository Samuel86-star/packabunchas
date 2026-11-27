# P2 可编辑边饰与轨道交付证据

本目录为船舱拼装选关 P2 的局部生产证据。4 枚徽章外饰 PNG、4 项轨道参数 JSON 及其可编辑 Canvas 源均已交付。2× 量实、SHA-256、局部几何对照和双尺寸层级回拼已核对，本站 8 键记为 `ready`。整页仍使用计划中的共用 UI 占位，待共用件到货重采。 [双尺寸回拼记录](../../../../../docs/review/route/packing/README.md)

## 来源与范围

认可视觉基准：[双尺寸封板](../../../../concepts/route/packing/level-select-final.png)。几何来源为 `/private/tmp/packabunchas-packing-polish.InrMcz/route-preview.js` 的 `mountingTabs`、`fastener`、`sectionMarks`、`assemblyGuide`、`joiningShoe`。其 SHA-256 存于 [provenance.json](provenance.json)，必要参考函数已保留为只读 [legacy-reference.mjs](legacy-reference.mjs)，重建与比较不需要临时目录内的图片。没有复制封板截图像素，没有生成式图片输入。

正式可编辑源是 [source.mjs](../source.mjs)。徽章颜色按 done/current/locked/section 四态保留；正式 PNG 为 done 状态切件，checkpoint PNG 固定暗金。四态完整还原使用该源函数，不能把 done PNG 无差别用于锁态或当前态。`drawCurrentLatch` 单独保留当前态左右窄金高光。

## 2× 测量与放置

所有裁框均从实际绘制的非零 alpha 像素包围盒外扩 1 px 得到。锚点是切件内父盘心位置；铆钉单件以自身中心为锚。两对件的透明中央区是有意保留，便于稳定盘心对齐。

| 键 | 2× 裁框 `[x,y,w,h]` | 局部锚点 |
| --- | --- | --- |
| badge_trim_hinge | `[-19,-66,38,132]` | `[19,66]` |
| badge_trim_latch | `[-69,-20,138,40]` | `[69,20]` |
| badge_trim_rivet | `[-6,-6,12,12]` | `[6,6]` |
| badge_trim_checkpoint_key | `[-31,-62,62,120]` | `[31,62]` |
| path_reached_rail / path_locked_rail | `[-19,-17,155,263]` | `[19,17]` |
| path_reached_joint / path_locked_joint | `[-23,-11,46,22]` | `[23,11]` |

徽章输入为旧封板的实际视口 px，不随 `contentWidth / 720` 拉伸；PNG 按 1/2 尺寸显示。铆钉四个挂点是盘心加 `26.45 × (cosθ,sinθ)`，θ 为 45°、135°、225°、315°。铰链中心偏移 `y=±28`，左右卡扣中心 `x=±28.6`，checkpoint 顶部卡扣中心 `y=-27.15`。这些是视口 px，导出时乘 2。顶部卡扣和上下刻度共用一个透明切件。

轨道参数 JSON 保存 390×844 参考单段的 2× 几何：起点 `[0,0]`、终点 `[117,225.12]`，控制点 `[0,110.3088]`、`[117,114.8112]`。320×568 的对应单段增量是 `[96,184.8]`。反向弯曲时保留真实端点符号，不能只翻材质。两态同一曲线、轨距和包络，只有材料不同。实际路径由相邻关位决定，`drawRail` 接受两端点视口 px。接头锚在两端点中点；局部横轴跨过轨道，旋转 `-atan(1.5*dx/(.765*dy))`，保持旧接头朝向。

## 图层与接口

```js
import {createPackingRenderer} from './source.mjs';
const p2 = createPackingRenderer(ctx);
p2.drawRail(x0, y0, x1, y1, reached);                 // Z40
p2.drawJoint(mx, my, slope, reached, powered);       // Z41
p2.drawHinge(x, y, state);                          // Z50，底盘后方
p2.drawLatch(x, y, state);                          // Z50，底盘后方
// 共用底盘由共用负责人提供
p2.drawRivets(x, y, state);                         // 底盘前方
if (state === 'section') p2.drawCheckpointKey(x, y);
if (state === 'current') p2.drawCurrentLatch(x, y);
```

公开函数均保护并恢复 Canvas 状态，内部固定 round cap/join。动态关号、动作签、勾、锁、导航与共用盘体不在本交付中。没有修改它们的源或台账。

## 实际验证

- Chromium 无头浏览器 `156.0.8078.4`，2× Canvas 重绘。实际浏览器版本以 [component-checks.json](component-checks.json) 为准。
- 四态徽章边饰，与旧 Canvas 几何的独立重绘逐通道比较：4/4 为 **0 个不同通道**。
- 390×844、320×568 两套原节点间距，暖铜／哑铁灰轨条及接头：8/8 为 **0 个不同通道**。
- 已实际打开 [局部对照证明](p2-components-proof.png)：上下铰链、左右卡扣、四角铆钉、暗金顶部卡扣与上下刻度齐全；铜／铁灰轨距、压边、接头尺寸一致。此图刻意不画共用盘体，不能当整页截图。
- [manifest.json](../manifest.json) 与 [ledger-patch.json](../ledger-patch.json) 保存实际尺寸、锚点、SHA 和来源。补丁按 key 合并，不覆盖共享台账或 rigs。
- 产品约束：保持低压、可理解的状态区别，不增加文字、进度或装饰规则；本轮不改玩法与产品宣言。

复现：在仓库根运行 `node art/ui/route/packing/build.mjs`。需已有 Playwright 和 Chromium；依赖不在仓库安装时可用 `PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs` 指向已安装模块。生成器使用仅绑定 `127.0.0.1` 的临时 HTTP 服务，结束后关闭。首次运行曾受沙箱禁止 localhost 监听而失败，获工具权限后正常生成；另修正过生成脚本取端口的调用错误，最终执行退出码 0。

## 未完成范围

整页材质、遮挡和构图与 P2 局部像素结果分别记录。共用件待交付后替换占位并重采。正式客户端接入、触控、存档、生命周期、动效与实体微信待验。
