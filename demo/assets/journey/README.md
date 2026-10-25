# 六站旅程美术源图

2026-10-24 使用内置 `image_gen.imagegen` 生成；所有源图保留在本目录。不是外部抓图，也不是占位素材。

- `postcard-turntable.png`、`postcard-twin.png`、`postcard-dawn.png`：沿用 `assets/art/p1/postcard-ring.png` 的纸张、金属包角、邮票和玩具质感，分别绘制转盘港、接力船坞、换班空间站。下部留白用于运行时中文文案。生成调用以此旧明信片为样式参考，`transparent_background: true`。
- `planet-mint.png`、`planet-echo.png`、`planet-ring.png`、`planet-turntable.png`、`planet-twin.png`、`planet-dawn.png`：六颗透明背景目的地图标，独立生成，`transparent_background: true`。不以合成精灵表代替单图生成。
- 首三章原明信片不改动。
- `companion-journal.png`：2026-10-25 内置 imagegen 制作的伙伴册页。照片、纸页、装订共用一套光照；没有伙伴和功能文字。最终修订去除纸面压线，避免小屏动态排版时穿过正文。完整生成／编辑提示见 `companion-journal.prompt.txt`；原始出图保留在生成目录，项目只使用选定修订。运行时等比裁切照片，分别排版文字、角色和纸页空白，不把整个页面纵向压扁。

共同美术要求：premium tactile 3D toy-like enamel; cream / teal / warm gold; softly rounded volume; specular highlights and ambient occlusion; readable at 96 px; no lettering, controls, humans or added limbs. Cards: portrait 2:3, illustrated top ~76%, blank cream paper bottom ~22%, worn paper edges, gold corners, small illustrated postage stamp and delicate postmark. Planets: square transparent background, centered with margin, no frame or postcard.

场景提示：

| 文件主题 | 提示内容 |
| --- | --- |
| turntable postcard | Turquoise world; circular mechanical turntable harbor, cream/gold rotating docks and curved railways; mint L and golden T companions on broad round platform; familiar spaceship; warm amber afternoon. |
| twin postcard | Paired lavender/turquoise planets; twin matching docks linked by a floating bridge; coral L and lilac zigzag companions meeting at handover bridge; spaceship; indigo twilight and coral-gold lights. |
| dawn postcard | Orbital station sunrise above peach-gold planet, interconnected bays; mint L, coral L, yellow T, blue bar, lilac zigzag crew beside spaceship; celebratory calm sunrise. |
| mint planet | Fresh mint-green planet; leafy continents, tiny cream/teal landing garden, gold-lined stepping stone platforms; welcoming first destination. |
| echo planet | Lavender-blue planet; rounded crystalline ridges, curved echo-shaped gold paths, tiny teal/cream observatory; quiet dreamy destination. |
| ring planet | Mint/deep-blue planet; large tilted gold ring, tiny cream/teal orbital docks; clear Saturn-like silhouette. |
| turntable planet | Turquoise miniature sphere; gold circular turntable harbor around equator, cream/teal mechanical dock; bold silhouette. |
| twin planet | Paired lavender and turquoise spheres, connected by short gold/cream orbital bridge; clearly two worlds in one icon. |
| dawn planet | Peach-gold planet at sunrise, cream/teal orbital station, delicate golden orbit and luminous sunrise rim. |

## 运行时产物

运行 `node assets/art/build-journey-native.mjs` 生成 `assets/art/journey-native/`：明信片 490×736，星体 256×256。仅做等比缩放和 PNG 调色板量化；源图保留。Web 和微信都使用优化图，避免重复解码大源图。

`manifest.json` 记录源图/产物 SHA-256、尺寸、编码参数、字节与 RGBA 估算。微信构建复制至独立 `journey-assets` 分包；不塞入原主包和 `linked-assets` 分包。
