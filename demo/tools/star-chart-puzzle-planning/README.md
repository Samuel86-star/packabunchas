# 拼合星图低保真生成源

用 Node 导出真实设计状态，再由 Python／Pillow 生成 10 张 planning 低保真。生成器只读取五道代表题的净图、固定切分、动作重放和事务场景，不读取正式 PNG，不写 `ui-art`、游戏、存档或历史图册。

## 临时评审

从仓库根执行：

```powershell
python -B demo/tools/star-chart-puzzle-planning/render.py --output "$env:TEMP/sc-lofi-review"
```

先逐张目检临时目录，再显式写正式 planning：

```powershell
python -B demo/tools/star-chart-puzzle-planning/render.py --output docs/game-design/gameplay/star-chart-puzzle/planning
```

每次都会重导数据、重放校验并重渲全部面板；没有局部缓存或手改 PNG 的入口。输出先在同级临时目录完整生成并校验，再成组替换目标目录；中途失败不会覆盖上一版正式稿。仓库内只允许写上述 planning 目录，`ui-art`、运行代码和历史 review 路径会被拒绝。

## 数据与输出

- `export-data.mjs` 先运行 `design-validation.mjs`，然后读取 `design-data.mjs`、`design-transactions.mjs`、`cut-config.json` 和五张源图，核对片 ID、预置、初向、候选顺序、边符号与 SHA-256。
- `planning-panels.mjs` 只定义面板、状态引用、视口和展示说明，不复制关卡数值。
- `render.py` 统一绘制棋盘、真实拼片、三片横滑托盘、单行底栏、顶部提示、弹层和说明裁切。拖动片在托盘只留中性占位；托盘页点只读，说明页点有动作和至少 44×44 触区。说明截图来自同一批生成画面，不冒充实机截图。
- `lowfi-manifest.json` 分别记录每帧 `stateId + stateActions` 与 `transactionActions`、视口、源图哈希、区域、触区动作、文字检查、输出哈希及证据边界；可独立重放玩法状态和事务流程。字体路径与哈希也写入清单。

固定输出：

1. `board-states/board-master-lowfi.png`
2. `board-states/board-states-lowfi.png`
3. `board-states/capacity-lowfi.png`
4. `piece-controls/piece-controls-lowfi.png`
5. `hint-drawer/hint-drawer-lowfi.png`
6. `hint-drawer/hint-monetization-lowfi.png`
7. `onboarding/onboarding-lowfi.png`
8. `session-menu/gameplay-guide-lowfi.png`
9. `completion/completion-lowfi.png`
10. `session-menu/session-menu-lowfi.png`

## 字体与检查

使用 Python 3、Pillow 和微软雅黑（`C:/Windows/Fonts/msyh.ttc`／`msyhbd.ttc`，缺省回退 simhei）。可用 `SC_LOFI_FONT`／`SC_LOFI_FONT_BOLD` 指定兼容字体；替换后必须全量重渲并重新目检。找不到可用中文字体或显式指定路径不存在时直接失败，不静默回退到缺字字体。

```powershell
node --test demo/tests/star-chart-planning-transactions.test.mjs demo/tests/star-chart-planning-data.test.mjs demo/tests/star-chart-planning-render.test.mjs demo/tests/star-chart-planning-evidence.test.mjs demo/tests/star-chart-planning-files.test.mjs
```

测试在独立临时目录生成两次，检查 10 张 PNG、manifest、源状态、动作链、事务重放、说明返回、输出哈希、44 px 触区、8 px 间距、棋盘居中、固定托盘槽、底栏／胶囊预算、文字边界及字节级可复现性；还会注入中途失败、缺字体和长文案，验证不覆盖旧稿并拒绝溢出。

这些结果只证明静态目标稿和来源一致，**不证明真实运行、最近槽算法、真机手势、原生安全区、存档 IO、宿主广告／分享、真人体验或 22 关生产完成**。保存、商业化、恢复与回执均为目标规格；宿主能力不可用时不得宣称已接入或验收。
