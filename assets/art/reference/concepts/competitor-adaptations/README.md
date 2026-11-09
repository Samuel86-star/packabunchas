# 竞品借鉴的本作设计分镜

- [产品方案与具体规则](../../../../../docs/game-design/research/competitors/competitor-designs.md)
- [逐步演示源稿](steps.html)：精确棋格与两个摆法分支；字母代指伙伴，非游戏UI或引擎。
- [旅途纪念与自愿补给分镜](souvenir-loop.png)：2026-10-31用内置 `image_gen` 生成；[完整提示](souvenir-loop.prompt.txt)。
- [几何核对](check_geometry.py)：`python3 assets/art/reference/concepts/competitor-adaptations/check_geometry.py`。

生成图参考当前 `docs/game-design/systems/friends/screenshots/390-friends.png` 的薄荷弯弯与手帐材质，以及指定 `assets/art/journal-source/play/handmade/watercolor-sky.png`。属于辅助参考，不是生产素材；生成背景仅是参照呈现，不能作为替换指定背景原图的授权。动态文字与数字在图中仅作状态示例，生产时须由代码渲染。

人工检查：三幕可辨认免费纪念、摆放回应与独立装饰补给；角色保持L形；220＋20＝240；免费替代和底部出口可见。它不是批准的最终UI：第三幕广告键视觉权重仍偏高，伙伴与场景细节也不是逐像素复用；进入实现时须使拒绝与观看等易发现，并沿用正式素材。未做该功能的真实构建／微信实机验收。

前两组配图复用已有P3和B-02概念分镜，不重复存副本，不宣称本轮新创。所有三组均未接入正式60关，未读取或修改玩家存档。
