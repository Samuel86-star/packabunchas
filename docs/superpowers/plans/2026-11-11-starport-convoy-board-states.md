# Starport Convoy Board States Revision Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 让星港编队 board-states 的图文数据一致，恢复用户认可的 `ui-art/board.png` 布局与规则语义，并补齐 320 小屏编辑链。

**Architecture:** 继续使用现有 Pillow 确定性生成器。以具名状态数据驱动两张 board-states 图片；认可母版样式通过 `approved_shell` 状态开关仅用于本轮两个场景，避免本轮意外重绘其他专项稿。文档中的分镜编号、坐标、额度和生成结果保持一致。

**Tech Stack:** Python 3、Pillow、`unittest`、现有 `demo/tools/starport-convoy-planning/render.py`。

## Global Constraints

- `docs/game-design/gameplay/starport-convoy/ui-art/board.png` 是用户本轮明确认可的视觉与布局基准。
- 低保真可省略纹理，不可改变伙伴队列、汇口方向、出口、HUD、行车说明和底部工具区的语义。
- C24 坐标原点左上，x 向右、y 向下；②起点 `(1,1)`，第一汇口 `(1,3)`；③起点 `(6,1)`，第二汇口 `(4,4)`。
- 可编辑占轨格包含起点和出口，固定轨与汇口免费。
- 本轮只写入 board-states 两张 PNG、对应 Markdown、生成器、生成器测试和本计划；不改游戏运行代码。
- 使用 `SC_LOFI_FONT='/System/Library/Fonts/Hiragino Sans GB.ttc'` 与 `SC_LOFI_FONT_BOLD='/System/Library/Fonts/STHeiti Medium.ttc'` 渲染；渲染后人工检查字形和布局。
- 不提交 git；用户未要求 commit。

---

### Task 1: 校正 C24／C17 状态数据与反馈

**Files:**
- Modify: `demo/tools/starport-convoy-planning/render.py:370-452`
- Create: `demo/tools/starport-convoy-planning/test_render.py`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/board-states/board-states.md:24-39`
- Generate later: `docs/game-design/gameplay/starport-convoy/planning/board-states/board-states-lowfi.png`

**Interfaces:**
- Consumes: 现有 `LEVELS`、`parse_board()`、`phone()`、`grid_board()`、`tag()`、`toolbar()`。
- Produces: `C24_FIRST_STROKE = {(1,1): 'S', (1,2): 'NS'}`；`reject_edge=((6,1),(5,1))`；C17 合法 5/5 布局；供 Task 2／3 复用的具名状态。

- [x] **Step 1: 写失败测试，锁定首笔、拆除、撤销和拒绝标记**

```python
import importlib.util
import unittest
from pathlib import Path
from unittest.mock import patch

MODULE_PATH = Path(__file__).with_name('render.py')
SPEC = importlib.util.spec_from_file_location('sc_render', MODULE_PATH)
sc = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(sc)


def captured_states(scene):
    with patch.object(sc, 'grid_board') as board, patch.object(sc, 'text'), patch.object(sc, 'textw', return_value=20):
        scene()
    return [call.args[6] for call in board.call_args_list if len(call.args) > 6]


class BoardStateTests(unittest.TestCase):
    def test_c24_first_stroke_uses_two_cells(self):
        states = captured_states(sc.scene_board_states)
        self.assertIn({'preview': sc.C24_FIRST_STROKE}, [
            {'preview': s.get('preview')} for s in states if s.get('preview') and s.get('level_id') == 24
        ])
        self.assertEqual(len(sc.C24_FIRST_STROKE), 2)

    def test_c24_rejection_marks_crate_boundary(self):
        states = captured_states(sc.scene_board_states)
        self.assertTrue(any(s.get('reject_edge') == ((6,1),(5,1)) for s in states))

    def test_c24_delete_then_undo_has_zero_then_two(self):
        states = captured_states(sc.scene_board_states)
        c24 = [s for s in states if s.get('level_id') == 24]
        self.assertTrue(any(s.get('budget') == '0/17' and not s.get('tracks') for s in c24))
        self.assertTrue(any(s.get('budget') == '2/17' and s.get('tracks') == sc.C24_FIRST_STROKE for s in c24))
```

- [x] **Step 2: 运行测试并确认失败**

Run:

```sh
python3 -m unittest discover -s demo/tools/starport-convoy-planning -p 'test_*.py' -v
```

Expected: FAIL；当前生成器没有 `C24_FIRST_STROKE`，且拒绝态没有 `reject_edge`。

- [x] **Step 3: 写入正确状态数据**

```python
C24_FIRST_STROKE = {(1,1): 'S', (1,2): 'NS'}
C17_VALID_TRACKS = {
    (0,2): 'N', (0,1): 'SE', (3,2): 'NE', (4,2): 'EW', (5,2): 'W',
}
C24_C_FIRST_SEGMENT = {
    (6,1): 'S', (6,2): 'NS', (6,3): 'NS', (6,4): 'N',
}
C24_C_JOINED = {
    (6,1): 'S', (6,2): 'NS', (6,3): 'NS', (6,4): 'NS',
    (6,5): 'NW', (5,5): 'NE', (5,4): 'SW',
}
```

首笔预览和提交均使用 `C24_FIRST_STROKE`，额度均为 `2/17`。拆除后 `tracks={}`、`budget='0/17'`；撤销后恢复 `C24_FIRST_STROKE` 和 `2/17`。③遇箱拒绝保留首笔，增加 `reject_edge=((6,1),(5,1))`。C17 超额预览保留六格，拒绝后增加 `reject_cell=(5,2)`；另增 `C17_VALID_TRACKS` 的 `5/5` 成功布局。

- [x] **Step 4: 绘制拒绝位置和超额位置**

在认可壳棋盘上支持 `reject_edge` 与 `reject_cell`：红色叉标位于尝试边或尝试格中心，不改变 `tracks`、`preview` 或额度。C17 预览使用高对比虚线，不用接近网格底的浅灰线。

- [x] **Step 5: 更新文档状态表**

文档改为按实际图片编号列出每个状态；首笔统一 `2/17`，拆除后 `0/17`，撤销后 `2/17`，③首段 `4/17`，跨窗续接后 `7/17`，C17 合法绕桥 `5/5`。

- [x] **Step 6: 运行测试**

Run: 同 Step 2。

Expected: 与 Task 1 相关的测试 PASS；小屏链测试在 Task 3 加入前不存在。

### Task 2: 恢复认可母版的布局与规则语义

**Files:**
- Modify: `demo/tools/starport-convoy-planning/render.py:11-35,161-323,337-452`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/board-states/board-states.md:5-39`
- Generate later: 两张 board-states PNG

**Interfaces:**
- Consumes: Task 1 状态数据；`approved_shell=True`。
- Produces: 伙伴车厢绘制、方向性汇口、出口门、认可 HUD、图文行车说明、底部固定工具区；其他场景继续使用原样式。

- [x] **Step 1: 增加认可壳的视觉回归断言**

```python
def test_board_scenes_use_approved_shell(self):
    states = captured_states(sc.scene_board_states)
    self.assertTrue(states)
    self.assertTrue(all(s.get('approved_shell') for s in states))
```

Expected before implementation: FAIL。

- [x] **Step 2: 实现认可壳组件**

`phone()` 在 `approved_shell` 下使用星空色背景、暖纸 HUD、玩法名「星港编队」、与棋盘同色的伙伴车厢队列；右侧完整容纳「已归队」「轨道」及数值。`C24`／`C17` 只出现在图外分镜标题。

`grid_board()` 在认可壳下使用深青棋盘、铜色固定轨、带编号车厢、明确两入一出箭头汇口和出口门。绿色 `X` 不再表示出口。

`toolbar()` 在认可壳下使用图标＋文字、44px 以上触区、独立底板；工具栏底边距手机底部 12px，不再留下底部大空白。行车说明保留标题、操作图示与当前状态短句。

- [x] **Step 3: 对齐三尺寸母版**

320 使用 32px 全图格；390 使用 52px 全图格；430 使用 58px 全图格。棋盘保持正方形。三尺寸均使用同一 HUD 和底部锚定规则。320 全图显示独立「放大铺轨」，390／430 直接编辑。

- [x] **Step 4: 更新文档尺寸和视觉基准说明**

将三尺寸格尺改为 32／52／58；明确图内玩法名与伙伴队列继承认可母版，C 编号仅作图外评审标签。删除旧的 04–16 编号映射，改用最终实际分镜编号。

- [x] **Step 5: 运行测试并人工检查临时图**

Run:

```sh
SC_LOFI_FONT='/System/Library/Fonts/Hiragino Sans GB.ttc' SC_LOFI_FONT_BOLD='/System/Library/Fonts/STHeiti Medium.ttc' python3 -B demo/tools/starport-convoy-planning/render.py --output /tmp/sc-lofi-review
```

Expected: 生成成功；两张目标图的 HUD 无额度越界，出口不显示 `X`，汇口方向可见，底部工具区锚定。

### Task 3: 补齐 320 小屏完整编辑链并交付

**Files:**
- Modify: `demo/tools/starport-convoy-planning/render.py:337-452`
- Modify: `demo/tools/starport-convoy-planning/test_render.py`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/board-states/board-states.md`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/README.md:23-24`
- Generate: `board-master-lowfi.png`、`board-states-lowfi.png`

**Interfaces:**
- Consumes: Task 1 的 `C24_C_FIRST_SEGMENT`、`C24_C_JOINED`；Task 2 的认可壳。
- Produces: 44px 裁剪棋盘视窗、「放大铺轨／移图／全图」、③首段 4/17、锚点保留、第二段续接 7/17。

- [x] **Step 1: 写小屏链失败测试**

```python
def test_small_screen_chain_has_zoom_pan_and_join(self):
    states = captured_states(sc.scene_board_states)
    self.assertTrue(any(s.get('cell_size') == 44 for s in states))
    self.assertTrue(any(s.get('viewport') for s in states))
    self.assertTrue(any(s.get('tracks') == sc.C24_C_FIRST_SEGMENT and s.get('budget') == '4/17' for s in states))
    self.assertTrue(any(s.get('tracks') == sc.C24_C_JOINED and s.get('budget') == '7/17' for s in states))
```

Expected before implementation: FAIL。

- [x] **Step 2: 实现 44px 裁剪视窗**

增加 `grid_board_view()`，把棋盘绘制到透明层，再用圆角矩形 mask 粘贴到指定 `viewport`。视窗外不得覆盖 HUD、说明或工具区。放大取景延续 Task 2 棋盘图形。

- [x] **Step 3: 完成 14 帧状态表**

最终顺序固定为：01 全图、02 放大、03 首笔预览 2/17、04 首笔提交 2/17、05 拆除后 0/17、06 撤销后 2/17、07 ③遇箱拒绝、08 C17 超额预览 6/5、09 C17 拒绝后 0/5、10 C17 合法绕桥 5/5、11 ③首段 4/17 与移图锚点、12 跨窗续接 7/17、13 C24 满额 19/17 拒绝、14 C17 拆出口段后 3/5。

- [x] **Step 4: 运行全部生成器测试**

Run:

```sh
python3 -m unittest discover -s demo/tools/starport-convoy-planning -p 'test_*.py' -v
```

Expected: 全部 PASS。

- [x] **Step 5: 重绘并人工验收目标图片**

先用 `--output /tmp/sc-lofi-review` 生成并读取两张目标图；确认后仅把这两个场景写入策划目录。核对 14 帧顺序、2/17→0/17→2/17、4/17→7/17、6/5 拒绝与 5/5 合法布局、17/17→19/17 拒绝、C17 拆出口后 3/5、44px 视窗、出口／汇口语义、HUD 和底部锚定。

- [x] **Step 6: 检查最终差异与非目标文件**

Run:

```sh
git status --short
git diff --check
git diff -- docs/game-design/gameplay/starport-convoy/planning/board-states docs/game-design/gameplay/starport-convoy/planning/README.md demo/tools/starport-convoy-planning docs/superpowers/plans/2026-11-11-starport-convoy-board-states.md
```

Expected: 无空白错误；游戏运行代码和其他玩法的既有文件未被修改。最终报告列出实际修改、测试结果和静态稿未覆盖的实机边界。

---

### Task 4: 降低视觉保真并保留结构与状态

**Files:**
- Modify: `demo/tools/starport-convoy-planning/render.py`
- Modify: `demo/tools/starport-convoy-planning/test_render.py`
- Modify: `demo/tools/starport-convoy-planning/README.md`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/board-states/board-states.md`
- Regenerate: 两张 board-states PNG

- [x] **Step 1: 写扁平色板失败测试**

新增 `test_board_shell_uses_flat_lowfi_palette`，禁止星空底 `(24,64,70)` 与皮革底 `(91,55,35)`。首次运行 FAIL；改用 `get_flattened_data()` 后确认无警告并仍为预期 FAIL。

- [x] **Step 2: 保留布局，简化绘制**

`approved_phone` 保留 HUD 和伙伴顺序；`ship_token` 改为颜色、简单轮廓和编号；`approved_grid_board` 改用共享浅色板；`approved_toolbar` 改为文字按钮；删除不再使用的 `tool_icon`。不改变 14 帧、坐标、额度、44px 视窗或底部锚定。

- [x] **Step 3: 更新维护边界文档**

明确 `board.png` 只提供布局与信息层级，不复制或嵌入美术图片。视觉调整集中在共享色板和基础绘制函数。

- [x] **Step 4: 渲染并人工检查**

运行 11 项测试，全部 PASS。读取临时三尺寸母版和 14 帧状态图，确认浅底、色块伙伴、线性设施、文字按钮和完整小屏链。正式 PNG 与临时审阅 PNG 哈希一致，其他 8 张专项图字节不变。

---

### Task 5: 重排大分辨率垂直空间

**Files:**
- Modify: `demo/tools/starport-convoy-planning/render.py`
- Modify: `demo/tools/starport-convoy-planning/test_render.py`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/board-states/board-states.md`
- Regenerate: `board-master-lowfi.png`

- [x] **Step 1: 写大屏布局失败测试**

新增 `test_large_master_centers_board_and_groups_controls`，要求 390／430 棋盘上下剩余间距相等，行车说明与按钮区间隔 12px，同时锁定 320 的 `(126,360,430)` 不变。首次运行 FAIL。

- [x] **Step 2: 实现垂直布局函数**

新增 `master_vertical_layout()`。大屏将棋盘放在 HUD 与底部控制组之间居中；说明与按钮区固定 12px 间隔。320 保持完整棋盘优先的旧布局。

- [x] **Step 3: 渲染并验证**

运行 12 项测试，全部 PASS。读取临时母版，确认大屏不再出现说明与按钮之间的大空带。正式图与临时图哈希一致，320 面板与调整前逐像素一致。

---

### Task 6: 简化行车说明与视窗按钮文案

**Files:**
- Modify: `demo/tools/starport-convoy-planning/render.py`
- Modify: `demo/tools/starport-convoy-planning/test_render.py`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/board-states/board-states.md`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/PRD.md`
- Regenerate: 两张 board-states PNG

- [x] **Step 1: 写文案失败测试**

新增 `test_instruction_copy_is_progressive_and_plain`，要求全图仅一行「全图查看 · 放大后编辑」，放大默认仅「44px 编辑」，按钮改为「拖动移图」「返回全图」，移图状态显示「松手回铺轨」。首次运行 FAIL。

- [x] **Step 2: 简化状态说明**

保留手势和布局，合并重复的两行反馈。HUD 已表达的额度不在说明区重复；错误与拒绝仍优先展示必要反馈。

- [x] **Step 3: 渲染并验证**

运行 13 项测试，全部 PASS。读取两张临时图，确认新按钮文案可读，说明区不再常驻两行操作教程。正式 PNG 与临时 PNG 哈希一致。

---

### Task 7: 全分辨率全图直接编辑

**Files:**
- Modify: `demo/tools/starport-convoy-planning/render.py`
- Modify: `demo/tools/starport-convoy-planning/test_render.py`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/PRD.md`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/README.md`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/board-states/board-states.md`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/ui-states.md`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/onboarding/onboarding.md`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/session-menu/session-menu.md`
- Modify: `docs/game-design/gameplay/starport-convoy/planning/trial-run/trial-run.md`
- Regenerate: 两张 board-states PNG

- [x] **Step 1: 写全图编辑失败测试**

要求三尺寸格尺为 44／52／58，320 布局为 `(126,None,440)`，状态说明并入底部工具区；禁止三个视窗按钮和 `viewport`。保留③首段 4/17、续接 7/17 及既有额度反例。首次运行 4 项 FAIL。

- [x] **Step 2: 删除视窗和移图实现**

320 改为 44px 全图直接编辑；底部工具区高度 116px，单行状态并入其中。删除 `grid_board_view` 和说明区视窗控件分支。删除重复的放大初始帧，保留 13 个有效状态。

- [x] **Step 3: 同步目标规格**

PRD、board-states、索引、首教、续局和复盘统一为全图直接编辑。根目录 `README.md` 描述旧独立原型运行行为，保持不动。

- [x] **Step 4: 渲染并验证**

运行 13 项测试，全部 PASS。读取临时图，确认 320 的 308×308 棋盘完整可见，底部工具区不重叠，三个视窗按钮消失。正式 PNG 与临时 PNG 哈希一致，`git diff --check` 通过。