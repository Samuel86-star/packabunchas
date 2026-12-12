# 美术母版与生产来源

[现行界面与玩法](../docs/game-design/README.md) · [美术与 UI 铁律](../docs/art-direction/README.md) · [动效及签批](motion/README.md) · [声音与授权](audio/README.md) · [运行证据](../docs/review/README.md)

在本目录查找可编辑源、认可范围与导出依据。Godot 4.7.2 是当前客户端。[同步器](../godot/tools/sync_assets.mjs)从这里和仍有依赖的 [assets](../assets/)、[demo/assets](../demo/assets/) 读取，生成运行副本与 SHA-256。修改从源件开始，完成后执行 `node godot/tools/sync_assets.mjs` 和 `python3 godot/tools/check_contracts.py --assets`。不要编辑 `godot/assets/` 或导入缓存。

[来源与挂点清单](source/catalog.json)按用途检索。路径从仓库根起算，行号含首尾。查某幅画的完整原始提示时，取 `prompt` 或 `recipe.git` 字段运行 `git show`，例如 `git show a89b744:art/concepts/home/lobby-source.md`。签批只覆盖当时指定的图稿及构建。

| 清单字段 | 用途 |
| --- | --- |
| `sheets` | 原画、切件母版、生成文件标识、源文件哈希和提示定位。ImageGen 输出的尺寸与生产重建尺寸分开。 |
| `mounts` | 大厅铭牌、字组、动效定位，船舱 P04 两档布局，星讯与星图分层、定位、遮挡。 |
| `guides` | 五站已认可说明稿、样例来源与两档布局。画面只作教学，运行时标题、步骤、页码、按钮和当前进度单独绘制。 |
| `illustrations` | 按 J01–J30 查净图、尺寸、原提示与修订行号。图像、切分、暂存数据的签收哈希由[签收清单](source/star-chart-puzzle/signed-sources.json)维护。 |

## 风格与画布

以暖光船坞为准。钴蓝星空、青蓝水面和远山退后，琥珀窗灯、灯笼与舱门标出入口。暖光只落在光源附近，水纹从对应建筑或灯下断续衰减。木瓦按搭接画，木纹沿构件，石岸留青苔，铜边少量定向高光。奶油白与青绿漆面保留铆接结构，旧纸哑光、皮革有针脚。伙伴保持正式占格和连续柔软轮廓，脸在实体内，脚下有接触影。避开全屏噪点、塑料泛光、悬空道具或植被遮住结构。主要动作、合法落点和可读文字先于装饰。

同一页以 720×1280 布局和 1440×2560 核心画幅对位。所有 2× 坐标左上起算。动件移开需有完整补底。先看 320×568 和 390×844 两档整页，再检查原像素局部、最大行程、接缝、遮挡与真实热区。概念、回拼、当前运行和实体设备分别验收，执行[界面工作流](../docs/art-direction/ui-art-workflow.md)。

## 大厅

[无字原画](backgrounds/home/lobby-master.png) · [挂点标注](concepts/home/lobby-master-guide.png) · [裁切参数](backgrounds/home/lobby-master.json) · [透明舱壁](backgrounds/loading/arrival-surround.png)

两张 1440×3312 母版共用取景。布局点映至 `(2x,352+2y)`，天空 352 行，核心 y=352–2911，前景 400 行。大厅由无云无星核心与上下接景合成，桥岸与前景石板在原位局部精修，保留用户确认的暖灰石面、台阶、石缝、树影和桥灯。

### 加载页

加载页按认可漆木稿分上段、窗沿、下段重绘。用[导出脚本](../godot/tools/export_loading_lining.py)从窗孔 alpha 提取暖铜内沿和接触影，叠层放在 [132,434,1306,1692)，不遮桥灯。停用的重试键由常态图调色。

### Godot 受光与铭牌

[暮色受光层](backgrounds/home/lobby-lighting.gdshader)置于场景动效之后、导航和[独立牌面](ui/home/lobby-plaques/plaque-finish.gdshader)之前。沿用五处挂点，[大厅](../godot/scenes/home/home.gd)隐藏陨石立交入口，保留建筑和存档。Dock Display 字形与箭头在内盘双轴居中，按压缩至 0.97 倍，热区固定。吊牌高 32、字号 22。仅未全通船舱使用琥珀强调和右侧同排推荐签。82×82 [设置齿轮](ui/home/lobby-plaques/settings.png)取自旧环形大厅首访稿。

## 五站选关

[320 定稿](concepts/route/five-level-select-final-320.png) · [390 定稿](concepts/route/five-level-select-final-390.png) · [当前地图](../docs/game-design/route/README.md)

五站已确认视觉基准为双尺寸 2× Canvas 小样，复核第 18 关、52×52 热区、两道纵向接缝及三位数关号。关牌、路线、关号及状态由实际关卡决定。原画和局部编辑使用内置 ImageGen，各目录保留提示与分层源。

| 封板 | 不应丢失的结构和修正 |
| --- | --- |
| [船舱](concepts/route/packing/level-select-final.png) | 完整火箭与空泊位分层，实时叠加舱盖徽章、铜／铁轨、暗金刻度。[原画与遮挡](backgrounds/route/packing/recompose-layers.json)用四段 1536×1024 新画片，合成 1440×3463 循环图，补底仅绘一次。门框 (1230,1481.25)，坡脚 (1119.375,1843.125)。 |
| [星讯](concepts/route/signal/level-select-final.png) | 台灯、六格纸卡、来信、双股暖金线，保留 18 关接头及 20 关内盘卡扣。 |
| [星图](concepts/route/chart/level-select-final.png) | 望远镜、待补角框和月图角片，18 关新月刻纹在切件复核时仍需留意。 |
| [立交](concepts/route/bridge/level-select-final.png) | 已认可涵洞透视、圆弧、灯序及陨铁点缀。下层线与灯在桥面遮挡下，上层线和徽章在上。无框标题 #ead8b2，18 关出口 #f5ca80，20 关下缘冷青暗金反光。 |
| [星港](concepts/route/starport-level-select-final.png) | 暖灰石板、冷青水岸和短岔道。导航返回取同材质齿轮作参考。[箭头提示](ui/route/starport/back-prompt.txt)与[薄梁提示](ui/route/starport/station-beam-prompt.txt)保留原设计来源。 |

船舱[第 12 关出发图](concepts/route/packing/departure/packing-departure-sizes.png)是独立静稿。用户提供 Holopix 参考，ImageGen 另画海图空景和三个泊位。原独立导出清单已不在当前树，来源与定位查 `git show a89b744:art/concepts/route/packing/departure/README.md`。旧水彩星空仅作来源，不恢复为现行背景。

[船舱边饰源](ui/route/packing/source.mjs)用视口像素，勿按 720 再缩放。导出四态与三接头，192×192 单格中心 (96,86)，PNG 的 done 材质不能代替其他三态。铜管灯 256×168 上暗下亮，彩旗 300×72。原 P2 的四件徽章和四项轨道参数已量实，[四态与两档轨条接头](ui/route/packing/evidence/component-checks.json)分别 4/4 和 8/8 逐通道零差。八项局部交付与整页签收独立。[船舱导出](../godot/tools/export_packing_route_ui.mjs)用 Canvas，[其他四站导出](../godot/tools/export_station_badges.mjs)用 Chromium，保留四态和独立动作签。

## 局内原画与切件

### 船舱拼装

[无字机库](backgrounds/packing/hangar-master.png) · [P04 双尺寸回拼](concepts/packing/p04-hangar-master-review.png) · [小屏纸签](concepts/packing/p04-hints-320.png) · [操作参考原件](source/packing/approved-mobile-controls.png)

无字色稿按四带 1464×1074 重绘，y=752、1504、2256 起交叠 304 行，上下各 117 行新绘。1440×3312 母版换算 `(2x,376+2y)`，与大厅纵向偏移不同。[船壳](concepts/packing/p04-harbor-cabin.png)沿用原身份、舷窗、天线与坡道。P04 试放稿保留 50／62 格尺和 100／172 高候船口袋，小屏纸签距标题 8 px。运行按真实题面排布。起飞纹理在 [takeoff](source/packing/takeoff/)，蒸汽 240×74，破云夜空 864×1536，远景两种船型用真实船壳经 Art.draw_hull 渲染。

### 星讯编织

[青木桌面来源](backgrounds/star-letter-weaving/production-manifest.json) · [S01 回拼](concepts/star-letter-weaving/s01/manifest.json) · [独立 UI](ui/star-letter-weaving/manifest.json) · [纸卡与铜夹](source/star-letter-weaving/finish-components/manifest.json)

853×1844 概念稿提供构图。首次生成仅 718×2188，经授权按原生 1440×3116 重建 18 组横板、三组立柱、斜撑及五金，核心 y=96–2655。灯壳、灯芯、受光罩独立，避开胶囊和目标纸签。星讯 SVG 使用 615×615 原材质 1:1 平铺，sharp 0.35.5 导出，铜夹按真实接缝中点挂载。四象限[评审材料](source/star-letter-weaving/review-materials.png)以认可风格图生成，精确提示在清单 `sheets.materials`。

认可的 S01 托盘取景按真实预置 H/I/B/C、候选 A/D/E/F/G 制图。小屏四卡加 G 露边，标准屏五卡居中。首教小屏移纸两格露出 E 落点。六张为独立静态合成，旧三槽与旧四列字母不作验收基准。

### 拼合星图

[风格锚定稿](concepts/star-chart-puzzle/board/style-anchor-concept.png) · [双尺寸静态回拼](concepts/star-chart-puzzle/board/manifest.json) · [背景提示](backgrounds/star-chart-puzzle/source/prompts.md) · [切件提示](ui/star-chart-puzzle/source/prompts.md) · [九宫格](ui/star-chart-puzzle/manifest.json)

[历史三张参考指纹](backgrounds/star-chart-puzzle/source/visual-direction.json)保持签收时原值，实际读取 desk-ambient 与 lamp-brass。1440×3116 画布核心 y=278–2837，小屏 2× 第 156–392 行衔接斜梁。灯体 69／92 逻辑 px，按胶囊避让至少 7 px。选中片旋钮正上方固定，抓取收起，触区 44，净距至少 8。J21 旧七页夹具与生产题面分开。J04 峰帧较净图提亮至少 8 的像素数分别 3816／8262，窗灯区 853／2843，未新增近白像素。[静态验证](concepts/star-chart-puzzle/board/verify.py)不覆盖动态拖放与新稿签收。

30 张 ImageGen 水彩净图依 [signed-sources](source/star-chart-puzzle/signed-sources.json) 的 `paintings.source` 取用。候选名只作历史映射，`cut-config.json` 原字节锁定，`signed-recipes/` 为当时配方快照。J01 按用户六区要求制作，后续以舷窗为画风基准，J08、J16 的角色取原版 J01。第 2–5 章在 320×568 的 41 px 槽按初始转向复核 63／72／96／92 片、21／24／35／33 页，逐图重建最大通道误差均为 0。J24 实梁与镜像中线差 150 px，J27 船缘／齿轨半径约 402.3／403.2 px。双人独立 S/U、逐片盲辨及对应签批另验。复核入口为 [chart_art_batch.py](../godot/tools/chart_art_batch.py)。

### 星港编队与陨石立交

铁道站牌已签收并接入。[星港认可原件](source/starport-convoy/approved-board.png)用于核对敞篷毛绒小车。[码头](backgrounds/starport-convoy/manifest.json)用四张 1536×1024 原画 1:1 拼接，接缝 24 px，1440×3116 上下延展各 278。水纹内缩 12 px，九张车厢共享轮轴，困惑脸来自独立层。保留[生成提示](ui/starport-convoy/prompts.json)、[切件清单](ui/starport-convoy/manifest.json)与[导出配方](ui/starport-convoy/build_layers.py)。高架轨、铜章动态加载，旧铺拆工具已退出，拆轨声仍用。立交保留[风格锚定](concepts/bridge-workshop/board/style-anchor-concept.png)及[生产源](source/bridge-workshop/)，隐藏入口不改变授权与存档身份。

## 设置与教学图

[六项设置控件](source/settings/asset-manifest.json)含说明、重玩、继续、两条皮革滑道与罗盘滑钮。[两组提示](source/settings/prompts.json)使用用户提供的[动作](reference/settings/menu-actions-user-reference.png)和[皮革开关](reference/settings/leather-switch-user-reference.png)参考。由项目内置 image_gen 生成，未附第三方再许可，不推定拥有参考图的对外授权。

五站说明双尺寸稿已获用户认可。深青珐琅从 #3C6560 到 #244440，标题 #FFF2D3，保留关闭、继续与纸内分页。船舱试放稿与 [P01 三步图](ui/guides/packing/draw_steps.py)分开。星讯使用[独立牌组](concepts/star-letter-weaving/rules/sample.json)，立交用 B04 双层图，星图用 J04、J07、J21 五页，星港用 C24 切件及 C01 铺轨、C02 同步试运行。四站图示按 314×328 的 2 倍输出，立交复用横图。暖纸取星讯，主动作皮面取船舱图集 (0,160,512,75)。

## 字体来源与授权

[清单与 OFL](fonts/) · [旋转符号来源](fonts/runtime-symbols.json)。Storybook 是 Noto Serif SC 600 静态实例，扩字前 208 个字形轮廓与横向度量相同。船舱、星图和星港共用 Star Journal，源为霞鹜文楷 Regular 400，em 1000、升降 928/−256。原三个子集与共享字库重叠的 627／1010／615 个码位分解轮廓与横向度量一致，旧子集仅保留生产依赖。加载页 Arrival，大厅和设置 Dock Display。微信按场景显式回退 Star Journal，关闭系统回退。↻ 取 Noto Sans Math，按目标 em 分解缩放，供体仅作构建输入，OFL 随包同步。

改字时使用清单锁定的上游文件和 fontTools，更新关联来源的字节和哈希，保留既有签批指纹。覆盖测试直接从分包中的 sfnt cmap 查动态文字及可打印 ASCII。

```sh
node art/fonts/collect-runtime-glyphs.mjs
python3 art/fonts/build-runtime-symbols.py /path/to/NotoSansMath-Regular.ttf
python3 art/fonts/build-subset.py /path/to/LXGWWenKai-Regular.ttf
python3 art/fonts/build-subset.py /path/to/LXGWWenKai-Regular.ttf --chart
python3 art/fonts/build-storybook-subset.py '/path/to/NotoSerifSC[wght].ttf'
node godot/tools/sync_assets.mjs
node --test godot/export/wechat/tests/font-coverage.test.mjs
```
