# 陨石立交 · 原型验收

[研发接入](../../../dev/gameplay/bridge-workshop/README.md) · [旧设计图册哈希](design-atlas-evidence.json) · [共用开场与专项验收](../../../game-design/gameplay/opening-development.md)

## 既有检查与复验入口

- `node --test demo/tests/bridge-workshop*.test.js demo/tests/fusion-bridge.test.js demo/tests/voxel-rules.test.js`：覆盖原规则、历史截断后的保存重载、完成提示、碰撞原因、静态解集与完整枚举一致性、生产双指判别、长时间正反旋转、连续旋转抓取点及90°提交的投影连续性。
- `demo/tests/bridge-workshop-regression-browser.mjs`：合并写盘、回弹中断后恢复、辅助上下层入口、静止页面提示剖层动画、手动放置上层提示、完成提示后重载、真实放置后的抽屉稳定性，及390×844／320×568／320×500与模拟安全区。
- `demo/tests/bridge-workshop-browser.mjs`：390×844／320×568真实CDP触摸，持握中X/Y/Z旋转、全题通关、重叠／越界红框、松手弹回、触点取消、相机／剖层、撤销／重置、保存重载、保存失败与损坏保护；另检查390×780／430×932边界。采集结果写入系统临时目录；当前设计图册不作为运行证据。
- `demo/tests/bridge-workshop-input-browser.mjs`：鼠标持握滚轮／R、主指持握期间副指切层、触摸取消和真实窗口resize检查通过。`demo/tests/bridge-workshop-ui-browser.mjs`验证说明页嵌入的真实试玩及预览存档隔离。
- `demo/tests/bridge-workshop-drag-browser.mjs`：390／320两尺寸、鼠标与真实CDP触摸共108次自然拖放；从可见顶面／侧面拿起，拖出再回原处不跳格；四个相机方向移动一格、整体视图拿起上层构件保持高度、从抽屉可见面直接拖入及放后棋盘静止。
- A、C初始姿态为三格高，必须先翻转才能进入3×3×2空间；B初始姿态存在直接合法落点。没有自动变形／自动纠正朝向。
- 继承确定性推理、免费恢复与可退出的产品支柱；删除机械式控制区不削弱刚体约束。既有自动检查不能替代新版本实测；尚未验收实体iPhone／微信的帧率、耗电、真实来电中断、双指学习成本或自愿续玩。
