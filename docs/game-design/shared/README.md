# 共用规则与图册维护

[功能目录](../README.md) · [新手引导设计方案](onboarding.md) · [导航与存档](systems.md) · [共用手势提示](planning/gesture-hints/README.md) · [设置与重开](../settings/README.md) · [界面组件与认可稿](#界面组件与认可稿)

## 当前目录与刷新方式

各功能的规则、流程与当前限制维护在本功能的 README。低保真、认可母版和实际运行画面分别标注。加载、大厅、地图和设置线框用 `python3 godot/tools/design_wireframes.py` 重绘。星港局内[双屏原型](../gameplay/starport-convoy/planning/interaction-redesign.html)独立维护，[小屏预览](../gameplay/starport-convoy/planning/interaction-redesign-320.png)由该页导出。实采与回归以 [Godot 客户端](../../../godot/README.md#验证)为准。

当前 Godot 的星图、立交、星港共用铜边青色返航底图及目标纸卡，星讯译读后的按钮复用同一铜边青色底图，使用[独立的扫光效果](../../../art/motion/README.md)；开场重试保留暖奶油铜铆钉底图，灰绿禁用态从同一底图作颜色变换，文字由按钮独立绘制。星图、立交、星港与星讯的九宫格绘制共用同一函数：立交和星港的铜边返航按钮、目标纸卡及星港成果纸卡读取星图认可切边，纸卡保留左右各1像素裁区，布局与文字坐标不变；共用皮革底板保留缝线，四角等比缩放，中部延展。星港成果纸卡复用目标纸卡的等价裁片。带铆钉的立交反馈卡、带星纹的星图成果卡、船舱多部件皮革图集和各自不同缝线皮革继续保留。此项只改变资源复用，不改变操作、文字位置、状态或成果交付；当前包体与三尺寸证据见[资源优化验收](../../review/README.md#微信包体与音效)。

通用点按与翻页、旋转和仪式音效分开，受音效偏好控制。[音效验收依据](../../review/README.md#微信包体与音效)

## 研发初期截图留存

- 五站、开场和界面改动用隔离存档实采。检查 320×568 与 390×844 两档，按需增补长屏、安全区和实体手机。临时截图与完整报告放仓库外。
- 在功能说明内更新实际验证范围、结果和待查问题。只留必要的版本指纹、认可稿、代表性证据和可复算数据。失败采集不能更新通过状态，画面和功能分开验收。
- 旧浏览器与微信适配层的记录只对应各自构建。原型的[五站结果](phase-one-slice-verification.json)、[开场结果](phase-one-opening-verification.json)和[图册来源](screenshots.json)按原始身份保留。
- 一期原型的迁移只映射 60 道旧船舱题。当时开场全量回归 1,064 项中有 1,063 项通过，图册来源 SHA 校验失败 1 项。可用 `git show a89b744:docs/game-design/gameplay/opening-development.md` 复查，同目录的 `development.md` 和 `development-slice.md` 记录了迁移边界与五站验证。

## 界面组件与认可稿

[局内母版对照](gameplay-ui-master/concepts.html) · [四站待选区低保真](gameplay-ui-master/candidate-trays.png) · [Godot 待选区实采](../../review/gameplay/candidate-trays.png)

顶部返回与设置避让微信胶囊，任务、计数与进度按可见内容居中。棋盘、候选纸面、工具条两侧对齐。纸面内物件按自身轮廓居中，页点只在多页时显示于右上，能继续浏览的一侧露出真实邻件。操作提示与两侧短横在纸面下方一起居中。全部放得下时重排居中并收去页点和露边，回袋或撤销后按实际数量重算。空托盘停用拖放说明。

船舱保留旋转和转舱的独立作用域。星讯卡保留符号与字母。星图待拼片旋钮跟随选中片。立交选中时让出文字行显示旋钮。[星港](../gameplay/starport-convoy/README.md#铺轨与试运行)没有候选托盘。棋盘下方保留定高纸签，编辑时是「撤销／提示／试运行」，中键使用[单盏提灯](planning/gesture-hints/README.md#提灯六态)。失败时右键换成「返回改轨」，按下即回编辑。试运行时仅有「回编辑／暂停」，暂停后显示「回编辑／下一拍／继续」。各站签收版本、素材指纹见[分站美术清单](../gameplay/README.md)。原型图和当前操作有冲突时，按[功能目录](../README.md)区分已实现与待签收内容。
