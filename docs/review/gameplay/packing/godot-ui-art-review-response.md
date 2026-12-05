# 船舱拼装（Godot 端）· UI 与美术复核答复

| 编号 | 级别 | 定性 | 核对结果 |
| --- | :---: | --- | --- |
| `PK-ART-01` | P0 | 确认待修 | P01 确实单独绘制伙伴并拉伸整张口袋。现有切件和共用绘制足以处理。 |
| `PK-ART-02` | P0 | 确认待修 | P13 四个不可用格实见叉号。可复用现有 Canvas 铆钉封板画法。 |
| `PK-ART-03` | P0 | 确认待修 | P04 待命与入舱使用两套材质，切换由原位置、形状及动效分支决定。 |
| `PK-ART-04` | P0 | 需新增美术切图（标缺口） | 确认缺整套双舱机械控件切件。锁牌动词已有策划规定，圆角反馈与预览避让可先按绘制层处理。 |
| `PK-ART-05` | P1 | 确认待修 | 两箭头缺少形状区分。已有其他玩法的铜色图标和拼装的方块转向画法。 |
| `PK-ART-06` | P1 | 已有明确设计或用户定案（附文档/提交依据） | 已确认选关定稿和 Godot 共用导航。局内是否另做皮肤或改变图标需另定。 |
| `PK-ART-07` | P1 | 确认待修 | 重玩提示实见主按钮皮肤。桌面确认避开导航和目标签，微信胶囊占位待验。 |
| `PK-ART-08` | P1 | 确认待修 | 双尺寸实见船身和尾焰穿过 HUD 区。舱门已有船壳贴片，尾焰已有渐隐光晕。 |
| `PK-ART-09` | P1 | 确认待修 | 合法格底较平，半透明虚影透出底格线，身份标和窄条脸部空间偏紧。 |
| `PK-ART-10` | P2 | 确认待修 | 目标卡以固定偏移排两组文字，可在卡内调整。 |
| `PK-ART-11` | P2 | 确认待修 | P01 暗导槽的结构已定，程序补板质感仍可加强。 |
| `PK-ART-12` | P2 | 确认待修 | 390 常态空段可见。光影可在现有挂点处理，整艘下移须核对纸签预算。 |
| `PK-ART-13` | P2 | 确认待修 | P12 爆开帧的放射线偏整齐。当前已有暖色、散开速度差及渐隐。 |

## 验证范围

- 本次核对 2026-11-26 工作区，基准提交 `9d6ea22f`。Godot 文件来自当前工作区副本。`packing_board.gd` SHA-256 为 `7bba0e7f5407f90aade6e03a9b68ff5750651c1ffc4465226fa551204608691d`，`godot/assets/manifest.json` 为 `175f7e7d2e81290270b7c174b616e5c8c85cfee7dc485dc97b2c020c77d792de`。实际看了无字机库、P04 整屏回拼、双尺寸展开纸签、320 试放稿、`board.png`、舱格与机械控件局部稿。素材盘点以源件、同步映射及运行图为依据。 [机库母版](../../../../art/backgrounds/packing/hangar-master.md) · [认可纸签](../../../../art/concepts/packing/rules/README.md) · [局内美术索引](../../../game-design/gameplay/packing/ui-art/README.md) · [Godot 同步映射](../../../../godot/tools/sync_assets.mjs#L55)
- **功能回归**：Godot 4.7.2 macOS Compatibility 在隔离存档中执行 `packing_menu_test.gd`、`packing_motion_test.gd`、`packing_route_test.gd`，均返回 `0` 并输出通过。`packing_attempt_test.gd` 在无头模式通过，另用本机留存的 JS 对照夹具重放 60 关、5,400 次动作。桌面三个回归退出时均有 `ObjectDB` 对象释放警告，无头回归有系统 CA 读取提示及预期的写入失败保护提示。 [项目验证入口](../../../../godot/README.md#验证)
- **桌面视觉**：在 320×568、390×844 原尺寸视口看过 P01 开局、展开说明、试放、落位、菜单、确认和重玩状态，P04 开局、试放、满载及起飞关键帧，P12 分页和章末烟花，P13 异形开局，P39 联转及跨界阻转，P51 换锁。常规采图及补帧保存在 `/tmp/packing-art-readonly.k3RazMqm/`。两份旧的并行双视口采集脚本复跑遇到断言中止。P04 起飞、P13 盘面和 P12 庆祝关键帧改用逐视口采集，P12 烟花通过隔离进度调用正式返航庆祝入口。本次 P12 最后一次落位到 P13 的连续流程沿用既有交接记录。 [P12 连续流程验收](development-handoff.md#godot-返航庆祝)
- **实体移动端**：待验。桌面截图使用完整视口，`packing_route_test.gd` 另检查地图的模拟纵向安全区。微信右上胶囊、移动设备原生触控及实际字重和对比仍需实体设备确认。本次为差异确认，各待修画面的修后美术验收留待整改。 [移动端安全区入口](../../../../godot/shared/portrait_layout.gd#L19)

### PK-ART-01 · P01 伙伴与候船口袋

- **定性**：`确认待修`
- **核对说明**：两档开局、试放及落位都看到了 P01 扁平的矩形布块。`_uses_cabin_layout()` 排除 P01，伙伴使用 `StyleBoxFlat`、浅布纹和实线内框。口袋把 640×309 原图整张铺进小屏 292×100 区域，纵向相对横向压至约 71%，标题牌和皮边随之压扁。P01 的 2×2 居中棋盘、纸签及 100 px 口袋有依据，未查到要求保留这两种旧画法的定案或断言。可单独接入 `Art.draw_partner()` 和 `Art.draw_pocket()`。`Art` 按字母覆盖部分色值，需对照 P01 的 A／B 色相、五官及原有抓取感。 [分支](../../../../godot/scenes/packing/packing_board.gd#L255) · [口袋](../../../../godot/scenes/packing/packing_board.gd#L946) · [伙伴](../../../../godot/scenes/packing/packing_board.gd#L1294) · [P01 母版依据](../../../../art/backgrounds/packing/hangar-master.md#godot-p01-回拼)
- **仓库素材盘点**：直接复用 `demo/assets/packing/ui/pocket-panel.png`、`demo/assets/packing/partners/cloth.png`，已同步为 `godot/assets/packing-play/pocket.png`、`godot/assets/packing-play/cloth.png`。共用绘制支持切片、真实占格和针脚，无成品切图缺口。 [Godot 同步映射](../../../../godot/tools/sync_assets.mjs#L59) · [共用绘制](../../../../godot/scenes/packing/packing_board_art.gd#L130)
- **影响范围**：`godot/scenes/packing/packing_board.gd`、`packing_board_art.gd` 的绘制入口。`packing_menu_test.gd:135–156` 锁定小屏口袋 100 px、纸签收起触区及间距、合法试放与登船前计数。P12 槽位及分页单独回归。P01 对应两个真实伙伴和首局感官亲近的要求需在待命、试放、落舱同状态复看。 [P01 断言](../../../../godot/tests/packing_menu_test.gd#L135) · [P12 断言](../../../../godot/tests/packing_motion_test.gd#L212) · [产品宪章](../../../game-design/product/brainstorm/product-manifesto.md#四前五分钟为什么会喜欢先愿意触碰再产生属于自己的顿悟)
- **需用户/主美拍板项**：无。

### PK-ART-02 · 异形棋盘不可用格

- **定性**：`确认待修`
- **核对说明**：P13 两档均看到四块棕底叉号。棋盘 5×3，缺格为零基坐标 `(4,0)`、`(0,2)`、`(1,2)`、`(4,2)`。绘制遍历真实棋盘掩码以外的格子，再叠两条对角线。局内美术约定用固定设施表达不可用格，合法空格统一用深青舱底。复用现成的铜棕封板、浅压边及铆钉画法可取得明度区分，最终反差需在两档实图中对照。 [Godot 缺格绘制](../../../../godot/scenes/packing/packing_board.gd#L1219) · [固定设施规范](../../../game-design/gameplay/packing/ui-art/README.md#组件交付) · [工作流程第 33 行（审查时 L33）](../../../art-direction/ui-art-workflow.md)
- **仓库素材盘点**：`docs/game-design/gameplay/packing/ui-art/details/cabin-sizes.png` 是带整艘船及格线的合成参考。`demo/assets/packing/manifest.json` 的 `pk-fixture` 为代码，`path: null`。`demo/packing-draw.js:134` 已有圆角铜棕封板、四角铆钉和横槽的实现，可移植画法。未找到可直接同步的格内透明盲板或仪表箱。若采用既有程序封板，切图需求可省。 [舱型参考](../../../game-design/gameplay/packing/ui-art/details/cabin-sizes.png) · [部件清单](../../../../demo/assets/packing/manifest.json#L2179) · [Canvas 封板](../../../../demo/packing-draw.js#L134)
- **影响范围**：`packing_board.gd` 的 `_paint_grid()`，落点继续使用 `packing_attempt.gd:240–252` 的掩码与占用判定。`packing_attempt_test.gd:17–26` 覆盖 60 关初态，`packing_motion_test.gd` 覆盖重叠试放与合法落点，现有断言无 P13 叉号或像素依赖。双尺寸须复看起手盘面及真实非法试放，以免固定设施与临时冲突反馈混淆。 [规则](../../../../godot/scenes/packing/packing_attempt.gd#L240) · [初态断言](../../../../godot/tests/packing_attempt_test.gd#L17) · [落点断言](../../../../godot/tests/packing_motion_test.gd#L88)
- **需用户/主美拍板项**：按既有铆钉封板处理时无。若希望用仪表箱或通风栅表达不同船内设施，再定是否新增第二款及摆放规则。

### PK-ART-03 · P04 伙伴跨状态材质

- **定性**：`确认待修`
- **核对说明**：两档实见开局的预绘 A／B／C 与落舱后的布面、鼓起感和针脚不同。预绘分支须同时满足 P04、原 `pose.x < 0` 且 `id` 和占格形状匹配。拖影及试放仍用提交前的姿态，拖起时可继续显示贴图。提交入舱后改用程序布偶，旋转过渡直接用程序绘制，旋转后是否回到贴图取决于形状能否匹配。交接记录可确认素材对应 P04 静态回拼，但没有证据表明仅为静态图建立该特判或要求长期保留。统一方案可沿 `_fabric_texture()` 现有距离场、局部光照和纹理缓存调整，再用边缘、针脚和光向向预绘参照靠拢。 [分支调用](../../../../godot/scenes/packing/packing_board.gd#L1294) · [旋转过渡](../../../../godot/scenes/packing/packing_board.gd#L985) · [形状与材质](../../../../godot/scenes/packing/packing_board_art.gd#L140)
- **仓库素材盘点**：现用预绘图集 `assets/art/reference/packing-sample/component-assets/partners.png` 已同步为 `godot/assets/packing-play/partners.png`。现行代码只定义 A／B／C 的可匹配裁区。图集与 `demo/assets/packing/partners/cloth.png` 足以作质感参照和共用程序绘制输入，未找到覆盖复杂关全部实际轮廓与朝向的同套可换用贴图库。 [同步映射](../../../../godot/tools/sync_assets.mjs#L55) · [P04 回拼参照](../../../../art/concepts/packing/p04-hangar-master-review.png)
- **影响范围**：`packing_board.gd` 的伙伴绘制与旋转动效，`packing_board_art.gd` 的色值、光照和针脚。`packing_motion_test.gd:88–130` 覆盖 P04 合法预览、重叠反馈和完成。P39、P51 又覆盖联转及换锁。未见锁定图集或材质的断言。若之后移除图集同步项，须先核对其运行引用与设计来源，再按资源清理约定处理。 [动作回归](../../../../godot/tests/packing_motion_test.gd#L88)
- **需用户/主美拍板项**：程序绘制统一到同一材质时无。若要求保留预绘成品质感为硬基准，则在统一程序布面与制作全形状／朝向精灵之间选定生产方式。

### PK-ART-04 · 双舱旋转与锁扣

- **定性**：`需新增美术切图（标缺口）`
- **核对说明**：P39／P51 两档可见程序圆钮、圆角铭牌和 10 px 动词。P51 换锁时 `draw_rect(sign_box.grow(...))` 叠出直角框。P39 合法转舱预览在伙伴绘制之后，把弧箭画在舱中心，截图可见压到表情和身份标附近。圆角贴边反馈与将箭头移至舱角或框边可独立调整。现行策划明确舱牌显示「锁定／解锁」动作，纸签另讲当前锁侧及可动伙伴仍可进出，另一侧已锁时应明确新锁哪一舱。现有 Godot 测试断言换锁语义和结果，无文字逐字断言。 [控件绘制](../../../../godot/scenes/packing/packing_board.gd#L1050) · [预览层](../../../../godot/scenes/packing/packing_board.gd#L1092) · [锁与文案规格（审查时 L33）](../../../game-design/gameplay/packing/planning/cabin-controls/cabin-controls.md)
- **仓库素材盘点**：`demo/assets/packing/cabin/wide-shell.png` 已同步至 `godot/assets/packing-play/wide-shell.png`。`demo/assets/packing/manifest.json` 的 `pk-icon-cabin-turn`、`pk-icon-lock-open`、`pk-icon-lock-closed` 是代码图标。`art/motion/route/shared/images/lockBody.png`、`lockShackle.png` 是地图关牌挂锁零件。`docs/game-design/gameplay/packing/ui-art/details/cabin-controls.png` 是整套控件参照图。缺与宽船壳相接的独立透明圆钮底座和锁扣铭牌底座及状态切件，现有图标和原材质可做生产输入。 [Canvas 图标契约](../../../../demo/assets/packing/manifest.json#L1637) · [控件参考](../../../game-design/gameplay/packing/ui-art/details/cabin-controls.png)
- **影响范围**：`packing_board.gd` 的 `_place_cabin_controls()`、`_paint_cabin_controls()`、`_paint_turn_preview()`、`_lock_label()`。新增位图会涉及 `godot/tools/sync_assets.mjs` 及生成清单。保留独立的至少 44×44 px 触区、8 px 间隔、原侧按住预览、同键提交和中断取消。P39 回归覆盖按压、取消、提交、跨线阻转和减动效。P51 覆盖换锁保留姿态与撤销。 [触区规格（审查时 L58）](../../../game-design/gameplay/packing/planning/PRD.md) · [转舱／换锁断言](../../../../godot/tests/packing_motion_test.gd#L133) · [规则断言](../../../../godot/tests/packing_attempt_test.gd#L100)
- **需用户/主美拍板项**：两种美术深度可选，程序暖铜压边加现有图标完成控件，或补一套贴合船壳的暖铜／旧漆面切件。若想把按钮改为纯状态文案「已锁定／未锁定」，需明确怎么让同侧解锁、点另一侧换锁仍易读，并同步策划口径。

### PK-ART-05 · 底栏图标与禁用态

- **定性**：`确认待修`
- **核对说明**：P01 与 P04 开局两档均见提灯贴图和两枚同弧线箭头。撤销和旋转共用一段弧线，仅箭头端改变，少了认可稿的方块参照。按下和禁用还共用 `#dfb68d`，可用是 `#fff0d0`。320 截图在撤销标签旁取皮面样本 `#7f3916`，用代码前景色估算，可用约 7.45:1，禁用约 4.49:1。把禁用字整体降到 40%–45% 后约 1.92–2.07:1。该抽样只说明暗化对小字可读性的影响。可以减弱图标或改变禁用槽的皮面，字保留足够反差。 [现行底栏](../../../../godot/scenes/packing/packing_board.gd#L1439) · [三键语义与可读性（审查时 L15）](../../../game-design/gameplay/packing/planning/board-states/board-states.md)
- **仓库素材盘点**：提灯在 `demo/assets/packing/ui/leather-button.png` 的 `(224,240,64,91)`，已同步。`assets/art/journal-source/play/star-letter-weaving/finish-components/tool-undo.png`、`tool-rotate.png`、`leather-tool-disabled.png` 都是独立切件。星讯撤销可作为同皮面候选，其旋转是两段环形箭头。拼装需要的方块+转向已有 `demo/packing-draw.js:49` 程序形状。未见同时满足提灯风格和方块语义的拼装专用旋转 PNG。 [提灯裁区](../../../../demo/assets/packing/manifest.json#L434) · [星讯切件说明](../../../../assets/art/journal-source/play/star-letter-weaving/finish-components/README.md#素材复用) · [拼装箭头](../../../../demo/packing-draw.js#L43)
- **影响范围**：`packing_board.gd` 的 `_paint_tools()`。禁用仍由 `_update_tools()` 判定。`packing_menu_test.gd`、`packing_motion_test.gd` 用按钮走撤销及盘面流程，未见颜色、透明度或像素断言。若采用跨玩法成品，涉及同步映射与生成清单。复验应同时对照启用、按下和禁用，覆盖无历史、未选中及固定／重型伙伴。 [启用判定](../../../../godot/scenes/packing/packing_board.gd#L414) · [撤销回归](../../../../godot/tests/packing_motion_test.gd#L161)
- **需用户/主美拍板项**：可沿用现有铜色撤销切件、保留提灯并补方块转向图标。也可按同一笔触补绘两枚拼装图标。正文与图标分开降权即可先保持标签可读。

### PK-ART-06 · 顶部共用导航与菜单语义

- **定性**：`已有明确设计或用户定案（附文档/提交依据）`
- **核对说明**：五站选关美术及 Godot 实现已确认，地图按「返回大厅、设置」排列。Godot P01 交接明确复用选关的返回与设置，共用 `RouteNavKeys`。两档实图可见冷灰圆角方钮，认可的局内规则稿画的是深青圆钮与三横菜单。现行局内第二键无障碍名为「设置」，打开标题「菜单」，里面确实包含偏好、玩法说明和重玩。共用行为和地图定稿有明确依据，未查到单独签批“局内方形齿轮及其颜色永久锁定”的记录。 [选关定稿](../../../game-design/route/map-layout.md#布局与操作) · [P01 交接第 40 行（审查时 L40）](development-handoff.md) · [局内菜单规格](../../../game-design/gameplay/packing/planning/session-menu/session-menu.md#局内设置) · [认可规则纸签](../../../../art/concepts/packing/rules/README.md)
- **仓库素材盘点**：`art/ui/route/starport/back.png`、`art/ui/home/lobby-plaques/settings.png` 已分别同步至 `godot/assets/packing-route/back.png`、`godot/assets/settings.png`。深青圆钮见两张规则纸签整屏稿。三横菜单可复用 `demo/packing-draw.js` 的画法，未找到同款完整分离的圆形返回／菜单切件。 [共用贴图消费](../../../../godot/shared/route_nav_keys.gd#L3) · [同步来源](../../../../godot/assets/manifest.json#L76) · [Canvas 画法](../../../../demo/packing-draw.js#L43)
- **影响范围**：`godot/shared/route_nav_keys.gd` 同时被 `godot/scenes/route/route_map.gd` 和 `packing_board.gd` 调用。直接改共用皮肤会影响五站选关。`packing_menu_test.gd:121–128` 要求同尺寸横向中心、相同触区且至少 44 px、棋盘导航在目标签上方。`packing_route_test.gd:163–174` 检查模拟顶端安全区与地图返回去向。都未锁定圆／方或齿轮／三横的像素。 [局内断言](../../../../godot/tests/packing_menu_test.gd#L121) · [选关断言](../../../../godot/tests/packing_route_test.gd#L163)
- **需用户/主美拍板项**：可沿用已验共用方钮与齿轮，或确认仅局内做暖深青饰面并将图标和无障碍名统一为「菜单」。若希望五站一起改外观，需明确选关定稿的替换范围。

### PK-ART-07 · 重玩状态提示

- **定性**：`确认待修`
- **核对说明**：两档开局均看到 176×36 px 的主按钮皮面和 17 px 字。它由 `_draw()` 绘制，持续 2.5 秒，可同时拖放。交接及会话规格记录了导航右侧独立皮革提示。当前布局只取 `safe.end.x` 并减 16 px，未计算胶囊矩形。桌面测试和截图确认提示在「设置」右边、任务条上方，无从证明会与微信胶囊重叠或避开。约 12–13 px 的轻量样式可以复用现有几何和计时，先满足真实背景上清楚可读。 [计算位置](../../../../godot/scenes/packing/packing_board.gd#L204) · [绘制](../../../../godot/scenes/packing/packing_board.gd#L907) · [会话规格第 27 行（审查时 L27）](../../../game-design/gameplay/packing/planning/session-menu/session-menu.md)
- **仓库素材盘点**：现用 `demo/assets/packing/ui/leather-button.png` 主按钮裁区。轻量纸签可复用 `demo/assets/packing/ui/paper-panel.png`，已同步为 `godot/assets/packing-play/paper.png`。深青细边可以沿现有圆角绘制，未见专用重玩状态胶囊切件。 [同步来源](../../../../godot/tools/sync_assets.mjs#L59)
- **影响范围**：`packing_board.gd` 的布局、提示绘制与计时。`packing_menu_test.gd:311–322` 要求宽度至少 160 px、在设置右边并与其有间隔、下缘严格高于目标签且完全在视口内，显示时仍可拖放，离开立即消失。第 343–349 行检查续玩再显示和到期消失。无固定高度、字体、材料或胶囊断言。若更窄，须以文本可读、实际避让及双尺寸结果更新宽度断言。 [几何／输入断言](../../../../godot/tests/packing_menu_test.gd#L311) · [计时断言](../../../../godot/tests/packing_menu_test.gd#L343)
- **需用户/主美拍板项**：保留右侧独立提示，选薄皮革或按现有规格改暖纸／暗青状态签。若宿主横向预留不足，再定是否移到目标签相邻空间。移动到其他行会影响现有位置断言。

### PK-ART-08 · 起飞演出与跳过键

- **定性**：`确认待修`
- **核对说明**：P04 两档在约 0.88 秒船顶从目标签上方露出，约 1.07 秒船身经过导航背后，约 1.23 秒仍见尾焰在 HUD 区。船、尾焰上移后才重绘 HUD。`clip_contents` 仅管合拢前的门叶。可把随船绘制移入独立的目标签下方裁剪区域，或在到达 HUD 下沿前渐隐。屏幕顶端出画是当前动效交接中的路径，改用下方离场须明确。舱门由源图两处裁区、青绿渐变和金属程序部件叠加，尾焰已有三层颜色、渐隐和暖光，当前无独立散粒。P04 口袋确有大片空白，仅留「全员就位」，底部「跳过起飞」仍取厚主按钮皮面。 [升空绘制](../../../../godot/scenes/packing/packing_board.gd#L914) · [舱门裁切](../../../../godot/scenes/packing/packing_board.tscn#L101) · [门叶与尾焰](../../../../godot/scenes/packing/packing_takeoff_art.gd#L52) · [起飞交接](../../../../art/motion/packing/p01-boarding.md#通关起飞)
- **仓库素材盘点**：现有舱门材质取自 `art/concepts/packing/p04-harbor-cabin.png`，同步至 `godot/assets/packing-play/hangar-hull.png`。`art/backgrounds/route/packing/paint_rocket_panel.png` 是地图火箭的独立单盖，可参考材质，缺符合本舱开口的左右门叶、合缝和点亮分层成品。尾焰可沿现有渐变和光晕增强，未找到同款独立尾焰粒子切件。 [舱壳同步来源](../../../../godot/tools/sync_assets.mjs#L55) · [地图舱盖](../../../../art/backgrounds/route/packing/paint_rocket_panel.png)
- **影响范围**：`packing_board.gd`、`packing_board.tscn`、`packing_takeoff_art.gd`。若切门叶，再同步资源清单。`packing_motion_test.gd:103–130` 锁定自动起飞、跳过可见且热区至少 44 px、无障碍名「跳过起飞」、闭舱后点火再升空、后台续播及自然返航无额外写入。`packing_menu_test.gd` 覆盖跳过及减动效。可以降权可见皮肤并继续保留真实按钮、文字、触区和返航语义。 [关键帧断言](../../../../godot/tests/packing_motion_test.gd#L103) · [跳过断言](../../../../godot/tests/packing_menu_test.gd#L352) · [减动效断言](../../../../godot/tests/packing_menu_test.gd#L262)
- **需用户/主美拍板项**：选贴合机库梁的遮挡后离场，或在目标签下缘前渐隐。两种均可保留垂直加速和固定 HUD。门叶可先精修现有混合绘制，也可制双扇分层切件。跳过键建议保持可读的次级状态样式。

### PK-ART-09 · 棋盘纵深、试放与身份布签

- **定性**：`确认待修`
- **核对说明**：两档的舱底为平填 `#234645`，合法格线先画，P04 半透明伙伴上仍可见底格线穿过面部。P04 浅金虚线已经沿实际形状外缘画。P01 使用内收的矩形轮廓，P39 的跨区线和舱转投影属于另外两层反馈。可先压低虚影下方格线并保留其外圈，四周叠轻内阴影，空格仍读为同一舱底。P39／P51 的「固／重」标实见偏小，代码半径限 5–7 px、按远离脸的格子定位。窄条腮红按格尺取尺度，未另量脸部可用净宽。可调整标的压边和字号、按局部净宽缩放脸，保留实际形状和权限。 [格线](../../../../godot/scenes/packing/packing_board.gd#L1219) · [叠层](../../../../godot/scenes/packing/packing_board.gd#L881) · [轮廓](../../../../godot/scenes/packing/packing_board.gd#L1107) · [脸与标](../../../../godot/scenes/packing/packing_board_art.gd#L271)
- **仓库素材盘点**：`demo/assets/packing/cabin/single-shell.png`、`wide-shell.png` 有可参考的舱口区域，`demo/packing-draw.js:74–78` 已示范从船壳裁舱底，`board.png` 展示内凹近边暗部。`demo/assets/packing/partners/cloth.png` 已同步，`demo/packing-draw.js:84` 有代码生成的身份布签。未见独立的通用舱底内阴影片或「固／重」布章位图，现有图层、纹理及绘制可完成。 [舱底材质来源](../../../../demo/packing-draw.js#L74) · [棋盘参考](../../../game-design/gameplay/packing/ui-art/board.png)
- **影响范围**：`packing_board.gd` 的格底、虚影、可放与受阻反馈，`packing_board_art.gd` 的面部与布签。`packing_menu_test.gd:151–166` 检查预览与计数，`packing_motion_test.gd:93–104,174–191` 检查合法／冲突、跨线及阻转。`packing_attempt_test.gd:79–81` 检查固定与重型权限。没有格线亮度或人脸、布签的视觉断言。复验同时读取空格、虚影、落位与冲突，维持确定性空间因果。 [试放断言](../../../../godot/tests/packing_menu_test.gd#L151) · [跨线断言](../../../../godot/tests/packing_motion_test.gd#L174) · [权限断言](../../../../godot/tests/packing_attempt_test.gd#L76)
- **需用户/主美拍板项**：沿用已有身份布签语义时无。若希望改成暖铜铆钉标，需确定它和表示设备、锁扣的铜件是否容易混淆。

### PK-ART-10 · 目标纸签排版

- **定性**：`确认待修`
- **核对说明**：320 的 P01、P04 可见船徽与左侧字组偏紧，计数视觉重心偏下。目标签采用船徽、任务、计数三栏。标题和副标题按中心 `−9/+11 px`、右栏两行按 `−9/+10 px` 放置，右计数用明显更大的 20 px 字体。`_text()` 已按字体 ascent/descent 居中，仍可按实际字形组修正两行间距与整体中心，另外检查紧凑态用冲突或提示文案替换副标题时的空间。 [目标纸签](../../../../godot/scenes/packing/packing_board.gd#L1127) · [文字基线](../../../../godot/scenes/packing/packing_board.gd#L1468) · [三栏规格](../../../game-design/shared/gameplay-ui-master/README.md#必须共用的结构)
- **仓库素材盘点**：继续用 `demo/assets/packing/ui/paper-panel.png` 和 `art/concepts/packing/p04-harbor-cabin.png` 的纸面与船徽，运行副本为 `godot/assets/packing-play/paper.png`、`hangar-hull.png`。字体沿现有 `demo/assets/packing/ui/packing-journal.ttf` 及 `godot/assets/storybook-display.ttf`。 [同步映射](../../../../godot/tools/sync_assets.mjs#L55)
- **影响范围**：`packing_board.gd` 的 `_paint_goal()`。仅调卡内图文时，现行导航／Toast 检查仍使用 `_goal` 外框。既有测试未检查字形边界。双尺寸复看初始、试放替代副标题、满载，以及计数与分隔线之间的余量。 [目标签与导航断言](../../../../godot/tests/packing_menu_test.gd#L121) · [Toast 与目标签断言](../../../../godot/tests/packing_menu_test.gd#L311)
- **需用户/主美拍板项**：无。

### PK-ART-11 · P01 舱口导槽

- **定性**：`确认待修`
- **核对说明**：两档均可见左右窄暗槽。认可机库母版已明确 P01 保留两侧固定暗槽以容纳原位 2×2 棋盘。当前两块由棋盘与开口间的剩余宽度产生，绘深青底、细描边和居中细竖线。可按实际可见宽度叠薄内阴影或压边，空间允许时加少量铆钉。 [P01 母版第 28 行（审查时 L28）](../../../../art/backgrounds/packing/hangar-master.md) · [补板绘制](../../../../godot/scenes/packing/packing_board.gd#L1177)
- **仓库素材盘点**：`art/concepts/packing/p04-harbor-cabin.png` 已同步，可取现有漆面、舱边和五金色作参照。`art/ui/route/packing/badge_trim_rivet.png` 是选关铆钉小切件，可参考小尺度高光。P01 专用伸缩暗导槽无成品。当前形状可直接增强绘制。 [船壳](../../../../art/concepts/packing/p04-harbor-cabin.png) · [铆钉参考](../../../../art/ui/route/packing/badge_trim_rivet.png)
- **影响范围**：`packing_board.gd` 的 `_paint_ship()`，正常局面与起飞均调用。`packing_menu_test.gd` 检查 P01 说明、合法落位、越界与受阻。断言未涉及导槽材质。复看导槽始终读作固定设备，触控和 2×2 实际开口依照原题面。 [P01 断言](../../../../godot/tests/packing_menu_test.gd#L129)
- **需用户/主美拍板项**：无。

### PK-ART-12 · 390 常态中段留白

- **定性**：`确认待修`
- **核对说明**：390 实图在坡道与口袋之间有较长地面。P04 当次量得船壳底 y=482、口袋顶 y=565，相隔 83 px，纸签为 y=489、高 27 px。320 为 16 px 间隔，现有纸签容器仅高 4 px，紧凑态提示文字可回到目标签。P01 自己用 56 px 纸签，并由既有测试留出至少 13 px 到口袋。母版列出的 P04 两档 56 px 纸签是认可构图，现行 Godot P04 的 `Art.layout` 并未提供同等纸签几何。可先在 390 的实际坡脚延伸接触影或局部反光 8–12 px。如果移动整艘船，须把开口、棋盘、触区、纸签和起飞锚点共同移动或复核。 [机库挂点与纸签（审查时 L15）](../../../../art/backgrounds/packing/hangar-master.md) · [P01 布局](../../../../godot/scenes/packing/packing_board.gd#L214) · [P04 布局](../../../../godot/scenes/packing/packing_board_art.gd#L56) · [紧凑态文案](../../../../godot/scenes/packing/packing_board.gd#L1136)
- **仓库素材盘点**：`art/backgrounds/packing/hangar-master.png`、`art/concepts/packing/p04-harbor-cabin.png` 已同步。`art/concepts/packing/p04-hints-320.png` 和 `art/concepts/packing/rules/390x844@2x.png` 是状态对照。运行坡脚接触影为 `packing_board.gd:1157–1160,1203–1212` 的径向渐变，当前调整可沿用。 [提示参考](../../../../art/concepts/packing/p04-hints-320.png) · [接触影](../../../../godot/scenes/packing/packing_board.gd#L1157)
- **影响范围**：只修接地光影可限定到 `packing_board.gd`。重排涉及 `packing_board_art.gd`、`packing_board.gd` 的布局、试放、舱转和起飞挂点。`packing_menu_test.gd:135–145` 锁定 P01 纸签下缘、坡道间距和收起触区，`packing_motion_test.gd:139–142,212–235` 锁定舱角与棋盘互斥及 P12 分页独立槽位。需要复看 390 常态、提示、规则展开及 320 对照。 [纸签断言](../../../../godot/tests/packing_menu_test.gd#L135) · [分页断言](../../../../godot/tests/packing_motion_test.gd#L212)
- **需用户/主美拍板项**：只加强 390 坡脚接地时无。若要移动船体或按母版重做 P04 的两档 56 px 纸签，应先确定构图和纵向预算。

### PK-ART-13 · 选关返航烟花

- **定性**：`确认待修`
- **核对说明**：两档 P12 爆开帧的短亮条呈放射排列，较容易看成等待指示。之后能看到较疏的余烬。源码已有暖橙外线、暖金内线、淡奶油亮点和光晕。普通／章末为 9／14 条，角度、径向速度、淡出有区别。每一帧内各拖尾共用同一长度公式 `12→3 px`，亮点半径也同步收缩，因此早段仍规整。加入分组星芒、分开长度与淡出时刻可以在 `_draw_firework()` 内实现，保留首通、章末、重玩与减动效各自的返航行为。 [烟花绘制](../../../../godot/scenes/packing/packing_route.gd#L246) · [返航状态规格](../../../../art/motion/route/packing/README.md#godot-返航庆祝)
- **仓库素材盘点**：`art/motion/route/shared/images/checkLight.png` 是关牌勾记光效。地图既有光晕足够复用，`art/`、`assets/art/` 和 `demo/assets/packing/` 中未见对应此段返航的专用星芒粒子图集。星芒和暖金余辉可以继续用少量程序形状表达。 [关牌光效资源](../../../../art/motion/route/shared/images/checkLight.png) · [当前光晕入口](../../../../godot/scenes/packing/packing_route.gd#L241)
- **影响范围**：`godot/scenes/packing/packing_route.gd` 的火花绘制。若调整阶段拍点须一并核对 `packing_route_return.tres`。`packing_route_test.gd:177–207` 断言 P12 章末、P13 解锁、火花先于导轨、减动效无临时庆祝、P60 终点及一次播放。`packing_menu_test.gd` 覆盖普通首通时可滚动和进下一关、重玩只亮徽章。程序形状可更新而沿用这些断言，双尺寸复采爆开、余烬及减动效静态结果。 [时间轴](../../../../godot/scenes/packing/packing_route_return.tres) · [章末断言](../../../../godot/tests/packing_route_test.gd#L177) · [重玩断言](../../../../godot/tests/packing_menu_test.gd#L360)
- **需用户/主美拍板项**：无。

## Round 1 · 实施与复验

2026-11-26 执行已签批的 PK-ART-01、02、03、04、05、09。以工作区基准提交 `9d6ea22f` 加本轮脚本为准。通过改动前副本逐文件比对，确认共用导航、航线、起飞脚本、场景与玩法规则的字节一致。两档美术已完成执行者核对，最终认可待主美复验。

### 本轮改动与视觉核对

| 项目 | 实现与双尺寸复验 |
| --- | --- |
| PK-ART-01 | P01 候船、试放和入舱共用 `Art.draw_partner()`。沿用首关 A 的薄荷绿和 B 的浅黄。口袋改用 `Art.draw_pocket()` 三段切片，320 仍为 100 px。实看 2×2 棋盘、铭牌比例、展开纸签和收起入口。 |
| PK-ART-02 | 按 Canvas 现有画法绘铜棕封板、内凹暗边、四角铆钉和压纹横槽。两档 P13 四处缺格都使用封板。补采隔离试放，将 A 对齐到唯一冲突为右上缺格的位置，松手后占格与撤销历史均未改变。 |
| PK-ART-03 | 去掉 P04 的预绘分支。共用布面加强顶部暖柔光、底部体积暗部、边缘软化与双色针脚。开局、合法试放、入舱和袋内旋转实采均可对照轮廓、色相与表情。 |
| PK-ART-04 | 圆钮与锁牌增加压边、投影。深青开锁和暖铜闭锁使用独立的开口／闭合轮廓。动词保持「锁定／解锁」，次行字号从 10 提至 12 px。P51 换锁实见贴边圆角柔光，P39 方向箭头移至两枚舱角钮，减淡盘内投影轮廓。透明底座切件保留为后续精修项。 |
| PK-ART-05 | 撤销沿用星讯回弯箭头的笔触方向，旋转使用方块加转向箭头，提灯沿用原图。禁用槽轻压暗皮面及图标，按下态提供暖边和轻下沉。以 320／390 禁用槽局部皮面采样和文字原色估算，标签反差约 6.2:1。 |
| PK-ART-09 | 深青棋盘四周增加柔和内阴影。合法试放只压低虚影覆盖范围内的内部格线，保留外缘和真实空格。身份标为带侧缝线的小布签，避开面部及主体缝线。窄条脸按五官处连续实体净宽缩放。两档均检查 P04 试放以及 P39／P51 的布签和蓝色窄条。 |

P01 的柔软布面和连续表情对应产品宪章的首局感官亲近。P13 固定设施、试放外轮廓、P39 转向与 P51 锁侧反馈保留确定性空间因果。合法试放与计数、按住预览与松手提交、误放与撤销都用现行规则回归验证。 [产品宪章](../../../game-design/product/brainstorm/product-manifesto.md#四前五分钟为什么会喜欢先愿意触碰再产生属于自己的顿悟) · [棋盘绘制](../../../../godot/scenes/packing/packing_board.gd#L1259) · [伙伴绘制](../../../../godot/scenes/packing/packing_board_art.gd#L135)

### 资源清理与功能回归

- 移除运行引用和同步映射后，清理 `godot/assets/packing-play/partners.png`、`partners.png.import` 及对应的 `.ctex`、`.md5` 缓存。保留 `assets/art/reference/packing-sample/component-assets/partners.png`。重跑 `node godot/tools/sync_assets.mjs`，生成清单中仅减少这一项，核验全部 108 个产物的 SHA-256。Godot 无头导入退出码为 0，沙箱中有系统 CA 和编辑器偏好写入提示。 [同步脚本](../../../../godot/tools/sync_assets.mjs#L55) · [源图](../../../../assets/art/reference/packing-sample/component-assets/partners.png)
- Godot 4.7.2 macOS Compatibility。隔离项目副本运行下列回归，最终均退出 0。桌面三项退出时各有 5 个 `ObjectDB` 对象释放警告。无头规则回归包含系统 CA 提示及预期的写入失败保护提示。一次额外限帧的菜单试跑在 320 重玩最后一拖处失败，随后按项目默认运行方式重跑通过，断言保持原样。最终日志在 `/tmp/packing-round1-run.AWvaixRZ/final-logs/`。

| 回归 | 结果与范围 |
| --- | --- |
| `packing_attempt_test.gd` | 通过。60 关初态、P39 解法、P51 锁扣和撤销、旧档与写入失败保护。使用留存的 JS 对照夹具比对 60 关 5,400 次动作。 |
| `packing_route_test.gd` | 通过。双尺寸实图、60 关目录、关牌状态、滚动及触控、返航庆祝。 |
| `packing_menu_test.gd` | 通过。P01 纸签、100 px 口袋、试放落位、重玩及续局、完成与返航。 |
| `packing_motion_test.gd` | 通过。P04 试放／受阻／满载，P12 分页，P39 联转／跨界阻转，P51 换锁与撤销。 |

### 双尺寸截图清单

`/tmp/packing-art-round1-review/` 内有 38 张原尺寸 PNG，以下各状态均有 `-320.png`（320×568）与 `-390.png`（390×844）。桌面实采采用正式大厅、航线与盘面，使用隔离存档。补采走现有 Godot 测试入口，验证 P13 缺格及底栏状态。已实看两档整屏及局部。实体移动端的原生触控、可读性与性能待验。

| 范围 | 文件名前缀 |
| --- | --- |
| P01 开局、说明、试放、落位 | `p01-opening`、`p01-rules`、`p01-preview`、`p01-placed` |
| P04 开局、试放、落位、袋内旋转 | `p04-opening`、`p04-preview`、`p04-placed`、`p04-rotated` |
| P12 两页 | `p12-page1`、`p12-page2` |
| P13 异形开局和缺格受阻 | `p13-opening`、`p13-blocked` |
| P39 联转预览、跨界试放、跨界阻转 | `p39-coupled-preview`、`p39-cross-preview`、`p39-cross-blocked` |
| P51 换锁及撤销 | `p51-switch`、`p51-undo` |
| 底栏禁用、可用及按下 | `tools-disabled`、`p04-placed`、`tools-pressed` |

## Round 2 · 实施与复验

2026-11-26。Round 1 已获主美复验。本轮执行 PK-ART-07、08、10、11、12、13 和两处 P01 微调。PK-ART-06 沿用五站共用方形导航定案，已核对 `route_nav_keys.gd` 的文件哈希。

### 本轮改动与视觉核对

| 项目 | 实现与双尺寸复验 |
| --- | --- |
| PK-ART-07 | 重玩 Toast 改为 29 px 高的半透明深青细铜边状态签，13 px 文字。沿用原中心和右侧区域，实看两档均避开返回、设置和目标卡。保留 2.5 秒计时与可继续操作的盘面。 |
| PK-ART-08 | 以目标卡下缘为遮挡线，用同源机库图在其下方 28 px 内羽化。两档的升空、渐隐和离场帧在遮挡线以上，与闭舱帧逐像素一致。舱门缝改为暖色压边，尾焰加入少量散粒和两层接地暖光。实点底部次级「跳过起飞」返航，触区分别为 156×52、156×54 px。 |
| PK-ART-10 | 保留船徽、任务和计数三栏。增加徽章与文字间距，拉开主副标题的基线，微调计数两行的垂直重心。两档实看常态和受阻，320 的「此处放不下」在目标卡内读得清楚，390 仍由下方纸签说明。 |
| PK-ART-11 | P01 两侧导槽使用同一开口尺寸，增加深青内阴影、薄压边、立槽与上下铆钉。两档实看导槽仍读作固定结构，2×2 合法棋盘边界清晰。 |
| PK-ART-12 | 在 390 长屏常态布局中向下延展坡脚接触影 10 px，并加一层暖色过渡。对照第一轮 P04，船壳、棋盘与候船口袋坐标相同。320 的坡脚抽样区逐像素一致。说明、提示、在手操作和锁态反馈仍用原接触影预算。 |
| PK-ART-13 | 保留普通首通、章末首通、重玩与减动效时间轴。暖金烟花按星芒、短尾和余烬错开速度、长度与淡出。两档从 P12 最后一次实际落位起采，验证章末爆开、余烬、导轨接力与 P13 开局，并走了一次减动效首通。 |
| P01 两处微调 | 选中态浅金虚线加上限，线宽 1.8 px、实线节长 5 px、节间 3.25 px。确认 P01 和 P04 使用同一套合法试放格线处理。两档实图抽样显示 P01 内格线与相邻像素的灰度差从 119 降至 18，虚影边缘和未覆盖的格线仍可见。 |

本轮对应首局操作信任、可中断的收束与成果留存。试放落位与计数共用现有规则。正常返航、跳过和减动效都保留已提交的通关与解锁。 [产品宪章](../../../game-design/product/brainstorm/product-manifesto.md#四前五分钟为什么会喜欢先愿意触碰再产生属于自己的顿悟) · [起飞图层](../../../../art/motion/packing/p01-boarding.md#通关起飞) · [返航庆祝](../../../../art/motion/route/packing/README.md#godot-返航庆祝)

### 资源与功能回归

- 改动集中在四个 Godot 绘制脚本。沿用机库、船壳、字体与渐变，现有 108 项资源清单及内容哈希一致。本轮无运行素材增删替换，无需重新同步。隔离副本完成脚本语法检查与 Godot 导入。
- 四套功能回归按项目默认无头入口执行，全部退出 0。桌面采图和无头回归运行在 Godot 4.7.2 macOS，截图使用 Compatibility。桌面菜单采集在 390 重玩提示消失后停滞，已结束该进程并保留此前两档所需的有效帧，菜单功能通过独立无头回归完整复验。最终日志位于 `/tmp/packing-round2-run.AC95XJ47/checks/`。
- 菜单、选关、盘面动效和演出补采的进程退出时各有 5 个 `ObjectDB` 对象释放警告。规则回归包含预期的写入失败保护提示。沙箱内导入还提示系统 CA 读取及编辑器偏好写入受限。

| 回归 | 结果与范围 |
| --- | --- |
| `packing_attempt_test.gd` | 通过。60 关初态、P39 解法、P51 换锁、旧档和写入保护。使用留存的 JS 夹具比对 60 关 5,400 次动作。 |
| `packing_route_test.gd` | 通过。双尺寸地图、关牌状态、触控滚动、章末庆祝、减动效与终点。 |
| `packing_menu_test.gd` | 通过。P01 说明与落位、重玩 Toast 避让与计时、自动起飞、跳过和续局。 |
| `packing_motion_test.gd` | 通过。闭舱、点火、升空、自然返航和前后台接续，以及分页、转舱和换锁。另以桌面入口完成两档试放和受阻状态补采。 |

### 双尺寸截图清单

`/tmp/packing-art-round2-review/` 内有 36 张原尺寸 PNG。以下各状态均有 `-320.png`（320×568）和 `-390.png`（390×844）。已实看两档整页和局部。主美复验及实体移动端的触控、显示和性能待验。

| 范围 | 文件名前缀 |
| --- | --- |
| P01 开局与导槽、说明、合法试放、落位、重玩状态签 | `p01-opening`、`p01-rules`、`p01-preview`、`p01-placed`、`p01-replay-toast` |
| P04 停泊坡脚、目标卡正常与受阻、合法试放 | `p04-parked`、`p04-goal-warning`、`p04-preview` |
| P04 闭舱、点火、升空、遮挡渐隐、离场、跳过按下 | `p04-closing`、`p04-ignition`、`p04-lift`、`p04-feather`、`p04-exit`、`p04-skip-pressed` |
| P12 章末爆开、余烬、导轨接力、减动效静态返航 | `p12-burst`、`p12-embers`、`p12-rail`、`p12-reduced` |

## 主美终审与关单

2026-11-26，主美逐张复看了 `/tmp/packing-art-round2-review/` 的 320×568、390×844 实跑截图。Round 2 六项与 P01 的两处微调均通过。结合 Round 1 主美复验及 PK-ART-06 的共用导航定案，PK-ART-01 至 PK-ART-13 全部闭环，Godot 局内视觉评审正式关单。桌面验收范围为 Godot 4.7.2 macOS Compatibility 双尺寸整屏与局部。四套功能回归通过，资源哈希一致。 [最终验收清单](godot-ui-art-review-checklist.md#问题总览)

后续节点继续跟踪以下事项。

- 实体移动端的原生触控、微信及系统胶囊安全区、物理屏字重与色彩、帧率和内存。
- 可选精修包中的双舱机械控件透明底座（PK-ART-04）及起飞双扇手绘分层门叶（PK-ART-08）。
- 桌面测试退出时既有的 `ObjectDB` 对象释放警告。

## P05 · 光影核对补记

两张 P05 运行截图对齐后，舱内阴影逐像素一致。按住伙伴时，坡脚的接触影与暖光暂时收弱，松手后恢复。本条为终审关单的补充记录。 [坡脚光影](../../../../godot/scenes/packing/packing_board.gd#L1216) · [舱内阴影](../../../../godot/scenes/packing/packing_board.gd#L1304)

## Godot 候船口袋补位 · 验证补记

Godot 候船口袋每页最多三位。有效登船或回袋提交后，后页待命伙伴按题面顺序补入前页空槽，原槽就在前页的待命伙伴留在原位。尾部空页移除，只剩一页时收起箭头和页码。试放、拖动、取消及非法落点期间保持槽位。撤销、重玩和续局按当前盘面重新计算候船位置，补位本身不计入操作历史。P05 第一位伙伴登船后，第四位就会补入前页，之后可直接拖入船舱。评审维持关单。 [当前玩法说明](../../../game-design/gameplay/packing/README.md)

### P05 双尺寸实跑截图

截图采自 Godot 4.7.2 macOS Compatibility，以独立存档经实际大厅、航线和盘面采集。原尺寸 PNG 存于临时目录 `/tmp/packing-pocket.TmownY/after/`。

| P05 状态 | 320×568 | 390×844 |
| --- | --- | --- |
| 开局 0/4，四位待命，口袋两页 | [320 开局](/tmp/packing-pocket.TmownY/after/p05-opening-320.png) | [390 开局](/tmp/packing-pocket.TmownY/after/p05-opening-390.png) |
| 已登船 1/4，第四位填入前页空槽，三个待命伙伴同页 | [320 首次补位](/tmp/packing-pocket.TmownY/after/p05-first-refill-320.png) | [390 首次补位](/tmp/packing-pocket.TmownY/after/p05-first-refill-390.png) |
| 已登船 3/4，最后一位在当前页，可直接拖入 | [320 最后一位](/tmp/packing-pocket.TmownY/after/p05-last-waiting-320.png) | [390 最后一位](/tmp/packing-pocket.TmownY/after/p05-last-waiting-390.png) |

### 四套功能回归

四套 Godot 无头回归均通过，退出码为 0。盘面动效回归另以双尺寸桌面采集入口通过。规则回归含预期的写入失败保护提示，选关、菜单和盘面动效回归退出时仍有既有的 `ObjectDB` 对象释放警告。

| 回归 | 结果与范围 |
| --- | --- |
| `packing_attempt_test.gd` | 通过。60 关初态、P39 解法、P51 换锁与撤销、旧档和写入保护，并与 60 关 JS 夹具比对。 [日志](/tmp/packing-pocket.TmownY/checks/packing_attempt.log) |
| `packing_route_test.gd` | 通过。双尺寸航线、60 关目录、关牌状态、触控及滚动边界。 [日志](/tmp/packing-pocket.TmownY/checks/packing_route.log) |
| `packing_menu_test.gd` | 通过。局内菜单、偏好、重玩和主线续局。 [日志](/tmp/packing-pocket.TmownY/checks/packing_menu.log) |
| `packing_motion_test.gd` | 通过。双尺寸 P05 首次补位、试放和非法落点、回袋、撤销、续局及最后一位落舱。P04 起飞、P12 翻页、P39 转舱和 P51 锁扣回归通过。 [无头日志](/tmp/packing-pocket.TmownY/checks/packing_motion.log) · [桌面采集日志](/tmp/packing-pocket.TmownY/checks/after.log) |

## Godot 手机旋转与口袋横滑 · 复验补记

点选普通伙伴后，深青铜边旋转钮贴近伙伴下缘，触区为 44×44 px。舱内空间紧时在下方就近避让棋格及舱控。底栏仅显示等宽居中的「撤销」「提示」。触屏可从口袋内空白区域横滑，伙伴仍可直接抓取。多页显示页点与邻页露边。P05 沿用前页空槽补位，单页收起分页提示。用现有素材组装双尺寸美术图，Packing 运行资源沿用现有同步副本。 [美术设计图](../../../game-design/gameplay/packing/ui-art/details/mobile-controls.png)

| Godot 4.7.2 macOS Compatibility 实跑 | 320×568 | 390×844 |
| --- | --- | --- |
| P08 点选伙伴，旋转钮贴近下缘 | [320](/tmp/packing-mobile-controls.qle6Wn/review/p08-selected-320.png) | [390](/tmp/packing-mobile-controls.qle6Wn/review/p08-selected-390.png) |
| P08 横滑至第二页 | [320](/tmp/packing-mobile-controls.qle6Wn/review/p08-page2-320.png) | [390](/tmp/packing-mobile-controls.qle6Wn/review/p08-page2-390.png) |
| P05 1/4，首次补位 | [320](/tmp/packing-mobile-controls.qle6Wn/review/p05-first-refill-320.png) | [390](/tmp/packing-mobile-controls.qle6Wn/review/p05-first-refill-390.png) |
| P05 3/4，最后一位可直接抓取 | [320](/tmp/packing-mobile-controls.qle6Wn/review/p05-last-waiting-320.png) | [390](/tmp/packing-mobile-controls.qle6Wn/review/p05-last-waiting-390.png) |

`packing_attempt_test.gd`、`packing_route_test.gd`、`packing_menu_test.gd`、`packing_motion_test.gd` 四套无头回归均通过。盘面动效的双尺寸桌面采集也通过，验证了局部旋转、从空白处起滑、抓取与横滑的优先级、取消及补位。60 关起始盘面及首步合法落位的旋转入口另做了静态几何扫查。桌面合成触控用于本次取证，实体移动设备待复验。测试退出仍有既有 `ObjectDB` 警告。 [回归日志](/tmp/packing-mobile-controls.qle6Wn/checks/current/) · [桌面采集日志](/tmp/packing-mobile-controls.qle6Wn/checks/current/desktop.log)

### 旋转钮位置复验

P08 的 320×568 和 390×844 实跑截图已复看。两档旋转钮均贴近选中伙伴下缘，位置通过。评审维持关单。 [320×568](/tmp/packing-mobile-controls.qle6Wn/review/p08-selected-320.png) · [390×844](/tmp/packing-mobile-controls.qle6Wn/review/p08-selected-390.png)
