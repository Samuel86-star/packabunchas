# 船舱拼装 P4 静态客户端验收

**共用 UI 占位待正式件替换重采。** 四态内盘、共用挂件与动作签仍是封板原型占位，浏览器顶部使用视觉占位胶囊。微信适配层由真实 `game.js` 通过本机 Chromium 运行，保留宿主胶囊空间，宿主胶囊本体没有烘焙在 Canvas 图里。实体微信待验。

| 宿主与尺寸 | 同位「继续」 | 补充检查 |
| --- | --- | --- |
| 浏览器 390×844 | [真实运行](packing-A-web-390x844-resume.png) | 第 18 关盘心 `(224.25,481)` |
| 浏览器 320×568 | [真实运行](packing-A-web-320x568-resume.png) | 第 18 关盘心 `(184,324)` |
| 正式微信适配层 390×844 | [真实运行](packing-A-wechat-adapter-390x844-resume.png) | 从船坞进入，设置关闭后保持选关偏移 |
| 正式微信适配层 320×568 | [真实运行](packing-A-wechat-adapter-320x568-resume.png) | [同位出发](packing-A-wechat-adapter-320x568-depart.png)、[正式第 24 关](packing-D-wechat-adapter-320x568-real-checkpoint24.png) |
| 320×568 触摸滚动 | [首限位](packing-D-wechat-adapter-320x568-first-limit.png)、[跨缝](packing-D-wechat-adapter-320x568-seam-1.png)、[末限位](packing-D-wechat-adapter-320x568-last-limit.png) | [边缘重玩进入](packing-D-wechat-adapter-320x568-hit-edge.png)，52×52 px 视口命中 |
| 320×568 渲染器夹具 | [三位数检查](packing-A-renderer-fixture-320x568-three-digits.png) | 118/120 是隔离排版夹具，正式目录为 60 关 |

两宿主共 12 组 A/D 记录，页面错误 0。样本使用隔离的 P18 可恢复盘面和同位未开局盘面。通过 Canvas 绘制调用计数确认，A 的加载完成首屏每个可见图块只绘一份底图与固定火箭。原生 `.spine`、设备运行和共用正式件终审留待后续。 [结构化用例记录](report.json) [构建输入哈希](build.json) [复现与范围](../../../../dev/route/packing/packing-p3-p4-delivery.md)
