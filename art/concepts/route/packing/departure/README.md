# 船舱拼装航线 · 01 第 12 关出发

**独立美术参考。** 第 11 关已通关并可重玩，第 12 关为当前出发目标，第 13 关在同一条路上锁定。两档保留左上返回、设置，右上预留宿主胶囊。实际操作见[Godot 第 12 关起飞与第 13 关自动衔接](../../../../../docs/game-design/route/packing-12-to-13.md)。

[标准屏 390×844 原图](packing-departure-390.png) · [小屏 320×568 原图](packing-departure-320.png) · [加载页、大厅与航线同尺寸对照](packing-departure-style.jpg)

[![左为标准屏，右为小屏。舷窗、海图和甲板构成连续场景，第 12 关点出发](packing-departure-sizes.png)](packing-departure-sizes.png)

## 与加载页和大厅对位

| 参照 | 01 的表现 |
| --- | --- |
| [用户提供的 Holopix 主参考](../../../../../assets/art/reference/route-packing-departure/holopix-reference.png) | 铜拱和窗外星空在后，海图压在栏杆下，甲板与提灯在前。第 11、12、13 关泊位在原投影上加了沿底座轮廓贴合的接触阴影，从底座近处向纸面渐淡。 |
| [旧暖金罗盘加载页](../../../../../docs/review/loading/legacy/ui-art/README.md) | 关卡状态牌沿用深蓝皮面和暖铜框，两颗操作按钮使用压印金字。01 去掉玩法 Logo，第 12 关和「出发」承担视觉焦点。 |
| [环形工作船坞大厅](../../../../../docs/review/home/legacy-art/README.md) | 以大厅的暗环境与局部暖灯为光照基准。压暗栏杆下方、海图边缘和甲板，保留第 12 关工作灯照到的船身与纸面。「出发」与「重玩」共用大厅铭牌的哑光皮革、缝线和黄铜边框。航线的返回箭头、两页的设置齿轮与右上微信胶囊占位同轴。 |
| [原水彩星空](../../../../../assets/art/journal-source/play/handmade/watercolor-sky.png) | 放在铜拱背后的透明开口中，固定为远景。海图、前景和文字采用各自的图层。 |

## 素材与交付

三图对照的中图采用大厅首访母版合成静态导航预览，齿轮和胶囊按 320×568 的示例放在距屏顶 49 像素的水平线上。实际宿主按设备胶囊的竖向中心和安全区布局。[大厅导航规则](../../../../../docs/game-design/home/PRD.md)

内置 imagegen 生成[空海图场景](../../../../../assets/art/reference/route-packing-departure/scene.png)和[三座透明泊位](../../../../../assets/art/reference/route-packing-departure/berths.png)。合成时把原水彩置于场景开口后，对纸张和甲板做局部调光，单独排入路径、关号、状态与动作。两个屏高都保留铜拱、海图边缘、罗盘和底部提灯，长屏只在中段海图加长。小屏的第 11 关与「重玩」放在甲板栏杆上方，关卡左右顺序和操作语义沿用低保真。[场景提示词](../../../../../assets/art/reference/route-packing-departure/scene-prompt.txt) · [泊位提示词](../../../../../assets/art/reference/route-packing-departure/prompt.txt) · [素材与导出校验](../../../../../assets/art/reference/route-packing-departure/manifest.json)

两档单图按 2 倍像素输出。已检查整屏及暗部、工作灯、关卡文字和主次按钮的局部，320×568 的原尺寸导航和字形可读。小屏第 11 关组件上移 4 像素，为加厚后的按钮留出甲板间隔。关号沿用项目展示字形，两颗操作按钮使用同一套宋体样张。「重玩」为 21 像素，浅金笔画略加粗，压印边缘加一层细暗边。这是静态设计，真机显示、滚动、触控和宿主安全区留待接入验证。设计沿用产品宣言的可读、自主出发与可退出。[产品宣言](../../../../../docs/game-design/product/brainstorm/product-manifesto.md)
