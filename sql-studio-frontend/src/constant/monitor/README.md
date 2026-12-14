# 监控图表尺寸

chartLayout 定义所有引擎共用的 640 × 190 基准尺寸和绘图区边距。图表按容器实际宽度绘制，最低高 190px，坐标文字使用主题小字号。参见 [monitorTrendChart](../../components/monitorTrendChart/README.md)。

`overviewGrid(token)` 供通用监控面板与 Redis 概览使用。使用方同时引入 [index.scss](index.scss)，按视口宽度切换一列、两列或四列，间距取 `token.marginSM`。

`trendGrid(token)` 供通用监控面板与 Redis 的活动趋势使用。实际内容宽度可容纳两张 440px 卡片和 `token.marginMD` 间距时使用等宽双列，空间较窄时使用单列。
