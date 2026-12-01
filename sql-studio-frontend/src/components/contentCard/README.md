# 内容卡片

`ContentCard(props: ContentCardProps)` 基于 Ant Design Card，复用[主题](../../constant/theme/README.md)派生的底色、边缘和阴影。面板使用 15px 圆角，详情使用 10px 圆角。继承除 `size` 外的 CardProps。默认 `level="detail"` 用于代码、回答和局部容器，`level="panel"` 用于监控和同步的大区块。卡片满宽，通过 `style` 覆盖外框或用原生 `styles` 调整语义区域。

`code` 默认为 false。开启时裁切代码区域，并默认移除正文内边距、收紧标题栏。显式传入 `styles` 时采用调用方提供的语义样式。
