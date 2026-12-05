# 四条开放航线提示整改验收

顺位 1–8 已接入 Godot 4.7.2。四站共 120 关，改动前后原生规则签名逐一相同。顺位 1–8 首轮通过 23 套玩法测试与 3 套跨站测试。关单复验范围另列于下文。星图原来的 55 次非末片唯一空槽泄露，在同一组 328 步回放中降至 0。验收依据为[独立仲裁定稿](godot-four-routes-hint-arbitration-2026-12-02.md)与[产品宪章](../game-design/product/brainstorm/product-manifesto.md)。

## 八项实施结果

下表的脚本名位于各站的 `godot/scenes/` 子目录，测试名位于 `godot/tests/`。表中列出的各套测试退出码均为 0。看图使用当前原生构建，常规两档均留 34 px 底部安全区。

| 顺位 | 文件与实际行为 | 自动验证 | 320×568 与 390×844 的观察 |
| --- | --- | --- | --- |
| 1　具体一步指向 | `packing_board.gd:812` 先确认揭示可用，再依目标 ID 定位实际候船槽、翻页与绘制。换选伙伴不会改变已揭示的形状。星港 `convoy_attempt.gd:299` 按返回动作写「把标出的这两格连起来试试」或「把标出的这格轨道拆掉试试」。 | `packing_hint_test` 的换选、点空白、末页求助与拒写不泄页；`convoy_attempt_test` 逐关检查开局及错误盘的实际高亮格、动作与文字，并执行修复至成功。 | P01 改点长条后，棋盘虚线仍为左上 2×2。P09 从第二页求助后出现米色重型伙伴。C26 标出相邻两格，整句只要求连接这两格。 |
| 2　前层文案 | `godot/tools/import_staging_levels.mjs` 校验船舱 L1/L2。九个裸 ID 改为颜色、轮廓、重型标记或舱内位置。30 条 L2 改为形状、借转、跨缝或锁扣之间的关系。P16 讲缺口与空位，P25 讲锁扣保持朝向。S03 从纸上的三张卡出发，S23 从空纸比边出发。S02/06/07/13/20/27/28/29 改用纸边、接触格数与图案次序。C03/C04 作者句适配空轨，错序诊断引导比较提前和绕行。 | `staging_contract.mjs`、`packing_motion_test`、`signal_expansion_test`、`convoy_attempt_test`。覆盖全量资源、S03 的 E/G/H、S23 空纸、30 关 L1/L2，以及 C03/C05/C08 的错序反例。 | S03、S23 观察句在两档各占一行。P24/P27 因新增收起热区而压短，船舱三尺寸逐关字形测量通过。保留星讯卡面真实 A–I 标签。 |
| 3　真实输入区 | `signal_board.gd:718` 用实际活动纸窗安排 H 的旋转钮，必要时临时移动视图。`chart_board.gd:288` 与 `:331` 按安全区、画布缩放及宿主尺寸补足命中面积，绘制仍使用原纸签与旋钮矩形。 | `signal_hint_regression_test` 由视口点击 H；`chart_hint_layout_test` 点击「旋转／显示一步／收起」的命中上缘，覆盖 1×/2×、两档尺寸、0/34 安全区，并检查原生画布缩小显示。 | S01 320 的 0/34 两种安全区均可点 H，只有 H 转一次。390/34 星图「显示一步／收起／旋转」实测约为 49.91×44、152.59×44、44×44，控件无交叠。 |
| 4　星图免费观察 | `chart_attempt.gd:357` 优先保留原 2×2，再找包含目标及另一空槽的邻窗。找不到就只标待拼片，末片写「比比拼片朝向」。`chart_board_paint.gd:224` 使用极短视觉语；片形、确定槽位及转数由「显示一步」单独授权。 | `chart_attempt_test.gd:351` 用真实落位推进 328 步，独立计算每一步的可用空槽及是否存在替代窗口。243 步保留原窗，26 步移动窗口，59 步仅亮拼片，其中 30 步为末片。 | J22 开局选 J22-r1c1，两档都照亮含 **3 个空槽** 的区域。J04 剩两片且目标孤立时，棋盘无光域，托盘只亮选中片。 |
| 5　按实际揭示记账 | `packing_attempt.gd:146`、`signal_attempt.gd:364`、`convoy_attempt.gd:253` 在正式游玩的 L3 入口确认写盘后才揭示，正常冷读沿用已知事实。船舱按稳定 saveId 及尝试标识保存本次事实，并把首通事实固定到原通关记录。星港同层可重试，比较原存档字节才写。星图继续在答案可读前确认写盘。 | `packing_hint_test`、`signal_hint_regression_test`、`chart_attempt_test`、`convoy_attempt_test` 实际启用独立 Godot 进程，拒写后重读完成记录。另验首次写失败、损坏、旧实例、重玩与首通归属。`ch1_durability_test` 走真实 Boot 入口重读四站首通。 | C01 旧档未知的回执只写「一共铺了9条轨道」。船舱成果与星讯来信维持各自原有表达。存档事实另由磁盘重读验证。 |
| 6　收起、高亮与重玩 | 船舱在 `packing_board.gd:812` 和 `:1383` 为各层提供独立收起。伙伴以 `packing_board_art.gd` 的实际外轮廓描边，转舱与锁舱使用控件边框。星港在 `convoy_board.gd:982`、`convoy_paint.gd:943` 利用原中键分出「继续／收起」，恢复原失败诊断。`boot.gd:603` 与 `convoy_attempt.gd:166` 共用重玩判断，轻提示局重玩清零本次深度。 | `packing_hint_test`、`packing_menu_test`、`convoy_board_test`、`convoy_attempt_test` 验证直接收起不加深、不记辅助，星港重玩保留累计事实。 | P02 描出单转目标，P08 描出回袋目标，P15 描出左转舱钮，P25 描出右锁扣。320 触屏船舱借用顶签，390 保留舱下纸签。C03 收起后恢复车位、事故标记、原两行诊断和「返回改轨」。 |
| 7　有限续接 | `packing_attempt.gd:168` 对照实际姿态、舱相位和锁态，从匹配点回放余下见证至满舱。`packing_board.gd:850` 区分能撤回开局与历史已截断。星讯 `signal_attempt.gd:380` 在真实朝向下验证平移后的全部后续动作，`signal_board.gd:1298` 给六张好缝单组「可撤销或移开外侧卡」。 | `packing_hint_test` 验 156 个前缀、损坏末步和超过 100 步的退路。`signal_hint_regression_test` 验 223 个作者动作的平移和无关待选转向、有关朝向导致的无效后缀及 S11 死路。 | 两档沿用同一张纸签展示中途指令，不增设常驻区域。中途能否给步、不能给步时应选哪条退路，以状态回放断言为准。 |
| 8　成果用语 | `convoy_board.gd:1219` 从已确认的本次完成记录读取「全程没用提示／参考了线索／看过具体一步」或中性句。`chart_board_paint.gd:255` 将正确小样标为「正向」。星图的辅助及揭示次数沿关累计，星讯另有本次与首通字段，船舱另存首通事实。 | `convoy_board_test` 覆盖普通演出、跳过、复看和旧档；`chart_hint_layout_test` 按实际朝向检查剩余转数及小样边界。 | 两档 J07 均同时读到「顺转 2 次」和「正向」。C01 的四种回执已分别渲染，统计行、到站顺序与底部继续按钮分区清楚。 |

## 存档边界

在三站正式入口，每次显示明确一步都先验证当前存档归属，立即写入辅助事实并读回确认。微信导出走同步宿主检查点。写入失败会撤回本次尚未展示的辅助事实，保留以往已经确认的记录。玩家可以继续操作、查看前层或稍后主动重试。恢复可写本身不会自动显示答案。拼合星图沿用原有主动揭示门禁。

正常冷启动续玩读取上次已确认的当次事实。全程未求助可以保留独立首通，已经确认的具体一步也能延续到首通。缺失辅助字段的旧档继续使用未知或中性结果。此前版本拒写时已经显示、又从未留下记录的操作，无法事后从旧文件还原。船舱与星讯的独立记录表示本次未见明确动作。星港另行记录「参考了线索」与「看过具体一步」。

星港轻提示在暂时拒写时仍可读，其已看层级先留在本次内存，后续保存或离开棋盘时重试。如果此后持续拒写并被立即终止，冷启动只能恢复最后一次落盘的层级。这一窗口只涉及 L1/L2，L3 明确动作必须先成功写入。

星港若发现主档损坏，只能从可能落后的确认副本继续，则未完成局的「全程没用提示」缺少依据，连同可撤销历史中的同类标记一起转为未知。完整主档的正常冷恢复保留当次事实。存档被另一实例更新或删除后，原实例不能覆盖新记录，星港提示返回航线重新进入。

## 12 月 3 日关单复验

| 项目 | 实际覆盖与结果 |
| --- | --- |
| 三站存档 | 用隔离文件制造真实写失败，区分正常中断、拒写后离开、恢复可写后主动重试。另启 Godot 进程续玩，再重读首通记录。未看明确动作的正常船舱／星讯局保留独立，星港全程未求助保留「全程没用提示」。重试成功后首通保留辅助。 |
| 真实按钮 | P09 在第二页拒写时留在原页，既无虚线也无新选中，再点「提示」才翻页。星讯首教、主动请求及重开缓存的一步都检查写盘。星港拒写时显示「重试／收起」，收起后可恢复失败诊断并重新看轻提示。 |
| 船舱描边 | 沿布面向外 1.25 个界面单位，使用深青绿底线（#275e58）及奶油金虚线（#ffedb3）。320×568、390×844 均使用底部安全区 34，实采检查 P01 米色方块、P02 紫色伙伴、P08 舱内黄色回袋目标和 P09 跨页重型伙伴。P08 凹角保留，相邻固定伙伴独立可辨，旋钮和「重」字均可见。整页和前后局部对照在本机临时目录 /private/tmp/hint-closeout-evidence/。 |
| 自动回归 | 下表所列 packing 7 套、signal 4 套、convoy 4 套及 ch1_durability 共 16 套，各自退出 0。星港对拍退出 0，微信宿主存档等 14 项 Node 测试全部通过。 |
| 数据与素材 | 再次从四站原生实现计算 120 个规则签名，逐项与顺位整改前留存的签名一致。此次仅改存档门禁、反馈和运行时描线，关卡数据、几何及美术资源均沿用原件。 |

## 顺位 1–8 首轮资源与命令

共享源为 `godot/source/packing-campaign.js`、`godot/source/phase-one/signal-levels.js`、`godot/source/starport-convoy/levels.js`。星港已发布修订以生产源维护，C03/C04 的内容指纹同步到 `godot/tests/fixtures/stage1-convoy.json`。运行数据为 `godot/assets/packing-route/catalog.tres`、`signal-play/levels.tres`、`convoy-play/levels.tres` 及同目录树的 `manifest.json`。星图此次只改提示选择、命中与绘制。

| 命令或校验 | 结果 |
| --- | --- |
| `node godot/tools/import_staging_levels.mjs --check` | 0，生成的共享源和夹具与正式导入链一致 |
| `node godot/tools/sync_assets.mjs` | 0，273 个清单条目逐文件 SHA-256 匹配，Godot 资源树孤立 `.import` 为 0 |
| `godot --headless --editor --path godot --import` | 0，两个新增测试均生成脚本 UID |
| `node godot/tests/staging_contract.mjs` | 0，核对源关卡、前层文字、作者见证与反例 |
| `node godot/tests/convoy_parity.mjs` | 0，30 关、169 个场景、275 次编辑、1,174 帧原生与 JS 对拍一致 |
| `godot --headless --path godot --script res://tests/<套件>_test.gd` | 下列 26 套分别运行，退出码均为 0 |
| 四站原生规则签名 | 各 30 关，修改前后对比 120/120 相同；签名清单摘要 `26c8efbb80e27afc53fadff390d1f72a8a3b0b9d5aa2ac3ba8925893cfb3ff14` |

| 套件前缀 | 实际运行的后缀 |
| --- | --- |
| packing（7） | attempt、candidate_tray、hint、menu、motion、order、route |
| signal（4） | attempt、board、expansion、hint_regression |
| chart（8） | album_route、attempt、board、hint_layout、replay、result_actions、tray、wallpaper |
| convoy（4） | attempt、board、motion、replay |
| 跨站（3） | ch1_durability、four_station_completion、next_level_boot |

全套回归后，船舱收紧了存档归属校验并微调了伙伴描边，另行复跑 packing 的 hint、order、attempt、motion、candidate_tray，以及星图的 chart_hint_layout，退出码均为 0。

四份当前玩法说明已同步。详情见[船舱](../game-design/gameplay/packing/README.md)、[星讯](../game-design/gameplay/star-letter-weaving/README.md)、[星图](../game-design/gameplay/star-chart-puzzle/README.md)与[星港](../game-design/gameplay/starport-convoy/README.md)。

## 看图与真机边界

实际设备为 Apple M5 桌面，Godot 使用 OpenGL Compatibility 渲染。PNG 仅放本机临时目录。主验收图与日志在 `/private/tmp/four-hint-implementation/`，船舱触屏图在其中的 `packing-touch/`。S01 的四种尺寸与安全区组合在 `/private/tmp/signal-hint-remediation-shots/`，C26 与 C03 失败现场的图在 `/private/tmp/convoy-hint-fixes/`。

桌面回归日志含 macOS 证书读取告警，部分场景测试退出时报告 ObjectDB 或资源仍被引用。故障注入用例另有预期的拒写和坏档日志。实体微信的系统触摸、原生胶囊与安全区上报、宿主存储落盘、系统挂起或杀进程后的恢复，以及真人是否读懂每一句提示，仍待对应设备与试玩验收。
