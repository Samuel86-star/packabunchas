# 微信全本地包体与音画验收

当前大厅正式包为 **`d475dd53b39f`**（`qa=false`）。主包 183,738 B，总量 **27,290,081 B**，比上一版 `e058abae9f62` 小 848 B，距 30,000,000 B 门禁余 2,709,919 B。构建退出 0。两套生成目录共 78 个对应文件逐一核对一致，两份 599 B 私有配置保留原哈希和 inode 94129596、94285930。[大厅运行实采](home/godot/README.md) · [逐控件音效审计](ui-click-audio.md)

大厅移除了「最近游戏」，仅按站保存和展示进度，船舱全通前固定推荐。全量原生回归 32/32 通过，编队跨实现对照通过 30 关、136 个场景。微信宿主、字体和音频导出回归 19/19 通过，38 轨音频均由宿主加载。正式 WASM 在模拟微信宿主验证了 320×568 首访及 390×844 回访。隔离旧版存档还原了四站各自的关号，点星图主牌可进入地图。实体微信待验。

## 运行资源复用与全仓清理

本轮以正式包 `724a308e8733` 为基准。新正式包 `535913892b6f`（`qa=false`）含五站 150 关、38 轨本地音频，主包 **184,412 B**，总量 **27,289,083 B**，比基准少 **1,197,481 B**。原构建器退出 0，距总量上限还有 2,710,917 B。开发者工具可导入 `godot/export/wechat/generated/wechat`。

| 包 | 方案 A（B） | 本轮（B） | 减少（B） |
|---|---:|---:|---:|
| main | 184,413 | 184,412 | 1 |
| runtime | 7,105,144 | 7,105,144 | 0 |
| core | 5,135,458 | 4,575,614 | 559,844 |
| pack-packing | 6,678,153 | 6,504,273 | 173,880 |
| pack-signal | 1,010,754 | 1,010,386 | 368 |
| pack-chart | 6,200,354 | 6,200,354 | 0 |
| pack-bridge | 993,140 | 765,684 | 227,456 |
| pack-convoy | 1,179,148 | 943,216 | 235,932 |
| 合计 | 28,486,564 | 27,289,083 | 1,197,481 |

逐项解析两个正式包的 6 个 PCK，将导入映射、目录项和 16 B 数据对齐计入对应资源。表中正数表示节省。

| 类别 | 旧 B | 新 B | 节省 B |
|---|---:|---:|---:|
| 字体及映射 | 1,403,536 | 749,512 | 654,024 |
| 重试两态与编队回执底图 | 297,988 | 30,632 | 267,356 |
| 四张水光与灯晕 | 319,840 | 40,384 | 279,456 |
| 其余 PCK（含场景、绘制函数及 UID 表） | 17,875,216 | 17,878,572 | -3,356 |
| PCK 以外文件 | 8,589,984 | 8,589,983 | 1 |

### 字体和界面

拼合星图原有 `load(PLAY + "journal.ttf")` 动态调用，已改用共享 Star Journal。船舱、星图、编队的旧子集均来自同一文楷 Regular，字重 400、每 em 1000、升降部 928/−256。与共享字体交集的 627、1,010、615 个码点逐字比较，轮廓和字宽均相同。移除三个 fontdata 净载荷 652,862 B，加上映射及对齐，分别节省 173,880、306,136、174,008 B。加载字标 Arrival、大厅和设置的 Dock Display 均有场景引用。含 Storybook Display 共保留四份字体，正式语料覆盖 1,149/1,149。

星图、立交与编队共用铜边青色返航两态、羊皮目标卡。编队回执直接取 700×120 目标卡左右各去一像素的 698×120 裁片，源 RGBA 完全一致，减少 10,756 B。星图、星讯、立交与编队使用同一九宫格绘制函数。立交和编队的返航钮沿用 49/24/49/24 切边，共用目标纸卡从 31/21/31/21 扣除左右裁掉的 1 px。皮革四角使用原缩放的较小轴倍率，缝线连续。星讯译读及下一条提示使用独有的矩形缝线按钮。加载页保留固定长宽比的浅色双铆钉按钮。灰绿态由同一张纹理重着色，只改变背景；其公式与签收原图的 386,445 个可见颜色通道逐个一致。微信原色图退出强制无损名单，减少 132,848 B，取消独立灰图再少 123,752 B。装饰、文字和输入仍各自独立。

立交双铆钉反馈条、星图有星纹的成果卡、112×88 的小纸钮保留其边沿和装饰。船舱 512×340 皮革为多部件图集，纸张也属于船舱自己的美术；星讯 256×112 工具面、共享皮革底板及 200×99 的工具键三态保留各自纹理、缝线和按下语义。三站的托盘边框与亚麻内衬已经共用。导航与指南的共享底纸沿用当前来源，各站不同印面的蜡封单独保留。

### 水光与灯晕

微信按精确 1/4 将 1440×3116 柔光层导入为 360×779，以主画布坐标换算各纹理的取样矩形。完整画布和 320 窄屏的裁窗都使用同一换算，保留原有漂移、透明度与亮灯时刻。表内包围盒由原 PNG 所有 alpha > 0 像素求得，右、下边界不含端点。

| 原层 | 非透明包围盒（左、上、右、下） | PCK 节省 B |
|---|---|---:|
| 立交水纹 | 278, 418, 1160, 2430 | 182,336 |
| 立交灯晕 | 4, 1494, 1436, 2142 | 45,632 |
| 编队水纹 | 0, 0, 200, 3116 | 32,064 |
| 编队灯晕 | 228, 395, 1440, 3116 | 19,424 |

### 工作树清理

| 目录 | 删除数 | 删除逻辑字节 | 内容 |
|---|---:|---:|---|
| art/ | 21 | 41,827,933 | 16 张相同 SHA 的迁移图、2 份重复来源 JSON、2 份旧音频配方及编队回执派生图 |
| assets/ | 0 | 0 | 保留 demo 和生产管线仍读取的共享原件、音轨与授权 |
| docs/ | 1 | 648,753 | 已被现行五站导航替代的旧环形大厅流程图 |
| godot/ | 20 | 2,129,855 | 三字体与两纹理，每个含运行文件、导入表、引擎缓存及缓存校验 |
| 合计 | **42** | **44,606,541** | 十进制 44.607 MB，未测 APFS 物理回收量 |

上轮 55 组大文件共 82,141,415 B 逻辑重复量。本轮移除相册、主页、航线与伙伴中的 16 组迁移镜像，逐件校验新的唯一共享来源 SHA。剩余组有生产切件、动态路径、签批原画、制作输入、字体授权或仍被引用的验收证据。清理前逐项检查 Godot、demo、同步脚本、签收清单、board 清单、测试及文档。旧 compose.py 与 packing/compose_takeoff.py 的职责已由当前音频构建器接管；共享音频、关卡输入和正式美术母版继续保留。完整逐组决策与删前摘要在本机 `/private/tmp/pba-reuse-cleanup/`，本轮全目录删件表在 `/private/tmp/pba-reuse/evidence/removals.json`。下文方案 A 的大文件表保留当时盘点状态。

### 三尺寸实图

在 320×568、390×844、430×932 的 2 倍像素视口各采 17 个整页状态与 2 个固定时刻的纯背景状态。方案 A 导入资源、本轮正式导入资源、当前原生客户端各有 57 张。微信资源画面取自真实 Godot 图形管线，本轮 PCK 中每张 CTEX 已与采图项目导入结果逐文件比对。微信宿主自己的启动底板随 WASM 流程单独验证。临时原图和新旧配对图在 `/private/tmp/pba-reuse/final/`，其下 `scheme-a`、`release-images`、`native-images` 分别对应以上三组。

| 画面 | 三档实看结果 |
|---|---|
| 开场与大厅 | 重试原色、压暗和灰绿三态均保留双铆钉与居中文字。大厅相同状态三档逐像素一致。原生采到完整舷窗；prepared 项目在桌面使用 Godot 加载控件，宿主底板另由微信适配层绘制。 |
| 船舱 P01、P25 | 标题、候船标签、余量和底部操作均在原有纸签、皮革与触区内。正文保持相同字重和基线。 |
| 拼合星图 J01、J29 | 开局状态三档逐像素一致；实拖全部拼片进入成果，回执正文、蜡封与青色返航钮完整。 |
| 陨石立交 B01 | 开局、失败反馈和通行回执均实看。双钉反馈条未裁钉，返航钮、皮革工具条和目标卡圆角连续。 |
| 星港编队 C01 | 编辑和完成回执均实看。粗细不同的三行字在纸卡内，徽章与返回钮位置正确，皮革缝线连贯。 |
| 星讯 S01 | 译读主按钮、工具条和提示状态三档逐像素一致，保留区别于返航钮的矩形缝线。 |

对水面和灯带另用同一棋盘变换、裁窗和动画时刻并排对照。三档未见水面漂移、灯心错位或矩形硬边。降采样后仍存在柔光像素差异，纯背景每通道平均绝对差为立交 0.072–0.088、编队 0.0068–0.0069（8-bit）。九宫格局部实测目标矩形相同，覆盖测试内部 alpha 最小值 255。独立加载原生灰态的每通道最大舍入差为 1/255；微信有损编码的差异另由正式包实图检查。

本轮对应宪章中关于玩家读懂当前局面及结果反馈的约束。三档实图确认目标、提示和成果文字完整，五站 150 关核验、存档回归及五站恢复流程继续覆盖原有操作与完成条件。

### 功能、双目录与人工边界

- Godot 4.7.2 原生 32/32（29 项 headless、3 项真实 GPU 遮罩）通过。JS ↔ Godot 编队 30/30，覆盖 136 种场景、201 个原子编辑、964 帧。150 关与重放夹具复核通过，正式包扫描 6 个 PCK 的目录与导入映射，测试、见证和 QA 文件泄漏 0。
- 宿主、字体和音频测试 19/19。最终包资源图形字体验收 0 failures；分包加载失败、取消、重试、重复返回及存档恢复测试通过。正式包本地解码 38/38，36 个音效自然结束，两首 BGM 跨越循环点。
- 已安装的正式包三档 WASM 启动、进大厅及进船舱全部通过，浏览器错误和警告均为 0。隔离 QA 构建 `6a7172fb8348` 三档五站流程与冷启恢复也全部通过，每档浏览器错误 0；9 次预期拒写注入中，星讯打印 3 条保护旧进度的预期警告及其调用位置。部分本机 Godot 进程仍记录 macOS 证书查询和退出时资源占用诊断。
- `generated/project` 与 `generated/wechat` 各 76 个正式载荷文件 SHA-256 相同。两份本机私有配置都是 599 B，inode 分别为 94129596、94285930，SHA-256 均为 `72c4b360cfabb220ca8fa1b7626a4c24fa2bd1d8b28d75bebe8fff37c81edcef`。两个目录原有的公开开发者工具配置也已保留。
- `sync_assets.mjs` 成功，清单 274 项。Godot 导入退出 0，254 份资源 .import 均有源文件，孤立数 0。全仓 576 份 Markdown、6,399 条本地链接，缺失路径和失效标题锚点均为 0。历史代码行号保留在标签中。图册路径与来源测试 11/11。
- 待人工执行的项目包括 iOS/Android 实体微信的冷启动与重试、实际触摸及安全区、内存峰值与长时间帧率、前后台切换、扬声器和耳机试听，以及独立双人 S/U、盲识与真人试玩。本轮只做本地构建与验证。

## 方案 A 历史基准

2026-11-30，Godot 4.7.2，工作区基于 `d7a53219`。正式构建 `724a308e8733` 包含五站 150 关和 38 轨本地音频。**主包 184,413 B，总包 28,486,564 B**。原门禁通过，距 30,000,000 B 上限剩 1,513,436 B。开发者工具导入目录为 `godot/export/wechat/generated/wechat`。本轮完成本机构建与自动化验收，未上传、提审或发布。

## 构建与包体

同输入对照与正式构建使用同一批音画和模板。旧导出链以新音频重建得 36,731,575 B（buildId `67e2e4108482`），退出 2。更新后的正式准备和构建均退出 0，`qa=false`，五站均无 CDN URL。构建器仍按 `mainBytes >= 4_000_000 || totalBytes > 30_000_000` 判失败。表中为十进制字节，沿用构建器排除开发者工具项目配置的口径。[WP-5B 基线](gameplay/star-chart-puzzle/wp-5b.md) · [正式构建与门禁](../../godot/export/wechat/build.mjs)

| 部分 | WP-5B | 新 38 轨、旧导出链 | 本轮正式包 | 较 WP-5B 增减 |
|---|---:|---:|---:|---:|
| main | 184,416 | 184,416 | 184,413 | -3 |
| runtime | 7,105,144 | 7,105,144 | 7,105,144 | 0 |
| core | 4,426,650 | 5,725,090 | 5,135,458 | +708,808 |
| pack-packing | 8,923,613 | 8,930,101 | 6,678,153 | -2,245,460 |
| pack-signal | 1,107,402 | 1,109,910 | 1,010,754 | -96,648 |
| pack-chart | 11,041,486 | 11,048,314 | 6,200,354 | -4,841,132 |
| pack-bridge | 1,131,568 | 1,139,480 | 993,140 | -138,428 |
| pack-convoy | 1,481,936 | 1,489,120 | 1,179,148 | -302,788 |
| totalBytes | 35,402,215 | 36,731,575 | 28,486,564 | -6,915,651 |

同输入净节省 **8,245,011 B**。下表按 PCK 条目归属计算，包括 16 B 数据对齐、目录项及导入映射。独立宿主文件按实际长度计算。历史 WP-5B 到同输入旧链的增量为 1,329,360 B，最终较 WP-5B 减少 6,915,651 B。

| 措施 | 节省 B |
|---|---:|
| 30 张星图，WebP 质量 0.84，按逻辑格降采样 | 4,736,192 |
| 209 张伙伴身体姿态图集，WebP 质量 0.92 → 0.84 | 2,196,416 |
| 消除 38 份引擎音频及其 38 份导入表 | 1,022,100 |
| 两首宿主 BGM 从 48 提至 64 kbit/s | −291,888 |
| 编队、立交、星图和星讯背景长边 1600 | 560,512 |
| 拼装复用 core 的蒸汽贴图 | 18,892 |
| 其余 PCK 差额（编译代码、启动场景、UID 缓存） | 2,784 |
| 主包清单长度变化 | 3 |
| **合计** | **8,245,011** |

四张背景在 PCK 中分别省下 277,408、113,616、85,648、83,840 B。立交与编队按缩放后的底图尺寸裁取视窗，水面与灯光覆盖层继续用原图坐标。星讯按底图实际高度换算取景偏移。四站航线地块保留原生 1845–1985 px 长边，路标、遮盖及轨迹使用美术原图坐标。蒸汽贴图在暂存时检验源字节相同，并改写船舱预热列表、航线和起飞绘制的三处引用。[导出尺寸与路径转换](../../godot/export/wechat/prepare.mjs) · [站点归属](../../godot/export/wechat/ownership.mjs)

两份正式目录的 76 个计费文件逐路径逐字节一致。按完整相对路径字符串的字典序排序，将每行 `SHA256  路径\n` 再求 SHA-256，结果为 `e5a29d849dbe6ed8b21a4ba4757c250c835ef757e2095f11077188005142b8d3`。正式 PCK 逐条核验 MD5，全表测试、夹具、source、tools、QA 脚本命中均为 0。

| PCK | 条目 | 精确字节 | SHA-256 |
|---|---:|---:|---|
| core | 255 | 3,952,596 | `62e7114304137c921daf50520d3707862ae6484d4104a77f56dedce65388fd10` |
| pack-packing | 510 | 6,643,804 | `7d8ac2357607e9fc3858c4d22d84c624d018cbb81c0b1c2884dd35912edf4d3b` |
| pack-signal | 88 | 998,320 | `ed2ac378256462560c76b6f4d4690a65868aaf00ab79c049b711aeeb0f049836` |
| pack-chart | 119 | 6,180,000 | `ed742359b186f49229adbcc579436eccaecff1e70cf27cec8e7e135ab9c62022` |
| pack-bridge | 56 | 967,656 | `6aacdd6357082f8ebb55ae6cb86091516e9a991712c9dfcf25b10e10043cee08` |
| pack-convoy | 59 | 1,154,204 | `2b0b66c08a07f11534576d82b3c17254de286fe6a03570dfdc1b6928e6eddab1` |

## 船舱资源与全仓清理

旧链船舱 PCK 有 518 项。烘焙器从当前 30 关及四种朝向计算可达姿态，生成 209 张身体图集和 2 张无损表情。每张身体图保留普通、选中、拖影及选中拖影四格，仍为 80 px/格。30 关、2,016 次姿态和状态检查通过，图集边界均保留透明余量。209 姿态与清单相等，未检出旧 60 关专属姿态。来源 PNG 在 20,000–59,999 B 区间的船舱与航线素材有 26 张，其中 12 张原走无损，多为舱口遮挡、窗灯、纸面等。伙伴图集另由烘焙器指定压缩参数。仅调整身体图集质量，保留表情、原尺寸、透明通道和对位遮罩。[伙伴烘焙器](../../godot/export/wechat/packing-export.mjs) · [覆盖检查](../../godot/export/wechat/packing-partner-test.mjs)

<details>
<summary>船舱 PCK 按资源用途拆分的前 20 类</summary>

同一姿态的导入表与纹理计入同类。不同色的伙伴身体分别汇总。下表按新 38 轨旧链 PCK 取前 20，不含宿主 MP3。占比的分母为 8,895,752 B。

| 类别 | 原条目 | 原 B | 原占比 | 最终 B |
|---|---:|---:|---:|---:|
| 伙伴布章 #c8a2d7 | 132 | 2,397,144 | 26.95% | 1,614,824 |
| 伙伴布章 #f4cc66 | 80 | 1,235,072 | 13.88% | 846,560 |
| 伙伴布章 #ed9984 | 70 | 1,130,916 | 12.71% | 761,940 |
| 伙伴布章 #92bbdf | 44 | 840,568 | 9.45% | 572,744 |
| 伙伴布章 #a1d28d | 50 | 727,516 | 8.18% | 494,668 |
| 伙伴布章 #f4dfb5 | 36 | 446,856 | 5.02% | 315,096 |
| 航线轨道图集 | 2 | 288,144 | 3.24% | 288,144 |
| 玩法说明插画 | 8 | 199,432 | 2.24% | 199,432 |
| 航线 scene_tile | 2 | 199,420 | 2.24% | 199,420 |
| 船舱字体及字形 | 2 | 173,880 | 1.95% | 173,880 |
| 船舱场景及脚本 | 16 | 155,760 | 1.75% | 155,584 |
| hangar | 2 | 142,612 | 1.60% | 142,612 |
| wide-shell | 2 | 109,228 | 1.23% | 109,228 |
| hangar-hull | 2 | 96,188 | 1.08% | 96,188 |
| 航线 berth_wide_ship | 2 | 82,776 | 0.93% | 82,776 |
| 伙伴布章 #efdbb2 | 6 | 77,524 | 0.87% | 53,348 |
| 航线 paint_rocket_fixed_body | 2 | 72,600 | 0.82% | 72,600 |
| ship_distant_single | 2 | 37,324 | 0.42% | 37,324 |
| 航线 rocket_movable_glow | 2 | 36,000 | 0.40% | 36,000 |
| 伙伴姿态清单 | 2 | 32,300 | 0.36% | 32,300 |

</details>

按工作树可见文件、单件至少 50,000 B、完整 SHA-256 相同统计，清理前 **85 组资源**共有 166,421,978 B 逻辑重复量。另有一组 52,073 B 的测试 JSON 保留。排除依赖目录、微信生成目录和 Godot 忽略的同步副本及缓存，这些运行副本另按清单/PCK 核查。

移除 `clean-art-candidates/` 中已晋升的 30 张 PNG，共 **84,280,563 B**（80.376 MiB）。这是从工作树移除的逻辑文件量，未测 APFS 物理回收量。30 张正式源和桌面运行 PNG 均按签收 SHA-256 核对。当前生产读取 `paintings.source`，保留 `candidate` 到正式源的历史映射、各章提示及切分身份。星图专项和全量关卡导入器 `--check` 均通过。[逐图来源、字节身份与签收哈希](../../art/source/star-chart-puzzle/signed-sources.json) · [正式导入器](../../godot/tools/import_staging_levels.mjs)

其余 55 组共 82,141,415 B。包含手帐、伙伴和相册生产母版、demo 共享配方、字体、仍供制作或验收使用的展示图，以及一组替代关系待确认的竞品截图 FR.png / TK.png。旧音频配方保留为制作历史，现行构建来源已指向新编曲脚本。WP-5B 的本机明细改为纯文本路径说明。

<details>
<summary>55 组保留资源逐组记录</summary>

| 相同文件 | 重复 B | 保留依据 |
|---|---:|---|
| `art/source/handmade/watercolor-sky.png`<br>`assets/art/journal-source/play/handmade/watercolor-sky.png`<br>`assets/art/reference/concepts/d03-motion/assets/watercolor-sky.png` | 5,752,020 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/packing/wide-shell.png`<br>`assets/art/journal-source/play/packing/wide-shell.png`<br>`assets/art/reference/packing-sample/component-assets/cabin-shell.png` | 4,020,928 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/album/handmade/planet-watercolors.png`<br>`assets/art/journal-source/album/handmade/planet-watercolors.png` | 3,688,852 | art/source/README.md 保留母版/来源。demo/journal-art.js:14–33 动态构建输入。assets/art/build-journal.mjs:18–19 读取 spec.source |
| `assets/art/journal-source/home/handmade/working-dock/cart/scene.png`<br>`docs/review/home/legacy-art/lobby-first-visit.png` | 3,500,286 | assets/art/journal-source/home/handmade/working-dock/environment/source/cuts.json:2。cart/source/model.json:2。demo/tools/working-dock-cart/build-assets.mjs |
| `art/source/album/handmade/mint-postcard.png`<br>`assets/art/journal-source/album/handmade/mint-postcard.png` | 3,466,492 | art/source/README.md 保留母版/来源。demo/journal-art.js:14–33 动态构建输入。assets/art/build-journal.mjs:18–19 读取 spec.source |
| `art/source/friends/handmade/crumpled-paper.png`<br>`assets/art/journal-source/friends/handmade/crumpled-paper.png` | 2,955,323 | art/source/README.md 保留母版/来源。demo/journal-art.js:14–33 动态构建输入。assets/art/build-journal.mjs:18–19 读取 spec.source |
| `art/source/friends/handmade/portraits/buddy-04.png`<br>`assets/art/journal-source/friends/handmade/portraits/buddy-04.png` | 2,904,271 | art/source/README.md 保留母版/来源。demo/journal-art.js:14–33 动态构建输入。assets/art/build-journal.mjs:18–19 读取 spec.source |
| `art/source/home/handmade/lobby-material-components.png`<br>`assets/art/journal-source/home/handmade/lobby-material-components.png` | 2,826,933 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/route/handmade/islands.png`<br>`assets/art/journal-source/route/handmade/islands.png` | 2,794,237 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/friends/handmade/portraits/buddy-19.png`<br>`assets/art/journal-source/friends/handmade/portraits/buddy-19.png` | 2,787,295 | art/source/README.md 保留母版/来源。demo/journal-art.js:14–33 动态构建输入。assets/art/build-journal.mjs:18–19 读取 spec.source |
| `art/source/friends/handmade/portraits/buddy-08.png`<br>`assets/art/journal-source/friends/handmade/portraits/buddy-08.png` | 2,758,699 | art/source/README.md 保留母版/来源。demo/journal-art.js:14–33 动态构建输入。assets/art/build-journal.mjs:18–19 读取 spec.source |
| `art/source/friends/handmade/portraits/buddy-12.png`<br>`assets/art/journal-source/friends/handmade/portraits/buddy-12.png` | 2,742,767 | art/source/README.md 保留母版/来源。demo/journal-art.js:14–33 动态构建输入。assets/art/build-journal.mjs:18–19 读取 spec.source |
| `art/source/friends/handmade/portraits/buddy-25.png`<br>`assets/art/journal-source/friends/handmade/portraits/buddy-25.png` | 2,714,872 | art/source/README.md 保留母版/来源。demo/journal-art.js:14–33 动态构建输入。assets/art/build-journal.mjs:18–19 读取 spec.source |
| `art/source/friends/handmade/portraits/buddy-16.png`<br>`assets/art/journal-source/friends/handmade/portraits/buddy-16.png` | 2,681,137 | art/source/README.md 保留母版/来源。demo/journal-art.js:14–33 动态构建输入。assets/art/build-journal.mjs:18–19 读取 spec.source |
| `art/source/handmade/approved-dual.png`<br>`assets/art/journal-source/play/handmade/approved-dual.png` | 2,629,515 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/album/handmade/journal-paper.png`<br>`assets/art/journal-source/album/handmade/journal-paper.png` | 2,611,442 | art/source/README.md 保留母版/来源。demo/journal-art.js:14–33 动态构建输入。assets/art/build-journal.mjs:18–19 读取 spec.source |
| `art/source/home/handmade/approved-lobby-reference.png`<br>`assets/art/journal-source/home/handmade/approved-lobby-reference.png` | 2,504,509 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/handmade/single-ui.png`<br>`assets/art/journal-source/play/handmade/single-ui.png` | 2,443,273 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/star-letter-weaving/review-materials.png`<br>`assets/art/journal-source/play/star-letter-weaving/review-materials.png` | 2,441,014 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/friends/handmade/journal-components.png`<br>`assets/art/journal-source/friends/handmade/journal-components.png` | 2,377,867 | art/source/README.md 保留母版/来源。demo/journal-art.js:14–33 动态构建输入。assets/art/build-journal.mjs:18–19 读取 spec.source |
| `art/source/starport-convoy/approved-board.png`（原文档同图副本已清理） | 2,326,007 | art/source/README.md 明确生产签收输入与文档展示副本分工。signed-sources.json / art/ui/starport-convoy/build_layers.py |
| `docs/game-design/gameplay/star-chart-puzzle/ui-art/traditional.png`<br>`docs/review/gameplay/star-chart-puzzle/design-atlas/cover.png` | 2,323,606 | docs/game-design/gameplay/star-chart-puzzle/ui-art/README.md:22 当前母版。docs/review/gameplay/star-chart-puzzle/design-atlas/spec.json + original-readme.txt 旧图册封面职责 |
| `art/source/packing/ui-materials.png`<br>`assets/art/journal-source/play/packing/ui-materials.png` | 2,306,687 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `assets/art/source/p1/icon.png`<br>`assets/branding/xingji-pinke-icon.png` | 1,762,904 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/packing/single-shell.png`<br>`assets/art/journal-source/play/packing/single-shell.png` | 1,692,630 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/route/handmade/ring-planet.png`<br>`assets/art/journal-source/route/handmade/ring-planet.png` | 1,569,987 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/packing/takeoff/sky_breakout.png`<br>`assets/art/journal-source/play/packing/takeoff/sky_breakout.png` | 1,560,923 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/reference/packing-sample/component-assets/partners.png`<br>`assets/art/reference/packing-sample/component-assets/partners.png` | 1,243,323 | 生产参考/用户参考。fixed-component-inputs.json / settings/prompts.json，未证实零依赖 |
| `art/source/packing/approved-mobile-controls.png`<br>`docs/game-design/gameplay/packing/ui-art/details/mobile-controls.png` | 895,584 | art/source/README.md 明确生产签收输入与文档展示副本分工。signed-sources.json / art/ui/starport-convoy/build_layers.py |
| `art/source/packing/exports/cabin/single-shell.png`<br>`assets/art/journal-native/pk-cabin-single.png`<br>`assets/art/phase-one/pk-cabin-single.png`<br>`demo/assets/packing/cabin/single-shell.png` | 642,297 | Godot sync_assets.mjs 正式源与 demo/packing-art.js / demo/journal-art.js 共享迁移输入、资源规格。未证实零依赖 |
| `art/source/route/handmade/components.png`<br>`assets/art/journal-source/route/handmade/components.png` | 620,315 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/backgrounds/route/packing/paint_rocket_fixed_body.png`<br>`art/motion/route/packing/images/rocket_body.png` | 560,025 | art/motion/route/packing/packing_berth.json:5,36,90 由 images/ 与 attachment.path 拼接动态加载。README.md:7 编辑器导入件 |
| `art/fonts/packing/packing-journal.ttf`<br>`assets/art/journal-source/play/packing/typography/packing-journal.ttf`<br>`demo/assets/packing/ui/packing-journal.ttf` | 485,424 | godot/tools/sync_assets.mjs 字体输入。art/fonts/sources.json 来源。demo/资产配方保留各调用入口，runtime 与原字体角色可不同 |
| `art/fonts/storybook-display-runtime.ttf`<br>`art/fonts/storybook-display.ttf` | 467,676 | godot/tools/sync_assets.mjs 字体输入。art/fonts/sources.json 来源。demo/资产配方保留各调用入口，runtime 与原字体角色可不同 |
| `art/source/packing/exports/cabin/wide-shell.png`<br>`assets/art/journal-native/pk-cabin-wide.png`<br>`demo/assets/packing/cabin/wide-shell.png` | 444,434 | Godot sync_assets.mjs 正式源与 demo/packing-art.js / demo/journal-art.js 共享迁移输入、资源规格。未证实零依赖 |
| `demo/tools/star-chart-art-review/state-table.json`<br>`docs/review/gameplay/star-chart-puzzle/design-atlas/state-table.json` | 284,177 | assets/art/journal-source/play/star-chart-puzzle/sync-design.mjs:23,36 设计生成链及图册记录 |
| `art/fonts/starport-convoy/starport-journal.ttf`<br>`assets/fonts/starport-convoy/starport-journal.ttf` | 242,952 | godot/tools/sync_assets.mjs 字体输入。art/fonts/sources.json 来源。demo/资产配方保留各调用入口，runtime 与原字体角色可不同 |
| `art/source/packing/exports/ui/pocket-panel.png`<br>`assets/art/journal-native/pk-pocket-panel.png`<br>`demo/assets/packing/ui/pocket-panel.png` | 177,960 | Godot sync_assets.mjs 正式源与 demo/packing-art.js / demo/journal-art.js 共享迁移输入、资源规格。未证实零依赖 |
| `art/source/settings/handmade/saddle-switch-track.webp`<br>`assets/art/journal-source/settings/handmade/saddle-switch-track.webp` | 151,408 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/bridge-workshop/production/guide-03-320.png`<br>`assets/art/journal-source/play/bridge-workshop/production/guide-03-320.png` | 147,702 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/bridge-workshop/production/guide-01-320.png`<br>`assets/art/journal-source/play/bridge-workshop/production/guide-01-320.png` | 146,189 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/bridge-workshop/production/guide-02-320.png`<br>`assets/art/journal-source/play/bridge-workshop/production/guide-02-320.png` | 144,681 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/star-letter-weaving/exports/envelope-emblem.jpg`<br>`demo/assets/star-letter-weaving/envelope-emblem.jpg` | 141,579 | Godot sync_assets.mjs 正式源与 demo/packing-art.js / demo/journal-art.js 共享迁移输入、资源规格。未证实零依赖 |
| `docs/game-design/research/competitors/screenshots/deep-dive/FR.png`<br>`docs/game-design/research/competitors/screenshots/deep-dive/TK.png` | 140,738 | 竞品研究命名快照，未确认被何图替代。不能只因同哈希清除来源证据 |
| `art/source/settings/handmade/green-switch-track.webp`<br>`assets/art/journal-source/settings/handmade/green-switch-track.webp` | 139,708 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/packing/exports/ui/leather-button.png`<br>`assets/art/journal-native/pk-leather-button.png`<br>`demo/assets/packing/ui/leather-button.png` | 132,124 | Godot sync_assets.mjs 正式源与 demo/packing-art.js / demo/journal-art.js 共享迁移输入、资源规格。未证实零依赖 |
| `art/source/star-letter-weaving/exports/card-back-stars.jpg`<br>`demo/assets/star-letter-weaving/card-back-stars.jpg` | 130,515 | Godot sync_assets.mjs 正式源与 demo/packing-art.js / demo/journal-art.js 共享迁移输入、资源规格。未证实零依赖 |
| `art/fonts/bridge-workshop/bridge-journal.ttf`<br>`assets/art/journal-source/play/bridge-workshop/production/bridge-journal.ttf` | 123,492 | godot/tools/sync_assets.mjs 字体输入。art/fonts/sources.json 来源。demo/资产配方保留各调用入口，runtime 与原字体角色可不同 |
| `art/reference/settings/menu-actions-user-reference.png`<br>`assets/art/reference/settings/menu-actions-user-reference.png` | 117,325 | 生产参考/用户参考。fixed-component-inputs.json / settings/prompts.json，未证实零依赖 |
| `art/source/star-letter-weaving/exports/warm-paper.jpg`<br>`demo/assets/star-letter-weaving/warm-paper.jpg` | 99,800 | Godot sync_assets.mjs 正式源与 demo/packing-art.js / demo/journal-art.js 共享迁移输入、资源规格。未证实零依赖 |
| `art/source/shared/exports/play-sky.jpg`<br>`assets/art/journal-native/play-sky.jpg` | 95,961 | Godot sync_assets.mjs 正式源与 demo/packing-art.js / demo/journal-art.js 共享迁移输入、资源规格。未证实零依赖 |
| `art/source/settings/handmade/compass-switch-thumb.webp`<br>`assets/art/journal-source/settings/handmade/compass-switch-thumb.webp` | 58,816 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/shared/exports/crumpled-paper.jpg`<br>`assets/art/journal-native/crumpled-paper.jpg` | 57,028 | Godot sync_assets.mjs 正式源与 demo/packing-art.js / demo/journal-art.js 共享迁移输入、资源规格。未证实零依赖 |
| `art/source/settings/handmade/action-book.webp`<br>`assets/art/journal-source/settings/handmade/action-book.webp` | 53,962 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |
| `art/source/settings/handmade/action-restart.webp`<br>`assets/art/journal-source/settings/handmade/action-restart.webp` | 51,744 | art/source/README.md 指定母版/来源。assets/art/journal-source 生产配方/资源规格与 demo/ 调用仍在 |

</details>

重新运行资源同步与 Godot headless 导入，均退出 0。清单 279 项内容 SHA-256 全部与运行文件相符，同步前后清单 SHA-256 均为 `0f5bb0005118ab617e337ebdb2e464c872ed6d589207e7dfb920c2bf2cc234e4`。259 个 .import 的对应源及导入目标全部存在，孤立数 0。

## 画质与音质

macOS Godot 4.7.2 Compatibility 实际加载 prepared 的场景、裁切代码和导入纹理。320×568 与 390×844 分别对照原画和导出，主采各 146 态。另用 320×568 的 1× 帧缓冲，在真实 41 px 托盘并排看完六关 30 页。采图清单的 423 张纹理逐个核对哈希。正式六 PCK 全部 424 个 .ctex 也与该次采图工程的同名导入文件逐字节一致。

| 峰值题 | prepared 纹理 | 托盘页数 | 小屏仍可辨的线索 | 回拼最大通道差 / 255 |
|---|---|---:|---|---:|
| J11 | 720×960 | 4 | 双轨、木桩与锤线 | 1 |
| J14 | 720×960 | 4 | 双流光的弧度及交叠 | 1 |
| J18 | 720×960 | 4 | 冰、横杆与吊件三层遮挡 | 1 |
| J24 | 768×768 | 6 | 半格梁影与镜架边缘 | 1 |
| J27 | 768×768 | 5 | 铆钉与方齿轮廓 | 2 |
| J29 | 768×960 | 7 | 横梁遮缆与竖闸影 | 1 |

回拼差值比较同一纹理整幅显示与生产 `ChartArt.piece()` 按轮廓逐片绘制的结果，关闭描边与阴影。六题均未见接缝错位。30 张压缩纹理负载从 10,096,678 B 降至 5,360,480 B。2×3 和 3×3 保留 256 px/格，3×4 保留 240 px/格，4×4 和 4×5 保留 192 px/格。所有尺寸均由正式 PCK 的 GST2 头及签收逻辑格交叉验证。[归一化 UV、裁切与绘制](../../godot/scenes/star-chart-puzzle/chart_art.gd) · [正式包尺寸回归](../../godot/export/wechat/tests/host.test.cjs)

P01/P25/P30 使用预热后的真实伙伴图集，另抽查船舱航线 1/25/30、大厅、B01、C01、S01。两档抽看均未见压缩新增的明显锯齿、色带、透明黑边或与遮罩错位。伙伴细纤维比桌面绘制略柔，脸、拼块外形、格位、轨道与纸面保持可辨。大厅补采等待扫描和动效加载完成，对齐同一时间点。六关线索与低压、可控的音画反馈对应宪章的空间判断和试错要求。[产品宣言](../game-design/product/brainstorm/product-manifesto.md)

两首 BGM 采用 64 kbit/s，其余 36 轨采用 40 kbit/s，全部为 32 kHz 单声道。宿主共 1,286,442 B。逐轨 FFmpeg 解码的削波样本为 0，样本数与源轨按同采样率解码结果一致。8 ms 首尾平滑使航行、静轨两首曲子的循环跳变分别降至 −57.352、−65.154 dBFS。正式包另经本机 Chromium 实际媒体解码播放，36 轨收到播毕事件，两首 BGM 均实际跨过循环边界。该次浏览器输出静音，实体扬声器和耳机听感待验。项目登记的来源包括原创编曲、MuseScore_General 音色（MIT）、Kenney Interface Sounds（CC0）及自有布料采样。[逐轨字节、峰值、RMS、边界和哈希](wechat-audio-verification.md) · [制作脚本](../../art/audio/build_storybook_audio.py) · [项目许可登记](../../art/audio/LICENSES.md)

## 原生、微信与存档保护

| 检查 | 实测结果 |
|---|---|
| 原生 `godot/tests/*_test.gd` | 最终导入后 32/32 退出 0，29 项 headless、3 项真实 GPU 遮罩，0 跳过、0 GDScript 错误。 |
| 编队 JS ↔ Godot parity | 30/30 关、136 个场景、201 次原子编辑、964 个精确合法帧。 |
| 微信宿主、字体、导出脚本 | 已同步正式目录上 14/14 宿主、3/3 字体、2/2 音频改写通过。正式准备及构建时两款共享字体各覆盖 1,149/1,149 个要求字符。 |
| 独立站点恢复 | prepared 项目 `station_recovery_test.gd` 退出 0，覆盖冷入取消、挂载后失败、重试、过时请求、P01 首通和重玩。 |
| 三档 WASM 微信模拟宿主 | 独立 QA 构建 `16c0cee40c24` 于 320×568、390×844、430×932 全通过。每档五站进出、9 次预期注入拒写、回执重试、后台保存及冷启恢复。每档浏览器错误 0，星讯拒写警告 3 次。 |
| 已同步正式包 | `qa=false` 实际 WASM 启动、320 档大厅触控与船舱分包挂载通过，浏览器错误和警告均为 0。 |

原生使用临时 user://，采图使用独立存档，浏览器使用新建上下文及内存微信文件系统。最终原生 29 份沙箱日志含 macOS 证书读取诊断，14 份含 ObjectDB 退出告警，6 份有退出时资源仍被引用。独立站点恢复也有 5 个 ObjectDB 实例退出告警。主采两侧各报告 3 个 ObjectDB 实例，大厅补采原画报告 7 个及 1 个资源、prepared 报告 5 个。记录中注入的损坏与拒写用于验证恢复。未用旧截图或旧设备结果替代本次回归。

| generated 下相对路径 | 开工 → 收工 B | 开工 → 收工 inode | 开工及收工 SHA-256 |
|---|---:|---:|---|
| project/project.private.config.json | 599 → 599 | 94129596 → 94129596 | `72c4b360cfabb220ca8fa1b7626a4c24fa2bd1d8b28d75bebe8fff37c81edcef` |
| wechat/project.private.config.json | 599 → 599 | 94285930 → 94285930 | `72c4b360cfabb220ca8fa1b7626a4c24fa2bd1d8b28d75bebe8fff37c81edcef` |

两份私有配置始终保留在各自原路径，未参与复制或替换。构建依赖使用本机官方 Web 单线程模板与已固定哈希的微信 r2 模板。准备阶段执行字体覆盖与静态归属提升。构建阶段拆分 core/五站、导出宿主音频并执行尺寸门禁。以下命令可在新的空目录复建，WEB_TEMPLATE 与 WX_TEMPLATE 均为模板 ZIP 的绝对路径。

```sh
work=$(mktemp -d)
mkdir "$work/prepared"
unset WECHAT_CDN_MANIFEST WECHAT_QA_FLOW WECHAT_BENCH_BASELINE WECHAT_QUIET_PREVIEW WECHAT_GAME_DIR
node godot/export/wechat/prepare.mjs "$work/prepared" "$WEB_TEMPLATE"
WECHAT_BUILD_OUT="$work/out" node godot/export/wechat/build.mjs "$WEB_TEMPLATE" "$WX_TEMPLATE" "$work/prepared"
TEST_PACKAGE="$work/out/project" node --test godot/export/wechat/tests/*.test.cjs godot/export/wechat/tests/*.test.mjs
```

## 待人工验收

1. 在微信开发者工具中导入 `godot/export/wechat/generated/wechat`，使用本轮 buildId 核对开发者工具实际统计。实体 iOS、Android 需分别验证冷启、五站首入、弱网下本地分包加载、返回、热恢复和安全区。
2. 两人独立完成 S/U 评分，使用同一批签收哈希做逐片盲识，记录误认的片 ID、图案或方向。真人试玩另记录首局是否理解线索及是否自愿继续。
3. 以真实扬声器及耳机验两曲至少三圈，检查循环接缝、首触解锁、音量渐变、静音与前后台切换，并在五站连续操作下核对音画同步与音效重叠。

完整采图和过程日志按研发期约定保存在本机临时目录，仅供本轮复查。
