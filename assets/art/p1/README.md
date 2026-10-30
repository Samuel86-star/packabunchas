# 主包启动资源

当前仅包含应用图标、加载纸卡飞船和空白皮革按钮。运行态首页／对局／收藏全部使用 journal-native，不再包含旧版界面回退图。

重新导出：`node assets/art/build-p1.mjs`，需要 sips / pngquant。来源和提示见 `../source/loading/README.md`；按钮裁切复用首页当前源图。动态标题、进度与重试文案由代码绘制。
