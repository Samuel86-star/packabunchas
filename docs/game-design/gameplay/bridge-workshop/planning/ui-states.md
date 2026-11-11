# 陨石立交 · 界面状态速查

[玩法 PRD](PRD.md) · [全部低保真](README.md#当前低保真) · [美术交付](../ui-art/README.md)

| 参考 | 策划交付 | 状态语义 |
| --- | --- | --- |
| [initial.png](../ui-art/initial.png) | [局内母版与过程状态](board-states/board-states.md) | 双路目标、观察与落层、持握转向、预览拒绝、回槽与工具状态；B04 有 320／390／430 三尺寸排版。 |
| [试跑分镜](trial-flow/trial-flow-lowfi.png) | [试跑、诊断与通过](trial-flow/trial-flow.md) | 三项检查分别报告；失败保留棋盘，首个有效改盘使旧报告失效；通过后固定局面。 |
| [成果交接](completion/completion-lowfi.png) | [通行回执与成果交接](completion/completion.md) | 通过即完成，自动保存；写入失败静默重试。回执给宿主出口，重复浏览不重复登记。 |
| [菜单与恢复](session-menu/session-menu-lowfi.png) | [菜单、离开与续局](session-menu/session-menu.md) | 单层菜单、三步玩法说明、免确认可撤销重玩、中断清理与静默恢复。 |
| [B01 首教](onboarding/onboarding-lowfi.png) | [首教与迁移](onboarding/onboarding.md) | B01 读层、B02 平转、B03 迁移、B10 翻面，逐条呈现可回看。 |
| [三层提示](hint-drawer/hint-drawer-lowfi.png) | [提示纸签](hint-drawer/hint-drawer.md) | 观察、关系、具体一步逐层请求，失效回退降级。 |
| [提示商业化](hint-drawer/hint-monetization-lowfi.png) | [每关解锁阶梯](hint-drawer/hint-drawer.md#每关解锁阶梯) | 每关首次免费、第二次分享、后续激励广告；实际展示计次、同提示免费回看、中断补发。 |

低保真采用 B01／B04 真实候选题面与规则复演，美术图提供构图；全部生成稿的绘制源见 [Python/Pillow 绘制器](../../../../../demo/tools/bridge-workshop-planning/README.md)。拖放幽影与拒绝、实际剖层画面、保存中与轻动效过程仍待补专项图稿。正式接入的动态状态、实际触区、宿主广告／分享能力和美术需随当前构建验收。
