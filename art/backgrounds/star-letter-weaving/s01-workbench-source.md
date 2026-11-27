# 无字青木参考来源

画面由内置图像生成工具从 [S01 长屏定稿](../../concepts/star-letter-weaving/s01/s01-390x844@2x.png)派生，生成原图为 `exec-a8e8f31c-af8e-425a-9554-c5b9d55081ac.png`，原生 853×1844。归档文件 [s01-workbench-concept.png](s01-workbench-concept.png) 与原输出字节一致。

```text
Production-oriented background concept for the same portrait game workstation. Edit this reference into a full-bleed clean plate of ONLY the deep teal painted timber wall behind the paper and controls, with no gameplay UI, no paper and no mobile frame. Aspect ratio 390:844 tall portrait, full bleed. Preserve original wall color and direction of soft shading, the left-to-upper-right diagonal brace above, vertical wooden side posts, broad gently irregular horizontal boards with subdued grain, fine warm brass construction hardware only on the outermost edge, and a calm darker lower area. The wood BEHIND the paper must be painted continuously in the same quiet style, smooth in value and restrained texture. Remove the light fixture, its mount, illumination halo and hot spot from the upper-right because a separate lamp and local light masks will be composited there later. The main physical timber pattern needs to continue naturally into the top and bottom side zones for the long phone crop. NO parchment, brass label frames, control panels, card tiles, envelopes, arrows, gear, icons, symbols, text, digits, lettering, logos, borders, lights, or placeholder outlines. Deliver a genuine continuous painted matte wood background illustration only. Quiet craftsman color, slight brushed grain and realistic understated depth, no sheen, no wide glows, no high contrast middle.
```

## 当前生产重建源（2026-11-26）

[原生可编辑结构](s01-workbench-layered.svg) 与 [1440×3116 空底](workbench_clean@2x.png) 已输出。它是**原生坐标重建稿，待最终美术验收**，不是将上面的 853×1844 概念图放大，也不是宣称生成工具输出了原生 1440×3116 整幅绘画。

本轮内置 imagegen 要求至少 1440×3116，实际返回 718×2188，尺寸和比例均不达要求。因此按主 Agent 明确授权改为结构重建：独立底漆、18 组横板、3 组立柱、斜撑及五金在 1440×3116 原生坐标绘制。生成稿仅作为[材质来源](source/timber-material-study-native.png)，从 `[100,350,480,64]` 截取[原生木纹小样](source/timber-grain-native.png)，以 1:1 镜像平铺加入板面；不拉伸整幅画。上下接景与核心框一次成图，核心仍是 `[0,96,1440,2560]`。所有灯层移走后木板完整。

[灯壳源](lamp_body.svg)保留独立生成的 1254×1254 [原图](source/lamp-body-generated.png)，仅缩小导出。源文件用可编辑玻璃透明蒙版分离受光；[灯芯](lamp_wick.svg)与[木板受光](lamp_wood_light.svg)是独立矢量层。三张 PNG 均为 320×320，公共挂点 `[288,149]`，层序为木板受光 → 灯壳 → 玻璃内灯芯。Godot 按灯具位置叠加精修暖光并裁在目标签上边缘。微信原生胶囊避让待实体设备验收。局部暖光的视觉取向来自内置 ImageGen 的同构图木材受光小样，运行素材使用可编辑的衰减遮罩。

生产文件尺寸、来源、SHA-256、挂点与限制见 [production-manifest.json](production-manifest.json)。已实际查看原尺寸空底、独立灯回拼与 320×568 / 390×844 的背景取景预览（临时 `/tmp/s01-art-proof/`）；这些是美术素材预览，不是游戏运行证据。重建梁边和铆钉比原稿更整齐，独立生成灯壳与母版也非逐像素一致，两项保留为美术待验。批准概念文件原样保留。

### 本轮生成提示

背景材质请求：

```text
Production game art background, final native pixel resolution at least 1440 by 3116 (ideally 1440 by 3120, portrait 6:13 aspect). Reference image is APPROVED VISUAL STYLE AND GEOMETRY, not source pixels to enlarge. Repaint independently at full native resolution in matte gouache-like crafted illustration. Full bleed clean empty dark teal painted timber workbench wall: narrow vertical left and right posts, horizontal wide quiet wood planks, upper left rising diagonal brace ending at 61% width near top edge, small subtle warm brass construction bolts at far edges. Match reference dark teal color, worn edges and softly brushed broad grain without any glow. Preserve diagonal brace visible down to about 10% height. Continuous fully painted horizontal wood must extend underneath all future UI and future lamp. NO lamp, NO illumination hot spot, NO paper, text, frame, labels, buttons, cards, symbols, watermark. No vignette beyond soft existing timber shading. Grain subtly sharp, matte not glossy. Top 96 pixels and bottom 460 pixels are true natural scene extension, not blurred borders. Output one finished uninterrupted native large portrait illustration.
```

灯壳请求：

```text
Make ONE production sprite: the small antique brass wall lantern and right-side curved wall bracket seen at the UPPER RIGHT of the reference. Isolate and redraw it as a precise independent transparent PNG, front view, aspect roughly 1:1, all object inside generous transparent margin, actual object about 700px wide and 650px tall within 1024x1024 source. Bracket mounts on the right and curves left to hang the lantern. Match approved hand-painted matte aged warm brass construction, broad simple domed cap and bulbous glass housing with vertical brass ribs; small top hanging ring; no extra ornament. UNLIT lantern shell, with faint translucent neutral amber glass panes, no fire, NO bright lamp core, NO glow or illumination halo, no wood, no background, no shadow baked outside object. Glass windows must be genuinely mostly transparent so a separate amber wick can be put behind the shell in runtime. No text, no labels, no watermark. This is the lamp_body layer only, not an image of a game screen.
```

输入分别为已打开的 `s01-workbench-concept.png` 与 `../../concepts/star-letter-weaving/s01/s01-390x844@2x.png`。两次均为内置 imagegen；未使用付费外部后端。灯原图未完全满足玻璃透明，因此在可编辑源中明确保留后续玻璃蒙版，不隐藏该修正。
