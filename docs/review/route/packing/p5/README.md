# 船舱拼装 P5 客户端动效实采

本次实采在 Chromium 的微信浏览器适配层运行正式 `game.js`，实体微信设备待验。每组使用独立浏览器环境与隔离存档。从正式船坞进入船舱拼装，翻到待命伙伴所在页、拖入最后一块 D、登记通关，再点成果页返回控件。

## 画面与实际操作

[四画面同步视频](../../../../maintenance/repo-cleanup-audit.md#archive-0828) 从左到右是 **P18 390×844、P18 320×568、P24 390×844、P24 320×568**。两档按原像素显示，小屏下方填空。视频为 20 fps、49 帧、2.45 秒，使用手动游戏时钟逐帧截图后编码。游戏时间覆盖返回航线并将船坞拖入视野后的 0–2400 ms。

| 同状态实采 | 390×844 | 320×568 |
| --- | --- | --- |
| P18 首次完成，仅推进一格，下一关 P19 | [300 ms](../../../../maintenance/repo-cleanup-audit.md#archive-0822) | [300 ms](../../../../maintenance/repo-cleanup-audit.md#archive-0817) |
| P24 首次完成，章节 2 合拢点灯，下一关 P25 | [300 ms](../../../../maintenance/repo-cleanup-audit.md#archive-0823) | [300 ms](../../../../maintenance/repo-cleanup-audit.md#archive-0818) |
| P24 合拢轨道 | [1200 ms](../../../../maintenance/repo-cleanup-audit.md#archive-0824) | [1200 ms](../../../../maintenance/repo-cleanup-audit.md#archive-0819) |
| P24 已点灯，转入低亮待机 | [2400 ms](../../../../maintenance/repo-cleanup-audit.md#archive-0826) | [2400 ms](../../../../maintenance/repo-cleanup-audit.md#archive-0821) |
| P24 减少动态效果 | [稳定完成态](../../../../maintenance/repo-cleanup-audit.md#archive-0825) | [稳定完成态](../../../../maintenance/repo-cleanup-audit.md#archive-0820) |

[减动效同泊位双尺寸对照](../../../../maintenance/repo-cleanup-audit.md#archive-0827)

P24 默认焦点在 P25，章节 2 船坞位于屏幕下方。补充测试确认先等待 1000 ms 时，地图偏移不变、船坞时间仍为 `null`；真实向上拖动地图使其出现后，船坞才从 `0` 开始。勾记和下一关解锁在返回时发生，不随船坞等待重播。详见 [屏外等待检查](offscreen-wait.json)。

## 验证与限制

- 六组主场景通过：P18/P24 × 标准/小屏四组常规动效，两组 P24 减动效；页面错误为 0。
- 返回帧实际绘制完成徽章 `node_check_reveal` 和下一关 `node_unlock`。正式进度已经是完成／可玩，动画不决定开放。
- 当前章节每次确认只走 `20 / total` 原素材像素的一格；P18 不点亮窗口，P24 才播放合拢和点灯。验证实际 Spine 骨骼/槽位绘制记录及单一回执，不以独立预览替代接入证据。
- 设置、后台和离开页面会取消回执，恢复后不重播且保留完成进度。改变尺寸保留同一回执与时间；随后离开页面正确取消。减少动态效果的完整绘制记录跨 2200 ms 保持一致。
- 最后点灯转入待机时，1750–2400 ms 各 50 ms 采样的窗口 alpha 变化不超过 0.0031，避免切到任意待机相位造成突然变亮。
- 已实际查看两档整页及船坞局部；以 P4 认可位置对齐比较后，船壳、门框和坡道锚点吻合，未见重复船体、明显接缝或大范围泛光。装配位移和暖窗反馈很克制，小屏主观可读性仍需主美／用户确认。
- 原生 `.spine` 源工程、共用 UI 正式件和实体微信验收仍按上层交接记录的未决状态处理，本次没有修改这些门禁。

[实际版本、源码 SHA-256、关键帧与检查结果](report.json) 使用候选构建的实际文件哈希；HEAD 只标明工作树基底，不代表全部改动已经提交。原始逐帧整屏、最后一步、成果返回帧和完整轨道采样放在 `/private/tmp/packing-route-p5-frames/`，仓库仅保留十张代表图和一段同步视频。

先构建正式微信候选，再从仓库根目录执行。`PACKING_CANDIDATE` 默认使用当前仓库。`PLAYWRIGHT_MODULE` 指向已有 Playwright。

```sh
PACKING_CANDIDATE=/path/to/candidate PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node demo/tests/packing-route-motion-browser.mjs
PACKING_WAIT_ONLY=1 PACKING_CANDIDATE=/path/to/candidate PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node demo/tests/packing-route-motion-browser.mjs
```

动画回应真实完成，取消时保留通关记录，减少动态效果仍显示最新完成状态。对应产品宪章的低压、可中断和成果留存。
