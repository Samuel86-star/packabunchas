# 船舱候船口袋与伙伴旋钮 · 当前原生复核

[玩法说明](../../../game-design/gameplay/packing/README.md) · [独立静态美术稿](../../../game-design/gameplay/packing/ui-art/README.md#手机旋转与候船口袋美术图) · [低保真与规格](../../../game-design/gameplay/packing/planning/board-states/board-states.md#手机--伙伴旋转与候船横滑) · [来源指纹](candidate-trays.json)

## 当前行为

舱内、袋内普通伙伴的旋钮统一在占格包围框正上方居中。可见圆钮直径 `30 × _unit`，下沿距身体上缘 `2 × _unit`，只留短竖线。完整触区向上扩展，至少 44×44 实际像素，包含整个圆钮；手型指引点实际圆钮中心，无障碍与纸签文案均说明“正上方”。拖动、翻页或失去选中时收起，固定及重型伙伴没有单体旋钮。

伙伴仍按实际轮廓居中于完整浅纸面，槽宽为纸宽三分之一，后页补位后不足三件整组居中。紧凑屏纸袋高度目标为 `184 × _unit`，长屏为 `190 × _unit`；顶部保留棋盘底边至少 5 单位净空。增加的小屏留白容纳高伙伴上方圆钮，不压上沿纸签。伙伴最大轮廓边仍为 `48 × _unit`／`56 × _unit`；核心棋格、底栏位置不变。

顶部伙伴与转舱键冲突时优先只平移受阻键，保留原文字。四键锁舱行无足够空间时才在旋钮左右使用紧凑键，保留左右舱与锁定/解锁状态、至少44实际像素触区和独立命中。按下到松开期间不移动控件。只读页点、底部完整短横说明、鼠标/触屏共用横滑规则保留。

## 验证范围

- `packing_rotation_layout_test.gd`：320×568、390×844、底部安全区34，1872个布局案例，0失败。覆盖30关普通伙伴袋内四向和每个合法舱内落位，检查水平居中、可见2单位间距、44实际像素触区、纸签/关键控件避让、手型目标；单舱/双舱转动与锁扣真实输入、旋钮点击及抓取收起均通过。
- `packing_candidate_tray_test.gd`：1460个候船状态，四档320×568、390×844、720×1280、720×1560，0失败。保留完整纸面中线、三槽与补位、翻页、文字/页点净空、核心棋格和比例检查。
- `packing_motion_test.gd`：30关三尺寸原生输入、提示、旋转、分页、转舱/锁舱、保存失败重试及起飞回归通过。保存拒绝用例会按设计输出存储错误。
- `packing_gesture_board_test.gd`：30关手型与真实动作、跨页打断、只读回放及320/390×0/34安全区回归，单独记录于来源指纹。引导使用更新后的圆钮可见中心。

当前 Godot 4.7.2 OpenGL Compatibility / Apple M5，1×原生实采，不读取真实存档。`/tmp/packing-rotation-runtime/` 保留16张整页：两档 P01三件中间选中、P09多页中间选中、单件高伙伴、P05最后一位紫色竖条、P01舱内顶部/中间、P05单舱顶部、P30双舱锁扣顶部。整页与关键局部已实际查看。P05紫色竖条使用正式见证动作，跳过C的登船；其他捕获的舱内摆放均先验证合法。详细临时日志位于 `/tmp/*rotation*.log`；仓库按开发切片约定不新增整屏图册。

功能和当前原生视觉复核通过；实体触屏、实体微信性能和用户最终美术认可未由本轮验证。headless宿主有系统证书读取告警，候船测试退出仍有既有ObjectDB/resource清理告警；进程退出码0且断言通过，不表示这些告警已修复。

## 设计图、资源与产品约束

原 `demo/tools/packing-planning/render.py` 重导19号手机旋转图，171个分镜、1156个活动矩形检查通过；未改原棋格尺度。独立 `candidate-trays.gd` 素材画板同步正上方旋钮及当前比例，12张局部稿通过检查并实际查看，`candidate-trays.py` 重新排版当前 `ui-art/details/mobile-controls.png`，清单指纹同步。该画板不实例化游戏场景，不使用运行截图。

未新增运行纹理，原机库、船壳、皮袋、布料与字体继续使用；本次没有应删除的旧运行副本或导入缓存。已覆盖原低保真与静态美术图，不留旧位置的当前图副本。服务于产品宪章的可读操作、可信空间因果及安全试错：旋钮归属清楚，非法旋转保持原位置/朝向/历史，规则与提示授权未改变。

```sh
/Applications/Godot.app/Contents/MacOS/Godot --path godot \
  --script res://tests/packing_rotation_layout_test.gd -- /tmp/packing-rotation-runtime
/Applications/Godot.app/Contents/MacOS/Godot --path godot \
  --script ../demo/tools/packing-art-review/candidate-trays.gd -- \
  "$PWD/demo/tools/packing-art-review/candidate-trays.json" /tmp/packing-rotation-static
python3 demo/tools/packing-art-review/candidate-trays.py \
  --artboards /tmp/packing-rotation-static \
  --output docs/game-design/gameplay/packing/ui-art/details/mobile-controls.png
```

微信集成验收使用 Godot 4.7.2，扫码预览构建为 `94d467bdad1f`。本机微信适配层用同版游戏脚本在 320×568、390×844、430×932 上重现 P05 剩一位竖向紫色伙伴的局面。触摸身体后，三档都显示正上方旋钮、完整标题和左右暖铜舱壁。放入最后一格后，三次均直接绘出 P06 首帧并开放操作。独立序列回放覆盖全部 29 次同站续关。开发者工具复编时曾有一次运行分包等待 30 秒超时，再次编译后进入大厅并成功挂载船舱分包。实体手机上的帧时间仍待扫码复测。[P05 实采](runtime/p05-selected-before-takeoff.webp) · [帧率证据](phone-performance.md)
